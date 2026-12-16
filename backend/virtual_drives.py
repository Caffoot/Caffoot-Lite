"""Validate active virtual drive specifications without reinterpreting history."""
from .advanced_inventory_storage import active_records, preserve_fields, write_advanced_inventory
from .device_storage import storage_number, storage_text
from .network_interfaces import bounded_rows, child_id, fields
from .permissions import can_access


def preserve_virtual_disk_history(record, previous):
    prior = previous.get('typeDetails')
    if isinstance(prior, dict) and 'vmDiskGb' in prior:
        details = record.get('typeDetails', {})
        if not isinstance(details, dict):
            raise ValueError('Historical recorded virtual disk capacity must be retained')
        record = dict(record, typeDetails=preserve_fields(dict(details), prior, ('vmDiskGb',)))
    return record


def stage_virtual_drives(connection, actor, state, record, rows, section, *, virtual):
    """Use the same Device revision, section and transaction as the parent save."""
    if rows is None:
        return None
    if section != 'Devices' or not can_access(connection, actor, 'Devices', edit=True):
        raise PermissionError('Devices edit permission required for Virtual Drives')
    if not virtual:
        raise ValueError('Virtual Drives apply only to Virtual Machines')
    devices = active_records(state, 'devices')
    active = devices.get(record['id'], {})
    previous = active.get('typeDetails', {}).get('virtualDrives', [])
    older = {row['id']: row for row in previous}
    refs = {}
    drives = []
    for row in bounded_rows(rows, 'Virtual Drives'):
        fields(row, {'id'}, {'name', 'purpose', 'capacity', 'unit'}, 'virtual drive')
        drive = {'id': child_id(row, older, refs)}
        for key in ('name', 'purpose'):
            if key in row:
                storage_text(row[key], 'Virtual Drive ' + key)
                drive[key] = row[key]
        if 'capacity' in row:
            if type(row['capacity']) not in (int, float) or row.get('unit') not in ('GB', 'TB'):
                raise ValueError('Enter a Virtual Drive capacity in GB or TB')
            capacity = storage_number(row['capacity'], 'Virtual Drive capacity')
            if capacity * (1000 if row['unit'] == 'TB' else 1) > 9007199254740991:
                raise ValueError('Virtual Drive capacity exceeds the supported range')
            drive.update(capacity=capacity, unit=row['unit'])
        elif 'unit' in row:
            raise ValueError('A Virtual Drive unit requires a capacity')
        drives.append(drive)
    if drives == previous:
        return None
    updated = dict(active)
    if drives:
        updated['typeDetails'] = {'virtualDrives': drives}
    else:
        updated.pop('typeDetails', None)
    devices[record['id']] = updated
    return updated


def persist_virtual_drives(connection, record, active):
    from .audit_events import audit_subject
    write_advanced_inventory(connection, 'devices', record['id'], active)
    return {'action': 'Updated', 'kind': 'Device', 'label': record['name'][:100],
            'fields': ['Virtual Drives'], **audit_subject('Device', record['id'], record['name'])}
