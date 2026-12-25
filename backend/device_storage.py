"""Validate optional inventory storage details without interpreting legacy capacity."""
import math

from .device_types import PROFILES


def storage_text(value, label, maximum=100):
    if not isinstance(value, str) or not value.strip() or len(value) > maximum or '\x00' in value:
        raise ValueError('Enter a valid ' + label)


def storage_number(value, label, *, whole=False, minimum=0):
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise ValueError('Enter a positive ' + label)
    try:
        number = float(value)
    except (ValueError, OverflowError):
        raise ValueError('Enter a positive ' + label) from None
    if not math.isfinite(number) or number <= 0 or whole and (not number.is_integer() or number > 9007199254740991):
        raise ValueError('Enter a valid positive ' + label)
    if number < minimum:
        raise ValueError(f'{label} must be at least {minimum} for the selected layout')
    return number


RAID_MINIMUMS = {'RAID 0': 2, 'RAID 1': 2, 'RAID 5': 3, 'RAID 6': 4,
                 'RAID 10': 4, 'RAID 50': 6, 'RAID 60': 8}
STORAGE_METHODS = ('', 'No RAID', 'Hardware RAID', 'ZFS', 'Other')
STORAGE_UNITS = ('GB', 'TB', 'PB')


def validate_drive_fields(entry, label, *, required=False, previous=None):
    """Validate recorded values without inventing missing historic capacities."""
    previous = previous or {}
    for key, name in (('driveType', 'Drive Type'), ('name', 'Storage Name'),
                      ('description', 'Configuration Description'), ('poolName', 'Boot Pool Name')):
        value = entry.get(key)
        if (key == 'driveType' and required) or (value not in (None, '') and value != previous.get(key)):
            storage_text(value, label + ' ' + name)
    for key, name, whole in (('driveCount', 'Drive Count', True), ('capacity', 'Capacity', False)):
        value = entry.get(key)
        if required or value not in (None, '') and value != previous.get(key):
            storage_number(value, label + ' ' + name, whole=whole)
    unit = entry.get('unit')
    if (required or unit not in (None, '') and unit != previous.get('unit')) and unit not in STORAGE_UNITS:
        raise ValueError('Choose a ' + label + ' Capacity Unit')


def validate_raid_count(entry, level, label):
    if entry.get('driveCount') in (None, ''):
        return
    storage_number(entry['driveCount'], label + ' Drive Count', whole=True,
                   minimum=RAID_MINIMUMS[level])


def legacy_storage_values(details):
    return {field: details[key] for field, key in (
        ('driveType', 'storageType'), ('capacity', 'storage'),
        ('unit', 'storageUnit'), ('driveCount', 'driveCount')) if key in details}


def validate_additional_storage(entries, before):
    if not isinstance(entries, list) or len(entries) > 100:
        raise ValueError('Enter a valid Additional Storage list')
    previous = before.get('additionalStorage')
    old = {item.get('id'): item for item in previous if isinstance(item, dict)} if isinstance(previous, list) else {}
    if 'additionalStorage' not in before and any(before.get(key) not in (None, '') for key in
            ('storageType', 'storage', 'storageUnit', 'driveCount', 'raid')):
        raid = before.get('raid')
        hardware = isinstance(raid, str) and raid in RAID_MINIMUMS
        prior = dict(legacy_storage_values(before), id='legacy-storage',
                     method='Hardware RAID' if hardware else 'No RAID' if raid == 'None' else 'Other' if raid == 'Other' else '')
        if hardware or (raid not in (None, '') and not prior['method']):
            prior['raidLevel'] = raid
        old['legacy-storage'] = prior
    seen = set()
    for index, entry in enumerate(entries, start=1):
        if not isinstance(entry, dict):
            raise ValueError('Enter valid Additional Storage')
        storage_text(entry.get('id'), 'Storage identity')
        if entry['id'] in seen:
            raise ValueError('Storage identities must be unique within the Device')
        seen.add(entry['id'])
        prior = old.get(entry['id'], {})
        if entry == prior:
            continue
        try:
            validate_drive_fields(entry, 'Additional Storage', previous=prior)
            method = entry.get('method', '')
            if method not in STORAGE_METHODS or method == 'ZFS':
                raise ValueError('Choose an Additional Storage configuration; record ZFS as a pool')
            if method == 'Hardware RAID':
                level = entry.get('raidLevel')
                if not isinstance(level, str) or level not in RAID_MINIMUMS:
                    raise ValueError('Choose a Hardware RAID level')
                if any(entry.get(key) != prior.get(key) for key in ('method', 'raidLevel', 'driveCount')):
                    validate_raid_count(entry, level, 'Hardware RAID')
        except ValueError as exc:
            raise ValueError(f"Additional Storage {index}: {exc}") from None


