"""Address ownership and reviewed changes for active Device networking."""
import copy

from .advanced_inventory_storage import active_records, write_advanced_inventory
from .dhcp_claims import STATIC_CONFIRMATION, RESERVATION, expected_status, pool_networks, require_address_review
from .ipam_validation import live_ip_belongs_to_subnet
from .honeypots import require_honeypot_release
from .network_interfaces import (NETWORK_FIELDS, ROUTING_TYPES, SUMMARY_FIELDS, address_summary,
                                 canonical_ip, derive_primary, effective_addresses, validate_interface_input)
from .permissions import can_access, feature_enabled
from .port_inventory import keep_inventory


def stage_independent_port_groups(connection, actor, state, record, request, section):
    """Stage hardware-only changes without changing the Device's IP addressing."""
    if not isinstance(request, dict) or set(request) != {'details', 'reviews'}:
        return None
    details = request['details']
    if not isinstance(details, dict) or not details or not details.keys() <= {'portGroups', 'portInventory'}:
        return None
    if section != 'Devices' or not can_access(connection, actor, 'Devices', edit=True):
        raise PermissionError('Devices edit permission required for Port Groups')
    if request['reviews'] != {}:
        raise ValueError('Port Groups do not accept address reviews')
    devices = active_records(state, 'devices')
    previous = devices.get(record['id'], {})
    if 'networkInterfaces' in previous:
        raise ValueError('Keep the recorded Network Interfaces when updating Port Groups')
    updated = dict(previous)
    updated.pop('portGroups', None)
    source = next((item for item in state['devices'] if item['id'] == record['id']), None)
    if 'portGroups' not in details:
        details = dict(details, portGroups=previous.get('portGroups', []))
    updated.update(validate_interface_input(record, previous, details, source, actor=actor, state=state))
    if updated:
        devices[record['id']] = updated
    else:
        devices.pop(record['id'], None)
    return previous, updated


