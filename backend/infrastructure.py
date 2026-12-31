"""Save changes from the equipment editor and return the same links to both ends."""
import copy
import json
import time
from collections import defaultdict
from graphlib import CycleError, TopologicalSorter

from .advanced_inventory_storage import read_advanced_inventory, write_advanced_inventory
from .audit_events import record_actor_event
from .connection_points import (DEPENDENCIES, NVR, POINTS, NETWORK, equipment,
                                check_equipment, identity, ordinary_ports, physical_interfaces, point_details,
                                resolve_point, text, wall_point)
from .device_edit_reservations import (active_device_reservation, require_device_reservation,
                                       require_reservation_access)
from .infrastructure_schema import has_infrastructure
from .permissions import can_access
from .port_inventory import apply_inventory, quantities
from .vlan_membership import assign_membership, prune_points

CATEGORIES = ('', 'Storage', 'Network Infrastructure', 'DNS Service', 'DHCP Service',
              'Authentication', 'Application Service', 'Other')
STALE = 'Connections changed. Reopen the editor and review the saved details.'


def project_connections(connection, sections):
    result = {'links': [], 'dependencies': [], 'sockets': [], 'memberships': [],
              'subnetVlans': {}, 'definitions': []}
    if not has_infrastructure(connection):
        return result
    if sections['IPAM']:
        result['subnetVlans'] = dict(connection.execute('SELECT subnet,vlan FROM subnet_vlans'))
        result['definitions'] = [row[0] for row in connection.execute('SELECT vlan FROM vlan_definitions')]
    if not sections['Devices'] and not sections['Racks']:
        return result
    active = read_advanced_inventory(connection, 'devices') if sections['Devices'] else {}
    if sections['Devices']:
        result['ordinaryPorts'] = {}
        result['portLimits'] = {}
        result['physicalInterfaces'] = {}
        for key, raw in connection.execute('SELECT id,record_json FROM inventory_devices'):
            record, network = json.loads(raw), active.get(key, {})
            limit = ordinary_ports(record, network, recorded_only=True)
            if limit:
                result['portLimits'][key] = limit
            count = limit or ordinary_ports(record, network)
            if count:
                result['ordinaryPorts'][key] = count
            if network.get('networkInterfaces'):
                result['physicalInterfaces'][key] = physical_interfaces(record, network)
    points = {}
    for row in connection.execute(POINTS):
        key, device, accessory, location, kind, slot, label = row
        if (device or location) and not sections['Devices'] or accessory and not sections['Racks']:
            continue
        points[key] = point_details(row, active.get(device, {}))
        if location and label:
            result['sockets'].append(dict(points[key], id=key))
    for key, kind, source, target, poe in connection.execute('SELECT * FROM physical_links'):
        if source in points and target in points:
            origin = points[source]
            if origin['kind'] == 'wallPower' and not origin['label']:
                # Earlier schema 40 drafts could share a blank point. The link is still unique.
                origin = dict(origin, feed=key)
            result['links'].append(dict(id=key, kind=kind, source=origin,
                                        target=points[target], poe=bool(poe)))
    if sections['Devices']:
        result['dependencies'] = [dict(id=key, device=device, provider=provider, category=category, notes=notes)
                                  for key, device, provider, category, notes in
                                  connection.execute('SELECT * FROM equipment_dependencies')]
        if sections['IPAM']:
            tags = defaultdict(list)
            for point, vlan in connection.execute('SELECT point,vlan FROM port_tags ORDER BY vlan'):
                tags[point].append(vlan)
            for point, native, none, empty in connection.execute('SELECT * FROM port_memberships'):
                result['memberships'].append(dict(port=points[point], native=False if none else native,
                                                  tags=[] if empty else tags.get(point)))
    return result


def owner(spec):
    return ('device', spec['device']) if spec.get('device') else ('accessory', spec.get('accessory'))


def check_capacity(connection, point, spec):
    if spec['kind'] == 'powerOutput' and 'number' not in spec:
        return
    capacity = 2 if spec.get('accessory') and spec['kind'] == 'network' else 1
    if connection.execute('SELECT count(*) FROM physical_links WHERE source=? OR target=?',
                          (point, point)).fetchone()[0] >= capacity:
        raise ValueError('Choose an available connector.')


