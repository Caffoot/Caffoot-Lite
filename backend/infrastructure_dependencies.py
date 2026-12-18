"""Save and project documented infrastructure Device dependencies."""

from uuid import uuid4

from .audit_events import audit_subject, record_actor_event
from .permissions import can_access


DEPENDENCY_TYPES = (
    "Storage", "Network Infrastructure", "DNS Service", "DHCP Service",
    "Authentication", "Application Service", "Other",
)
_INFRASTRUCTURE_TYPES = frozenset((
    "Server - Physical", "NAS", "Switch", "Layer 3 Switch", "Router",
    "Firewall", "Access Point", "Wireless LAN Controller",
))
_VIRTUAL_TYPES = frozenset(("Server - Virtual", "Virtual Machine"))
_DEPENDENCY_FIELDS = frozenset(("id", "sourceDeviceId", "targetDeviceId", "dependencyType", "notes"))


DEPENDENCY_REQUEST_BYTES = 32768


def unique_dependency_fields(pairs):
    """Reject ambiguous repeated JSON fields before validation."""
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate dependency field.")
    return fields


class StaleDependency(ValueError):
    """A reviewed dependency no longer matches the saved record."""


def create_dependency_tables(connection):
    """Add the dependency storage without independently committing the upgrade."""
    connection.execute("""
        CREATE TABLE inventory_dependencies (
            id TEXT PRIMARY KEY NOT NULL,
            source_device_id TEXT NOT NULL REFERENCES inventory_devices(id) ON DELETE RESTRICT,
            target_device_id TEXT NOT NULL REFERENCES inventory_devices(id) ON DELETE RESTRICT,
            dependency_type TEXT NOT NULL CHECK (dependency_type IN (
                '', 'Storage', 'Network Infrastructure', 'DNS Service', 'DHCP Service',
                'Authentication', 'Application Service', 'Other')),
            notes TEXT NOT NULL CHECK (length(notes) <= 1000),
            CHECK (source_device_id <> target_device_id),
            UNIQUE (source_device_id, target_device_id, dependency_type, notes)
        )
    """)
    connection.execute("""
        CREATE INDEX inventory_dependencies_target
        ON inventory_dependencies(target_device_id)
    """)


def validate_dependency_storage(connection):
    """Require the dependency table and its expected fields at startup."""
    connection.execute("""
        SELECT id, source_device_id, target_device_id, dependency_type, notes
        FROM inventory_dependencies LIMIT 0
    """)


def is_dependency_device(record):
    """Use actual Device Type and virtual identity, not display names."""
    return bool(record and (
        record.get("isVirtual") is True or record.get("type") in _VIRTUAL_TYPES or
        record.get("type") in _INFRASTRUCTURE_TYPES
    ))


def _read_devices(connection):
    """Read only Device fields needed by the dependency projection."""
    return {
        identity: dict(id=identity, name=name, type=kind, isVirtual=virtual == 1, virtualHostId=host)
        for identity, name, kind, virtual, host in connection.execute("""
            SELECT id, name, json_extract(record_json, '$.type'),
                   json_extract(record_json, '$.isVirtual'),
                   json_extract(record_json, '$.virtualHostId')
            FROM inventory_devices
        """)
    }


def _record(row):
    if row is None:
        return None
    identity, source, target, kind, notes = row
    return dict(id=identity, sourceDeviceId=source, targetDeviceId=target, dependencyType=kind or None, notes=notes)


def _records(connection):
    return [_record(row) for row in connection.execute("""
            SELECT id, source_device_id, target_device_id, dependency_type, notes
            FROM inventory_dependencies
            ORDER BY source_device_id, target_device_id, dependency_type, id
        """)
    ]


def _vm_host_relationship(source, target):
    return (source["id"] != target["id"] and source["virtualHostId"] == target["id"]
            and (source["isVirtual"] or source["type"] in _VIRTUAL_TYPES)
            and not target["isVirtual"] and target["type"] == "Server - Physical")


def project_dependencies(connection, account_id):
    """Return one authorised record per direction, plus live saved VM hosting."""
    if not can_access(connection, account_id, "Devices"):
        return []
    devices = _read_devices(connection)
    explicit = _records(connection)
    rows = [dict(row, derived=False, vmHosting=False) for row in explicit]
    # If a VM subsequently moves to an already documented untyped provider,
    # annotate one matching relationship without hiding its notes or another
    # distinct dependency. The VM editor remains the only host writer.
    untyped_pairs = {}
    for row in rows:
        if row["dependencyType"] is None:
            untyped_pairs.setdefault((row["sourceDeviceId"], row["targetDeviceId"]), row)
    for source in devices.values():
        host = source["virtualHostId"]
        target = devices.get(host) if isinstance(host, str) else None
        if target and _vm_host_relationship(source, target):
            pair = (source["id"], target["id"])
            if pair in untyped_pairs:
                untyped_pairs[pair]["vmHosting"] = True
            else:
                rows.append(dict(id="vm-host:" + source["id"], sourceDeviceId=source["id"],
                                 targetDeviceId=target["id"], dependencyType=None,
                                 notes="", derived=True, vmHosting=True))
    return rows


def dependency_trace(records, start_device, *, reverse=False):
    """Follow only projected edges and terminate on mutual or circular dependencies."""
    by_endpoint = {}
    source_key, target_key = ("targetDeviceId", "sourceDeviceId") if reverse else ("sourceDeviceId", "targetDeviceId")
    for record in records:
        by_endpoint.setdefault(record[source_key], []).append(record)
    pending, visited, ordered = [start_device], set(), []
    for device in pending:
        if device in visited:
            continue
        visited.add(device)
        for record in by_endpoint.get(device, ()):
            ordered.append(record)
            if record[target_key] not in visited:
                pending.append(record[target_key])
    return ordered


