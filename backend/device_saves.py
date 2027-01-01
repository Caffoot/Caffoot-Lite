"""Reserved device record saves against the authoritative SQLite inventory."""
import json
from .audit_events import attribute_event, safe_device_differences, safe_inventory_differences, audit_subject
import time
from datetime import datetime, timezone

from .advanced_inventory_storage import active_records, preserve_device_collisions, write_advanced_inventory
from .interface_address_saves import (change_address_ownership, prepare_interface_save, stage_independent_port_groups,
                                      persist_interface_allocations)
from .virtual_drives import preserve_virtual_disk_history, stage_virtual_drives, persist_virtual_drives
from .honeypots import require_honeypot_release, stage_device_designations
from .network_interfaces import SUMMARY_FIELDS, canonical_ip, effective_addresses, validate_port_groups
from .application_integrity import validate_live_application_state as validate_detached_application_state
from .device_addresses import prepare_device_address, prepare_device_dhcp, is_basic_address
from .device_rack_fields import directly_mounted, prepare_device_rack_fields, rack_room
from .device_placement import validate_new_device_placement
from .dhcp_claims import require_address_review, pool_networks, expected_status, STATIC_CONFIRMATION, RESERVATION
from .device_storage import validate_device_storage
from .device_types import LEGACY_SERVICES, POE_TYPES, TYPE_GROUPS
from .ticket_software import SERVICES
from .connection_points import check_equipment
from .infrastructure import save_connections
from .device_hardware import preserve_hardware_history, validate_device_hardware
from .equipment_lifecycle import (UNCHANGED_LIFECYCLE, require_selectable_device_type,
                                  write_device_lifecycle)
from .equipment_suppliers import device_supplier_values, write_device_supplier
from .inventory import ReviewedInventoryConflict, reconstruct_inventory, shared_location_names
from .normalisation_validation import validate_normalisation_devices
from .permissions import can_access, feature_enabled
from .device_edit_reservations import (active_device_reservation, consume_device_reservation,
                                       require_device_reservation, require_reservation_access)
from .service_desk_schema import has_service_desk_storage
from .rack_validation import find_rack_import_conflicts


class DeviceIdentityConflict(ValueError):
    """A normal edit cannot replace the identity of recorded equipment."""


UNCHANGED_SUPPLIER = object()

_RACK_PLACEMENT_FIELDS = frozenset((
    "rackId", "face", "rackUStart", "rackUEnd", "rackUHeight", "mountType",
    "rackShelfAccessoryId", "rackSide",
))

_GUEST_FIELDS = frozenset((
    "virtualHostId", "status", "virtualPlatform",
    "previousVirtualHosts", "previousVirtualPlatforms",
))


_VM_POWER_STATUSES = ("Powered On", "Powered Off")


def _is_vm(record):
    return bool(record.get("isVirtual")) or record.get("type") in ("Server - Virtual", "Virtual Machine")


def validate_device_poe(record, previous=None):
    """Check changed PoE details without rewriting historical or imported records."""
    details = record.get('typeDetails') if isinstance(record.get('typeDetails'), dict) else {}
    older = previous.get('typeDetails') if previous and isinstance(previous.get('typeDetails'), dict) else {}
    keys = ('poeSupport', 'poePortCount')
    # Firewall port totals are new physical fields. Keep unrelated legacy VM data,
    # but do not add or change that physical field through a virtual Firewall save.
    if (record.get('type') == 'Firewall' and _is_vm(record) and 'portCount' in details
            and (previous is None or 'portCount' not in older or
                 type(details['portCount']) is not type(older['portCount']) or details['portCount'] != older['portCount'])):
        raise ValueError('Number Of Ports is only available for physical Firewalls.')
    if (previous is not None and record.get('type') == previous.get('type') and _is_vm(record) == _is_vm(previous)
            and all((key in details, type(details.get(key)), details.get(key)) ==
                    (key in older, type(older.get(key)), older.get(key))
                    for key in (*keys, 'portCount'))):
        return
    if not any(key in details for key in keys):
        return
    if record.get('type') not in POE_TYPES or _is_vm(record):
        if previous is not None and record.get('type') == previous.get('type') and _is_vm(record) == _is_vm(previous) and all(
                (key in details, type(details.get(key)), details.get(key)) ==
                (key in older, type(older.get(key)), older.get(key)) for key in keys):
            return
        raise ValueError('PoE output details are only available for supported physical Devices.')
    support = details.get('poeSupport')
    if support not in ('none', 'all', 'some'):
        raise ValueError('Select a valid PoE capability, or leave it Not Recorded.')
    if 'poePortCount' not in details:
        return
    if support != 'some':
        raise ValueError('A recorded PoE count requires Some Ports Support PoE.')
    count, total = details['poePortCount'], details.get('portCount')
    # Existing port choices are strings; a PoE count is stored as an integer.
    if isinstance(total, str) and total.isascii() and total.isdigit():
        total = int(total)
    if (type(count) is not int or not 0 < count <= 9007199254740991
            or type(total) is not int or not 0 < total <= 9007199254740991 or count >= total):
        raise ValueError('Enter a positive whole PoE count below a known total number of ports, or leave the count blank.')


def _hosting_enabled(record):
    details = record.get("typeDetails")
    return ((isinstance(details, dict) and details.get("serverService_Hypervisor") is True)
            or record.get("serverService_Hypervisor") is True)


def _eligible_hypervisor(record):
    return (record.get("type") == "Server - Physical" and not _is_vm(record)
            and record.get("status") != "Retired" and _hosting_enabled(record))


