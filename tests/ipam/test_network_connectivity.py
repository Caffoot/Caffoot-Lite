"""Fictional inventory tests for durable endpoints, sockets and cables."""

from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.connected_device_types import NETWORK_VIDEO_RECORDER, POE_INJECTOR
from backend.connected_infrastructure import read_connected_inventory
from backend.device_saves import create_device, save_reserved_device
from backend.mfa import code_at, new_secret
from backend.network_connectivity import (
    create_network_connectivity_tables, create_wall_sockets, delete_network_cable,
    guard_accessory_network_endpoints, guard_connectivity_location_change,
    guard_device_network_endpoints, network_connectivity, network_endpoint_owner,
    network_poe_edges, resolve_network_endpoint, save_network_cable, trace_network_endpoint,
    validate_network_connectivity_storage,
)
from backend.network_interfaces import validate_interface_input
from backend.permissions import create_user
from backend.schema import initialise_database
from backend.vlan_memberships import create_vlan_membership_tables, has_vlan_membership_storage
from enabled_inventory import enable_inventory_features


def group(device, position, interface=None):
    return {'kind': 'group', 'deviceId': device, 'groupId': 'hardware',
            'position': position, **({'interfaceId': interface} if interface else {})}


def patch(position):
    return {'kind': 'patch', 'accessoryId': 'panel', 'position': position}


def socket(socket_id):
    return {'kind': 'socket', 'socketId': socket_id}


def open_database(path):
    connection = sqlite3.connect(path, timeout=10)
    connection.execute('PRAGMA foreign_keys=ON')
    return connection


