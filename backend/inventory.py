"""Inventory storage, reconstruction and published-export format checks.

The server and import service call these helpers. Published normalisation,
review and explicit confirmation must precede live inventory replacement.
Account and security tables are not part of an inventory import."""
import json
import sqlite3
from .advanced_inventory_storage import ADVANCED_INVENTORY_TABLES, InventorySnapshot, has_advanced_inventory_schema
from .subnet_vlan_associations import (
    legacy_can_represent_subnet_vlan_associations, populate_subnet_vlan_associations, reset_subnet_vlan_associations,
)

COLLECTIONS = {
    "devices": "inventory_devices",
    "subnets": "inventory_subnets",
    "networkGroups": "inventory_network_groups",
    "vlans": "inventory_vlans",
    "racks": "inventory_racks",
    "rackAccessories": "inventory_rack_accessories",
}
SETTINGS = (
    "deviceTypes", "deviceTypeGraphics", "deviceLocations",
    "serverFunctions", "installedSoftware", "managedOptionsCleared",
    "stateVersion", "hardwareCatalogue", "hardwareSeedPreferences",
    "softwareTypeExclusions",
)
REQUIRED = ("devices", "subnets", "vlans", "racks", "ipAllocations")
MAX_BYTES = 10 * 1024 * 1024


class ImportRejected(ValueError):
    pass


class ProtectedDeviceConflict(ImportRejected):
    """An inventory replacement would remove or change protected Devices."""


def _json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _check_keys(value):
    if isinstance(value, dict):
        if any(key in ("__proto__", "prototype", "constructor") for key in value):
            raise ImportRejected("Unsafe JSON key")
        for child in value.values():
            _check_keys(child)
    elif isinstance(value, list):
        for child in value:
            _check_keys(child)


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ImportRejected("Duplicate JSON key")
        result[key] = value
    return result


def _reject_nonfinite(value):
    raise ImportRejected("Non-finite JSON number")


def validate_published_structure(data):
    """Published v1.3.3 validateBackupStructure's structural requirements.

    This is only the early structural stage, not normaliseState,
    validateApplicationState, or import confirmation.
    """
    if not isinstance(data, dict):
        raise ImportRejected("Backup must be a JSON object.")
    for key in ("devices", "subnets", "racks"):
        records = data.get(key)
        if not isinstance(records, list):
            raise ImportRejected("Backup is missing a valid " + key + " array.")
        if len(records) > 50000:
            raise ImportRejected("Backup contains too many " + key + " records.")
        if any(not isinstance(item, dict) for item in records):
            raise ImportRejected("Backup has invalid entries in " + key + ".")
    ipam = data.get("ipAllocations")
    if not isinstance(ipam, dict):
        raise ImportRejected("Backup is missing a valid IP allocation table.")
    if len(ipam) > 100000:
        raise ImportRejected("Backup contains too many IP allocations.")
    return True


def inspect_export(raw: bytes):
    """Reject obviously incompatible inputs before detached validation.

    Metadata is a format gate, not proof that a file was exported by v1.3.3.
    """
    if len(raw) > MAX_BYTES:
        raise ImportRejected("Export exceeds 10 MiB")
    try:
        data = json.loads(
            raw, object_pairs_hook=_unique_object, parse_constant=_reject_nonfinite
        )
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ImportRejected("Invalid JSON export") from exc
    if not isinstance(data, dict):
        raise ImportRejected("Backup must be a JSON object.")
    _check_keys(data)
    validate_published_structure(data)
    if any('dhcpReservation' in d for d in data['devices']) or any(
            isinstance(a,dict) and ('staticInDhcpPoolConfirmed' in a or a.get('status') == 'DHCP Reservation')
            for a in data['ipAllocations'].values()):
        raise ImportRejected('DHCP reservation data is not supported by the legacy v1.3.3 JSON importer')
    if "networkGroups" in data or any("gatewayState" in s or "networkGroupId" in s for s in data["subnets"]):
        raise ImportRejected("Network Groups and gateway states are not supported by the legacy v1.3.3 importer")
    meta = data.get("caffootBackup")
    if not isinstance(meta, dict) or any((
        meta.get("format") != "caffoot-inventory",
        meta.get("schemaVersion") != 1,
        meta.get("app") != "Caffoot Lite",
        meta.get("appVersion") != "1.3.3",
        not isinstance(meta.get("exportedAt"), str),
    )):
        raise ImportRejected("A published v1.3.3 export is required")
    # Published normaliseState requires VLANs; the early structural gate does not.
    if not isinstance(data.get("vlans"), list):
        raise ImportRejected("Imported data is missing a valid vlans array.")
    # Published import checks this optional collection independently.
    if "rackAccessories" in data and not isinstance(data["rackAccessories"], list):
        raise ImportRejected("Backup has an invalid rackAccessories collection.")
    for key in ("vlans", "rackAccessories"):
        if any(not isinstance(item, dict) for item in data.get(key, [])):
            raise ImportRejected("Invalid inventory record: " + key)
    ipam = data["ipAllocations"]
    if not isinstance(ipam, dict) or len(ipam) > 100000:
        raise ImportRejected("Invalid IP allocations")
    if any(not isinstance(item, dict) for item in ipam.values()):
        raise ImportRejected("Invalid IP allocation record")
    return data