def save_link(connection, change, check_owner):
    source, target = change.get('source'), change.get('target')
    kind, poe = change.get('kind'), change.get('poe', False)
    if not isinstance(source, dict) or not isinstance(target, dict) or type(poe) is not bool:
        raise ValueError(STALE)
    for spec in (source,target):
        if sum(key in spec for key in ('device','location','accessory')) != 1:
            raise ValueError(STALE)
        for key in ('device','accessory','location'):
            if key in spec:
                text(spec[key])
    check_owner(source, target)
    if owner(source) == owner(target):
        raise ValueError('Choose different equipment.')
    if any('socket' in end for end in (source, target)) and (
            kind != 'network' or poe or any(end.get('kind') == 'poeOut' for end in (source, target))
            or set(change) - {'source', 'target', 'poe', 'kind'}):
        raise ValueError('Connect the management socket using an ordinary network cable.')
    if kind == 'network':
        if any(item.get('kind') not in ('network','poeOut','wallNetwork') for item in (source,target)):
            raise ValueError('Choose two network connectors.')
        if poe:
            supplier = source.get('device')
            if not supplier or (source['kind'] != 'poeOut' and equipment(connection, supplier)[0]['type'] not in NETWORK | {NVR}):
                raise ValueError('Select a PoE supply port.')
    elif kind != 'power' or poe or source.get('kind') not in ('wallPower','powerOutput') or target.get('kind') != 'powerInput':
        raise ValueError('Choose an input and a power source.')
    ends = []
    for spec in (source,target):
        point = resolve_point(connection, spec)
        check_capacity(connection, point, spec)
        ends.append(point)
    if connection.execute('SELECT 1 FROM physical_links WHERE source=? AND target=? OR source=? AND target=?',
                          (*ends, *ends[::-1])).fetchone():
        raise ValueError('This connection is already recorded.')
    key = identity()
    connection.execute('INSERT INTO physical_links VALUES(?,?,?,?,?)', (key, kind, *ends, poe))
    return key


def check_power_paths(connection):
    paths = TopologicalSorter()
    for device, accessory, target, rack_target in connection.execute("""
            SELECT a.device,a.accessory,b.device,b.accessory FROM physical_links l
            JOIN connection_points a ON a.id=l.source JOIN connection_points b ON b.id=l.target
            WHERE l.kind='power' OR l.poe"""):
        if device or accessory:
            paths.add((target,rack_target), (device,accessory))
    try:
        paths.prepare()
    except CycleError as error:
        raise ValueError('Choose a source that does not create a circular power feed.') from error


def save_dependency(connection, change, check_owner):
    device, provider = text(change.get('device')), text(change.get('provider'))
    category, notes = change.get('category',''), change.get('notes','')
    check_owner({'device': device}, {'device': provider})
    if device == provider or category not in CATEGORIES or not isinstance(notes, str):
        raise ValueError('Choose a different Device and a valid dependency type.')
    for key in (device,provider):
        record = equipment(connection, key)[0]
        if record['type'] not in DEPENDENCIES:
            raise ValueError('Choose infrastructure equipment.')
        if key == device and record.get('virtualHostId') == provider:
            raise ValueError('The existing VM host already records this relationship.')
    if connection.execute('SELECT 1 FROM equipment_dependencies WHERE device=? AND provider=? AND category=?',
                          (device,provider,category)).fetchone():
        raise ValueError('This dependency is already recorded.')
    key = identity()
    connection.execute('INSERT INTO equipment_dependencies VALUES(?,?,?,?,?)',
                       (key,device,provider,category,notes.strip()))
    return key


