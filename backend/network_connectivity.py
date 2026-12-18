"""Store documented physical endpoints, Location sockets and network cables."""

from collections import defaultdict, deque
from datetime import datetime, timezone
import json
import sqlite3
from uuid import uuid4

from .audit_events import attribute_event
from .connected_device_types import NETWORK_VIDEO_RECORDER, POE_INJECTOR
from .inventory import read_shared_location_names
from .network_interfaces import text
from .permissions import can_access
from .vlan_memberships import has_vlan_membership_storage

_NETWORK = 'network'
_POWER = 'power'
_PORT_KINDS = frozenset(('interface', 'group', 'patch', 'injector-in', 'injector-out'))
_PASSIVE_KINDS = frozenset(('patch', 'socket'))
_POE_DEVICE_TYPES = frozenset(('Switch', 'Layer 3 Switch', 'Router', 'Firewall', NETWORK_VIDEO_RECORDER))
_ENDPOINT_COLUMNS = 'id, kind, device_id, accessory_id, socket_id, group_id, position, interface_id'
_SOCKET_COLUMNS = 'id, location_id, kind, reference'
_CABLE_COLUMNS = 'id, endpoint_a, endpoint_b, poe_source_endpoint'
# This reserved slot is not a saved inventory interface. Control characters
# are not valid child IDs, and existing address-only rows remain independent.
_ORDINARY_INTERFACE_SLOT = '\x1fordinary'
_DEDICATED_PORT_TYPES = frozenset(('Switch', 'Layer 3 Switch', 'Router', 'Firewall', POE_INJECTOR))
_MAX_PORT_NUMBER = 9007199254740991
MAX_SOCKET_BATCH = 100


_ENDPOINT_TABLE = """CREATE TABLE connected_network_endpoints (
            id TEXT PRIMARY KEY NOT NULL,
            kind TEXT NOT NULL,
            device_id TEXT REFERENCES inventory_devices(id) ON DELETE RESTRICT,
            accessory_id TEXT REFERENCES inventory_rack_accessories(id) ON DELETE RESTRICT,
            socket_id TEXT REFERENCES connected_wall_sockets(id) ON DELETE RESTRICT UNIQUE,
            group_id TEXT,
            position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 9007199254740991),
            interface_id TEXT,
            CHECK(
                (kind='interface' AND device_id IS NOT NULL AND accessory_id IS NULL
                    AND socket_id IS NULL AND group_id IS NULL AND position=0 AND interface_id IS NOT NULL)
                OR (kind='group' AND device_id IS NOT NULL AND accessory_id IS NULL
                    AND socket_id IS NULL AND group_id IS NOT NULL AND position>0)
                OR (kind IN ('injector-in','injector-out') AND device_id IS NOT NULL
                    AND accessory_id IS NULL AND socket_id IS NULL AND group_id IS NULL
                    AND position>0 AND interface_id IS NULL)
                OR (kind='patch' AND device_id IS NULL AND accessory_id IS NOT NULL
                    AND socket_id IS NULL AND group_id IS NULL AND position>0 AND interface_id IS NULL)
                OR (kind='socket' AND device_id IS NULL AND accessory_id IS NULL
                    AND socket_id IS NOT NULL AND group_id IS NULL AND position=0 AND interface_id IS NULL)
            )
        )"""
_ENDPOINT_INDEXES = (
        """CREATE UNIQUE INDEX connected_network_interface_slot
            ON connected_network_endpoints(device_id, interface_id) WHERE interface_id IS NOT NULL""",
        """CREATE UNIQUE INDEX connected_network_group_slot
            ON connected_network_endpoints(device_id, group_id, position) WHERE kind='group'""",
        """CREATE UNIQUE INDEX connected_network_injector_slot
            ON connected_network_endpoints(device_id, kind, position)
            WHERE kind IN ('injector-in','injector-out')""",
        """CREATE UNIQUE INDEX connected_network_patch_slot
            ON connected_network_endpoints(accessory_id, position) WHERE kind='patch'""",
        """CREATE INDEX connected_network_endpoint_device
            ON connected_network_endpoints(device_id) WHERE device_id IS NOT NULL""",
)


def create_network_connectivity_tables(connection):
    """Create additive tables inside the release migration, without committing it."""
    for statement in (
        """CREATE TABLE connected_locations (
            id TEXT PRIMARY KEY NOT NULL,
            name TEXT NOT NULL UNIQUE
        )""",
        """CREATE TABLE connected_wall_sockets (
            id TEXT PRIMARY KEY NOT NULL,
            location_id TEXT NOT NULL REFERENCES connected_locations(id) ON DELETE RESTRICT,
            kind TEXT NOT NULL CHECK(kind IN ('network','power')),
            reference TEXT NOT NULL,
            reference_key TEXT NOT NULL,
            UNIQUE(location_id,kind,reference_key)
        )""",
        _ENDPOINT_TABLE,
        *_ENDPOINT_INDEXES,
        """CREATE TABLE connected_network_cables (
            id TEXT PRIMARY KEY NOT NULL,
            endpoint_a TEXT NOT NULL REFERENCES connected_network_endpoints(id) ON DELETE RESTRICT,
            endpoint_b TEXT NOT NULL REFERENCES connected_network_endpoints(id) ON DELETE RESTRICT,
            poe_source_endpoint TEXT REFERENCES connected_network_endpoints(id) ON DELETE RESTRICT,
            CHECK(endpoint_a<endpoint_b),
            CHECK(poe_source_endpoint IS NULL OR poe_source_endpoint IN (endpoint_a,endpoint_b)),
            UNIQUE(endpoint_a,endpoint_b)
        )""",
        """CREATE INDEX connected_network_cable_endpoint_b ON connected_network_cables(endpoint_b)""",
    ):
        connection.execute(statement)


