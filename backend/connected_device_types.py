"""Stable built-in Device keys, separate from existing custom display names."""

IP_CAMERA = '__caffoot_builtin_ip_camera__'
NETWORK_VIDEO_RECORDER = '__caffoot_builtin_nvr__'
POE_INJECTOR = '__caffoot_builtin_poe_injector__'
IP_PHONE = '__caffoot_builtin_ip_phone__'
PRINT_SERVER = '__caffoot_builtin_print_server__'
TAPE_DRIVE = '__caffoot_builtin_tape_drive__'
SPECIALIST_DEVICE_TYPES = (IP_PHONE, PRINT_SERVER, TAPE_DRIVE)
SCHEMA_38_DEVICE_TYPES = (IP_CAMERA, NETWORK_VIDEO_RECORDER, POE_INJECTOR)
CONNECTED_DEVICE_LABELS = {
    IP_CAMERA: 'IP Camera',
    NETWORK_VIDEO_RECORDER: 'Network Video Recorder (NVR)',
    POE_INJECTOR: 'PoE Injector',
    IP_PHONE: 'IP Phone',
    PRINT_SERVER: 'Print Server',
    TAPE_DRIVE: 'Tape Drive',
}
CONNECTED_DEVICE_TYPES = tuple(CONNECTED_DEVICE_LABELS)


def public_connected_device_type_name(device_type):
    """Disambiguate a custom label without rewriting its saved key."""
    if not isinstance(device_type, str):
        return device_type
    if device_type in CONNECTED_DEVICE_LABELS:
        return CONNECTED_DEVICE_LABELS[device_type]
    if any(
            device_type.casefold() == label.casefold() for label in CONNECTED_DEVICE_LABELS.values()):
        return device_type + ' (Custom)'
    return device_type


def validate_legacy_connected_device_keys(candidate):
    """Do not treat labels or keys from a legacy JSON import as built-ins."""
    if (any(device.get('type') in CONNECTED_DEVICE_TYPES for device in candidate.get('devices', []))
            or any(key in CONNECTED_DEVICE_TYPES for key in candidate.get('deviceTypes', []))):
        raise ValueError('Legacy inventory uses a reserved Connected Infrastructure Device Type key. '
                         'Import cannot change the meaning of a saved custom type.')


def validate_unclaimed_connected_device_keys(connection, keys=SCHEMA_38_DEVICE_TYPES):
    """Refuse to interpret a historically saved custom key as a new built-in."""
    placeholders = ", ".join("?" for _ in keys)
    collision = connection.execute(f"""
        SELECT 1 FROM inventory_devices WHERE json_extract(record_json, '$.type') IN ({placeholders})
        UNION ALL
        SELECT 1 FROM equipment_lifecycle_types WHERE name IN ({placeholders}) OR original_name IN ({placeholders})
        UNION ALL
        SELECT 1 FROM inventory_settings AS settings, json_each(settings.value_json) AS entry
        WHERE settings.key='deviceTypes' AND entry.value IN ({placeholders})
        LIMIT 1
    """, keys * 4).fetchone()
    if collision:
        raise ValueError('A saved custom Device Type uses a reserved Connected Infrastructure key. '
                         'No inventory has changed. Contact your administrator before upgrading.')


def activate_specialist_device_types(connection):
    """Claim new keys before exposing them, without changing schema 39.

    The existing lifecycle original name identifies previously registered
    built-ins. Check all unregistered keys before inserting any of them.
    """
    registered = {row[0] for row in connection.execute(
        'SELECT original_name FROM equipment_lifecycle_types')}
    pending = [key for key in SPECIALIST_DEVICE_TYPES if key not in registered]
    if not pending:
        return
    validate_unclaimed_connected_device_keys(connection, tuple(pending))
    connection.executemany(
        'INSERT INTO equipment_lifecycle_types(name,original_name) VALUES(?,?)',
        ((key, key) for key in pending),
    )
