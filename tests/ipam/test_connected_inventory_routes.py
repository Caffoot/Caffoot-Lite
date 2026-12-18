"""Check authorised Connected Infrastructure responses and reviewed atomic writes."""
from contextlib import closing
import http.client
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import threading
import unittest
from unittest.mock import patch

from backend.http_security import session_cookie
from backend.infrastructure_dependencies import create_dependency_tables
from backend.network_connectivity import create_network_connectivity_tables
from backend.power_connections import create_power_connection_storage
from backend.request_auth import csrf_for_session
from backend.schema import initialise_database
from backend.server import Handler
from backend.sessions import _digest
from backend.vlan_memberships import create_vlan_membership_tables
from enabled_inventory import enable_inventory_features


class ConnectedInventoryRoutesTests(unittest.TestCase):
    owner_token = '1' * 64
    reader_token = '2' * 64
    origin = 'https://localhost:8080'
    base = '/api/inventory/'

    def setUp(self):
        path = Path(self.enterContext(TemporaryDirectory())) / 'connected.sqlite3'
        self.db = self.enterContext(closing(sqlite3.connect(path)))
        self.db.execute('PRAGMA foreign_keys=ON')
        initialise_database(self.db)
        enable_inventory_features(self.db)
        with self.db:
            if not self.db.execute(
                "SELECT 1 FROM sqlite_schema WHERE name='connected_network_endpoints'"
            ).fetchone():
                create_network_connectivity_tables(self.db)
                create_vlan_membership_tables(self.db)
                create_power_connection_storage(self.db)
                create_dependency_tables(self.db)
            self.db.executemany(
                'INSERT INTO accounts(id,username,password_hash,is_admin,mfa_secret,mfa_confirmed) VALUES(?,?,?,?,?,1)',
                [(1, 'owner', 'unused', 1, 'unused'), (2, 'reader', 'unused', 0, 'unused')])
            self.db.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','read')")
            self.db.executemany('INSERT INTO account_sessions VALUES(?,?,9999999999,1)',
                                [(_digest(self.owner_token), 1), (_digest(self.reader_token), 2)])
            switch = dict(id='switch', name='Workshop switch', type='Switch')
            self.db.execute('INSERT INTO inventory_devices VALUES (?,?,?,?,?)',
                            ('switch', switch['name'], json.dumps(switch), 0, 0))
            self.db.execute('INSERT INTO inventory_batch1_devices VALUES (?,?)', ('switch', json.dumps(
                {'portGroups': [{'id': 'ports', 'count': 6, 'firstPortNumber': 1}], 'networkInterfaces': []})))
            self.db.execute('INSERT INTO inventory_racks VALUES (?,?,?)',
                            ('rack', json.dumps({'id': 'rack', 'name': 'Cabinet'}), 0))
            self.db.execute('INSERT INTO inventory_rack_accessories VALUES (?,?,?,?)',
                            ('panel', 'rack', json.dumps(dict(id='panel', rackId='rack', type='patch',
                                                             name='Private panel', portCount=6)), 0))
            self.db.execute('INSERT INTO inventory_vlans VALUES (?,?,?)', ('vlan', json.dumps(
                dict(id='vlan', name='Private VLAN', vlanId=40, parentId=None)), 0))
            self.db.execute("INSERT OR REPLACE INTO inventory_settings VALUES('deviceLocations',?)",
                            (json.dumps(['Workshop']),))
        self.enterContext(patch('backend.server.DB_PATH', path))
        self.enterContext(patch('backend.server.PUBLIC_ORIGIN', self.origin))
        self.server = self.enterContext(ThreadingHTTPServer(('127.0.0.1', 0), Handler))
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(self.server.shutdown)

    def request(self, route, *, token=None, body=None, authorised=True):
        headers = {'Cookie': session_cookie(token)} if token else {}
        if body is not None:
            headers.update({'Origin': self.origin, 'Content-Type': 'application/json',
                            'X-CSRF-Token': csrf_for_session(token) if authorised else 'invalid'})
        with closing(http.client.HTTPConnection(*self.server.server_address, timeout=5)) as client:
            client.request('GET' if body is None else 'POST', route if route.startswith('/') else self.base + route,
                           headers=headers, body=json.dumps(body) if body is not None else None)
            response = client.getresponse()
            return response.status, json.loads(response.read())

    def test_shared_port_changes_commit_or_rollback_together_and_filter_reads(self):
        endpoint = dict(kind='group', deviceId='switch', groupId='ports', position=1)
        connection = dict(endpoint=dict(kind='patch', accessoryId='panel', position=1),
                          poeSource=None, expected=None)
        before = dict(untaggedState='not-recorded', untaggedVlanId=None, taggedState='not-recorded',
                      taggedVlanIds=[])
        after = dict(before, taggedState='selected', taggedVlanIds=['vlan'])
        self.assertEqual(self.request('connected-infrastructure')[0], 401)
        payload = dict(endpoint=endpoint, connection=connection,
                       vlanMembership=dict(record=dict(after, taggedVlanIds=['missing']), expected=before))
        self.assertEqual(self.request('network-port-details', token=self.owner_token,
                                      body=payload, authorised=False)[0], 403)
        self.assertEqual(self.request('network-port-details', token=self.owner_token, body=payload)[0], 400)
        for table in ('connected_network_endpoints', 'connected_network_cables',
                      'connected_vlan_memberships', 'inventory_change_history'):
            self.assertEqual(self.db.execute(f'SELECT count(*) FROM {table}').fetchone(), (0,))
        payload['vlanMembership']['record'] = after
        status, saved = self.request('network-port-details', token=self.owner_token, body=payload)
        self.assertEqual(status, 200, saved)
        status, owner = self.request('connected-infrastructure', token=self.owner_token)
        self.assertEqual(status, 200, owner)
        self.assertEqual(owner['cables'], [saved['connection']])
        self.assertEqual(owner['vlanMemberships'], {saved['endpointId']: after})
        status, reader = self.request('connected-infrastructure', token=self.reader_token)
        self.assertEqual(status, 200, reader)
        self.assertEqual([row['id'] for row in reader['endpoints']], [saved['endpointId']])
        self.assertEqual(reader['cables'], [])
        self.assertEqual(reader['vlanMemberships'], {})
        self.assertNotIn('Private panel', json.dumps(reader))
        self.assertEqual(self.request('history', token=self.reader_token), (200, {'changeHistory': []}))

        remove = dict(endpoint=saved['endpointId'],
                      connection=dict(endpoint=None, poeSource=None, expected=saved['connection']))
        self.assertEqual(self.request('network-port-details', token=self.owner_token, body=remove)[0], 200)
        status, owner = self.request('connected-infrastructure', token=self.owner_token)
        self.assertEqual(owner['cables'], [])
        self.assertEqual(owner['vlanMemberships'], {saved['endpointId']: after})

    def test_device_and_network_port_commit_or_rollback_on_create_and_reserved_edit(self):
        create = '/api/devices/create'
        edit = '/api/devices/edit/save'
        with self.db:
            subnet = dict(id='network', name='Workshop LAN', kind='network', cidr='192.0.2.0/24', gateway='192.0.2.1')
            self.db.execute('INSERT INTO inventory_subnets VALUES (?,?,?)',
                            ('network', json.dumps(subnet), 0))
            self.db.execute("UPDATE inventory_racks SET record_json=json_set(record_json, '$.heightU', 12)")
            self.db.execute("UPDATE inventory_rack_accessories SET record_json=json_set(record_json, "
                            "'$.face', 'front', '$.startU', 1, '$.heightU', 1, '$.portCount', 12)")

        def snapshot():
            return {table: self.db.execute(f'SELECT * FROM {table} ORDER BY rowid').fetchall()
                    for table in ('inventory_devices', 'inventory_ip_allocations', 'inventory_batch1_devices',
                                  'connected_network_endpoints', 'connected_network_cables',
                                  'connected_vlan_memberships', 'inventory_change_history',
                                  'device_edit_reservations')}

        clean = dict(untaggedState='not-recorded', untaggedVlanId=None,
                     taggedState='not-recorded', taggedVlanIds=[])
        valid_vlan = dict(clean, taggedState='selected', taggedVlanIds=['vlan'])
        record = dict(id='new-switch', name='Fictional Switch', type='Switch', mountType='On A Desk',
                      location='Workshop', primaryIp='192.0.2.8')
        temp_group = 'new-0123456789abcdef'
        details = dict(portGroups=[dict(id=temp_group, count=4, firstPortNumber=1)])
        local = dict(kind='group', deviceId=record['id'], groupId=temp_group, position=1)
        cable = dict(endpoint=dict(kind='patch', accessoryId='panel', position=1),
                     poeSource='a', expected=None)
        body = dict(record=record, networking=dict(details=details, reviews={}), portDetails=dict(
            endpoint=local, connection=cable, vlanMembership=dict(
                expected=clean, record=dict(valid_vlan, taggedVlanIds=['missing']))))
        before = snapshot()
        status, response = self.request(create, token=self.owner_token, body=body)
        self.assertEqual(status, 400, response)
        self.assertIn('VLAN', response['error'])
        self.assertEqual(before, snapshot(), 'Rejected VLAN leaves no Device, address, cable or audit changes')
        body['portDetails']['vlanMembership']['record'] = valid_vlan
        status, response = self.request(create, token=self.owner_token, body=body)
        self.assertEqual(status, 200, response)
        initial = self.request('connected-infrastructure', token=self.owner_token)[1]
        endpoint = next(row for row in initial['endpoints'] if row.get('deviceId') == record['id'])
        initial_cable = initial['cables'][0]
        self.assertEqual(initial_cable['poeSource'], endpoint['id'])
        self.assertNotEqual(endpoint['groupId'], temp_group)
        self.assertEqual(initial['vlanMemberships'][endpoint['id']], valid_vlan)
        self.assertEqual(self.db.execute(
            "SELECT json_extract(record_json,'$.deviceId') FROM inventory_ip_allocations WHERE ip='192.0.2.8'"
        ).fetchone(), (record['id'],))

        reserved = self.request('/api/devices/edit/start', token=self.owner_token, body={'deviceId': record['id']})
        self.assertEqual(reserved[0], 200, reserved[1])
        updated_vlan = dict(clean, untaggedState='selected', untaggedVlanId='vlan')
        update = dict(deviceId=record['id'], revision=reserved[1]['revision'],
                      record=dict(record, notes='Reviewed', primaryIp='192.0.2.9'),
                      portDetails=dict(endpoint=endpoint['id'], connection={
                          **cable, 'endpoint': dict(kind='patch', accessoryId='panel', position=2),
                          'expected': {**initial_cable, 'poeSource': None}},
                          vlanMembership=dict(expected=valid_vlan, record=updated_vlan)))
        before = snapshot()
        bad = self.request(edit, token=self.owner_token, body=update)
        self.assertEqual(bad[0], 400, bad[1])
        self.assertEqual(before, snapshot(), 'Stale cable cannot write or release the edit reservation')

        update['portDetails']['connection']['expected'] = initial_cable
        bad = self.request(edit, token=self.owner_token, body={**update, 'section': 'IPAM'})
        self.assertEqual(bad[0], 403, bad[1])
        self.assertEqual(before, snapshot())
        foreign = next(row for row in initial['endpoints'] if row['id'] != endpoint['id'])
        bad = self.request(edit, token=self.owner_token, body={
            **update, 'portDetails': {**update['portDetails'], 'endpoint': foreign['id']}})
        self.assertEqual(bad[0], 400, bad[1])
        self.assertEqual(before, snapshot())

        saved = self.request(edit, token=self.owner_token, body=update)
        self.assertEqual(saved[0], 200, saved[1])
        final = self.request('connected-infrastructure', token=self.owner_token)[1]
        self.assertEqual(final['cables'][0]['id'], initial_cable['id'])
        self.assertEqual(final['cables'][0]['poeSource'], endpoint['id'])
        self.assertEqual(final['vlanMemberships'][endpoint['id']], updated_vlan)
        self.assertEqual(self.db.execute(
            "SELECT json_extract(record_json,'$.primaryIp'),json_extract(record_json,'$.notes') "
            "FROM inventory_devices WHERE id=?", (record['id'],)).fetchone(), ('192.0.2.9', 'Reviewed'))
        self.assertEqual(self.db.execute('SELECT * FROM device_edit_reservations').fetchall(), [])

        # Devices Edit can change its own record, but Racks Read cannot save the cable.
        with self.db:
            self.db.execute("UPDATE account_permission_overrides SET level='edit' "
                            "WHERE account_id=2 AND section='Devices'")
            self.db.execute("INSERT INTO account_permission_overrides VALUES(2,'Racks','read')")
        denied = dict(record=dict(record, id='denied', name='Denied Device', primaryIp=''),
                      networking=dict(details=details, reviews={}),
                      portDetails=dict(endpoint=dict(local, deviceId='denied'), connection=cable))
        before = snapshot()
        rejection = self.request(create, token=self.reader_token, body=denied)
        self.assertEqual(rejection[0], 403, rejection[1])
        self.assertNotIn('Private panel', json.dumps(rejection[1]))
        self.assertEqual(before, snapshot())

        # Occupancy rejection after Device and address validation also rolls back.
        occupied = dict(kind='group', deviceId='switch', groupId='ports', position=1)
        status, reservation = self.request('/api/devices/edit/start', token=self.owner_token,
                                           body={'deviceId': record['id']})
        self.assertEqual(status, 200, reservation)
        status, result = self.request('network-port-details', token=self.owner_token, body={
            'endpoint': occupied, 'connection': dict(endpoint=dict(kind='patch', accessoryId='panel', position=3),
                                                     expected=None, poeSource=None)})
        self.assertEqual(status, 200, result)
        before = snapshot()
        occupied_update = dict(update, revision=reservation['revision'], record=dict(record, primaryIp='192.0.2.10'),
                               portDetails=dict(endpoint=endpoint['id'], connection={
                                   **cable, 'endpoint': occupied, 'expected': final['cables'][0]}))
        rejected = self.request(edit, token=self.owner_token, body=occupied_update)
        self.assertEqual(rejected[0], 400, rejected[1])
        self.assertRegex(rejected[1]['error'], r'(?i)already|available|occupied')
        self.assertEqual(before, snapshot())

    def test_numbered_and_physical_port_routes_keep_one_endpoint_in_both_orders(self):
        with self.db:
            self.db.execute("UPDATE inventory_devices SET record_json=json_set(record_json, "
                            "'$.mountType','On A Desk','$.location','Workshop','$.typeDetails.portCount',8)")
            self.db.execute("UPDATE inventory_racks SET record_json=json_set(record_json, '$.heightU', 12)")
            self.db.execute("UPDATE inventory_rack_accessories SET record_json=json_set(record_json, "
                            "'$.face', 'front', '$.startU', 1, '$.heightU', 1, '$.portCount', 12)")
            self.db.execute("UPDATE inventory_batch1_devices SET details=json_set(details,'$.networkInterfaces',"
                            "json('[{\"id\":\"named-1\",\"name\":\"LAN 1\",\"addresses\":[]},"
                            "{\"id\":\"named-2\",\"name\":\"LAN 2\",\"addresses\":[]}]'),"
                            "'$.portGroups[1]',json('{\"id\":\"reassigned\",\"count\":1}'))")
        record = json.loads(self.db.execute('SELECT record_json FROM inventory_devices').fetchone()[0])
        clean = dict(untaggedState='not-recorded', untaggedVlanId=None, taggedState='not-recorded',
                     taggedVlanIds=[])
        tagged = dict(clean, taggedState='selected', taggedVlanIds=['vlan'])
        for position, legacy_first in ((1, True), (2, False)):
            with self.subTest(legacy_first=legacy_first):
                group = dict(kind='group', deviceId='switch', groupId='ports', position=position,
                             number=position, interfaceId=f'named-{position}')
                physical = dict(kind='physical', deviceId='switch', position=position)
                membership = dict(record=tagged, expected=clean)
                target = dict(kind='patch', accessoryId='panel', position=position)
                initial = self.request('network-port-details', token=self.owner_token, body=dict(
                    endpoint=group if legacy_first else physical,
                    connection=dict(endpoint=target, poeSource='a', expected=None), vlanMembership=membership))
                self.assertEqual(initial[0], 200, initial[1])
                identity, cable = initial[1]['endpointId'], initial[1]['connection']
                reservation = self.request('/api/devices/edit/start', token=self.owner_token, body={'deviceId':'switch'})
                self.assertEqual(reservation[0], 200, reservation[1])
                result = self.request('/api/devices/edit/save', token=self.owner_token, body=dict(
                    deviceId='switch', revision=reservation[1]['revision'], record=record,
                    physicalPorts=[dict(position=position, expectedGroupId='ports', groupId='reassigned')],
                    portDetails=dict(endpoint=physical if legacy_first else group,
                                     connection=dict(endpoint=target, poeSource='a', expected=cable),
                                     vlanMembership=dict(record=tagged, expected=tagged))))
                self.assertEqual(result[0], 200, result[1])
                named = self.request('network-port-details', token=self.owner_token, body=dict(
                    endpoint=dict(kind='interface', deviceId='switch', interfaceId=f'named-{position}'),
                    vlanMembership=dict(record=tagged, expected=tagged)))
                self.assertEqual(named, (200, {'status':'saved', 'endpointId':identity}))
                graph = self.request('connected-infrastructure', token=self.owner_token)[1]
                rows = [row for row in graph['endpoints'] if row.get('deviceId') == 'switch'
                        and row.get('physicalPosition') == position]
                self.assertEqual([(row['id'], row.get('physicalGroupId'), row.get('interfaceId'))
                                  for row in rows], [(identity, 'reassigned', f'named-{position}')])
                self.assertIn(cable, graph['cables'])
                self.assertEqual(graph['vlanMemberships'][identity], tagged)
        self.assertEqual(self.db.execute("SELECT count(*) FROM connected_network_endpoints WHERE device_id='switch'"
                                        ).fetchone(), (2,))
        for token in (self.owner_token, self.reader_token):
            status, history = self.request('history', token=token)
            self.assertEqual(status, 200, history)
            ports = [change for event in history['changeHistory'] for change in event['changes']
                     if change['kind'] == 'Physical Ports']
            self.assertEqual(ports, [dict(kind='Physical Ports', action='Updated',
                                          label='Workshop switch', fields=[])] * 2)
        with self.db:
            self.db.execute("DELETE FROM account_permission_overrides WHERE account_id=2")
        self.assertEqual(self.request('history', token=self.reader_token), (403, {'error': 'forbidden'}))


    def test_existing_numbered_endpoint_is_readable_before_recovery_and_keeps_its_references(self):
        with self.db:
            self.db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.portCount',8)")
            self.db.execute("INSERT INTO connected_network_endpoints VALUES "
                            "('old-port','group','switch',NULL,NULL,'ports',2,NULL),"
                            "('old-patch','patch',NULL,'panel',NULL,NULL,2,NULL)")
            self.db.execute("INSERT INTO connected_network_cables VALUES ('old-cable','old-patch','old-port','old-port')")
            self.db.execute("INSERT INTO connected_vlan_memberships VALUES ('old-port','selected','vlan','not-recorded')")
        graph = self.request('connected-infrastructure', token=self.owner_token)[1]
        old = next(row for row in graph['endpoints'] if row['id'] == 'old-port')
        self.assertEqual(old['physicalPosition'], 2)
        self.assertEqual(self.db.execute('SELECT * FROM connected_physical_ports').fetchall(), [])
        cable = graph['cables'][0]
        request = dict(endpoint=dict(kind='physical', deviceId='switch', position=2),
                       connection=dict(endpoint='old-patch', poeSource='a', expected=cable))
        self.assertEqual(self.request('network-port-details', token=self.owner_token, body=request),
                         (200, {'status':'saved','endpointId':'old-port','connection':cable}))
        self.assertEqual(self.db.execute('SELECT * FROM connected_physical_ports').fetchall(),
                         [('switch',2,'old-port','ports')])
        self.assertEqual(self.db.execute('SELECT endpoint_id,untagged_vlan_id FROM connected_vlan_memberships'
                                        ).fetchall(), [('old-port','vlan')])

    def test_ambiguous_group_stays_accessible_without_claiming_a_physical_slot(self):
        with self.db:
            self.db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.portCount',8)")
            self.db.execute("UPDATE inventory_batch1_devices SET details=json_set(details,'$.portGroups[1]',"
                            "json('{\"id\":\"overlap\",\"count\":4,\"firstPortNumber\":2}'))")
            self.db.execute("INSERT INTO connected_network_endpoints VALUES "
                            "('old-port','group','switch',NULL,NULL,'ports',2,NULL),"
                            "('old-patch','patch',NULL,'panel',NULL,NULL,2,NULL)")
            self.db.execute("INSERT INTO connected_network_cables VALUES ('old-cable','old-patch','old-port',NULL)")
        graph = self.request('connected-infrastructure', token=self.owner_token)[1]
        row = next(row for row in graph['endpoints'] if row['id'] == 'old-port')
        self.assertNotIn('physicalPosition', row)
        cable = graph['cables'][0]
        payload = dict(connection=dict(endpoint='old-patch', poeSource=None, expected=cable))
        for descriptor in (dict(kind='physical', deviceId='switch', position=2),
                           dict(kind='group', deviceId='switch', groupId='overlap', position=1, number=2)):
            rejected = self.request('network-port-details', token=self.owner_token,
                                    body=dict(payload, endpoint=descriptor))
            self.assertEqual(rejected[0], 400, rejected[1])
        accepted = self.request('network-port-details', token=self.owner_token,
                                body=dict(payload, endpoint=dict(kind='group',deviceId='switch',groupId='ports',position=2)))
        self.assertEqual(accepted, (200, {'status':'saved','endpointId':'old-port','connection':cable}))
        self.assertEqual(self.db.execute('SELECT * FROM connected_physical_ports').fetchall(), [])
        self.assertEqual(self.request('connected-infrastructure', token=self.owner_token)[1], graph)

    def test_explicit_binding_keeps_a_named_endpoint_and_does_not_merge_distinct_records(self):
        with self.db:
            self.db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.typeDetails.portCount',8)")
            self.db.execute("UPDATE inventory_batch1_devices SET details=json_set(details,'$.networkInterfaces',"
                            "json('[{\"id\":\"named\",\"name\":\"Management\",\"addresses\":[]},"
                            "{\"id\":\"separate\",\"name\":\"Uplink\",\"addresses\":[]}]'))")
        def save(endpoint, **fields):
            return self.request('network-port-details', token=self.owner_token, body=dict(endpoint=endpoint, **fields))

        named = dict(kind='interface', deviceId='switch', interfaceId='named')
        target = dict(kind='patch', accessoryId='panel', position=1)
        status, saved = save(named, connection=dict(endpoint=target, poeSource=None, expected=None))
        self.assertEqual(status, 200, saved)
        cable = saved['connection']
        grouped = dict(kind='group', deviceId='switch', groupId='ports', position=1, number=1, interfaceId='named')
        for descriptor in (grouped, dict(kind='physical', deviceId='switch', position=1), named):
            status, result = save(descriptor, connection=dict(endpoint=target, poeSource=None, expected=cable))
            self.assertEqual((status, result), (200, saved))
        clean = dict(untaggedState='not-recorded', untaggedVlanId=None, taggedState='not-recorded', taggedVlanIds=[])
        membership = dict(expected=clean, record=dict(clean, taggedState='not-a-member'))
        status, separate = save(dict(named, interfaceId='separate'), vlanMembership=membership)
        self.assertEqual(status, 200, separate)
        before = self.request('connected-infrastructure', token=self.owner_token)[1]
        status, rejection = save(dict(grouped, interfaceId='separate'),
                                 connection=dict(endpoint=target, poeSource=None, expected=cable))
        self.assertEqual(status, 400, rejection)
        self.assertEqual(self.request('connected-infrastructure', token=self.owner_token)[1], before)
        self.assertEqual(self.db.execute('SELECT * FROM connected_physical_ports').fetchall(),
                         [('switch',1,saved['endpointId'],'ports')])

    def test_vlan_only_save_does_not_require_editing_the_cable_counterpart(self):
        endpoint = dict(kind='group', deviceId='switch', groupId='ports', position=1)
        target = dict(kind='patch', accessoryId='panel', position=1)
        status, saved = self.request('network-port-details', token=self.owner_token, body={
            'endpoint': endpoint, 'connection': dict(endpoint=target, poeSource=None, expected=None)})
        self.assertEqual(status, 200, saved)
        with self.db:
            self.db.execute("DELETE FROM account_permission_overrides WHERE account_id=2")
            self.db.execute("INSERT INTO account_permission_overrides VALUES (2,'Devices','edit')")
            self.db.executemany("INSERT INTO account_permission_overrides VALUES (2,?,'read')", [('IPAM',), ('Racks',)])
        expected = dict(untaggedState='not-recorded', untaggedVlanId=None, taggedState='not-recorded',
                        taggedVlanIds=[])
        changed = dict(expected, untaggedState='selected', untaggedVlanId='vlan')
        payload = dict(endpoint=saved['endpointId'], vlanMembership=dict(expected=expected, record=changed))
        status, visible = self.request('network-port-details', token=self.reader_token, body=payload)
        self.assertEqual(status, 200, visible)
        owner = self.request('connected-infrastructure', token=self.owner_token)[1]
        self.assertEqual(owner['cables'], [saved['connection']])
        self.assertEqual(owner['vlanMemberships'][saved['endpointId']], changed)

    def test_subnet_vlan_identity_is_only_projected_with_ipam_read(self):
        with self.db:
            subnet = dict(id='subnet', name='Workshop network', kind='network', cidr='192.0.2.0/24', vlan=40)
            self.db.execute('INSERT INTO inventory_subnets VALUES (?,?,?)', ('subnet', json.dumps(subnet), 0))
            self.db.execute('INSERT INTO connected_subnet_vlans VALUES (?,?)', ('subnet', 'vlan'))
        for endpoint in ('state', 'ipam'):
            status, owner = self.request(endpoint, token=self.owner_token)
            self.assertEqual(status, 200, owner)
            self.assertEqual(owner['subnetVlanAssociations'], {'subnet': 'vlan'})
        status, reader = self.request('state', token=self.reader_token)
        self.assertEqual(status, 200, reader)
        self.assertNotIn('subnetVlanAssociations', reader)
        self.assertNotIn('Private VLAN', json.dumps(reader))
        self.assertEqual(self.request('ipam', token=self.reader_token)[0], 403)

    def test_topology_uses_one_permitted_saved_snapshot(self):
        with self.db:
            device = dict(id='switch', name='Workshop switch', type='Switch', rackId='rack',
                          primaryIp='192.0.2.8', primaryIpMode='basic', notes='Private equipment note',
                          mountType='Rack Mounted', rackUHeight=2,
                          typeDetails=dict(portCount='24', macAddress='Private hardware attribute',
                                           cameraType='Private unrelated classification', powerOutlets=77))
            self.db.execute('UPDATE inventory_devices SET record_json=? WHERE id=?', (json.dumps(device), 'switch'))
            self.db.execute("UPDATE inventory_batch1_devices SET details=json_remove(details, '$.networkInterfaces') WHERE identity='switch'")
            subnet = dict(id='subnet', name='Workshop network', kind='network',
                          cidr='192.0.2.0/24', vlan=40, notes='Private subnet note')
            self.db.execute('INSERT INTO inventory_subnets VALUES (?,?,?)', ('subnet', json.dumps(subnet), 0))
            self.db.execute('INSERT INTO connected_subnet_vlans VALUES (?,?)', ('subnet', 'vlan'))
        self.assertEqual(self.request('topology')[0], 401)
        status, owner = self.request('topology', token=self.owner_token)
        self.assertEqual(status, 200, owner)
        self.assertEqual(owner['inventory']['subnetVlanAssociations'], {'subnet': 'vlan'})
        self.assertEqual(owner['inventory']['addresses'], [{'deviceId': 'switch', 'address': '192.0.2.8'}])
        self.assertNotIn('Private equipment note', json.dumps(owner))
        self.assertNotIn('Private subnet note', json.dumps(owner))
        self.assertNotIn('Private hardware attribute', json.dumps(owner))
        self.assertNotIn('Private unrelated classification', json.dumps(owner))
        self.assertEqual(owner['inventory']['devices'][0]['graphic'],
                         dict(type='Switch', mountType='Rack Mounted', rackUHeight=2, portCount=24))
        self.assertEqual(owner['inventory']['accessories'][0]['graphic'], dict(type='patch', portCount=6))
        status, reader = self.request('topology', token=self.reader_token)
        self.assertEqual(status, 200, reader)
        self.assertNotIn('vlans', reader['inventory'])
        self.assertNotIn('subnets', reader['inventory'])
        self.assertNotIn('racks', reader['inventory'])
        self.assertNotIn('rackId', reader['inventory']['devices'][0])
        self.assertNotIn('accessories', reader['inventory'])
        self.assertEqual(reader['inventory']['devices'][0]['graphic'],
                         dict(type='Switch', mountType='Rack Mounted', portCount=24))
        self.assertNotIn('Private panel', json.dumps(reader))
        self.assertNotIn('Private VLAN', json.dumps(reader))

    def test_topology_projects_only_an_applicable_saved_wireless_fact(self):
        devices = [
            ('laptop', 'Laptop', {'networkConnection': 'Wi-Fi', 'networkCard': 'Unshared hardware'}),
            ('tablet', 'Tablet', {'networkConnection': 'Wi-Fi'}),
            ('desktop', 'Desktop', {'networkConnection': 'Ethernet', 'networkCard': 'Wi-Fi'}),
            ('router', 'Router', {'networkConnection': 'Wi-Fi'}),
            ('ap', 'Access Point', {'wifiGeneration': 'Wi-Fi 7'}),
        ]
        with self.db:
            for ordinal, (identity, kind, details) in enumerate(devices, 1):
                row = {'id': identity, 'name': identity, 'type': kind, 'typeDetails': details}
                self.db.execute('INSERT INTO inventory_devices VALUES (?,?,?,?,?)',
                                (identity, identity, json.dumps(row), 0, ordinal))
        status, result = self.request('topology', token=self.reader_token)
        self.assertEqual(status, 200, result)
        inventory = {row['id']: row for row in result['inventory']['devices']}
        self.assertEqual({key for key, row in inventory.items() if row.get('wireless')}, {'laptop', 'tablet'})
        self.assertTrue(all('typeDetails' not in row and 'type' not in row for row in inventory.values()))
        self.assertEqual(result['graph']['cables'], [])
        self.assertEqual(result['graph']['endpoints'], [])
        with self.db:
            self.db.execute("UPDATE account_permission_overrides SET level='deny' "
                            "WHERE account_id=2 AND section='Devices'")
            self.db.execute("INSERT INTO account_permission_overrides VALUES(2,'Racks','read')")
        status, result = self.request('topology', token=self.reader_token)
        self.assertEqual(status, 200, result)
        self.assertNotIn('devices', result['inventory'])

    def test_optional_wall_location_is_saved_without_inventing_a_socket(self):
        feed = dict(id='wall-feed', inputDeviceId='switch', inputAccessoryId=None, inputNumber=None,
                    sourceDeviceId=None, sourceAccessoryId=None, sourceLocationId=None, sourceSocketId=None,
                    outletNumber=None)
        status, before = self.request('power-connections', token=self.owner_token)
        self.assertEqual(status, 200, before)
        self.assertEqual(before['locations'], [{'id': None, 'name': 'Workshop'}, {'id': None, 'name': 'Unknown'}])
        status, result = self.request('power-connections', token=self.owner_token, body={
            'record': feed, 'expected': None, 'sourceLocation': 'Workshop'})
        self.assertEqual(status, 200, result)
        saved = result['record']
        self.assertIsNone(saved['sourceSocketId'])
        self.assertIsNone(saved['outletNumber'])
        self.assertIsNone(saved['inputNumber'])
        status, after = self.request('power-connections', token=self.owner_token)
        self.assertEqual(status, 200, after)
        self.assertEqual(after['powerConnections'], [saved])
        self.assertEqual(after['sockets'], [])
        self.assertIn({'id': saved['sourceLocationId'], 'name': 'Workshop'}, after['locations'])
        self.assertEqual(self.request('power-connections/delete', token=self.owner_token,
                                      body={'id': saved['id'], 'expected': saved})[0], 200)
        self.assertEqual(self.request('power-connections', token=self.owner_token)[1]['powerConnections'], [])


if __name__ == '__main__':
    unittest.main()
