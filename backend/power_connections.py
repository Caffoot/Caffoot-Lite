"""Persist explicitly documented conventional power relationships."""

import json
import sqlite3

from .connected_device_types import IP_CAMERA, NETWORK_VIDEO_RECORDER, POE_INJECTOR
from .permissions import can_access

EQUIPMENT_TYPES = frozenset((
    'Server - Physical', 'NAS', 'Switch', 'Layer 3 Switch', 'Router',
    'Firewall', 'Access Point', 'Wireless LAN Controller', 'UPS', 'PDU',
    POE_INJECTOR, IP_CAMERA, NETWORK_VIDEO_RECORDER,
))
RACK_PDU_TYPES = frozenset(('pdu_horizontal', 'pdu_vertical'))
POWER_TABLES = ('connected_power_feeds',)
MAX_ENDPOINT_NUMBER = 9007199254740991

POWER_FIELDS = (
    'id', 'inputDeviceId', 'inputAccessoryId', 'inputNumber', 'sourceDeviceId',
    'sourceAccessoryId', 'sourceLocationId', 'sourceSocketId', 'outletNumber',
)


def create_power_connection_storage(connection):
    """Create an empty additive store inside the schema migration transaction."""
    connection.execute("""
        CREATE TABLE connected_power_feeds (
            id TEXT PRIMARY KEY NOT NULL,
            input_device_id TEXT REFERENCES inventory_devices(id) ON DELETE RESTRICT,
            input_accessory_id TEXT REFERENCES inventory_rack_accessories(id) ON DELETE RESTRICT,
            input_number INTEGER CHECK(input_number BETWEEN 1 AND 9007199254740991),
            source_device_id TEXT REFERENCES inventory_devices(id) ON DELETE RESTRICT,
            source_accessory_id TEXT REFERENCES inventory_rack_accessories(id) ON DELETE RESTRICT,
            source_location_id TEXT REFERENCES connected_locations(id) ON DELETE RESTRICT,
            source_socket_id TEXT REFERENCES connected_wall_sockets(id) ON DELETE RESTRICT,
            outlet_number INTEGER CHECK(outlet_number BETWEEN 1 AND 9007199254740991),
            CHECK((input_device_id IS NOT NULL) + (input_accessory_id IS NOT NULL) = 1),
            CHECK((source_device_id IS NOT NULL) + (source_accessory_id IS NOT NULL)
                + (source_location_id IS NOT NULL) = 1),
            CHECK(source_socket_id IS NULL OR source_location_id IS NOT NULL),
            CHECK(outlet_number IS NULL OR source_location_id IS NULL),
            UNIQUE(input_device_id, input_number),
            UNIQUE(input_accessory_id, input_number),
            UNIQUE(source_device_id, outlet_number),
            UNIQUE(source_accessory_id, outlet_number),
            UNIQUE(source_socket_id)
        )
    """)
    # Null means one explicitly documented equipment-level input, not an inferred PSU number.
    connection.execute("""
        CREATE UNIQUE INDEX connected_power_unnumbered_device
        ON connected_power_feeds(input_device_id)
        WHERE input_device_id IS NOT NULL AND input_number IS NULL
    """)
    connection.execute("""
        CREATE UNIQUE INDEX connected_power_unnumbered_accessory
        ON connected_power_feeds(input_accessory_id)
        WHERE input_accessory_id IS NOT NULL AND input_number IS NULL
    """)
    connection.execute("""
        CREATE INDEX connected_power_location
        ON connected_power_feeds(source_location_id)
    """)


