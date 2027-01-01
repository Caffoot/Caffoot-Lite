"""Allocate stable Device-local sockets without expanding large declared quantities."""
import copy
import json
import re
from datetime import datetime, timezone
from decimal import Decimal
from functools import lru_cache
from pathlib import Path

from .advanced_inventory_storage import active_records
from .device_types import display_type, POWER_INPUT_TYPES

MAX_NUMBER = 9007199254740991
NAMESPACES = ('network', 'powerOutput', 'powerInput')
NETWORK_FIELDS = ('portType', 'maxSpeed', 'poe', 'label')



def quantity(value):
    """Use the validated Device quantity, never a client-supplied allocation limit."""
    if isinstance(value, str) and re.fullmatch('[0-9]{1,16}', value):
        value = int(value)
    return value if type(value) is int and 0 < value <= MAX_NUMBER else 0


def quantities(record):
    details = record.get('typeDetails') or {}
    kind = record.get('type')
    injector = kind == '__caffoot_builtin_poe_injector__'
    output = {'UPS': 'powerOutlets', 'PDU': 'pduOutletCount'}.get(kind)
    return {
        'network': quantity(details.get('poeChannelCount' if injector else 'portCount'))
        if kind in ('Switch', 'Layer 3 Switch', 'Router', 'Firewall') or injector else 0,
        'powerOutput': quantity(details.get('poeChannelCount' if injector else output)),
        'powerInput': quantity(details.get('powerInputCount')) if kind in POWER_INPUT_TYPES else 0,
    }


def size(space):
    return sum(run['length'] for run in space['allocated'])


def endpoint(space, number):
    if type(number) is int:
        for run in space['allocated']:
            offset = number - run['first']
            if 0 <= offset < run['length']:
                return run['ordinal'] + offset
    raise ValueError('Choose an available numbered connector on this Device.')


def display_number(space, ordinal):
    for run in space['allocated']:
        offset = ordinal - run['ordinal']
        if 0 <= offset < run['length']:
            return run['first'] + offset
    raise ValueError('Review mapped ports before reducing the declared quantity.')


def resize(space, total):
    """Trim only the tail. Regrowth never returns a retired identity."""
    old = size(space)
    if old < total:
        length = total - old
        first = space['nextOrdinal']
        if first + length > MAX_NUMBER:
            raise ValueError('The Device has no remaining connector identities.')
        runs = space['allocated']
        if runs and runs[-1]['ordinal'] + runs[-1]['length'] == first:
            runs[-1]['length'] += length
        else:
            runs.append({'first': old + 1, 'length': length, 'ordinal': first})
        space['nextOrdinal'] += length
    while old > total:
        run = space['allocated'][-1]
        removed = min(old - total, run['length'])
        run['length'] -= removed
        space['retired'].append({'ordinal': run['ordinal'] + run['length'], 'length': removed})
        if not run['length']:
            space['allocated'].pop()
        old -= removed


@lru_cache(maxsize=1)
def ordered_models():
    resource = Path(__file__).resolve().parents[1] / 'interface' / 'device-model-facts.json'
    library = json.loads(resource.read_text(encoding='utf-8'))
    if library['version'] != 1:
        raise ValueError('Unsupported Device model facts.')
    return library['sha256'], {(row['t'], row['m'], row['v']): row for row in library['rows']
                               if row['status'] == 'Verified' and row.get('g')}


def original_model(record, settings):
    """Match the recorded built-in identity before using any physical evidence."""
    identity = (record.get('type'), record.get('manufacturer'), record.get('model'))
    kind, maker, model = identity
    if not all(isinstance(part, str) and part for part in identity):
        raise ValueError('Choose the exact manufacturer and model.')
    revision, models = ordered_models()
    row = models.get((display_type(kind), maker, model))
    prefs = settings.get('hardwareSeedPreferences', {})
    key = json.dumps(identity, ensure_ascii=False, separators=(',', ':'))
    for pref in (prefs.get('maker:' + maker.lower(), {}), prefs.get('model:' + key, {})):
        if pref.get('hidden') or pref.get('label'):
            raise ValueError('Check the original built-in model before adopting port details.')
    if any(item.get('type') == kind and (item.get('manufacturer') or '').casefold() == maker.casefold()
           and (item.get('model') or '').casefold() == model.casefold()
           for item in settings.get('hardwareCatalogue', [])):
        raise ValueError('A local model cannot establish a numbered port layout.')
    return row, revision, identity