RECOGNISED_MOUNTS = frozenset((
    "Desktop", "On A Desk", "Tabletop / Shelf Mounted", "Shelf Mounted", "Rack Mounted",
    "Wall Mounted", "Ceiling Mounted", "Pole Mounted", "DIN Rail Mounted",
    "Under-Desk Mounted", "Floor Standing", "Tower / Floor Standing",
    "Handheld", "Mobile", "Vehicle Mounted", "Not Applicable", "Unknown",
))


def inspect_device_mounts(data):
    """Published getRecognisedDeviceMountTypes / findInvalidDeviceMounts subset.

    Suggestions for particular device types are not restrictions on imports.
    This is a read-only diagnostic, not the full import validation pipeline.
    """
    return [
        device for device in data["devices"]
        if (device.get("mountType") or
            ("Rack Mounted" if device.get("rackId") else "Desktop"))
        not in RECOGNISED_MOUNTS
    ]


def inspect_import_relationships(data):
    """Read-only diagnostics for a subset of published integrity rules.

    Not a substitute for normaliseState, hierarchy validation, mounting
    review, rack conflicts or validateApplicationState. No write path uses it.
    """
    issues = []
    for collection in ("devices", "subnets", "vlans"):
        seen = set()
        for record in data[collection]:
            identifier = record.get("id")
            if not identifier:
                issues.append("Missing " + collection + " ID")
            elif identifier in seen:
                issues.append("Duplicate " + collection + " ID: " + str(identifier))
            else:
                seen.add(identifier)

    device_ids = {d.get("id") for d in data["devices"]}
    rack_ids = {r.get("id") for r in data["racks"]}
    primary_ips = set()
    for device in data["devices"]:
        name = str(device.get("name") or "(unnamed)")
        ip = device.get("primaryIp")
        if ip:
            if ip in primary_ips:
                issues.append("Duplicate primary IP: " + str(ip))
            primary_ips.add(ip)
            allocation = data["ipAllocations"].get(ip)
            status = "Reserved" if device.get("ipReserved") else "Assigned"
            if (not isinstance(allocation, dict) or
                    allocation.get("deviceId") != device.get("id") or
                    allocation.get("status") != status):
                issues.append("IPAM is out of sync for " + name + " (" + str(ip) + ")")
        if device.get("rackId") and device["rackId"] not in rack_ids:
            issues.append("Device " + name + " references a missing rack.")

    for ip, allocation in data["ipAllocations"].items():
        linked = allocation.get("deviceId")
        if linked and linked not in device_ids:
            issues.append("IPAM allocation " + ip + " references a missing device.")
    return issues


def preview_inventory_counts(candidate, current):
    """Detached counts for the published v1.3.3 replacement review.

    Call only after source-compatible normalisation and integrity validation.
    This does not approve, mutate or persist an import. The UI owns confirmation.
    """
    def counts(data):
        return {
            "devices": len(data["devices"]),
            "racks": len(data["racks"]),
            "subnets": len(data["subnets"]),
            "ipAllocations": len(data["ipAllocations"]),
        }

    backup = counts(candidate)
    current_counts = counts(current)
    # Published v1.3.3 confirmation displays IPAM count for the backup,
    # but only device, rack and subnet counts for current inventory.
    current_counts.pop("ipAllocations")
    if current.get("networkGroups"):
        current_counts["networkGroups"] = len(current["networkGroups"])
    return {"backup": backup, "current": current_counts}


