"""Read installed application choices without exposing the Device record."""
import json
from pathlib import Path
import re


OTHER_SOFTWARE_KEY = 'other'
OTHER_SOFTWARE_LABEL = 'Other / Not Listed'
SOFTWARE_CATALOGUE = Path(__file__).resolve().parent.parent / 'interface' / 'installed-software-catalogue.json'


def catalogue_identity(label, software):
    """Match the browser's permanent software keys, including punctuation variants."""
    name = label.strip().lower()
    normalised = re.sub(r'[^a-z0-9]+', '_', name).strip('_')
    return 'catalogSoftware_' + normalised if software and normalised else name


# The packaged file is fixed for the lifetime of this application version.
CATALOGUE = json.loads(SOFTWARE_CATALOGUE.read_text(encoding='utf-8'))
SOFTWARE = {catalogue_identity(row['name'], True): row for row in CATALOGUE['suggestions']}
SERVICES = {row['key']: row for row in CATALOGUE['serverServices']}


def available_defaults(configured, software):
    """An archived local choice still owns its name and key."""
    keys = {entry.get('key') for entry in configured}
    names = {catalogue_identity(entry.get('label') or '', software) for entry in configured}
    defaults = SOFTWARE if software else SERVICES
    field = 'name' if software else 'label'
    return {key: row for key, row in defaults.items()
            if key not in keys and catalogue_identity(row[field], software) not in names}


def ticket_software_choices(connection, equipment_id):
    """Match the Device Details inventory flags, including older saved records."""
    record = json.loads(connection.execute(
        'SELECT record_json FROM inventory_devices WHERE id=?', (equipment_id,),
    ).fetchone()[0])
    if record.get('type') not in ('Laptop', 'Desktop'):
        return []
    choices = _recorded_choices(connection, record, include_orphans=True)
    choices.append({'key': OTHER_SOFTWARE_KEY, 'label': OTHER_SOFTWARE_LABEL})
    return choices


def employee_installed_software(connection, record):
    """Return recorded names only for an already-authorised employee Device."""
    if record.get('type') not in ('Laptop', 'Desktop'):
        return []
    return list(dict.fromkeys(
        choice['label'] for choice in _recorded_choices(connection, record, include_orphans=False)
    ))


def recorded_software_label(key):
    """Describe a previously recorded key without inventing a missing custom name."""
    if key.startswith('customSoftware_'):
        return 'Previously Recorded Software (Name Not Recorded)'
    recorded = key.removeprefix('catalogSoftware_')
    words = re.sub(r'([A-Z])([A-Z][a-z])', r'\g<1> \g<2>', recorded)
    words = re.sub(r'([a-z0-9])([A-Z])', r'\g<1> \g<2>', words)
    words = re.sub(r'[_-]+', ' ', words).strip()
    acronyms = set('sql ip dns dhcp vpn it vm ram cpu usb os api ssh http https db nas mfa pda tms'.split())
    return re.sub(r'[A-Za-z][A-Za-z0-9]*',
                  lambda match: match[0].upper() if match[0].lower() in acronyms
                  else match[0][:1].upper() + match[0][1:], words) or 'Previously Recorded Field (Name Not Recorded)'


def _recorded_choices(connection, record, *, include_orphans):
    catalogue = CATALOGUE
    row = connection.execute(
        "SELECT value_json FROM inventory_settings WHERE key='installedSoftware'",
    ).fetchone()
    configured = json.loads(row[0]) if row else []
    entries = {}
    if isinstance(configured, list):
        for entry in configured:
            if (isinstance(entry, dict) and isinstance(entry.get('key'), str)
                    and isinstance(entry.get('label'), str) and entry['label'].strip()):
                if (include_orphans or entry['key'].startswith(('catalogSoftware_', 'customSoftware_'))
                        or entry['key'] in catalogue['legacyLabels']):
                    entries.setdefault(entry['key'], entry['label'])
    for key, item in SOFTWARE.items():
        entries.setdefault(key, item['name'])
    for key, name in catalogue['legacyLabels'].items():
        entries.setdefault(key, name)
    details = record.get('typeDetails')
    if not isinstance(details, dict):
        details = {}
    if include_orphans:
        for key in record.keys() | details.keys():
            if key.startswith(('catalogSoftware_', 'customSoftware_')):
                entries.setdefault(key, recorded_software_label(key))
    choices = [{'key': key, 'label': label} for key, label in entries.items()
               if key != OTHER_SOFTWARE_KEY and label.strip()
               and (include_orphans or label.strip().casefold() != OTHER_SOFTWARE_LABEL.casefold())
               and details.get(key, record.get(key)) is True]
    choices.sort(key=lambda choice: (choice['label'].casefold(), choice['key']))
    return choices
