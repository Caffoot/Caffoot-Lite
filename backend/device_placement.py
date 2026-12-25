"""Classify Device placement independently of central rack occupancy."""


from .device_types import HARDWARE_POLICY, PROFILES


PHYSICAL_PLACEMENTS = {
    **{key: profile['placements'] for key, profile in PROFILES.items()},
    **HARDWARE_POLICY['placements'],
}


def placement_options(device):
    kind = str(device.get('type'))
    details = device.get('typeDetails') or {}
    if not isinstance(details, dict):
        raise ValueError('Check the Device details.')
    if device.get('isVirtual') or kind in ('Server - Virtual', 'Virtual Machine'):
        return ('Not Applicable',)
    options = PHYSICAL_PLACEMENTS.get(kind, PHYSICAL_PLACEMENTS['Unknown'])
    if kind == 'IP Phone':
        return {'Desktop': options, 'Mobile': ('Not Applicable',)}.get(str(details.get('ipPhoneType')), ('Unknown',))
    if kind == 'Scanner' and details.get('scannerType') == 'Handheld':
        return ('Not Applicable',)
    portable = PROFILES.get(kind, {}).get('portableWhen')
    if ((kind == 'Scanner' and details.get('scannerType') == 'Portable') or
            (portable and details.get(portable[0]) == portable[1])):
        return (*options, 'Not Applicable')
    return options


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
    previous = previous or {}
    kind = str(device.get('type'))
    same = kind == previous.get('type') and bool(device.get('isVirtual')) == bool(previous.get('isVirtual'))
    if kind in (*PROFILES, 'IP Phone', 'IP Camera'):
        for key in ('isVirtual', 'virtualHostId'):
            if device.get(key) and (not same or device[key] != previous.get(key)):
                raise ValueError('Choose a physical Device for this Device Type.')
    options = placement_options(device)
    fields = ('mountType', 'rackId', 'rackShelfAccessoryId', 'rackUStart', 'rackUEnd', 'rackUHeight')
    if device.get('rackId'):
        fields += ('face', 'rackFace', 'rackSide')
    if same and options == placement_options(previous) and all(
            (device.get(key) or None) == (previous.get(key) or None) for key in fields):
        return
    mount = device.get('mountType')
    shelf = bool(device.get('rackShelfAccessoryId'))
    direct = not shelf and any(device.get(key) for key in fields[1:6])
    if shelf and mount == 'Tabletop / Shelf Mounted':
        mount = 'Shelf Mounted'
    if not mount and not shelf and not direct and kind not in (*PROFILES, 'IP Phone', 'IP Camera'):
        return
    if same and previous.get('rackId') and options == placement_options(previous):
        # Retain the existing move rights for earlier portable and printer installations.
        if kind in ('Laptop', 'Tablet') and shelf and previous.get('rackShelfAccessoryId'):
            return
        if (kind in ('Laptop', 'Tablet', 'Printer', 'Scanner') and not previous.get('rackShelfAccessoryId')
                and direct and mount == 'Rack Mounted' and (device.get('typeDetails') or {}).get('scannerType') != 'Handheld'):
            return
    if kind in ('Laptop', 'Tablet') and (direct or shelf or mount == 'Rack Mounted'):
        raise ValueError('Laptops and tablets cannot be newly associated with a rack or shelf.')
    if kind in ('Printer', 'Scanner') and mount == 'Rack Mounted' and not shelf:
        raise ValueError('Printers and scanners cannot be newly mounted directly in a rack. Choose a shelf or another placement option.')
    if direct and device.get('mountType') == 'Tabletop / Shelf Mounted':
        raise ValueError('Select an existing rack shelf or clear its rack.')
    if shelf and mount != 'Shelf Mounted':
        raise ValueError('Only physical Devices with shelf Placement can use a rack shelf.')
    if mount not in options or direct and mount != 'Rack Mounted':
        raise ValueError('Choose a valid Placement and a compatible rack or shelf.')