def migrate_physical_port_slots(connection):
    """Add physical slots without changing any existing endpoint or link ID."""
    if not connection.in_transaction or connection.execute('PRAGMA foreign_keys').fetchone()[0]:
        raise RuntimeError('Physical port migration requires the protected SQLite table rebuild')
    table = _ENDPOINT_TABLE.replace('CREATE TABLE connected_network_endpoints (',
                                    'CREATE TABLE connected_network_endpoints_v39 (', 1)
    table = table.replace("OR (kind IN ('injector-in','injector-out')", """OR (kind='physical' AND device_id IS NOT NULL AND accessory_id IS NULL
                    AND socket_id IS NULL AND group_id IS NULL AND position>0)
                OR (kind IN ('injector-in','injector-out')""", 1)
    connection.execute(table)
    connection.execute(f'INSERT INTO connected_network_endpoints_v39 ({_ENDPOINT_COLUMNS}) '
                       f'SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints')
    connection.execute('DROP TABLE connected_network_endpoints')
    connection.execute('ALTER TABLE connected_network_endpoints_v39 RENAME TO connected_network_endpoints')
    for statement in _ENDPOINT_INDEXES:
        connection.execute(statement)
    connection.execute("""
        CREATE UNIQUE INDEX connected_network_physical_slot ON connected_network_endpoints(device_id, position)
        WHERE kind='physical'
    """)
    connection.execute("""
        CREATE TABLE connected_physical_ports (
            device_id TEXT NOT NULL REFERENCES inventory_devices(id) ON DELETE CASCADE,
            position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 9007199254740991),
            endpoint_id TEXT UNIQUE REFERENCES connected_network_endpoints(id) ON DELETE CASCADE,
            group_id TEXT,
            PRIMARY KEY(device_id, position)
        )
    """)
    # Historical endpoints retain their stored kind, group reference and IDs.
    source = connection.execute(
        f"SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints WHERE kind='group'"
    ).fetchall()
    devices = {}
    for endpoint in source:
        _, _, device_id, _, _, group_id, position, _ = endpoint
        if device_id not in devices:
            device = _source_record(connection, 'inventory_devices', device_id)
            devices[device_id] = physical_port_count(device), _active_device(connection, device_id)
        count, active = devices[device_id]
        group = _group_by_id(active, group_id)
        first = _count(group.get('firstPortNumber')) if group else 0
        if not first:
            continue
        number = first + position - 1
        matches = confirmed_physical_groups(active, number)
        if number <= count and matches == [group_id]:
            connection.execute(
                'INSERT INTO connected_physical_ports VALUES(?,?,?,?)',
                (device_id, number, endpoint[0], group_id),
            )
    validate_physical_port_storage(connection)
    if connection.execute('PRAGMA foreign_key_check').fetchone():
        raise sqlite3.DatabaseError('Saved physical port references are inconsistent')


def has_physical_port_storage(connection):
    return connection.execute("SELECT 1 FROM sqlite_schema WHERE name='connected_physical_ports'").fetchone() is not None


def physical_port_count(device):
    from .device_hardware import GRAPHICAL_PORT_TYPES
    if not _physical_device(device) or device.get('type') not in GRAPHICAL_PORT_TYPES:
        return 0
    details = device.get('typeDetails')
    return _count(details.get('portCount')) if isinstance(details, dict) else 0


def confirmed_physical_groups(active, number):
    result = []
    for group in active.get('portGroups', []):
        first = _count(group.get('firstPortNumber'))
        count = _count(group.get('count'))
        if first and count and first <= number < first + count:
            result.append(group['id'])
    return result


def _mapped_endpoint(connection, identity):
    if identity is None or not has_physical_port_storage(connection):
        return None
    return connection.execute(
        'SELECT device_id,position,group_id FROM connected_physical_ports WHERE endpoint_id=?', (identity,)
    ).fetchone()


def _physical_slot_group(connection, device_id, active, position):
    saved = connection.execute(
        'SELECT endpoint_id,group_id FROM connected_physical_ports WHERE device_id=? AND position=?',
        (device_id, position),
    ).fetchone()
    if saved:
        return saved
    confirmed = confirmed_physical_groups(active, position)
    return None, confirmed[0] if len(confirmed) == 1 else None


def _legacy_port_position(active, endpoint):
    group = _group_by_id(active, endpoint[5])
    first = _count(group.get('firstPortNumber')) if group else 0
    return first + endpoint[6] - 1 if first else None


def _unmapped_legacy_endpoints(connection, device_id, active, position):
    # An unnumbered reference may be this port; never silently create a second endpoint.
    rows = connection.execute(f"""
        SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints
        WHERE device_id=? AND kind='group' AND NOT EXISTS (
            SELECT 1 FROM connected_physical_ports WHERE endpoint_id=connected_network_endpoints.id)
    """, (device_id,))
    return [row for row in rows if _legacy_port_position(active, row) in (None, position)]


def _confirmed_legacy_endpoint(connection, device_id, active, position):
    """Recover a numbered endpoint only if there is exactly one proven match."""
    candidates = _unmapped_legacy_endpoints(connection, device_id, active, position)
    groups = confirmed_physical_groups(active, position)
    if len(candidates) == 1 and groups == [candidates[0][5]]:
        return candidates[0]
    return None


def _confirmed_legacy_slot(connection, endpoint):
    """Identify an older saved port that can safely be shown or saved as a slot."""
    if endpoint[1] != 'group' or not has_physical_port_storage(connection) or _mapped_endpoint(connection, endpoint[0]):
        return None
    device_id = endpoint[2]
    active = _active_device(connection, device_id)
    number = _legacy_port_position(active, endpoint)
    if not number or number > physical_port_count(_source_record(connection, 'inventory_devices', device_id)):
        return None
    identity, group = _physical_slot_group(connection, device_id, active, number)
    if not identity and _confirmed_legacy_endpoint(connection, device_id, active, number) == endpoint:
        return number, group
    return None


def _record_physical_endpoint(connection, device_id, position, endpoint_id, group_id):
    connection.execute(
        """INSERT INTO connected_physical_ports(device_id,position,endpoint_id,group_id) VALUES(?,?,?,?)
           ON CONFLICT(device_id, position) DO UPDATE SET endpoint_id=excluded.endpoint_id""",
        (device_id, position, endpoint_id, group_id))


