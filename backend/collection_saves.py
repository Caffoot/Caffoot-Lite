"""Transactional inventory collection changes for published IPAM and Racks workflows."""
import json
from .audit_events import attribute_event, safe_inventory_differences, audit_subject, record_actor_event
import time
from datetime import datetime, timezone

from .application_integrity import validate_live_application_state as validate_detached_application_state
from .inventory import COLLECTIONS, reconstruct_inventory, shared_location_names, retain_location_names
from .device_saves import require_host_guests_resolved
from .ipam_validation import live_ip_belongs_to_subnet as ip_belongs_to_subnet
from .advanced_inventory_storage import active_records, preserve_fields, write_advanced_inventory
from .network_services import stage_subnet_services
from .honeypots import require_honeypot_release
from .network_interfaces import canonical_ip, owning_addresses
from .subnet_validation import validate_subnet_mutation, effective_pool, require_gateway_review
from .subnet_vlan_associations import (apply_subnet_vlan_updates, drop_subnet_vlan_association,
                                       require_vlan_no_subnet_associations)
from .dhcp_claims import apply_pool_review, persist_pool_claims, RESERVATION
from .normalisation_validation import (_number, validate_normalisation_devices,
                                        validate_normalisation_vlans)
from .permissions import can_access, feature_enabled
from .rack_validation import find_rack_import_conflicts

from .network_connectivity import guard_accessory_network_endpoints
from .power_connections import protect_power_equipment_change
from .vlan_memberships import require_vlan_unreferenced

SECTIONS = {"subnets": "IPAM", "vlans": "IPAM",
            "racks": "Racks", "rackAccessories": "Racks"}


UNCHANGED_LOCATION = object()


class StaleIpamReview(ValueError):
    """The current IPAM records no longer match the user's review."""


def require_ipam_record_match(record, expected):
    if expected != record:
        raise StaleIpamReview("Subnet or VLAN records changed. Refresh and review them again.")


def related_subnet_vlans(subnets, vlans):
    """Include matching scoped VLANs and legacy VLANs with no recorded owner."""
    keys = {(subnet.get("parentId") or "", _number(subnet["vlan"]))
            for subnet in subnets if subnet and subnet.get("kind") != "container"
            and subnet.get("vlan") not in (None, "")}
    keys.update(("", number) for _, number in tuple(keys))
    return [vlan for vlan in vlans
            if (vlan.get("parentId") or "", _number(vlan.get("vlanId"))) in keys]


def require_ipam_vlan_match(vlans, expected):
    if (not isinstance(expected, list) or
            any(not isinstance(vlan, dict) or not isinstance(vlan.get("id"), str) for vlan in expected)):
        raise ValueError("Invalid expected VLAN records")
    require_ipam_record_match(sorted(vlans, key=lambda vlan: vlan["id"]),
                              sorted(expected, key=lambda vlan: vlan["id"]))


def validate_vlan_mutation(record, previous, subnets_before, subnets_after):
    """Protect saved VLAN references and require an explicit, valid scope."""
    def linked_to(vlan, subnet):
        return ((not subnet.get("kind") or subnet.get("kind") == "network") and
                (subnet.get("parentId") or "") == (vlan.get("parentId") or "") and
                _number(subnet.get("vlan")) == _number(vlan.get("vlanId")))

    if record is None:
        if any(linked_to(previous, subnet) for subnet in (*subnets_before, *subnets_after)):
            raise ValueError("Delete or reassign the linked subnet before deleting this VLAN.")
        return

    name = record.get("name")
    if (previous is None or name != previous.get("name")) and (
            not isinstance(name, str) or not name.strip() or len(name) > 100):
        raise ValueError("Enter a VLAN name of 1 to 100 characters.")
    number = record.get("vlanId")
    if previous is None:
        if type(number) is not int or not 1 <= number <= 4094:
            raise ValueError("VLAN ID must be a whole number from 1 to 4094.")
    elif type(number) is not type(previous.get("vlanId")) or number != previous.get("vlanId"):
        raise ValueError("The number of an existing VLAN cannot be changed.")

    scope = record.get("parentId")
    if previous is not None and (
            ("parentId" in record, scope) == ("parentId" in previous, previous.get("parentId"))):
        return

    if scope is not None and not (
            isinstance(scope, str) and scope and any(
                subnet.get("id") == scope and subnet.get("kind") == "container"
                for subnet in subnets_after)):
        raise ValueError("Choose an existing IP Address Block for this VLAN.")

    if previous is not None:
        # The existing, separately confirmed legacy reconciliation is the only
        # scope edit. Explicitly unassigned records must never be adopted by number.
        matches = [subnet for subnet in subnets_before
                   if (not subnet.get("kind") or subnet.get("kind") == "network") and
                   _number(subnet.get("vlan")) == _number(number)]
        if ("parentId" in previous or not scope or len(matches) != 1 or
                matches[0].get("parentId") != scope or
                dict(previous, parentId=scope) != record):
            raise ValueError("The VLAN scope cannot be changed without a unique legacy subnet match.")