def _host_losing_eligibility(previous, record):
    return (previous.get("type") == "Server - Physical" and (
        (previous.get("status") != "Retired" and record.get("status") == "Retired")
        or (_hosting_enabled(previous) and not _hosting_enabled(record))
        or record.get("type") != "Server - Physical"
        or (_eligible_hypervisor(previous) and not _eligible_hypervisor(record))))


def require_host_guests_resolved(devices, previous, record):
    """Protect host changes made outside the normal Device editor."""
    if _host_losing_eligibility(previous, record) and any(
            guest.get("id") != previous["id"] and guest.get("virtualHostId") == previous["id"]
            for guest in devices):
        raise ValueError("Migrate or delete every hosted virtual machine before removing hosting.")


def _validate_vm_record(devices, record, previous=None):
    """Validate new relationships and power changes without revalidating legacy data."""
    virtual = _is_vm(record)
    if previous is not None and (virtual != _is_vm(previous)
            or (virtual and previous.get("type") != record.get("type"))):
        raise ValueError("Device physical/virtual identity and VM purpose cannot be changed.")
    if previous is None and virtual and record.get("type") not in (
            "Server - Virtual", "Desktop", "Firewall", "Router", "NAS", "Wireless LAN Controller"):
        raise ValueError("Select a valid virtual machine purpose.")
    status_changed = previous is None or record.get("status") != previous.get("status")
    host_id = record.get("virtualHostId")
    host_changed = previous is None or (host_id or "") != (previous.get("virtualHostId") or "")
    if not virtual:
        if status_changed and record.get("status") in _VM_POWER_STATUSES:
            raise ValueError("Power status is only available for virtual machines.")
        if host_changed and host_id:
            raise ValueError("Only virtual machines can select a physical Hypervisor host.")
        return
    if status_changed and record.get("status") not in _VM_POWER_STATUSES:
        raise ValueError("Choose Powered On or Powered Off for the virtual machine.")
    if host_changed or status_changed:
        host = next((item for item in devices if item.get("id") == host_id
                     and item.get("id") != record["id"] and _eligible_hypervisor(item)), None)
        if host is None:
            raise ValueError("Select an eligible physical Hypervisor host for the virtual machine.")
        if host_changed:
            details = host.get("typeDetails")
            product = details.get("hypervisorProduct") if isinstance(details, dict) else None
            if isinstance(product, str) and product.strip() and record.get("virtualPlatform") != product.strip():
                raise ValueError("The virtual machine must inherit its destination Hypervisor platform.")
            if previous is not None and previous.get("virtualHostId"):
                _validate_guest_migration({item["id"]: item for item in devices},
                                          previous["virtualHostId"], previous, record,
                                          preserve_status=False)


def _check_primary_ip_claim(allocations, new_ip, device_id, old_ip=""):
    """Apply the published primary-IP ownership and reservation checks."""
    if not new_ip:
        return
    target = canonical_ip(new_ip, historical=True)
    if target is not None and new_ip != old_ip and any(
            key != new_ip and canonical_ip(key, historical=True) == target for key in allocations):
        raise ValueError('IP address has an existing numeric alias; resolve it before making a new claim')
    allocation = allocations.get(new_ip)
    if allocation is None:
        return
    if allocation.get("deviceId") not in (None, "", device_id):
        raise ValueError("Primary IP is assigned to another device")
    if allocation.get("reservedForDeviceId") not in (None, "", device_id):
        raise ValueError(f"IP address {new_ip} is reserved for another device.")
    if (new_ip != old_ip and not allocation.get("deviceId") and
            allocation.get("status") in ("Reserved", "Assigned") and
            allocation.get("reservedForDeviceId") != device_id):
        raise ValueError(
            f"IP address {new_ip} is already {allocation['status'].lower()} in IPAM."
        )


def _validate_device_identity_change(connection, previous, record):
    """Keep recorded equipment attached to the same type and physical identity."""
    if (previous.get("type") == record.get("type")
            and bool(previous.get("isVirtual")) == bool(record.get("isVirtual"))
            and bool(previous.get("virtualHostId")) == bool(record.get("virtualHostId"))):
        return
    device_id = previous["id"]
    # Past assignments also retain associated equipment. Hidden stock remains
    # linked to this Device even when the IT Assets feature is switched off.
    if (connection.execute(
            "SELECT 1 FROM device_assignments WHERE device_id=? LIMIT 1", (device_id,)
        ).fetchone() or connection.execute(
            "SELECT 1 FROM it_asset_stock_units WHERE device_id=? LIMIT 1", (device_id,)
        ).fetchone()):
        raise DeviceIdentityConflict(
            "This edit cannot change the Device type or physical/virtual identity. "
            "Other permitted fields can still be edited."
        )


