"""Persist existing v1.3.3 managed inventory settings in SQLite."""
import json
from .audit_events import attribute_event, audit_subject
from datetime import datetime, timezone

from .inventory import ReviewedInventoryConflict, SETTINGS, read_shared_location_names
from .equipment_lifecycle import validate_device_type_name
from .device_types import check_type_claims, type_references
from .normalisation_pipeline import PUBLISHED_DEFAULTS
from .permissions import can_access
from .ticket_software import SERVICES, SOFTWARE, catalogue_identity, available_defaults

SOFTWARE_SERVICE_NAME_MAX_LENGTH = 100


def validate_catalogue_change(connection, key, previous, value):
    """Check the submitted choices against the catalogue and Devices under the write lock."""
    if not isinstance(value, list) or not isinstance(previous, list):
        raise ValueError("Invalid software or server service catalogue.")
    software = key == "installedSoftware"
    defaults = SOFTWARE if software else SERVICES
    saved = {item["key"]: item for item in previous if isinstance(item, dict) and isinstance(item.get("key"), str)}
    if len(saved) != len(previous):
        raise ValueError("Check the existing catalogue keys before saving.")
    proposed = {}
    for item in value:
        if not isinstance(item, dict) or not isinstance(item.get("key"), str) or not item["key"].strip():
            raise ValueError("Invalid catalogue entry.")
        if item["key"] in proposed:
            raise ValueError("A catalogue entry cannot appear twice.")
        if "archived" in item and not isinstance(item["archived"], bool):
            raise ValueError("Invalid catalogue archive setting.")
        proposed[item["key"]] = item

    # A Device may have been saved since the user opened the confirmation.
    # Older installations also stored selections directly on the Device.
    removed = saved.keys() - proposed.keys()
    archiving = {code for code, item in proposed.items()
                 if item.get("archived") and not saved.get(code, {}).get("archived")}
    if removed or archiving:
        affected = removed | archiving
        for (record,) in connection.execute("SELECT record_json FROM inventory_devices"):
            device = json.loads(record)
            details = device.get("typeDetails") or {}
            if any(device.get(code) is True or details.get(code) is True for code in affected):
                raise ReviewedInventoryConflict(
                    "A Device still uses this entry. Review the latest assignments before removing it.")
    if removed:
        raise ValueError("Archive unused entries to keep them available for restoration.")

    # Reserve original and displayed names, including the names of hidden choices.
    # Only an unchanged local record may reclaim a name introduced by a later release.
    names = {}
    original = {}
    additions = set()
    for code, row in defaults.items():
        identity = catalogue_identity(row["name" if software else "label"], software)
        original[identity] = code
        if row.get("introduced"):
            additions.add(code)
    for code, item in proposed.items():
        label = item.get("label")
        if isinstance(label, str):
            names.setdefault(catalogue_identity(label, software), set()).add(code)
    suppressed = additions - available_defaults(previous, software).keys() - saved.keys()
    if proposed.keys() & suppressed:
        raise ValueError("That catalogue name already exists. Choose a different name.")
    for code, item in proposed.items():
        old = saved.get(code, {})
        label = item.get("label")
        renamed = not old or label != old.get("label")
        restoring = old.get("archived") and not item.get("archived")
        if old and renamed and (old.get("archived") or item.get("archived")):
            raise ValueError("Keep the recorded name when archiving or restoring an entry.")
        if not renamed and not restoring:
            continue
        if not isinstance(label, str) or not label.strip():
            raise ValueError("Enter a software or server service name.")
        # The browser counts two character positions for some symbols.
        if renamed and len(label.encode("utf-16-le", errors="surrogatepass")) // 2 > SOFTWARE_SERVICE_NAME_MAX_LENGTH:
            raise ValueError("Software and service names must be 100 characters or fewer.")
        identity = catalogue_identity(label, software)
        reserved = original.get(identity)
        reclaiming = restoring and not renamed and reserved in additions and reserved not in proposed
        conflicts = names[identity] - {code}
        if software and restoring and not renamed:
            # Older backups allowed punctuation variants under separate keys.
            # Only the same saved pair can coexist. Exact duplicates stay reserved.
            conflicts = {other for other in conflicts
                         if saved.get(other, {}).get("label") != proposed[other]["label"]
                         or proposed[other]["label"].strip().lower() == label.strip().lower()}
        if conflicts or (reserved and reserved != code and not reclaiming):
            raise ValueError("That catalogue name already exists. Choose a different name.")


