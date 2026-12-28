"""Resolve only documented connectors, including sparse Device port identities."""
import json
from uuid import uuid4

from .inventory import read_shared_location_names
from .device_types import POWER_INPUT_TYPES
from .port_inventory import quantities, quantity, endpoint, display_number, effective_port

NETWORK = {'Switch', 'Layer 3 Switch', 'Router', 'Firewall'}
INFRASTRUCTURE = NETWORK | {'Server - Physical', 'NAS', 'Access Point', 'Wireless LAN Controller'}
INJECTOR = '__caffoot_builtin_poe_injector__'
NVR = '__caffoot_builtin_nvr__'
POWER = POWER_INPUT_TYPES
DEPENDENCIES = INFRASTRUCTURE | {'Server - Virtual', 'Virtual Machine'}
RACK_SUPPLIES = {'pdu_vertical', 'pdu_horizontal'}
REVIEW = 'Review the documented connections before changing this equipment.'
POINTS = """SELECT p.id,p.device,p.accessory,l.name,p.kind,p.slot,p.label FROM connection_points p
            LEFT JOIN socket_locations l ON l.id=p.location"""


def identity():
    return uuid4().hex


def text(value):
    if not isinstance(value, str) or not value.strip() or any(ord(c) < 32 for c in value):
        raise ValueError('Enter a valid connector reference.')
    return value.strip()


def equipment(connection, device, accessory=None):
    if device:
        row = connection.execute("""SELECT record_json,details FROM inventory_devices
            LEFT JOIN inventory_batch1_devices ON identity=id WHERE id=?""", (device,)).fetchone()
    else:
        row = connection.execute('SELECT record_json,NULL FROM inventory_rack_accessories WHERE id=?',
                                 (accessory,)).fetchone()
    if not row:
        raise ValueError('Select current equipment.')
    return json.loads(row[0]), json.loads(row[1] or '{}')


def socket_location(connection, name):
    if name not in read_shared_location_names(connection):
        raise ValueError('Select an existing Location.')
    connection.execute('INSERT OR IGNORE INTO socket_locations VALUES(?,?)', (identity(), name))
    return connection.execute('SELECT id FROM socket_locations WHERE name=?', (name,)).fetchone()[0]


def wall_point(connection, name, kind, reference, *, create=False):
    if kind not in ('wallNetwork', 'wallPower'):
        raise ValueError('Select a socket type.')
    location = socket_location(connection, name)
    label = '' if kind == 'wallPower' and not reference and not create else text(reference)
    # An unknown outlet belongs only to this feed. A control character cannot occur in a user reference.
    slot = label.casefold() if label else '\x01' + identity()
    row = connection.execute('SELECT id FROM connection_points WHERE location=? AND kind=? AND slot=?',
                             (location, kind, slot)).fetchone()
    if row and not create:
        return row[0]
    if row or (not create and label):
        raise ValueError('Review the existing socket references for this Location.')
    key = identity()
    connection.execute('INSERT INTO connection_points(id,location,kind,slot,label) VALUES(?,?,?,?,?)',
                       (key, location, kind, slot, label))
    return key


def connector(record, active, accessory, kind, number, interface, label):
    """Translate the displayed number once. A bound interface is never a second port."""
    model = record['type']
    space = 'powerOutput' if kind == 'poeOut' else kind
    inventory = active.get('portInventory', {})
    count = quantities(record).get(space, 0)
    if accessory:
        count = quantity(record.get('portCount' if kind == 'network' else 'pduOutletCount'))
        if kind == 'powerInput':
            count = 0
    if record.get('isVirtual') or model in ('Server - Virtual', 'Virtual Machine'):
        raise ValueError('Choose a physical Device.')
    if kind == 'network':
        if accessory and model != 'patch':
            raise ValueError(REVIEW)
        if not count and not accessory and model not in NETWORK | {INJECTOR}:
            if interface:
                if not any(item.get('id') == interface and 'adapterNumber' not in item and item.get('name')
                           for item in active.get('networkInterfaces', [])):
                    raise ValueError(REVIEW)
                return 'interface:' + text(interface), ''
            name = text(label)
            if any(item.get('name','').casefold() == name.casefold() for item in active.get('networkInterfaces', [])):
                raise ValueError('Select the saved interface.')
            return 'label:' + name.casefold(), name
    elif kind == 'poeOut':
        if model != INJECTOR:
            raise ValueError(REVIEW)
    elif kind == 'powerOutput':
        if model not in (RACK_SUPPLIES if accessory else {'PDU', 'UPS'}):
            raise ValueError(REVIEW)
        if number is None:
            return 'unknown', ''
    elif kind == 'powerInput':
        if model not in (RACK_SUPPLIES if accessory else POWER):
            raise ValueError(REVIEW)
        if number is None and not count:
            return 'unknown', ''
    else:
        raise ValueError('Choose a connector type.')
    if type(number) is not int or not 1 <= number <= count:
        raise ValueError('Choose a recorded connector number.')
    ordinal = endpoint(inventory[space], number) if inventory else number
    return str(ordinal), ''


