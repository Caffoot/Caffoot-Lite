"""Apply IPAM catalogue changes and per-port assignments in the caller's transaction."""
import time

from .device_edit_reservations import active_device_reservation
from .infrastructure_schema import scope_key, has_infrastructure
from .permissions import can_access


def prune_points(connection):
    connection.execute("""DELETE FROM connection_points WHERE location IS NULL
        AND NOT EXISTS (SELECT 1 FROM physical_links WHERE source=connection_points.id OR target=connection_points.id)
        AND NOT EXISTS (SELECT 1 FROM port_memberships WHERE point=connection_points.id)""")


def remove_port_references(connection, account_id, identity):
    affected = connection.execute("""SELECT DISTINCT p.device FROM connection_points p
        JOIN port_memberships m ON p.id=m.point LEFT JOIN port_tags t ON t.point=p.id
        WHERE m.native=? OR t.vlan=?""", (identity, identity)).fetchall()
    if not affected:
        return
    if not can_access(connection, account_id, 'Devices', edit=True):
        raise PermissionError('You do not have permission to make this change.')
    if any(active_device_reservation(connection, device, int(time.time())) for device, in affected):
        raise ValueError('Finish the affected Device edits before deleting this VLAN.')
    # Removing the native assignment resets this port, including all its tags.
    connection.execute('DELETE FROM port_memberships WHERE native=?', (identity,))
    connection.execute('DELETE FROM port_tags WHERE vlan=?', (identity,))
    connection.execute("""DELETE FROM port_memberships WHERE native IS NULL AND NOT native_none
        AND NOT tagged_none AND NOT EXISTS (SELECT 1 FROM port_tags WHERE point=port_memberships.point)""")
    connection.executemany('UPDATE inventory_devices SET revision=revision+1 WHERE id=?', affected)
    prune_points(connection)


def stage_catalogue(connection, account_id, state, operations):
    """Resolve links under the lock before any records are replaced or removed."""
    if not has_infrastructure(connection):
        return []
    links = dict(connection.execute('SELECT subnet,vlan FROM subnet_vlans'))
    blocks = {row['id'] for row in state['subnets'] if row.get('kind') == 'container'}
    extra = []
    for collection, identity, record, old in operations:
        if collection == 'subnets' and record is None:
            connection.execute('DELETE FROM subnet_vlans WHERE subnet=?', (identity,))
        if collection != 'vlans' or record == old:
            continue
        linked = {key for key, value in links.items() if value == identity}
        if record is None:
            if linked or any(scope_key(row, 'vlan') == scope_key(old, 'vlanId') for row in state['subnets']):
                raise ValueError('Reassign the linked subnets before deleting this VLAN.')
            remove_port_references(connection, account_id, identity)
            continue
        parent = record.get('parentId')
        if parent and (not isinstance(parent, str) or parent not in blocks):
            raise ValueError('Select an existing IP Address Block.')
        if not isinstance(record.get('name'), str) or not record['name'].strip():
            raise ValueError('Enter a VLAN name.')
        if old and linked and (old.get('parentId') or '') != (parent or ''):
            raise ValueError('Reassign linked subnets before changing the IP Address Block.')
        if old and old.get('vlanId') != record.get('vlanId'):
            for index, subnet in enumerate(state['subnets']):
                if subnet['id'] not in linked:
                    continue
                if any(item[:2] == ('subnets', subnet['id']) for item in operations):
                    raise ValueError('Save the VLAN number before editing its linked subnets.')
                updated = dict(subnet, vlan=record['vlanId'])
                state['subnets'][index] = updated
                extra.append(('subnets', subnet['id'], updated, subnet))
    for collection, identity, record, old in operations:
        if collection == 'subnets' and old and old.get('kind') == 'container' and (
                not record or record.get('kind') != 'container') and any(
                    vlan.get('parentId') == identity for vlan in state['vlans']):
            raise ValueError('Move the VLANs out of this IP Address Block first.')
    return extra


def save_associations(connection, state, operations):
    """Only associate a reviewed selection, never a coincidental later number match."""
    if not has_infrastructure(connection):
        return
    catalogue = {scope_key(row, 'vlanId'): row['id'] for row in state['vlans']}
    for collection, identity, record, old in operations:
        if collection == 'vlans' and record:
            connection.execute('INSERT OR IGNORE INTO vlan_definitions VALUES(?)', (identity,))
            if old and not old.get('parentId') and record.get('parentId'):
                matches = [s for s in state['subnets'] if scope_key(s, 'vlan') == scope_key(record, 'vlanId')]
                if len(matches) == 1 and old.get('vlanId') == record.get('vlanId'):
                    connection.execute('INSERT OR IGNORE INTO subnet_vlans VALUES(?,?)', (matches[0]['id'], identity))
        if collection != 'subnets' or not record:
            continue
        key = scope_key(record, 'vlan')
        if old and key == scope_key(old, 'vlan'):
            continue
        connection.execute('DELETE FROM subnet_vlans WHERE subnet=?', (identity,))
        if key and key in catalogue:
            connection.execute('INSERT INTO subnet_vlans VALUES(?,?)', (identity, catalogue[key]))


def assign_membership(connection, point, native, tags):
    if tags is not None and (not isinstance(tags, list) or any(not isinstance(tag, str) for tag in tags)
                             or len(tags) != len(set(tags))):
        raise ValueError('Choose each tagged VLAN only once.')
    if native is not None and native is not False and not isinstance(native, str):
        raise ValueError('Choose one untagged VLAN.')
    if native in (tags or []):
        raise ValueError('Choose different tagged and untagged VLANs.')
    for identity in (tags or []) + ([native] if isinstance(native, str) else []):
        if not connection.execute('SELECT 1 FROM inventory_vlans WHERE id=?', (identity,)).fetchone():
            raise ValueError('Select a current VLAN from IPAM.')
    connection.execute('DELETE FROM port_memberships WHERE point=?', (point,))
    if native is not None or tags is not None:
        connection.execute('INSERT INTO port_memberships VALUES(?,?,?,?)',
                           (point, native or None, native is False, tags == []))
        connection.executemany('INSERT INTO port_tags VALUES(?,?)', [(point, tag) for tag in tags or []])