def _prepare_related_guests(connection, candidate, host_id, related_devices, account_id):
    """Validate the published host/guest choices within the host transaction."""
    if related_devices is None:
        return []
    if not isinstance(related_devices, list):
        raise ValueError("Invalid related device changes")
    originals = {record["id"]: record for record in candidate["devices"]}
    updates = []
    seen = set()
    now = int(time.time())
    for item in related_devices:
        if not isinstance(item, dict) or set(item) != {"deviceId", "revision", "record"}:
            raise ValueError("Invalid related device change")
        guest_id, revision, record = item["deviceId"], item["revision"], item["record"]
        if (not isinstance(guest_id, str) or guest_id == host_id or guest_id in seen
                or type(revision) is not int or revision < 0 or not isinstance(record, dict)
                or record.get("id") != guest_id):
            raise ValueError("Invalid related device change")
        seen.add(guest_id)
        previous = originals.get(guest_id)
        if previous is None or previous.get("virtualHostId") != host_id:
            raise ValueError("Related device is not hosted by this device")
        changed = {key for key in set(previous) | set(record)
                   if previous.get(key) != record.get(key)}
        if not changed or not changed.issubset(_GUEST_FIELDS):
            raise ValueError("Unsupported related device change")
        require_selectable_device_type(connection, record, previous)
        _validate_device_identity_change(connection, previous, record)
        row = connection.execute(
            "SELECT revision FROM inventory_devices WHERE id=?", (guest_id,)
        ).fetchone()
        if row is None or row[0] != revision:
            raise ValueError("Related device has changed since editing began")
        if active_device_reservation(connection, guest_id, now):
            raise ValueError("Related device is being edited. Finish that edit before reviewing again.")
        updates.append((previous, record, changed))
    replacements = {record["id"]: record for _, record, _ in updates}
    candidate["devices"] = [replacements.get(record["id"], record)
                            for record in candidate["devices"]]
    return updates


def _persist_related_guests(connection, updates):
    changes = []
    for previous, record, changed in updates:
        connection.execute(
            "UPDATE inventory_devices SET name=?,record_json=?,revision=revision+1 WHERE id=?",
            (record["name"], json.dumps(record, ensure_ascii=False, allow_nan=False), record["id"]),
        )
        changes.append({"action": "Updated", "kind": "Device",
                        "label": str(record["name"])[:100], **audit_subject("Device", record["id"], record["name"]), "fields": sorted(changed)[:16],
                        **safe_device_differences(previous, record)})
    return changes


def validate_new_device_services(record, state):
    """Check a new Device against its final type without changing older inventory."""
    kind = record.get('type') or ''
    details = record.get('typeDetails')
    sources = (record, details) if isinstance(details, dict) else (record,)
    if kind != 'Server - Physical' or _is_vm(record):
        if any(source.get(key) for source in sources for key in ('hypervisorProduct', 'hypervisorVersion')):
            raise ValueError('Only a physical Server can record a hosting product or version.')
    if TYPE_GROUPS.get(kind.strip().lower()) == 'server':
        return
    services = SERVICES.keys() | LEGACY_SERVICES
    services.update(entry['key'] for entry in state.get('serverFunctions') or []
                    if isinstance(entry, dict) and isinstance(entry.get('key'), str))
    for source in sources:
        if any(value is True and (key in services or key.startswith(('serverService_', 'customServerFunction_')))
               for key, value in source.items()):
            raise ValueError('Only a Server can record Server Services.')


def validate_device_catalogue_selections(record, previous, state):
    """Under the write lock, allow archived choices only on Devices that already recorded them."""
    details = record.get("typeDetails") if isinstance(record.get("typeDetails"), dict) else {}
    saved = previous.get("typeDetails") if isinstance(previous.get("typeDetails"), dict) else {}
    for catalogue in ("installedSoftware", "serverFunctions"):
        for entry in state.get(catalogue) or []:
            if not isinstance(entry, dict) or not entry.get("archived"):
                continue
            key = entry.get("key")
            if not isinstance(key, str) or not key:
                continue
            # Older Devices can store a selection directly on the record.
            if saved.get(key) is True or previous.get(key) is True:
                continue
            if details.get(key) is True or record.get(key) is True:
                raise ReviewedInventoryConflict(
                    "A selected software title or server service has been archived. "
                    "Review your selections before saving the Device again.")


def validate_device_location(record, previous, state):
    """Keep an unchanged location and check new choices against the saved catalogue."""
    location = record.get("location")
    if directly_mounted(record):
        # A placement change cannot overwrite the independent value kept for release.
        # Read the current rack under the same write lock as the new Device.
        if previous:
            if location != previous.get('location'):
                raise ValueError('Location comes from the Rack. Reopen the Device to check its placement.')
            return
        rack = next((row for row in state['racks'] if row['id'] == record['rackId']), None)
        if rack is not None:
            if location not in (None, '', 'Unknown', rack_room(rack)):
                raise ValueError('The Rack Location has changed. Check the Rack and try again.')
            record['location'] = rack_room(rack)
            return
    if location != previous.get("location") and location not in (None, ""):
        if not isinstance(location, str) or location not in shared_location_names(state):
            raise ValueError("The selected Location Area has changed. Reopen the Device editor and select an available location.")