def baseline(record, state, mode, total, groups):
    """Store only explicitly adopted, ordered evidence. Unknown values have no default."""
    result = {'mode': mode, 'mount': record.get('mountType'), 'runs': [], 'labels': {}}
    if mode == 'manual':
        return result
    if groups:
        raise ValueError('Keep quantity-only Port Groups separate from model defaults.')
    if mode == 'copper':
        if (record.get('type') != 'Switch' or record.get('model') or
                (record.get('typeDetails') or {}).get('networkConnection') == 'Fibre'):
            raise ValueError('The removable RJ45 suggestion applies only to an ordinary new Switch.')
        result['runs'].append({'first': 1, 'length': total, 'portType': 'RJ45'})
        return result
    if mode != 'model':
        raise ValueError('Choose a supported port baseline.')
    row, revision, identity = original_model(record, state)
    if (not row or not (row.get('order') or row.get('slots'))
            or quantity(row['f'].get('portCount')) != total or sum(item[0] for item in row['g']) != total):
        raise ValueError('Check the confirmed model and its complete port count.')
    result.update(identity=list(identity), revision=revision, reference=row['e'])
    groups = [row['g'][i] for i in row.get('bankOrder', range(len(row['g'])))]
    first = 1
    for count, connector, speed in groups:
        run = {'first': first, 'length': count}
        if connector:
            run['portType'] = connector
        if speed:
            run['maxSpeed'] = f'{speed * 1000:g} Mb/s' if speed < 1 else f'{speed:g} Gb/s'
        result['runs'].append(run)
        first += count
    result['labels'] = dict(row.get('slots', {}))
    return result


def baseline_port(source, number):
    """Read the adopted defaults at a display position before applying exceptions."""
    values = {}
    for run in source['runs']:
        if run['first'] <= number < run['first'] + run['length']:
            values.update({k: run[k] for k in NETWORK_FIELDS if k in run})
            break
    if str(number) in source['labels']:
        values['label'] = source['labels'][str(number)]
    return values


def effective_port(inventory, ordinal):
    """Resolve one endpoint. A null field masks a default and absence inherits it."""
    space = inventory['network']
    values = baseline_port(inventory['baseline'], display_number(space, ordinal))
    values.update(space['overrides'].get(str(ordinal), {}))
    return values


def changes(value, allowed):
    if not isinstance(value, dict) or not value.keys() <= set(allowed):
        raise ValueError('Review the numbered connector changes.')
    return value


def sparse(value):
    if not isinstance(value, dict) or len(value) > 20000:
        raise ValueError('Review the list of selected ports.')
    return value.items()


def update_overrides(inventory, kind, submitted):
    space = inventory[kind]
    for number, patch in sparse(submitted):
        if not isinstance(number, str) or str(quantity(number)) != number:
            raise ValueError('Choose a valid connector number.')
        key = str(endpoint(space, quantity(number)))
        defaults = baseline_port(inventory['baseline'], int(number)) if kind == 'network' else {}
        values = space['overrides'].setdefault(key, {})
        for field, value in changes(patch, NETWORK_FIELDS if kind == 'network' else ('label',)).items():
            if value == {'reset': True} and type(value.get('reset')) is bool:
                values.pop(field, None)
                continue
            if value is not None and (not isinstance(value, str) or not value.strip() or value != value.strip()
                                      or len(value) > 100 or not value.isprintable()):
                raise ValueError('Enter a valid port specification or mark it unknown.')
            if value is not None and value == defaults.get(field):
                values.pop(field, None)
            else:
                values[field] = value
        if not values:
            space['overrides'].pop(key)


def map_members(inventory, submitted, refs, groups):
    space = inventory['network']
    members = inventory['groups']
    for supplied, numbers in sparse(submitted):
        if supplied not in refs or not isinstance(numbers, list) or len(numbers) > 20000:
            raise ValueError('Choose an existing group and its numbered ports.')
        key = refs[supplied]
        if numbers:
            members[key] = [endpoint(space, n) for n in numbers]
        else:
            members.pop(key, None)
    indexed = {row['id']: row for row in groups}
    used = set()
    for key, ordinals in members.items():
        if key not in indexed:
            raise ValueError('Remove the numbered membership before deleting the group.')
        group = indexed[key]
        for ordinal in ordinals:
            if ordinal in used:
                raise ValueError('A port can belong to only one mapped group.')
            used.add(ordinal)
            effective = effective_port(inventory, ordinal)
            if any(group.get(field) and not same_specification(field, group[field], effective.get(field)) for field in ('portType', 'maxSpeed')):
                raise ValueError('Resolve the port and group specification difference before mapping.')
        group['count'] = len(ordinals)
        for field in ('portType', 'maxSpeed'):
            group.pop(field, None)


def same_specification(field, previous, current):
    if previous == current:
        return True
    if not previous or not current:
        return False
    if field == 'portType':
        return previous.strip().casefold() == current.strip().casefold()

    def rate(value):
        match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*([kKMGT])(?:b/s|bps|bit/s)', value.strip())
        return Decimal(match[1]) * 1000 ** 'KMGT'.index(match[2].upper()) if match else None

    return rate(previous) is not None and rate(previous) == rate(current)


