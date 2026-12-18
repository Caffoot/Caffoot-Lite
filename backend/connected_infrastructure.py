"""Authorised connected inventory reads and atomic Network Port Details saves."""
from .infrastructure_dependencies import project_dependencies
from .inventory import read_shared_location_names
from .network_connectivity import (MAX_SOCKET_BATCH, create_wall_sockets, network_connectivity, network_poe_paths,
                                   record_connectivity_audit, resolve_network_endpoint, stage_delete_network_cable,
                                   stage_network_cable)
from .permissions import can_access, feature_enabled
from .power_connections import (delete_power_connection, read_power_connections, save_power_connection,
                                validate_power_cycles)
from .vlan_memberships import read_vlan_memberships, stage_vlan_membership


CONNECTED_READ_ROUTES = ("/api/inventory/connected-infrastructure", "/api/inventory/power-connections")
CONNECTED_WRITE_ROUTES = ("/api/inventory/network-port-details", "/api/inventory/wall-sockets",
                          "/api/inventory/power-connections", "/api/inventory/power-connections/delete")


def _locations(connection, visible_ids):
    names = read_shared_location_names(connection)
    ids_by_name = {name: identity for identity, name in connection.execute(
        "SELECT id,name FROM connected_locations") if identity in visible_ids}
    return [{"id": ids_by_name.get(name), "name": name} for name in names]


def read_connected_inventory(connection, account_id, path):
    sections = {section for section in ("Devices", "IPAM", "Racks")
                if can_access(connection, account_id, section)}
    if not sections or path == "/api/inventory/power-connections" and not sections.intersection(("Devices", "Racks")):
        raise PermissionError("Connected inventory is unavailable with your current access")
    graph = network_connectivity(connection, account_id)
    power = read_power_connections(connection, account_id)
    sockets = graph["sockets"]
    if path == "/api/inventory/power-connections":
        sockets = [socket for socket in sockets if socket["kind"] == "power"]
    location_ids = {row["locationId"] for row in sockets}
    location_ids.update(record["sourceLocationId"] for record in power if record["sourceLocationId"] is not None)
    locations = _locations(connection, location_ids) if sections.intersection(("Devices", "Racks")) else []
    result = {"powerConnections": power, "sockets": sockets, "locations": locations}
    if path == "/api/inventory/connected-infrastructure":
        poe_paths = network_poe_paths(connection, account_id)
        result.update(graph, socketBatchLimit=MAX_SOCKET_BATCH, vlanMemberships=read_vlan_memberships(connection, account_id),
                      poeEdges=[list(edge) for edge in sorted({path[:2] for path in poe_paths})],
                      poePaths=[list(path) for path in poe_paths],
                      dependencies=project_dependencies(connection, account_id))
    return result


def _reviewed_device_reference(reference, device_id, references):
    """Replace request-local keys using the validated Device draft, never by name."""
    if device_id is None or not isinstance(reference, dict) or reference.get("deviceId") != device_id:
        return reference
    updated = dict(reference)
    for field in ("interfaceId", "groupId"):
        key = updated.get(field)
        aliases = (references or {}).get(field, {})
        if isinstance(key, str) and key in aliases:
            updated[field] = aliases[key]
    return updated


