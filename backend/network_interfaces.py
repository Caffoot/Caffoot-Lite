"""Validate explicitly recorded interfaces and interpret legacy Device addresses."""
import ipaddress
import re
import uuid

from .advanced_inventory_storage import active_records
from .port_inventory import apply_inventory
from .device_types import PORT_GROUP_TYPES, HARDWARE_POLICY

ROUTING_TYPES = ('Router', 'Firewall', 'Layer 3 Switch')
NETWORK_FIELDS = {'networkInterfaces', 'portGroups', 'wanConnections', 'primaryAddressId', 'portInventory'}
SUMMARY_FIELDS = ('primaryIp', 'primaryIpMode', 'ipReserved', 'dhcpReservation',
                  'dhcpAssigned', 'dhcpSubnetId')
MANAGED_V6 = tuple(map(ipaddress.IPv6Network, ('2000::/3', 'fc00::/7')))


def canonical_ip(value, *, historical=False):
    if not isinstance(value, str) or '%' in value:
        return None
    if historical and re.fullmatch(r'[0-9]{1,3}(?:\.[0-9]{1,3}){3}', value):
        value = '.'.join(str(int(part)) for part in value.split('.'))
    try:
        return ipaddress.ip_address(value)
    except ValueError:
        return None


def managed_v6(address):
    return address.version == 6 and any(address in network for network in MANAGED_V6)


def ipv6_network(value):
    if not isinstance(value, str) or '%' in value or not re.fullmatch(r'[^/]+/[0-9]{1,3}', value):
        return None
    try:
        network = ipaddress.IPv6Network(value, strict=True)
    except ValueError:
        return None
    return network if any(network.subnet_of(block) for block in MANAGED_V6) else None


def effective_addresses(device, state):
    """Read active interfaces or the source-shaped legacy Primary IP."""
    active = active_records(state, 'devices').get(device['id'], {})
    if 'networkInterfaces' in active:
        return [address for interface in active['networkInterfaces'] for address in interface['addresses']]
    value = device.get('primaryIp')
    if not value:
        return []
    return [{
        'address': value, 'family': 4,
        'mode': 'basic' if device.get('primaryIpMode') == 'basic' else 'managed',
        'reservation': ('dhcp' if device.get('dhcpReservation') else
                        'reserved' if device.get('ipReserved') else ''),
    }]


def owning_addresses(device, state):
    return [address for address in effective_addresses(device, state)
            if address['mode'] in ('managed', 'basic')]


def address_summary(address):
    if not address:
        return {}
    record = {'primaryIp': address['address']}
    if address['mode'] == 'basic':
        record['primaryIpMode'] = 'basic'
    if address.get('reservation') == 'dhcp':
        record['dhcpReservation'] = True
    elif address.get('reservation') == 'reserved':
        record['ipReserved'] = True
    return record


def derive_primary(record, active):
    record = dict(record)
    for field in SUMMARY_FIELDS:
        record.pop(field, None)
    interfaces = active.get('networkInterfaces', [])
    primary = next((address for interface in interfaces for address in interface['addresses']
                    if address['id'] == active.get('primaryAddressId')), None)
    record.update(address_summary(primary))
    return record


def bounded_rows(value, label):
    if not isinstance(value, list) or len(value) > 100 or any(not isinstance(row, dict) for row in value):
        raise ValueError(f'{label} must contain up to 100 records')
    return value


def fields(row, required, optional, label):
    if not required <= row.keys() <= required | optional:
        raise ValueError(f'Invalid {label} fields')


def text(value, label, *, limit=100):
    if (not isinstance(value, str) or not value.strip() or value != value.strip()
            or len(value) > limit or any(ord(char) < 32 for char in value)):
        raise ValueError(f'Enter valid {label}')
    return value


def child_id(row, previous, replacements):
    """Keep IDs in their allowed existing records; temporary IDs are request-local."""
    supplied = text(row['id'], 'record identifier', limit=80)
    if supplied in replacements:
        raise ValueError('Duplicate child record identifier')
    if supplied in previous:
        replacements[supplied] = supplied
    elif re.fullmatch(r'new-[a-f0-9-]{16,64}', supplied):
        replacements[supplied] = uuid.uuid4().hex
    else:
        raise ValueError('Unknown child record identifier. Reopen the editor.')
    return replacements[supplied]


def optional_text(result, row, *names):
    for name in names:
        if name in row:
            result[name] = text(row[name], name)


def _port_group(row, old, refs):
    fields(row, {'id'}, {'portType', 'maxSpeed', 'count'}, 'port group')
    group = {'id': child_id(row, old, refs)}
    optional_text(group, row, 'portType', 'maxSpeed')
    if 'count' in row:
        if type(row['count']) is not int or not 1 <= row['count'] <= 9007199254740991:
            raise ValueError('Port group count must be a positive whole number')
        group['count'] = row['count']
    return group