def _dependency_input(record, identity, devices):
    if not isinstance(record, dict) or set(record) - _DEPENDENCY_FIELDS or record.get("id", identity) != identity:
        raise ValueError("Invalid dependency record.")
    source, target = record.get("sourceDeviceId"), record.get("targetDeviceId")
    if (not isinstance(source, str) or not isinstance(target, str) or
            not is_dependency_device(devices.get(source)) or not is_dependency_device(devices.get(target))):
        raise ValueError("Choose two eligible infrastructure Devices.")
    if source == target:
        raise ValueError("A Device cannot depend on itself.")
    kind = record.get("dependencyType")
    if kind not in ("", None) and kind not in DEPENDENCY_TYPES:
        raise ValueError("Choose a valid Dependency Type or leave it unselected.")
    notes = record.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 1000 or "\x00" in notes:
        raise ValueError("Enter dependency notes of at most 1,000 characters.")
    return dict(id=identity, sourceDeviceId=source, targetDeviceId=target,
                dependencyType=kind or None, notes=notes.strip())


def _audit_endpoint(device):
    subject = audit_subject("Device", device["id"], device["name"]).get("recordSubject", {})
    return subject.get("name") or "Device"


def _audit_values(record, devices):
    if record is None:
        return None
    return {
        "Depends On": _audit_endpoint(devices[record["targetDeviceId"]]),
        "Dependency Type": record["dependencyType"],
    }


def change_dependency(connection, account_id, dependency_id, record, *, expected):
    """Create, edit or remove one relationship using an authorised stale check."""
    if not can_access(connection, account_id, "Devices", edit=True):
        raise PermissionError("Devices Edit permission required.")
    if dependency_id is not None and (not isinstance(dependency_id, str) or not dependency_id or
                                      len(dependency_id) > 120 or dependency_id.startswith("vm-host:")):
        raise ValueError("Invalid dependency identity.")
    if dependency_id is None and (expected is not None or record is None):
        raise ValueError("Invalid dependency operation.")
    identity = dependency_id or str(uuid4())
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "Devices", edit=True):
            raise PermissionError("Devices Edit permission was revoked.")
        previous = _record(connection.execute("""
            SELECT id, source_device_id, target_device_id, dependency_type, notes
            FROM inventory_dependencies WHERE id = ?
        """, (identity,)).fetchone())
        if (previous is None and dependency_id is not None) or previous != expected:
            raise StaleDependency("Dependency changed. Review it again before saving.")
        devices = _read_devices(connection)
        saved = _dependency_input(record, identity, devices) if record is not None else None
        if previous == saved:
            connection.commit()
            return saved
        if saved is None:
            connection.execute("DELETE FROM inventory_dependencies WHERE id = ?", (identity,))
        else:
            source = devices[saved["sourceDeviceId"]]
            target = devices[saved["targetDeviceId"]]
            values = (source["id"], target["id"], saved["dependencyType"] or "", saved["notes"], identity)
            if connection.execute("""
                SELECT 1 FROM inventory_dependencies
                WHERE source_device_id = ? AND target_device_id = ? AND dependency_type = ?
                  AND notes = ? AND id <> ? LIMIT 1
            """, values).fetchone():
                raise ValueError("This dependency is already recorded.")
            same_pair = previous and all(previous[field] == saved[field] for field in (
                "sourceDeviceId", "targetDeviceId", "dependencyType"))
            if saved["dependencyType"] is None and not same_pair and _vm_host_relationship(source, target):
                raise ValueError("The virtual machine hosting dependency is already recorded.")
            if previous is None:
                connection.execute("""
                    INSERT INTO inventory_dependencies
                        (source_device_id, target_device_id, dependency_type, notes, id)
                    VALUES (?, ?, ?, ?, ?)
                """, values)
            else:
                connection.execute("""
                    UPDATE inventory_dependencies
                    SET source_device_id = ?, target_device_id = ?, dependency_type = ?, notes = ?
                    WHERE id = ?
                """, values)
        audited = saved or previous
        subject = devices[audited["sourceDeviceId"]]
        target = devices[audited["targetDeviceId"]]
        record_actor_event(
            connection, account_id, kind="Device",
            action="Deleted" if saved is None else ("Created" if previous is None else "Updated"),
            label=f"{_audit_endpoint(subject)} → {_audit_endpoint(target)}", reason="Inventory saved",
            fields=("Infrastructure Dependency",),
            before=_audit_values(previous, devices), after=_audit_values(saved, devices),
            subject=("Device", subject["id"], subject["name"]),
        )
        connection.commit()
        return saved
    except BaseException:
        connection.rollback()
        raise


def require_device_dependencies_resolved(connection, previous_device, proposed_device=None):
    """Guard an existing Device delete or change to an ineligible type."""
    if proposed_device is not None and (
            is_dependency_device(proposed_device) or
            (previous_device.get("type"), previous_device.get("isVirtual")) ==
            (proposed_device.get("type"), proposed_device.get("isVirtual"))):
        return
    if not connection.execute(
            "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='inventory_dependencies'").fetchone():
        return
    identity = previous_device["id"]
    if connection.execute("""
        SELECT 1 FROM inventory_dependencies
        WHERE source_device_id = ? OR target_device_id = ? LIMIT 1
    """, (identity, identity)).fetchone():
        raise ValueError("Resolve this Device's documented dependencies before changing its type or deleting it.")
