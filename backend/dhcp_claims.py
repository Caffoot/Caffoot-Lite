"""Explicit fixed-address intent and reviewed DHCP pool transitions.

These records document equipment; they never configure or verify a DHCP server.
All mutating helpers run within the existing caller's BEGIN IMMEDIATE transaction.
"""
import copy
import json
import time
from .ipam_validation import _ip_number
from .subnet_validation import dhcp_pool_bounds
from .permissions import can_access
from .advanced_inventory_storage import active_records, write_advanced_inventory
from .network_interfaces import address_summary, derive_primary, owning_addresses

RESERVATION = 'DHCP Reservation'
STATIC_CONFIRMATION = 'staticInDhcpPoolConfirmed'


def in_pool(subnet, ip):
    bounds = dhcp_pool_bounds(subnet)
    number = _ip_number(ip)
    return bool(bounds and number is not None and bounds[0] <= number <= bounds[1] and number != bounds[2])


def pool_networks(state, ip):
    return [s for s in state['subnets'] if in_pool(s, ip)]


def expected_status(device):
    return RESERVATION if device.get('dhcpReservation') is True else 'Reserved' if device.get('ipReserved') else 'Assigned'


def validate_claims(state):
    errors = []
    addressed = {}
    active = active_records(state, 'devices')
    for device in state['devices']:
        advanced = 'networkInterfaces' in active.get(device['id'], {})
        if not advanced and 'dhcpReservation' in device and device['dhcpReservation'] is not True:
            errors.append('DHCP Reservation must be true or omitted')
        for row in owning_addresses(device, state):
            ip = row['address']
            addressed[(device['id'], ip)] = row
            details = address_summary(row) if advanced else device
            if details.get('dhcpReservation') and (
                    row['mode'] != 'managed' or details.get('ipReserved') or
                    details.get('dhcpAssigned') or details.get('dhcpSubnetId')):
                errors.append('DHCP Reservation requires a managed fixed IP without contradictory address modes')
            if pool_networks(state, ip):
                allocation = state['ipAllocations'].get(ip, {})
                if row['mode'] == 'basic' or allocation.get('deviceId') != device['id']:
                    errors.append('Basic or unmatched Device addresses cannot be enclosed by a DHCP pool')
    for ip, allocation in state['ipAllocations'].items():
        if not isinstance(allocation, dict):
            continue
        pools = pool_networks(state, ip)
        fixed = allocation.get('status') == RESERVATION
        confirmed = STATIC_CONFIRMATION in allocation
        if fixed or confirmed:
            if len(pools) != 1:
                errors.append('Fixed DHCP and confirmed in-pool static addresses require exactly one eligible pool: ' + ip)
            if confirmed and (allocation[STATIC_CONFIRMATION] is not True or allocation.get('status') != 'Assigned'):
                errors.append('Static confirmation requires an in-pool Static Address: ' + ip)
            linked = allocation.get('deviceId')
            row = addressed.get((linked, ip))
            if linked and (not row or row['mode'] != 'managed' or
                           expected_status(address_summary(row)) != allocation.get('status')):
                errors.append('Fixed-address ownership is inconsistent: ' + ip)
        if pools and not (fixed or confirmed) and (allocation.get('deviceId') or allocation.get('reservedForDeviceId') or
                allocation.get('status') not in (None, '', 'Available')):
            errors.append('Confirm each existing address as Statically Assigned or DHCP Reservation: ' + ip)
    return errors