def _address(row, old, refs):
    fields(row, {'id', 'address', 'family', 'mode'}, {'subnetId', 'reservation'}, 'address')
    result = {'id': child_id(row, old, refs)}
    address = canonical_ip(row['address'])
    if not address or type(row['family']) is not int or row['family'] != address.version:
        raise ValueError('Enter a valid address for the selected IP family')
    result.update(address=str(address), family=address.version, mode=row['mode'])
    mode = row['mode']
    if mode not in ('managed', 'basic', 'upstream', 'interface-local'):
        raise ValueError('Choose a supported address mode')
    if address.version == 6 and address.is_link_local and mode != 'interface-local':
        raise ValueError('Record a link-local IPv6 address as interface-local')
    if mode == 'interface-local' and (address.version != 6 or not address.is_link_local):
        raise ValueError('Interface-local addressing requires a link-local IPv6 address')
    if mode == 'managed':
        result['subnetId'] = text(row.get('subnetId'), 'managed subnet identifier')
        if address.version == 6 and not managed_v6(address):
            raise ValueError('Managed IPv6 requires a global or unique-local address')
    elif 'subnetId' in row:
        raise ValueError('Only managed addresses have a managed subnet')
    if 'reservation' in row:
        if mode != 'managed' or address.version != 4 or row['reservation'] not in ('reserved', 'dhcp'):
            raise ValueError('Reservations require a managed IPv4 address')
        result['reservation'] = row['reservation']
    return result


def _interface(row, old, old_addresses, interface_refs, address_refs, group_refs, virtual):
    fields(row, {'id', 'name', 'addresses'},
           {'mac', 'portType', 'maxSpeed', 'portGroupId', 'dhcpAssigned', 'dhcpSubnetId', 'adapterNumber'}, 'interface')
    result = {
        'id': child_id(row, old, interface_refs),
        'name': None if row['name'] is None else text(row['name'], 'interface name'),
        'addresses': [_address(address, old_addresses, address_refs)
                      for address in bounded_rows(row['addresses'], 'Interface addresses')],
    }
    number = row.get('adapterNumber')
    if row['id'] in old and old[row['id']].get('adapterNumber') != number:
        raise ValueError('Existing interfaces cannot be renumbered or inferred from their names')
    if 'adapterNumber' in row:
        if (not virtual or type(number) is not int or number < 1
                or result['name'] != f'Virtual Adapter {number}'):
            raise ValueError('Choose a numbered Virtual Adapter for this Virtual Machine')
        result['adapterNumber'] = number
    # A null name records Device addresses without inventing a network interface.
    if result['name'] is None:
        if row.keys() & {'mac', 'portType', 'maxSpeed', 'portGroupId'}:
            raise ValueError('Record a named interface for interface hardware')
        if any(address['mode'] in ('interface-local', 'upstream') for address in result['addresses']):
            raise ValueError('Record a named interface for interface-local or WAN addresses')
    if 'mac' in row:
        mac = text(row['mac'], 'MAC address')
        if not re.fullmatch(r'(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}', mac) or ':' in mac and '-' in mac:
            raise ValueError('Enter a six-octet MAC address')
        result['mac'] = mac.replace('-', ':').lower()
    if virtual and row.keys() & {'portType', 'maxSpeed', 'portGroupId'}:
        raise ValueError('Physical port specifications require a physical Device')
    optional_text(result, row, 'portType', 'maxSpeed')
    if 'portGroupId' in row:
        group = row['portGroupId']
        if not isinstance(group, str) or group not in group_refs:
            raise ValueError('The interface references an unavailable port group')
        result['portGroupId'] = group_refs[group]
    if 'dhcpAssigned' in row:
        if type(row['dhcpAssigned']) is not bool:
            raise ValueError('DHCP Assigned must be a boolean')
        if row['dhcpAssigned']:
            result['dhcpAssigned'] = True
    if 'dhcpSubnetId' in row:
        if not result.get('dhcpAssigned'):
            raise ValueError('A DHCP subnet requires DHCP Assigned')
        result['dhcpSubnetId'] = text(row['dhcpSubnetId'], 'DHCP subnet identifier')
    local = [a['address'] for a in result['addresses'] if a['mode'] == 'interface-local']
    if len(local) != len(set(local)):
        raise ValueError('A link-local address is already recorded on this interface')
    return result


def _wan(row, old, refs, interfaces):
    fields(row, {'id', 'interfaceId'}, {'provider', 'method', 'role', 'assignment', 'visibility'}, 'WAN connection')
    interface = row['interfaceId']
    if not isinstance(interface, str) or interface not in interfaces:
        raise ValueError('Review WAN connections before removing their interface')
    result = {'id': child_id(row, old, refs), 'interfaceId': interfaces[interface]}
    optional_text(result, row, 'provider', 'method')
    for key, allowed in (('role', ('primary', 'secondary')), ('assignment', ('static', 'dynamic')),
                         ('visibility', ('public', 'private'))):
        if key in row:
            if row[key] not in allowed:
                raise ValueError(f'Choose a valid WAN {key}')
            result[key] = row[key]
    return result


def _virtual_device(record):
    return bool(record.get('isVirtual')) or record.get('type') in ('Virtual Machine', 'Server - Virtual')