def save_reserved_device(connection, account_id, device_id, revision, record, section="Devices", related_devices=None,
                         *, session_token, reservation_id, supplier=UNCHANGED_SUPPLIER, lifecycle=UNCHANGED_LIFECYCLE, address_review=None, networking=None, virtual_drives=None, honeypot_edits=None, connections=None):
    """Commit one reserved device change only if its original revision still matches."""
    if section not in ("Devices", "IPAM", "Racks") or not can_access(
        connection, account_id, section, edit=True
    ):
        raise PermissionError("Section edit permission required")
    if (not isinstance(device_id, str) or not device_id or
            type(revision) is not int or revision < 0 or
            not isinstance(record, dict) or record.get("id") != device_id or
            not isinstance(record.get("name"), str) or not record["name"].strip()):
        raise ValueError("Invalid device update")
    connection.execute("BEGIN IMMEDIATE")
    try:
        require_reservation_access(connection, account_id, session_token, section)
        row = connection.execute(
            "SELECT revision FROM inventory_devices WHERE id=?", (device_id,)).fetchone()
        verifier = require_device_reservation(connection, account_id, device_id, session_token,
                                             reservation_id, revision, row[0] if row else None)
        if lifecycle is not UNCHANGED_LIFECYCLE and section != "Devices":
            raise PermissionError("Devices Edit is required for Equipment Lifecycle changes")
        if supplier is not UNCHANGED_SUPPLIER and section != "Devices":
            raise PermissionError("Devices edit permission required for Supplier changes")
        supplier_values = (device_supplier_values(connection, supplier)
                           if supplier is not UNCHANGED_SUPPLIER else None)
        candidate = reconstruct_inventory(connection)
        previous = next(device for device in candidate["devices"] if device["id"] == device_id)
        previous_network = candidate.batch1.get('devices', {}).get(device_id, {})
        record = preserve_device_collisions(record, previous)
        if _is_vm(previous):
            record = preserve_virtual_disk_history(record, previous)
        record = prepare_device_rack_fields(connection, record, previous)
        validate_new_device_placement(record, previous)
        port_group_change = stage_independent_port_groups(connection, account_id, candidate, record, networking, section)
        advanced = prepare_interface_save(connection, account_id, candidate, previous, record,
                                          None if port_group_change is not None else networking, section)
        if advanced is None:
            record = prepare_device_address(connection, account_id, record, previous)
            record = prepare_device_dhcp(connection, account_id, record, previous, candidate)
            require_address_review(candidate, previous, record, address_review)
        else:
            if address_review is not None:
                raise ValueError('Review each address through its network interface')
            record = advanced[0]
        if networking is None and advanced is None:
            groups = active_records(candidate, 'devices').get(device_id, {}).get('portGroups', [])
            validate_port_groups(record, groups, previous, groups)
        validate_device_hardware(record, previous)
        if section == 'Devices':
            preserve_hardware_history(record, previous)
        validate_device_storage(record, previous)
        validate_device_poe(record, previous)
        changed = {key for key in set(previous) | set(record)
                   if previous.get(key) != record.get(key)}
        if advanced is None and changed.intersection({"primaryIp", "ipReserved", "dhcpReservation"}) and (is_basic_address(previous) or is_basic_address(record)) and not can_access(connection, account_id, "Devices", edit=True):
            raise PermissionError("Devices edit permission required for basic address changes")
        if section == "Racks":
            if record.get("pduMountingOrientation") == "Vertical (0U)" and not can_access(connection, account_id, "Devices"):
                raise PermissionError("Devices read permission required for Device placement")
            if not changed.issubset(_RACK_PLACEMENT_FIELDS):
                raise PermissionError("Racks edit permission allows rack placement changes only")
        elif section == "IPAM":
            if "dhcpReservation" in changed and not can_access(connection,account_id,"Devices"):
                raise PermissionError("Devices read permission required for fixed-address changes")
            if not changed.issubset(SUMMARY_FIELDS if advanced is not None else {"primaryIp", "ipReserved", "dhcpReservation"}):
                raise PermissionError("IPAM edit permission allows IP assignments only")
        else:
            if (advanced is None and (previous.get("primaryIp") or record.get("primaryIp")) and not (is_basic_address(previous) or is_basic_address(record)) and changed.intersection({"primaryIp", "ipReserved", "dhcpReservation"}) and
                    not can_access(connection, account_id, "IPAM", edit=True)):
                raise PermissionError("IPAM edit permission required for IP assignment changes")
            rack_placement_changed = bool(changed.intersection(
                _RACK_PLACEMENT_FIELDS - {"mountType"}
            )) or ("mountType" in changed and "Rack Mounted" in (
                previous.get("mountType"), record.get("mountType")
            ))
            rack_placement_changed = rack_placement_changed or ("pduMountingOrientation" in changed and bool(previous.get("rackId") or record.get("rackId")))
            if (rack_placement_changed and
                    not can_access(connection, account_id, "Racks", edit=True)):
                raise PermissionError("Racks edit permission required for rack placement changes")
        validate_device_catalogue_selections(record, previous, candidate)
        validate_device_location(record, previous, candidate)
        require_selectable_device_type(connection, record, previous)
        _validate_device_identity_change(connection, previous, record)
        _validate_vm_record(candidate["devices"], record, previous)
        drives = stage_virtual_drives(connection, account_id, candidate, record,
                                      virtual_drives, section, virtual=_is_vm(record))
        guest_ids = {device["id"] for device in candidate["devices"]
                     if device["id"] != device_id and device.get("virtualHostId") == device_id}
        candidate["devices"] = [record if device["id"] == device_id else device
                                for device in candidate["devices"]]
        if related_devices and not can_access(connection, account_id, "Devices", edit=True):
            raise PermissionError("Devices edit permission required for related changes")
        related_updates = _prepare_related_guests(
            connection, candidate, device_id, related_devices, account_id
        )
        if _host_losing_eligibility(previous, record):
            _validate_host_guest_migrations(candidate, device_id, guest_ids, related_updates)
        else:
            # Platform-only updates must not detach or change a guest's power state.
            for old_guest, new_guest, fields in related_updates:
                if fields.intersection(("virtualHostId", "status", "previousVirtualHosts")):
                    raise ValueError("Migrate virtual machines through their own Device record or host removal.")

        # IPAM owns assignments: update the shared allocation table in the same
        # transaction as the device, never leave a second device-only IP authority.
        old_ip = previous.get("primaryIp")
        new_ip = record.get("primaryIp")
        allocations = candidate["ipAllocations"]
        before_allocations = json.loads(json.dumps(allocations))
        if advanced is None:
            if old_ip != new_ip:
                for ip in (old_ip, new_ip):
                    if ip:
                        require_honeypot_release(candidate, ip)
            _check_primary_ip_claim(allocations, new_ip, device_id, old_ip)
            if old_ip and old_ip != new_ip:
                old_allocation = allocations.get(old_ip)
                if old_allocation and old_allocation.get("deviceId") == device_id:
                    old_allocation["deviceId"] = ""
                    if old_allocation.get("status") in ("Assigned", "Reserved", RESERVATION):
                        old_allocation["status"] = "Available"
                    old_allocation["hostname"] = ""
                    old_allocation.pop(STATIC_CONFIRMATION, None)
                    if old_allocation.get("reservedForDeviceId") == device_id:
                        old_allocation["reservedForDeviceId"] = ""
            if new_ip and not is_basic_address(record) and feature_enabled(connection, "IPAM"):
                in_pool = bool(pool_networks(candidate, new_ip))
                address_changed = any(previous.get(k) != record.get(k)
                                      for k in ("primaryIp", "ipReserved", "dhcpReservation"))
                if in_pool and not address_changed:
                    # Never infer fixed/static intent from an unrelated Device edit.
                    existing = allocations.get(new_ip)
                    if (not existing or existing.get("deviceId") != device_id or
                            existing.get("status") != expected_status(record) or
                            (existing.get("status") == "Assigned" and existing.get(STATIC_CONFIRMATION) is not True)):
                        raise ValueError("Resolve the recorded in-pool address explicitly before changing it")
                allocation = allocations.setdefault(new_ip, {
                    "status": "Assigned", "deviceId": "", "hostname": "", "notes": ""
                })
                allocation["deviceId"] = device_id
                allocation["status"] = expected_status(record)
                if in_pool and allocation["status"] == "Assigned":
                    if address_changed:
                        allocation[STATIC_CONFIRMATION] = True
                else:
                    allocation.pop(STATIC_CONFIRMATION, None)
                allocation["hostname"] = record["name"]
        designations = stage_device_designations(connection, account_id, candidate, record, honeypot_edits, section)
        validate_normalisation_devices(candidate)
        errors = validate_detached_application_state(candidate)
        if errors:
            raise ValueError(errors[0])
        rack_conflicts = find_rack_import_conflicts(candidate)
        if rack_conflicts:
            raise ValueError(rack_conflicts[0])
        connection.execute(
            "UPDATE inventory_devices SET name=?,record_json=?,revision=revision+1 WHERE id=?",
            (record["name"], json.dumps(record, ensure_ascii=False, allow_nan=False), device_id),
        )
        if lifecycle is not UNCHANGED_LIFECYCLE:
            write_device_lifecycle(connection, account_id, record, lifecycle)
        if supplier_values is not None:
            write_device_supplier(connection, account_id, device_id, record["name"], *supplier_values)
        changes = _persist_related_guests(connection, related_updates)
        if advanced is not None:
            _, old_network, new_network, address_changes = advanced
            changes.extend(persist_advanced_network(connection, candidate, record, old_network, new_network, address_changes))
        else:
            for ip in {old_ip, new_ip} - {None, ""}:
                if ip in allocations and before_allocations.get(ip) != allocations[ip]:
                    connection.execute(
                        "INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) "
                        "ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json",
                        (ip, json.dumps(allocations[ip], ensure_ascii=False, allow_nan=False)),
                    )
        if port_group_change is not None:
            changes.extend(persist_advanced_network(connection, candidate, record, *port_group_change, {}))
        if drives is not None:
            changes.append(persist_virtual_drives(connection, record, drives))
        if designations is not None:
            write_advanced_inventory(connection, 'devices', device_id, designations)
            changes.append({"action": "Updated", "kind": "Device", "label": record["name"][:100],
                            **audit_subject("Device", device_id, record["name"]), "fields": ["Honeypot"]})
        if previous != record:
            fields = [key for key in dict.fromkeys((*previous, *record))
                      if key != "id" and previous.get(key) != record.get(key)]
            changes.append({"action": "Updated", "kind": "Device",
                            "label": str(record["name"])[:100], **audit_subject("Device", record["id"], record["name"]), "fields": fields[:16],
                            **safe_device_differences(previous, record)})
        if advanced is None:
            for ip in dict.fromkeys((old_ip, new_ip)):
                if not ip:
                    continue
                before_ip = before_allocations.get(ip)
                after_ip = allocations.get(ip)
                if before_ip == after_ip:
                    continue
                action = ("Created" if before_ip is None else
                          "Deleted" if after_ip is None else "Updated")
                fields = ([key for key in dict.fromkeys(
                    (*(before_ip or {}), *(after_ip or {})))
                    if (before_ip or {}).get(key) != (after_ip or {}).get(key)][:16]
                    if action == "Updated" else [])
                changes.append({"action": action, "kind": "IPAM",
                                "label": ip, "fields": fields, **audit_subject("IPAM", ip, ip),
                                **safe_inventory_differences(before_ip or {},after_ip or {},"ipAllocations")})
        if changes:
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Inventory saved", "changes": changes[:60],
                     "omitted": max(0, len(changes) - 60)}
            if advanced is not None:
                append_network_events(connection, account_id, changes)
            else:
                connection.execute(
                    "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                    (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),),
                )

        if connections is not None and section != 'Devices':
            raise PermissionError('Use the Device editor to change connections.')
        save_connections(connection, account_id, record, connections)
        check_equipment(connection, previous, record, original=previous_network.get('portInventory'),
                        previous_network=previous_network)
        consume_device_reservation(connection, account_id, device_id, verifier)
        connection.commit()
        return revision + 1
    except BaseException:
        connection.rollback()
        raise


