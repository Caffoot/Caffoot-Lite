"""Published Device Types and Locations management on central SQLite."""
import json
from .audit_events import attribute_event, record_actor_event, audit_subject
import time
from datetime import datetime, timezone

from .application_integrity import validate_live_application_state as validate_detached_application_state
from .equipment_lifecycle import DEFAULT_LIFESPANS, VIRTUAL_TYPES
from .inventory import ReviewedInventoryConflict, reconstruct_inventory, shared_location_names
from .device_rack_fields import prepare_device_rack_fields
from .device_saves import require_host_guests_resolved
from .normalisation_pipeline import PUBLISHED_DEFAULTS
from .normalisation_validation import validate_normalisation_devices
from .permissions import can_access
from .rack_validation import find_rack_import_conflicts


IP_DEVICE_TYPES = ('IP Camera', 'IP Phone')


def seed_ip_device_types(connection):
    """Extend the live catalogue inside the caller's transaction, keeping existing names and settings."""
    row = connection.execute("SELECT value_json FROM inventory_settings WHERE key='deviceTypes'").fetchone()
    managed = json.loads(row[0]) if row else list(PUBLISHED_DEFAULTS['deviceTypes'])
    if not isinstance(managed, list):
        raise ValueError("Invalid managed Device Types")
    original_size = len(managed)
    existing = {name.casefold() for name in managed if isinstance(name, str)}
    existing.update(name.casefold() for (name,) in connection.execute(
        "SELECT DISTINCT json_extract(record_json, '$.type') FROM inventory_devices") if isinstance(name, str))
    lifecycle = connection.execute("SELECT name,original_name FROM equipment_lifecycle_types").fetchall()
    for name in IP_DEVICE_TYPES:
        if name.casefold() in existing:
            continue
        if any((original and original.casefold() == name.casefold() and current != name)
               or (current.casefold() == name.casefold() and original != name)
               for current, original in lifecycle):
            continue
        managed.append(name)
        connection.execute("INSERT OR IGNORE INTO equipment_lifecycle_types(name,original_name) VALUES(?,?)",
                           (name, name))
    if not row or len(managed) != original_size:
        connection.execute("INSERT INTO inventory_settings(key,value_json) VALUES('deviceTypes',?) "
                           "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json", (json.dumps(managed),))


