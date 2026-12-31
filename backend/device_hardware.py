"""Validate reviewed optional physical hardware without rewriting historical values."""
import json

from .device_storage import RAID_MINIMUMS, STORAGE_UNITS, storage_number, storage_text
from .device_types import HARDWARE_POLICY, POWER_INPUT_TYPES, POE_TYPES, PROFILES


POWER_INPUTS = ('PoE', 'PoE+', 'PoE++', 'Passive PoE', 'DC Adapter', 'AC Mains', 'Other')
POWER_INPUTS_BY_TYPE = {
    **{key: (*POWER_INPUTS, 'Battery') if profile.get('battery') else POWER_INPUTS
       for key, profile in PROFILES.items() if 'powerInput' in profile['fields']},
    'Access Point': POWER_INPUTS,
    'Wireless LAN Controller': (*POWER_INPUTS, 'USB'),
    'IP Camera': POWER_INPUTS,
    'IP Phone': POWER_INPUTS,
}
HARDWARE_CHOICES = {
    'ipPhoneType': ('IP Phone', ('Desktop',)),
    'management': ('Switch', ('Managed', 'Unmanaged')),
    'printerConnectionMethod': ('Printer', ('USB', 'Bluetooth', 'Wi-Fi', 'Other')),
    'wifiGeneration': ('Access Point', ('802.11a/b/g', 'Wi-Fi 4', 'Wi-Fi 5', 'Wi-Fi 6', 'Wi-Fi 6E', 'Wi-Fi 7', 'Other')),
    'uplinkSpeed': ('Access Point', ('10 Mbps', '100 Mbps', '1 Gbps', '2.5 Gbps', '5 Gbps', '10 Gbps', 'Other')),
    'cameraType': ('IP Camera', ('Bullet Camera', 'Dome Camera', 'Turret Camera', 'PTZ Camera')),
    'pduType': ('PDU', ('Basic', 'Metered', 'Monitored', 'Switched', 'Other')),
    'printerType': ('Printer', ('Standard', 'Multifunction', 'Label Printer')),
    'scannerConnectionMethod': ('Scanner', ('USB', 'Bluetooth', 'Wi-Fi', 'Other')),
    'scannerType': ('Scanner', ('Flatbed', 'Sheet-fed', 'Flatbed with Feeder', 'Portable', 'Handheld', 'Other')),
    'scannerDocumentSize': ('Scanner', ('A6', 'A5', 'A4', 'A3', 'A2', 'Letter', 'Legal', 'Other')),
    'scannerAdf': ('Scanner', ('yes', 'no')),
    'scannerDuplex': ('Scanner', ('yes', 'no')),
}
HARDWARE_NUMBERS = {
    'upsRatingVA': ('UPS', False), 'upsRatingW': ('UPS', False),
    'pduCurrentRating': ('PDU', False), 'pduOutletCount': ('PDU', True),
}


PROFILE_CHOICES = {
    'modemType': ('Cable', 'DSL', 'Fibre', 'Cellular', 'Other'),
    'sensorType': ('Temperature', 'Humidity', 'Temperature And Humidity', 'Other'),
    'tapeDriveType': ('Standalone Tape Drive', 'Tape Library'),
}
PROFILE_COUNTS = {
    'tapeSlotCount': 'Number Of Tape Slots', 'cameraChannelCount': 'Number Of Camera Channels',
    'poeChannelCount': 'Number Of PoE Channels', 'powerInputCount': 'Number Of Power Inputs',
    'driveBayCount': 'Number Of Drive Bays', 'installedDriveCount': 'Number Of Installed Drives',
    'controllerCount': 'Number Of Controllers',
}
STORAGE_CHOICES = {
    'storageUnit': STORAGE_UNITS,
    'storageType': ('HDD', 'SATA HDD', 'SAS HDD', 'SATA SSD', 'SAS SSD', 'NVMe SSD', 'Other'),
    'raid': ('None', *RAID_MINIMUMS, 'Other'),
}
DOCUMENT_FIELDS = {'scannerDocumentSize', 'scannerAdf', 'scannerDuplex'}