class NetworkConnectivityTests(unittest.TestCase):

    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.path = Path(directory) / 'network-test.sqlite3'
        self.db = open_database(self.path)
        self.addCleanup(self.db.close)
        initialise_database(self.db)
        enable_inventory_features(self.db)
        self.owner, secret = bootstrap_first_admin(self.db, 'network-owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.owner, code_at(secret, time.time()))
        if not self.db.execute("""SELECT 1 FROM sqlite_schema
                                  WHERE name='connected_network_endpoints'""").fetchone():
            self.db.execute('BEGIN IMMEDIATE')
            create_network_connectivity_tables(self.db)
            self.db.commit()
        self.db.execute("INSERT OR REPLACE INTO inventory_settings VALUES('deviceLocations',?)",
                        (json.dumps(['Office 01', 'Office 02']),))
        self.db.execute('INSERT INTO inventory_racks VALUES (?,?,?)',
                        ('rack', json.dumps({'id': 'rack', 'name': 'Network Rack'}), 0))
        self.db.execute('INSERT INTO inventory_rack_accessories VALUES (?,?,?,?)',
                        ('panel', 'rack', json.dumps({'id': 'panel', 'rackId': 'rack', 'type': 'patch',
                                                      'name': 'Patch Panel 01', 'portCount': 24}), 0))
        for ordinal, (identity, name, device_type) in enumerate((
                ('switch', 'Switch 01', 'Switch'), ('server', 'Server 01', 'Server - Physical'),
                ('access', 'Access Point 01', 'Access Point'), ('injector', 'Injector 01', POE_INJECTOR),
                ('legacy', 'Legacy Injector', 'PoE Injector'), ('legacy-nvr', 'Legacy NVR', 'NVR'),
                ('nvr', 'Cameras NVR', NETWORK_VIDEO_RECORDER))):
            record = {'id': identity, 'name': name, 'type': device_type}
            if identity in ('injector', 'legacy'):
                record['typeDetails'] = {'poeChannelCount': 2}
            self.db.execute('INSERT INTO inventory_devices VALUES (?,?,?,?,?)',
                            (identity, name, json.dumps(record), 0, ordinal))
            details = {'portGroups': [{'id': 'hardware', 'count': 1000000, 'firstPortNumber': 1}],
                       'networkInterfaces': [{'id': 'named', 'name': 'Recorded port name',
                                              'portGroupId': 'hardware', 'addresses': []}]}
            self.db.execute('INSERT INTO inventory_batch1_devices VALUES (?,?)', (identity, json.dumps(details)))
        self.db.commit()

    def cable(self, first, second, **kwargs):
        return save_network_cable(self.db, self.owner, endpoint_a=first, endpoint_b=second, **kwargs)

    def endpoint_id(self, reference):
        self.db.execute('BEGIN IMMEDIATE')
        try:
            identity = resolve_network_endpoint(self.db, self.owner, reference)
            self.db.commit()
            return identity
        except BaseException:
            self.db.rollback()
            raise

    def device_only_user(self):
        identity = create_user(self.db, self.owner, 'device-reader', 'Fictional password')
        self.db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',
                        (new_secret(), identity))
        self.db.execute("INSERT INTO account_permission_overrides VALUES (?,'Devices','edit')", (identity,))
        self.db.commit()
        return identity

    def test_canonical_occupancy_and_passive_through_trace(self):
        wall = create_wall_sockets(self.db, self.owner, location='Office 01',
                                   kind='network', references=['A12'])[0]
        first = self.cable(group('switch', 8), patch(12))
        second = self.cable(patch(12), socket(wall['id']))
        third = self.cable(socket(wall['id']), group('server', 1))
        switch = self.endpoint_id(group('switch', 8))
        server = self.endpoint_id(group('server', 1))
        wanted = {first['id'], second['id'], third['id']}
        for start in (switch, server):
            traced = trace_network_endpoint(self.db, self.owner, start)
            self.assertEqual({row['id'] for row in traced['cables']}, wanted)
        for a, b in ((patch(12), group('access', 1)), (socket(wall['id']), group('access', 1)),
                     (group('access', 1), group('switch', 8)), (patch(12), group('switch', 8))):
            before = list(self.db.iterdump())
            with self.assertRaises(ValueError):
                self.cable(a, b)
            self.assertEqual(list(self.db.iterdump()), before)
        delete_network_cable(self.db, self.owner, cable_id=second['id'], expected=second)
        self.assertEqual([row['id'] for row in trace_network_endpoint(self.db, self.owner, switch)['cables']],
                         [first['id']])
        self.assertEqual(self.endpoint_id(socket(wall['id'])), network_endpoint_for_socket(self.db, wall['id']))

    def test_ordinary_connection_is_atomic_with_protected_device_save(self):
        with self.db:
            self.db.execute("UPDATE inventory_racks SET record_json=json_set(record_json,'$.heightU',12)")
            self.db.execute("UPDATE inventory_rack_accessories SET record_json=json_set(record_json, "
                            "'$.face','front','$.startU',1,'$.heightU',1,'$.portCount',12)")
        record = {'id': 'plain', 'name': 'Fictional Workstation', 'type': 'Desktop',
                  'mountType': 'On A Desk', 'location': 'Unknown', 'primaryIp': ''}
        local = {'kind': 'ordinary', 'deviceId': 'plain'}
        initial = dict(endpoint=local, connection=dict(endpoint=group('switch', 1), poeSource=None, expected=None))
        self.assertEqual(create_device(self.db, self.owner, record, port_details=initial), 0)

        def current():
            return network_connectivity(self.db, self.owner)

        selected, = [row for row in current()['endpoints'] if row.get('deviceId') == 'plain']
        self.assertEqual(selected, dict(id=selected['id'], kind='interface', deviceId='plain',
                                       equipment=record['name'], ordinary=True))
        self.assertEqual(current()['physicalPorts'], [])
        self.assertIsNone(self.db.execute(
            "SELECT details FROM inventory_batch1_devices WHERE identity='plain'").fetchone())
        first, = current()['cables']
        self.cable(group('switch', 2), group('access', 1))
        self.db.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',
                        ('plain', self.owner, int(time.time()) + 120, 0))
        self.db.commit()
        update = dict(endpoint=selected['id'], connection=dict(
            endpoint=group('switch', 2), poeSource=None, expected=first))
        before = list(self.db.iterdump())
        with self.assertRaisesRegex(ValueError, 'selected endpoints is unavailable'):
            save_reserved_device(self.db, self.owner, 'plain', 0,
                                 {**record, 'notes': 'Pending repair'}, port_details=update)
        self.assertEqual(list(self.db.iterdump()), before, 'Conflict preserves the cable, history and reservation')
        update['connection']['endpoint'] = group('switch', 3)
        self.assertEqual(save_reserved_device(self.db, self.owner, 'plain', 0,
                                             {**record, 'notes': 'Recorded'}, port_details=update), 1)
        saved = next(row for row in current()['cables'] if row['id'] == first['id'])
        self.assertIn(selected['id'], (saved['endpointA'], saved['endpointB']))
        self.assertNotEqual(saved, first)
        self.assertEqual(self.endpoint_id(local), selected['id'])
        self.assertIsNone(self.db.execute("SELECT 1 FROM device_edit_reservations WHERE device_id='plain'").fetchone())
        validate_network_connectivity_storage(self.db)

    def test_ordinary_connection_does_not_bind_existing_named_or_address_only_interfaces(self):
        device_id = 'server'
        named = dict(kind='interface', deviceId=device_id, interfaceId='named')
        address_only = dict(kind='interface', deviceId=device_id, interfaceId='address-only')
        ordinary = dict(kind='ordinary', deviceId=device_id)
        detail = json.loads(self.db.execute("SELECT details FROM inventory_batch1_devices WHERE identity=?",
                                           (device_id,)).fetchone()[0])
        detail['networkInterfaces'].append(dict(id='address-only', name=None, addresses=[
            dict(id='old-v4', address='192.0.2.17', family=4, mode='basic'),
            dict(id='old-v6', address='2001:db8::17', family=6, mode='basic'),
        ]))
        with self.db:
            self.db.execute("UPDATE inventory_batch1_devices SET details=? WHERE identity=?",
                            (json.dumps(detail), device_id))
        with self.assertRaises(ValueError):
            self.endpoint_id(ordinary)
        with self.assertRaises(ValueError):
            self.endpoint_id(address_only)
        named_id = self.endpoint_id(named)
        from backend.power_connections import validate_power_cycles
        saved = self.cable(ordinary, group('switch', 1), poe_source='b', validate_power=validate_power_cycles)
        ordinary_id = self.endpoint_id(ordinary)
        self.assertNotEqual(ordinary_id, named_id)
        self.assertEqual(saved['poeSource'], self.endpoint_id(group('switch', 1)))
        self.assertEqual(self.endpoint_id(named), named_id)
        self.assertEqual(json.loads(self.db.execute(
            "SELECT details FROM inventory_batch1_devices WHERE identity=?", (device_id,)).fetchone()[0]), detail)
        before = list(self.db.iterdump())
        for endpoint in (dict(kind='ordinary', deviceId='missing'),
                         dict(kind='ordinary', deviceId='injector'),
                         dict(kind='ordinary', deviceId='switch'),
                         address_only):
            with self.assertRaises(ValueError):
                self.cable(group('access', 2), endpoint)
            self.assertEqual(list(self.db.iterdump()), before)

    def test_named_interface_maps_only_when_explicit_and_preserves_id(self):
        named = {'kind': 'interface', 'deviceId': 'switch', 'interfaceId': 'named'}
        cable = self.cable(named, group('server', 1))
        named_id = self.endpoint_id(named)
        self.assertEqual(network_endpoint_owner(self.db, named_id)['kind'], 'interface')
        before = self.db.execute("SELECT details FROM inventory_batch1_devices WHERE identity='switch'").fetchone()
        self.assertEqual(self.endpoint_id(group('switch', 8, 'named')), named_id)
        self.assertEqual(self.endpoint_id(group('switch', 8)), named_id)
        self.assertEqual(self.endpoint_id(named), named_id)
        self.assertEqual(self.db.execute("SELECT details FROM inventory_batch1_devices WHERE identity='switch'").fetchone(),
                         before)
        self.assertEqual(network_connectivity(self.db, self.owner)['cables'], [cable])
        with self.assertRaises(ValueError):
            self.endpoint_id(group('switch', 9, 'named'))

    def test_reducing_group_does_not_discard_retained_named_interface_binding(self):
        endpoint = self.endpoint_id(group('switch', 8, 'named'))
        active = {'portGroups': [{'id': 'hardware', 'count': 4, 'firstPortNumber': 1}],
                  'networkInterfaces': [{'id': 'named', 'name': 'Recorded port name', 'portGroupId': 'hardware'}]}
        with self.assertRaisesRegex(ValueError, 'documented interface binding'):
            with self.db:
                self.db.execute('BEGIN IMMEDIATE')
                guard_device_network_endpoints(self.db, 'switch', {'type': 'Switch'}, active)
        self.assertEqual(self.endpoint_id(group('switch', 8, 'named')), endpoint)

    def test_sparse_large_group_and_count_change_preserve_referenced_identity(self):
        last = self.endpoint_id(group('switch', 1000000))
        retained = self.endpoint_id(group('switch', 3))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM connected_network_endpoints').fetchone(), (2,))
        cable = self.cable(last, group('server', 1))
        proposed = {'id': 'switch', 'name': 'Switch 01', 'type': 'Switch'}
        reduced = {'portGroups': [{'id': 'hardware', 'count': 8, 'firstPortNumber': 1}]}
        self.db.execute('BEGIN IMMEDIATE')
        with self.assertRaisesRegex(ValueError, 'Resolve documented'):
            guard_device_network_endpoints(self.db, 'switch', proposed, reduced)
        self.db.rollback()
        delete_network_cable(self.db, self.owner, cable_id=cable['id'], expected=cable)
        self.db.execute('BEGIN IMMEDIATE')
        guard_device_network_endpoints(self.db, 'switch', proposed, reduced)
        self.db.commit()
        self.assertIsNone(network_endpoint_owner(self.db, last))
        self.assertEqual(self.endpoint_id(group('switch', 3)), retained)

    def test_bulk_sockets_preserve_location_id_and_category(self):
        saved = create_wall_sockets(self.db, self.owner, location='Office 01', kind='network',
                                    references=['A1', 'A2'])
        power = create_wall_sockets(self.db, self.owner, location='Office 01', kind='power',
                                    references=['a1'])
        self.assertEqual(power[0]['locationId'], saved[0]['locationId'])
        before = list(self.db.iterdump())
        with self.assertRaisesRegex(ValueError, 'already exists'):
            create_wall_sockets(self.db, self.owner, location='Office 01', kind='network',
                                references=['A3', ' a2 '])
        self.assertEqual(list(self.db.iterdump()), before)
        with self.assertRaises(ValueError):
            self.cable(socket(power[0]['id']), group('server', 2))
        self.db.execute('BEGIN IMMEDIATE')
        guard_connectivity_location_change(self.db, 'Office 01', 'Renamed Office')
        self.db.commit()
        self.assertEqual(self.db.execute('SELECT id,name FROM connected_locations').fetchone(),
                         (saved[0]['locationId'], 'Renamed Office'))
        self.db.execute('BEGIN IMMEDIATE')
        with self.assertRaisesRegex(ValueError, 'Resolve'):
            guard_connectivity_location_change(self.db, 'Renamed Office', None)
        self.db.rollback()

    def test_projection_and_restricted_cross_section_mutation(self):
        recorded = self.cable(group('switch', 1), patch(1))
        device_id = self.endpoint_id(group('switch', 1))
        reader = self.device_only_user()
        graph = network_connectivity(self.db, reader)
        self.assertEqual([row['id'] for row in graph['endpoints']], [device_id])
        self.assertEqual(graph['cables'], [])
        self.assertEqual(trace_network_endpoint(self.db, reader, device_id)['cables'], [])
        with self.assertRaises(PermissionError):
            save_network_cable(self.db, reader, endpoint_a=group('switch', 2), endpoint_b=patch(2))
        before = list(self.db.iterdump())
        with self.assertRaises(ValueError):
            delete_network_cable(self.db, reader, cable_id=recorded['id'], expected=recorded)
        self.assertEqual(list(self.db.iterdump()), before)
        event = json.loads(self.db.execute(
            'SELECT record_json FROM inventory_change_history WHERE record_json LIKE "%Network Connection%" ORDER BY rowid DESC LIMIT 1').fetchone()[0])
        self.assertEqual(event['changes'][0]['connectedSections'], ['Devices', 'Racks'])
        self.assertNotIn('record_json', event['changes'][0])

    def test_membership_blocks_shrink_retype_and_delete_without_disclosing_membership(self):
        endpoint_id = self.endpoint_id(group('switch', 1))
        if not has_vlan_membership_storage(self.db):
            create_vlan_membership_tables(self.db)
        self.db.execute(
            """INSERT INTO connected_vlan_memberships
               (endpoint_id,untagged_state,tagged_state) VALUES (?, 'not-a-member','not-recorded')""",
            (endpoint_id,),
        )
        self.db.commit()
        # Explicit validation remains effective even in an older test/import
        # connection without SQLite's supplementary foreign-key checking.
        self.db.execute('PRAGMA foreign_keys=OFF')
        snapshot = list(self.db.iterdump())
        for proposed, active in (({'type': 'Switch'}, {'portGroups': []}),
                                 ({'type': 'Virtual Machine'}, {}), (None, {})):
            with self.subTest(proposed=proposed):
                self.db.execute('BEGIN IMMEDIATE')
                with self.assertRaisesRegex(ValueError, '^Resolve documented endpoint relationships'):
                    guard_device_network_endpoints(self.db, 'switch', proposed, active)
                self.db.rollback()
                self.assertEqual(list(self.db.iterdump()), snapshot)

    def test_retype_preserves_existing_documented_poe_source(self):
        self.cable(group('switch', 1), group('server', 1), poe_source='a',
                   validate_power=lambda connection, edges: None)
        validate_network_connectivity_storage(self.db)
        snapshot = list(self.db.iterdump())
        self.db.execute('BEGIN IMMEDIATE')
        with self.assertRaisesRegex(ValueError, '^Resolve documented endpoint relationships'):
            guard_device_network_endpoints(self.db, 'switch', {'type': 'Server'})
        self.db.rollback()
        self.assertEqual(list(self.db.iterdump()), snapshot)

    def test_confirmed_port_group_ranges_use_explicit_nonoverlapping_numbers(self):
        groups = [
            {'id':'new-0123456789abcdef', 'count':24, 'firstPortNumber':1},
            {'id':'new-0123456789abcdef-2', 'count':4, 'firstPortNumber':25},
            {'id':'new-0123456789abcdef-3', 'count':10},
        ]
        validated = validate_interface_input({'type':'Switch'}, {}, {'portGroups':groups})
        self.assertEqual([row.get('firstPortNumber') for row in validated['portGroups']], [1, 25, None])
        groups[1]['firstPortNumber'] = 24
        with self.assertRaisesRegex(ValueError, 'ranges must not overlap'):
            validate_interface_input({'type':'Switch'}, {}, {'portGroups':groups})
        for field in (False, 0, -2, '25', 9007199254740991):
            groups[1]['firstPortNumber'] = field
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_interface_input({'type':'Switch'}, {}, {'portGroups':groups})
        groups[1]['firstPortNumber'] = 25
        del groups[1]['count']
        with self.assertRaisesRegex(ValueError, 'Record Port Count'):
            validate_interface_input({'type':'Switch'}, {}, {'portGroups':groups})

    def test_legacy_group_endpoint_is_retained_without_inventing_numbers(self):
        raw = {'portGroups': [{'id': 'hardware', 'count': 8}]}
        self.db.execute('UPDATE inventory_batch1_devices SET details=? WHERE identity=?', (json.dumps(raw), 'switch'))
        self.db.execute("""INSERT INTO connected_network_endpoints (id,kind,device_id,group_id,position)
                           VALUES ('recorded', 'group', 'switch', 'hardware', 4)""")
        self.db.commit()
        self.assertEqual(self.endpoint_id('recorded'), 'recorded')
        with self.assertRaisesRegex(ValueError, 'Confirm First Port Number'):
            self.endpoint_id(group('switch', 5))
        graph = network_connectivity(self.db, self.owner)
        saved = next(row for row in graph['endpoints'] if row['id'] == 'recorded')
        self.assertEqual(saved['position'], 4)
        self.assertNotIn('number', saved)
        self.cable('recorded', group('server', 1))
        self.db.execute('BEGIN IMMEDIATE')
        try:
            with self.assertRaisesRegex(ValueError, 'First Port Number'):
                guard_device_network_endpoints(self.db, 'switch', {'type':'Switch'},
                                               {'portGroups':[dict(raw['portGroups'][0], firstPortNumber=10)]})
        finally:
            self.db.rollback()
        self.assertEqual(len(network_connectivity(self.db, self.owner)['cables']), 1)

    def test_confirmed_number_is_distinct_from_identity_and_stale_choices_fail(self):
        descriptor = group('switch', 3) | {'number':3}
        identity = self.endpoint_id(descriptor)
        changed = {'portGroups':[{'id':'hardware', 'count':8, 'firstPortNumber':25}]}
        self.db.execute('BEGIN IMMEDIATE')
        guard_device_network_endpoints(self.db, 'switch', {'type':'Switch'}, changed)
        self.db.execute('UPDATE inventory_batch1_devices SET details=? WHERE identity=?', (json.dumps(changed), 'switch'))
        self.db.commit()
        with self.assertRaisesRegex(ValueError, 'Port numbering has changed'):
            self.endpoint_id(descriptor)
        self.assertEqual(self.endpoint_id(descriptor | {'number':27}), identity)
        entry = next(row for row in network_connectivity(self.db, self.owner)['endpoints'] if row['id'] == identity)
        self.assertEqual((entry['position'], entry['number']), (3, 27))
        self.cable(identity, group('server', 1))
        self.db.execute('BEGIN IMMEDIATE')
        try:
            with self.assertRaisesRegex(ValueError, 'First Port Number'):
                guard_device_network_endpoints(self.db, 'switch', {'type':'Switch'},
                                               {'portGroups':[{'id':'hardware', 'count':8}]})
        finally:
            self.db.rollback()
        self.assertEqual(self.endpoint_id(identity), identity)

    def test_custom_types_with_matching_display_names_do_not_gain_specialised_ports(self):
        with self.assertRaisesRegex(ValueError, 'available network endpoint'):
            self.endpoint_id({'kind': 'injector-in', 'deviceId': 'legacy', 'position': 1})
        with self.assertRaisesRegex(ValueError, 'document a PoE source'):
            self.cable(group('legacy-nvr', 1), group('access', 1), poe_source='a',
                       validate_power=lambda connection, edges: None)
        saved = self.cable(group('nvr', 1), group('access', 1), poe_source='a',
                           validate_power=lambda connection, edges: None)
        self.assertIsNotNone(saved['poeSource'])

    def test_stale_snapshots_and_referenced_patch_deletion(self):
        first = self.cable(group('switch', 1), patch(10))
        modified = self.cable(group('switch', 1), patch(12), cable_id=first['id'], expected=first)
        before = list(self.db.iterdump())
        with self.assertRaises(ValueError):
            delete_network_cable(self.db, self.owner, cable_id=first['id'], expected=first)
        self.assertEqual(list(self.db.iterdump()), before)
        self.db.execute('BEGIN IMMEDIATE')
        with self.assertRaisesRegex(ValueError, 'Resolve documented'):
            guard_accessory_network_endpoints(self.db, 'panel', None)
        self.db.rollback()
        delete_network_cable(self.db, self.owner, cable_id=modified['id'], expected=modified)
        self.db.execute('BEGIN IMMEDIATE')
        guard_accessory_network_endpoints(self.db, 'panel', None)
        self.db.commit()
        self.assertEqual(self.db.execute(
            "SELECT COUNT(*) FROM connected_network_endpoints WHERE accessory_id='panel'").fetchone(), (0,))

    def test_concurrent_claims_cannot_occupy_a_single_port_twice(self):
        def attempt(device):
            with open_database(self.path) as connection:
                try:
                    save_network_cable(connection, self.owner, endpoint_a=group('switch', 5),
                                       endpoint_b=group(device, 1))
                except ValueError:
                    return 'blocked'
                return 'saved'

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(attempt, ('server', 'access'))), ['blocked', 'saved'])
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM connected_network_cables').fetchone(), (1,))

    def test_explicit_poe_resolves_passive_path_and_failed_validation_rolls_back(self):
        evaluations = []
        validator = lambda _, edges: evaluations.append(edges)
        self.cable(group('switch', 2), patch(2), poe_source='a', validate_power=validator)
        self.assertEqual(evaluations, [()])
        before = list(self.db.iterdump())
        with self.assertRaises(RuntimeError):
            self.cable(patch(2), group('access', 2))
        self.assertEqual(list(self.db.iterdump()), before)

        def reject(_, edges):
            self.assertEqual(edges, (('switch', 'access'),))
            raise ValueError('Documented power cycle')

        with self.assertRaisesRegex(ValueError, 'Documented power cycle'):
            self.cable(patch(2), group('access', 2), validate_power=reject)
        self.assertEqual(list(self.db.iterdump()), before)
        self.cable(patch(2), group('access', 2), validate_power=validator)
        self.assertEqual(network_poe_edges(self.db), (('switch', 'access'),))
        reader = self.device_only_user()
        self.assertEqual(network_poe_edges(self.db, reader), ())
        route = '/api/inventory/connected-infrastructure'
        owner = read_connected_inventory(self.db, self.owner, route)
        self.assertEqual(owner['poePaths'], [['switch', 'access',
            self.endpoint_id(group('switch', 2)), self.endpoint_id(group('access', 2))]])
        self.assertEqual(read_connected_inventory(self.db, reader, route)['poePaths'], [])

    def test_injector_pairs_only_corresponding_documented_channels(self):
        def entry(direction, number):
            return {'kind': 'injector-' + direction, 'deviceId': 'injector', 'position': number}

        self.cable(group('switch', 1), entry('in', 1))
        self.cable(entry('out', 2), group('server', 1))
        starting = self.endpoint_id(group('switch', 1))
        self.assertEqual(len(trace_network_endpoint(self.db, self.owner, starting)['cables']), 1)
        self.cable(entry('out', 1), group('access', 1), poe_source='a',
                   validate_power=lambda _connection, _edges: None)
        self.assertEqual(len(trace_network_endpoint(self.db, self.owner, starting)['cables']), 2)
        self.assertEqual(network_poe_edges(self.db), (('injector', 'access'),))


def network_endpoint_for_socket(connection, identity):
    return connection.execute(
        'SELECT id FROM connected_network_endpoints WHERE socket_id=?', (identity,),
    ).fetchone()[0]


if __name__ == '__main__':
    unittest.main()