def save_connections(connection, account_id, record, edits, *, accessory=False):
    """Apply only explicit edits. Omitted and restricted relationships are untouched."""
    if edits is None:
        return
    if not connection.in_transaction or not isinstance(edits, dict) or set(edits) - {
            'links','remove','memberships','dependencies','revisions'}:
        raise ValueError(STALE)
    current = ('accessory' if accessory else 'device', record['id'])
    peers = set()
    revisions = edits.get('revisions', {})
    if not isinstance(revisions, dict):
        raise ValueError(STALE)
    permissions = {section: can_access(connection, account_id, section, edit=True)
                   for section in ('Devices','Racks')}
    permissions['IPAM'] = can_access(connection, account_id, 'IPAM')

    def check_owner(*ends):
        if current not in [owner(spec) for spec in ends]:
            raise ValueError(STALE)
        for spec in ends:
            if not permissions['Racks' if spec.get('accessory') else 'Devices']:
                raise PermissionError('You do not have permission to change these connections.')
            if spec.get('device') and owner(spec) != current:
                peers.add(text(spec['device']))

    for key in ('links','memberships','dependencies','remove'):
        if not isinstance(edits.get(key, []), list) or any(not isinstance(item, dict) for item in edits.get(key, [])):
            raise ValueError(STALE)
    if edits.get('remove'):
        saved = project_connections(connection, permissions)
        for removal in edits['remove']:
            table = removal.get('table')
            if table not in ('dependencies','links'):
                raise ValueError(STALE)
            found = next((item for item in saved[table] if item['id'] == removal.get('id')), None)
            if not found:
                raise ValueError(STALE)
            if table == 'dependencies':
                check_owner(found, {'device': found['provider']})
                connection.execute('DELETE FROM equipment_dependencies WHERE id=?', (found['id'],))
            else:
                check_owner(found['source'], found['target'])
                connection.execute('DELETE FROM physical_links WHERE id=?', (found['id'],))
    added = [save_link(connection, link, check_owner) for link in edits.get('links', [])]
    added.extend(save_dependency(connection, item, check_owner) for item in edits.get('dependencies', []))
    if edits.get('links'):
        check_power_paths(connection)
    for item in edits.get('memberships', []):
        if not permissions['IPAM'] or accessory or record['type'] not in NETWORK:
            raise PermissionError('Devices Edit and IPAM Read are required for VLAN membership.')
        port = item.get('port')
        if (not isinstance(port, dict) or port.get('kind') != 'network' or 'socket' in port
                or set(item) != {'port','native','tags'}):
            raise ValueError(STALE)
        check_owner(port)
        assign_membership(connection, resolve_point(connection, port), item['native'], item['tags'])
    for key in peers:
        revision = revisions.get(key)
        if type(revision) is not int or active_device_reservation(connection, key, int(time.time())) or not connection.execute(
                'UPDATE inventory_devices SET revision=revision+1 WHERE id=? AND revision=?', (key,revision)).rowcount:
            raise ValueError(STALE)
    prune_points(connection)
    connection.execute("DELETE FROM connection_points WHERE location IS NOT NULL AND label='' AND id NOT IN (SELECT source FROM physical_links)")
    connection.execute('DELETE FROM socket_locations WHERE NOT EXISTS (SELECT 1 FROM connection_points WHERE location=socket_locations.id)')
    if any(edits.get(key) for key in ('remove','links','memberships','dependencies')):
        record_actor_event(connection, account_id, kind='Rack' if accessory else 'Device', action='Updated',
                           label=record.get('name') or 'Equipment', reason='Documented connections updated',
                           fields=['Connections'])
    return added


def save_selected_ports(connection, actor, record, active, selection, edits):
    """Apply only changes on the specified saved ports, using the usual mapping safeguards."""
    if (not isinstance(selection, dict) or set(selection) - {'numbers', 'updates', 'adopt'}
            or record['type'] not in NETWORK or record.get('isVirtual')):
        raise ValueError(STALE)
    numbers, updates = selection.get('numbers'), selection.get('updates')
    count = quantities(record)['network']
    if (not isinstance(numbers, list) or not numbers or len(numbers) > 20000
            or any(type(n) is not int or not 1 <= n <= count for n in numbers)
            or len(set(numbers)) != len(numbers) or not isinstance(updates, dict)
            or set(updates) - {'portType', 'maxSpeed'}):
        raise ValueError(STALE)
    selected = set(numbers)

    def local(point):
        return (isinstance(point, dict) and point.get('device') == record['id'] and point.get('kind') == 'network'
                and set(point) == {'device', 'kind', 'number'} and type(point['number']) is int
                and point['number'] in selected)

    links, memberships = edits.get('links'), edits.get('memberships')
    if (not isinstance(links, list) or len(links) > 1 or not isinstance(memberships, list)
            or any(not isinstance(m, dict) or not local(m.get('port')) for m in memberships)
            or len({m['port']['number'] for m in memberships}) != len(memberships)):
        raise ValueError(STALE)
    if links and (len(numbers) != 1 or not isinstance(links[0], dict) or links[0].get('kind') != 'network'
                  or not any(local(links[0].get(end)) for end in ('source', 'target'))):
        raise ValueError(STALE)
    if not updates:
        if not links and not memberships:
            raise ValueError(STALE)
        return None
    patch = {'version': 1, 'overrides': {'network': {str(n): updates for n in numbers}}}
    settings = {}
    if 'adopt' in selection:
        patch['adopt'] = selection['adopt']
        settings = {key: json.loads(value) for key, value in connection.execute(
            "SELECT key,value_json FROM inventory_settings WHERE key IN ('hardwareCatalogue','hardwareSeedPreferences')")}
    result = copy.deepcopy(active)
    apply_inventory(record, active, {'portInventory': patch}, result, {}, {}, actor, settings, False)
    # Never submit or replace other interface, address or group changes from the Device form.
    write_advanced_inventory(connection, 'devices', record['id'], dict(active, portInventory=result['portInventory']))
    check_equipment(connection, record, record, original=active.get('portInventory'))
    record_actor_event(connection, actor, kind='Device', action='Updated', label=record['name'],
                       reason='Selected ports updated', fields=['Numbered Ports'])
    return result['portInventory']