def stage_physical_port_assignments(connection, device, active, changes, *, references=None):
    """Change only the group metadata of explicitly selected physical slots."""
    if not connection.in_transaction or not has_physical_port_storage(connection):
        raise RuntimeError('Physical port assignments require the protected Device save')
    if not isinstance(changes, list) or not changes:
        raise ValueError('Choose at least one physical port assignment')
    device_id = device['id']
    groups = (references or {}).get('groupId', {})
    count = physical_port_count(device)
    positions = set()
    old = _active_device(connection, device_id)
    for change in changes:
        if not isinstance(change, dict) or set(change) != {'position', 'expectedGroupId', 'groupId'}:
            raise ValueError('Invalid Physical Port assignment')
        position, expected, group = (change[key] for key in ('position', 'expectedGroupId', 'groupId'))
        if (type(position) is not int or not 1 <= position <= count or position in positions
                or expected is not None and not isinstance(expected, str)
                or group is not None and not isinstance(group, str)):
            raise ValueError('Review the declared Physical Ports before saving')
        positions.add(position)
        group = groups.get(group, group)
        if group is not None and not _group_by_id(active, group):
            raise ValueError('Choose an existing Port Group for this Device')
        endpoint_id, recorded = _physical_slot_group(connection, device_id, old, position)
        if recorded != expected:
            raise ValueError('A Physical Port assignment changed. Reopen the Device editor')
        if not endpoint_id:
            legacy = _confirmed_legacy_endpoint(connection, device_id, old, position)
            if legacy:
                endpoint_id = legacy[0]
                _record_physical_endpoint(connection, device_id, position, endpoint_id, recorded)
            elif (len(confirmed_physical_groups(old, position)) > 1
                  or _unmapped_legacy_endpoints(connection, device_id, old, position)):
                raise ValueError('Resolve the existing physical port identity before assigning this port')
        if recorded != group:
            connection.execute("""
                INSERT INTO connected_physical_ports(device_id,position,endpoint_id,group_id) VALUES(?,?,?,?)
                ON CONFLICT(device_id,position) DO UPDATE SET group_id=excluded.group_id
            """, (device_id, position, endpoint_id, group))


def validate_physical_port_storage(connection):
    if not has_physical_port_storage(connection):
        return
    for device_id, position, endpoint_id, group_id in connection.execute(
            'SELECT device_id,position,endpoint_id,group_id FROM connected_physical_ports'):
        device = _source_record(connection, 'inventory_devices', device_id)
        endpoint = _endpoint_by_id(connection, endpoint_id) if endpoint_id else None
        if (position > physical_port_count(device)
                or (endpoint_id and (not endpoint or endpoint[2] != device_id
                                     or endpoint[1] not in ('group', 'physical')
                                     or endpoint[1] == 'physical' and endpoint[6] != position))
                or (group_id and not _group_by_id(_active_device(connection, device_id), group_id))):
            raise ValueError('Saved physical port references are inconsistent')
    if connection.execute("""
        SELECT 1 FROM connected_network_endpoints e LEFT JOIN connected_physical_ports p ON e.id=p.endpoint_id
        WHERE e.kind='physical' AND p.endpoint_id IS NULL LIMIT 1
    """).fetchone():
        raise ValueError('Saved physical endpoint has no physical port')


def has_network_connectivity_storage(connection):
    return connection.execute(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='connected_network_endpoints'"
    ).fetchone() is not None


def validate_network_connectivity_storage(connection):
    """Validate endpoint ownership, allowed capacities and recorded PoE sources."""
    if not has_network_connectivity_storage(connection):
        return
    for table in ('connected_wall_sockets', 'connected_network_endpoints', 'connected_network_cables'):
        if connection.execute(f'PRAGMA foreign_key_check({table})').fetchone():
            raise ValueError('Saved network endpoint references are inconsistent')
    endpoints, cables = _visible_network_graph(connection, None)
    occupied = defaultdict(int)
    if any(not _endpoint_is_valid(connection, endpoint) for endpoint in endpoints.values()):
        raise ValueError('Saved network endpoint references are inconsistent')
    for _, first, second, source in cables:
        for identifier in (first, second):
            occupied[identifier] += 1
            if occupied[identifier] > (2 if endpoints[identifier][1] in _PASSIVE_KINDS else 1):
                raise ValueError('Saved network endpoint occupancy is inconsistent')
        if source and not _explicit_poe_source(connection, endpoints[source]):
            raise ValueError('Saved PoE source references are inconsistent')


def connectivity_location_id(connection, name):
    """Resolve an existing Location by its exact recorded name in a writer transaction."""
    if not connection.in_transaction:
        raise RuntimeError('Location identities require an inventory transaction')
    if not isinstance(name, str) or name not in read_shared_location_names(connection):
        raise ValueError('Choose an existing Location')
    match = connection.execute('SELECT id FROM connected_locations WHERE name=?', (name,)).fetchone()
    if match:
        return match[0]
    identity = uuid4().hex
    connection.execute('INSERT INTO connected_locations (id,name) VALUES (?,?)', (identity, name))
    return identity


def guard_connectivity_location_change(connection, old_name, new_name):
    """Apply a catalogue rename or prevent removal of a socket-owning Location."""
    if not connection.in_transaction:
        raise RuntimeError('Location changes require an inventory transaction')
    if not has_network_connectivity_storage(connection):
        return
    row = connection.execute('SELECT id FROM connected_locations WHERE name=?', (old_name,)).fetchone()
    if row is None:
        return
    if new_name is not None:
        connection.execute('UPDATE connected_locations SET name=? WHERE id=?', (new_name, row[0]))
        return
    try:
        connection.execute('DELETE FROM connected_locations WHERE id=?', (row[0],))
    except sqlite3.IntegrityError as error:
        raise ValueError('Resolve the documented connections and sockets before deleting this Location') from error


def record_connectivity_audit(connection, account_id, *, kind, action, label, required_sections):
    """Record one bounded participant-scoped change inside the writer transaction."""
    if not connection.in_transaction:
        raise RuntimeError('Connectivity history requires an inventory transaction')
    event = attribute_event(connection, account_id, {
        'at': datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'),
        'reason': 'Inventory saved',
        'changes': [{'kind': kind, 'action': action, 'label': _display_text(label),
                     'fields': [], 'connectedSections': sorted(set(required_sections))}],
        'omitted': 0,
    })
    connection.execute('INSERT INTO inventory_change_history (record_json) VALUES (?)',
                       (json.dumps(event, ensure_ascii=False),))


def _display_text(value, limit=160):
    return ''.join(char for char in str(value) if ord(char) >= 32 and ord(char) != 127)[:limit]


