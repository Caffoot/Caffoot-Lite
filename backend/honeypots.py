"""Explicit honeypot designations, separate from allocation state."""
from .advanced_inventory_storage import active_records
from .network_interfaces import effective_addresses, fields
from .permissions import can_access

ELIGIBLE = ('Assigned', 'Reserved', 'DHCP Reservation')


def require_honeypot_release(state, ip):
    if active_records(state, 'ipAllocations').get(ip, {}).get('honeypot') is True:
        raise ValueError('Review and clear the honeypot designation before releasing ' + ip)


def stage_allocation_designation(state, ip, previous, record, edit):
    """Ensure the reviewed designation stays attached to the same recorded owner."""
    records = active_records(state, 'ipAllocations')
    active = records.get(ip, {})
    before = active.get('honeypot') is True
    if edit is None:
        designated = before
    else:
        if not isinstance(edit, dict):
            raise ValueError('Invalid honeypot designation')
        fields(edit, {'expected', 'enabled'}, set(), 'honeypot designation')
        if type(edit['enabled']) is not bool or type(edit['expected']) is not bool or edit['expected'] != before:
            raise ValueError('Honeypot designation changed. Review this address again.')
        designated = edit['enabled']
    if designated:
        if not record or record.get('status') not in ELIGIBLE:
            raise ValueError('Only a recorded assigned or reserved address can be designated as a honeypot')
        if before and any((previous or {}).get(key) != record.get(key)
                          for key in ('deviceId','reservedForDeviceId')):
            raise ValueError('Review and clear the honeypot designation before transferring this address')
    if before == designated:
        return None
    updated = dict(active)
    if designated:
        updated['honeypot'] = True
    else:
        updated.pop('honeypot', None)
    if updated:
        records[ip] = updated
    else:
        records.pop(ip, None)
    return updated


def stage_device_designations(connection, actor, state, device, edits, section):
    if edits is None:
        return None
    if section != 'Devices' or not can_access(connection, actor, 'Devices', edit=True):
        raise PermissionError('Devices edit permission required for this honeypot designation')
    if not isinstance(edits, list) or len(edits) > 10000:
        raise ValueError('Invalid Device address designations')
    address_map = {row.get('id', row['address']): row for row in effective_addresses(device, state)
                   if row['mode'] != 'managed'}
    devices = active_records(state, 'devices')
    active = devices.get(device['id'], {})
    designations = dict(active.get('honeypots', {}))
    seen = set()
    for edit in edits:
        if not isinstance(edit, dict) or set(edit) != {'identity', 'address', 'expected', 'enabled'}:
            raise ValueError('Invalid Device address designation')
        identity = edit['identity']
        if not isinstance(identity, str) or identity in seen or identity not in address_map:
            raise ValueError('Choose a currently recorded Device address')
        seen.add(identity)
        if type(edit['enabled']) is not bool or type(edit['expected']) is not bool:
            raise ValueError('Honeypot designation must be true or false')
        address = address_map[identity]['address']
        if address != edit['address'] or (identity in designations) != edit['expected']:
            raise ValueError('Device address designation changed. Review it again.')
        if edit['enabled']:
            designations[identity] = address
        else:
            designations.pop(identity, None)
    if designations == active.get('honeypots', {}):
        return None
    result = dict(active)
    if designations:
        result['honeypots'] = designations
    else:
        result.pop('honeypots', None)
    if result:
        devices[device['id']] = result
    else:
        devices.pop(device['id'], None)
    return result


def validate_device_designations(state):
    devices = {d['id']: d for d in state['devices']}
    for identity, active in active_records(state, 'devices').items():
        if not active.get('honeypots'):
            continue
        device = devices.get(identity)
        address_map = {row.get('id', row['address']): row['address']
                       for row in effective_addresses(device, state) if row['mode'] != 'managed'} if device else {}
        if any(address_map.get(key) != ip for key, ip in active['honeypots'].items()):
            return ['Review and clear the honeypot designation before changing this Device address.']
    return []