def stage_network_port_details(connection, account_id, payload, *, owner_device_id=None, references=None):
    """Apply one reviewed port draft in the caller's inventory transaction."""
    if not connection.in_transaction:
        raise RuntimeError("Network Port Details require an inventory transaction")
    if not isinstance(payload, dict):
        raise ValueError("Invalid Network Port Details")
    if (set(payload) not in ({"endpoint", "connection"}, {"endpoint", "vlanMembership"},
                             {"endpoint", "connection", "vlanMembership"})):
        raise ValueError("Choose a network connection or VLAN membership to save")
    connection_change = payload.get("connection")
    if "connection" in payload and (not isinstance(connection_change, dict) or
                                    set(connection_change) != {"endpoint", "poeSource", "expected"}):
        raise ValueError("Invalid network connection fields")
    membership = payload.get("vlanMembership")
    if "vlanMembership" in payload and (not isinstance(membership, dict) or
                                       set(membership) != {"record", "expected"}):
        raise ValueError("Invalid VLAN membership fields")

    if membership and not can_access(connection, account_id, "IPAM"):
        raise PermissionError("VLAN membership is unavailable with your current access")
    if owner_device_id is not None and not feature_enabled(connection, "Devices"):
        raise PermissionError("Devices feature is disabled")
    endpoint = resolve_network_endpoint(
        connection, account_id, _reviewed_device_reference(payload["endpoint"], owner_device_id, references),
        owner_device_id=owner_device_id,
        allow_ordinary=connection_change is not None and connection_change["endpoint"] is not None)
    result = {"status": "saved", "endpointId": endpoint}
    if connection_change:
        target = _reviewed_device_reference(connection_change["endpoint"], owner_device_id, references)
        source = connection_change["poeSource"]
        before = connection_change["expected"]
        if before is not None and (
                not isinstance(before, dict) or set(before) != {"id", "endpointA", "endpointB", "poeSource"}
                or not isinstance(before["id"], str) or not before["id"]
                or endpoint not in (before["endpointA"], before["endpointB"])):
            raise ValueError("Reopen the editor and review the connection for this port")
        if target is None:
            if before is None or source is not None:
                raise ValueError("Review the saved network connection before disconnecting")
            stage_delete_network_cable(connection, account_id, cable_id=before["id"], expected=before,
                                       validate_power=validate_power_cycles)
            result["connection"] = None
        else:
            result["connection"] = stage_network_cable(
                connection, account_id, endpoint_a=endpoint, endpoint_b=target, poe_source=source,
                cable_id=before["id"] if before is not None else None, expected=before,
                validate_power=validate_power_cycles)
    if membership:
        stage_vlan_membership(connection, account_id, endpoint, membership["record"],
                              expected=membership["expected"])
    return result


def stage_device_port_details(connection, account_id, drafts, *, owner_device_id, references):
    """Stage all explicitly changed port sections in the one Device transaction."""
    drafts = drafts if isinstance(drafts, list) else [drafts]
    if not drafts or len(drafts) > 100:
        raise ValueError("Choose up to 100 changed Network Ports")
    seen = set()
    for draft in drafts:
        result = stage_network_port_details(connection, account_id, draft, owner_device_id=owner_device_id,
                                            references=references)
        if result['endpointId'] in seen:
            raise ValueError('Review this Network Port only once per Device save')
        seen.add(result['endpointId'])


def _save_network_port_details(connection, account_id, payload):
    connection.execute("BEGIN IMMEDIATE")
    try:
        result = stage_network_port_details(connection, account_id, payload)
        connection.commit()
        return result
    except BaseException:
        connection.rollback()
        raise

def _power_audit(connection, account_id, previous, proposed):
    sections = set()
    for feed in (previous, proposed):
        if feed is None:
            continue
        if feed["inputDeviceId"] or feed["sourceDeviceId"] or feed["sourceSocketId"]:
            sections.add("Devices")
        if feed["inputAccessoryId"] or feed["sourceAccessoryId"]:
            sections.add("Racks")
    record = proposed or previous
    device_id, accessory_id = record["inputDeviceId"], record["inputAccessoryId"]
    if device_id:
        row = connection.execute("SELECT name FROM inventory_devices WHERE id=?", (device_id,)).fetchone()
    else:
        row = connection.execute(
            "SELECT json_extract(record_json,'$.name') FROM inventory_rack_accessories WHERE id=?",
            (accessory_id,)).fetchone()
    label = row[0] if row and isinstance(row[0], str) and row[0].strip() else "Power Connection"
    action = "Deleted" if proposed is None else "Created" if previous is None else "Updated"
    record_connectivity_audit(connection, account_id, kind="Power Connection", action=action,
                              label=label, required_sections=sections)


def change_connected_inventory(connection, account_id, path, payload):
    if path == "/api/inventory/network-port-details":
        return _save_network_port_details(connection, account_id, payload)
    if path == "/api/inventory/wall-sockets" and set(payload) == {"location", "kind", "references"}:
        records = create_wall_sockets(connection, account_id, location=payload["location"],
                                      kind=payload["kind"], references=payload["references"])
        return {"status": "saved", "sockets": records}
    if path == "/api/inventory/power-connections" and set(payload) in (
            {"record", "expected"}, {"record", "expected", "sourceLocation"}):
        record = save_power_connection(connection, account_id, payload["record"], expected=payload["expected"],
                                       source_location=payload.get("sourceLocation"), audit=_power_audit)
        return {"status": "saved", "record": record}
    if path == "/api/inventory/power-connections/delete" and set(payload) == {"id", "expected"}:
        delete_power_connection(connection, account_id, payload["id"], expected=payload["expected"],
                                audit=_power_audit)
        return {"status": "deleted"}
    raise ValueError("Invalid connected inventory request")