def create_wall_sockets(connection, account_id, *, location, kind, references):
    """Add the previewed sockets together, without overwriting existing records."""
    if not can_access(connection, account_id, 'Devices', edit=True):
        raise PermissionError('Devices Edit is required to manage Location sockets')
    if not isinstance(kind, str) or kind not in (_NETWORK, _POWER):
        raise ValueError('Choose Network or Power for Socket Type')
    if not isinstance(references, list) or not 1 <= len(references) <= MAX_SOCKET_BATCH:
        raise ValueError(f'Add between 1 and {MAX_SOCKET_BATCH} sockets at a time')
    reference_values = [
        text(raw.strip() if isinstance(raw, str) else raw, 'socket reference', limit=100)
        for raw in references
    ]
    normalized = [reference.casefold() for reference in reference_values]
    if len(set(normalized)) != len(normalized):
        raise ValueError('Socket references must be unique for this type and Location')
    connection.execute('BEGIN IMMEDIATE')
    try:
        if not can_access(connection, account_id, 'Devices', edit=True):
            raise PermissionError('Devices Edit is required to manage Location sockets')
        location_id = connectivity_location_id(connection, location)
        saved = []
        for reference, key in zip(reference_values, normalized):
            identity = uuid4().hex
            connection.execute(
                'INSERT INTO connected_wall_sockets (id,location_id,kind,reference,reference_key) VALUES (?,?,?,?,?)',
                (identity, location_id, kind, reference, key),
            )
            saved.append({'id': identity, 'locationId': location_id, 'kind': kind, 'reference': reference})
        record_connectivity_audit(connection, account_id, kind='Wall Socket', action='Created',
                                  label=f'{kind.title()} sockets at {location}', required_sections=('Devices',))
        connection.commit()
        return saved
    except sqlite3.IntegrityError as error:
        connection.rollback()
        raise ValueError('A socket with that reference already exists for this type and Location') from error
    except BaseException:
        connection.rollback()
        raise


def _source_record(connection, table, identity):
    row = connection.execute(f'SELECT record_json FROM {table} WHERE id=?', (identity,)).fetchone()
    return json.loads(row[0]) if row else None


def _active_device(connection, device_id):
    row = connection.execute('SELECT details FROM inventory_batch1_devices WHERE identity=?',
                             (device_id,)).fetchone()
    return json.loads(row[0]) if row else {}


def _physical_device(record):
    return record and not (record.get('isVirtual') or
                           record.get('type') in ('Virtual Machine', 'Server - Virtual'))


def _count(raw):
    if type(raw) is int and 1 <= raw <= _MAX_PORT_NUMBER:
        return raw
    if isinstance(raw, str) and raw.isascii() and raw.isdecimal() and len(raw) <= 16:
        short = int(raw)
        if 1 <= short <= _MAX_PORT_NUMBER:
            return short
    return 0


def _interface_by_id(active, interface_id):
    return next((row for row in active.get('networkInterfaces', ())
                 if row.get('id') == interface_id and row.get('name')), None)


def _has_ordinary_slot_collision(active):
    return any(row.get('id') == _ORDINARY_INTERFACE_SLOT for row in active.get('networkInterfaces', ()))


def _group_by_id(active, group_id):
    return next((row for row in active.get('portGroups', ()) if row.get('id') == group_id), None)


def _injector_count(device):
    details = device.get('typeDetails') or {}
    if device.get('type') != POE_INJECTOR or not isinstance(details, dict):
        return 0
    # A channel count denotes a conventional, equal input/output pairing.
    return _count(details.get('poeChannelCount'))


def _device_endpoint_is_valid(endpoint, device, active):
    if not _physical_device(device):
        return False
    _, kind, _, _, _, group_id, position, interface_id = endpoint
    interface = _interface_by_id(active, interface_id) if interface_id else None
    if kind == 'interface':
        if interface_id == _ORDINARY_INTERFACE_SLOT:
            return not _has_ordinary_slot_collision(active)
        return interface is not None
    if kind == 'physical':
        return position <= physical_port_count(device) and (interface_id is None or interface is not None)
    if kind == 'group':
        group = _group_by_id(active, group_id)
        return (group is not None and position <= _count(group.get('count')) and
                (interface_id is None or
                 interface is not None and interface.get('portGroupId') in (None, group_id)))
    return position <= _injector_count(device)


def guard_device_network_endpoints(connection, device_id, proposed_device, proposed_active=None):
    """Keep durable endpoints through edits; remove only unreferenced surplus."""
    if not connection.in_transaction:
        raise RuntimeError('Endpoint changes require an inventory transaction')
    if not has_network_connectivity_storage(connection):
        return
    previous = _active_device(connection, device_id)
    active = proposed_active if proposed_active is not None else previous
    if has_physical_port_storage(connection):
        if proposed_device:
            count = physical_port_count(proposed_device)
            if connection.execute(
                    'SELECT 1 FROM connected_physical_ports WHERE device_id=? AND position>? '
                    'AND (endpoint_id IS NOT NULL OR group_id IS NOT NULL) LIMIT 1',
                    (device_id, count)).fetchone():
                raise ValueError('Resolve the documented physical ports before reducing the port count')
            connection.execute(
                'DELETE FROM connected_physical_ports WHERE device_id=? AND position>? '
                'AND endpoint_id IS NULL AND group_id IS NULL', (device_id, count))
        # Groups may change, but mapped endpoint and interface IDs may not.
        for _, _, group in connection.execute(
                'SELECT device_id,position,group_id FROM connected_physical_ports WHERE device_id=?', (device_id,)):
            if proposed_device and group and not _group_by_id(active, group):
                raise ValueError('Unassign ports before removing their Port Group')
    for endpoint in connection.execute(
            f'SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints WHERE device_id=?',
            (device_id,)).fetchall():
        mapped = _mapped_endpoint(connection, endpoint[0])
        valid = (_physical_device(proposed_device) and mapped[1] <= physical_port_count(proposed_device)
                 and (not endpoint[7] or _interface_by_id(active, endpoint[7]) is not None)) if mapped else (
                     _device_endpoint_is_valid(endpoint, proposed_device, active))
        if not valid:
            interface = _interface_by_id(active, endpoint[7]) if endpoint[7] else None
            if (proposed_device and endpoint[1] == 'group' and interface and
                    interface.get('portGroupId') in (None, endpoint[5])):
                raise ValueError('Resolve the documented interface binding before reducing or removing this port group')
            _remove_unused_endpoint(connection, endpoint[0])
        elif endpoint[1] == 'group' and (mapped is None or _group_by_id(active, endpoint[5])) and (
                (_group_by_id(previous, endpoint[5]) or {}).get('firstPortNumber') !=
                (_group_by_id(active, endpoint[5]) or {}).get('firstPortNumber')):
            if endpoint[7] or _endpoint_in_use(connection, endpoint[0]):
                raise ValueError('Resolve documented endpoint relationships before changing First Port Number')
        elif (not _eligible_poe_source(endpoint, proposed_device) and connection.execute(
                'SELECT 1 FROM connected_network_cables WHERE poe_source_endpoint=? LIMIT 1',
                (endpoint[0],)).fetchone()):
            raise ValueError('Resolve documented endpoint relationships before saving this change')