def map_interfaces(inventory, submitted, refs, interfaces, wans, actor, saved):
    space = inventory['network']
    bindings = inventory['bindings']
    media = inventory.setdefault('media', {})
    bound_wans = {row['interfaceId'] for row in wans}
    for supplied, number in sparse(submitted.get('bindings', {})):
        if supplied not in refs:
            raise ValueError('Choose a named physical interface.')
        identity = refs[supplied]
        medium = None
        if isinstance(number, dict):
            changes(number, ('number', 'medium'))
            medium, number = number.get('medium'), number.get('number')
            if not isinstance(medium, str) or not medium or number is None:
                raise ValueError('Choose one connector in the shared socket pair.')
        if identity in bindings and identity in bound_wans and (
                number is None or bindings[identity] != endpoint(space, number) or media.get(identity) != medium):
            raise ValueError('Review the WAN connection before changing its mapped port.')
        if medium:
            media[identity] = medium
        else:
            media.pop(identity, None)
        if number is None:
            bindings.pop(identity, None)
        else:
            bindings[identity] = endpoint(space, number)
    if len(set(bindings.values())) != len(bindings):
        raise ValueError('A numbered port can have only one physical interface.')
    indexed = {row['id']: row for row in interfaces}
    resolutions = dict(sparse(submitted.get('resolve', {})))
    for identity, ordinal in bindings.items():
        row = indexed.get(identity)
        if not row or not row.get('name') or 'adapterNumber' in row:
            raise ValueError('Unmap the named physical interface before removing it.')
        group = row.get('portGroupId')
        if group and ordinal not in inventory['groups'].get(group, []):
            raise ValueError('Review the existing group before mapping this interface.')
        effective = effective_port(inventory, ordinal)
        alternatives = (effective.get('portType') or '').split(' / ')
        if identity in media:
            if len(alternatives) < 2 or media.get(identity) not in alternatives:
                raise ValueError('Choose one connector in the shared socket pair.')
            effective['portType'] = media[identity]
        previous = {k: row[k] for k in ('portType', 'maxSpeed') if k in row}
        conflict = any(not same_specification(k, value, effective.get(k)) for k, value in previous.items())
        if conflict:
            # Only a conflict on the same historical link can be explicitly resolved.
            if (saved.get('bindings', {}).get(identity) != ordinal
                    or saved.get('media', {}).get(identity) != media.get(identity)
                    or resolutions.pop(identity, None) != 'usePort' or actor is None):
                raise ValueError('Review the recorded interface and port specifications before mapping.')
            inventory['history'].append({'interfaceId': identity, 'ordinal': ordinal, 'previous': previous,
                                         'resolution': 'usePort', 'actor': actor,
                                         'date': datetime.now(timezone.utc).isoformat()})
        for key in previous:
            row.pop(key)
    if resolutions:
        raise ValueError('Choose a current port conflict to resolve.')


def validate_version(inventory):
    if (not isinstance(inventory, dict) or type(inventory.get('version')) is not int
            or inventory['version'] != 1):
        raise ValueError('Unsupported port inventory version. Reopen this Device with a compatible application.')


def keep_inventory(record, old):
    """An older request cannot discard a map or change its quantities."""
    if 'portInventory' not in old:
        return
    inventory = old['portInventory']
    validate_version(inventory)
    if any(size(inventory[key]) != count for key, count in quantities(record).items()):
        raise ValueError('Review numbered ports before changing the recorded quantities.')


