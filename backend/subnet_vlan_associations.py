"""Stable VLAN identities behind the existing IPAM scope and number fields."""

from collections import defaultdict
import json
import sqlite3



def _key(record, field):
    from .normalisation_validation import _number

    if not record or (field == 'vlan' and record.get('kind') not in (None, '', 'network')):
        return None
    value = record.get(field)
    if isinstance(value, bool):
        return None
    number = _number(value)
    scope = record.get('parentId')
    if (scope is None or isinstance(scope, str)) and number.is_integer() and 1 <= number <= 4094:
        return scope or '', int(number)
    return None


def read_subnet_vlan_associations(connection):
    """Return recorded identities. The caller must enforce IPAM Read first."""
    if not _has_storage(connection):
        return {}
    return dict(connection.execute('SELECT subnet_id,vlan_id FROM connected_subnet_vlans'))


def _has_storage(connection):
    return connection.execute(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='connected_subnet_vlans'"
    ).fetchone() is not None


def _catalogue(vlans):
    scoped_vlans = defaultdict(list)
    for vlan in vlans:
        if key := _key(vlan, 'vlanId'):
            scoped_vlans[key].append(vlan)
    return scoped_vlans


def _recorded_inventory(connection, table):
    return [json.loads(raw) for raw, in connection.execute(f'SELECT record_json FROM {table}')]


def _matching_rows(subnets, vlans):
    scoped_vlans = _catalogue(vlans)
    scopes_by_number = defaultdict(set)
    candidates = [(subnet['id'], key) for subnet in subnets if (key := _key(subnet, 'vlan'))]
    for _, (scope, number) in candidates:
        scopes_by_number[number].add(scope)
    for subnet_id, key in candidates:
        matches = scoped_vlans.get(key, ())
        if len(matches) != 1:
            continue
        vlan = matches[0]
        # A missing field belongs to the historical export format, not to a
        # user's explicit choice of Unassigned. Do not adopt ambiguous records.
        if 'parentId' not in vlan and len(scopes_by_number[key[1]]) != 1:
            continue
        yield subnet_id, vlan['id']


def reset_subnet_vlan_associations(connection):
    """Release old associations before the reviewed legacy replacement."""
    if _has_storage(connection):
        connection.execute('DELETE FROM connected_subnet_vlans')


def populate_subnet_vlan_associations(connection, subnets, vlans):
    """Populate only unambiguous references after migration or reviewed import."""
    if _has_storage(connection):
        connection.executemany(
            'INSERT INTO connected_subnet_vlans VALUES (?,?)', _matching_rows(subnets, vlans))


def legacy_can_represent_subnet_vlan_associations(connection):
    """Reject destructive replacement when the old contract cannot recover an exact link."""
    associations = read_subnet_vlan_associations(connection)
    if not associations:
        return True
    legacy = dict(_matching_rows(_recorded_inventory(connection, 'inventory_subnets'),
                                 _recorded_inventory(connection, 'inventory_vlans')))
    return all(legacy.get(subnet_id) == vlan_id for subnet_id, vlan_id in associations.items())


def initialise_subnet_vlan_associations(connection):
    """Extend schema 38 once, including databases from the unshipped checkpoint."""
    if not _has_storage(connection):
        connection.execute("""
            CREATE TABLE connected_subnet_vlans (
                subnet_id TEXT PRIMARY KEY NOT NULL REFERENCES inventory_subnets(id) ON DELETE CASCADE,
                vlan_id TEXT NOT NULL REFERENCES inventory_vlans(id) ON DELETE RESTRICT
            )
        """)
        connection.execute('CREATE INDEX connected_subnet_vlans_catalogue ON connected_subnet_vlans(vlan_id)')
        populate_subnet_vlan_associations(connection,
            _recorded_inventory(connection, 'inventory_subnets'),
            _recorded_inventory(connection, 'inventory_vlans'))
    if connection.execute('PRAGMA foreign_key_check(connected_subnet_vlans)').fetchone():
        raise sqlite3.DatabaseError('Saved subnet VLAN references are inconsistent')
    for raw_subnet, raw_vlan in connection.execute(
        """SELECT s.record_json,v.record_json FROM connected_subnet_vlans a
           JOIN inventory_subnets s ON s.id=a.subnet_id JOIN inventory_vlans v ON v.id=a.vlan_id"""
    ):
        subnet_key = _key(json.loads(raw_subnet), 'vlan')
        if subnet_key is None or subnet_key != _key(json.loads(raw_vlan), 'vlanId'):
            raise sqlite3.DatabaseError('Saved subnet VLAN scope and number are inconsistent')


def drop_subnet_vlan_association(connection, subnet_id):
    """Remove a subnet's association without modifying the VLAN record."""
    if _has_storage(connection):
        connection.execute('DELETE FROM connected_subnet_vlans WHERE subnet_id=?', (subnet_id,))


def require_vlan_no_subnet_associations(connection, vlan_id):
    """Protect the stable link independently of historical compatibility fields."""
    if _has_storage(connection) and connection.execute(
        'SELECT 1 FROM connected_subnet_vlans WHERE vlan_id=? LIMIT 1', (vlan_id,)
    ).fetchone():
        raise ValueError('Delete or reassign the linked subnet before deleting this VLAN.')


def apply_subnet_vlan_updates(connection, operations, subnets, vlans):
    """Update explicit subnet choices after both sides of the reviewed write exist."""
    if not _has_storage(connection):
        return
    associations = read_subnet_vlan_associations(connection)
    reviewed_matches = dict(_matching_rows(subnets, vlans))
    for collection, identity, record, previous in operations:
        if (collection == 'vlans' and record is not None and previous is not None
                and 'parentId' not in previous and record.get('parentId')):
            # The caller allowed an explicitly reviewed, unique legacy ownership
            # decision. The unchanged subnet can now have a stable association.
            for subnet_id, vlan_id in reviewed_matches.items():
                if vlan_id == identity and subnet_id not in associations:
                    _save_association(connection, subnet_id, vlan_id)
        if collection != 'subnets' or record is None:
            continue
        next_key = _key(record, 'vlan')
        if previous is not None and _key(previous, 'vlan') == next_key:
            # Never infer a missing association on an unrelated edit.
            continue
        if identity in reviewed_matches:
            _save_association(connection, identity, reviewed_matches[identity])
        else:
            drop_subnet_vlan_association(connection, identity)


def _save_association(connection, subnet_id, vlan_id):
    connection.execute("""
        INSERT INTO connected_subnet_vlans VALUES (?,?)
        ON CONFLICT(subnet_id) DO UPDATE SET vlan_id=excluded.vlan_id
    """, (subnet_id, vlan_id))
