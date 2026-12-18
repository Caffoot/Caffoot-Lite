"""Read-only subnet hierarchy diagnostics matching published v1.3.3 rules.

Mirrors hierarchyParseCidr and hierarchyValidate. Does not replace
hierarchyValidateTypes, normaliseState, or the complete import review.
"""
import re


def parse_hierarchy_cidr(value, min_prefix=0, max_prefix=32, *, allow_ipv6=False):
    if not isinstance(value, str):
        return None
    if allow_ipv6 and ':' in value:
        from .network_interfaces import ipv6_network
        network = ipv6_network(value)
        if network is None:
            return None
        return dict(prefix=network.prefixlen, start=int(network.network_address),
                    end=int(network.broadcast_address), size=network.num_addresses,
                    aligned=True, canonical=str(network), family=6)
    match = re.fullmatch(r"([^/]+)/(\d{1,2})", value)
    if not match:
        return None
    octets = match.group(1).split(".")
    if len(octets) != 4 or any(
        not re.fullmatch(r"\d{1,3}", part) or int(part) > 255 for part in octets
    ):
        return None
    prefix = int(match.group(2))
    if not min_prefix <= prefix <= max_prefix:
        return None
    address = 0
    for part in octets:
        address = address * 256 + int(part)
    size = 2 ** (32 - prefix)
    start = (address // size) * size
    canonical = ".".join(str((start >> shift) & 255) for shift in (24, 16, 8, 0))
    return {
        "prefix": prefix, "start": start, "end": start + size - 1, "family": 4,
        "size": size, "aligned": address == start,
        "canonical": canonical + "/" + str(prefix),
    }


def validate_subnet_hierarchy(subnets, *, allow_ipv6=False):
    """Published hierarchyValidate diagnostics, preserving source order."""
    if not isinstance(subnets, list):
        return ["Subnets must be an array."]
    errors = []
    ids, cidrs, ranges = {}, set(), {}
    for subnet in subnets:
        if (not isinstance(subnet, dict) or
                not isinstance(subnet.get("id"), str) or
                not subnet["id"].strip()):
            errors.append("Subnet ID is missing.")
            continue
        identifier = subnet["id"]
        if identifier in ids:
            errors.append("Duplicate subnet ID: " + identifier)
            continue
        ids[identifier] = subnet
        kind = subnet.get("kind", "network")
        if kind not in ("network", "container", "reserved", "loopback"):
            errors.append("Unsupported subnet type: " + identifier)
            continue
        parent_id = subnet.get("parentId")
        if parent_id not in (None, "") and not isinstance(parent_id, str):
            errors.append("Invalid parent ID for " + identifier)
        lower = 0 if kind in ("container", "reserved") else 32 if kind == "loopback" else 1
        upper = 32
        if kind == "loopback":
            upper = 32
        parsed = parse_hierarchy_cidr(subnet.get("cidr"), lower, upper, allow_ipv6=allow_ipv6)
        if parsed is None:
            errors.append("Invalid CIDR for " + identifier + ": " + str(subnet.get("cidr")))
        elif not parsed["aligned"]:
            errors.append("Misaligned CIDR " + str(subnet["cidr"]) + "; use " + parsed["canonical"])
        else:
            ranges[identifier] = parsed
            if parsed["canonical"] in cidrs:
                errors.append("Duplicate CIDR: " + parsed["canonical"])
            cidrs.add(parsed["canonical"])

    for subnet in subnets:
        if not isinstance(subnet, dict):
            continue
        identifier = subnet.get("id")
        if not identifier or identifier not in ranges:
            continue
        parent_id = subnet.get("parentId") if isinstance(subnet.get("parentId"), str) else None
        if not parent_id:
            continue
        if parent_id == identifier:
            errors.append("Subnet cannot parent itself: " + identifier)
            continue
        parent = ids.get(parent_id)
        if parent is None:
            errors.append("Missing parent " + parent_id + " for " + identifier)
            continue
        if parent.get("kind") != "container":
            errors.append("Parent must be a container: " + parent_id)
        child_range, parent_range = ranges[identifier], ranges.get(parent_id)
        if parent_range and not (
            parent_range["family"] == child_range["family"] and
            parent_range["start"] <= child_range["start"] and
            child_range["end"] <= parent_range["end"] and
            child_range["size"] < parent_range["size"]
        ):
            errors.append("Child " + identifier + " is not strictly inside parent " + parent_id)
        seen = {identifier}
        cursor = parent
        while cursor is not None:
            if cursor["id"] in seen:
                errors.append("Parent cycle involving " + identifier)
                break
            seen.add(cursor["id"])
            cursor = ids.get(cursor.get("parentId")) if cursor.get("parentId") else None

    def ancestor(ancestor_id, child_id):
        seen = set()
        subnet = ids.get(child_id)
        while subnet and subnet.get("parentId") and subnet["id"] not in seen:
            seen.add(subnet["id"])
            if subnet["parentId"] == ancestor_id:
                return True
            subnet = ids.get(subnet["parentId"])
        return False

    def independent_network_inside_block(block, network, block_range, network_range):
        # Containment organises address space without adopting standalone inventory.
        return (block.get("kind") == "container" and
                network.get("kind", "network") == "network" and
                not network.get("parentId") and
                block_range["start"] <= network_range["start"] and
                network_range["end"] <= block_range["end"] and
                network_range["size"] < block_range["size"])

    for i, left in enumerate(subnets):
        for right in subnets[i + 1:]:
            if not isinstance(left, dict) or not isinstance(right, dict):
                continue
            if left.get("id") == right.get("id"):
                continue
            x, y = ranges.get(left.get("id")), ranges.get(right.get("id"))
            if (x and y and x["family"] == y["family"] and x["start"] <= y["end"] and y["start"] <= x["end"] and
                    not ancestor(left["id"], right["id"]) and
                    not ancestor(right["id"], left["id"]) and
                    not independent_network_inside_block(left, right, x, y) and
                    not independent_network_inside_block(right, left, y, x)):
                errors.append("Overlapping unrelated subnets: " + str(left.get("cidr")) +
                              " and " + str(right.get("cidr")))
    return errors


def _js_number(value):
    """Number() coercion for published VLAN validation."""
    import math
    if value is None:
        return 0.0
    if isinstance(value, bool):
        return float(value)
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        if not value.strip():
            return 0.0
        try:
            return float(value)
        except ValueError:
            return math.nan
    return math.nan


def _js_string(value):
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    return str(value)


def _ip_number(value):
    if not isinstance(value, str):
        return None
    parts = value.split(".")
    if len(parts) != 4 or any(
        not re.fullmatch(r"\d{1,3}", part) or int(part) > 255
        for part in parts
    ):
        return None
    result = 0
    for part in parts:
        result = result * 256 + int(part)
    return result


def effective_gateway_state(subnet):
    """Read older records without inventing a gateway or confirmed absence."""
    return subnet.get("gatewayState", "configured" if subnet.get("gateway") else "unknown")


def effective_pool(subnet):
    """Compare the addresses a pool actually includes, including its exclusion."""
    bounds = dhcp_pool_bounds(subnet) if subnet else None
    if not bounds:
        return None
    first, last, gateway = bounds
    return first, last, gateway if gateway is not None and first <= gateway <= last else None


def require_gateway_review(previous, proposed, review):
    """Confirm release of an implicit exclusion; keep real address records intact."""
    gateway = (previous or {}).get("gateway")
    from .network_interfaces import canonical_ip
    released = bool(gateway and proposed and canonical_ip(gateway, historical=True) !=
                    canonical_ip(proposed.get("gateway"), historical=True))
    expected = {"gateway": gateway, "confirmed": True}
    if released and review != expected:
        raise ValueError("Confirm release of the previous gateway protection before saving. Recorded devices and allocations will be retained.")
    if not released and review is not None:
        raise ValueError("Unexpected gateway protection review. Review the subnet again.")


def validate_subnet_types(subnets, *, allow_ipv6=False):
    """Validate subnet types, including optional VLANs and purpose-aware gateways."""
    import math
    if not isinstance(subnets, list):
        return ["Subnets must be an array."]
    errors = []
    for subnet in subnets:
        if not isinstance(subnet, dict):
            errors.append("Invalid subnet record.")
            continue
        kind = subnet.get("kind", "network")
        identifier = _js_string(subnet.get("id"))
        if kind not in ("network", "container", "reserved", "loopback"):
            errors.append("Unsupported subnet type: " + identifier)
            continue
        cidr = subnet.get("cidr")
        parsed = parse_hierarchy_cidr(cidr, allow_ipv6=allow_ipv6)
        if not parsed or not parsed["aligned"]:
            errors.append("Invalid subnet CIDR: " + _js_string(cidr))
            continue
        ipv6 = parsed['family'] == 6
        if ipv6 and cidr != parsed['canonical']:
            errors.append('Use the canonical IPv6 CIDR: ' + parsed['canonical'])
        if ipv6 and 'dhcpPool' in subnet:
            errors.append('DHCP pools require IPv4')
        if kind == "network":
            if not ipv6 and parsed["prefix"] > 30 or parsed["prefix"] < 1:
                errors.append("Network requires a /1–/30 CIDR: " + _js_string(cidr))
            vlan = _js_number(subnet.get("vlan"))
            if (subnet.get("vlan") not in (None, "") and
                    (not math.isfinite(vlan) or not vlan.is_integer() or
                     vlan < 1 or vlan > 4094)):
                errors.append("Network requires VLAN 1–4094: " + identifier)
            gateway = _ip_number(subnet.get("gateway"))
            state = effective_gateway_state(subnet)
            legacy_blank = "gatewayState" not in subnet and subnet.get("purpose") == "VPN" and subnet.get("gateway") in (None, "")
            if state not in ("configured", "none", "unknown"):
                errors.append("Select Gateway Configured, No Gateway or Not Yet Known: " + identifier)
            elif state == "configured":
                if ipv6:
                    from .network_interfaces import canonical_ip
                    from .ipam_validation import live_ip_belongs_to_subnet
                    address = canonical_ip(subnet.get('gateway'))
                    usable = bool(address and str(address) == subnet['gateway']
                                  and live_ip_belongs_to_subnet(subnet['gateway'], cidr))
                else:
                    usable = gateway is not None and parsed["start"] < gateway < parsed["end"]
                if not usable:
                    errors.append("Enter a usable gateway within " + str(cidr) + ": " + identifier)
            elif "gatewayState" in subnet:
                if "gateway" in subnet:
                    errors.append("Omit Gateway IP when no gateway is configured: " + identifier)
            elif not legacy_blank:
                errors.append("Network requires a usable gateway: " + identifier)
            if "purpose" in subnet and subnet["purpose"] not in ("LAN", "Management", "VPN"):
                errors.append("Select LAN, Management or VPN purpose: " + identifier)
        else:
            if "gatewayState" in subnet:
                errors.append("Gateway state applies only to addressable networks: " + identifier)
            if kind == "loopback" and parsed["prefix"] != (128 if ipv6 else 32):
                errors.append(("Loopback requires /128: " if ipv6 else "Loopback requires /32: ") + identifier)
            if subnet.get("gateway") is not None and subnet["gateway"] != "":
                errors.append(kind + " must not have a gateway: " + identifier)
            if subnet.get("vlan") is not None and subnet["vlan"] != "":
                errors.append(kind + " must not have a VLAN: " + identifier)
    return errors


def dhcp_pool_bounds(subnet):
    """Return inclusive numeric bounds and excluded gateway, or no pool."""
    if "dhcpPool" not in subnet:
        return None
    pool = subnet["dhcpPool"]
    network = parse_hierarchy_cidr(subnet.get("cidr"), 23, 30)
    if subnet.get("kind", "network") != "network" or not network or not network["aligned"]:
        raise ValueError("DHCP pools require a valid addressable subnet")
    if not isinstance(pool, dict):
        raise ValueError("Invalid DHCP pool configuration")
    gateway = _ip_number(subnet.get("gateway"))
    first, last = network["start"] + 1, network["end"] - 1
    if pool == {"mode": "all"}:
        return first, last, gateway
    if set(pool) != {"mode", "from", "to"} or pool["mode"] != "custom":
        raise ValueError("Choose all eligible addresses or a custom DHCP range")
    start, end = _ip_number(pool["from"]), _ip_number(pool["to"])
    if start is None or end is None or not first <= start <= end <= last:
        raise ValueError("DHCP range must be in ascending order within usable subnet addresses")
    if gateway is not None and start <= gateway <= end:
        raise ValueError("Custom DHCP range must exclude the gateway")
    return start, end, gateway


def validate_dhcp_pools(state):
    """Check pool conflicts against actual inventory without creating allocations."""
    from .dhcp_claims import validate_claims
    errors = []
    for subnet in state['subnets']:
        try:
            dhcp_pool_bounds(subnet)
        except ValueError as error:
            errors.append(str(error))
    return errors or validate_claims(state)


def validate_subnet_mutation(record, existing, state):
    """Require explicit choices for new networks without rewriting older records.

    The same rules protect both inventory save routes. Imports can still load
    historical networks which predate purposes; opening them never assigns one.
    """
    if (existing and existing.get("kind") == "container" and
            (record is None or record.get("kind") != "container") and
            any(vlan.get("parentId") == existing["id"] for vlan in state["vlans"])):
        raise ValueError("This IP Address Block still scopes VLANs. Resolve those VLANs before changing or deleting the block.")
    if record is None or record.get("kind", "network") not in ("network", "container"):
        return
    if existing is None or record.get("name") != existing.get("name"):
        if not isinstance(record.get("name"), str) or not record["name"].strip():
            raise ValueError("A subnet or IP Address Block name is required.")
    if record.get("kind") == "container":
        return
    # Older duplicate names stay usable until someone deliberately renames a subnet.
    if existing is None or record.get("name") != existing.get("name"):
        name = record["name"].strip().lower()
        if any(other.get("id") != record.get("id") and
               other.get("kind", "network") == "network" and
               isinstance(other.get("name"), str) and
               other["name"].strip().lower() == name
               for other in state["subnets"]):
            raise ValueError("A subnet with this name already exists: " + record["name"].strip() + ". Choose a unique subnet name.")
    if existing is None and "gatewayState" not in record:
        raise ValueError("Select Gateway Configured, No Gateway or Not Yet Known for each new subnet.")
    if existing is not None and "gatewayState" in existing and "gatewayState" not in record:
        raise ValueError("A recorded gateway state cannot be cleared.")
    if existing is None:
        if record.get("purpose") not in ("LAN", "Management", "VPN"):
            raise ValueError("Select LAN, Management or VPN for each new subnet.")
        for key in ("vlan", "gateway"):
            if key in record and record[key] in (None, ""):
                raise ValueError("Omit an unassigned " + key + " on a new subnet.")
    if isinstance(record.get("vlan"), bool):
        raise ValueError("VLAN must be an integer from 1 to 4094.")
    if existing and "purpose" in existing and "purpose" not in record:
        raise ValueError("An assigned subnet purpose cannot be cleared.")
    from .ipam_validation import live_ip_belongs_to_subnet
    from .network_interfaces import canonical_ip, owning_addresses
    if existing and record.get("cidr") != existing.get("cidr"):
        if (any(row['mode'] == 'managed' and live_ip_belongs_to_subnet(row['address'], existing.get('cidr'))
                for d in state["devices"] for row in owning_addresses(d, state)) or
                any(live_ip_belongs_to_subnet(ip, existing.get("cidr")) for ip in state["ipAllocations"])):
            raise ValueError("CIDR cannot be changed while devices or IPAM allocations depend on the subnet.")
    gateway = record.get("gateway")
    if not gateway:
        return
    target = canonical_ip(gateway, historical=True)
    owners = [d for d in state["devices"] for row in owning_addresses(d, state)
              if target is not None and canonical_ip(row['address'], historical=True) == target]
    allocations = [a for ip, a in state["ipAllocations"].items()
                   if target is not None and canonical_ip(ip, historical=True) == target]
    allocation = allocations[0] if len(allocations) == 1 else None
    permitted = (existing is not None and canonical_ip(existing.get("gateway"), historical=True) == target and
                 len(owners) == 1 and
                 owners[0].get("type") in ("Firewall", "Router", "Layer 3 Switch") and
                 allocation is not None and
                 allocation.get("deviceId") == owners[0]["id"] and
                 (not allocation.get("reservedForDeviceId") or
                  allocation["reservedForDeviceId"] == owners[0]["id"]))
    if (owners or allocations) and not permitted:
        raise ValueError("Gateway IP is already assigned or reserved. "
                         "Release that address before using it as a gateway.")