def retain_protected_devices(connection, records, *, clean_start=False):
    """Check the reviewed candidate against durable Device relationships."""
    # Consult storage directly, including closed history, even with features off.
    # Edit reservations are temporary and keep their existing import behaviour.
    dependencies = [
        ('device_assignments', 'Staff or Department assignment history',
         'SELECT device_id FROM device_assignments'),
        ('device_equipment_associations', 'associated equipment',
         'SELECT a.device_id FROM device_equipment_associations e '
         'JOIN device_assignments a ON a.id=e.device_assignment_id'),
        ('it_asset_stock_units', 'IT Assets stock links or movement history',
         'SELECT device_id FROM it_asset_stock_units WHERE device_id IS NOT NULL'),
        ('it_asset_stock_entries', 'IT Assets stock links or movement history',
         'SELECT a.device_id FROM it_asset_stock_entries e '
         'JOIN device_assignments a ON a.id=e.device_assignment_id'),
        ('device_suppliers', 'Supplier association', 'SELECT device_id FROM device_suppliers'),
        ('device_lifecycle', 'Equipment Lifecycle record', 'SELECT device_id FROM device_lifecycle'),
        ('service_desk_tickets', 'Service Desk ticket history',
         'SELECT device_id FROM service_desk_tickets WHERE device_id IS NOT NULL'),
        ('service_desk_tickets', 'Service Desk ticket history',
         'SELECT u.device_id FROM service_desk_tickets t '
         'JOIN it_asset_stock_units u ON u.id=t.stock_unit_id WHERE u.device_id IS NOT NULL'),
    ]
    # Clean Start deliberately clears Devices and subnets together. Legacy
    # replacement cannot represent or silently remove a saved DHCP relationship.
    if not clean_start:
        dependencies.append((
            'inventory_devices', 'DHCP subnet association',
            "SELECT id AS device_id FROM inventory_devices WHERE json_type(record_json,'$.dhcpAssigned')='true' "
            "AND json_type(record_json,'$.dhcpSubnetId')='text'"))
    tables = {name for name, in connection.execute("SELECT name FROM sqlite_schema WHERE type='table'")}
    if any(column[1] == 'handover_event_id' for column in connection.execute('PRAGMA table_info(device_assignments)')):
        dependencies.append(('device_assignments', 'Device handover history',
                             'SELECT device_id FROM device_assignments WHERE handover_event_id IS NOT NULL'))
    sources = [(label, query) for table, label, query in dependencies if table in tables]
    if not sources:
        return set()

    # All SQL fragments are fixed above. Consolidate the relationship categories
    # without selecting recipient, Supplier, stock or ticket details.
    relationships = ' UNION '.join(f'SELECT device_id, ? FROM ({query})' for _, query in sources)
    protected = {}
    for identity, name, raw, label in connection.execute(f'''
        WITH relationships(device_id, label) AS ({relationships})
        SELECT d.id, d.name, d.record_json, r.label
        FROM relationships r JOIN inventory_devices d ON d.id=r.device_id
        ORDER BY d.name, d.id, r.label COLLATE NOCASE
    ''', [label for label, _ in sources]):
        protected.setdefault(identity, (name, raw, []))[2].append(label)

    incoming = {}
    for record in records:
        identity = record.get('id')
        if isinstance(identity, str) and identity in protected:
            incoming.setdefault(identity, []).append(record)

    conflicts = []
    for identity, (name, raw, labels) in protected.items():
        matches = incoming.get(identity, [])
        if matches == [json.loads(raw)]:
            continue
        reason = 'changed in the backup' if matches else 'missing from the backup'
        display_name = ' '.join(name.split())
        conflicts.append(f'{display_name} — {reason} ({", ".join(labels)})')
    if conflicts:
        raise ProtectedDeviceConflict('\n'.join([
            'These Devices have protected history or relationships:',
            *conflicts,
            'No inventory or associated records have been changed.',
        ]))
    return set(protected)