NAS_RAID = ('JBOD', 'Synology Hybrid RAID (SHR)')
OTHER_COUNTS = {
    'powerOutlets': ('UPS Power Outlets', False), 'handsetCount': ('Number Of Handsets', True),
    'driveCount': ('Number Of Hard Drives', True), 'vmNicCount': ('Virtual Network Adapters', True),
    'vmVcpu': ('vCPU Count', False),
}


def power_inputs(kind, details):
    choices = POWER_INPUTS_BY_TYPE.get(kind, ())
    if PROFILES.get(kind, {}).get('portableWhen') and details.get('modemType') == 'Cellular':
        return (*choices, 'USB', 'Battery')
    return choices


def inactive_hardware_fields(kind, details):
    fields = set()
    if kind == 'Scanner':
        if details.get('scannerType') == 'Handheld':
            fields.update(DOCUMENT_FIELDS)
        if details.get('scannerType') == 'Flatbed with Feeder':
            fields.add('scannerAdf')
    if details.get('tapeDriveType') != 'Tape Library':
        fields.add('tapeSlotCount')
    if PROFILES.get(kind, {}).get('networkSummary') is False or (
            kind == 'Switch' and details.get('management') == 'Unmanaged'):
        fields.update(('networkCard', 'networkConnection'))
    if details.get('poeSupport') not in ('some', 'all'):
        fields.add('poeBudget')
    return fields


def hardware_count(value, label, *, zero=False):
    if isinstance(value, str) and value.isascii() and value.isdigit():
        value = int(value)
    if type(value) is not int or not (0 if zero else 1) <= value <= 9007199254740991:
        raise ValueError(f'Enter a whole number of at least {0 if zero else 1} for {label}.')
    return value


def validate_profile_fields(kind, details, older, virtual):
    """Allow unchanged historical values, but never transfer them to a different profile."""
    profile = PROFILES.get(kind, {})
    fields = profile.get('fields', ())
    if kind == 'NAS' and not virtual:
        fields = ('driveBayCount', 'installedDriveCount', 'storage', 'raid', 'storageType', 'storageUnit')
    if not virtual and kind in POWER_INPUT_TYPES:
        fields = (*fields, 'powerInputCount')
    changed = {key for key in details if not unchanged(details, older, key)}
    if {key for key in changed & inactive_hardware_fields(kind, details) if details[key] not in (None, '')}:
        raise ValueError('Clear incompatible hardware details before changing the selection.')
    for key in changed & (PROFILE_CHOICES.keys() | PROFILE_COUNTS.keys() | {'storageConnectionMethods'}):
        if virtual or key not in fields:
            raise ValueError('Choose specifications for this physical Device Type.')
        value = details[key]
        if key in PROFILE_COUNTS:
            hardware_count(value, PROFILE_COUNTS[key], zero=key == 'installedDriveCount')
        elif key == 'storageConnectionMethods':
            if (not isinstance(value, list) or not value or
                    any(item not in profile['storageMethods'] for item in value)
                    or len(set(value)) != len(value)):
                raise ValueError('Choose each Storage Connection Method once or leave it blank.')
        elif value not in PROFILE_CHOICES[key]:
            raise ValueError('Choose a listed Device Type option or leave it blank.')
    if 'storagePortGroups' in details and (
            'storagePortGroups' in changed or not unchanged(details, older, 'storageConnectionMethods')):
        if virtual or 'storagePortGroups' not in fields:
            raise ValueError('Storage Ports require a physical Drive Array or Tape Drive.')
        validate_storage_ports(details, 'controllerCount' in fields)
    if 'raid' in changed and details['raid'] in NAS_RAID and (kind != 'NAS' or virtual):
        raise ValueError('Choose a RAID Type for this Device.')
    if 'storage' not in fields:
        return
    if 'storage' in changed:
        storage_number(details['storage'], 'Storage Size')
    for key in changed & STORAGE_CHOICES.keys():
        if details[key] not in STORAGE_CHOICES[key] and not (kind == 'NAS' and key == 'raid' and details[key] in NAS_RAID):
            raise ValueError('Choose a listed storage option or leave it blank.')
    if 'driveCount' in changed:
        if 'driveCount' not in fields:
            raise ValueError('Record installed drives separately from drive bays.')
        hardware_count(details['driveCount'], 'Number Of Hard Drives')
    if (changed & {'installedDriveCount', 'driveBayCount'} and
            'installedDriveCount' in details and 'driveBayCount' in details and
            hardware_count(details['installedDriveCount'], 'Number Of Installed Drives', zero=True) >
            hardware_count(details['driveBayCount'], 'Number Of Drive Bays')):
        raise ValueError('Number Of Installed Drives cannot exceed Number Of Drive Bays.')