def prepare_interface_save(connection, actor, state, previous, record, request, section):
    """Stage trusted Device data and allocation changes in the existing transaction."""
    devices = active_records(state, 'devices')
    old = devices.get(record['id'], {})
    if request is None:
        keep_inventory(record, old)
    if request is None and 'networkInterfaces' not in old:
        return None
    new = dict(old)
    old_addresses = effective_addresses(previous, state) if previous else []
    if request is None:
        if any(record.get(key) != previous.get(key) for key in SUMMARY_FIELDS):
            raise ValueError('Edit addresses through the recorded network interface')
        # Existing hardware rights must still hold if VM or Device type changes.
        validate_interface_input(record, old, {key: old[key] for key in (NETWORK_FIELDS & old.keys()) - {'portInventory'}}, previous)
        reviews = {}
    else:
        if not isinstance(request, dict) or set(request) != {'details', 'reviews'}:
            raise ValueError('Invalid Device networking request')
        reviews = request['reviews']
        if not isinstance(reviews, dict) or len(reviews) > 20000:
            raise ValueError('Invalid address reviews')
        if section == 'Racks' or section == 'Devices' and not can_access(connection, actor, 'Devices', edit=True):
            raise PermissionError('Devices edit permission required')
        for key in NETWORK_FIELDS:
            new.pop(key, None)
        if section == 'IPAM' and isinstance(request['details'], dict) and 'portInventory' in request['details']:
            raise PermissionError('IPAM edit permission allows managed address changes only')
        new.update(validate_interface_input(record, old, request['details'], previous, actor=actor, state=state))
        if 'networkInterfaces' not in new:
            if 'networkInterfaces' in old:
                raise ValueError('Remove individual interfaces and review their addresses first')
            raise ValueError('Add an interface to use advanced networking')
        if section == 'IPAM':
            def hardware(active):
                return [{k: v for k, v in row.items() if k != 'addresses'}
                        for row in active.get('networkInterfaces', [])]
            if ('networkInterfaces' not in old or hardware(new) != hardware(old)
                    or any(new.get(k) != old.get(k) for k in ('portGroups', 'wanConnections', 'portInventory'))):
                raise PermissionError('IPAM edit permission allows managed address changes only')
            def unmanaged(active):
                return [(row['id'], a) for row in active['networkInterfaces']
                        for a in row['addresses'] if a['mode'] != 'managed']
            unmanaged_ids = {row['id'] for _, row in unmanaged(old)}
            changes_unmanaged_primary = (new.get('primaryAddressId') != old.get('primaryAddressId')
                                         and bool({new.get('primaryAddressId'), old.get('primaryAddressId')} & unmanaged_ids))
            if unmanaged(new) != unmanaged(old) or changes_unmanaged_primary:
                raise PermissionError('Devices edit permission required for non-managed addresses')
        old_managed = {address['id']: row['id'] for row in old.get('networkInterfaces', [])
                       for address in row['addresses'] if address['mode'] == 'managed'}
        moved_managed = any(old_managed[address['id']] != row['id']
                            for row in new['networkInterfaces'] for address in row['addresses']
                            if address['id'] in old_managed)
        if moved_managed and not can_access(connection, actor, 'IPAM', edit=True):
            raise PermissionError('IPAM edit permission required to reassign a managed address')
        if new.get('networkInterfaces') == [] and not new.get('portGroups') and not new.get('wanConnections'):
            new.pop('networkInterfaces')
    if new:
        devices[record['id']] = new
    else:
        devices.pop(record['id'], None)
    record = derive_primary(record, new)
    new_addresses = effective_addresses(record, state)
    # A named-interface conversion must preserve the old record exactly.
    # Direct Device address editing uses the same reviewed ownership changes below.
    if ('networkInterfaces' not in old and previous
            and not any(row['name'] is None for row in new.get('networkInterfaces', []))):
        require_legacy_conversion(previous, new, old_addresses, new_addresses)
    old_dhcp = [row.get('dhcpSubnetId') for row in old.get('networkInterfaces', []) if row.get('dhcpSubnetId')]
    new_dhcp = [row.get('dhcpSubnetId') for row in new.get('networkInterfaces', []) if row.get('dhcpSubnetId')]
    if previous and previous.get('dhcpSubnetId') and 'networkInterfaces' not in old:
        old_dhcp = [previous['dhcpSubnetId']]
    if old_dhcp != new_dhcp and not can_access(connection, actor, 'IPAM', edit=True):
        raise PermissionError('IPAM edit permission required to change a DHCP subnet')
    updates = change_address_ownership(connection, actor, state, record, old_addresses, new_addresses, reviews, section)
    return record, old, new, updates


def require_legacy_conversion(previous, new, old_addresses, new_addresses):
    """Require an exact handover of the existing simple record on conversion."""
    if old_addresses:
        legacy = old_addresses[0]
        primary = next((address for address in new_addresses if address['id'] == new.get('primaryAddressId')), {})
        if (any(primary.get(key) != legacy[key] for key in ('address', 'family', 'mode'))
                or primary.get('reservation', '') != legacy['reservation']):
            raise ValueError('Move the existing Primary IP and its reservation to the designated interface without changing it')
    if previous.get('dhcpAssigned') and not any(
            row.get('dhcpAssigned') and row.get('dhcpSubnetId') == previous.get('dhcpSubnetId')
            for row in new.get('networkInterfaces', [])):
        raise ValueError('Move the existing DHCP Assigned setting and subnet onto an interface')