def _rows(connection, *, identity=None, equipment_id=None, accessory=False):
    query = """
        SELECT id, input_device_id, input_accessory_id, input_number,
               source_device_id, source_accessory_id, source_location_id,
               source_socket_id, outlet_number
        FROM connected_power_feeds
    """
    parameters = ()
    if identity is not None:
        query += ' WHERE id=?'
        parameters = (identity,)
    elif equipment_id is not None:
        owner = 'accessory_id' if accessory else 'device_id'
        query += f' WHERE source_{owner}=? OR input_{owner}=?'
        parameters = (equipment_id, equipment_id)
    return [dict(zip(POWER_FIELDS, row))
            for row in connection.execute(query + ' ORDER BY id', parameters)]


def _sections(record):
    sections = set()
    if record['inputDeviceId'] or record['sourceDeviceId'] or record['sourceSocketId']:
        sections.add('Devices')
    if record['inputAccessoryId'] or record['sourceAccessoryId']:
        sections.add('Racks')
    return sections


def read_power_connections(connection, account_id):
    """Read only relationships whose participants are all visible."""
    readable = {name for name in ('Devices', 'Racks') if can_access(connection, account_id, name)}
    return [row for row in _rows(connection) if _sections(row) <= readable]


def _require_edit(connection, account_id, record):
    if any(not can_access(connection, account_id, name, edit=True) for name in _sections(record)):
        raise PermissionError('Power connection requires edit permission for all affected records')


def _positive_number(value):
    return type(value) is int and 1 <= value <= MAX_ENDPOINT_NUMBER


def _outlet_count(record, accessory=False):
    details = record.get('typeDetails')
    if accessory:
        count = record.get('pduOutletCount')
    elif isinstance(details, dict):
        field = 'powerOutlets' if record.get('type') == 'UPS' else 'pduOutletCount'
        count = details.get(field)
    else:
        return None
    if isinstance(count, str) and count.isascii() and count.isdecimal() and len(count) <= 16:
        return int(count)
    return count


def number_of_power_inputs(record):
    """Return only a valid explicitly recorded Hardware count."""
    details = record.get('typeDetails')
    value = details.get('powerInputCount') if isinstance(details, dict) else None
    if isinstance(value, str) and value.isascii() and value.isdecimal() and len(value) <= 16:
        value = int(value)
    return value if _positive_number(value) else None


def _record(value):
    if not isinstance(value, dict) or set(value) != set(POWER_FIELDS):
        raise ValueError('Invalid power connection')
    for name in ('id', 'inputDeviceId', 'inputAccessoryId', 'sourceDeviceId',
                 'sourceAccessoryId', 'sourceLocationId', 'sourceSocketId'):
        item = value[name]
        if item is None and name != 'id':
            continue
        if (not isinstance(item, str) or not item.strip() or len(item) > 200
                or any(ord(character) < 32 or ord(character) == 127 for character in item)):
            raise ValueError('Invalid power record reference')
    if sum(value[name] is not None for name in ('inputDeviceId', 'inputAccessoryId')) != 1:
        raise ValueError('Select one power input')
    if sum(value[name] is not None for name in
           ('sourceDeviceId', 'sourceAccessoryId', 'sourceLocationId')) != 1:
        raise ValueError('Select one power source')
    if value['inputNumber'] is not None and not _positive_number(value['inputNumber']):
        raise ValueError('Select a documented power input number')
    if value['outletNumber'] is not None and not _positive_number(value['outletNumber']):
        raise ValueError('Select a documented power outlet number')
    if value['sourceLocationId'] is not None:
        if value['outletNumber'] is not None:
            raise ValueError('Select a socket reference rather than an equipment outlet')
    elif value['sourceSocketId'] is not None:
        raise ValueError('A socket must belong to the selected wall location')
    return dict(value)