def create_device_in_transaction(connection, account_id, record, *, address_review=None, networking=None, virtual_drives=None):
    """Save the normal Device, allocation and audit within the caller’s transaction."""
    if not connection.in_transaction:
        raise RuntimeError("Device creation requires an active transaction")
    if not can_access(connection, account_id, "Devices", edit=True):
        raise PermissionError("Devices edit permission required")
    if (not isinstance(record, dict) or not isinstance(record.get("id"), str)
            or not record["id"] or not isinstance(record.get("name"), str)
            or not record["name"].strip()):
        raise ValueError("Invalid device")
    if (record.get("rackId") or record.get("mountType") == "Rack Mounted") and not can_access(
        connection, account_id, "Racks", edit=True
    ):
        raise PermissionError("Racks edit permission required to add a rack-mounted device")
    if not can_access(connection, account_id, "Devices", edit=True):
        raise PermissionError("Section edit permission was revoked")
    require_selectable_device_type(connection, record)
    record = preserve_device_collisions(record, {})
    # Only a new office phone gets the existing Desktop marker. An older blank
    # classification must remain distinguishable on edit, import and recovery.
    if record.get('type') == 'IP Phone':
        details = record.get('typeDetails', {})
        if not isinstance(details, dict):
            raise ValueError('Check the Device details.')
        record = dict(record, typeDetails={'ipPhoneType': 'Desktop', **details})
    record = prepare_device_rack_fields(connection, record)
    validate_new_device_placement(record)
    candidate = reconstruct_inventory(connection)
    port_group_change = stage_independent_port_groups(connection, account_id, candidate, record, networking, "Devices")
    if port_group_change is not None:
        networking = None
    if networking is None:
        record = prepare_device_address(connection, account_id, record)
    validate_device_hardware(record)
    validate_device_storage(record)
    validate_device_poe(record)
    if networking is None and record.get("primaryIp") and not is_basic_address(record) and not can_access(connection, account_id, "IPAM", edit=True):
        raise PermissionError("IPAM edit permission required for managed address changes")
    if (record.get("rackId") or record.get("mountType") == "Rack Mounted") and not can_access(
            connection, account_id, "Racks", edit=True):
        raise PermissionError("Racks edit permission required")
    validate_device_catalogue_selections(record, {}, candidate)
    validate_new_device_services(record, candidate)
    validate_device_location(record, {}, candidate)
    if any(device.get("id") == record["id"] for device in candidate["devices"]):
        raise ValueError("Device identifier already exists")
    _validate_vm_record(candidate["devices"], record)
    advanced = prepare_interface_save(connection, account_id, candidate, {}, record, networking, "Devices")
    if advanced is None:
        record = prepare_device_dhcp(connection, account_id, record, {}, candidate)
        require_address_review(candidate, {}, record, address_review)
    else:
        if address_review is not None:
            raise ValueError('Review each address through its network interface')
        record = advanced[0]
    drives = stage_virtual_drives(connection, account_id, candidate, record,
                                  virtual_drives, 'Devices', virtual=_is_vm(record))
    candidate["devices"].append(record)
    new_ip = record.get("primaryIp")
    if advanced is None and new_ip and not is_basic_address(record):
        require_honeypot_release(candidate, new_ip)
        _check_primary_ip_claim(candidate["ipAllocations"], new_ip, record["id"])
        allocation = candidate["ipAllocations"].get(new_ip)
        if allocation is None:
            allocation = {"status": "Available", "deviceId": "", "hostname": "", "notes": ""}
            candidate["ipAllocations"][new_ip] = allocation
        allocation.update(deviceId=record['id'],status=expected_status(record),hostname=record['name'])
        if pool_networks(candidate,new_ip) and allocation['status'] == 'Assigned':
            allocation[STATIC_CONFIRMATION] = True
        else:
            allocation.pop(STATIC_CONFIRMATION,None)
    validate_normalisation_devices(candidate)
    errors = validate_detached_application_state(candidate)
    if errors:
        raise ValueError(errors[0])
    conflicts = find_rack_import_conflicts(candidate)
    if conflicts:
        raise ValueError(conflicts[0])
    ordinal = connection.execute(
        "SELECT COALESCE(MAX(ordinal),-1)+1 FROM inventory_devices"
    ).fetchone()[0]
    connection.execute(
        "INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
        (record["id"], record["name"],
         json.dumps(record, ensure_ascii=False, allow_nan=False), ordinal),
    )
    if advanced is None and new_ip and not is_basic_address(record):
        connection.execute(
            "INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) "
            "ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json",
            (new_ip, json.dumps(candidate["ipAllocations"][new_ip],
                                ensure_ascii=False, allow_nan=False)),
        )
    changes = [{"action": "Created", "kind": "Device",
                "label": record["name"][:100], **audit_subject("Device", record["id"], record["name"]), "fields": []}]
    if advanced is None and new_ip and not is_basic_address(record):
        changes.append({"action": "Updated", "kind": "IPAM",
                        "label": new_ip, "fields": ["deviceId", "status", "hostname"], **audit_subject("IPAM", new_ip, new_ip)})
    if advanced is not None:
        _, old_network, new_network, address_changes = advanced
        changes.extend(persist_advanced_network(connection, candidate, record, old_network, new_network, address_changes))
    if port_group_change is not None:
        changes.extend(persist_advanced_network(connection, candidate, record, *port_group_change, {}))
    if drives is not None:
        changes.append(persist_virtual_drives(connection, record, drives))
    append_network_events(connection, account_id, changes)
    return 0


