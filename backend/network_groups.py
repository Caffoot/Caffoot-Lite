"""Optional filing groups, independent of CIDR parents and VLAN domains."""
import json
from datetime import datetime, timezone

from .audit_events import attribute_event, audit_subject, safe_inventory_differences
from .permissions import can_access


def validate_network_groups(state):
    """Reject missing memberships and ambiguous group names without adopting networks."""
    groups = state.get('networkGroups', [])
    if not isinstance(groups, list):
        return ['Network Groups must be a list.']
    names, identities = set(), set()
    for group in groups:
        if (not isinstance(group, dict) or set(group) - {'id', 'name', 'description'} or
                not isinstance(group.get('id'), str) or not group['id'].strip() or len(group['id']) > 160 or
                not isinstance(group.get('name'), str) or not group['name'].strip() or
                group['name'] != group['name'].strip() or len(group['name']) > 120 or
                any(ord(c) < 32 or ord(c) == 127 for c in group['name']) or
                not isinstance(group.get('description', ''), str) or len(group.get('description', '')) > 500):
            return ['Enter a Network Group name of up to 120 characters and an optional description of up to 500 characters.']
        if group['id'] in identities or group['name'].casefold() in names:
            return ['A Network Group with this name or reference already exists. Choose a unique name.']
        identities.add(group['id'])
        names.add(group['name'].casefold())
    for subnet in state['subnets']:
        if 'networkGroupId' in subnet and (subnet.get('kind', 'network') != 'network' or
                not isinstance(subnet['networkGroupId'], str) or subnet['networkGroupId'] not in identities):
            return ['Choose an existing Network Group, or leave the network ungrouped.']
    return []


def change_network_group(connection, account_id, identifier, record, *, expected, expected_members):
    """Compare the reviewed record and members under the same writer lock as the save."""
    from .inventory import reconstruct_inventory
    if not can_access(connection, account_id, 'IPAM', edit=True):
        raise PermissionError('IPAM edit permission required')
    if (not isinstance(identifier, str) or not identifier.strip() or len(identifier) > 160 or
            record is not None and (not isinstance(record, dict) or record.get('id') != identifier)):
        raise ValueError('Invalid Network Group record')
    connection.execute('BEGIN IMMEDIATE')
    try:
        if not can_access(connection, account_id, 'IPAM', edit=True):
            raise PermissionError('IPAM edit permission was revoked')
        state = reconstruct_inventory(connection)
        previous = next((g for g in state['networkGroups'] if g['id'] == identifier), None)
        members = [s for s in state['subnets'] if s.get('networkGroupId') == identifier]
        if (previous != expected or not isinstance(expected_members, list) or any(not isinstance(s, dict) for s in expected_members) or
                sorted(members, key=lambda s: s['id']) != sorted(expected_members, key=lambda s: str(s.get('id'))) ):
            raise ValueError('Network Group or its members changed. Refresh and review again.')
        if previous is None and record is None:
            raise ValueError('Network Group no longer exists')
        state['networkGroups'] = [g for g in state['networkGroups'] if g['id'] != identifier]
        if record is not None:
            state['networkGroups'].append(record)
        else:
            for subnet in members:
                del subnet['networkGroupId']
        errors = validate_network_groups(state)
        if errors:
            raise ValueError(errors[0])
        if previous == record:
            connection.rollback()
            return
        fields = [key for key in ('name', 'description') if previous and record and
                  previous.get(key, '') != record.get(key, '')]
        changes = [dict(action='Created' if previous is None else 'Deleted' if record is None else 'Updated',
                        kind='Network Group', label=(record or previous)['name'], fields=fields,
                        **audit_subject('Network Group', identifier, (record or previous)['name']),
                        **safe_inventory_differences(previous, record, 'networkGroups'))]
        if record is None:
            for subnet in members:
                connection.execute('UPDATE inventory_subnets SET record_json=? WHERE id=?',
                                   (json.dumps(subnet, ensure_ascii=False, allow_nan=False), subnet['id']))
                changes.append(dict(action='Updated', kind='Subnet', label=subnet['name'], fields=['networkGroupId'],
                                    **audit_subject('Subnet', subnet['id'], subnet['name']),
                                    **safe_inventory_differences(dict(subnet, networkGroupId=identifier), subnet, 'subnets', network_groups=[previous])))
            connection.execute('DELETE FROM inventory_network_groups WHERE id=?', (identifier,))
        elif previous is None:
            ordinal = connection.execute('SELECT coalesce(max(ordinal),-1)+1 FROM inventory_network_groups').fetchone()[0]
            connection.execute('INSERT INTO inventory_network_groups VALUES(?,?,?)',
                               (identifier, json.dumps(record, ensure_ascii=False, allow_nan=False), ordinal))
        else:
            connection.execute('UPDATE inventory_network_groups SET record_json=? WHERE id=?',
                               (json.dumps(record, ensure_ascii=False, allow_nan=False), identifier))
        # Keep every deliberate membership change visible without a giant audit row.
        for offset in range(0, len(changes), 60):
            event = dict(at=datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'), reason='Inventory saved',
                         changes=changes[offset:offset+60], omitted=0)
            connection.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                               (json.dumps(attribute_event(connection, account_id, event), ensure_ascii=False),))
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
