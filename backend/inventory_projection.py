"""Keep feature-only collections out of other sections' API responses."""
import ipaddress

from .equipment_lifecycle import device_type_availability, project_device_lifecycle
from .equipment_suppliers import read_device_suppliers
from .permissions import can_access, feature_enabled
from .inventory import SETTINGS, read_shared_location_names


def project_inventory_response(connection, account_id, result):
    """Filter response copies only; saved records and relationships stay intact.

    A device's own primary address remains its approved visible reference.
    IPAM-only users receive allocation references without Device-derived names.
    """
    sections = {section: can_access(connection, account_id, section)
                for section in ("Devices", "IPAM", "Racks")}
    for section, keys in (("Devices", ("devices", "deviceEditors")),
                          ("IPAM", ("subnets", "vlans", "ipAllocations", "networkGroups")),
                          ("Racks", ("racks", "rackAccessories"))):
        if not sections[section]:
            for key in keys:
                result.pop(key, None)
    if "settings" in result and not all(sections.values()):
        result["settings"] = {key: value for key, value in result["settings"].items()
                              if sections["Devices"] and key in SETTINGS}
    if not sections["Devices"]:
        if "settings" in result:
            result["settings"] = {}
        if "ipAllocations" in result:
            result["ipAllocations"] = {
                ip: {key: value for key, value in allocation.items()
                     if key != "hostname" or not (allocation.get("deviceId") or allocation.get("reservedForDeviceId"))}
                for ip, allocation in result["ipAllocations"].items()
            }
    if "settings" in result and (sections["Devices"] or sections["Racks"]):
        # Share names only, never the other section's inventory or settings.
        result["settings"]["deviceLocations"] = read_shared_location_names(connection)
    if sections["Devices"] and "devices" in result and feature_enabled(connection, "Suppliers"):
        result["deviceSuppliers"] = read_device_suppliers(connection, account_id)
    if sections['Devices'] and 'devices' in result:
        result['deviceTypeAvailability'] = device_type_availability(connection)
        if feature_enabled(connection, 'Equipment Lifecycle'):
            result['equipmentLifecycle'] = project_device_lifecycle(connection, result['devices'])
    if sections['Devices'] and sections['IPAM'] and 'devices' in result and 'subnets' in result:
        result['basicIpsOutsideSubnets'] = count_basic_ips_outside_subnets(result['devices'], result['subnets'])
    return result


def count_basic_ips_outside_subnets(devices, subnets):
    """Count only unlinked addresses outside complete managed network ranges."""
    networks = []
    for subnet in subnets:
        if subnet.get('kind','network') != 'network':
            continue
        try:
            networks.append(ipaddress.IPv4Network(subnet['cidr'], strict=True))
        except (ValueError, KeyError):
            continue
    count = 0
    for device in devices:
        if device.get('primaryIpMode') != 'basic' or not device.get('primaryIp'):
            continue
        try:
            address = ipaddress.IPv4Address(device['primaryIp'])
        except ValueError:
            continue
        if not any(address in network for network in networks):
            count += 1
    return count
