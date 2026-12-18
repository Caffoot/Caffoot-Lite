"""Project the documented relationships for an authorised between-Rack Device move."""
import hashlib
import json

from .network_connectivity import network_connectivity, network_poe_paths
from .permissions import can_access
from .power_connections import read_power_connections


def _label(value):
    return value if isinstance(value, str) and value.strip() else None


def _record(connection, table, identity):
    if not identity:
        return None
    row = connection.execute(f'SELECT record_json FROM {table} WHERE id=?', (identity,)).fetchone()
    return json.loads(row[0]) if row else None


def _rack(connection, identity):
    record = _record(connection, 'inventory_racks', identity)
    if record:
        return {'id': identity, 'name': _label(record.get('name'))}
    return None


def _port(endpoint):
    number = endpoint.get('number') if endpoint['kind'] == 'group' else endpoint.get('position')
    if endpoint.get('interface'):
        return endpoint['interface']
    if number is not None:
        prefix = {'injector-in': 'Data In', 'injector-out': 'PoE Out'}.get(endpoint['kind'], 'Port')
        return f'{prefix} {number}'
    return endpoint.get('reference')


def _equipment(connection, *, device=None, accessory=None):
    if accessory:
        record = _record(connection, 'inventory_rack_accessories', accessory)
    else:
        record = _record(connection, 'inventory_devices', device)
    if not record:
        return {}
    rack = _rack(connection, record.get('rackId'))
    return {'equipment': _label(record.get('name')), 'rack': rack and rack['name']}


def _network_rows(connection, device_id, graph, endpoints):
    rows = []
    for cable in graph['cables']:
        a, b = (endpoints[cable[key]] for key in ('endpointA', 'endpointB'))
        local, remote = (a, b) if a.get('deviceId') == device_id else (b, a)
        if local.get('deviceId') != device_id:
            continue
        destination = _equipment(connection, device=remote.get('deviceId'), accessory=remote.get('accessoryId'))
        rows.append({
            'localPort': _port(local),
            'remoteEquipment': destination.get('equipment') or _label(remote.get('equipment')),
            'remoteRack': destination.get('rack'),
            'remoteLocation': _label(remote.get('location')),
            'remotePort': _port(remote),
        })
    return rows


def _power_rows(connection, account_id, device_id, endpoints):
    rows = []
    for feed in read_power_connections(connection, account_id):
        receiving = feed['inputDeviceId'] == device_id
        if receiving:
            source = _equipment(connection, device=feed['sourceDeviceId'], accessory=feed['sourceAccessoryId'])
            socket = connection.execute(
                '''SELECT w.reference,l.name
                   FROM connected_locations l LEFT JOIN connected_wall_sockets w
                     ON w.id=? AND w.location_id=l.id WHERE l.id=?''',
                (feed['sourceSocketId'], feed['sourceLocationId']),
            ).fetchone() if feed['sourceLocationId'] else None
            rows.append({
                'kind': 'Feed', 'localInput': feed['inputNumber'], 'localOutlet': None,
                'remoteEquipment': source.get('equipment'), 'remoteRack': source.get('rack'),
                'remoteLocation': socket[1] if socket else None, 'remoteSocket': socket[0] if socket else None,
                'remoteInput': None, 'remoteOutlet': feed['outletNumber'], 'localPort': None, 'remotePort': None,
            })
        elif feed['sourceDeviceId'] == device_id:
            consumer = _equipment(connection, device=feed['inputDeviceId'], accessory=feed['inputAccessoryId'])
            rows.append({
                'kind': 'Supply', 'localInput': None, 'localOutlet': feed['outletNumber'],
                'remoteEquipment': consumer.get('equipment'), 'remoteRack': consumer.get('rack'),
                'remoteLocation': None, 'remoteSocket': None,
                'remoteInput': feed['inputNumber'], 'remoteOutlet': None, 'localPort': None, 'remotePort': None,
            })
    for source, target, source_end, target_end in network_poe_paths(connection, account_id):
        if device_id not in (source, target):
            continue
        equipment = _equipment(connection, device=source if target == device_id else target)
        rows.append({
            'kind': 'PoE Feed' if target == device_id else 'PoE Supply', 'localInput': None, 'localOutlet': None,
            'remoteEquipment': equipment.get('equipment'), 'remoteRack': equipment.get('rack'),
            'remoteLocation': None, 'remoteSocket': None, 'remoteInput': None, 'remoteOutlet': None,
            'localPort': _port(endpoints[target_end if target == device_id else source_end]),
            'remotePort': _port(endpoints[source_end if target == device_id else target_end]),
        })
    return rows


def project_rack_connection_review(connection, account_id, device_id, destination_rack_id):
    """Return no review for no visible links; this function makes no changes.

    Existing placement validation and save/reservation remain authoritative.
    Call against the durable, current placement before changing the Device.
    """
    if connection.in_transaction:
        return _review(connection, account_id, device_id, destination_rack_id)
    connection.execute('BEGIN')
    try:
        return _review(connection, account_id, device_id, destination_rack_id)
    finally:
        connection.rollback()


def _review(connection, account_id, device_id, destination_rack_id):
    if not can_access(connection, account_id, 'Racks', edit=True):
        raise PermissionError('Racks edit permission is required to review moves')
    if not isinstance(device_id, str) or not device_id or not isinstance(destination_rack_id, str) or not destination_rack_id:
        raise ValueError('Choose a saved Device and destination rack')
    if not can_access(connection, account_id, 'Devices'):
        return None
    device = _record(connection, 'inventory_devices', device_id)
    destination = _rack(connection, destination_rack_id)
    if not device or not destination:
        raise ValueError('The Device or destination rack is no longer available')
    # Hidden relationships do not change the outcome or response shape.
    current_rack_id = device.get('rackId')
    if not current_rack_id or current_rack_id == destination_rack_id:
        return None
    current = _rack(connection, current_rack_id)
    if not current:
        return None
    graph = network_connectivity(connection, account_id)
    endpoints = {row['id']: row for row in graph['endpoints']}
    network = _network_rows(connection, device_id, graph, endpoints)
    power = _power_rows(connection, account_id, device_id, endpoints)
    if not network and not power:
        return None
    return {
        'device': {'id': device_id, 'name': _label(device.get('name'))},
        'currentRack': current, 'destinationRack': destination,
        'networkConnections': network, 'powerConnections': power,
    }



class StaleRackConnectionReview(ValueError):
    """A displayed between-Rack review no longer matches the saved connections."""


def rack_connection_review(connection, account_id, device_id, destination_rack_id):
    """Return the authorised review and a comparison token, without reserving a move."""
    review = project_rack_connection_review(connection, account_id, device_id, destination_rack_id)
    if not review:
        return {"review": None, "revision": None}
    data = json.dumps(review, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return {"review": review, "revision": hashlib.sha256(data.encode("utf-8")).hexdigest()}


def require_rack_connection_review(connection, account_id, previous, proposed, expected):
    """Recheck confirmation while the existing reserved Device writer owns its lock."""
    current, destination = previous.get("rackId"), proposed.get("rackId")
    if current and destination and current != destination:
        actual = rack_connection_review(connection, account_id, previous["id"], destination)["revision"]
        if actual == expected:
            return
    elif expected is None:
        return
    raise StaleRackConnectionReview("Documented connections have changed. Review the move again.")