def reviewed_pool_rows(connection, account_id, state, previous, proposed):
    """Deduplicate Device+allocation; never disclose hidden Device identities."""
    rows = []
    addresses = [(d, address) for d in state['devices'] for address in owning_addresses(d, state)
                 if address['family'] == 4]
    ips = set(state['ipAllocations']) | {address['address'] for _, address in addresses}
    for ip in sorted(ips, key=lambda value: (_ip_number(value) or 0, value)):
        allocation = state['ipAllocations'].get(ip)
        if _ip_number(ip) is None:
            continue
        owners = [(d, row) for d, row in addresses if _ip_number(row['address']) == _ip_number(ip)]
        aliases = [key for key in state['ipAllocations'] if key != ip and _ip_number(key) == _ip_number(ip)]
        old = bool(previous and in_pool(previous, ip))
        new = bool(proposed and in_pool(proposed, ip))
        recorded = bool(owners or allocation and (allocation.get('deviceId') or allocation.get('reservedForDeviceId') or allocation.get('status') not in (None, '', 'Available')))
        # In-range valid explicit claims stay untouched; leaving static claims are reviewed to remove only the marker.
        if not recorded or not (new and not old or old and not new):
            continue
        if owners or allocation and (allocation.get('deviceId') or allocation.get('reservedForDeviceId')):
            if not can_access(connection, account_id, 'Devices'):
                raise PermissionError('This pool affects Device relationships unavailable with your current access. No changes were made.')
        owner = owners[0][0] if len(owners) == 1 else None
        linked = allocation.get('deviceId') if allocation else None
        blocked = bool(aliases or len(owners) > 1 or any(row['mode'] == 'basic' for _, row in owners) or
                       owner and (not allocation or linked != owner['id']) or linked and (not owner or linked != owner['id']) or
                       allocation and allocation.get('reservedForDeviceId') and not any(d['id'] == allocation['reservedForDeviceId'] for d in state['devices']))
        if allocation and allocation.get('status') not in ('Available', 'Assigned', 'Reserved', RESERVATION):
            blocked = True
        if owner and allocation and allocation.get('reservedForDeviceId') not in (None, '', owner['id']):
            blocked = True
        snapshots = []
        for d, address in owners:
            revision = connection.execute('SELECT revision FROM inventory_devices WHERE id=?', (d['id'],)).fetchone()
            details = address_summary(address) if 'id' in address else d
            snapshot = dict(id=d['id'], revision=revision[0], name=d.get('name'))
            snapshot.update({key: details.get(key) for key in (
                'primaryIp', 'primaryIpMode', 'ipReserved', 'dhcpReservation', 'dhcpAssigned', 'dhcpSubnetId')})
            if 'id' in address:
                snapshot['addressId'] = address['id']
            snapshots.append(snapshot)
        rows.append(dict(ip=ip, allocation=copy.deepcopy(allocation), devices=snapshots, blocked=blocked,
                         entering=new, status=(allocation or {}).get('status') or 'Available',
                         owner=owner.get('name') if owner else (allocation or {}).get('hostname') or '',
                         reason='Confirm recorded addressing inside the proposed pool' if new else 'Address leaves the documented pool'))
    return rows


def apply_pool_review(connection, account_id, state, previous, proposed, review):
    rows = reviewed_pool_rows(connection, account_id, state, previous, proposed)
    if review is None:
        if rows:
            raise ValueError('Review every affected DHCP pool address before saving')
        return [], []
    if not isinstance(review, dict) or set(review) != {'rows', 'actions'} or review['rows'] != rows:
        raise ValueError('DHCP pool or affected addresses changed after review. Review again.')
    actions = review['actions']
    if not isinstance(actions, list) or len(actions) != len(rows) or any(not isinstance(a, dict) for a in actions):
        raise ValueError('Choose an explicit action for every affected address')
    choices = {a.get('ip'): a for a in actions}
    if len(choices) != len(rows) or set(choices) != {r['ip'] for r in rows}:
        raise ValueError('Choose an explicit action for every affected address')
    updates, changes = [], []
    for row in rows:
        if row['blocked']:
            raise ValueError('Resolve basic, conflicting or unavailable address relationships before changing the pool')
        action = choices[row['ip']]
        # Keep the existing action format for compatibility. The pool review records
        # the selected address type, not an acknowledgement of server configuration.
        if set(action) != {'ip', 'status', 'staticAcknowledged'}:
            raise ValueError('Invalid DHCP pool confirmation')
        status = action['status']
        if row['entering']:
            if status not in ('Assigned', RESERVATION):
                raise ValueError('Choose Statically Assigned or DHCP Reservation for each entering address')
        elif row['status'] == RESERVATION:
            if status not in ('Assigned', 'Reserved'):
                raise ValueError('Explicitly retain the same IP as Static Address or Reserved')
        elif status != row['status']:
            raise ValueError('Leaving static addresses retain their recorded status')
        ip = row['ip']
        allocation = state['ipAllocations'][ip]
        before = dict(allocation)
        allocation['status'] = status
        if row['entering'] and status == 'Assigned':
            allocation[STATIC_CONFIRMATION] = True
        else:
            allocation.pop(STATIC_CONFIRMATION, None)
        for snapshot in row['devices']:
            active = connection.execute('SELECT 1 FROM device_edit_reservations WHERE device_id=? AND expires_at>?',
                                        (snapshot['id'], int(time.time()))).fetchone()
            if active:
                raise ValueError('An affected Device has an active edit reservation. Close it and review again.')
            device = next(d for d in state['devices'] if d['id'] == snapshot['id'])
            old_device = dict(device)
            active = active_records(state, 'devices').get(device['id'])
            updated = None
            if 'addressId' in snapshot:
                updated = copy.deepcopy(active)
                address = next(row for interface in updated['networkInterfaces'] for row in interface['addresses']
                               if row['id'] == snapshot['addressId'])
                address.pop('reservation', None)
                if status in ('Reserved', RESERVATION):
                    address['reservation'] = 'reserved' if status == 'Reserved' else 'dhcp'
                summary = derive_primary(device, updated)
                device.clear()
                device.update(summary)
                active_records(state, 'devices')[device['id']] = updated
            else:
                device.pop('dhcpReservation', None)
                if status == 'Reserved' or 'ipReserved' in device:
                    device['ipReserved'] = status == 'Reserved'
                if status == RESERVATION:
                    device['dhcpReservation'] = True
            if device != old_device or updated is not None and updated != active:
                updates.append((old_device, dict(device), updated))
        changes.append((ip, before, dict(allocation)))
    return updates, changes