def validate_storage_ports(details, controllers):
    groups = details['storagePortGroups']
    methods = details.get('storageConnectionMethods') or []
    if not isinstance(groups, dict) or not isinstance(methods, list):
        raise ValueError('Review Storage Ports and their connection methods.')
    for method, rows in groups.items():
        if method not in methods or not isinstance(rows, list) or len(rows) > 100:
            raise ValueError('Keep the selected method or remove its Storage Port Groups first.')
        for row in rows:
            allowed = {'portUse', 'connector', 'ratedSpeed', 'count'}
            if controllers:
                allowed.add('countAppliesTo')
                if isinstance(row, dict) and row.get('countAppliesTo') == 'Specific Controller':
                    allowed.add('controllerLabel')
            if not isinstance(row, dict) or row.keys() - allowed:
                raise ValueError('Check the Storage Port Group and controller selection.')
            for key, choices in [('portUse', 'portUses'), ('countAppliesTo', 'countBases')]:
                if key in row and row[key] not in HARDWARE_POLICY[choices]:
                    raise ValueError('Choose a listed Storage Ports option or leave it blank.')
            for key, label in [('connector', 'Connector'), ('controllerLabel', 'Controller Label')]:
                if key in row:
                    storage_text(row[key], label)
            if 'ratedSpeed' in row:
                storage_number(row['ratedSpeed'], 'Rated Speed (Gb/s)')
            if 'count' in row:
                hardware_count(row['count'], 'Port Count')


def unchanged(details, older, key):
    # Python considers nested True, 1 and 1.0 equal. Do not exempt a changed count.
    if key == 'storagePortGroups' and key in details and key in older:
        return json.dumps(details[key], sort_keys=True) == json.dumps(older[key], sort_keys=True)
    return ((key in details, type(details.get(key)), details.get(key)) ==
            (key in older, type(older.get(key)), older.get(key)))


def preserve_hardware_history(record, previous):
    """Keep replaced Storage Ports and earlier placements in the existing Device history."""
    before = previous.get('typeDetails') or {}
    after = record.get('typeDetails') or {}
    archived = {}
    if before.get('storageConnectionMethods') and not unchanged(after, before, 'storageConnectionMethods'):
        archived['storageConnectionMethods'] = before['storageConnectionMethods']
    if before.get('storagePortGroups') and not unchanged(after, before, 'storagePortGroups'):
        archived['storagePortGroups'] = before['storagePortGroups']
    if previous.get('mountType') and previous.get('mountType') != record.get('mountType') and (
            record.get('type') in ('Scanner', 'IP Phone') or PROFILES.get(record.get('type'), {}).get('portableWhen')):
        archived['mountType'] = previous['mountType']
        for key in ('scannerType', 'ipPhoneType', 'modemType'):
            if key in before:
                archived[key] = before[key]
    if archived:
        history = previous.get('previousTypeDetails', [])
        if not isinstance(history, list):
            raise ValueError('Review the previous Device details before changing this record.')
        record['previousTypeDetails'] = [*history, {'type': previous['type'], 'details': archived}]