def create_device(connection, account_id, record, *, supplier=UNCHANGED_SUPPLIER, address_review=None, networking=None, virtual_drives=None, connections=None):
    """Create a normal Device and commit all of its related changes together."""
    connection.execute("BEGIN IMMEDIATE")
    try:
        revision = create_device_in_transaction(connection, account_id, record, address_review=address_review, networking=networking,
                                                virtual_drives=virtual_drives)
        save_connections(connection, account_id, record, connections)
        if supplier is not UNCHANGED_SUPPLIER:
            values = device_supplier_values(connection, supplier)
            write_device_supplier(connection, account_id, record["id"], record["name"], *values)
        connection.commit()
        return revision
    except BaseException:
        connection.rollback()
        raise


def advanced_allocation_events(changes):
    return [
        {"action": "Updated", "kind": "IPAM", "label": ip,
         **audit_subject("IPAM", ip, ip),
         "fields": ["Device address link"] if identity_changed else [],
         **safe_inventory_differences(before, after, "ipAllocations")}
        for ip, before, after, identity_changed in changes
    ]


def append_network_events(connection, account_id, changes):
    for start in range(0, len(changes), 60):
        event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                 "reason": "Inventory saved", "changes": changes[start:start + 60], "omitted": 0}
        connection.execute(
            "INSERT INTO inventory_change_history(record_json) VALUES(?)",
            (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),))


