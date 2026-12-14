"""Document DHCP and DNS servers in the existing subnet transaction."""
from .advanced_inventory_storage import active_records
from .network_interfaces import bounded_rows, canonical_ip, child_id, effective_addresses, fields, text
from .permissions import can_access

SERVICE_FIELDS = ('dhcpServers', 'dnsServers')


def projected_services(record, *, devices_visible):
    if devices_visible:
        return record
    return {key: [({'id': row['id'], 'type': 'device'} if row['type'] == 'device' else row)
                  for row in rows] for key, rows in record.items()}


def _target(state, device, row):
    addresses = effective_addresses(device, state)
    if 'addressId' in row:
        return next((a for a in addresses if a.get('id') == row['addressId']), None)
    return next((a for a in addresses if 'id' not in a and a['address'] == row.get('legacyAddress')), None)


def stage_subnet_services(connection, actor, state, subnet, identity, edit):
    """Compare the permission-filtered review, then resolve links under the writer lock."""
    if subnet is not None and subnet.get('kind', 'network') != 'network':
        raise ValueError('Network services apply to subnets')
    if not isinstance(edit, dict) or set(edit) != {'expected', *SERVICE_FIELDS}:
        raise ValueError('Invalid network service documentation')
    records = active_records(state, 'subnets')
    previous = records.get(identity, {})
    visible = can_access(connection, actor, 'Devices')
    if edit['expected'] != projected_services(previous, devices_visible=visible):
        raise ValueError('Network service documentation changed. Review the subnet again.')
    devices = {d['id']: d for d in state['devices']}
    result = {}
    for key in SERVICE_FIELDS:
        existing = {row['id']: row for row in previous.get(key, [])}
        refs = {}
        rows = []
        seen = set()
        for item in bounded_rows(edit[key], key):
            if 'id' not in item or item.get('type') not in ('device', 'external'):
                raise ValueError('Choose Device or External for each service')
            identifier = child_id(item, existing, refs)
            older = existing.get(identifier, {})
            if item['type'] == 'external':
                row, unique = _external(item, identifier)
            else:
                row, unique = _device_link(connection, state, devices, item, identifier, older, visible)
            if unique in seen:
                raise ValueError('This server is already recorded for the service')
            seen.add(unique)
            rows.append(row)
        if rows:
            result[key] = rows
    if subnet is None and result:
        raise ValueError('Review and remove the service documentation before deleting this subnet')
    if result != previous:
        if result:
            records[identity] = result
        else:
            records.pop(identity, None)
        return result
    return None


def _external(item, identifier):
    fields(item, {'id', 'type'}, {'label', 'address', 'notes'}, 'external server')
    row = {'id': identifier, 'type': 'external'}
    if 'label' in item:
        row['label'] = text(item['label'], 'external service name')
    if 'address' in item:
        address = canonical_ip(item['address'])
        if not address:
            raise ValueError('Enter a valid external service IP address')
        row['address'] = str(address)
    if 'notes' in item:
        row['notes'] = text(item['notes'], 'network service notes', limit=1000)
    if not row.get('label') and not row.get('address'):
        raise ValueError('Enter a name or IP address for the external service')
    return row, ('external', row.get('label', '').casefold(), row.get('address'))


def _device_link(connection, state, devices, item, identifier, older, visible):
    if not visible:
        if item != {'id': identifier, 'type': 'device'} or older.get('type') != 'device':
            raise PermissionError('Devices view permission required to choose a service address')
        row = older
    else:
        fields(item, {'id', 'type', 'deviceId', 'address'}, {'addressId', 'legacyAddress', 'revision'}, 'linked server')
        if ('addressId' in item) == ('legacyAddress' in item):
            raise ValueError('Select an existing Device address')
        item = dict(item)
        expected_revision = item.pop('revision', None)
        row = dict(item, id=identifier)
        device = devices.get(text(row['deviceId'], 'Device identifier'))
        address = _target(state, device, row) if device else None
        if not address or address['address'] != row['address']:
            raise ValueError('Device service address changed. Select it again.')
        if row != older:
            revision = connection.execute('SELECT revision FROM inventory_devices WHERE id=?',
                                          (device['id'],)).fetchone()
            if type(expected_revision) is not int or revision is None or revision[0] != expected_revision:
                raise ValueError('Device service address revision changed. Select it again.')
    return row, ('device', row['deviceId'], row.get('addressId'), row.get('legacyAddress'))


def validate_service_relationships(state):
    records = active_records(state, 'subnets')
    if not records:
        return []
    subnets = {s['id'] for s in state['subnets'] if s.get('kind', 'network') == 'network'}
    devices = {d['id']: d for d in state['devices']}
    for identity, services in records.items():
        if identity not in subnets:
            return ['Review and remove recorded network services before deleting this subnet.']
        for link in (row for rows in services.values() for row in rows if row['type'] == 'device'):
            device = devices.get(link['deviceId'])
            address = _target(state, device, link) if device else None
            if not address or address['address'] != link['address']:
                return ['Review and unlink or replace the DNS or DHCP service reference before changing this Device address.']
    return []
