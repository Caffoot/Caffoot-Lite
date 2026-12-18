"""Store explicitly documented VLAN choices against stable physical ports."""
import json
from datetime import datetime, timezone

from .audit_events import attribute_event, audit_subject
from .permissions import can_access


NOT_RECORDED = "not-recorded"
NOT_A_MEMBER = "not-a-member"
SELECTED = "selected"
MEMBERSHIP_STATES = (NOT_RECORDED, NOT_A_MEMBER, SELECTED)


def create_vlan_membership_tables(connection):
    """Create independent port and VLAN references without rewriting inventory."""
    connection.execute("""
        CREATE TABLE connected_vlan_memberships (
            endpoint_id TEXT PRIMARY KEY NOT NULL REFERENCES connected_network_endpoints(id),
            untagged_state TEXT NOT NULL CHECK(untagged_state IN ('not-recorded','not-a-member','selected')),
            untagged_vlan_id TEXT REFERENCES inventory_vlans(id),
            tagged_state TEXT NOT NULL CHECK(tagged_state IN ('not-recorded','not-a-member','selected')),
            CHECK((untagged_state='selected') = (untagged_vlan_id IS NOT NULL)),
            CHECK(untagged_state<>'not-recorded' OR tagged_state<>'not-recorded')
        )
    """)
    connection.execute("""
        CREATE TABLE connected_vlan_tagged_memberships (
            endpoint_id TEXT NOT NULL REFERENCES connected_vlan_memberships(endpoint_id),
            vlan_id TEXT NOT NULL REFERENCES inventory_vlans(id),
            PRIMARY KEY(endpoint_id, vlan_id)
        )
    """)
    connection.execute("CREATE INDEX connected_untagged_vlan ON connected_vlan_memberships(untagged_vlan_id)")
    connection.execute("CREATE INDEX connected_tagged_vlan ON connected_vlan_tagged_memberships(vlan_id)")


def has_vlan_membership_storage(connection):
    """Check whether the connected inventory migration is present."""
    return connection.execute("""
        SELECT 1 FROM sqlite_schema WHERE type='table' AND name='connected_vlan_memberships'
    """).fetchone() is not None


def validate_vlan_membership_storage(connection):
    """Fail closed if saved tag rows contradict a port's documented choice."""
    if (connection.execute("PRAGMA foreign_key_check(connected_vlan_memberships)").fetchone() or
            connection.execute("PRAGMA foreign_key_check(connected_vlan_tagged_memberships)").fetchone() or
            connection.execute("""
                SELECT 1 FROM connected_vlan_memberships AS m
                JOIN connected_network_endpoints AS e ON e.id=m.endpoint_id
                WHERE e.kind NOT IN ('interface','group','patch','physical') LIMIT 1
            """).fetchone() or connection.execute("""
        SELECT 1 FROM connected_vlan_memberships AS m
        LEFT JOIN connected_vlan_tagged_memberships AS t ON t.endpoint_id=m.endpoint_id
        GROUP BY m.endpoint_id
        HAVING (m.tagged_state='selected') <> (count(t.vlan_id)>0)
            OR max(t.vlan_id=m.untagged_vlan_id)=1
        LIMIT 1
    """).fetchone()):
        raise ValueError("Saved port VLAN memberships are inconsistent.")


def has_vlan_membership_data(connection):
    """Whether legacy import would lose any documented port choices."""
    return has_vlan_membership_storage(connection) and bool(
        connection.execute("SELECT 1 FROM connected_vlan_memberships LIMIT 1").fetchone())


def require_vlan_unreferenced(connection, vlan_id):
    """Reject VLAN deletion without revealing its equipment or ports."""
    if not has_vlan_membership_storage(connection):
        return
    if (connection.execute("SELECT 1 FROM connected_vlan_memberships WHERE untagged_vlan_id=? LIMIT 1",
                           (vlan_id,)).fetchone() or
            connection.execute("SELECT 1 FROM connected_vlan_tagged_memberships WHERE vlan_id=? LIMIT 1",
                               (vlan_id,)).fetchone()):
        raise ValueError("Resolve existing memberships before deleting this VLAN.")


def _membership_choices(record):
    fields = {"untaggedState", "untaggedVlanId", "taggedState", "taggedVlanIds"}
    if not isinstance(record, dict) or set(record) != fields:
        raise ValueError("Invalid VLAN membership choices.")
    untagged, tagged = record["untaggedState"], record["taggedState"]
    untagged_id, tagged_ids = record["untaggedVlanId"], record["taggedVlanIds"]
    if untagged not in MEMBERSHIP_STATES or tagged not in MEMBERSHIP_STATES:
        raise ValueError("Choose a valid VLAN membership state.")
    if untagged == SELECTED:
        if not isinstance(untagged_id, str) or not untagged_id:
            raise ValueError("Select one untagged VLAN.")
    elif untagged_id is not None:
        raise ValueError("The untagged choice does not select a VLAN.")
    if not isinstance(tagged_ids, list) or any(not isinstance(item, str) or not item for item in tagged_ids):
        raise ValueError("Select valid tagged VLANs.")
    if (tagged == SELECTED) != bool(tagged_ids):
        raise ValueError("Select one or more tagged VLANs, or choose another membership state.")
    if len(tagged_ids) != len(set(tagged_ids)):
        raise ValueError("Select each tagged VLAN only once.")
    if untagged_id in tagged_ids:
        raise ValueError("A VLAN cannot be tagged and untagged on the same port.")
    return dict(untaggedState=untagged, untaggedVlanId=untagged_id,
                taggedState=tagged, taggedVlanIds=sorted(tagged_ids))


