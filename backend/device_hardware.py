"""Validate reviewed optional physical hardware without rewriting historical values."""
from .device_storage import STORAGE_UNITS, storage_number
from .device_types import POE_TYPES, PROFILES


POWER_INPUTS = ('PoE', 'PoE+', 'PoE++', 'Passive PoE', 'DC Adapter', 'AC Mains', 'Other')
POWER_INPUTS_BY_TYPE = {
    **{key: (*POWER_INPUTS, 'Battery') if profile.get('battery') else POWER_INPUTS
       for key, profile in PROFILES.items() if 'powerInput' in profile['fields']},
    'Access Point': POWER_INPUTS,
    'IP Camera': POWER_INPUTS,
    'IP Phone': (*POWER_INPUTS, 'Battery'),
}
HARDWARE_CHOICES = {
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
    'raid': ('None', 'RAID 0', 'RAID 1', 'RAID 5', 'RAID 6', 'RAID 10', 'Other'),
}
DOCUMENT_FIELDS = {'scannerDocumentSize', 'scannerAdf', 'scannerDuplex'}


def inactive_hardware_fields(details):
    fields = set(DOCUMENT_FIELDS) if details.get('scannerType') == 'Handheld' else {'scannerConnectionMethod'}
    if details.get('tapeDriveType') != 'Tape Library':
        fields.add('tapeSlotCount')
    return fields


def hardware_count(value, label, *, zero=False):
    if isinstance(value, str) and value.isascii() and value.isdigit():
        value = int(value)
    if type(value) is not int or not (0 if zero else 1) <= value <= 9007199254740991:
        raise ValueError(f'Enter a whole number of at least {0 if zero else 1} for {label}.')
    return value


def validate_profile_fields(kind, details, older, virtual):
    """Allow unchanged historical values, but never transfer them to a different profile."""
    fields = PROFILES.get(kind, {}).get('fields', ())
    changed = {key for key in details if not unchanged(details, older, key)}
    if changed & inactive_hardware_fields(details):
        raise ValueError('Review the Scanner Type or Tape Drive Type and clear incompatible details.')
    for key in changed & (PROFILE_CHOICES.keys() | PROFILE_COUNTS.keys() | {'storageConnectionMethods'}):
        if virtual or key not in fields:
            raise ValueError('Choose specifications for this physical Device Type.')
        value = details[key]
        if key in PROFILE_COUNTS:
            hardware_count(value, PROFILE_COUNTS[key], zero=key == 'installedDriveCount')
        elif key == 'storageConnectionMethods':
            if (not isinstance(value, list) or not value or
                    any(item not in ('Fibre Channel', 'iSCSI', 'SAS', 'Other') for item in value)
                    or len(set(value)) != len(value)):
                raise ValueError('Choose each Storage Connection Method once or leave it blank.')
        elif value not in PROFILE_CHOICES[key]:
            raise ValueError('Choose a listed Device Type option or leave it blank.')
    if 'storage' not in fields:
        return
    if 'storage' in changed:
        storage_number(details['storage'], 'Storage Size')
    for key in changed & STORAGE_CHOICES.keys():
        if details[key] not in STORAGE_CHOICES[key]:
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


def unchanged(details, older, key):
    return ((key in details, type(details.get(key)), details.get(key)) ==
            (key in older, type(older.get(key)), older.get(key)))


def validate_device_hardware(record, previous=None):
    details = record.get('typeDetails')
    if not isinstance(details, dict):
        return
    older = (previous or {}).get('typeDetails')
    older = older if isinstance(older, dict) else {}
    virtual = bool(record.get('isVirtual')) or record.get('type') in ('Server - Virtual', 'Virtual Machine')
    same_identity = previous is not None and record.get('type') == previous.get('type') and virtual == bool(previous.get('isVirtual'))
    validate_profile_fields(str(record.get('type')), details, older if same_identity else {}, virtual)
    if 'powerInput' in details and not (same_identity and unchanged(details, older, 'powerInput')):
        if virtual or details['powerInput'] not in POWER_INPUTS_BY_TYPE.get(str(record.get('type')), ()):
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
        if not virtual:
            hardware_count(details['portCount'], 'Number Of Ports')