# Managed hardware, software and device options belong to Devices.
def save_inventory_setting(connection, account_id, key, value, *, expected=None, reviewed=False):
    if key not in SETTINGS:
        raise ValueError("Unknown inventory setting")
    if not can_access(connection, account_id, "Devices", edit=True):
        raise PermissionError("Inventory edit permission required")
    encoded = json.dumps(value, ensure_ascii=False, allow_nan=False)
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "Devices", edit=True):
            raise PermissionError("Section edit permission was revoked")
        row = connection.execute(
            "SELECT value_json FROM inventory_settings WHERE key=?", (key,)
        ).fetchone()
        previous = json.loads(row[0]) if row else None
        if reviewed and key != "deviceLocations" and expected != previous:
            raise ReviewedInventoryConflict("This catalogue has changed. Review the latest entries before saving.")
        if key == "deviceTypes":
            # Older clients can append names. Changes to existing entries need
            # the manager's reservation, dependency and confirmation checks.
            names = previous if row else PUBLISHED_DEFAULTS['deviceTypes']
            if not isinstance(value, list) or not all(isinstance(item, str) for item in value) or (
                    any(item not in value for item in names) or len(set(value)) != len(value)):
                raise ValueError("Use Manage Device Types to change existing entries.")
            discovered = [name for name, in connection.execute(
                "SELECT DISTINCT json_extract(record_json, '$.type') FROM inventory_devices") if name]
            available = [*names, *discovered]
            for name in value:
                if name not in names:
                    validate_device_type_name(name, available)
                    available.append(name)
        elif key in ("hardwareCatalogue", "hardwareSeedPreferences", "installedSoftware",
                     "softwareTypeExclusions", "deviceTypeGraphics"):
            registered = {name for name, in connection.execute(
                "SELECT name FROM equipment_lifecycle_types WHERE name=original_name")}
            check_type_claims(type_references({key: value}), registered)
        if key == "deviceLocations":
            # Older clients can add names, but cannot bypass dependency-aware rename/delete.
            names = read_shared_location_names(connection)
            if not isinstance(value, list) or any(not isinstance(name, str) for name in value):
                raise ValueError("Invalid managed locations")
            for name in value:
                if name in names:
                    continue
                if not name.strip() or name != name.strip() or len(name) > 100 or name.casefold() in ("blank", "racked", "unknown", "__caffoot_create_location__"):
                    raise ValueError("Invalid location name")
                if any(existing.casefold() == name.casefold() for existing in names):
                    raise ValueError("That location already exists.")
                names.append(name)
            value = names
            encoded = json.dumps(value, ensure_ascii=False, allow_nan=False)
        if key in ("installedSoftware", "serverFunctions"):
            validate_catalogue_change(connection, key, previous if row else [], value)
        if row is None or previous != value:
            connection.execute(
                "INSERT INTO inventory_settings(key,value_json) VALUES(?,?) "
                "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
                (key, encoded),
            )
            action = "Created" if row is None else "Updated"
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Inventory saved",
                     "changes": [{"action": action, "kind": "Settings",
                                  "label": key, "fields": [],
                                  **audit_subject("Settings", "inventory:" + key, {
                                      "deviceTypes": "Device Types", "deviceTypeGraphics": "Device Type Graphics",
                                      "deviceLocations": "Locations", "serverFunctions": "Server Services",
                                      "installedSoftware": "Installed Software", "managedOptionsCleared": "Managed Options",
                                      "stateVersion": "Inventory State Version", "hardwareCatalogue": "Hardware Catalogue",
                                      "hardwareSeedPreferences": "Hardware Catalogue Preferences",
                                      "softwareTypeExclusions": "Software Type Exclusions",
                                  }[key])}], "omitted": 0}
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),),
            )
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