def _equipment(connection, device_id, accessory_id, *, source):
    if device_id:
        row = connection.execute('SELECT record_json FROM inventory_devices WHERE id=?',
                                 (device_id,)).fetchone()
        record = json.loads(row[0]) if row else {}
        allowed = {'UPS', 'PDU'} if source else EQUIPMENT_TYPES
        if record.get('type') not in allowed or record.get('isVirtual'):
            raise ValueError('Select eligible physical power equipment')
        return _outlet_count(record) if source else number_of_power_inputs(record)
    row = connection.execute(
        'SELECT record_json FROM inventory_rack_accessories WHERE id=?', (accessory_id,)).fetchone()
    record = json.loads(row[0]) if row else {}
    if record.get('type') not in RACK_PDU_TYPES:
        raise ValueError('Select a rack power distribution unit')
    return _outlet_count(record, accessory=True) if source else None


def _validate_references(connection, record, *, allow_legacy_numbered=False):
    input_count = _equipment(connection, record['inputDeviceId'], record['inputAccessoryId'], source=False)
    number = record['inputNumber']
    if number is not None and (input_count is None and not allow_legacy_numbered or
                               input_count is not None and number > input_count):
        raise ValueError('Select a power input within the documented Hardware count')
    location = record['sourceLocationId']
    if location is None:
        count = _equipment(connection, record['sourceDeviceId'], record['sourceAccessoryId'], source=True)
        outlet = record['outletNumber']
        if outlet is not None and (not _positive_number(count) or outlet > count):
            raise ValueError('Select an outlet in the documented outlet count, or leave it unrecorded')
        return
    if not connection.execute('SELECT 1 FROM connected_locations WHERE id=?', (location,)).fetchone():
        raise ValueError('Select an existing wall socket location')
    socket = record['sourceSocketId']
    if socket and not connection.execute(
            "SELECT 1 FROM connected_wall_sockets WHERE id=? AND location_id=? AND kind='power'",
            (socket, location)).fetchone():
        raise ValueError('Select a power socket at the selected location')


def _equipment_key(device_id, accessory_id):
    if device_id:
        return ('device', device_id)
    if accessory_id:
        return ('accessory', accessory_id)
    return None


def validate_power_cycles(connection, documented_poe_edges=()):
    """Reject cycles in conventional feeds plus the explicitly documented PoE graph."""
    adjacency = {}
    indegree = {}
    edges = []
    for row in _rows(connection):
        source = _equipment_key(row['sourceDeviceId'], row['sourceAccessoryId'])
        target = _equipment_key(row['inputDeviceId'], row['inputAccessoryId'])
        if source is not None:
            edges.append((source, target))
    edges.extend((('device', source), ('device', target))
                 for source, target in documented_poe_edges)
    for source, target in edges:
        adjacency.setdefault(source, []).append(target)
        indegree.setdefault(source, 0)
        indegree[target] = indegree.get(target, 0) + 1
    ready = [node for node, count in indegree.items() if not count]
    visited = 0
    while ready:
        current = ready.pop()
        visited += 1
        for target in adjacency.get(current, ()):
            indegree[target] -= 1
            if indegree[target] == 0:
                ready.append(target)
    if visited != len(indegree):
        raise ValueError('A power source cannot power itself or form a circular power path')


def validate_power_connection_storage(connection, documented_poe_edges=()):
    """Validate restored power feeds, including JSON-derived equipment and socket scope."""
    for stored in _rows(connection):
        _validate_references(connection, _record(stored), allow_legacy_numbered=True)
    validate_power_cycles(connection, documented_poe_edges)


def _current(connection, account_id, identity, expected):
    if not isinstance(identity, str) or not identity:
        raise ValueError('Invalid power record reference')
    row = next(iter(_rows(connection, identity=identity)), None)
    if row is not None:
        _require_edit(connection, account_id, row)
    if row != expected:
        raise ValueError('The power connection changed. Reopen the form and review it again')
    return row


