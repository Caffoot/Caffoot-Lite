"""Resolve only documented connectors, including sparse Device port identities."""
import json
import re
from uuid import uuid4

from .inventory import read_shared_location_names
from .device_types import HARDWARE_POLICY, POWER_INPUT_TYPES
from .port_inventory import MAX_NUMBER, quantities, quantity, endpoint, display_number, effective_port, original_model, size

NETWORK = {'Switch', 'Layer 3 Switch', 'Router', 'Firewall'}
INFRASTRUCTURE = NETWORK | {'Server - Physical', 'NAS', 'Access Point', 'Wireless LAN Controller'}
INJECTOR = '__caffoot_builtin_poe_injector__'
NVR = '__caffoot_builtin_nvr__'
BUILT_IN_NETWORK = {'Server - Physical', 'Desktop', 'NAS', 'Access Point', 'Wireless LAN Controller',
                    '__caffoot_builtin_ip_intercom__', '__caffoot_builtin_wireless_bridge__',
                    '__caffoot_builtin_media_converter__', '__caffoot_builtin_voip_gateway__',
                    '__caffoot_builtin_print_server__', '__caffoot_builtin_access_control_controller__', NVR}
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


def ordinary_ports(record, active, *, recorded_only=False):
    """Count physical ports separately from IP addresses and virtual adapters."""
    model = record.get('type')
    if record.get('isVirtual') or model in NETWORK | {INJECTOR, 'Server - Virtual', 'Virtual Machine'}:
        return 0
    details = record.get('typeDetails') or {}
    total = quantity(details.get('portCount'))
    if total:
        return total
    groups = active.get('portGroups') or []
    total = sum(quantity(row.get('count')) for row in groups if wired_medium(row.get('portType', '')))
    for row in (details.get('storagePortGroups') or {}).get('iSCSI', []):
        controllers = quantity(details.get('controllerCount')) if row.get('countAppliesTo') == 'Each Controller' else 1
        total += quantity(row.get('count')) * controllers
    if total:
        return total if total <= MAX_NUMBER else 0
    if recorded_only:
        return 0
    method = details.get('networkConnection')
    desktop_phone = model == 'IP Phone' and details.get('ipPhoneType') == 'Desktop'
    if not method and (model in BUILT_IN_NETWORK or desktop_phone):
        return 1
    if method in ('Ethernet', 'Fibre') or details.get('powerInput') in ('PoE', 'PoE+', 'PoE++', 'Passive PoE'):
        return 1
    return 0


def port_reference(name):
    """Compare a printed Port N with its numbered socket without rewriting the label."""
    name = name.strip().casefold()
    match = re.fullmatch(r'port\s*([0-9]+)', name)
    if match:
        return 'port ' + (match[1].lstrip('0') or '0')
    return name


def outside_port_count(reference, limit):
    return bool(limit and re.fullmatch('port [0-9]+', reference) and not 1 <= quantity(reference[5:]) <= limit)


def wired_medium(value):
    """Port Type is free text. Accept recorded Ethernet media, including optical connectors."""
    value = str(value or '').strip().lower()
    return value in HARDWARE_POLICY['ethernetLabels'] or bool(re.fullmatch(
        r'(?:[0-9]+(?:[.][0-9]+)?\s*[gm](?:bit/s|bps|be)?\s*)?'
        r'(?:ethernet|rj-?45|[oq]?sfp(?:\+{1,2}|[0-9]+)?|gbic|fibre|fiber|copper|dac|aoc)'
        r'|[0-9]+g?base-?[a-z0-9]+|[0-9]+(?:[.][0-9]+)?gbe', value))


def physical_interfaces(record, active):
    """Share eligible interface identities between the picker and both cable ends."""
    if record.get('isVirtual') or record.get('type') in NETWORK | {INJECTOR, 'Virtual Machine', 'Server - Virtual'}:
        return []
    groups = {group['id']: group.get('portType') for group in active.get('portGroups', []) if group.get('id')}
    details = record.get('typeDetails') or {}
    wireless_or_direct = (details.get('networkConnection') in ('Wi-Fi', 'Cellular') or
                          details.get('printerConnectionMethod') or details.get('scannerConnectionMethod'))
    result = []
    for item in active.get('networkInterfaces', []):
        if not item.get('name') or 'adapterNumber' in item:
            continue
        media = [v for v in (item.get('portType'), groups.get(item.get('portGroupId'))) if v]
        if not media and wireless_or_direct and not ordinary_ports(record, active):
            continue
        if all(wired_medium(value) for value in media):
            result.append(item['id'])
    return result


