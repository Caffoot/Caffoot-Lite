"""Read the same physical Device Type profiles as the shared editor."""
import json
from pathlib import Path

HARDWARE_POLICY = json.loads((Path(__file__).resolve().parents[1] / 'interface' /
                              'device-type-profiles.json').read_text(encoding='utf-8'))
PROFILES = HARDWARE_POLICY['profiles']
POWER_INPUT_TYPES = {'Switch', 'Layer 3 Switch', 'Router', 'Firewall', 'Server - Physical', 'NAS',
                     'Access Point', 'Wireless LAN Controller', 'PDU', 'UPS', 'IP Camera',
                     '__caffoot_builtin_nvr__', '__caffoot_builtin_poe_injector__'}
IP_DEVICE_TYPES = ('IP Camera', 'IP Phone')
TYPE_LABELS = {'Server - Physical': 'Server', 'Desktop': 'Workstation PC',
               'Server - Virtual': 'Virtual Machine',
               **{key: profile['label'] for key, profile in PROFILES.items()}}
MANUAL_COLLISIONS = {label.casefold() for label in TYPE_LABELS.values()} - {'virtual machine'}
POE_TYPES = set(HARDWARE_POLICY['poeTypes']) | {
    key for key, profile in PROFILES.items() if 'poeSupport' in profile['fields']}
PORT_GROUP_TYPES = POE_TYPES | {key for key, profile in PROFILES.items() if profile.get('portGroups')}


# Creation and duplication use the same equipment groups and historical service names.
TYPE_GROUPS = {'switch': 'switch',
 'router': 'router',
 'firewall': 'network',
 'print servers': 'network',
 'printer': 'printer',
 'scanner': 'scanner',
 'desktop': 'computer',
 'laptop': 'computer',
 'tablet': 'computer',
 'server': 'server',
 'server - virtual': 'server',
 'server - physical': 'server',
 'physical server': 'server',
 'virtual server': 'server',
 'pdu': 'pdu',
 'nas': 'nas',
 'phone system': 'phone',
 'ups': 'ups',
 'tape drive': 'tape',
 'access point': 'ap',
 'ap': 'ap',
 'print server': 'network',
 'wireless access point': 'ap',
 'wireless lan controller': 'network',
 'layer 3 switch': 'network'}
LEGACY_SERVICES = frozenset(['SwanServer', 'SQLServer', 'TMSServer', 'printserver', 'keriserver', 'ActiveDirectory', 'AntivirusSoftware', 'DNS', 'DHCP', 'ExchangeServer', 'BackupSoftware', 'PlanetDB', 'SystemsDatabaseBackEndTables', 'PDASystem'])


def display_type(name):
    if name in TYPE_LABELS:
        return TYPE_LABELS[name]
    return name + ' (Manually Added)' if name.casefold() in MANUAL_COLLISIONS else name


def device_type_references(device):
    yield device.get('type')
    history = device.get('previousTypeDetails')
    if isinstance(history, list):
        for snapshot in history:
            if isinstance(snapshot, dict):
                yield snapshot.get('type')


def type_references(settings):
    """Inspect only associations with a Device Type, never Notes or unrelated text."""
    for key in ('deviceTypes', 'deviceTypeGraphics'):
        values = settings.get(key)
        if isinstance(values, (list, dict)):
            yield from values
    for key in ('hardwareCatalogue', 'installedSoftware'):
        entries = settings.get(key)
        if isinstance(entries, list):
            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                if key == 'hardwareCatalogue':
                    yield entry.get('type')
                elif isinstance(entry.get('deviceTypes'), list):
                    yield from entry['deviceTypes']
    preferences = settings.get('hardwareSeedPreferences')
    if isinstance(preferences, dict):
        for key in preferences:
            if key.startswith('model:'):
                try:
                    model = json.loads(key[6:])
                except json.JSONDecodeError:
                    # Only structured model keys identify a Device Type.
                    continue
                if isinstance(model, list) and model:
                    yield model[0]
    exclusions = settings.get('softwareTypeExclusions')
    if isinstance(exclusions, dict):
        for excluded in exclusions.values():
            if isinstance(excluded, list):
                yield from excluded


def check_type_claims(references, registered=()):
    """Only an exact, already registered key can be used as a built-in reference."""
    for name in references:
        if isinstance(name, str) and name.strip().casefold() in PROFILES and name not in registered:
            raise ValueError('A reserved Device Type identifier is already in use. '
                             'Review the original Device Types and their associations before continuing.')