def change_address_ownership(connection, actor, state, record, old, new, reviews, section):
    allocations = state['ipAllocations']
    bindings = active_records(state, 'ipAllocations')
    old_global = {row['address']: row for row in old if row['mode'] in ('basic', 'managed')}
    new_global = {}
    for row in new:
        ip = row['address']
        if row['mode'] not in ('basic', 'managed'):
            continue
        if ip in new_global:
            raise ValueError('Duplicate Device address: ' + ip)
        new_global[ip] = row
    old_ids = {row['id']: row for row in old if 'id' in row}
    before = {}
    used_reviews = set()
    for ip in dict.fromkeys((*old_global, *new_global)):
        older, proposed = old_global.get(ip, {}), new_global.get(ip, {})
        old_mode, new_mode = older.get('mode'), proposed.get('mode')
        old_managed, new_managed = old_mode == 'managed', new_mode == 'managed'
        if old_mode == 'basic' and new_managed:
            raise ValueError('Use Link to IPAM to link an existing basic address explicitly')
        if old_managed and new_mode == 'basic':
            raise ValueError('A managed address cannot be converted to a basic address')
        if old_managed and new_managed and older.get('id') and older['id'] != proposed.get('id'):
            raise ValueError('Keep the address identifier when editing an existing managed address')
        if proposed.get('id') in old_ids and old_ids[proposed['id']]['mode'] == 'basic' and new_managed:
            raise ValueError('Use Link to IPAM to link an existing basic address explicitly')
        if older != proposed:
            legacy_handover = (older and proposed and not older.get('id') and old_mode == new_mode
                               and older.get('reservation', '') == proposed.get('reservation', ''))
            if not legacy_handover:
                if (old_managed or new_managed) and not can_access(connection, actor, 'IPAM', edit=True):
                    raise PermissionError('IPAM edit permission required for managed address changes')
                if section == 'IPAM' and (old_mode == 'basic' or new_mode == 'basic'):
                    raise PermissionError('Devices edit permission required for basic address changes')
                if new_mode == 'basic' and not older and feature_enabled(connection, 'IPAM'):
                    raise ValueError('New basic addresses require IPAM to be disabled')
        if not (old_managed or new_managed):
            continue

        allocation = allocations.get(ip)
        old_binding = bindings.get(ip, {})
        before[ip] = (copy.deepcopy(allocation), dict(old_binding))
        if old_managed and (not allocation or allocation.get('deviceId') != record['id']
                            or old_binding.get('addressId') != older.get('id')):
            raise ValueError('Address ownership changed. Refresh and review the Device.')
        if old_managed != new_managed:
            require_honeypot_release(state, ip)
        if not old_managed and new_managed:
            from .device_saves import _check_primary_ip_claim
            _check_primary_ip_claim(allocations, ip, record['id'])
            if allocation and allocation.get('deviceId'):
                raise ValueError('Existing address ownership must be resolved before assignment')
        review = reviews.get(ip)
        if review is not None:
            used_reviews.add(ip)
        if old_managed and not new_managed:
            if (not isinstance(review, dict) or review.get('confirmed') is not True
                    or review.get('expectedOld') != allocation or review.get('addressId') != older.get('id')):
                raise ValueError('Review and confirm release of ' + ip)
        previous_summary = address_summary(older) if old_managed else {}
        next_summary = address_summary(proposed) if new_managed else {}
        require_address_review(state, previous_summary, next_summary, review)
        if new_managed:
            current = dict(allocation or {'notes': ''})
            status = expected_status(next_summary)
            current.update(deviceId=record['id'], hostname=record['name'], status=status)
            if pool_networks(state, ip) and status == 'Assigned':
                if (previous_summary != next_summary or
                        allocation and allocation.get(STATIC_CONFIRMATION) is True):
                    current[STATIC_CONFIRMATION] = True
            else:
                current.pop(STATIC_CONFIRMATION, None)
            allocations[ip] = current
            bindings[ip] = {**old_binding, 'addressId': proposed['id']}
        else:
            current = dict(allocation)
            current.update(deviceId='', hostname='', status='Available')
            current.pop(STATIC_CONFIRMATION, None)
            if current.get('reservedForDeviceId') == record['id']:
                current['reservedForDeviceId'] = ''
            allocations[ip] = current
            bindings.pop(ip, None)
    if set(reviews) != used_reviews:
        raise ValueError('Unexpected address review. Reopen the Device editor.')
    return before