def validate_device_storage(record, previous=None):
    """Check newly changed details while retaining unrelated and historic values."""
    details = record.get('typeDetails')
    if not isinstance(details, dict):
        return
    before = (previous or {}).get('typeDetails')
    before = before if isinstance(before, dict) else {}
    physical = not record.get('isVirtual') and record.get('type') in ('Desktop', 'Laptop', 'Server - Physical')
    medium = details.get('storageType')
    if medium != before.get('storageType') and medium not in (None, ''):
        profile = PROFILES.get(str(record.get('type')), {})
        if not physical and (record.get('isVirtual') or (
                record.get('type') != 'NAS' and 'storageType' not in profile.get('fields', ()))):
            raise ValueError('Storage Type applies to physical Desktop, Laptop, Server, NAS, NVR and Drive Array Devices')
        storage_text(medium, 'Storage Type')
    pools, boot, additional = (details.get(key) for key in ('zfsPools', 'bootStorage', 'additionalStorage'))
    if (pools, boot, additional) == tuple(before.get(key) for key in ('zfsPools', 'bootStorage', 'additionalStorage')):
        return
    if not physical:
        if pools or boot or additional:
            raise ValueError('Structured storage applies to physical Servers, Workstations and Laptops only')
        return
    if record.get('type') == 'Laptop' and (pools or additional):
        raise ValueError('Laptops support Boot Storage only')
    if additional is not None:
        validate_additional_storage(additional, before)
    if pools is None:
        pools = []
    if not isinstance(pools, list) or len(pools) > 100:
        raise ValueError('Enter a valid ZFS Pool list')
    names, identities = set(), set()
    old_pools = {pool.get('id'): pool for pool in before.get('zfsPools', []) if isinstance(pool, dict)} if isinstance(before.get('zfsPools'), list) else {}
    layouts = {'Single': 1, 'Mirror': 2, 'RAIDZ1': 3, 'RAIDZ2': 4, 'RAIDZ3': 5}
    for pool_index, pool in enumerate(pools, start=1):
        if not isinstance(pool, dict):
            raise ValueError('Enter a valid ZFS Pool')
        storage_text(pool.get('id'), 'ZFS Pool identity')
        storage_text(pool.get('name'), f'ZFS Pool {pool_index} Name')
        name = pool['name'].strip().casefold()
        if name in names or pool['id'] in identities:
            raise ValueError(f'ZFS Pool {pool_index}: Pool names and identities must be unique within the Device')
        names.add(name); identities.add(pool['id'])
        vdevs = pool.get('vdevs')
        if not isinstance(vdevs, list) or not 1 <= len(vdevs) <= 100:
            raise ValueError('Record at least one VDEV per ZFS Pool')
        old_pool = old_pools.get(pool['id'], {})
        old_vdevs = {v.get('id'): v for v in old_pool.get('vdevs', []) if isinstance(v, dict)}
        seen = set()
        for vdev_index, vdev in enumerate(vdevs, start=1):
            if not isinstance(vdev, dict):
                raise ValueError('Enter a valid VDEV')
            storage_text(vdev.get('id'), 'VDEV identity')
            if vdev['id'] in seen:
                raise ValueError('VDEV identities must be unique within the Pool')
            seen.add(vdev['id'])
            if vdev == old_vdevs.get(vdev['id']):
                continue
            try:
                layout = vdev.get('layout')
                if not isinstance(layout, str) or layout not in layouts:
                    raise ValueError('Choose Single, Mirror or RAIDZ1/2/3 for each VDEV')
                storage_number(vdev.get('driveCount'), 'VDEV Drive Count', whole=True, minimum=layouts[layout])
                storage_number(vdev.get('capacity'), 'VDEV Capacity Per Drive')
                if vdev.get('unit') not in ('GB', 'TB'):
                    raise ValueError('Choose a VDEV Capacity Unit')
                storage_text(vdev.get('driveType'), 'VDEV Drive Type')
            except ValueError as exc:
                raise ValueError(f"VDEV {vdev_index} in ZFS Pool {pool_index}: {exc}") from None
    if boot is None:
        return
    if not isinstance(boot, dict):
        raise ValueError('Enter valid Boot Storage')
    if boot.get('source') == 'pool':
        if boot.get('poolId') not in identities:
            raise ValueError('Choose an existing recorded ZFS Pool for Boot Storage')
        if set(boot) - {'source', 'poolId'}:
            raise ValueError('A linked Boot Pool must not duplicate independent boot drives')
    elif boot.get('source') == 'independent':
        if boot != before.get('bootStorage'):
            prior = before.get('bootStorage')
            prior = prior if isinstance(prior, dict) else {}
            if not prior and record.get('type') == 'Laptop' and boot.get('capacityMeaning') == 'recorded':
                prior = legacy_storage_values(before)
            method = boot.get('method', '')
            meaning = boot.get('capacityMeaning')
            if method not in STORAGE_METHODS or meaning not in (None, 'perDrive', 'recorded'):
                raise ValueError('Choose a Boot Storage configuration and capacity meaning')
            legacy = 'method' not in boot and meaning is None
            validate_drive_fields(boot, 'Boot Storage', required=legacy and not prior, previous=prior)
            configuration = boot.get('configuration')
            if method == 'Hardware RAID':
                if configuration not in ('RAID 0', 'RAID 1'):
                    raise ValueError('Choose RAID 0 or RAID 1 for Boot Storage')
                if any(boot.get(key) != prior.get(key) for key in ('method', 'configuration', 'driveCount')):
                    validate_raid_count(boot, configuration, 'Boot Hardware RAID')
            elif method == 'ZFS':
                if configuration not in ('Single', 'Mirror'):
                    raise ValueError('Choose Single or Mirror for ZFS Boot Storage')
                storage_text(boot.get('poolName'), 'Boot Pool Name')
            elif not method and ((legacy and not prior) or configuration not in (None, '')):
                if configuration not in ('Single', 'Mirror', 'Other'):
                    raise ValueError('Choose a recorded Boot Configuration')
            if (configuration == 'Mirror' and boot.get('driveCount') not in (None, '') and
                    any(boot.get(key) != prior.get(key) for key in ('method', 'configuration', 'driveCount'))):
                storage_number(boot['driveCount'], 'Boot Drive Count', whole=True, minimum=2)
    else:
        raise ValueError('Choose independent boot drives or an existing ZFS Pool')