def _stored_memberships(connection, endpoint_id=None):
    query = """
        SELECT m.endpoint_id, m.untagged_state, m.untagged_vlan_id, m.tagged_state, t.vlan_id
        FROM connected_vlan_memberships AS m
        LEFT JOIN connected_vlan_tagged_memberships AS t ON t.endpoint_id=m.endpoint_id
    """
    parameters = ()
    if endpoint_id is not None:
        query += " WHERE m.endpoint_id=?"
        parameters = (endpoint_id,)
    query += " ORDER BY m.endpoint_id, t.vlan_id"
    records = {}
    for identity, untagged, untagged_id, tagged, tagged_id in connection.execute(query, parameters):
        record = records.setdefault(identity, dict(untaggedState=untagged, untaggedVlanId=untagged_id,
                                                   taggedState=tagged, taggedVlanIds=[]))
        if tagged_id is not None:
            record["taggedVlanIds"].append(tagged_id)
    return records


def _membership_owner(connection, identity):
    from .network_connectivity import network_endpoint_owner

    owner = network_endpoint_owner(connection, identity)
    return owner if owner and owner["kind"] in ("interface", "group", "patch", "physical") else None


def read_vlan_memberships(connection, account_id):
    """Omit all membership details for ports or VLANs the account cannot read."""
    if not can_access(connection, account_id, "IPAM") or not has_vlan_membership_storage(connection):
        return {}
    sections = {section for section in ("Devices", "Racks") if can_access(connection, account_id, section)}
    if not sections:
        return {}
    result = {}
    for identity, record in _stored_memberships(connection).items():
        owner = _membership_owner(connection, identity)
        if owner and owner["section"] in sections:
            result[identity] = record
    return result


def _record_membership_audit(connection, account_id, owner):
    section = owner["section"]
    if section == "Devices":
        identity = owner["deviceId"]
        source = connection.execute("SELECT name FROM inventory_devices WHERE id=?", (identity,)).fetchone()
        subject = audit_subject("Device", identity, source[0] if source else None)
    else:
        identity = owner["accessoryId"]
        source = connection.execute("SELECT json_extract(record_json, '$.name') FROM inventory_rack_accessories WHERE id=?",
                                    (identity,)).fetchone()
        subject = audit_subject("Rack Accessory", identity, source[0] if source else None)
    event = {
        "at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "reason": "VLAN membership saved",
        "changes": [{
            "kind": "Device" if section == "Devices" else "Rack",
            "action": "Updated",
            "label": "VLAN Membership",
            "fields": ["VLAN membership"],
            "connectedSections": [section, "IPAM"],
            **subject,
        }],
        "omitted": 0,
    }
    connection.execute("INSERT INTO inventory_change_history(record_json) VALUES(?)",
                       (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),))


def stage_vlan_membership(connection, account_id, endpoint_id, record, *, expected):
    """Save a port's choices inside the caller's existing writer transaction."""
    if not connection.in_transaction:
        raise RuntimeError("VLAN membership changes require an inventory transaction.")
    if not can_access(connection, account_id, "IPAM"):
        raise PermissionError("Port membership is unavailable with your current access.")
    if not isinstance(endpoint_id, str) or not endpoint_id:
        raise ValueError("Select a saved network port.")
    owner = _membership_owner(connection, endpoint_id)
    if owner is None or not can_access(connection, account_id, owner["section"], edit=True):
        raise PermissionError("Port membership is unavailable with your current access.")
    from .network_connectivity import resolve_network_endpoint
    resolve_network_endpoint(connection, account_id, endpoint_id)

    proposal = _membership_choices(record)
    review = _membership_choices(expected)
    current = _stored_memberships(connection, endpoint_id).get(
        endpoint_id, dict(untaggedState=NOT_RECORDED, untaggedVlanId=None,
                          taggedState=NOT_RECORDED, taggedVlanIds=[]))
    if current != review:
        from .collection_saves import StaleIpamReview
        raise StaleIpamReview("VLAN membership changed. Refresh and review it again.")
    if current == proposal:
        return

    selected = set(proposal["taggedVlanIds"])
    if proposal["untaggedVlanId"] is not None:
        selected.add(proposal["untaggedVlanId"])
    if selected - {row[0] for row in connection.execute("SELECT id FROM inventory_vlans")}:
        raise ValueError("Select VLANs that are still available in IPAM.")

    connection.execute("DELETE FROM connected_vlan_tagged_memberships WHERE endpoint_id=?", (endpoint_id,))
    if proposal["untaggedState"] == NOT_RECORDED and proposal["taggedState"] == NOT_RECORDED:
        connection.execute("DELETE FROM connected_vlan_memberships WHERE endpoint_id=?", (endpoint_id,))
    else:
        connection.execute("""
            INSERT INTO connected_vlan_memberships(endpoint_id, untagged_state, untagged_vlan_id, tagged_state)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(endpoint_id) DO UPDATE SET untagged_state=excluded.untagged_state,
                untagged_vlan_id=excluded.untagged_vlan_id, tagged_state=excluded.tagged_state
        """, (endpoint_id, proposal["untaggedState"], proposal["untaggedVlanId"], proposal["taggedState"]))
        connection.executemany("""
            INSERT INTO connected_vlan_tagged_memberships(endpoint_id, vlan_id) VALUES (?, ?)
        """, ((endpoint_id, identity) for identity in proposal["taggedVlanIds"]))
    _record_membership_audit(connection, account_id, owner)


def save_vlan_membership(connection, account_id, endpoint_id, record, *, expected):
    """Record explicit VLAN choices atomically and recheck existing grants."""
    connection.execute("BEGIN IMMEDIATE")
    try:
        stage_vlan_membership(connection, account_id, endpoint_id, record, expected=expected)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