def validate_port_groups(record, groups, previous=None, old_groups=None):
    """Allow corrections to saved physical groups and check comparable Ethernet counts."""
    previous = previous or {}
    total = (record.get('typeDetails') or {}).get('portCount')
    same_device = (bool(previous.get('id')) and previous['id'] == record.get('id')
                   and previous.get('type') == record.get('type')
                   and bool(previous.get('isVirtual')) == bool(record.get('isVirtual')))
    if same_device and groups == old_groups and total == (previous.get('typeDetails') or {}).get('portCount'):
        return
    if groups and _virtual_device(record):
        raise ValueError('Port Groups require supported physical network equipment.')
    if groups and record.get('type') not in PORT_GROUP_TYPES:
        # A replacement is a new group even if the number of rows stays the same.
        saved_ids = {row['id'] for row in old_groups or ()} if same_device else set()
        if any(row['id'] not in saved_ids for row in groups):
            raise ValueError('Port Groups require supported physical network equipment.')
    if isinstance(total, str) and total.isascii() and total.isdigit():
        total = int(total)
    for row in groups:
        label = row.get('portType', '').strip().lower()
        if type(total) is int and total > 0 and label in HARDWARE_POLICY['ethernetLabels'] and row.get('count', 0) > total:
            raise ValueError('An Ethernet Port Count cannot exceed Number Of Ports.')


def validate_interface_input(record, previous, submitted, previous_device=None, *, actor=None, state=None):
    """Return validated canonical active networking details for a Device save."""
    if not isinstance(submitted, dict) or not submitted.keys() <= NETWORK_FIELDS:
        raise ValueError('Invalid Network Interfaces input')
    virtual = _virtual_device(record)
    port_refs, interface_refs, address_refs, wan_refs = {}, {}, {}, {}
    old_groups = {row['id']: row for row in previous.get('portGroups', [])}
    groups = [_port_group(row, old_groups, port_refs)
              for row in bounded_rows(submitted.get('portGroups', []), 'Port groups')]
    validate_port_groups(record, groups, previous_device, previous.get('portGroups', []))
    old_interfaces = {row['id']: row for row in previous.get('networkInterfaces', [])}
    # An address can move between this Device's interfaces without changing identity.
    old_addresses = {address['id']: address for interface in old_interfaces.values()
                     for address in interface['addresses']}
    interfaces = [_interface(row, old_interfaces, old_addresses, interface_refs, address_refs, port_refs, virtual)
                  for row in bounded_rows(submitted.get('networkInterfaces', []), 'Network interfaces')]
    names = [row['name'].casefold() if row['name'] is not None else None
             for row in interfaces if 'adapterNumber' not in row]
    if len(set(names)) != len(names):
        raise ValueError('Interface names must be unique within this Device')
    numbers = [row['adapterNumber'] for row in interfaces if 'adapterNumber' in row]
    if len(set(numbers)) != len(numbers):
        raise ValueError('Choose each Virtual Adapter number only once')
    specifications = record.get('typeDetails')
    raw_count = str(specifications.get('vmNicCount', '')).strip() if isinstance(specifications, dict) else ''
    digits = raw_count.lstrip('0')
    count = int(digits) if re.fullmatch(r'[0-9]{1,16}', digits) else 0
    if numbers and max(numbers) > count:
        raise ValueError('Virtual Network Adapters cannot be fewer than the highest assigned Virtual Adapter number')
    current_ids = {row['id'] for row in interfaces}
    for old_interface in old_interfaces.values():
        if 'adapterNumber' in old_interface and old_interface['id'] not in current_ids:
            if (old_interface.get('dhcpAssigned') or
                    any(address['id'] not in address_refs for address in old_interface['addresses'])):
                raise ValueError('Reassign existing network settings before removing the Virtual Adapter')

    primary = submitted.get('primaryAddressId')
    if address_refs and (not isinstance(primary, str) or primary not in address_refs):
        raise ValueError('Choose one Primary IP from the recorded interface addresses')
    if not address_refs and 'primaryAddressId' in submitted:
        raise ValueError('A Primary IP requires a recorded address')
    old_wans = {row['id']: row for row in previous.get('wanConnections', [])}
    named_ids = {interface['id'] for interface in interfaces if interface['name'] is not None}
    named_refs = {key: value for key, value in interface_refs.items() if value in named_ids}
    wans = [_wan(row, old_wans, wan_refs, named_refs)
            for row in bounded_rows(submitted.get('wanConnections', []), 'WAN connections')]
    if wans and record.get('type') not in ('Router', 'Firewall'):
        raise ValueError('WAN connections apply to a Router or Firewall')
    if sum(row.get('role') == 'primary' for row in wans) > 1:
        raise ValueError('Record only one primary WAN connection')
    result = {}
    if 'networkInterfaces' in submitted or wans:
        result['networkInterfaces'] = interfaces
    if address_refs:
        result['primaryAddressId'] = address_refs[primary]
    if groups:
        result['portGroups'] = groups
    if wans:
        result['wanConnections'] = wans
    apply_inventory(record, previous, submitted, result, port_refs, interface_refs,
                    actor, state or {}, not previous_device)
    return result