def change_device_catalogue(connection, account_id, kind, operation, old_name,
                            new_name, expected_devices, expected_racks=None):
    """Save an existing v1.3.3 manager operation and dependent devices atomically."""
    if not can_access(connection, account_id, "Devices", edit=True):
        raise PermissionError("Devices edit permission required")
    archive_operation = operation in ("archive", "unarchive")
    if (kind not in ("type", "location") or
            (kind != "type" if archive_operation else operation not in ("add", "rename", "delete"))):
        raise ValueError("Invalid managed catalogue operation")
    if not isinstance(old_name, str) or not isinstance(new_name, str):
        raise ValueError("Invalid managed catalogue name")
    if (not isinstance(expected_devices, list) or
            any(not isinstance(item, str) for item in expected_devices) or
            len(set(expected_devices)) != len(expected_devices)):
        raise ValueError("Invalid affected device list")
    if expected_racks is not None and (not isinstance(expected_racks, list) or
            any(not isinstance(item, str) for item in expected_racks) or
            len(set(expected_racks)) != len(expected_racks)):
        raise ValueError("Invalid affected rack list")
    key = "deviceTypes" if kind == "type" else "deviceLocations"
    field = "type" if kind == "type" else "location"
    name = new_name.strip()
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "Devices", edit=True):
            raise PermissionError("Section edit permission was revoked")
        state = reconstruct_inventory(connection)
        raw_list = state.get(key, PUBLISHED_DEFAULTS[key])
        if not isinstance(raw_list, list):
            raise ValueError("Invalid managed catalogue")
        original_list = list(raw_list)
        available = list(dict.fromkeys(
            value for value in (*raw_list, *(device.get(field) for device in state["devices"]))
            if isinstance(value, str) and value
        ))
        if kind == "location":
            raw_list = available = shared_location_names(state)
        if kind == "type" and operation in ("add", "rename"):
            renamed = {original for _, original in connection.execute(
                "SELECT name,original_name FROM equipment_lifecycle_types WHERE name<>original_name")}
            fallback = set(DEFAULT_LIFESPANS) - renamed
            if name.casefold() == "server" and name.casefold() != old_name.casefold():
                raise ValueError("Server is the existing physical server type.")
            if name != old_name and any(
                    default.casefold() == name.casefold() and default != old_name
                    and not (operation == "add" and default == name)
                    for default in fallback | VIRTUAL_TYPES):
                raise ValueError("That name already exists.")
        if operation in ("add", "rename"):
            if not name:
                raise ValueError("Enter a name first.")
            if len(name) > 100:
                raise ValueError("Name is too long.")
            if (name.lower() == "unknown" or
                    (kind == "location" and name.lower() in ("blank", "racked", "__caffoot_create_location__"))) and (
                    operation == "add" or name.lower() != old_name.lower()
            ):
                raise ValueError("That name is reserved for a system value.")
            if any(value.lower() == name.lower() and
                   (operation == "add" or value != old_name) for value in available):
                raise ValueError("That name already exists.")
        if operation != "add" and (
                old_name.lower() == "unknown" or old_name not in available):
            raise ValueError("This entry cannot be changed.")
        if operation == "rename" and old_name == name:
            connection.commit()
            return 0

        affected = [device for device in state["devices"]
                    if operation != "add" and device.get(field) == old_name]
        affected_racks = [rack for rack in state["racks"]
                          if kind == "location" and operation != "add" and rack.get("location") == old_name]
        if kind == "location":
            if operation == "delete" and (affected or affected_racks):
                raise ValueError("This location is in use and cannot be deleted.")
            if affected_racks and not can_access(connection, account_id, "Racks", edit=True):
                raise PermissionError("Location change requires additional section edit permission.")
            if ((affected_racks and expected_racks is None) or (expected_racks is not None and
                    set(expected_racks) != {rack["id"] for rack in affected_racks})):
                raise ValueError("Affected records have changed. Refresh the inventory.")
        if set(expected_devices) != {device["id"] for device in affected}:
            raise ValueError("Affected devices have changed. Refresh the inventory.")
        if affected:
            active = {device_id for (device_id,) in connection.execute(
                "SELECT device_id FROM device_edit_reservations WHERE expires_at>?",
                (int(time.time()),)
            )}
            if any(device["id"] in active for device in affected):
                raise ValueError("An affected device is being edited by another user.")

        if archive_operation:
            if old_name in VIRTUAL_TYPES:
                raise ValueError("Virtual Machine deployment remains available.")
            archived = operation == "archive"
            current = connection.execute(
                "SELECT archived FROM equipment_lifecycle_types WHERE name=?", (old_name,)
            ).fetchone()
            if bool(current and current[0]) == archived:
                raise ReviewedInventoryConflict("Device Type availability changed. Refresh the inventory.")
            connection.execute(
                "INSERT INTO equipment_lifecycle_types(name,archived) VALUES(?,?) "
                "ON CONFLICT(name) DO UPDATE SET archived=excluded.archived", (old_name, int(archived)))
            if old_name not in raw_list:
                connection.execute(
                    "INSERT INTO inventory_settings(key,value_json) VALUES(?,?) "
                    "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
                    (key, json.dumps([*raw_list, old_name], ensure_ascii=False, allow_nan=False)))
            connection.execute("UPDATE equipment_lifecycle_settings SET revision=revision+1")
            record_actor_event(connection, account_id, kind="Device types", action="Updated",
                label=old_name, reason="Inventory saved", fields=["Availability"],
                before={"Availability": "Available" if archived else "Archived"},
                after={"Availability": "Archived" if archived else "Available"})
            connection.commit()
            return len(affected)

        if operation == "add":
            state[key] = list(dict.fromkeys((*raw_list, name)))
        elif operation == "rename":
            state[key] = list(dict.fromkeys(
                (*(name if value == old_name else value for value in raw_list), name)
            ))
        else:
            state[key] = [value for value in raw_list if value != old_name]

        original_graphics = state.get("deviceTypeGraphics", {})
        if not isinstance(original_graphics, dict):
            raise ValueError("Invalid device type graphics")
        graphics = dict(original_graphics)
        if kind == "type" and operation == "rename" and old_name in graphics:
            graphics[name] = graphics.pop(old_name)
        elif kind == "type" and operation == "delete":
            graphics.pop(old_name, None)
        state["deviceTypeGraphics"] = graphics

        new_value = name if operation == "rename" else "Unknown"
        updated = {device["id"]: dict(device, **{field: new_value}) for device in affected}
        for device in affected:
            if kind == "location":
                prepare_device_rack_fields(connection, updated[device["id"]], device)
            require_host_guests_resolved(state["devices"], device, updated[device["id"]])
        state["devices"] = [updated.get(device["id"], device)
                            for device in state["devices"]]
        updated_racks = {rack["id"]: dict(rack, location=new_value) for rack in affected_racks}
        state["racks"] = [updated_racks.get(rack["id"], rack) for rack in state["racks"]]
        validate_normalisation_devices(state)
        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])
        conflicts = find_rack_import_conflicts(state)
        if conflicts:
            raise ValueError(conflicts[0])

        for device in affected:
            connection.execute(
                "UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?",
                (json.dumps(updated[device["id"]], ensure_ascii=False, allow_nan=False),
                 device["id"])
            )
        for rack in affected_racks:
            connection.execute("UPDATE inventory_racks SET record_json=? WHERE id=?",
                               (json.dumps(updated_racks[rack["id"]], ensure_ascii=False, allow_nan=False), rack["id"]))
        for setting in (key, "deviceTypeGraphics"):
            if setting != key and graphics == original_graphics:
                continue
            connection.execute(
                "INSERT INTO inventory_settings(key,value_json) VALUES(?,?) "
                "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
                (setting, json.dumps(state[setting], ensure_ascii=False, allow_nan=False))
            )
        if kind == "type":
            if operation in ("add", "rename"):
                connection.execute(
                    "INSERT OR IGNORE INTO equipment_lifecycle_types(name) VALUES(?)",
                    (old_name if operation == "rename" else name,))
            if operation == "rename":
                connection.execute(
                    "UPDATE equipment_lifecycle_types SET name=? WHERE name=?", (name, old_name))
            elif operation == "delete":
                seed = connection.execute(
                    "SELECT original_name FROM equipment_lifecycle_types WHERE name=?", (old_name,)
                ).fetchone()
                connection.execute("DELETE FROM equipment_lifecycle_types WHERE name=?", (old_name,))
                if seed and seed[0] in DEFAULT_LIFESPANS:
                    original = seed[0]
                    connection.execute(
                        "INSERT OR IGNORE INTO equipment_lifecycle_types(name,years,original_name) VALUES(?,?,?)",
                        (original, DEFAULT_LIFESPANS[original], original))
            connection.execute("UPDATE equipment_lifecycle_settings SET revision=revision+1")
        changes = [
            {"action": "Updated", "kind": "Device", "label": str(d["name"])[:100],
             "fields": [field], **audit_subject("Device", d["id"], d["name"])}
            for d in affected
        ]
        changes.extend({"action": "Updated", "kind": "Rack", "label": str(rack["name"])[:100],
                        "fields": ["location"], **audit_subject("Rack", rack["id"], rack["name"])}
                       for rack in affected_racks)
        if original_list != state[key]:
            changes.append({
                "action": "Updated",
                "kind": "Device types" if kind == "type" else "Locations",
                "label": "Managed list", "fields": []
            })
        if changes:
            event = {
                "at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                "reason": "Inventory saved", "changes": changes[:60],
                "omitted": max(0, len(changes) - 60)
            }
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),)
            )
        connection.commit()
        return len(affected)
    except BaseException:
        connection.rollback()
        raise
