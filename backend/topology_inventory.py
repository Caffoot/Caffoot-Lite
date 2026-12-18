"""Read only the authorised saved data needed by the Topology views."""
import json

from .advanced_inventory_storage import read_advanced_inventory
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
        fields = ('id', 'name', 'location', 'primaryIp') + (('rackId',) if sections['Racks'] else ())
        inventory['devices'] = _records(connection, 'inventory_devices', fields)
        inventory['addresses'] = _addresses(connection, inventory['devices'], inventory.get('subnets', []), graph['endpoints'])
    if sections['Racks']:
        inventory['racks'] = _records(connection, 'inventory_racks', ('id', 'name', 'location'))
        inventory['accessories'] = _records(connection, 'inventory_rack_accessories', ('id', 'name', 'rackId'))
    graph['poePaths'] = [list(item) for item in network_poe_paths(connection, account_id)]
    referenced_locations = {row.get('sourceLocationId') for row in graph['powerConnections']}
    referenced_locations.update(row['locationId'] for row in graph['sockets'])
    graph['locations'] = [row for row in graph['locations'] if row['id'] and row['id'] in referenced_locations]
    graph.pop('socketBatchLimit', None)
    return {'sections': sections, 'inventory': inventory, 'graph': graph}