def apply_inventory(record, old, submitted, result, group_refs, interface_refs, actor, state, creating):
    previous = old.get('portInventory')
    if 'portInventory' in old:
        validate_version(previous)
    if 'portInventory' not in submitted:
        if previous is None:
            return
        keep_inventory(record, old)
        patch = {}
    else:
        patch = submitted['portInventory']
        validate_version(patch)
        changes(patch, ('version', 'adopt', 'copyFrom', 'copyGroups', 'overrides', 'groups', 'bindings', 'resolve'))
    # Resolve against the saved specification even if a request omits or replaces it.
    existing = {row['id']: row for row in old.get('networkInterfaces', [])}
    saved_bindings = (previous or {}).get('bindings', {})
    binding_changes = dict(sparse(patch.get('bindings', {})))
    for row in result.get('networkInterfaces', []):
        identity = row['id']
        if identity in existing and binding_changes.get(identity, saved_bindings.get(identity)) is not None:
            for key in ('portType', 'maxSpeed'):
                if key in existing[identity]:
                    row[key] = existing[identity][key]
    if 'copyGroups' in patch and 'copyFrom' not in patch:
        raise ValueError('Choose a source Device before copying groups.')
    totals = quantities(record)
    if record.get('isVirtual') or record.get('type') == 'Server - Virtual':
        raise ValueError('Numbered physical ports require a physical Device.')
    if 'copyFrom' in patch:
        if not creating or not isinstance(patch['copyFrom'], str) or 'adopt' in patch:
            raise ValueError('Choose a source Device for a new copy.')
        previous = copy_inventory(state, patch, record, result, totals, group_refs)
    if previous and previous['baseline'].get('identity') and previous['baseline']['identity'] != [
            record.get(key) for key in ('type', 'manufacturer', 'model')]:
        raise ValueError('Keep the original model for the adopted port layout.')
    if not previous and not any(totals.values()):
        raise ValueError('Record a connector quantity before numbering ports.')
    inventory = copy.deepcopy(previous) if previous else {
        'version': 1, 'groups': {}, 'bindings': {}, 'history': [],
        **{k: {'nextOrdinal': 1, 'allocated': [], 'retired': [], 'overrides': {}} for k in NAMESPACES}}
    for key, count in totals.items():
        space = inventory[key]
        resize(space, count)
        for ordinal in space['overrides']:
            display_number(space, int(ordinal))
    if previous is None:
        mode = patch.get('adopt', 'manual')
        if mode == 'copper' and not creating:
            raise ValueError('Choose the connector type explicitly on an existing Switch.')
        mapped = {group_refs.get(key) for key, numbers in sparse(patch.get('groups', {})) if numbers}
        unresolved = old.get('portGroups') or [group for group in result.get('portGroups', []) if group['id'] not in mapped]
        inventory['baseline'] = baseline(record, state, mode, totals['network'], unresolved)
    elif 'adopt' in patch:
        raise ValueError('Keep the saved baseline and review individual port differences.')
    for kind, values in changes(patch.get('overrides', {}), NAMESPACES).items():
        update_overrides(inventory, kind, values)
    if previous:
        for ordinal in previous['bindings'].values():
            before, after = effective_port(previous, ordinal), effective_port(inventory, ordinal)
            if before.get('portType') != after.get('portType'):
                raise ValueError('Unmap the interface before changing its connector.')
    if previous and not creating:
        changes_by_group = dict(sparse(patch.get('groups', {})))
        incoming = {row['id']: row for row in result.get('portGroups', [])}
        for identity, members in previous['groups'].items():
            if identity not in incoming or (identity not in changes_by_group and
                                            incoming[identity].get('count') != len(members)):
                raise ValueError('Review the mapped group membership before changing the count.')
    map_members(inventory, patch.get('groups', {}), group_refs, result.get('portGroups', []))
    map_interfaces(inventory, patch, interface_refs, result.get('networkInterfaces', []),
                   old.get('wanConnections', []) + result.get('wanConnections', []), actor, previous or {})
    result['portInventory'] = inventory


def copy_inventory(state, patch, record, result, totals, group_refs):
    """Translate eligible specifications through display positions onto fresh child IDs."""
    source_id = patch['copyFrom']
    source = next((item for item in state['devices'] if item['id'] == source_id), None)
    active = active_records(state, 'devices').get(source_id, {})
    original = active.get('portInventory')
    if (not source or source['type'] != record['type'] or source_id == record['id'] or not original
            or quantities(source) != totals):
        raise ValueError('Review the source Device and port quantities before copying.')
    validate_version(original)
    copied = {'version': 1, 'baseline': copy.deepcopy(original['baseline']),
              'groups': {}, 'bindings': {}, 'history': []}
    for key in NAMESPACES:
        space = {'nextOrdinal': 1, 'allocated': [], 'retired': [], 'overrides': {}}
        resize(space, totals[key])
        for ordinal, values in original[key]['overrides'].items():
            number = display_number(original[key], int(ordinal))
            space['overrides'][str(number)] = copy.deepcopy(values)
        copied[key] = space
    before = {row['id']: row for row in active.get('portGroups', [])}
    after = {row['id']: row for row in result.get('portGroups', [])}
    mapping = dict(sparse(patch.get('copyGroups', {})))
    if set(mapping) != set(original['groups']):
        raise ValueError('Retain the numbered Port Groups on the copy.')
    for identity, temporary in mapping.items():
        new_id = group_refs.get(temporary) if isinstance(temporary, str) else None
        if new_id not in after or new_id in copied['groups'] or identity not in before:
            raise ValueError('Choose a distinct new identity for each copied Port Group.')
        if dict(before[identity], id=new_id) != after[new_id]:
            raise ValueError('Review the copied Port Group specifications.')
        copied['groups'][new_id] = [display_number(original['network'], value)
                                    for value in original['groups'][identity]]
    return copied