def guard_accessory_network_endpoints(connection, accessory_id, proposed_accessory):
    """Apply identical reference protection to numbered patch-panel endpoints."""
    if not connection.in_transaction:
        raise RuntimeError('Endpoint changes require an inventory transaction')
    if not has_network_connectivity_storage(connection):
        return
    count = (_count(proposed_accessory.get('portCount'))
             if proposed_accessory and proposed_accessory.get('type') == 'patch' else 0)
    for endpoint_id, position in connection.execute(
            'SELECT id,position FROM connected_network_endpoints WHERE accessory_id=?',
            (accessory_id,)).fetchall():
        if position > count:
            _remove_unused_endpoint(connection, endpoint_id)


def _endpoint_in_use(connection, endpoint_id):
    linked = connection.execute(
        'SELECT 1 FROM connected_network_cables WHERE endpoint_a=? OR endpoint_b=? LIMIT 1',
        (endpoint_id, endpoint_id),
    ).fetchone()
    membership = has_vlan_membership_storage(connection) and connection.execute(
        'SELECT 1 FROM connected_vlan_memberships WHERE endpoint_id=? LIMIT 1', (endpoint_id,),
    ).fetchone()
    return bool(linked or membership)


def _remove_unused_endpoint(connection, endpoint_id):
    if _endpoint_in_use(connection, endpoint_id):
        raise ValueError('Resolve documented endpoint relationships before saving this change')
    try:
        connection.execute('DELETE FROM connected_network_endpoints WHERE id=?', (endpoint_id,))
    except sqlite3.IntegrityError as error:
        raise ValueError('Resolve documented endpoint relationships before saving this change') from error


def _endpoint_section(endpoint):
    return 'Racks' if endpoint[1] == 'patch' else 'Devices'


def network_endpoint_owner(connection, endpoint_id):
    """Identify a saved endpoint; callers must verify the section before disclosure."""
    row = _endpoint_by_id(connection, endpoint_id)
    if row is None:
        return None
    result = {'section': _endpoint_section(row), 'kind': row[1]}
    for key, value in zip(('deviceId', 'accessoryId', 'socketId'), row[2:5]):
        if value is not None:
            result[key] = value
    return result


def _verify_endpoint_permission(connection, account_id, section, *, edit=False):
    if not can_access(connection, account_id, section, edit=edit):
        raise PermissionError('This network endpoint is not available with your current permissions')


def _endpoint_by_id(connection, endpoint_id):
    return connection.execute(
        f'SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints WHERE id=?',
        (endpoint_id,),
    ).fetchone()


def _port_input(descriptor):
    if not isinstance(descriptor, dict):
        raise ValueError('Choose a documented network endpoint')
    kind = descriptor.get('kind')
    expected = {
        'interface': {'kind', 'deviceId', 'interfaceId'},
        'ordinary': {'kind', 'deviceId'},
        'group': {'kind', 'deviceId', 'groupId', 'position'},
        'physical': {'kind', 'deviceId', 'position'},
        'patch': {'kind', 'accessoryId', 'position'},
        'socket': {'kind', 'socketId'},
        'injector-in': {'kind', 'deviceId', 'position'},
        'injector-out': {'kind', 'deviceId', 'position'},
    }
    if not isinstance(kind, str) or kind not in expected:
        raise ValueError('Choose a supported network endpoint type')
    keys = set(descriptor)
    permitted = expected[kind] | ({'interfaceId', 'number'} if kind == 'group' else set())
    if not expected[kind] <= keys <= permitted:
        raise ValueError('Choose a valid network endpoint')
    values = {key: text(value, 'endpoint identifier', limit=100)
              for key, value in descriptor.items() if key not in ('kind', 'position', 'number')}
    position = descriptor.get('position', 0)
    if 'position' in keys and (type(position) is not int or not 1 <= position <= _MAX_PORT_NUMBER):
        raise ValueError('Enter a valid documented port number')
    if kind == 'ordinary':
        kind = 'interface'
        values['interfaceId'] = _ORDINARY_INTERFACE_SLOT
    return (None, kind, values.get('deviceId'), values.get('accessoryId'), values.get('socketId'),
            values.get('groupId'), position, values.get('interfaceId'))


def _endpoint_is_valid(connection, endpoint):
    _, kind, device_id, accessory_id, socket_id, _, position, _ = endpoint
    if kind == 'socket':
        return connection.execute('SELECT kind FROM connected_wall_sockets WHERE id=?',
                                  (socket_id,)).fetchone() == (_NETWORK,)
    if kind == 'patch':
        rack = _source_record(connection, 'inventory_rack_accessories', accessory_id)
        return rack and rack.get('type') == 'patch' and position <= _count(rack.get('portCount'))
    device = _source_record(connection, 'inventory_devices', device_id)
    active = _active_device(connection, device_id)
    mapped = _mapped_endpoint(connection, endpoint[0])
    if mapped:
        return (_physical_device(device) and mapped[1] <= physical_port_count(device)
                and (not endpoint[7] or _interface_by_id(active, endpoint[7]) is not None))
    return _device_endpoint_is_valid(endpoint, device, active)


def _find_numbered_endpoint(connection, endpoint):
    _, kind, device_id, accessory_id, socket_id, group_id, number, _ = endpoint
    return connection.execute(
        f'''SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints
            WHERE kind=? AND device_id IS ? AND accessory_id IS ? AND socket_id IS ?
              AND group_id IS ? AND position=?''',
        (kind, device_id, accessory_id, socket_id, group_id, number),
    ).fetchone()


def _find_interface_endpoint(connection, device_id, interface_id):
    if not interface_id:
        return None
    return connection.execute(
        f'SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints WHERE device_id=? AND interface_id=?',
        (device_id, interface_id),
    ).fetchone()