def validate_device_hardware(record, previous=None):
    details = record.get('typeDetails')
    if previous and previous.get('type') == record.get('type') == 'IP Phone':
        if details is not None and not isinstance(details, dict):
            raise ValueError('Check the Device details.')
        if not unchanged(details or {}, previous.get('typeDetails') or {}, 'ipPhoneType'):
            raise ValueError('Keep the recorded IP Phone classification.')
    if not isinstance(details, dict):
        return
    older = (previous or {}).get('typeDetails')
    older = older if isinstance(older, dict) else {}
    virtual = bool(record.get('isVirtual')) or record.get('type') in ('Server - Virtual', 'Virtual Machine')
    same_identity = previous is not None and record.get('type') == previous.get('type') and virtual == bool(previous.get('isVirtual'))
    kind = str(record.get('type'))
    older = older if same_identity else {}
    validate_profile_fields(kind, details, older, virtual)
    changed = {key for key in details if not unchanged(details, older, key)}
    for key, owner in (('powerOutlets', 'UPS'), ('handsetCount', 'Phone System')):
        if key in changed and (virtual or kind.casefold() != owner.casefold()):
            raise ValueError(f'{OTHER_COUNTS[key][0]} applies only to physical {owner} equipment.')
    for key in changed & OTHER_COUNTS.keys():
        label, zero = OTHER_COUNTS[key]
        if details[key] != '':
            hardware_count(details[key], label, zero=zero)
    if 'driveCount' in changed and kind == 'NAS' and not virtual:
        raise ValueError('Record Number Of Installed Drives instead of a historical drive count.')
    for key in ('serialPort', 'usbPort'):
        if key in changed and (kind != 'UPS' or virtual or type(details[key]) is not bool):
            raise ValueError('Choose Yes or No for the UPS port or leave it Not Recorded.')
    if 'networkConnection' in changed and details['networkConnection'] not in (
            '', 'Ethernet', 'Wi-Fi', 'Fibre', 'Other', 'Cellular'):
        raise ValueError('Choose a listed network connection method or leave it blank.')
    if 'networkConnection' in changed and details['networkConnection'] == 'Cellular' and (
            virtual or kind not in ('Laptop', 'Tablet')):
        raise ValueError('Cellular requires a physical Laptop or Tablet.')
    if 'poeBudget' in changed:
        if virtual or kind not in POE_TYPES or details.get('poeSupport') not in ('some', 'all'):
            raise ValueError('PoE Budget requires PoE output ports.')
        storage_number(details['poeBudget'], 'PoE Budget (W)')
    if 'powerInput' in details and not (same_identity and unchanged(details, older, 'powerInput')):
        if virtual or details['powerInput'] not in power_inputs(kind, details):
            raise ValueError('Choose a valid Power Input for this physical Device or leave it blank.')
    for key, (kind, choices) in HARDWARE_CHOICES.items():
        if key not in details or same_identity and unchanged(details, older, key):
            continue
        if virtual or record.get('type') != kind or not isinstance(details[key], str) or details[key] not in choices:
            if key == 'cameraType':
                raise ValueError('Choose a valid Camera Type for a physical IP Camera or leave it blank.')
            raise ValueError('Choose a listed option for this physical ' + kind + ' or leave it blank.')
    for key, (kind, whole) in HARDWARE_NUMBERS.items():
        if key not in details or same_identity and unchanged(details, older, key):
            continue
        if virtual or record.get('type') != kind:
            raise ValueError(key + ' applies only to physical ' + kind + ' Devices.')
        storage_number(details[key], key, whole=whole)
    if 'portCount' in details and not (same_identity and unchanged(details, older, 'portCount')):
        if record.get('type') not in POE_TYPES or virtual and record.get('type') != 'Router':
            raise ValueError('New port totals apply only to supported network equipment.')
        if details['portCount'] != '' or not virtual:
            hardware_count(details['portCount'], 'Number Of Ports')