def persist_subnet_services(connection, account_id, identity, name, services):
    write_advanced_inventory(connection, 'subnets', identity, services)
    record_actor_event(connection, account_id, kind='IPAM', action='Updated',
                       label=name, reason='Network service documentation saved',
                       fields=['DHCP and DNS servers'], subject=('Subnet', identity, name))


def change_inventory_record(connection, account_id, collection, record_id, record,
                            expected_location=UNCHANGED_LOCATION, new_location=None, *,
                            expected_record=None, expected_vlans=None, pool_review=None, gateway_review=None, service_edit=None):
    """Create, update or delete one source-shaped record without replacing other inventory."""
    section = SECTIONS.get(collection)
    if section is None or not can_access(connection, account_id, section, edit=True):
        raise PermissionError("Section edit permission required")
    if (not isinstance(record_id, str) or not record_id or
            (record is not None and
             (not isinstance(record, dict) or record.get("id") != record_id))):
        raise ValueError("Invalid inventory record")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, section, edit=True):
            raise PermissionError("Section edit permission was revoked")
        state = reconstruct_inventory(connection)
        previous_names = shared_location_names(state) if collection == "racks" else []
        records = state[collection]
        existing = next((item for item in records if item["id"] == record_id), None)
        if collection in ("subnets", "vlans"):
            require_ipam_record_match(existing, expected_record)
            if collection == "vlans" and (record is not None or existing is not None):
                validate_vlan_mutation(record, existing, state["subnets"], state["subnets"])
                if record is None:
                    require_vlan_no_subnet_associations(connection, record_id)
                    require_vlan_unreferenced(connection, record_id)
            if collection == "subnets":
                require_ipam_vlan_match(related_subnet_vlans((existing, record), state["vlans"]),
                                       expected_vlans)
                if record is not None:
                    record = preserve_fields(dict(record), existing or {}, ('dhcpServers', 'dnsServers'))
        if collection == "racks" and record is not None:
            height = record.get("heightU")
            previous_height = (existing or {}).get("heightU")
            if existing is None or type(height) is not type(previous_height) or height != previous_height:
                if type(height) is not int or not 1 <= height <= 100:
                    raise ValueError("Rack height must be a whole number from 1 to 100U.")
            previous_location = (existing or {}).get("location") or ""
            if expected_location is not UNCHANGED_LOCATION and previous_location != expected_location:
                raise ValueError("The rack location has changed. Reopen the rack editor.")
            location = record.get("location", "")
            if not isinstance(location, str):
                raise ValueError("Invalid location name")
            names = previous_names
            if location != previous_location and location and location not in names:
                if new_location is False:
                    raise ValueError("The selected location has changed. Reopen the rack editor.")
                if (not location.strip() or location != location.strip() or len(location) > 100 or
                        location.casefold() in ("blank", "racked", "unknown", "__caffoot_create_location__")):
                    raise ValueError("Invalid location name")
                if any(name.casefold() == location.casefold() for name in names):
                    raise ValueError("That location already exists. Select it from the list.")
        if (collection == "rackAccessories" and record is None and existing and
                existing.get("type") == "shelf" and
                any(d.get("rackShelfAccessoryId") == record_id for d in state["devices"])):
            raise ValueError("This shelf has linked devices. Review their reassignment or retirement with Devices and Racks edit permissions.")
        if collection == "rackAccessories" and existing is not None:
            guard_accessory_network_endpoints(connection, record_id, record)
            protect_power_equipment_change(connection, existing, record, accessory=True)
        if record is None:
            if existing is None:
                raise ValueError("Inventory record not found")
            state[collection] = [item for item in records if item["id"] != record_id]
        elif existing is None:
            records.append(record)
        else:
            state[collection] = [record if item["id"] == record_id else item
                                 for item in records]
        device_updates, allocation_updates = [], []
        services = None
        if service_edit is not None:
            if collection != 'subnets':
                raise ValueError('Network services apply to subnets')
            services = stage_subnet_services(connection, account_id, state, record, record_id, service_edit)
        if collection == "subnets":
            require_gateway_review(existing, record, gateway_review)
            if effective_pool(existing) != effective_pool(record):
                device_updates, allocation_updates = apply_pool_review(connection, account_id, state, existing, record, pool_review)
            elif pool_review is not None:
                raise ValueError("Unexpected DHCP pool review")
            validate_subnet_mutation(record, existing, state)
        validate_normalisation_vlans(state)
        validate_normalisation_devices(state)
        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])
        conflicts = find_rack_import_conflicts(state)
        if conflicts:
            raise ValueError(conflicts[0])
        persist_pool_claims(connection, account_id, device_updates, allocation_updates)
        table = COLLECTIONS[collection]
        if record is None:
            if collection == "subnets":
                drop_subnet_vlan_association(connection, record_id)
            connection.execute("DELETE FROM " + table + " WHERE id=?", (record_id,))
        elif existing is None:
            ordinal = connection.execute(
                "SELECT COALESCE(MAX(ordinal),-1)+1 FROM " + table
            ).fetchone()[0]
            if collection == "rackAccessories":
                connection.execute(
                    "INSERT INTO inventory_rack_accessories(id,rack_id,record_json,ordinal) "
                    "VALUES(?,?,?,?)",
                    (record_id, record.get("rackId", ""),
                     json.dumps(record, ensure_ascii=False, allow_nan=False), ordinal),
                )
            else:
                connection.execute(
                    "INSERT INTO " + table + "(id,record_json,ordinal) VALUES(?,?,?)",
                    (record_id, json.dumps(record, ensure_ascii=False, allow_nan=False),
                     ordinal),
                )
        elif collection == "rackAccessories":
            connection.execute(
                "UPDATE inventory_rack_accessories SET rack_id=?,record_json=? WHERE id=?",
                (record.get("rackId", ""),
                 json.dumps(record, ensure_ascii=False, allow_nan=False), record_id),
            )
        else:
            connection.execute(
                "UPDATE " + table + " SET record_json=? WHERE id=?",
                (json.dumps(record, ensure_ascii=False, allow_nan=False), record_id),
            )
        if collection == "racks":
            # Retain historic Rack-only names even after the last Rack moves or is removed.
            retain_location_names(connection, state, previous_names)
        if existing != record:
            action = "Created" if existing is None else "Deleted" if record is None else "Updated"
            fields = ([key for key in dict.fromkeys((*existing, *record))
                       if existing.get(key) != record.get(key)][:16]
                      if action == "Updated" else [])
            kind = {"subnets": "IPAM", "vlans": "IPAM",
                    "racks": "Rack", "rackAccessories": "Rack"}[collection]
            label = str((record or existing).get("name") or record_id)[:100]
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Inventory saved",
                     "changes": [{"action": action, "kind": kind,
                                  "label": label, "fields": fields,
                                  **audit_subject({"subnets":"Subnet", "vlans":"VLAN", "racks":"Rack", "rackAccessories":"Rack Accessory"}[collection], record_id, (record or existing).get("name")),
                                  **safe_inventory_differences(existing, record, collection, network_groups=state["networkGroups"])}],
                     "omitted": 0}
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),),
            )
        if collection in ("subnets", "vlans"):
            apply_subnet_vlan_updates(connection, [(collection, record_id, record, existing)],
                                      state["subnets"], state["vlans"])
        if services is not None:
            persist_subnet_services(connection, account_id, record_id, (record or existing)['name'], services)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def change_ipam_subnet_and_vlan_records(connection, account_id, changes, *, expected_vlans, pool_reviews=None, gateway_reviews=None, service_edits=None):
    """Save the published subnet form's linked subnet/VLAN edits as one transaction."""
    if not can_access(connection, account_id, "IPAM", edit=True):
        raise PermissionError("IPAM edit permission required")
    if not isinstance(changes, list) or not changes:
        raise ValueError("Invalid subnet changes")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "IPAM", edit=True):
            raise PermissionError("Section edit permission was revoked")
        state = reconstruct_inventory(connection)
        before = {key: list(state[key]) for key in ("subnets", "vlans")}
        seen, operations = set(), []
        for change in changes:
            if not isinstance(change, dict) or set(change) != {"collection", "id", "record", "expected"}:
                raise ValueError("Invalid subnet change")
            collection, identifier, record = (change["collection"], change["id"],
                                              change["record"])
            if (collection not in ("subnets", "vlans") or
                    not isinstance(identifier, str) or not identifier or
                    (collection, identifier) in seen or
                    (record is not None and
                     (not isinstance(record, dict) or record.get("id") != identifier))):
                raise ValueError("Invalid subnet or VLAN record")
            seen.add((collection, identifier))
            records = state[collection]
            existing = next((item for item in records if item["id"] == identifier), None)
            require_ipam_record_match(existing, change["expected"])
            if collection == 'subnets' and record is not None:
                record = preserve_fields(dict(record), existing or {}, ('dhcpServers', 'dnsServers'))
            if record is None:
                if existing is None:
                    raise ValueError("Inventory record not found")
                state[collection] = [item for item in records if item["id"] != identifier]
            elif existing is None:
                records.append(record)
            else:
                state[collection] = [record if item["id"] == identifier else item
                                     for item in records]
            operations.append((collection, identifier, record, existing))

        services = {}
        if service_edits is not None:
            if not isinstance(service_edits, dict) or set(service_edits) - {
                    identifier for collection, identifier, _, _ in operations if collection == 'subnets'}:
                raise ValueError('Invalid network service edits')
            for collection, identifier, record, existing in operations:
                if collection == 'subnets' and identifier in service_edits:
                    updated = stage_subnet_services(connection, account_id, state, record, identifier,
                                                   service_edits[identifier])
                    if updated is not None:
                        services[identifier] = ((record or existing)['name'], updated)

        pool_reviews = pool_reviews or {}
        if not isinstance(pool_reviews,dict):
            raise ValueError('Invalid DHCP pool reviews')
        device_updates, allocation_updates = [], []
        gateway_reviews = gateway_reviews or {}
        if not isinstance(gateway_reviews, dict) or set(gateway_reviews) - {identifier for collection, identifier, _, _ in operations if collection == 'subnets'}:
            raise ValueError('Invalid gateway protection reviews')
        for collection, identifier, record, existing in operations:
            if collection == 'subnets':
                require_gateway_review(existing, record, gateway_reviews.get(identifier))
        changed_pools = {identifier for collection,identifier,record,existing in operations if collection == 'subnets' and effective_pool(record) != effective_pool(existing)}
        if set(pool_reviews) - changed_pools:
            raise ValueError('Unexpected DHCP pool review')
        for collection,identifier,record,existing in operations:
            if collection != 'subnets' or identifier not in changed_pools:
                continue
            if record is None and any(a.get('status') == RESERVATION for ip,a in state['ipAllocations'].items() if ip_belongs_to_subnet(ip,existing.get('cidr'))):
                raise ValueError('Resolve every DHCP Reservation before deleting its subnet')
            updates, allocations = apply_pool_review(connection,account_id,state,existing,record,pool_reviews.get(identifier))
            device_updates.extend(updates); allocation_updates.extend(allocations)

        reviewed_subnets = [subnet for collection, _, record, existing in operations
                            if collection == "subnets" for subnet in (existing, record)]
        require_ipam_vlan_match(related_subnet_vlans(reviewed_subnets, before["vlans"]), expected_vlans)

        created_networks = [record for collection, _, record, existing in operations
                            if collection == "subnets" and record is not None and
                            record.get("kind", "network") == "network" and existing is None]
        if len(created_networks) > 50:
            raise ValueError("Create between 1 and 50 subnets per operation.")

        # Only an explicit VLAN operation may edit or remove an existing VLAN.
        # The subnet form may create a new catalogue record, but never change one.
        for collection, identifier, record, existing in operations:
            if collection != "vlans" or record == existing:
                continue
            if reviewed_subnets and existing is not None:
                raise ValueError("Save existing VLAN changes separately from subnet changes.")
            validate_vlan_mutation(record, existing, before["subnets"], state["subnets"])
            if record is None:
                require_vlan_no_subnet_associations(connection, identifier)
                require_vlan_unreferenced(connection, identifier)

        # Retain the published form's CIDR dependency and gateway rules.
        for collection, identifier, record, existing in operations:
            if collection != "subnets":
                continue
            if record is None:
                validate_subnet_mutation(record, existing, state)
                continue
            original = next((item for item in before["subnets"]
                             if item["id"] == identifier), None)
            if original and original.get("cidr") != record.get("cidr"):
                dependent_devices = [
                    d for d in state["devices"] if any(
                        row['mode'] == 'managed' and ip_belongs_to_subnet(row['address'], original.get('cidr'))
                        for row in owning_addresses(d, state))]
                dependent_ips = [
                    ip for ip in state["ipAllocations"] if
                    ip_belongs_to_subnet(ip, original.get("cidr"))]
                if dependent_devices or dependent_ips:
                    raise ValueError(
                        f"CIDR cannot be changed while {len(dependent_devices)} device(s) "
                        f"and {len(dependent_ips)} IPAM allocation(s) depend on the subnet."
                    )
            validate_subnet_mutation(record, original, state)

        validate_normalisation_vlans(state)
        validate_normalisation_devices(state)
        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])
        conflicts = find_rack_import_conflicts(state)
        if conflicts:
            raise ValueError(conflicts[0])
        persist_pool_claims(connection,account_id,device_updates,allocation_updates)
        changed = []
        for collection, identifier, record, existing in operations:
            if existing == record:
                continue
            table = COLLECTIONS[collection]
            if record is None:
                if collection == "subnets":
                    drop_subnet_vlan_association(connection, identifier)
                connection.execute("DELETE FROM " + table + " WHERE id=?", (identifier,))
            elif existing is None:
                ordinal = connection.execute(
                    "SELECT COALESCE(MAX(ordinal),-1)+1 FROM " + table
                ).fetchone()[0]
                connection.execute(
                    "INSERT INTO " + table + "(id,record_json,ordinal) VALUES(?,?,?)",
                    (identifier, json.dumps(record, ensure_ascii=False, allow_nan=False),
                     ordinal),
                )
            else:
                connection.execute(
                    "UPDATE " + table + " SET record_json=? WHERE id=?",
                    (json.dumps(record, ensure_ascii=False, allow_nan=False), identifier),
                )
            kind = "IPAM"
            action = "Created" if existing is None else "Deleted" if record is None else "Updated"
            changed.append({"action": action, "kind": kind,
                            "label": str((record or existing).get("name") or identifier)[:100],
                            **audit_subject({"subnets":"Subnet", "vlans":"VLAN"}[collection], identifier, (record or existing).get("name")),
                            "fields": [],
                            **safe_inventory_differences(existing, record, collection, network_groups=state["networkGroups"])})
        apply_subnet_vlan_updates(connection, operations, state["subnets"], state["vlans"])
        if changed:
            reason = "Inventory saved"
            subnet_batch = None
            if created_networks:
                def address_order(item):
                    address = canonical_ip(item['cidr'].split('/')[0], historical=True)
                    return address.version, int(address)
                ordered = sorted(created_networks, key=address_order)
                parents = {item.get("parentId") for item in created_networks}
                parent = next((s for s in state["subnets"] if len(parents) == 1 and
                               s["id"] in parents), None)
                context = str(parent.get("name") or parent["cidr"])[:100] if parent else "No single Address Block"
                subnet_batch = {"createdCount": len(created_networks),
                                "firstCidr": ordered[0]["cidr"], "lastCidr": ordered[-1]["cidr"],
                                "parentCidr": parent["cidr"] if parent else None}
                reason = (f"Created {len(created_networks)} subnet(s): "
                          f"{ordered[0]['cidr']} – {ordered[-1]['cidr']} · {context}")
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": reason, **({"subnetBatch": subnet_batch} if subnet_batch else {}),
                     "changes": changed[:16],
                     "omitted": max(0, len(changed) - 16)}
            connection.execute(
                "INSERT INTO inventory_change_history(record_json) VALUES(?)",
                (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),),
            )
        for identity, (name, rows) in services.items():
            persist_subnet_services(connection, account_id, identity, name, rows)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def delete_subnet_with_dependencies(connection, account_id, subnet_id,
                                    expected_devices, expected_ips, *, expected_subnet,
                                    expected_vlans, expected_allocations):
    """Published reviewed subnet deletion, including device detachment, in one save."""
    if not can_access(connection, account_id, "IPAM", edit=True):
        raise PermissionError("IPAM edit permission required")
    if (not isinstance(subnet_id, str) or not subnet_id or
            not isinstance(expected_devices, list) or
            not isinstance(expected_ips, list) or
            not isinstance(expected_subnet, dict) or
            not isinstance(expected_allocations, dict)):
        raise ValueError("Invalid subnet deletion request")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not can_access(connection, account_id, "IPAM", edit=True):
            raise PermissionError("Section edit permission was revoked")
        state = reconstruct_inventory(connection)
        subnet = next((s for s in state["subnets"] if s["id"] == subnet_id), None)
        require_ipam_record_match(subnet, expected_subnet)
        if any(s.get("parentId") == subnet_id for s in state["subnets"]):
            raise ValueError("Dependencies changed; deletion cancelled. Review the subnet again.")
        validate_subnet_mutation(None, subnet, state)
        if any(a.get('status') == RESERVATION for ip,a in state['ipAllocations'].items() if ip_belongs_to_subnet(ip,subnet.get('cidr'))):
            raise ValueError('Resolve every DHCP Reservation before deleting its subnet')
        cidr = subnet.get("cidr")
        # Organisational blocks never own independent devices or allocations.
        network = subnet.get("kind", "network") == "network"
        if network and any(
                row.get('subnetId') == subnet_id or row['mode'] == 'managed' and ip_belongs_to_subnet(row['address'], cidr)
                for device in state['devices'] for row in owning_addresses(device, state)
                if 'id' in row):
            raise ValueError('Review and remove managed addresses in Network Interfaces before deleting this subnet.')
        if network and any(row.get('dhcpSubnetId') == subnet_id
                           for active in active_records(state, 'devices').values()
                           for row in active.get('networkInterfaces', [])):
            raise ValueError('Review and remove DHCP interface relationships before deleting this subnet.')
        devices = [d for d in state["devices"] if network and any(
            row['mode'] == 'managed' and ip_belongs_to_subnet(row['address'], cidr)
            for row in owning_addresses(d, state))]
        if devices and not feature_enabled(connection, "Devices"):
            raise PermissionError("Cannot detach devices while Devices is disabled")
        ips = [ip for ip in state["ipAllocations"] if network and ip_belongs_to_subnet(ip, cidr)]
        owners = {d["primaryIp"]: d for d in devices}
        for ip in ips:
            a = state["ipAllocations"][ip]
            if ip not in owners or a.get("deviceId") != owners[ip]["id"] or a.get("reservedForDeviceId"):
                raise ValueError("Dependencies changed; deletion cancelled. Review the subnet again.")
        if any(d["primaryIp"] not in state["ipAllocations"] for d in devices):
            raise ValueError("Dependencies changed; deletion cancelled. Review the subnet again.")
        actual_devices = sorted((d["id"], d["primaryIp"]) for d in devices)
        if (actual_devices != sorted(
                (d.get("id"), d.get("ip")) for d in expected_devices
                if isinstance(d, dict)) or
                len(expected_devices) != len(actual_devices) or
                sorted(ips) != sorted(expected_ips)):
            raise ValueError("Subnet or dependent records changed after preview. Deletion cancelled; please review again.")

        network = not subnet.get("kind") or subnet.get("kind") == "network"
        domain = subnet.get("parentId") or "__unassigned__"
        linked = ([v for v in state["vlans"]
                   if _number(v.get("vlanId")) == _number(subnet.get("vlan")) and
                   (v.get("parentId") or "__unassigned__") == domain]
                  if network and subnet.get("vlan") not in (None, "") else [])
        require_ipam_vlan_match(linked, expected_vlans)
        if expected_allocations != {ip: state["ipAllocations"][ip] for ip in ips}:
            raise StaleIpamReview("IP allocations changed after preview. Review the subnet again.")

        now = int(time.time())
        for device in devices:
            reservation = connection.execute(
                "SELECT account_id,expires_at FROM device_edit_reservations WHERE device_id=?",
                (device["id"],)
            ).fetchone()
            if reservation and reservation[1] > now and reservation[0] != account_id:
                raise ValueError("Device is being edited by another user")

        # Published confirmation retains the previous IP as device metadata,
        # and removes active allocation records with the deleted subnet.
        for device in devices:
            device["previousPrimaryIp"] = device["primaryIp"]
            device["primaryIp"] = ""
        for ip in ips:
            require_honeypot_release(state, ip)
            del state["ipAllocations"][ip]
        state["subnets"] = [s for s in state["subnets"] if s["id"] != subnet_id]
        validate_normalisation_vlans(state)
        validate_normalisation_devices(state)
        errors = validate_detached_application_state(state)
        if errors:
            raise ValueError(errors[0])

        for device in devices:
            connection.execute(
                "UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?",
                (json.dumps(device, ensure_ascii=False, allow_nan=False), device["id"])
            )
            connection.execute(
                "DELETE FROM device_edit_reservations WHERE device_id=? AND account_id=?",
                (device["id"], account_id)
            )
        for ip in ips:
            connection.execute("DELETE FROM inventory_ip_allocations WHERE ip=?", (ip,))
        drop_subnet_vlan_association(connection, subnet_id)
        connection.execute("DELETE FROM inventory_subnets WHERE id=?", (subnet_id,))
        changes = [{"action": "Updated", "kind": "Device",
                    "label": str(d["name"])[:100],
                    **audit_subject("Device", d["id"], d["name"]),
                    "fields": ["previousPrimaryIp", "primaryIp"]} for d in devices]
        changes.extend({"action": "Deleted", "kind": "IPAM",
                        "label": ip, **audit_subject("IPAM", ip, ip), "fields": []} for ip in ips)
        changes.append({"action": "Deleted", "kind": "IPAM",
                        "label": str(subnet.get("name") or subnet_id)[:100],
                        **audit_subject("Subnet", subnet_id, subnet.get("name")),
                        "fields": []})
        event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                 "reason": "Inventory saved", "changes": changes[:60],
                 "omitted": max(0, len(changes) - 60)}
        connection.execute(
            "INSERT INTO inventory_change_history(record_json) VALUES(?)",
            (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),)
        )
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def remove_linked_rack_shelf(connection, account_id, shelf_id, expected_shelf, devices):
    """Apply every reviewed device choice and shelf removal together, or none.

    Reuse device revisions and the existing five-minute reservations. The shelf
    preview is compared with its saved record; no extra locking table is needed.
    """
    from .audit_events import safe_device_differences
    if (not isinstance(shelf_id, str) or not shelf_id or
            not isinstance(expected_shelf, dict) or expected_shelf.get("id") != shelf_id or
            not isinstance(devices, list)):
        raise ValueError("Invalid rack shelf removal request")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if not all(can_access(connection, account_id, section, edit=True)
                   for section in ("Devices", "Racks")):
            raise PermissionError("Devices and Racks edit permissions are required to remove a linked shelf")
        state = reconstruct_inventory(connection)
        shelf = next((item for item in state["rackAccessories"] if item["id"] == shelf_id), None)
        if shelf is None or shelf.get("type") != "shelf" or shelf != expected_shelf:
            raise ValueError("The rack shelf changed after review. Refresh and review it again.")
        linked = {d["id"]: d for d in state["devices"] if d.get("rackShelfAccessoryId") == shelf_id}
        choices = {}
        for item in devices:
            if not isinstance(item, dict):
                raise ValueError("Choose an action for every shelf-mounted device")
            action = item.get("action")
            keys = ({"deviceId", "revision", "action", "rackId", "shelfId"}
                    if action == "reassign" else {"deviceId", "revision", "action"})
            identifier = item.get("deviceId")
            if (set(item) != keys or action not in ("retire", "reassign") or
                    not isinstance(identifier, str) or identifier in choices or
                    type(item.get("revision")) is not int or item["revision"] < 0):
                raise ValueError("Invalid shelf-mounted device choice")
            choices[identifier] = item
        if set(choices) != set(linked):
            raise ValueError("Shelf contents changed after review. Review every linked device again.")
        updates, changes = {}, []
        now = int(time.time())
        for identifier, previous in linked.items():
            item = choices[identifier]
            revision = connection.execute(
                "SELECT revision FROM inventory_devices WHERE id=?", (identifier,)
            ).fetchone()
            if revision is None or revision[0] != item["revision"]:
                raise ValueError("A shelf-mounted device changed after review. Refresh and review again.")
            reservation = connection.execute(
                "SELECT account_id,expires_at,base_revision FROM device_edit_reservations WHERE device_id=?",
                (identifier,),
            ).fetchone()
            if reservation:
                if reservation[0] != account_id and reservation[1] > now:
                    raise ValueError("A shelf-mounted device is being edited by another user")
                if reservation[0] == account_id and (reservation[1] <= now or reservation[2] != revision[0]):
                    raise ValueError("Device edit reservation expired or changed. Reopen the shelf review.")
            record = dict(previous)
            if item["action"] == "retire":
                record.update(status="Retired", rackId="", rackShelfAccessoryId="")
                require_host_guests_resolved(state["devices"], previous, record)
            else:
                if (not isinstance(item["rackId"], str) or not isinstance(item["shelfId"], str)
                        or not item["rackId"] or not item["shelfId"] or item["shelfId"] == shelf_id):
                    raise ValueError("Choose another existing rack shelf for reassignment")
                record.update(rackId=item["rackId"], rackShelfAccessoryId=item["shelfId"])
            # Shelf placement is always derived, including when retiring a linked device.
            record.update(face=None, rackUStart=None, rackUEnd=None, rackUHeight=None)
            updates[identifier] = record
            fields = [key for key in dict.fromkeys((*previous, *record))
                      if previous.get(key) != record.get(key)]
            changes.append({"action": "Updated", "kind": "Device", "label": str(record["name"])[:100],
                            **audit_subject("Device", record["id"], record["name"]),
                            "fields": fields, **safe_device_differences(previous, record)})
        state["devices"] = [updates.get(d["id"], d) for d in state["devices"]]
        state["rackAccessories"] = [a for a in state["rackAccessories"] if a["id"] != shelf_id]
        validate_normalisation_devices(state)
        errors = validate_detached_application_state(state)
        conflicts = find_rack_import_conflicts(state)
        if errors or conflicts:
            raise ValueError((errors or conflicts)[0])
        for identifier, record in updates.items():
            connection.execute(
                "UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?",
                (json.dumps(record, ensure_ascii=False, allow_nan=False), identifier),
            )
            connection.execute("DELETE FROM device_edit_reservations WHERE device_id=? AND account_id=?",
                               (identifier, account_id))
        connection.execute("DELETE FROM inventory_rack_accessories WHERE id=?", (shelf_id,))
        rack = next((r for r in state["racks"] if r["id"] == shelf.get("rackId")), {})
        former_location = f"{rack.get('name') or shelf.get('rackId')} · Shelf U{shelf.get('startU')} ({str(shelf.get('face')).title()})"
        changes.append({"action": "Deleted", "kind": "Rack", "label": former_location[:100],
                        **audit_subject("Rack Accessory", shelf_id, shelf.get("name")),
                        "fields": ["rackShelfAccessoryId", "rackId", "startU", "face"],
                        **safe_inventory_differences(shelf, {}, "rackAccessories")})
        # Keep every affected device in the existing bounded history representation.
        for start in range(0, len(changes), 60):
            event = {"at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                     "reason": "Inventory saved", "changes": changes[start:start + 60], "omitted": 0}
            connection.execute("INSERT INTO inventory_change_history(record_json) VALUES(?)",
                               (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),))
        connection.commit()
        return len(updates)
    except BaseException:
        connection.rollback()
        raise