def resolve_network_endpoint(connection, account_id, reference, *, owner_device_id=None,
                             allow_ordinary=False):
    """Reuse or materialise one selected endpoint inside an authorised transaction.

    Existing IDs may be passed directly. A descriptor may explicitly link a
    named interface to a numbered group port; names and addresses never map it.
    """
    if not connection.in_transaction:
        raise RuntimeError('Endpoint changes require an inventory transaction')
    if isinstance(reference, str):
        endpoint = _endpoint_by_id(connection, text(reference, 'network endpoint', limit=100))
        if (not endpoint or (owner_device_id is not None and endpoint[2] != owner_device_id)
                or not can_access(connection, account_id, _endpoint_section(endpoint), edit=True)
                or not _endpoint_is_valid(connection, endpoint)):
            raise ValueError('Reopen the editor and choose an available network endpoint')
        slot = _confirmed_legacy_slot(connection, endpoint)
        if slot:
            _record_physical_endpoint(connection, endpoint[2], slot[0], endpoint[0], slot[1])
        return endpoint[0]
    proposed = _port_input(reference)
    _, kind, device_id, _, _, group_id, position, interface_id = proposed
    if owner_device_id is not None and device_id != owner_device_id:
        raise ValueError('Reopen the editor and choose an available network endpoint')
    _verify_endpoint_permission(connection, account_id, _endpoint_section(proposed), edit=True)
    if not _endpoint_is_valid(connection, proposed):
        raise ValueError('Reopen the editor and choose an available network endpoint')
    if interface_id == _ORDINARY_INTERFACE_SLOT:
        existing = _find_interface_endpoint(connection, device_id, interface_id)
        if existing and existing[1] == 'interface':
            return existing[0]
        device = _source_record(connection, 'inventory_devices', device_id)
        if existing or not allow_ordinary or device.get('type') in _DEDICATED_PORT_TYPES:
            raise ValueError('Choose an existing interface or record a wired connection for this Device')
    active = _active_device(connection, device_id) if device_id else {}
    if kind == 'physical':
        if not has_physical_port_storage(connection):
            raise ValueError('Recorded physical ports are unavailable')
        identity, recorded_group = _physical_slot_group(connection, device_id, active, position)
        if identity:
            return identity
        legacy = _confirmed_legacy_endpoint(connection, device_id, active, position)
        if legacy:
            identity = legacy[0]
        elif _unmapped_legacy_endpoints(connection, device_id, active, position):
            raise ValueError('Resolve the existing physical port identity before recording this connection')
        else:
            identity = uuid4().hex
            connection.execute(
                f'INSERT INTO connected_network_endpoints ({_ENDPOINT_COLUMNS}) VALUES (?,?,?,?,?,?,?,?)',
                (identity, *proposed[1:]))
        _record_physical_endpoint(connection, device_id, position, identity, recorded_group)
        return identity
    named = _find_interface_endpoint(connection, device_id, interface_id)
    existing = named if kind == 'interface' else _find_numbered_endpoint(connection, proposed)
    slot = None
    if kind == 'group':
        number = _legacy_port_position(active, proposed)
        if 'number' in reference and (type(reference['number']) is not int or reference['number'] != number):
            raise ValueError('Port numbering has changed. Reopen the editor and choose the recorded port')
        if not number and (not existing or interface_id and existing[-1] != interface_id):
            raise ValueError('Confirm First Port Number for this Hardware Port Group')
        if number and has_physical_port_storage(connection) and number <= physical_port_count(
                _source_record(connection, 'inventory_devices', device_id)):
            identity, recorded_group = _physical_slot_group(connection, device_id, active, number)
            confirmed = confirmed_physical_groups(active, number) == [group_id]
            if identity:
                if (existing and existing[0] == identity) or (not existing and confirmed):
                    existing = _endpoint_by_id(connection, identity)
                elif not existing:
                    raise ValueError('Reopen the editor and choose the recorded physical port')
                # Keep distinct historical group records in an ambiguous range accessible by their own IDs.
            elif not confirmed and not existing:
                raise ValueError('Choose a physical port with confirmed numbering')
            elif confirmed:
                legacy = _unmapped_legacy_endpoints(connection, device_id, active, number)
                if not legacy or existing and legacy == [existing]:
                    slot = number, recorded_group
                elif not existing:
                    raise ValueError('Resolve the existing physical port identity before recording this connection')
    if named and kind == 'group' and (not existing or existing[0] != named[0]):
        # If a named-only endpoint already owns a cable or membership, preserve
        # its identity when it is explicitly mapped to a previously unused slot.
        if existing or named[1] != 'interface':
            raise ValueError('Resolve the existing endpoint identities before linking this interface')
        connection.execute(
            "UPDATE connected_network_endpoints SET kind='group',group_id=?,position=? WHERE id=?",
            (group_id, position, named[0]),
        )
        if slot:
            _record_physical_endpoint(connection, device_id, slot[0], named[0], slot[1])
        return named[0]
    if existing:
        if kind == 'group' and interface_id and existing[-1] != interface_id:
            if existing[-1]:
                raise ValueError('Resolve the existing interface mapping before changing this port')
            connection.execute('UPDATE connected_network_endpoints SET interface_id=? WHERE id=?',
                               (interface_id, existing[0]))
        if slot:
            _record_physical_endpoint(connection, device_id, slot[0], existing[0], slot[1])
        return existing[0]
    identity = uuid4().hex
    connection.execute(
        f'INSERT INTO connected_network_endpoints ({_ENDPOINT_COLUMNS}) VALUES (?,?,?,?,?,?,?,?)',
        (identity, *proposed[1:]),
    )
    if slot:
        _record_physical_endpoint(connection, device_id, slot[0], identity, slot[1])
    return identity


def _public_endpoint(connection, endpoint):
    identity, kind, device, accessory, socket, group, position, interface = endpoint
    result = {'id': identity, 'kind': kind}
    if device:
        record = _source_record(connection, 'inventory_devices', device) or {}
        result.update(deviceId=device, equipment=_display_text(record.get('name', 'Device')))
        if interface == _ORDINARY_INTERFACE_SLOT:
            result['ordinary'] = True
        elif interface:
            details = _interface_by_id(_active_device(connection, device), interface)
            result.update(interfaceId=interface)
            if details:
                result['interface'] = _display_text(details['name'])
        if group:
            result['groupId'] = group
            hardware = _group_by_id(_active_device(connection, device), group)
            first = _count(hardware.get('firstPortNumber')) if hardware else 0
            if first and position:
                result['number'] = first + position - 1
    mapped = _mapped_endpoint(connection, identity)
    if mapped:
        result['physicalPosition'] = mapped[1]
        result['number'] = mapped[1]
        if mapped[2]:
            result['physicalGroupId'] = mapped[2]
    if kind == 'physical':
        result['number'] = position
    if accessory:
        record = _source_record(connection, 'inventory_rack_accessories', accessory) or {}
        result.update(accessoryId=accessory, equipment=_display_text(record.get('name') or 'Patch Panel'),
                      rackId=record.get('rackId'))
    if socket:
        row = connection.execute(
            '''SELECT w.reference,l.name FROM connected_wall_sockets w
               JOIN connected_locations l ON l.id=w.location_id WHERE w.id=?''',
            (socket,),
        ).fetchone()
        if row:
            result.update(socketId=socket, reference=_display_text(row[0]), location=_display_text(row[1]))
    if position:
        result['position'] = position
    return result