def save_relationship(connection, actor, payload, session_token):
    """Save one connection, dependency or selected set of ports without submitting the equipment form."""
    edits = payload.get('connections')
    if not isinstance(edits, dict):
        raise ValueError(STALE)
    table = 'links' if 'links' in edits else 'dependencies'
    accessory = 'accessoryId' in payload
    required = {'accessoryId', 'expectedRecord'} if accessory else {'deviceId', 'reservationId', 'revision'}
    if 'ports' in payload:
        if accessory or set(edits) != {'links', 'memberships', 'revisions'}:
            raise ValueError(STALE)
        required.add('ports')
    elif set(edits) != {table, 'revisions'} or not isinstance(edits[table], list) or len(edits[table]) != 1:
        raise ValueError(STALE)
    if set(payload) != required | {'connections'}:
        raise ValueError(STALE)
    inventory = None
    key = text(payload['accessoryId' if accessory else 'deviceId'])
    connection.execute('BEGIN IMMEDIATE')
    try:
        if accessory:
            if not can_access(connection, actor, 'Racks', edit=True):
                raise PermissionError('Racks Edit is required.')
            record = equipment(connection, None, key)[0]
            if record != payload['expectedRecord']:
                raise ValueError(STALE)
        else:
            require_reservation_access(connection, actor, session_token, 'Devices')
            revision = payload['revision']
            if type(revision) is not int or revision < 0:
                raise ValueError(STALE)
            row = connection.execute('SELECT revision FROM inventory_devices WHERE id=?', (key,)).fetchone()
            verifier = require_device_reservation(connection, actor, key, session_token,
                                                  payload['reservationId'], revision, row[0] if row else None)
            record, active = equipment(connection, key)
            if 'ports' in payload:
                inventory = save_selected_ports(connection, actor, record, active, payload['ports'], edits)
        added = save_connections(connection, actor, record, edits, accessory=accessory)
        if not accessory:
            # Keep the same owner, session and expiry. Older requests must still fail.
            connection.execute('UPDATE inventory_devices SET revision=revision+1 WHERE id=?', (key,))
            if connection.execute('''UPDATE device_edit_reservations SET base_revision=base_revision+1
                    WHERE device_id=? AND account_id=? AND reservation_hash=? AND base_revision=?''',
                    (key, actor, verifier, revision)).rowcount != 1:
                raise ValueError(STALE)
        visible = project_connections(connection, {section: can_access(connection, actor, section)
                                                   for section in ('Devices', 'Racks', 'IPAM')})
        item = next((item for item in visible[table] if item['id'] in added), None)
        if added and not item:
            raise ValueError(STALE)
        ends = (item['source'], item['target']) if item and table == 'links' else ()
        sockets = [socket for socket in visible['sockets']
                   if any(dict(end, id=socket['id']) == socket for end in ends)]
        connection.commit()
        return {'item': item, 'sockets': sockets, 'portInventory': inventory}
    except BaseException:
        connection.rollback()
        raise


def change_sockets(connection, actor, payload):
    connection.execute('BEGIN IMMEDIATE')
    try:
        if not can_access(connection, actor, 'Devices', edit=True):
            raise PermissionError('Devices Edit is required.')
        if set(payload) == {'remove'}:
            key = text(payload['remove'])
            if connection.execute('SELECT 1 FROM physical_links WHERE source=? OR target=?', (key,key)).fetchone():
                raise ValueError('Disconnect this socket before removing it.')
            if not connection.execute("DELETE FROM connection_points WHERE id=? AND location IS NOT NULL AND label<>''",
                                      (key,)).rowcount:
                raise ValueError(STALE)
            connection.execute('DELETE FROM socket_locations WHERE NOT EXISTS (SELECT 1 FROM connection_points WHERE location=socket_locations.id)')
        else:
            labels = payload.get('references')
            if not isinstance(labels, list) or not labels:
                raise ValueError('Enter socket references.')
            for reference in labels:
                wall_point(connection, text(payload.get('location')), payload.get('kind'), reference, create=True)
        record_actor_event(connection, actor, kind='Locations', action='Updated',
                           label='Wall Sockets', reason='Socket references updated', fields=['Sockets'])
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