def resolve_point(connection, spec):
    if sum(key in spec for key in ('device','accessory','location')) != 1:
        raise ValueError('Choose one connection endpoint.')
    for key in ('device','accessory','location'):
        if key in spec:
            text(spec[key])
    kind = text(spec.get('kind'))
    if 'number' in spec and type(spec['number']) is not int:
        raise ValueError('Choose a numbered connector.')
    if spec.get('location'):
        return wall_point(connection, spec['location'], kind, spec.get('label'), create=spec.get('create') is True)
    device, accessory = spec.get('device'), spec.get('accessory')
    if bool(device) == bool(accessory):
        raise ValueError('Choose one piece of equipment.')
    record, active = equipment(connection, device, accessory)
    slot, label = connector(record, active, accessory, kind, spec.get('number'), spec.get('interface'), spec.get('label'))
    row = connection.execute("""SELECT id FROM connection_points WHERE device IS ? AND accessory IS ?
                                AND kind=? AND slot=?""", (device, accessory, kind, slot)).fetchone()
    if row:
        return row[0]
    key = identity()
    connection.execute('INSERT INTO connection_points(id,device,accessory,kind,slot,label) VALUES(?,?,?,?,?,?)',
                       (key, device, accessory, kind, slot, label))
    return key


def point_details(row, active):
    key, device, accessory, location, kind, slot, label = row
    spec = {'kind': kind}
    if location:
        return dict(spec, location=location, label=label)
    spec.update({'device': device} if device else {'accessory': accessory})
    if slot.startswith('interface:'):
        spec['interface'] = slot[10:]
    elif slot.startswith('label:'):
        spec['label'] = label
    elif slot != 'unknown':
        space = 'powerOutput' if kind == 'poeOut' else kind
        inventory = active.get('portInventory')
        spec['number'] = display_number(inventory[space], int(slot)) if inventory else int(slot)
    return spec


def check_equipment(connection, previous, record, *, accessory=False, original=None):
    if not previous:
        return
    owner = 'accessory' if accessory else 'device'
    key = previous['id']
    points = connection.execute(POINTS + f' WHERE p.{owner}=?', (key,)).fetchall()
    dependent = not accessory and connection.execute(
        'SELECT 1 FROM equipment_dependencies WHERE device=? OR provider=?', (key,key)).fetchone()
    if not points and not dependent:
        return
    if not record or previous['type'] != record['type'] or bool(previous.get('isVirtual')) != bool(record.get('isVirtual')):
        raise ValueError(REVIEW)
    if dependent and record.get('virtualHostId') and connection.execute(
            'SELECT 1 FROM equipment_dependencies WHERE device=? AND provider=?',
            (key, record['virtualHostId'])).fetchone():
        raise ValueError('Resolve the existing dependency before selecting this host.')
    active = equipment(connection, None if accessory else key, key)[1]
    for row in points:
        spec = point_details(row, active)
        if row[5] == 'unknown':
            if row[4] == 'powerInput' and quantities(record).get('powerInput'):
                raise ValueError('Disconnect the unnumbered feed before assigning numbered inputs.')
            continue
        slot, _ = connector(record, active, accessory, row[4], spec.get('number'), spec.get('interface'), row[6])
        if original and row[4] == 'network' and slot.isdigit() and active.get('portInventory'):
            before = effective_port(original, int(slot)).get('portType')
            after = effective_port(active['portInventory'], int(slot)).get('portType')
            if before and before != after:
                raise ValueError(REVIEW)
        if slot != row[5]:
            raise ValueError(REVIEW)
