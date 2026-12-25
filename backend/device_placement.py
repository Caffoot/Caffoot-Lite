"""Classify Device placement independently of central rack occupancy."""


IP_DEVICE_PLACEMENTS = {
    'IP Camera': ('On A Desk', 'Ceiling Mounted', 'Wall Mounted', 'Pole Mounted'),
    'IP Phone': ('On A Desk', 'Mobile'),
}


def is_vertical_pdu(device):
    return (device.get('type') == 'PDU' and not device.get('isVirtual') and
            device.get('pduMountingOrientation') == 'Vertical (0U)')


def placement_kind(device):
    if device.get('rackShelfAccessoryId'):
        return 'shelf'
    if not device.get('rackId'):
        return 'unmounted'
    return 'vertical' if is_vertical_pdu(device) else 'horizontal'


def validate_device_placement(device):
    orientation = device.get('pduMountingOrientation')
    side = device.get('rackSide')
    if orientation not in (None, '', 'Horizontal', 'Vertical (0U)'):
        raise ValueError('Choose a valid PDU Mounting Orientation.')
    if (orientation not in (None, '') or side not in (None, '')) and (
            device.get('type') != 'PDU' or device.get('isVirtual')):
        raise ValueError('PDU orientation and rail placement apply only to physical PDU Devices.')
    vertical = is_vertical_pdu(device)
    if vertical and device.get('rackShelfAccessoryId'):
        raise ValueError('A vertical PDU cannot also occupy a rack shelf.')
    if vertical and device.get('mountType') == 'Rack Mounted':
        if not device.get('rackId') or side not in ('left', 'right') or device.get('face') not in ('front', 'rear'):
            raise ValueError('Select an existing rack, face and side rail for the vertical PDU.')
        if any(type(device.get(key)) is not int or device[key] < 1
               for key in ('rackUStart', 'rackUHeight', 'rackUEnd')):
            raise ValueError('Vertical PDU Start U and Vertical Span must be positive whole numbers.')
    elif side not in (None, ''):
        raise ValueError('A side rail requires active vertical PDU rack placement.')


def validate_new_device_placement(device, previous=None):
    """Keep historical placements but prevent newly restricted associations."""
    placements = IP_DEVICE_PLACEMENTS.get(str(device.get('type')))
    if placements:
        previous = previous or {}
        same_type = device.get('type') == previous.get('type')
        # An unrelated edit can retain a historical association, but cannot move it.
        for key in ('isVirtual', 'virtualHostId'):
            if device.get(key) and (not same_type or device[key] != previous.get(key)):
                raise ValueError('IP Cameras and IP Phones must be physical Devices.')
        if (device.get('mountType') not in placements or device.get('rackId')
                or device.get('rackShelfAccessoryId')
                or any(device.get(key) for key in ('rackUStart', 'rackUEnd', 'rackUHeight'))):
            fields = ('mountType', 'rackId', 'rackShelfAccessoryId', 'rackUStart', 'rackUEnd', 'rackUHeight')
            if device.get('rackId'):
                fields += ('face', 'rackFace', 'rackSide')
            if not same_type or any((device.get(key) or None) != (previous.get(key) or None)
                                    for key in fields):
                raise ValueError('Choose a valid Placement without a rack or shelf.')
        return
    kind = str(device.get('type', '')).strip().lower()
    if kind not in ('printer', 'scanner', 'laptop', 'tablet'):
        return
    shelf = bool(device.get('rackShelfAccessoryId'))
    direct = not shelf and (device.get('mountType') == 'Rack Mounted' or (
        bool(device.get('rackId')) and not device.get('mountType')))
    previous = previous or {}
    already_mounted = (previous.get('rackId') and not previous.get('rackShelfAccessoryId') and
                       previous.get('mountType') in (None, '', 'Rack Mounted'))
    if kind in ('printer', 'scanner') and direct and not already_mounted:
        raise ValueError('Printers and scanners cannot be newly mounted directly in a rack. Choose a shelf or another placement option.')
    if kind in ('laptop', 'tablet') and ((direct and not already_mounted) or
                                       (shelf and not previous.get('rackShelfAccessoryId'))):
        raise ValueError('Laptops and tablets cannot be newly associated with a rack or shelf.')