def require_address_review(state, previous, record, review):
    old_ip, new_ip = previous.get('primaryIp') or '', record.get('primaryIp') or ''
    old = state['ipAllocations'].get(old_ip)
    new = state['ipAllocations'].get(new_ip)
    changed = any(previous.get(k) != record.get(k) for k in ('primaryIp','ipReserved','dhcpReservation'))
    standalone = bool(new and new.get('status') == RESERVATION and not new.get('deviceId'))
    in_documented_pool = bool(new_ip and pool_networks(state,new_ip))
    pool_static = in_documented_pool and not record.get('dhcpReservation')
    if changed and in_documented_pool and new:
        if new.get('status') not in (None, '', 'Available', 'Assigned', 'Reserved', RESERVATION):
            raise ValueError('Resolve the unrecognised recorded address status before claiming it')
        if old_ip != new_ip and record.get('dhcpReservation') and new.get('status') in ('Assigned', 'Reserved'):
            raise ValueError('Choose an eligible DHCP Reservation address, not an existing static or ordinary Reserved claim')
    needs_review = (changed and (previous.get('dhcpReservation') or record.get('dhcpReservation') or pool_static or old and old.get(STATIC_CONFIRMATION))) or standalone
    if not needs_review:
        return
    expected = dict(oldIp=old_ip,newIp=new_ip,expectedOld=old,expectedNew=new)
    if not isinstance(review,dict) or any(review.get(k) != v for k,v in expected.items()) or review.get('confirmed') is not True:
        raise ValueError('Review and confirm the old and new fixed address, ownership and allocation before saving')
    if pool_static and review.get('staticAcknowledged') is not True:
        raise ValueError('Acknowledge that the real DHCP server must exclude this static address')
    if standalone and (review.get('claimReservation') is not True or not record.get('dhcpReservation')):
        raise ValueError('Deliberately confirm the claim of the existing standalone DHCP Reservation')


def persist_pool_claims(connection, account_id, updates, changes):
    from .audit_events import attribute_event, safe_device_differences, safe_inventory_differences, audit_subject
    from datetime import datetime, timezone
    events = []
    for before, device, active in updates:
        connection.execute('UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?',
                           (json.dumps(device,ensure_ascii=False,allow_nan=False),device['id']))
        if active is not None:
            write_advanced_inventory(connection, 'devices', device['id'], active)
        events.append(dict(action='Updated',kind='Device',label=device['name'][:100],
                           fields=['Network Interfaces'] if active is not None else ['dhcpReservation','ipReserved'],
                           **audit_subject('Device',device['id'],device['name']),**safe_device_differences(before,device)))
    for ip, before, allocation in changes:
        connection.execute('INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json',
                           (ip,json.dumps(allocation,ensure_ascii=False,allow_nan=False)))
        events.append(dict(action='Updated',kind='IPAM',label=ip,fields=['status','staticInDhcpPoolConfirmed'],
                           **audit_subject('IPAM',ip,ip),**safe_inventory_differences(before,allocation,'ipAllocations')))
    for start in range(0,len(events),60):
        event=dict(at=datetime.now(timezone.utc).isoformat().replace('+00:00','Z'),reason='Confirmed DHCP pool address review',changes=events[start:start+60],omitted=0)
        connection.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                           (json.dumps(attribute_event(connection,account_id,event),ensure_ascii=False),))