def persist_advanced_network(connection, state, record, previous, active, allocations):
    events = advanced_allocation_events(persist_interface_allocations(connection, state, allocations))
    if active != previous:
        write_advanced_inventory(connection, 'devices', record['id'], active)
        fields = [label for key, label in (
            ('networkInterfaces', 'Network Interfaces'), ('primaryAddressId', 'Primary IP'),
            ('portGroups', 'Port Groups'), ('wanConnections', 'WAN Connections'),
            ('portInventory', 'Numbered Ports'),
        ) if previous.get(key) != active.get(key)]
        events.insert(0, {"action": "Updated", "kind": "Device", "label": record['name'][:100],
                          **audit_subject("Device", record['id'], record['name']), "fields": fields})
    return events


def _validate_host_guest_migrations(candidate, host_id, guest_ids, updates):
    """Require a valid migration for every remaining guest before removing hosting."""
    if {record["id"] for _, record, _ in updates} != guest_ids:
        raise ValueError("Migrate or delete every hosted virtual machine before removing hosting.")
    destinations = {device["id"]: device for device in candidate["devices"]}
    for previous, record, _ in updates:
        _validate_guest_migration(destinations, host_id, previous, record)


def _validate_guest_migration(destinations, host_id, previous, record, *, preserve_status=True):
    """Validate migration history and platform for both individual and host-wide saves."""
    destination_id = record.get("virtualHostId")
    history = previous.get("previousVirtualHosts")
    history = history if isinstance(history, list) else []
    decisions = record.get("previousVirtualHosts")
    if (not isinstance(decisions, list) or len(decisions) != len(history) + 1
            or decisions[:-1] != history or not isinstance(decisions[-1], dict)
            or decisions[-1].get("hostId") != host_id):
        raise ValueError("Preserve the previous host and record the guest decision.")
    action = decisions[-1].get("action")
    expected_status = previous.get("status")
    expected_platform = previous.get("virtualPlatform")
    platform_history = previous.get("previousVirtualPlatforms")
    if not isinstance(destination_id, str) or not destination_id:
        raise ValueError("Migrate or delete every hosted virtual machine before removing hosting.")
    destination = destinations.get(destination_id, {})
    if (destination_id == host_id or destination_id == record["id"]
            or not _eligible_hypervisor(destination) or action != "host:" + destination_id):
        raise ValueError("Choose an eligible destination Hypervisor.")
    details = destination.get("typeDetails")
    product = details.get("hypervisorProduct") if isinstance(details, dict) else None
    if isinstance(product, str) and product.strip() and product.strip() != expected_platform:
        expected_platform = product.strip()
        history = platform_history if isinstance(platform_history, list) else []
        platform_history = record.get("previousVirtualPlatforms")
        if (not isinstance(platform_history, list) or len(platform_history) != len(history) + 1
                or platform_history[:-1] != history or not isinstance(platform_history[-1], dict)
                or platform_history[-1].get("hostId") != host_id
                or platform_history[-1].get("platform") != (previous.get("virtualPlatform") or "")):
            raise ValueError("Preserve the guest's previous virtualisation platform.")
    if ((preserve_status and record.get("status") != expected_status) or record.get("virtualPlatform") != expected_platform
            or record.get("previousVirtualPlatforms") != platform_history):
        raise ValueError("Guest changes must match the selected resolution.")