def _endpoint_audit_label(connection, endpoint):
    record = _public_endpoint(connection, endpoint)
    if endpoint[1] == 'socket':
        return f'{record.get("location", "Location")} {record.get("reference", "Socket")}'
    if endpoint[1] in ('injector-in', 'injector-out'):
        port = 'Data In' if endpoint[1] == 'injector-in' else 'PoE Out'
        return f'{record.get("equipment")} {port} {record["position"]}'
    if record.get('ordinary'):
        return f'{record.get("equipment")} Port Not Recorded'
    number = record.get('number') if endpoint[1] == 'group' else record.get('position')
    port = record.get('interface') or (f'Port {number}' if number else 'Port Number Not Recorded')
    return f'{record.get("equipment")} {port}'


def _public_cable(row):
    return {'id': row[0], 'endpointA': row[1], 'endpointB': row[2], 'poeSource': row[3]}


def _cable_by_id(connection, cable_id):
    return connection.execute(
        f'SELECT {_CABLE_COLUMNS} FROM connected_network_cables WHERE id=?', (cable_id,),
    ).fetchone()


def _cable_capacity(connection, endpoint, edited_cable):
    capacity = 2 if endpoint[1] in _PASSIVE_KINDS else 1
    count = connection.execute(
        '''SELECT COUNT(*) FROM connected_network_cables
           WHERE (endpoint_a=? OR endpoint_b=?) AND id IS NOT ?''',
        (endpoint[0], endpoint[0], edited_cable),
    ).fetchone()[0]
    if count >= capacity:
        raise ValueError('One of the selected endpoints is unavailable. Review the saved connections.')


def _explicit_poe_source(connection, endpoint):
    device = _source_record(connection, 'inventory_devices', endpoint[2])
    return _eligible_poe_source(endpoint, device)


def _eligible_poe_source(endpoint, device):
    if endpoint[1] == 'injector-out':
        return True
    if endpoint[1] not in ('interface', 'group', 'physical'):
        return False
    # Capability is documentation, not permission to infer delivery.
    return bool(device and device.get('type') in _POE_DEVICE_TYPES)


def save_network_cable(connection, account_id, *, endpoint_a, endpoint_b, poe_source=None,
                       cable_id=None, expected=None, validate_power=None):
    """Own the writer transaction for a standalone cable save."""
    connection.execute('BEGIN IMMEDIATE')
    try:
        saved = stage_network_cable(connection, account_id, endpoint_a=endpoint_a, endpoint_b=endpoint_b,
                                     poe_source=poe_source, cable_id=cable_id, expected=expected,
                                     validate_power=validate_power)
        connection.commit()
        return saved
    except BaseException:
        connection.rollback()
        raise


def stage_network_cable(connection, account_id, *, endpoint_a, endpoint_b, poe_source=None,
                       cable_id=None, expected=None, validate_power=None):
    """Stage a network cable in the caller's BEGIN IMMEDIATE transaction."""
    if not connection.in_transaction:
        raise RuntimeError('Network connection changes require an inventory transaction')
    if not any(can_access(connection, account_id, section, edit=True) for section in ('Devices', 'Racks')):
        raise PermissionError('Devices or Racks Edit is required to change a network connection')
    if poe_source not in (None, 'a', 'b'):
        raise ValueError('Choose which recorded endpoint provides PoE')
    try:
        existing = _cable_by_id(connection, cable_id) if cable_id is not None else None
        if cable_id is not None:
            _verify_reviewed_cable(connection, account_id, existing, expected)
        elif expected is not None:
            raise ValueError('Invalid expected network connection')
        before = connection.total_changes
        first = resolve_network_endpoint(connection, account_id, endpoint_a, allow_ordinary=True)
        second = resolve_network_endpoint(connection, account_id, endpoint_b, allow_ordinary=True)
        if first == second:
            raise ValueError('Choose two different network endpoints')
        endpoint_ids = tuple(sorted((first, second)))
        endpoints = [_endpoint_by_id(connection, identity) for identity in endpoint_ids]
        for endpoint in endpoints:
            _cable_capacity(connection, endpoint, cable_id)
        source = {'a': first, 'b': second}.get(poe_source)
        if source and not _explicit_poe_source(connection, _endpoint_by_id(connection, source)):
            raise ValueError('Choose an endpoint that can document a PoE source')
        identity = cable_id or uuid4().hex
        changed = (identity, *endpoint_ids, source)
        if existing != changed:
            if existing:
                connection.execute(
                    'UPDATE connected_network_cables SET endpoint_a=?,endpoint_b=?,poe_source_endpoint=? WHERE id=?',
                    (*endpoint_ids, source, identity),
                )
            else:
                connection.execute(f'INSERT INTO connected_network_cables ({_CABLE_COLUMNS}) VALUES (?,?,?,?)',
                                   changed)
        if existing != changed or connection.total_changes != before:
            _validate_documented_power(connection, validate_power)
            sections = {_endpoint_section(endpoint) for endpoint in endpoints}
            if existing:
                sections.update(_endpoint_section(_endpoint_by_id(connection, old)) for old in existing[1:3])
            record_connectivity_audit(
                connection, account_id, kind='Network Connection', action='Updated' if existing else 'Created',
                label=' ↔ '.join(_endpoint_audit_label(connection, endpoint) for endpoint in endpoints),
                required_sections=sections,
            )
        return _public_cable(changed)
    except sqlite3.IntegrityError as error:
        raise ValueError('This network connection already exists or is no longer available') from error


def _verify_reviewed_cable(connection, account_id, existing, expected):
    endpoints = [_endpoint_by_id(connection, key) for key in existing[1:3]] if existing else []
    if (not endpoints or any(not can_access(connection, account_id, _endpoint_section(endpoint), edit=True)
                             for endpoint in endpoints) or expected != _public_cable(existing)):
        raise ValueError('Network connection is no longer available as reviewed. Reopen the editor.')


def delete_network_cable(connection, account_id, *, cable_id, expected, validate_power=None):
    """Own the writer transaction for a standalone cable removal."""
    connection.execute('BEGIN IMMEDIATE')
    try:
        stage_delete_network_cable(connection, account_id, cable_id=cable_id, expected=expected,
                                   validate_power=validate_power)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def stage_delete_network_cable(connection, account_id, *, cable_id, expected, validate_power=None):
    """Stage cable removal without altering endpoints or memberships."""
    if not connection.in_transaction:
        raise RuntimeError('Network connection changes require an inventory transaction')
    if not any(can_access(connection, account_id, section, edit=True) for section in ('Devices', 'Racks')):
        raise PermissionError('Devices or Racks Edit is required to change a network connection')
    existing = _cable_by_id(connection, cable_id)
    _verify_reviewed_cable(connection, account_id, existing, expected)
    endpoints = [_endpoint_by_id(connection, identity) for identity in existing[1:3]]
    connection.execute('DELETE FROM connected_network_cables WHERE id=?', (cable_id,))
    _validate_documented_power(connection, validate_power)
    record_connectivity_audit(
        connection, account_id, kind='Network Connection', action='Deleted',
        label=' ↔ '.join(_endpoint_audit_label(connection, endpoint) for endpoint in endpoints),
        required_sections={_endpoint_section(endpoint) for endpoint in endpoints},
    )


