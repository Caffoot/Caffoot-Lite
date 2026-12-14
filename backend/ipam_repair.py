"""Published safe IPAM integrity repair, applied to central SQLite."""
import json
from .audit_events import attribute_event, audit_subject
import time
from datetime import datetime, timezone

from .application_integrity import validate_live_application_state as validate_detached_application_state
from .inventory import reconstruct_inventory
from .dhcp_claims import pool_networks, RESERVATION
from .ipam_validation import live_ip_belongs_to_subnet
from .advanced_inventory_storage import active_records, write_advanced_inventory
from .network_interfaces import canonical_ip, owning_addresses
from .normalisation_validation import validate_normalisation_devices
from .permissions import can_access
from .rack_validation import find_rack_import_conflicts


def plan_ipam_repairs(state):
    """Derive only the safe device-owned IPAM synchronisations in v1.3.3."""
    owners = {}
    for device in state["devices"]:
        for row in owning_addresses(device, state):
            canonical = canonical_ip(row['address'], historical=True)
            if canonical is not None:
                owners.setdefault(canonical, []).append((device, row))
    fixes = []
    for canonical, devices in owners.items():
        if len(devices) != 1:
            continue
        device, row = devices[0]
        ip = row['address']
        if row['mode'] != 'managed' or any(key != ip and canonical_ip(key, historical=True) == canonical
                                           for key in state['ipAllocations']):
            continue
        old_identity = active_records(state, 'ipAllocations').get(ip, {}).get('addressId')
        if old_identity and old_identity != row.get('id'):
            continue
        existing = state["ipAllocations"].get(ip)
        if pool_networks(state,ip) or row.get("reservation") == "dhcp" or (existing or {}).get("status") == RESERVATION:
            continue
        if not any(live_ip_belongs_to_subnet(ip, subnet.get("cidr"))
                   for subnet in state["subnets"]):
            continue
        if existing and existing.get("deviceId") not in (None, "", device["id"]):
            continue
        if existing and not existing.get("deviceId") and existing.get("status") \
                and existing["status"] != "Available":
            continue
        expected = {
            "status": "Reserved" if row.get("reservation") == "reserved" else "Assigned",
            "deviceId": device["id"], "hostname": device.get("name") or ""
        }
        if not existing or old_identity != row.get('id') or any(
                existing.get(key) != value for key, value in expected.items()):
            fixes.append({"ip": ip, "deviceId": device["id"],
                          "expected": expected, **({"addressId": row["id"]} if "id" in row else {})})
    return fixes


def apply_ipam_repairs(connection, account_id, expected_fixes):
    """Replan from locked SQLite state; never accept client-proposed allocation values."""
    if (not can_access(connection, account_id, "Devices") or
            not can_access(connection, account_id, "IPAM", edit=True)):
        raise PermissionError("Devices view and IPAM edit permissions required")
    if (not isinstance(expected_fixes, list) or not expected_fixes or
            any(not isinstance(item, dict) or
                set(item) != {"ip", "deviceId"} or
                not isinstance(item["ip"], str) or
                not isinstance(item["deviceId"], str)
                for item in expected_fixes)):
        raise ValueError("Invalid IPAM repair confirmation")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if (not can_access(connection, account_id, "Devices") or
                not can_access(connection, account_id, "IPAM", edit=True)):
            raise PermissionError("IPAM repair permission was revoked")
        state = reconstruct_inventory(connection)
        fixes = plan_ipam_repairs(state)
        supplied = [(item["ip"], item["deviceId"]) for item in expected_fixes]
        actual = [(fix["ip"], fix["deviceId"]) for fix in fixes]
        if supplied != actual:
            raise ValueError("Inventory changed. Preview repairs again.")
        active = {device_id for (device_id,) in connection.execute(
            "SELECT device_id FROM device_edit_reservations WHERE expires_at>?",
            (int(time.time()),)
        )}
        if any(fix["deviceId"] in active for fix in fixes):
            raise ValueError("An affected device is being edited by another user.")
        changes = []
        for fix in fixes:
            ip = fix["ip"]
            existing = state["ipAllocations"].get(ip)
            if (existing and existing.get("reservedForDeviceId") not in
                    (None, "", fix["deviceId"])):
                raise ValueError("IP address is reserved for another device")
            updated = dict(existing or {})
            updated.update(fix["expected"])
            state["ipAllocations"][ip] = updated
            if 'addressId' in fix:
                records = active_records(state, 'ipAllocations')
                records[ip] = {**records.get(ip, {}), 'addressId': fix['addressId']}
            action = "Updated" if existing else "Created"
            fields = ([key for key in dict.fromkeys((*existing, *updated))
                       if existing.get(key) != updated.get(key)][:16]
                      if existing else [])
            changes.append({
                "action": action, "kind": "IPAM", "label": ip, "fields": fields,
                **audit_subject("IPAM", ip, ip)
            })
        validate_normalisation_devices(state)
        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])
        conflicts = find_rack_import_conflicts(state)
        if conflicts:
            raise ValueError(conflicts[0])

        for fix in fixes:
            ip = fix["ip"]
            connection.execute(
                "INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) "
                "ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json",
                (ip, json.dumps(state["ipAllocations"][ip],
                                ensure_ascii=False, allow_nan=False))
            )
            if 'addressId' in fix:
                write_advanced_inventory(connection, 'ipAllocations', ip,
                             active_records(state, 'ipAllocations')[ip])
        event = {
            "at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "reason": "Confirmed IPAM repairs",
            "changes": changes[:60], "omitted": max(0, len(changes) - 60)
        }
        connection.execute(
            "INSERT INTO inventory_change_history(record_json) VALUES(?)",
            (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),)
        )
        connection.commit()
        return len(fixes)
    except BaseException:
        connection.rollback()
        raise