def delete_reserved_device(connection, account_id, device_id, revision, related_devices=None, *, session_token, reservation_id, address_review=None, address_reviews=None):
    """Delete an exclusively reserved device and release its IPAM assignment."""
    if not can_access(connection, account_id, "Devices", edit=True):
        raise PermissionError("Devices edit permission required")
    if not isinstance(device_id, str) or not device_id or type(revision) is not int or revision < 0:
        raise ValueError("Invalid device deletion")
    connection.execute("BEGIN IMMEDIATE")
    try:
        require_reservation_access(connection, account_id, session_token, "Devices")
        row = connection.execute(
            "SELECT record_json,revision FROM inventory_devices WHERE id=?", (device_id,)).fetchone()
        verifier = require_device_reservation(connection, account_id, device_id, session_token,
                                             reservation_id, revision, row[1] if row else None)
        if has_service_desk_storage(connection) and connection.execute(
                'SELECT 1 FROM service_desk_tickets WHERE device_id=? LIMIT 1', (device_id,),
        ).fetchone():
            raise ValueError('This Device has protected history and cannot be deleted.')
        if connection.execute('SELECT 1 FROM device_assignments WHERE device_id=? LIMIT 1', (device_id,)).fetchone():
            raise ValueError('Device has assignment history and cannot be deleted')
        previous = json.loads(row[0])
        if previous.get("rackId") and not feature_enabled(connection, "Racks"):
            raise PermissionError("Cannot delete a device with a hidden rack relationship")
        candidate = reconstruct_inventory(connection)
        active = active_records(candidate, 'devices').get(device_id, {})
        advanced = 'networkInterfaces' in active
        advanced_updates = {}
        if advanced:
            old_addresses = effective_addresses(previous, candidate)
            if active.get('wanConnections'):
                raise ValueError('Review and remove the recorded WAN connections before deleting this Device')
            if address_reviews is not None and (not isinstance(address_reviews, dict) or len(address_reviews) > 10000):
                raise ValueError('Invalid address reviews')
            advanced_updates = change_address_ownership(connection, account_id, candidate, previous,
                                                        old_addresses, [], address_reviews or {}, 'Devices')
        elif address_reviews is not None:
            raise ValueError('Unexpected interface address reviews')
        old_allocation = candidate['ipAllocations'].get(previous.get('primaryIp'), {})
        if not advanced and (previous.get('dhcpReservation') or old_allocation.get(STATIC_CONFIRMATION)):
            if not can_access(connection, account_id, 'IPAM', edit=True):
                raise PermissionError('IPAM edit permission required to release this fixed in-pool address')
            require_address_review(candidate, previous, dict(previous,primaryIp='',dhcpReservation=None),address_review)
        guest_ids = {device["id"] for device in candidate["devices"]
                     if device["id"] != device_id and device.get("virtualHostId") == device_id}
        candidate["devices"] = [
            device for device in candidate["devices"] if device["id"] != device_id
        ]
        related_updates = _prepare_related_guests(
            connection, candidate, device_id, related_devices, account_id
        )
        _validate_host_guest_migrations(candidate, device_id, guest_ids, related_updates)
        old_ip = previous.get("primaryIp")
        allocation_updates = {}
        for ip, allocation in candidate["ipAllocations"].items():
            if allocation.get("deviceId") != device_id and allocation.get("reservedForDeviceId") != device_id:
                continue
            if not feature_enabled(connection, "IPAM"):
                raise PermissionError("Cannot remove a hidden IPAM relationship")
            before = dict(allocation)
            require_honeypot_release(candidate, ip)
            if allocation.get("deviceId") == device_id:
                allocation["deviceId"] = ""
                allocation["status"] = "Available"
                allocation.pop(STATIC_CONFIRMATION, None)
                if ip == old_ip:
                    allocation["hostname"] = ""
            if allocation.get("reservedForDeviceId") == device_id:
                allocation["reservedForDeviceId"] = ""
            if before != allocation:
                allocation_updates[ip] = (before, allocation)
        errors = validate_detached_application_state(candidate)
        if errors:
            raise ValueError(errors[0])
        conflicts = find_rack_import_conflicts(candidate)
        if conflicts:
            raise ValueError(conflicts[0])
        _persist_related_guests(connection, related_updates)
        if active:
            write_advanced_inventory(connection, 'devices', device_id, {})
        consume_device_reservation(connection, account_id, device_id, verifier)
        check_equipment(connection, previous, None)
        connection.execute("DELETE FROM inventory_devices WHERE id=?", (device_id,))
        for ip, (_, allocation) in allocation_updates.items():
            connection.execute(
                "UPDATE inventory_ip_allocations SET record_json=? WHERE ip=?",
                (json.dumps(allocation, ensure_ascii=False, allow_nan=False), ip),
            )
        changes = [{"action": "Deleted", "kind": "Device",
                    "label": previous["name"][:100], **audit_subject("Device", previous["id"], previous["name"]), "fields": []}]
        if advanced:
            changes.extend(advanced_allocation_events(persist_interface_allocations(connection, candidate, advanced_updates)))
        for old_guest, new_guest, fields in related_updates:
            changes.append({"action":"Updated", "kind":"Device",
                            "label":new_guest["name"][:100], **audit_subject("Device", new_guest["id"], new_guest["name"]), "fields":sorted(fields)[:16]})
        for ip, (before, after) in allocation_updates.items():
            fields = [key for key in dict.fromkeys((*before, *after))
                      if before.get(key) != after.get(key)]
            changes.append({"action": "Updated", "kind": "IPAM",
                            "label": ip, "fields": fields[:16], **audit_subject("IPAM", ip, ip),
                            **safe_inventory_differences(before,after,"ipAllocations")})
        if advanced:
            append_network_events(connection, account_id, changes)
        else:
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Inventory saved", "changes": changes, "omitted": 0}
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),),
            )

        connection.commit()
        return True
    except BaseException:
        connection.rollback()
        raise