def _write_detached(connection: sqlite3.Connection, data, *, clean_start=False):
    """Replace validated inventory inside the caller's transaction."""
    if not clean_start:
        from .connected_device_types import validate_legacy_connected_device_keys
        validate_legacy_connected_device_keys(data)
    if has_advanced_inventory_schema(connection):
        if clean_start:
            for table, _, _ in ADVANCED_INVENTORY_TABLES.values():
                connection.execute(f'DELETE FROM {table}')
        else:
            require_legacy_replacement_compatible(connection)
    if not clean_start and (connection.execute("SELECT 1 FROM inventory_devices WHERE json_type(record_json,'$.dhcpReservation') IS NOT NULL LIMIT 1").fetchone() or
            connection.execute("SELECT 1 FROM inventory_ip_allocations WHERE json_extract(record_json,'$.status')='DHCP Reservation' OR json_type(record_json,'$.staticInDhcpPoolConfirmed') IS NOT NULL LIMIT 1").fetchone()):
        raise ImportRejected('Legacy replacement cannot remove fixed DHCP reservation or in-pool static confirmation data. Use matching-version SQLite recovery.')
    reset_subnet_vlan_associations(connection)
    retained_devices = retain_protected_devices(connection, data.get('devices', []),
                                                 clean_start=clean_start)
    if retained_devices:
        # Give retained rows temporary positions so imports can reorder them.
        # The existing names, identities and revision numbers stay intact.
        first_position = connection.execute(
            'SELECT min(0,coalesce(min(ordinal),0)) FROM inventory_devices'
        ).fetchone()[0]
        connection.executemany('UPDATE inventory_devices SET ordinal=? WHERE id=?',
                               ((first_position-index, identity)
                                for index, identity in enumerate(sorted(retained_devices), start=1)))
        connection.execute('DELETE FROM inventory_devices WHERE ordinal>=?', (first_position,))
        connection.execute('DELETE FROM device_edit_reservations')
    else:
        connection.execute('DELETE FROM inventory_devices')
    for table in (*COLLECTIONS.values(), 'inventory_ip_allocations', 'inventory_settings'):
        if table != 'inventory_devices':
            connection.execute('DELETE FROM ' + table)
    for name, table in COLLECTIONS.items():
        for ordinal, record in enumerate(data.get(name, [])):
            identifier = record.get("id")
            if not isinstance(identifier, str) or not identifier:
                raise ImportRejected("Missing ID in " + name)
            if name == "devices":
                if identifier in retained_devices:
                    connection.execute('UPDATE inventory_devices SET ordinal=? WHERE id=?', (ordinal, identifier))
                    continue
                device_name = record.get("name")
                if not isinstance(device_name, str) or not device_name:
                    raise ImportRejected("Missing device name")
                connection.execute(
                    "INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
                    (identifier, device_name, _json(record), ordinal),
                )
            elif name == "rackAccessories":
                connection.execute(
                    "INSERT INTO inventory_rack_accessories(id,rack_id,record_json,ordinal) VALUES(?,?,?,?)",
                    (identifier, record.get("rackId", ""), _json(record), ordinal),
                )
            else:
                connection.execute(
                    "INSERT INTO " + table + "(id,record_json,ordinal) VALUES(?,?,?)",
                    (identifier, _json(record), ordinal),
                )
    populate_subnet_vlan_associations(connection, data["subnets"], data["vlans"])
    for ip, record in data["ipAllocations"].items():
        connection.execute(
            "INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?)",
            (ip, _json(record)),
        )
    # Preserve optional and historical top-level inventory settings.
    # Backup metadata is not authoritative inventory state.
    for key, value in data.items():
        if key not in COLLECTIONS and key not in ("ipAllocations", "caffootBackup"):
            connection.execute(
                "INSERT INTO inventory_settings(key,value_json) VALUES(?,?)",
                (key, _json(value)),
            )


def stage_inventory(connection: sqlite3.Connection, data, *, pre_write_check=None):
    """Save already-reviewed inventory as one complete database transaction.

    The protected import service calls this after its permission and review checks.
    """
    connection.execute("BEGIN IMMEDIATE")
    try:
        if pre_write_check is not None:
            pre_write_check(connection)
        _write_detached(connection, data)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def require_legacy_replacement_compatible(connection):
    """Prevent replacement of relationships the legacy export cannot represent."""
    from .connected_device_types import CONNECTED_DEVICE_TYPES

    type_placeholders = ', '.join('?' for _ in CONNECTED_DEVICE_TYPES)
    if connection.execute(f"""
            SELECT 1 FROM inventory_devices WHERE json_extract(record_json, '$.type') IN ({type_placeholders}) LIMIT 1
            """, CONNECTED_DEVICE_TYPES).fetchone():
        raise ImportRejected('Legacy replacement cannot remove Connected Infrastructure Devices. Use matching-version SQLite recovery.')
    tables = {name for name, in connection.execute("SELECT name FROM sqlite_schema WHERE type='table'")}
    if ('inventory_dependencies' in tables and
            connection.execute('SELECT 1 FROM inventory_dependencies LIMIT 1').fetchone()):
        raise ImportRejected('Legacy replacement cannot remove documented dependencies. Use matching-version SQLite recovery.')
    connected_tables = ('connected_network_endpoints', 'connected_physical_ports', 'connected_wall_sockets',
                        'connected_power_feeds', 'connected_vlan_memberships')
    if any(connection.execute(f'SELECT 1 FROM {table} LIMIT 1').fetchone()
           for table in connected_tables if table in tables):
        raise ImportRejected('Legacy replacement cannot remove Connected Infrastructure records. Use matching-version SQLite recovery.')
    if not has_advanced_inventory_schema(connection):
        return
    has_active_data = any(connection.execute(f'SELECT 1 FROM {table} LIMIT 1').fetchone()
                          for table, _, _ in ADVANCED_INVENTORY_TABLES.values())
    has_ipv6 = connection.execute("""
        SELECT 1 FROM inventory_subnets WHERE instr(json_extract(record_json, '$.cidr'), ':') > 0 LIMIT 1
    """).fetchone()
    if has_active_data or has_ipv6:
        raise ImportRejected('Legacy replacement cannot remove active Batch 1 inventory. Use matching-version SQLite recovery.')

    from .normalisation_validation import _number

    scopes = set()
    for raw, in connection.execute("SELECT record_json FROM inventory_subnets"):
        subnet = json.loads(raw)
        if subnet.get("kind") not in (None, "", "network"):
            continue
        number = _number(subnet.get("vlan"))
        if not number.is_integer() or not 1 <= number <= 4094:
            continue
        identity = (subnet.get("parentId") or "", number)
        if identity in scopes:
            raise ImportRejected('Legacy replacement cannot remove shared VLAN associations. Use matching-version SQLite recovery.')
        scopes.add(identity)
    if not legacy_can_represent_subnet_vlan_associations(connection):
        raise ImportRejected('Legacy replacement cannot preserve subnet VLAN associations exactly. Use matching-version SQLite recovery.')