def connected_ports(connection, device):
    """Count cables, including those on restricted peers. VLAN-only points use no socket."""
    return connection.execute("""
        SELECT slot,label FROM connection_points p WHERE p.device=? AND p.kind='network'
        AND EXISTS (SELECT 1 FROM physical_links WHERE source=p.id OR target=p.id)""", (device,)).fetchall()


def check_ordinary_port(connection, record, active, slot, label):
    limit = ordinary_ports(record, active, recorded_only=True)
    interfaces = physical_interfaces(record, active)
    if slot.startswith('interface:') and slot[10:] not in interfaces:
        raise ValueError('Choose a physical network interface.')
    # A custom reference names a port on equipment already available in the picker.
    if label and not (ordinary_ports(record, active) or interfaces):
        raise ValueError(REVIEW)
    used = connected_ports(connection, record['id'])
    if limit and len(used) >= limit:
        raise ValueError('Choose an available connector.')
    names = {'interface:' + item['id']: item['name'] for item in active.get('networkInterfaces', []) if item.get('name')}

    def reference(key, printed):
        return port_reference(printed or names.get(key) or 'Port ' + key)

    requested = reference(slot, label)
    if not slot.startswith('interface:') and any(port_reference(name) == requested for name in names.values()):
        raise ValueError('Select the saved interface.')
    if outside_port_count(requested, limit):
        raise ValueError('Choose a recorded connector number.')
    if any(requested == reference(*point) for point in used):
        raise ValueError('Choose an available connector.')


def connector(record, active, accessory, kind, number, interface, label, *, earlier_phone_port=False):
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
            if number is not None:
                total = 1 if earlier_phone_port else ordinary_ports(record, active)
                if interface or label or type(number) is not int or not 1 <= number <= total:
                    raise ValueError('Choose a recorded connector number.')
                name = 'Port ' + str(number)
                if any((item.get('name') or '').casefold() == name.casefold()
                       for item in active.get('networkInterfaces', [])):
                    raise ValueError('Select the saved interface.')
                return str(number), ''
            if interface:
                if label or not any(item.get('id') == interface and 'adapterNumber' not in item and item.get('name')
                           for item in active.get('networkInterfaces', [])):
                    raise ValueError(REVIEW)
                return 'interface:' + text(interface), ''
            name = text(label)
            if any((item.get('name') or '').casefold() == name.casefold() for item in active.get('networkInterfaces', [])):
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


def management_socket(connection, record, active):
    """A dedicated Ethernet jack must be additional to the known forwarding ports."""
    if connection.execute('SELECT max(version) FROM schema_migrations').fetchone()[0] != 41:
        raise ValueError('Upgrade the database before recording a management connection.')
    settings = {key: json.loads(value) for key, value in connection.execute(
        "SELECT key,value_json FROM inventory_settings WHERE key IN ('hardwareCatalogue','hardwareSeedPreferences')")}
    row, _, identity_key = original_model(record, settings)
    total = quantities(record)['network']
    if (record.get('isVirtual') or not row or not row.get('managementSocket') or not total
            or quantity(row['f'].get('portCount')) != total or sum(bank[0] for bank in row['g']) != total
            or active.get('portGroups')):
        raise ValueError(REVIEW)
    # A plain allocation created on Save does not assign a physical role.
    # Never split an existing mapping, retire a connector or adopt a local alias.
    inventory = active.get('portInventory')
    if inventory:
        space, baseline = inventory['network'], inventory['baseline']
        if (size(space) != total or space['retired'] or space['overrides']
                or inventory['groups'] or inventory['bindings'] or baseline['mode'] == 'copper'
                or baseline.get('identity', list(identity_key)) != list(identity_key)):
            raise ValueError(REVIEW)
    for key, pref in settings.get('hardwareSeedPreferences', {}).items():
        label = str(pref.get('label', '')).strip().casefold()
        if not label or pref.get('hidden'):
            continue
        if key.startswith('maker:') and label == row['m'].casefold():
            raise ValueError(REVIEW)
        if key.startswith('model:') and label == row['v'].casefold():
            origin = json.loads(key[6:])
            if origin[:2] == list(identity_key[:2]):
                raise ValueError(REVIEW)
    return 'management', ''


