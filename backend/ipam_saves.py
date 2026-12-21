"""SQLite-backed independent IPAM allocation changes."""
import json
from .audit_events import attribute_event, safe_inventory_differences, audit_subject
from datetime import datetime, timezone

from .application_integrity import validate_live_application_state as validate_detached_application_state
from .inventory import ReviewedInventoryConflict, reconstruct_inventory
from .dhcp_claims import pool_networks, STATIC_CONFIRMATION, RESERVATION
from .ipam_validation import IP_ALLOCATION_STATUSES
from .permissions import can_access
from .advanced_inventory_storage import preserve_fields, write_advanced_inventory
from .honeypots import stage_allocation_designation
from .network_interfaces import canonical_ip, owning_addresses


def gateway_addresses(subnets):
    """Compare gateways by address value, including historical IPv4 spellings."""
    return {canonical_ip(subnet.get("gateway"), historical=True) for subnet in subnets} - {None}


def visible_allocation(record, can_view_devices):
    """Omit the name used to identify a linked Device on the network when the reviewer cannot view Devices."""
    if record and not can_view_devices and (record.get('deviceId') or record.get('reservedForDeviceId')):
        return {key: value for key, value in record.items() if key != 'hostname'}
    return record


def change_independent_allocation(connection, account_id, ip, record, *, expected=None, confirmation=None, designation=None, reviewed=False):
    """Save or delete an unassigned IP allocation without altering device-owned links."""
    if not can_access(connection, account_id, "IPAM", edit=True):
        raise PermissionError("IPAM edit permission required")
    if not isinstance(ip, str) or not ip or (record is not None and not isinstance(record, dict)):
        raise ValueError("Invalid IPAM allocation")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "IPAM", edit=True):
            raise PermissionError("Section edit permission was revoked")
        state = reconstruct_inventory(connection)
        canonical = canonical_ip(ip, historical=True)
        if canonical is None:
            raise ValueError('Enter a valid IP allocation address')
        if canonical in gateway_addresses(state["subnets"]) and designation is None:
            raise ValueError("Gateway addresses are protected. Edit the network Device instead.")
        if record is not None and record.get("status") not in (*IP_ALLOCATION_STATUSES, RESERVATION):
            raise ValueError("Choose Available, Assigned or Reserved for the IP allocation.")
        before = state["ipAllocations"].get(ip)
        if reviewed and designation is None:
            visible_before = visible_allocation(before, can_access(connection, account_id, 'Devices'))
            if expected != visible_before:
                raise ReviewedInventoryConflict('This IP address has changed. Review the latest details before saving.')
            if record is not None and visible_before is not before and 'hostname' in before:
                record = {**record, 'hostname': before['hostname']}
        if record is not None:
            record = preserve_fields(dict(record), before or {}, ('addressId', 'honeypot'))
        if designation is not None:
            safe_before = visible_allocation(before, can_access(connection, account_id, 'Devices'))
            if expected != safe_before or before is None:
                raise ValueError('Address changed. Review the recorded IPAM allocation again.')
            if record != safe_before:
                raise ValueError('Save a honeypot designation separately from allocation changes')
            record = before
        if canonical.version == 6 and (ip != str(canonical) or record and record.get('status') == RESERVATION):
            raise ValueError('Use a canonical IPv6 address without a DHCP reservation')
        if designation is None:
            if record and record.get('status') not in ('Available',None,'') and any((before or {}).get(k) != record.get(k) for k in ('status','deviceId','reservedForDeviceId')):
                if any(key != ip and canonical_ip(key, historical=True) == canonical for key in state['ipAllocations']):
                    raise ValueError('Resolve the existing IP alias before changing this claim')
            if record and record.get('status') == RESERVATION and record.get('reservedForDeviceId') and not any(d['id'] == record['reservedForDeviceId'] for d in state['devices']):
                raise ValueError('DHCP Reservation references an unavailable Device')
            special = bool(pool_networks(state,ip) or before and before.get('status') == RESERVATION)
            notes_only = bool(before and record and {key for key in set(before)|set(record)
                                                     if before.get(key)!=record.get(key)} <= {'notes'})
            def unclaimed(value):
                return (not value or value.get('status') in (None, '', 'Available') and
                        not value.get('deviceId') and not value.get('reservedForDeviceId') and
                        STATIC_CONFIRMATION not in value)
            note_only_available = bool(record and record.get('status') == 'Available' and
                                       unclaimed(record) and unclaimed(before))
            if special and not note_only_available and not notes_only:
                if before != expected or not isinstance(confirmation,dict) or confirmation.get('confirmed') is not True:
                    raise ValueError('Review and confirm this individual pool address before saving')
                if record and record.get('status') == 'Assigned' and confirmation.get('staticAcknowledged') is not True:
                    raise ValueError('Acknowledge the real DHCP server exclusion warning')
                if record and record.get('status') == 'Reserved':
                    raise ValueError('Ordinary Reserved addresses must remain outside DHCP pools')
            if record and record.get('reservedForDeviceId') and record.get('reservedForDeviceId') != (before or {}).get('reservedForDeviceId'):
                if not any(d['id'] == record['reservedForDeviceId'] for d in state['devices']):
                    raise ValueError('Reservation references a missing Device')
            if record and STATIC_CONFIRMATION in record and not (before or {}).get(STATIC_CONFIRMATION) and not special:
                raise ValueError('Static confirmation requires an authorised in-pool review')
            if before and before.get("deviceId"):
                if (record is None or
                        {key for key in set(before) | set(record)
                         if before.get(key) != record.get(key)} - {"notes"}):
                    raise ValueError("Device-linked IP assignments must be edited through the device")
            elif record is not None and record.get("deviceId"):
                raise ValueError("Device-linked IP assignments must be edited through the device")
            if record is not None and not record.get('deviceId'):
                record = dict(record)
                if special and record.get('status') == 'Assigned' and not notes_only:
                    record[STATIC_CONFIRMATION] = True
                elif record.get('status') != 'Assigned' or not pool_networks(state,ip):
                    record.pop(STATIC_CONFIRMATION,None)
        changed_designation = stage_allocation_designation(state, ip, before, record, designation)
        if record is None:
            if before is None:
                raise ValueError("IPAM allocation not found")
            del state["ipAllocations"][ip]
        else:
            state["ipAllocations"][ip] = record
        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])
        if record is None:
            connection.execute("DELETE FROM inventory_ip_allocations WHERE ip=?", (ip,))
        else:
            connection.execute(
                "INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) "
                "ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json",
                (ip, json.dumps(record, ensure_ascii=False, allow_nan=False)),
            )
        if changed_designation is not None:
            write_advanced_inventory(connection, 'ipAllocations', ip, changed_designation)
        if before != record or changed_designation is not None:
            action = "Created" if before is None else "Deleted" if record is None else "Updated"
            fields = ([key for key in dict.fromkeys((*before, *record))
                       if before.get(key) != record.get(key)][:16]
                      if action == "Updated" else [])
            if changed_designation is not None:
                fields.append("Honeypot")
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Inventory saved",
                     "changes": [{"action": action, "kind": "IPAM",
                                  "label": ip, "fields": fields, **audit_subject("IPAM", ip, ip),
                                  **safe_inventory_differences(before, record, "ipAllocations")}],
                     "omitted": 0}
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),),
            )
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def change_bulk_allocations(connection, account_id, changes, *, reviewed=False):
    """Commit the published bulk IP reservation/release preview atomically."""
    if not can_access(connection, account_id, "IPAM", edit=True):
        raise PermissionError("IPAM edit permission required")
    if not isinstance(changes, list) or not 1 <= len(changes) <= 512:
        raise ValueError("Bulk IPAM operation must contain 1 to 512 addresses")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "IPAM", edit=True):
            raise PermissionError("Section edit permission was revoked")
        state = reconstruct_inventory(connection)
        can_view_devices = can_access(connection, account_id, 'Devices')
        gateways = gateway_addresses(state["subnets"])
        recorded_addresses = {canonical_ip(row['address'], historical=True)
                              for device in state["devices"] for row in owning_addresses(device, state)}
        seen = set()
        updates = []
        for change in changes:
            if (not isinstance(change, dict) or set(change) != ({"ip", "record", "expected"} if reviewed else {"ip", "record"}) or
                    not isinstance(change["ip"], str) or not isinstance(change["record"], dict)):
                raise ValueError("Invalid bulk IPAM change")
            ip, record = change["ip"], change["record"]
            canonical = canonical_ip(ip, historical=True)
            if not canonical or canonical.version != 4:
                raise ValueError('Bulk address changes require IPv4')
            if ip in seen:
                raise ValueError("Duplicate IPAM address in bulk operation")
            seen.add(ip)
            previous = state["ipAllocations"].get(ip)
            if reviewed:
                expected = change['expected']
                visible_previous = visible_allocation(previous, can_view_devices)
                if expected is not None and not isinstance(expected, dict):
                    raise ValueError('Invalid reviewed allocation')
                if record.get('status') == 'Available':
                    if (previous is None or expected is None or
                            {key: value for key, value in expected.items() if key not in ('notes', 'hostname')} !=
                            {key: value for key, value in visible_previous.items() if key not in ('notes', 'hostname')}):
                        raise ReviewedInventoryConflict('An IP address has changed. Review the bulk changes again.')
                    record = {**previous, 'status': 'Available', 'deviceId': '', 'reservedForDeviceId': ''}
                elif expected != visible_previous:
                    raise ReviewedInventoryConflict('An IP address has changed. Review the bulk changes again.')
                elif visible_previous is not previous and 'hostname' in previous:
                    record = {**record, 'hostname': previous['hostname']}
            record = preserve_fields(dict(record), previous or {}, ('addressId', 'honeypot'))
            if any(key != ip and canonical_ip(key, historical=True) == canonical for key in state['ipAllocations']):
                raise ValueError('Resolve the existing numeric IPv4 alias before a bulk claim')
            if (pool_networks(state,ip) or (previous or {}).get('status') == RESERVATION or STATIC_CONFIRMATION in record or canonical in gateways or canonical in recorded_addresses or
                    (previous and (previous.get("deviceId") or previous.get("status") == "Assigned")) or
                    record.get("deviceId") or record.get("status") not in ("Reserved", "Available")):
                raise ValueError("Protected IP address " + ip + " cannot be changed in bulk")
            stage_allocation_designation(state, ip, previous, record, None)
            state["ipAllocations"][ip] = record
            if previous != record:
                updates.append((ip, record, previous))

        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])
        for ip, record, _ in updates:
            connection.execute(
                "INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) "
                "ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json",
                (ip, json.dumps(record, ensure_ascii=False, allow_nan=False)),
            )
        if updates:
            events = [{"action": "Created" if previous is None else "Updated",
                       "kind": "IPAM", "label": ip, "fields": [], **audit_subject("IPAM", ip, ip),
                       **safe_inventory_differences(previous, record, "ipAllocations")}
                      for ip, record, previous in updates[:16]]
            entry = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Bulk IPAM saved", "changes": events,
                     "omitted": max(0, len(updates) - len(events))}
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, entry), ensure_ascii=False),),
            )
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