def reconstruct_inventory(connection: sqlite3.Connection):
    """Rebuild source-shaped collections; retain optional top-level settings."""
    result = InventorySnapshot(connection)
    for name, table in COLLECTIONS.items():
        result[name] = [
            json.loads(row[0]) for row in connection.execute(
                "SELECT record_json FROM " + table + " ORDER BY ordinal"
            )
        ]
    result["ipAllocations"] = {
        ip: json.loads(raw) for ip, raw in connection.execute(
            "SELECT ip,record_json FROM inventory_ip_allocations ORDER BY rowid"
        )
    }
    for key, raw in connection.execute(
        "SELECT key,value_json FROM inventory_settings"
    ):
        result[key] = json.loads(raw)
    return result


def shared_location_names(state):
    """Reuse saved names and recorded Device/Rack locations without rewriting records."""
    saved = state.get("deviceLocations", [])
    values = [*(saved if isinstance(saved, list) else []), "Unknown"]
    for collection in ("devices", "racks"):
        values.extend(record.get("location") for record in state.get(collection, []))
    return list(dict.fromkeys(value for value in values
                              if isinstance(value, str) and value.strip()
                              and value not in ("Blank", "Racked", "__caffoot_create_location__")))


def read_shared_location_names(connection):
    """Read shared names without reconstructing unrelated inventory records."""
    row = connection.execute("SELECT value_json FROM inventory_settings WHERE key='deviceLocations'").fetchone()
    state = {"deviceLocations": json.loads(row[0]) if row else []}
    for collection in ("devices", "racks"):
        state[collection] = [{"location": location} for (location,) in connection.execute(
            "SELECT json_extract(record_json,'$.location') FROM " + COLLECTIONS[collection] +
            " WHERE json_type(record_json,'$.location')='text' ORDER BY ordinal")]
    return shared_location_names(state)


def seed_mobile_working_location(connection):
    """Offer an optional shared location once without changing recorded equipment."""
    if any(name.casefold() == 'mobile working' for name in read_shared_location_names(connection)):
        return
    row = connection.execute("SELECT value_json FROM inventory_settings WHERE key='deviceLocations'").fetchone()
    names = json.loads(row[0]) if row else ['Unknown']
    if not isinstance(names, list):
        raise ValueError('Invalid saved Locations catalogue. No upgrade changes were saved.')
    connection.execute(
        "INSERT INTO inventory_settings(key,value_json) VALUES('deviceLocations',?) "
        "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
        (_json([*names, 'Mobile Working']),))


def retain_location_names(connection, state, previous_names):
    """Preserve prior names and include new names within the caller's transaction."""
    names = list(dict.fromkeys([*previous_names, *shared_location_names(state)]))
    if state.get("deviceLocations") != names:
        connection.execute(
            "INSERT INTO inventory_settings(key,value_json) VALUES('deviceLocations',?) "
            "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
            (json.dumps(names, ensure_ascii=False, allow_nan=False),))