def _validate_documented_power(connection, validate_power):
    if validate_power is not None:
        validate_power(connection, network_poe_edges(connection))
    elif connection.execute(
            'SELECT 1 FROM connected_network_cables WHERE poe_source_endpoint IS NOT NULL LIMIT 1').fetchone():
        raise RuntimeError('Documented PoE requires power-cycle validation')


def _visible_network_graph(connection, account_id):
    sections = {section for section in ('Devices', 'Racks')
                if account_id is None or can_access(connection, account_id, section)}
    endpoints = {row[0]: row for row in connection.execute(
        f'SELECT {_ENDPOINT_COLUMNS} FROM connected_network_endpoints ORDER BY id')
                 if _endpoint_section(row) in sections}
    cables = [row for row in connection.execute(
        f'SELECT {_CABLE_COLUMNS} FROM connected_network_cables ORDER BY id')
              if row[1] in endpoints and row[2] in endpoints]
    return endpoints, cables


def _injector_pairs(endpoints):
    positions = {(row[2], row[1], row[6]): row[0] for row in endpoints.values()
                 if row[1] in ('injector-in', 'injector-out')}
    return [(identity, output) for (device, kind, number), identity in positions.items()
            if kind == 'injector-in' and
            (output := positions.get((device, 'injector-out', number)))]


def network_connectivity(connection, account_id):
    """Project recorded network endpoints and cables before UI logic or exports."""
    endpoints, cables = _visible_network_graph(connection, account_id)
    sockets = []
    if can_access(connection, account_id, 'Devices'):
        sockets = [{'id': row[0], 'locationId': row[1], 'kind': row[2],
                    'reference': row[3], 'location': row[4]} for row in connection.execute(
            '''SELECT w.id,w.location_id,w.kind,w.reference,l.name
               FROM connected_wall_sockets w JOIN connected_locations l ON l.id=w.location_id
               ORDER BY l.name,w.reference_key'''
        )]
        if can_access(connection, account_id, 'Racks'):
            connected = {identity for cable in cables for identity in cable[1:3]}
            used = {row[4] for row in endpoints.values() if row[4] and row[0] in connected}
            for socket in sockets:
                if socket['kind'] == _NETWORK:
                    socket['status'] = 'Connected' if socket['id'] in used else 'Available'
    slots = []
    if has_physical_port_storage(connection) and can_access(connection, account_id, 'Devices'):
        slots = [{'deviceId': row[0], 'position': row[1], 'endpointId': row[2], 'groupId': row[3]}
                 for row in connection.execute('SELECT * FROM connected_physical_ports ORDER BY device_id,position')]
    public_endpoints = []
    for endpoint in endpoints.values():
        row = _public_endpoint(connection, endpoint)
        # Display older confirmed links before the next save records their slot.
        if row['kind'] == 'group' and 'physicalPosition' not in row:
            slot = _confirmed_legacy_slot(connection, endpoint)
            if slot:
                row['physicalPosition'], group = slot
                if group:
                    row['physicalGroupId'] = group
        public_endpoints.append(row)
    return {'physicalPorts': slots, 'endpoints': public_endpoints,
            'cables': [_public_cable(row) for row in cables],
            'injectorPairs': [list(pair) for pair in _injector_pairs(endpoints)],
            'sockets': sockets}


def trace_network_endpoint(connection, account_id, endpoint_id):
    """Trace documented paths only; ordinary Device ports never forward a trace."""
    endpoints, cables = _visible_network_graph(connection, account_id)
    if endpoint_id not in endpoints:
        raise ValueError('Choose a recorded network endpoint')
    adjacent = defaultdict(list)
    for row in cables:
        adjacent[row[1]].append((row[2], row[0]))
        adjacent[row[2]].append((row[1], row[0]))
    pairs = {}
    for first, second in _injector_pairs(endpoints):
        pairs[first], pairs[second] = second, first
    visited = set()
    traced = set()
    shown = set()
    queue = deque([(endpoint_id, True)])
    while queue:
        endpoint, forward = queue.popleft()
        if (endpoint, forward) in visited:
            continue
        visited.add((endpoint, forward))
        shown.add(endpoint)
        if forward:
            for target, cable_id in adjacent[endpoint]:
                if cable_id not in traced:
                    traced.add(cable_id)
                    queue.append((target, endpoints[target][1] in _PASSIVE_KINDS))
        if endpoint in pairs:
            queue.append((pairs[endpoint], True))
    return {'endpoints': [_public_endpoint(connection, endpoints[key]) for key in sorted(shown)],
            'cables': [_public_cable(row) for row in cables if row[0] in traced],
            'injectorPairs': [[a, b] for a, b in _injector_pairs(endpoints) if a in shown and b in shown]}


def network_poe_paths(connection, account_id=None):
    """Return documented directed PoE paths with stable Device and endpoint IDs."""
    endpoints, cables = _visible_network_graph(connection, account_id)
    adjacent = defaultdict(list)
    for row in cables:
        adjacent[row[1]].append((row[2], row[0]))
        adjacent[row[2]].append((row[1], row[0]))
    edges = set()
    for cable_id, first, second, source in cables:
        if source is None:
            continue
        target = second if source == first else first
        provider = endpoints[source][2]
        walked = {cable_id}
        while endpoints[target][1] in _PASSIVE_KINDS:
            onward = [(other, identity) for other, identity in adjacent[target] if identity not in walked]
            if len(onward) != 1:
                break
            target, identity = onward[0]
            walked.add(identity)
        else:
            consumer = endpoints[target][2]
            if provider and consumer and endpoints[target][1] not in ('injector-in', 'injector-out'):
                edges.add((provider, consumer, source, target))
    return tuple(sorted(edges))


def network_poe_edges(connection, account_id=None):
    """Return the Device pairs used to validate documented power cycles."""
    return tuple(sorted({(source, target) for source, target, _, _ in
                         network_poe_paths(connection, account_id)}))
