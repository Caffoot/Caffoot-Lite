"""Explicit basic device addresses, kept separate from managed IPAM assignments."""
from .permissions import can_access, feature_enabled
from .ipam_validation import _ip_number


def is_basic_address(device):
    return device.get('primaryIpMode') == 'basic'


def dhcp_relationships(state):
    """Index existing network and allocation relationships for DHCP validation."""
    networks = {s.get("id") for s in state["subnets"] if s.get("kind", "network") == "network"}
    linked = {identifier for allocation in state["ipAllocations"].values()
              if isinstance(allocation, dict)
              for identifier in (allocation.get("deviceId"), allocation.get("reservedForDeviceId"))
              if isinstance(identifier, str) and identifier}
    return networks, linked


def dhcp_device_errors(device, state, relationships=None):
    """DHCP is a recorded attribute, never an individual IPAM assignment."""
    if "dhcpAssigned" in device and type(device["dhcpAssigned"]) is not bool:
        return ["DHCP Assigned must be a boolean"]
    subnet_id = device.get("dhcpSubnetId")
    if "dhcpSubnetId" in device and (not isinstance(subnet_id, str) or not subnet_id):
        return ["Invalid DHCP subnet reference"]
    if not device.get("dhcpAssigned"):
        return ["DHCP subnet requires DHCP Assigned"] if subnet_id else []
    if device.get("primaryIp") or device.get("ipReserved") or device.get("dhcpReservation"):
        return ["DHCP Assigned cannot have an individual Primary IP or reservation"]
    networks, linked = relationships if relationships is not None else dhcp_relationships(state)
    if subnet_id and subnet_id not in networks:
        return ["DHCP subnet no longer exists; explicitly reassign or unlink the Device"]
    if device.get("id") in linked:
        return ["Resolve existing IPAM relationships before selecting DHCP Assigned"]
    return []


def prepare_device_dhcp(connection, account_id, record, previous, state):
    """Apply existing permissions and protect persisted IP relationships."""
    relationships = dhcp_relationships(state) if record.get("dhcpAssigned") is True else None
    if relationships is not None and not previous.get("dhcpAssigned"):
        if previous.get("primaryIp") or previous.get("ipReserved") or record.get("id") in relationships[1]:
            raise ValueError("Save the explicit removal of the existing address or reservation before selecting DHCP Assigned")
    if previous.get("dhcpSubnetId") != record.get("dhcpSubnetId") and not can_access(
            connection, account_id, "IPAM", edit=True):
        raise PermissionError("IPAM edit permission required to change the DHCP subnet")
    errors = dhcp_device_errors(record, state, relationships)
    if errors:
        raise ValueError(errors[0])
    if record.get("dhcpAssigned") is False:
        record.pop("dhcpAssigned")
    return record


def prepare_device_address(connection, account_id, record, previous=None):
    """Preserve address ownership; a normal save can never link a basic address."""
    record = dict(record)
    previous = previous or {}
    if record.get('primaryIp') is not None and not isinstance(record['primaryIp'], str):
        raise ValueError('Primary IP must be an IPv4 string or empty')
    if 'primaryIpMode' in record and record['primaryIpMode'] != 'basic':
        raise ValueError('Invalid primary IP mode')
    if is_basic_address(previous):
        record['primaryIpMode'] = 'basic'
    elif previous.get('primaryIp') and 'primaryIpMode' in record:
        raise ValueError('Managed addresses cannot be converted to basic addresses')
    elif not previous.get('primaryIp') and record.get('primaryIp') and not feature_enabled(connection, 'IPAM'):
        record['primaryIpMode'] = 'basic'
    elif not previous.get('primaryIp') and 'primaryIpMode' in record:
        raise ValueError('New basic addresses require IPAM to be disabled')
    if not record.get('primaryIp') and not is_basic_address(previous):
        record.pop('primaryIpMode', None)
    basic_change = is_basic_address(previous) or is_basic_address(record)
    changed = any(previous.get(key) != record.get(key) for key in ('primaryIp', 'ipReserved', 'dhcpReservation'))
    managed_operation = changed and not basic_change and bool(
        previous.get('primaryIp') or record.get('primaryIp'))
    if managed_operation and not can_access(connection, account_id, 'IPAM', edit=True):
        raise PermissionError('IPAM edit permission required for managed address changes')
    return record


def basic_address_errors(device, state):
    """Basic addresses bypass only managed-subnet and allocation requirements."""
    ip = device.get('primaryIp')
    number = _ip_number(ip)
    if number is None or ip != '.'.join(str(int(part)) for part in ip.split('.')) or device.get('ipReserved'):
        return ['Invalid basic IPv4 address or reservation flag']
    if device.get('type') not in ('Firewall','Router','Layer 3 Switch') and any(_ip_number(subnet.get('gateway')) == number for subnet in state['subnets']):
        return ['Basic IPv4 conflicts with a protected subnet gateway']
    from .network_interfaces import owning_addresses
    if any(other.get('id') != device.get('id') and _ip_number(row['address']) == number
           for other in state['devices'] for row in owning_addresses(other, state)):
        return ['Duplicate device IPv4 address']
    for allocated_ip, allocation in state['ipAllocations'].items():
        if _ip_number(allocated_ip) == number and (
                not isinstance(allocation, dict) or allocation.get('deviceId')
                or allocation.get('reservedForDeviceId')
                or allocation.get('status') not in (None, '', 'Available')):
            return ['Basic IPv4 conflicts with an IPAM assignment or reservation']
    return []