def resolve_point(connection, spec):
    if sum(key in spec for key in ('device','accessory','location')) != 1:
        raise ValueError('Choose one connection endpoint.')
    for key in ('device','accessory','location'):
        if key in spec:
            text(spec[key])
    kind = text(spec.get('kind'))
    if 'socket' in spec and (set(spec) != {'kind', 'device', 'socket'}
                             or spec['socket'] != 'management' or spec['kind'] != 'network'):
        raise ValueError(REVIEW)
    if 'number' in spec and type(spec['number']) is not int:
        raise ValueError('Choose a numbered connector.')
    if spec.get('location'):
        return wall_point(connection, spec['location'], kind, spec.get('label'), create=spec.get('create') is True)
    device, accessory = spec.get('device'), spec.get('accessory')
    if bool(device) == bool(accessory):
        raise ValueError('Choose one piece of equipment.')
    record, active = equipment(connection, device, accessory)
    if 'socket' in spec:
        slot, label = management_socket(connection, record, active)
    else:
        slot, label = connector(record, active, accessory, kind, spec.get('number'),
                                spec.get('interface'), spec.get('label'))
    if device and kind == 'network' and record['type'] not in NETWORK | {INJECTOR}:
        check_ordinary_port(connection, record, active, slot, label)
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
    if slot == 'management' and device and kind == 'network':
        spec['socket'] = slot
    elif slot.startswith('interface:'):
        spec['interface'] = slot[10:]
    elif slot.startswith('label:'):
        spec['label'] = label
    elif slot != 'unknown':
        space = 'powerOutput' if kind == 'poeOut' else kind
        inventory = active.get('portInventory')
        spec['number'] = display_number(inventory[space], int(slot)) if inventory and size(inventory[space]) else int(slot)
    return spec


def check_equipment(connection, previous, record, *, accessory=False, original=None, previous_network=None):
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
    earlier_phone_port = False
    if previous_network is not None and record['type'] not in NETWORK | {INJECTOR}:
        # Keep historical links readable and editable. A new hardware change must not strand a cable.
        limit = ordinary_ports(record, active, recorded_only=True)
        before = ordinary_ports(previous, previous_network, recorded_only=True)
        earlier_interfaces = set(physical_interfaces(previous, previous_network))
        interfaces = set(physical_interfaces(record, active))
        lost = earlier_interfaces - interfaces
        earlier_ports = before or ordinary_ports(previous, previous_network)
        ports = limit or ordinary_ports(record, active)
        lost_hardware = bool(earlier_ports or earlier_interfaces) and not (ports or interfaces)
        # Older phones could have Port 1 with no recorded method. Keep that cable
        # on unrelated edits, but still check changes that remove a real port.
        earlier_phone_port = (record['type'] == 'IP Phone' and not earlier_ports and not ports
                              and not (previous.get('typeDetails') or {}).get('networkConnection')
                              and not (record.get('typeDetails') or {}).get('networkConnection'))
        if lost or lost_hardware or limit and limit != before:
            used = connected_ports(connection, key)
            if lost_hardware and any(label for _, label in used):
                raise ValueError(REVIEW)
            if any(slot.startswith('interface:') and slot[10:] in lost for slot, _ in used):
                raise ValueError(REVIEW)
            if limit and limit != before and (len(used) > limit or any(
                    outside_port_count(port_reference(label), limit) for _, label in used)):
                raise ValueError(REVIEW)
    for row in points:
        spec = point_details(row, active)
        if spec.get('socket') == 'management':
            # An existing cable remains reviewable if a catalogue entry is later
            # hidden. A different chassis or count needs an explicit disconnect.
            if (any(record.get(field) != previous.get(field) for field in ('manufacturer', 'model'))
                    or quantities(record)['network'] != quantities(previous)['network']):
                raise ValueError(REVIEW)
            continue
        if row[5] == 'unknown':
            if row[4] == 'powerInput' and quantities(record).get('powerInput'):
                raise ValueError('Disconnect the unnumbered feed before assigning numbered inputs.')
            continue
        slot, _ = connector(record, active, accessory, row[4], spec.get('number'), spec.get('interface'), row[6],
                            earlier_phone_port=earlier_phone_port)
        if original and row[4] == 'network' and slot.isdigit() and quantities(record)['network'] and active.get('portInventory'):
            before = effective_port(original, int(slot)).get('portType')
            after = effective_port(active['portInventory'], int(slot)).get('portType')
            if before and before != after:
                raise ValueError(REVIEW)
        if slot != row[5]:
            raise ValueError(REVIEW)