def save_power_connection(connection, account_id, record, *, expected=None,
                          source_location=None, documented_poe_edges=None, audit=None):
    """Save one input feed atomically, using the existing section permissions."""
    if source_location is not None:
        if (not isinstance(source_location, str) or not source_location.strip()
                or not isinstance(record, dict) or record.get('sourceLocationId') is not None):
            raise ValueError('Select an existing wall socket location')
        # Check record shape and edit permission before materialising the Location ID.
        record = _record(record | {'sourceLocationId': 'unresolved'})
    else:
        record = _record(record)
    connection.execute('BEGIN IMMEDIATE')
    try:
        _require_edit(connection, account_id, record)
        prior = _current(connection, account_id, record['id'], expected)
        if prior and any(prior[name] != record[name] for name in
                         ('inputDeviceId', 'inputAccessoryId', 'inputNumber')):
            raise ValueError('The selected power input cannot be changed in this form')
        if source_location is not None:
            from .network_connectivity import connectivity_location_id
            record['sourceLocationId'] = connectivity_location_id(connection, source_location)
        _validate_references(connection, record, allow_legacy_numbered=prior is not None)
        try:
            connection.execute("""
                INSERT INTO connected_power_feeds VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    source_device_id=excluded.source_device_id,
                    source_accessory_id=excluded.source_accessory_id,
                    source_location_id=excluded.source_location_id,
                    source_socket_id=excluded.source_socket_id,
                    outlet_number=excluded.outlet_number
            """, tuple(record[name] for name in POWER_FIELDS))
        except sqlite3.IntegrityError as error:
            raise ValueError('The selected power input or source outlet is already in use') from error
        if documented_poe_edges is None:
            from .network_connectivity import network_poe_edges
            documented_poe_edges = network_poe_edges(connection)
        validate_power_cycles(connection, documented_poe_edges)
        if audit is not None and prior != record:
            audit(connection, account_id, prior, record)
        connection.commit()
        return record
    except BaseException:
        connection.rollback()
        raise


def delete_power_connection(connection, account_id, identity, *, expected, audit=None):
    """Disconnect the recorded feed without modifying any equipment or sockets."""
    connection.execute('BEGIN IMMEDIATE')
    try:
        record = _current(connection, account_id, identity, expected)
        if record is None:
            raise ValueError('The power connection is no longer recorded')
        connection.execute('DELETE FROM connected_power_feeds WHERE id=?', (identity,))
        if audit is not None:
            audit(connection, account_id, record, None)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def protect_power_equipment_change(connection, previous, proposed, *, accessory=False):
    """Protect occupied feeds before deleting, converting or reducing equipment."""
    if not previous:
        return
    source = 'sourceAccessoryId' if accessory else 'sourceDeviceId'
    consumer = 'inputAccessoryId' if accessory else 'inputDeviceId'
    rows = _rows(connection, equipment_id=previous['id'], accessory=accessory)
    outgoing = [row for row in rows if row[source] == previous['id']]
    incoming = [row for row in rows if row[consumer] == previous['id']]
    if not outgoing and not incoming:
        return
    candidate = proposed or {}
    kind = candidate.get('type')
    input_kinds = RACK_PDU_TYPES if accessory else EQUIPMENT_TYPES
    output_kinds = RACK_PDU_TYPES if accessory else {'UPS', 'PDU'}
    if ((incoming and kind not in input_kinds) or (outgoing and kind not in output_kinds)
            or candidate.get('isVirtual')):
        raise ValueError('Resolve the documented power connections before changing or removing this equipment')
    if not accessory:
        inputs = [row['inputNumber'] for row in incoming if row['inputNumber'] is not None]
        input_count = number_of_power_inputs(candidate)
        old_input_count = number_of_power_inputs(previous)
        if inputs and (input_count is not None and max(inputs) > input_count
                       or input_count is None and old_input_count is not None):
            raise ValueError('Resolve the documented power input connections before reducing or clearing the input count')
    count = _outlet_count(candidate, accessory=accessory)
    known = [row['outletNumber'] for row in outgoing if row['outletNumber'] is not None]
    if known and (not _positive_number(count) or max(known) > count):
        raise ValueError('Resolve the documented outlet connections before reducing the outlet count')
