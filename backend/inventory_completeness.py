"""Explain useful documentation gaps using only the caller's visible inventory."""
from types import SimpleNamespace

from .advanced_inventory_storage import active_records
from .device_rack_fields import directly_mounted, rack_room
from .device_saves import _eligible_hypervisor, _is_vm
from .network_interfaces import canonical_ip, effective_addresses


NETWORK_TYPES = frozenset((
    'router', 'firewall', 'switch', 'layer 3 switch', 'access point', 'ap',
    'wireless access point', 'wireless lan controller', 'print server',
    'print servers', '__caffoot_builtin_print_server__', 'nas', 'server', 'server - physical', 'physical server',
    'server - virtual', 'virtual server',
))
CONDITIONAL_NETWORK_TYPES = frozenset(('printer', 'scanner', 'ups', 'pdu'))


def is_retired_device(device):
    return str(device.get('status', '')).strip().casefold() == 'retired'


def meaningful_location(value):
    return bool(str(value or '').strip()) and str(value).strip().casefold() not in (
        'unknown', 'blank', 'racked')


def mounted_location(device, devices, racks):
    """Resolve the current room only from racks the reader may see."""
    if _is_vm(device):
        host = devices.get(device.get('virtualHostId'))
        if not host or not _eligible_hypervisor(host):
            return None
        device = host
    if directly_mounted(device):
        return rack_room(racks.get(device['rackId'], {}))
    return None


def location_established(device, devices, racks, shelves, *, racks_visible, seen=None):
    """Return None for withheld inheritance; it is not evidence of a gap."""
    room = mounted_location(device, devices, racks)
    if room is not None:
        return meaningful_location(room) if racks_visible else None
    if meaningful_location(device.get('location')):
        return True
    seen = set() if seen is None else seen
    if device['id'] in seen:
        return False
    seen.add(device['id'])
    rack_id = device.get('rackId')
    shelf_id = device.get('rackShelfAccessoryId')
    if rack_id or shelf_id:
        if not racks_visible:
            return None
        shelf = shelves.get(shelf_id, {})
        rack = racks.get(shelf.get('rackId') or rack_id, {})
        if meaningful_location(rack.get('location')):
            return True
    if _is_vm(device) and device.get('virtualHostId'):
        host = devices.get(device['virtualHostId'])
        if host and _eligible_hypervisor(host):
            return location_established(host, devices, racks, shelves,
                                        racks_visible=racks_visible, seen=seen)
    return False


def device_documentation_reasons(state, *, racks_visible):
    """Calculate once after projection; each Device has at most one of each reason."""
    devices = {row['id']: row for row in state.get('devices', [])}
    racks = {row['id']: row for row in state.get('racks', [])}
    shelves = {row['id']: row for row in state.get('rackAccessories', [])}
    network_state = SimpleNamespace(batch1=state.get('batch1', getattr(state, 'batch1', {})))
    active = active_records(network_state, 'devices')
    result = {}
    for identity, device in devices.items():
        reasons = []
        if not is_retired_device(device):
            kind = str(device.get('type') or '').strip().casefold()
            if kind in ('', 'unknown'):
                reasons.append('type')
            if location_established(device, devices, racks, shelves,
                                    racks_visible=racks_visible) is False:
                reasons.append('location')
            addresses = effective_addresses(device, network_state)
            has_address = any(canonical_ip(row.get('address'), historical=True) is not None
                              for row in addresses)
            interfaces = active.get(identity, {}).get('networkInterfaces')
            has_dhcp = (any(row.get('dhcpAssigned') is True for row in interfaces)
                        if interfaces is not None else device.get('dhcpAssigned') is True)
            details = device.get('typeDetails') or {}
            connection = details.get('networkConnection', device.get('networkConnection'))
            connected = connection in ('Ethernet', 'Wi-Fi', 'Fibre', 'Other') or has_address or has_dhcp
            unmanaged = device.get('type') == 'Switch' and not _is_vm(device) and details.get('management') == 'Unmanaged'
            if (kind in NETWORK_TYPES or kind in CONDITIONAL_NETWORK_TYPES and connected) and not (
                    unmanaged or has_address or has_dhcp):
                reasons.append('ip')
        result[identity] = reasons
    return result
