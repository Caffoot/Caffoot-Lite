"""Validate reviewed optional physical hardware without rewriting historical values."""
from .connected_device_types import IP_CAMERA, NETWORK_VIDEO_RECORDER, POE_INJECTOR, TAPE_DRIVE
from .device_storage import storage_number
from .power_connections import EQUIPMENT_TYPES, number_of_power_inputs


HARDWARE_CHOICES = {
    'wifiGeneration': ('Access Point', ('802.11a/b/g', 'Wi-Fi 4', 'Wi-Fi 5', 'Wi-Fi 6', 'Wi-Fi 6E', 'Wi-Fi 7', 'Other')),
    'uplinkSpeed': ('Access Point', ('10 Mbps', '100 Mbps', '1 Gbps', '2.5 Gbps', '5 Gbps', '10 Gbps', 'Other')),
    'powerInput': ('Access Point', ('PoE', 'PoE+', 'PoE++', 'Passive PoE', 'DC Adapter', 'AC Mains', 'Other')),
    'printerType': ('Printer', ('Standard', 'Multifunction')),
    'tapeDriveType': (TAPE_DRIVE, ('Standalone Tape Drive', 'Tape Library')),
    'pduType': ('PDU', ('Basic', 'Metered', 'Monitored', 'Switched', 'Other')),
    'scannerType': ('Scanner', ('Flatbed', 'Sheet-fed', 'Flatbed with Feeder', 'Portable', 'Other')),
    'scannerDocumentSize': ('Scanner', ('A6', 'A5', 'A4', 'A3', 'A2', 'Letter', 'Legal', 'Other')),
    'scannerAdf': ('Scanner', ('yes', 'no')),
    'scannerDuplex': ('Scanner', ('yes', 'no')),
}
HARDWARE_NUMBERS = {
    'upsRatingVA': ('UPS', False), 'upsRatingW': ('UPS', False),
    'pduCurrentRating': ('PDU', False), 'pduOutletCount': ('PDU', True),
}
CAMERA_TYPES = ('Dome', 'Bullet', 'Turret', 'PTZ', 'Other')
GRAPHICAL_PORT_TYPES = frozenset(('Switch', 'Layer 3 Switch', 'Router', 'Firewall', NETWORK_VIDEO_RECORDER, IP_CAMERA))
CONNECTED_CHANNEL_FIELDS = {
    NETWORK_VIDEO_RECORDER: ('cameraChannelCount', 'Camera Channels'),
    POE_INJECTOR: ('poeChannelCount', 'PoE Channels'),
}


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
    for key, (kind, choices) in HARDWARE_CHOICES.items():
        if key not in details or same_identity and unchanged(details, older, key):
            continue
        if virtual or record.get('type') != kind or not isinstance(details[key], str) or details[key] not in choices:
            label = {'printerType': 'Printer Type', 'tapeDriveType': 'Tape Drive Type'}.get(
                key, 'physical ' + kind + ' ' + key)
            raise ValueError('Choose a valid ' + label + ', or remove the field.')
    for key, (kind, whole) in HARDWARE_NUMBERS.items():
        if key not in details or same_identity and unchanged(details, older, key):
            continue
        if virtual or record.get('type') != kind:
            raise ValueError(key + ' applies only to physical ' + kind + ' Devices.')
        storage_number(details[key], key, whole=whole)
    if 'tapeSlotCount' in details and not (same_identity and unchanged(details, older, 'tapeSlotCount')
            and unchanged(details, older, 'tapeDriveType')):
        if virtual or record.get('type') != TAPE_DRIVE or details.get('tapeDriveType') != 'Tape Library':
            raise ValueError('Clear Number Of Tape Slots or select Tape Library.')
        slots = details['tapeSlotCount']
        if isinstance(slots, str) and slots.isascii() and slots.isdecimal() and len(slots) <= 16:
            slots = int(slots)
        if type(slots) is not int or not 0 < slots <= 9007199254740991:
            raise ValueError('Enter a positive whole Number Of Tape Slots, or leave it blank.')
    if 'powerInputCount' in details and not (same_identity and unchanged(details, older, 'powerInputCount')):
        if virtual or record.get('type') not in EQUIPMENT_TYPES:
            raise ValueError('Number Of Power Inputs applies only to eligible physical Devices.')
        if number_of_power_inputs(record) is None:
            raise ValueError('Enter a positive whole number of Power Inputs, or leave it blank.')
    if record.get('type') == IP_CAMERA and 'cameraType' in details and not (
            same_identity and unchanged(details, older, 'cameraType')):
        if virtual or details['cameraType'] not in CAMERA_TYPES:
            raise ValueError('Choose a valid Camera Type or leave it blank.')
    connected = CONNECTED_CHANNEL_FIELDS.get(record.get('type'))
    if connected is not None:
        key, label = connected
        if key in details and not (same_identity and unchanged(details, older, key)):
            value = details[key]
            if isinstance(value, str) and value.isascii() and value.isdecimal() and len(value) <= 16:
                value = int(value)
            if virtual or type(value) is not int or not 0 < value <= 9007199254740991:
                raise ValueError('Enter a positive whole number of ' + label + ', or leave it blank.')
    if 'portCount' in details and not (same_identity and unchanged(details,older,'portCount')) and (record.get('type') not in GRAPHICAL_PORT_TYPES or virtual and record.get('type') != 'Router'):
        raise ValueError('New port totals apply only to supported network equipment.')
    if not virtual and record.get('type') in GRAPHICAL_PORT_TYPES and 'portCount' in details:
        if same_identity and unchanged(details, older, 'portCount'):
            return
        value = details['portCount']
        if isinstance(value, str) and value.isascii() and value.isdigit():
            value = int(value)
        if type(value) is not int or not 0 < value <= 9007199254740991:
            raise ValueError('Number of Ports must be a positive safe whole number, or left Not Recorded.')
