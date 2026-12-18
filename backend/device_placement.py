"""Classify Device placement independently of central rack occupancy."""

from .connected_device_types import IP_CAMERA, NETWORK_VIDEO_RECORDER, POE_INJECTOR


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
    if device.get('type') == IP_CAMERA:
        mount = device.get('mountType')
        recorded = previous and previous.get('type') == IP_CAMERA and previous.get('mountType') == mount
        if not recorded and mount not in ('Wall Mounted', 'Ceiling Mounted', 'Pole Mounted', 'On A Desk'):
            raise ValueError('Choose Wall Mounted, Ceiling Mounted, Pole Mounted or On A Desk for an IP Camera.')
    if device.get('type') == NETWORK_VIDEO_RECORDER:
        mount = device.get('mountType')
        recorded = (previous and previous.get('type') == device['type'] and previous.get('mountType') == mount)
        rack_shelf = mount == 'Tabletop / Shelf Mounted' and device.get('rackShelfAccessoryId')
        if not recorded and not rack_shelf and mount not in ('Rack Mounted', 'Shelf Mounted', 'On A Desk'):
            raise ValueError('Choose Rack Mounted, On A Shelf or On A Desk for a Network Video Recorder.')
    if device.get('type') == POE_INJECTOR:
        mount = device.get('mountType')
        recorded = previous and previous.get('type') == POE_INJECTOR and previous.get('mountType') == mount
        if not recorded and mount not in ('Unknown', 'On A Desk', 'Shelf Mounted', 'Rack Mounted', 'Wall Mounted'):
            raise ValueError('Choose Unknown, On A Desk, On A Shelf, Rack Mounted or Wall Mounted for a PoE Injector.')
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
        raise ValueError('Printers and scanners cannot be newly mounted directly in a rack. Choose a shelf or another mounting option.')
    if kind in ('laptop', 'tablet') and ((direct and not already_mounted) or
                                       (shelf and not previous.get('rackShelfAccessoryId'))):
        raise ValueError('Laptops and tablets cannot be newly associated with a rack or shelf.')
