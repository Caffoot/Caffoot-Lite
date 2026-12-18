"""Populate documented physical ports, a cable, VLAN membership and power for recovery."""
from contextlib import closing, redirect_stdout
import io
import json


CONNECTED_RECOVERY_COUNTS = {
    'connected_physical_ports': 2,
    'connected_network_endpoints': 2,
    'connected_network_cables': 1,
    'connected_vlan_memberships': 1,
    'connected_vlan_tagged_memberships': 1,
    'connected_power_feeds': 1,
}
CONNECTED_RECOVERY_FIELDS = ('physicalPorts', 'endpoints', 'cables', 'vlanMemberships', 'powerConnections')


def connected_recovery_view(inventory):
    """Keep the exact identities and documented relationships returned by the application."""
    return {field: inventory[field] for field in CONNECTED_RECOVERY_FIELDS}


def seed_connected_recovery(db, actor):
    """Save fictional records through the same service paths as the HTTP routes."""
    from backend.connected_infrastructure import change_connected_inventory, read_connected_inventory
    from backend.device_saves import create_device

    assert db.execute('PRAGMA user_version').fetchone() == (39,)
    assert db.execute('SELECT max(version) FROM schema_migrations').fetchone() == (39,)
    for identity, name, kind, details in (
        ('recovery-network-switch', 'Fictional Recovery Switch', 'Switch', {'portCount': 4, 'powerInputCount': 1}),
        ('recovery-network-router', 'Fictional Recovery Router', 'Router', {'portCount': 2}),
        ('recovery-power-ups', 'Fictional Recovery UPS', 'UPS', {'powerOutlets': 2}),
    ):
        create_device(db, actor, dict(id=identity, name=name, type=kind, status='Active',
                                     mountType='On A Desk', location='Unknown', primaryIp='', typeDetails=details))
    vlan_id = 'recovery-connected-vlan'
    vlan = dict(id=vlan_id, name='Fictional Recovery VLAN', vlanId=409, parentId=None)
    with db:
        db.execute('INSERT INTO inventory_vlans VALUES (?,?,(SELECT COALESCE(MAX(ordinal),-1)+1 FROM inventory_vlans))',
                   (vlan_id, json.dumps(vlan)))
    blank = dict(untaggedState='not-recorded', untaggedVlanId=None, taggedState='not-recorded', taggedVlanIds=[])
    tagged = dict(blank, taggedState='selected', taggedVlanIds=[vlan_id])
    path = '/api/inventory/'
    saved = change_connected_inventory(db, actor, path + 'network-port-details', dict(
        endpoint=dict(kind='physical', deviceId='recovery-network-switch', position=3),
        connection=dict(endpoint=dict(kind='physical', deviceId='recovery-network-router', position=2),
                        poeSource=None, expected=None),
        vlanMembership=dict(record=tagged, expected=blank),
    ))
    power = dict(id='recovery-ups-to-switch', inputDeviceId='recovery-network-switch',
                 inputAccessoryId=None, inputNumber=1, sourceDeviceId='recovery-power-ups',
                 sourceAccessoryId=None, sourceLocationId=None, sourceSocketId=None, outletNumber=2)
    change_connected_inventory(db, actor, path + 'power-connections', dict(record=power, expected=None))
    view = connected_recovery_view(read_connected_inventory(db, actor, path + 'connected-infrastructure'))
    assert view['cables'] == [saved['connection']]
    assert view['vlanMemberships'] == {saved['endpointId']: tagged}
    assert view['powerConnections'] == [power]
    assert db.execute('PRAGMA foreign_key_check').fetchall() == []
    assert db.execute('PRAGMA integrity_check').fetchall() == [('ok',)]
    return view


def seed_final_with_connected_recovery(previous_seed, connect):
    """Keep all existing fixture data and capture the populated schema-39 API view."""
    with redirect_stdout(io.StringIO()) as output:
        previous_seed()
    result = json.loads(output.getvalue())
    with closing(connect()) as db:
        actor, = db.execute("SELECT id FROM accounts WHERE username='restore-owner'").fetchone()
        result['connectedInfrastructure'] = seed_connected_recovery(db, actor)
    print(json.dumps(result))