def persist_interface_allocations(connection, state, updates):
    import json
    changes = []
    for ip, (before, old_binding) in updates.items():
        allocation = state['ipAllocations'][ip]
        binding = active_records(state, 'ipAllocations').get(ip, {})
        if allocation != before:
            connection.execute(
                'INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) '
                'ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json',
                (ip, json.dumps(allocation, ensure_ascii=False, allow_nan=False)))
        if binding != old_binding:
            write_advanced_inventory(connection, 'ipAllocations', ip, binding)
        if allocation != before or binding != old_binding:
            changes.append((ip, before or {}, allocation, binding != old_binding))
    return changes


def validate_network_ownership(state):
    """Check every active address and its allocation against the effective inventory."""
    errors = []
    subnets = {s.get('id'): s for s in state['subnets'] if s.get('kind', 'network') == 'network'}
    gateways = {canonical_ip(s.get('gateway'), historical=True) for s in subnets.values()} - {None}
    devices = active_records(state, 'devices')
    bindings = active_records(state, 'ipAllocations')
    allocations = state['ipAllocations']
    indexed_allocations = {}
    for key in allocations:
        canonical = canonical_ip(key, historical=True)
        if canonical is not None:
            indexed_allocations.setdefault(canonical, []).append(key)
    owners = {}
    for device in state['devices']:
        active = devices.get(device['id'], {})
        advanced = 'networkInterfaces' in active
        for interface in active.get('networkInterfaces', []):
            subnet_id = interface.get('dhcpSubnetId')
            if subnet_id and (subnet_id not in subnets or ':' in subnets[subnet_id]['cidr']):
                errors.append('DHCP Assigned references a missing IPv4 subnet')
        for row in effective_addresses(device, state):
            mode = row['mode']
            if mode not in ('managed', 'basic'):
                continue
            ip = row['address']
            canonical = canonical_ip(ip, historical=True)
            if canonical is None:
                continue  # The legacy validator reports invalid legacy IPv4.
            owners.setdefault(canonical, []).append((device, row))
            if not advanced:
                continue
            if canonical in gateways and device.get('type') not in ROUTING_TYPES:
                errors.append('Address conflicts with a protected subnet gateway: ' + ip)
            variants = indexed_allocations.get(canonical, [])
            allocation = allocations.get(ip)
            if mode == 'basic':
                if any(allocations[key].get('status') not in (None, '', 'Available')
                       or allocations[key].get('deviceId') or allocations[key].get('reservedForDeviceId')
                       for key in variants):
                    errors.append('Basic IP conflicts with an IPAM assignment or reservation: ' + ip)
                continue
            subnet = subnets.get(row.get('subnetId'))
            if not subnet or not live_ip_belongs_to_subnet(ip, subnet.get('cidr')):
                errors.append('Managed address has no matching subnet: ' + ip)
            if (variants != [ip] or not allocation or allocation.get('deviceId') != device['id']
                    or bindings.get(ip, {}).get('addressId') != row['id']
                    or allocation.get('status') != expected_status(address_summary(row))):
                errors.append('IPAM ownership is out of sync for ' + ip)
    for canonical, rows in owners.items():
        if len(rows) > 1 and any('id' in address for _, address in rows):
            errors.append(f'Duplicate address ownership: {canonical}')
    for ip, binding in bindings.items():
        if 'addressId' not in binding:
            continue
        allocation = allocations.get(ip, {})
        rows = owners.get(canonical_ip(ip), [])
        if not any(d['id'] == allocation.get('deviceId') and row.get('id') == binding['addressId']
                   and row['address'] == ip and row['mode'] == 'managed' for d, row in rows):
            errors.append('IPAM allocation has no matching Device address: ' + ip)
    return errors
