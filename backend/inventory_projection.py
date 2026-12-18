"""Keep feature-only collections out of other sections' API responses."""
from .advanced_inventory_storage import has_advanced_inventory_schema, read_advanced_inventory
from .network_interfaces import canonical_ip, ipv6_network
from .network_services import projected_services
import ipaddress
import json

from .equipment_lifecycle import device_type_availability, project_device_lifecycle
from .equipment_suppliers import read_device_suppliers
from .permissions import can_access, feature_enabled
from .inventory import SETTINGS, read_shared_location_names
from .inventory_completeness import device_documentation_reasons
from .subnet_vlan_associations import read_subnet_vlan_associations


def project_inventory_response(connection, account_id, result):
    """Filter response copies only; saved records and relationships stay intact.

    A device's own primary address remains its approved visible reference.
    IPAM-only users receive allocation references without Device-derived names.
    """
    sections = {section: can_access(connection, account_id, section)
                for section in ("Devices", "IPAM", "Racks")}
    for section, keys in (("Devices", ("devices", "deviceEditors")),
                          ("IPAM", ("subnets", "vlans", "ipAllocations", "networkGroups", "subnetVlanAssociations")),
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
    if has_advanced_inventory_schema(connection):
        active = {key: read_advanced_inventory(connection, key) for key in ('devices', 'ipAllocations', 'subnets')
                  if key in result}
        if not sections['Devices']:
            if 'subnets' in active:
                active['subnets'] = {key: projected_services(rows, devices_visible=False)
                                     for key, rows in active['subnets'].items()}
            if 'ipAllocations' in active:
                active['ipAllocations'] = {key: {'honeypot': True} for key, details in active['ipAllocations'].items()
                                           if details.get('honeypot') is True}
        if active:
            result['batch1'] = active
    if sections['IPAM'] and 'subnets' in result and 'vlans' in result:
        result['subnetVlanAssociations'] = read_subnet_vlan_associations(connection)
    if sections['Devices'] and sections['IPAM'] and 'devices' in result and 'subnets' in result:
        result['basicIpsOutsideSubnets'] = count_basic_ips_outside_subnets(
            result['devices'], result['subnets'], result.get('batch1', {}).get('devices', {}))
    if sections['Devices'] and 'devices' in result:
        # Section-only reads still need permitted inheritance sources for the
        # same answer as the complete snapshot; do not add those sources to it.
        context = dict(result)
        if sections['Racks']:
            for key, table in (('racks', 'inventory_racks'),
                               ('rackAccessories', 'inventory_rack_accessories')):
                if key not in context:
                    context[key] = [json.loads(raw) for (raw,) in connection.execute(
                        f'SELECT record_json FROM {table} ORDER BY ordinal')]
        result['deviceDocumentationReasons'] = device_documentation_reasons(
            context, racks_visible=sections['Racks'])
    else:
        result.pop('deviceDocumentationReasons', None)
    return result


def count_basic_ips_outside_subnets(devices, subnets, active=None):
    """Count only unlinked addresses outside complete managed network ranges."""
    networks = []
    for subnet in subnets:
        if subnet.get('kind','network') != 'network':
            continue
        network = ipv6_network(subnet.get('cidr'))
        if network:
            networks.append(network)
            continue
        try:
            networks.append(ipaddress.IPv4Network(subnet['cidr'], strict=True))
        except (ValueError, KeyError):
            continue
    count = 0
    for device in devices:
        interfaces = (active or {}).get(device['id'], {}).get('networkInterfaces')
        if interfaces is not None:
            values = [row['address'] for interface in interfaces for row in interface['addresses']
                      if row['mode'] == 'basic']
        else:
            values = [device.get('primaryIp')] if device.get('primaryIpMode') == 'basic' else []
        for value in values:
            address = canonical_ip(value)
            if address and not any(address in network for network in networks):
                count += 1
    return count
