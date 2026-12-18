"""Read only the authorised saved data needed by the Topology views."""
import json

from .advanced_inventory_storage import read_advanced_inventory
from .connected_device_types import IP_CAMERA, POE_INJECTOR
from .connected_infrastructure import read_connected_inventory
from .network_connectivity import network_poe_paths
from .network_interfaces import canonical_ip
from .permissions import can_access
from .subnet_vlan_associations import read_subnet_vlan_associations


def _records(connection, table, fields):
    return [
        {key: row[key] for key in fields if key in row}
        for raw, in connection.execute(f'SELECT record_json FROM {table} ORDER BY ordinal')
        if isinstance(row := json.loads(raw), dict)
    ]


# Match the shared Device form's network method profiles, excluding the Router's WAN field.
WIRELESS_METHOD_TYPES = frozenset((
    'desktop', 'laptop', 'tablet', 'server', 'server - physical', 'server - virtual',
    'physical server', 'virtual server', 'nas', 'switch', 'layer 3 switch', 'firewall',
    'print server', 'print servers', 'printer', 'scanner', 'tape drive', 'wireless lan controller',
    '__caffoot_builtin_ip_phone__', '__caffoot_builtin_print_server__', '__caffoot_builtin_tape_drive__',
))


def _graphic_count(value):
    if isinstance(value, str) and len(value) <= 16 and value.isascii() and value.isdecimal():
        value = int(value)
    return value if type(value) is int and 0 < value <= 9007199254740991 else None


def _graphic_projection(row, details, *, accessory=False):
    # Only the applicable Device or accessory fields may select an approved design.
    graphic = {}
    device_type = row.pop('type', None)
    kind = device_type.strip().lower() if isinstance(device_type, str) else ''
    mounting = row.pop('mountType', None)
    orientation = row.pop('pduMountingOrientation', None)
    for key, value in (('type', device_type), ('mountType', mounting)):
        if isinstance(value, str) and 0 < len(value) <= 100:
            graphic[key] = value
    if kind == 'pdu' and orientation in ('Horizontal', 'Vertical (0U)'):
        graphic['pduMountingOrientation'] = orientation
    if row.pop('isVirtual', None) is True:
        graphic['isVirtual'] = True
    variant = {IP_CAMERA:'cameraType', 'printer':'printerType', 'scanner':'scannerType'}.get(kind)
    value = details.get(variant) if variant else None
    if isinstance(value, str) and 0 < len(value) <= 100:
        graphic[variant] = value
    count_field = ({
        'switch':'portCount', 'layer 3 switch':'portCount', 'router':'portCount', 'firewall':'portCount',
        'ups':'powerOutlets', 'pdu':'pduOutletCount', POE_INJECTOR:'poeChannelCount',
    } if not accessory else {
        'patch':'portCount', 'pdu_vertical':'pduOutletCount', 'pdu_horizontal':'pduOutletCount',
    }).get(kind)
    for key in ('portCount', 'powerOutlets', 'pduOutletCount', 'poeChannelCount'):
        value = row.pop(key, None) if accessory else details.get(key)
        if key == count_field and (count := _graphic_count(value)) is not None:
            graphic[key] = count
    height = _graphic_count(row.pop('rackUHeight', None))
    if height is not None:
        graphic['rackUHeight'] = height
    if graphic:
        row['graphic'] = graphic
    return row


def _device_projection(row):
    detail = row.pop('typeDetails', None)
    detail = detail if isinstance(detail, dict) else {}
    device_type = row.get('type', '')
    if (isinstance(device_type, str) and device_type.strip().lower() in WIRELESS_METHOD_TYPES
            and detail.get('networkConnection') == 'Wi-Fi'):
        row['wireless'] = True
    return _graphic_projection(row, detail)


def _addresses(connection, devices, subnets, endpoints):
    active = read_advanced_inventory(connection, 'devices')
    by_interface = {(row['deviceId'], row['interfaceId']): row['id'] for row in endpoints
                    if row.get('deviceId') and row.get('interfaceId')}
    subnet_ids = {row['id'] for row in subnets if row.get('kind') != 'container'}
    rows = []
    for device in devices:
        identity = device['id']
        saved = active.get(identity, {})
        if 'networkInterfaces' not in saved:
            value = device.pop('primaryIp', None)
            if canonical_ip(value, historical=True) is not None:
                rows.append({'deviceId': identity, 'address': value})
            continue
        device.pop('primaryIp', None)
        for interface in saved['networkInterfaces']:
            endpoint = by_interface.get((identity, interface['id']))
            for address in interface['addresses']:
                value = address.get('address')
                if canonical_ip(value, historical=True) is None:
                    continue
                result = {'deviceId': identity, 'address': value}
                if endpoint:
                    result['endpointId'] = endpoint
                if address.get('mode') == 'managed' and address.get('subnetId') in subnet_ids:
                    result['subnetId'] = address['subnetId']
                rows.append(result)
    return rows


def read_topology_inventory(connection, account_id):
    """Build the diagram and list source in one authenticated read transaction."""
    graph = read_connected_inventory(connection, account_id, '/api/inventory/connected-infrastructure')
    sections = {key: can_access(connection, account_id, key) for key in ('Devices', 'IPAM', 'Racks')}
    inventory = {}
    if sections['IPAM']:
        inventory['subnets'] = _records(connection, 'inventory_subnets', ('id', 'name', 'kind', 'cidr', 'parentId'))
        inventory['vlans'] = _records(connection, 'inventory_vlans', ('id', 'name', 'vlanId', 'parentId'))
        inventory['subnetVlanAssociations'] = read_subnet_vlan_associations(connection)
    if sections['Devices']:
        fields = ('id', 'name', 'location', 'primaryIp', 'type', 'typeDetails', 'mountType', 'isVirtual',
                  'pduMountingOrientation') + (('rackId', 'rackUHeight') if sections['Racks'] else ())
        inventory['devices'] = [_device_projection(row) for row in _records(connection, 'inventory_devices', fields)]
        inventory['addresses'] = _addresses(connection, inventory['devices'], inventory.get('subnets', []), graph['endpoints'])
    if sections['Racks']:
        inventory['racks'] = _records(connection, 'inventory_racks', ('id', 'name', 'location'))
        fields = ('id', 'name', 'rackId', 'type', 'portCount', 'pduOutletCount')
        inventory['accessories'] = [_graphic_projection(row, {}, accessory=True)
                                    for row in _records(connection, 'inventory_rack_accessories', fields)]
    graph['poePaths'] = [list(item) for item in network_poe_paths(connection, account_id)]
    referenced_locations = {row.get('sourceLocationId') for row in graph['powerConnections']}
    referenced_locations.update(row['locationId'] for row in graph['sockets'])
    graph['locations'] = [row for row in graph['locations'] if row['id'] and row['id'] in referenced_locations]
    graph.pop('socketBatchLimit', None)
    return {'sections': sections, 'inventory': inventory, 'graph': graph}
