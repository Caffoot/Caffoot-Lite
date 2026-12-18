"""Detached published v1.3.3 validateApplicationState parity.

Returns diagnostics in the exact source stage order. This is not an import
approval or persistence API.
"""
from backend.dhcp_claims import expected_status
from backend.device_addresses import is_basic_address, basic_address_errors, dhcp_device_errors, dhcp_relationships
from backend.inventory import RECOGNISED_MOUNTS
from backend.shelf_associations import validate_device_shelf_association
from backend.ipam_validation import IP_ALLOCATION_STATUSES, ip_belongs_to_subnet, live_ip_belongs_to_subnet
from .advanced_inventory_storage import active_records
from backend.normalisation_pipeline import _valid_supported_cidr
from backend.normalisation_validation import _number, _valid_ipv4
from backend.subnet_validation import validate_subnet_hierarchy, validate_subnet_types, validate_dhcp_pools


def validate_detached_application_state(candidate, *, allow_basic=False):
    """Keep legacy diagnostics strict while validating newer live records."""
    errors = []
    subnets = candidate["subnets"]
    devices = candidate["devices"]
    racks = candidate["racks"]
    errors.extend(validate_subnet_hierarchy(subnets, allow_ipv6=allow_basic))
    errors.extend(validate_subnet_types(subnets, allow_ipv6=allow_basic))
    from .network_groups import validate_network_groups
    errors.extend(validate_network_groups(candidate))
    if allow_basic:
        from .interface_address_saves import validate_network_ownership
        errors.extend(validate_dhcp_pools(candidate))
        errors.extend(validate_network_ownership(candidate))
        from .network_services import validate_service_relationships
        from .honeypots import validate_device_designations
        errors.extend(validate_service_relationships(candidate))
        errors.extend(validate_device_designations(candidate))
    elif any("dhcpPool" in subnet for subnet in subnets) or any(
            "dhcpAssigned" in device or "dhcpSubnetId" in device or "dhcpReservation" in device for device in devices):
        errors.append("DHCP configuration is not supported in published v1.3.3 imports")
    advanced_devices = active_records(candidate, 'devices') if allow_basic else {}
    belongs = live_ip_belongs_to_subnet if allow_basic else ip_belongs_to_subnet
    subnet_ids, vlan_numbers, device_ids, primary_ips = set(), set(), set(), set()
    # Several live subnets may refer to one saved VLAN in the exact same scope.
    # A repeated number without that catalogue record is not a known association.
    shared_vlans = ({(vlan.get("parentId") or "__unassigned__", _number(vlan.get("vlanId")))
                     for vlan in candidate["vlans"]} if allow_basic else set())

    for subnet in subnets:
        identifier = subnet.get("id")
        if not identifier or identifier in subnet_ids:
            errors.append(f"Duplicate or missing subnet ID: {identifier or '(missing)'}")
        subnet_ids.add(identifier)
        if subnet.get("kind") and subnet["kind"] != "network":
            continue
        ipv6 = allow_basic and isinstance(subnet.get("cidr"), str) and ":" in subnet["cidr"]
        if not ipv6 and not _valid_supported_cidr(subnet.get("cidr")):
            errors.append(f"Invalid subnet CIDR: {subnet.get('cidr')}")
        if (not ipv6 and not ((subnet.get("purpose") == "VPN" or subnet.get("gatewayState") in ("none", "unknown")) and subnet.get("gateway") in (None, "")) and
                (not _valid_ipv4(subnet.get("gateway")) or
                 not ip_belongs_to_subnet(subnet.get("gateway"), subnet.get("cidr")))):
            errors.append(
                f"Invalid gateway for subnet {subnet.get('name') or subnet.get('cidr')}."
            )
        if subnet.get("vlan") in (None, ""):
            continue
        number = _number(subnet.get("vlan"))
        domain = subnet.get("parentId") or "__unassigned__"
        key = (domain, number)
        if (not number.is_integer() or number < 1 or number > 4094 or
                (key in vlan_numbers and key not in shared_vlans)):
            errors.append(
                f"Invalid or duplicate VLAN {subnet.get('vlan')} in this IP Address Block."
            )
        vlan_numbers.add(key)

    relationships = dhcp_relationships(candidate) if allow_basic and any(d.get("dhcpAssigned") is True for d in devices) else None
    for device in devices:
        identifier = device.get("id")
        name = device.get("name", "undefined")
        if not identifier or identifier in device_ids:
            errors.append(f"Duplicate or missing device ID: {identifier or '(missing)'}")
        device_ids.add(identifier)
        mount = device.get("mountType") or (
            "Rack Mounted" if device.get("rackId") else "Desktop"
        )
        if mount not in RECOGNISED_MOUNTS:
            errors.append(
                f"Device {name} has an incompatible mounting type for {device.get('type')}."
            )
        if device.get("location") == "Blank":
            errors.append(f"Device {name} still uses the retired Blank location.")
        if 'networkInterfaces' not in advanced_devices.get(identifier, {}):
            if allow_basic:
                errors.extend(dhcp_device_errors(device, candidate, relationships))
            ip = device.get("primaryIp")
            basic = allow_basic and is_basic_address(device)
            if 'primaryIpMode' in device:
                if not basic or device.get('ipReserved'):
                    errors.append('Invalid or unsupported primary IP mode')
                elif ip:
                    errors.extend(basic_address_errors(device, candidate))
            if ip:
                if ip in primary_ips:
                    errors.append(f"Duplicate primary IP: {ip}.")
                primary_ips.add(ip)
                if not basic and not any(ip_belongs_to_subnet(ip, s.get("cidr")) for s in subnets):
                    errors.append(f"Primary IP {ip} on {name} has no subnet.")
                allocation = candidate["ipAllocations"].get(ip)
                expected = expected_status(device)
                if not basic and (not isinstance(allocation, dict) or
                        allocation.get("deviceId") != identifier or
                        allocation.get("status") != expected):
                    errors.append(f"IPAM is out of sync for {name} ({ip}).")
        try:
            if validate_device_shelf_association(device, candidate):
                continue
        except ValueError as error:
            errors.append(str(error))
        if device.get("rackId"):
            rack = next((r for r in racks if r.get("id") == device["rackId"]), None)
            if rack is None:
                errors.append(f"Device {name} references a missing rack.")
            if device.get("mountType") != "Rack Mounted":
                errors.append(f"Rack assignment is inconsistent for {name}.")
            if (_number(device.get("rackUEnd")) !=
                    _number(device.get("rackUStart")) +
                    _number(device.get("rackUHeight")) - 1):
                errors.append(f"Rack U range is inconsistent for {name}.")

    by_id = {device.get("id"): device for device in devices}
    for ip, allocation in candidate["ipAllocations"].items():
        if not any(belongs(ip, s.get("cidr")) for s in subnets):
            errors.append(f"IPAM allocation {ip} is outside all configured subnets.")
        # Reject invalid statuses on a new import without rewriting live historical records.
        if not allow_basic and (not isinstance(allocation, dict) or
                                allocation.get("status") not in IP_ALLOCATION_STATUSES):
            errors.append(f"Invalid allocation status for IP address {ip}.")
        linked = allocation.get("deviceId") if isinstance(allocation, dict) else None
        if linked:
            device = by_id.get(linked)
            if device is None:
                errors.append(f"IPAM allocation {ip} references a missing device.")
            elif 'networkInterfaces' in advanced_devices.get(linked, {}):
                if not active_records(candidate, 'ipAllocations').get(ip, {}).get('addressId'):
                    errors.append(f"IPAM allocation {ip} is missing its Device address identity.")
            elif (is_basic_address(device) or device.get("primaryIp") != ip or
                  allocation.get("status") != expected_status(device)):
                errors.append(f"IPAM/device mismatch for {ip}.")
    return errors


def validate_live_application_state(candidate):
    """Validate saved application data while retaining strict legacy import rules."""
    return validate_detached_application_state(candidate, allow_basic=True)
