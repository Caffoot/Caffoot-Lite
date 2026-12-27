"""Focused schema 36 networking and historical collision regressions."""
import copy
import json
import re
import sqlite3
import time
import unittest
import uuid
from unittest.mock import patch

from backend import schema
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.advanced_inventory_storage import active_records, validate_advanced_inventory_storage, write_advanced_inventory
from backend.collection_saves import change_inventory_record
from backend.device_saves import create_device
from backend.inventory import ImportRejected, reconstruct_inventory, stage_inventory
from backend.ipam_saves import change_independent_allocation
from backend.mfa import code_at
from backend.network_interfaces import validate_interface_input
from enabled_inventory import DeviceReservationFixtures, enable_inventory_features


def new_id():
    return 'new-' + uuid.uuid4().hex


class Batch1NetworkingTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys=ON')
        with patch.object(schema, 'SCHEMA_VERSION', 35):
            schema.initialise_database(self.db)
        enable_inventory_features(self.db)
        self.actor, secret = bootstrap_first_admin(self.db, 'test-owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.actor, code_at(secret, time.time()))
        self.simple = dict(id='router', type='Router', name='Router', mountType='Unknown', location='Unknown',
                           primaryIp='192.0.2.20')
        legacy = {**self.simple, 'networkInterfaces': [{'id': 'opaque', 'name': 'Legacy LAN'}],
                  'wanConnections': 'Historical uplink', 'typeDetails': {'virtualDrives': 'Historical capacity'}}
        self.db.execute('INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,json(?),0)',
                        ('router', 'Router', json.dumps(legacy)))
        self.db.execute("""INSERT INTO inventory_subnets(id,record_json,ordinal) VALUES('v4',
            '{"id":"v4","name":"IPv4","cidr":"192.0.2.0/24","gateway":"192.0.2.1","purpose":"LAN","gatewayState":"configured"}',0)""")
        self.db.execute("""INSERT INTO inventory_ip_allocations(ip,record_json) VALUES('192.0.2.20',
            '{"status":"Assigned","deviceId":"router","hostname":"Router","notes":"Retain","honeypot":true}')""")
        self.db.commit()
        schema.initialise_database(self.db)
        change_inventory_record(self.db, self.actor, 'subnets', 'v6', {
            'id':'v6', 'name':'IPv6', 'cidr':'fd42::/64', 'gateway':'fd42::1',
            'gatewayState':'configured', 'purpose':'LAN',
        }, expected_vlans=[])
        self.reservations = DeviceReservationFixtures(self.db, None)

    def reserve(self, device_id='router'):
        return self.reservations.reserve(device_id, self.actor)

    def configure(self):
        v4, v6 = new_id(), new_id()
        lan, wan = new_id(), new_id()
        group = new_id()
        details = {'primaryAddressId': v4, 'portGroups': [dict(id=group, portType='RJ45', count=4)],
                   'networkInterfaces': [
                       dict(id=lan, name='LAN', mac='00-11-22-AA-BB-CC', portGroupId=group, addresses=[
                           dict(id=v4, family=4, address='192.0.2.20', mode='managed', subnetId='v4'),
                           dict(id=v6, family=6, address='fd42:0:0:0::20', mode='managed', subnetId='v6')]),
                       dict(id=wan, name='Upstream', dhcpAssigned=True, addresses=[]),
                   ], 'wanConnections': [dict(id=new_id(), interfaceId=wan, provider='Example', assignment='dynamic')]}
        rev = self.reserve()
        self.reservations.save(self.db, self.actor, 'router', rev, self.simple,
                             networking={'details':details, 'reviews':{}})
        return reconstruct_inventory(self.db)

    def test_sparse_port_ownership_growth_retirement_and_legacy_protection(self):
        from backend.port_inventory import effective_port, endpoint
        record = dict(self.simple, typeDetails={'portCount': '8'})
        def save(data, patch=None):
            args = {} if patch is None else {'networking': {'details': {'portInventory': patch}, 'reviews': {}}}
            self.reservations.save(self.db, self.actor, 'router', self.reserve(), data, **args)
            state = reconstruct_inventory(self.db)
            self.assertEqual(state['devices'][0]['primaryIp'], '192.0.2.20')
            self.assertEqual(state['devices'][0]['wanConnections'], 'Historical uplink')
            return active_records(state, 'devices')['router']['portInventory']
        first = save(record, {'version': 1, 'overrides': {'network': {'2': {'portType': 'SFP+', 'maxSpeed': None}}}})
        self.assertEqual(effective_port(first, 2), {'portType': 'SFP+', 'maxSpeed': None})
        self.assertEqual(save(dict(record, notes='Unrelated')), first)
        smaller = dict(record, typeDetails={'portCount': '4'})
        with self.assertRaisesRegex(ValueError, 'numbered ports'):
            save(smaller)
        small = save(smaller, {'version': 1})
        self.assertEqual(small['network']['retired'], [{'ordinal': 5, 'length': 4}])
        grown = save(record, {'version': 1})
        self.assertEqual(endpoint(grown['network'], 5), 9)
        self.assertEqual(endpoint(grown['network'], 4), 4)
        for bad in ({'version': 2}, {'version': True}, {'version': 1, 'history': []},
                    {'version': 1, 'network': {'nextOrdinal': 1}}, {'version': 1, 'groups': []},
                    {'version': 1, 'overrides': {'network': {'99': {'label': 'Bad'}}}}):
            with self.assertRaises(ValueError):
                save(record, bad)
        reset = save(record, {'version': 1, 'overrides': {'network': {'2': {
            'portType': {'reset': True}, 'maxSpeed': {'reset': True}}}}})
        self.assertFalse(reset['network']['overrides'])
        self.assertEqual(reset['network']['nextOrdinal'], 13)
        copy_db = sqlite3.connect(':memory:')
        self.addCleanup(copy_db.close)
        self.db.backup(copy_db)
        schema.initialise_database(copy_db)
        self.assertEqual(active_records(reconstruct_inventory(copy_db), 'devices')['router']['portInventory'], reset)

    def test_explicit_interface_mapping_conflict_and_wan_identity(self):
        state = self.configure()
        before = active_records(state, 'devices')['router']
        record = dict(state['devices'][0], typeDetails={'portCount': '6'})
        wan = before['networkInterfaces'][1]['id']
        details = copy.deepcopy(before)
        details['networkInterfaces'][1]['portType'] = 'RJ45'
        def save():
            self.reservations.save(self.db, self.actor, 'router', self.reserve(), record,
                                   networking={'details': details, 'reviews': {}})
            return active_records(reconstruct_inventory(self.db), 'devices')['router']
        details = save()
        patch = {'version': 1, 'overrides': {'network': {'3': {'portType': 'SFP'}}},
                 'bindings': {wan: 3}}
        details = dict(details, portInventory=patch)
        with self.assertRaisesRegex(ValueError, 'interface and port'):
            save()
        details['networkInterfaces'][1]['portType'] = 'SFP'
        with self.assertRaisesRegex(ValueError, 'interface and port'):
            save()
        patch['resolve'] = {wan: 'usePort'}
        with self.assertRaisesRegex(ValueError, 'interface and port'):
            save()

        # Seed an already linked mismatch in this disposable database only.
        patch.pop('resolve')
        patch['overrides']['network']['3']['portType'] = 'RJ45'
        linked = save()
        linked['portInventory']['network']['overrides']['3']['portType'] = 'SFP'
        linked['networkInterfaces'][1]['portType'] = 'RJ45'
        self.db.execute('BEGIN')
        write_advanced_inventory(self.db, 'devices', 'router', linked)
        self.db.commit()
        details = dict(before, portInventory={'version': 1})
        with self.assertRaisesRegex(ValueError, 'interface and port'):
            save()
        details['portInventory']['resolve'] = {wan: 'usePort'}
        saved = save()
        inventory = saved['portInventory']
        self.assertEqual(inventory['bindings'], {wan: 3})
        self.assertEqual(inventory['history'][0]['previous'], {'portType': 'RJ45'})
        self.assertEqual(inventory['history'][0]['actor'], self.actor)
        self.assertEqual(saved['wanConnections'], before['wanConnections'])
        self.assertEqual(saved['networkInterfaces'], before['networkInterfaces'])
        self.assertEqual(inventory['groups'], {})
        details = dict(saved, portInventory={'version': 1, 'bindings': {wan: 4}})
        with self.assertRaisesRegex(ValueError, 'WAN connection'):
            save()
        details['portInventory'] = {'version': 1, 'bindings': {before['networkInterfaces'][0]['id']: 3}}
        with self.assertRaisesRegex(ValueError, 'only one physical interface'):
            save()
        details['portInventory'] = {'version': 1, 'overrides': {'network': {'3': {'portType': 'RJ45'}}}}
        with self.assertRaisesRegex(ValueError, 'Unmap'):
            save()
        from backend.interface_address_saves import prepare_interface_save
        for section in ('Racks', 'IPAM'):
            with self.assertRaises(PermissionError):
                prepare_interface_save(self.db, self.actor, reconstruct_inventory(self.db), record, record,
                                       {'details': details, 'reviews': {}}, section)
        details.pop('portInventory')
        self.assertEqual(save(), saved)

    def test_combo_socket_has_one_capacity_and_a_compatible_binding(self):
        from backend.port_inventory import apply_inventory
        record = {'type': 'Firewall', 'model': '6100 MAX', 'manufacturer': 'Netgate',
                  'typeDetails': {'portCount': 8}}
        patch = {'version': 1, 'adopt': 'model', 'bindings': {'a': 1}}
        def save():
            result = {'networkInterfaces': [{'id': 'a', 'name': 'WAN', 'maxSpeed': '1000 Mbps'},
                                            {'id': 'b', 'name': 'LAN'}]}
            apply_inventory(record, {}, {'portInventory': patch}, result, {}, {'a': 'a', 'b': 'b'},
                            self.actor, {}, True)
            return result['portInventory']
        self.assertEqual(save()['media'], {})
        patch['bindings']['a'] = {'number': 1, 'medium': 'SFP+'}
        with self.assertRaisesRegex(ValueError, 'shared socket'):
            save()
        patch['bindings']['a'] = {'number': 1, 'medium': 'SFP'}
        self.assertEqual(save()['media'], {'a': 'SFP'})
        patch['bindings']['b'] = {'number': 1, 'medium': 'RJ45'}
        with self.assertRaisesRegex(ValueError, 'only one'):
            save()

    def test_distinct_power_namespaces_and_no_implied_cabling(self):
        from backend.port_inventory import apply_inventory
        record = {'type': '__caffoot_builtin_poe_injector__',
                  'typeDetails': {'powerInputCount': 1, 'poeChannelCount': 8}}
        result = {}
        patch = {'version': 1, 'overrides': {
            kind: {'1': {'label': kind}} for kind in ('network', 'powerOutput', 'powerInput')}}
        apply_inventory(record, {}, {'portInventory': patch}, result, {}, {}, self.actor, {}, True)
        inventory = result['portInventory']
        for kind, count in [('network', 8), ('powerOutput', 8), ('powerInput', 1)]:
            self.assertEqual(inventory[kind]['overrides'], {'1': {'label': kind}})
            self.assertEqual(inventory[kind]['nextOrdinal'], count + 1)
        self.assertFalse(inventory['bindings'])
        self.assertEqual(set(result), {'portInventory'})

    def test_adopted_model_and_unknown_reset_are_distinct(self):
        from backend.port_inventory import effective_port
        record = dict(self.simple, id='switch', name='Switch', type='Switch', manufacturer='Ubiquiti',
                      model='USW-24-POE', typeDetails={'portCount': '26'}, primaryIp='')
        def request(**fields):
            return {'details': {'portInventory': {'version': 1, **fields}}, 'reviews': {}}
        create_device(self.db, self.actor, record, networking=request(adopt='model'))
        def inventory():
            return active_records(reconstruct_inventory(self.db), 'devices')['switch']['portInventory']
        self.assertEqual(effective_port(inventory(), 25), {'portType': 'SFP', 'maxSpeed': '1 Gb/s'})
        original = inventory()
        for value, expected in ((None, None), ('10 Gb/s', '10 Gb/s'), ('1 Gb/s', '1 Gb/s'),
                                (None, None), ({'reset': True}, '1 Gb/s')):
            self.reservations.save(self.db, self.actor, 'switch', self.reserve('switch'), record,
                                   networking=request(overrides={'network': {'25': {'maxSpeed': value}}}))
            self.assertEqual(effective_port(inventory(), 25)['maxSpeed'], expected)
            overrides = {} if expected == '1 Gb/s' else {'25': {'maxSpeed': expected}}
            self.assertEqual(inventory()['network']['overrides'], overrides)
            self.assertEqual(inventory()['network']['allocated'], original['network']['allocated'])
            self.assertEqual(inventory()['baseline'], original['baseline'])
        for kind in ('Layer 3 Switch', 'Router', 'Firewall'):
            with self.assertRaisesRegex(ValueError, 'ordinary new Switch'):
                create_device(self.db, self.actor, dict(self.simple, type=kind, id='bad', name='bad',
                              typeDetails={'portCount': '8'}, primaryIp=''), networking=request(adopt='copper'))

    def test_advanced_storage_requires_transaction_and_existing_inventory_identity(self):
        self.db.commit()
        before = list(self.db.iterdump())
        with self.assertRaisesRegex(RuntimeError, '^Advanced inventory changes require an inventory transaction$'):
            write_advanced_inventory(self.db, 'devices', 'router', {'portGroups': []})
        self.assertEqual(list(self.db.iterdump()), before)
        self.db.execute('BEGIN')
        with self.assertRaises(sqlite3.IntegrityError):
            write_advanced_inventory(self.db, 'devices', 'missing-device', {'portGroups': []})
        self.db.rollback()
        self.assertEqual(list(self.db.iterdump()), before)
        # In this disposable database only, simulate a corrupt legacy row to
        # exercise the existing explicit orphan check independently of the foreign key.
        self.db.execute('PRAGMA foreign_keys=OFF')
        self.db.execute("INSERT INTO inventory_batch1_devices(identity,details) VALUES('missing-device','{}')")
        with self.assertRaisesRegex(RuntimeError, '^Advanced inventory details refer to a missing inventory record$'):
            validate_advanced_inventory_storage(self.db)
        self.db.rollback()
        self.db.execute('PRAGMA foreign_keys=ON')
        self.assertEqual(list(self.db.iterdump()), before)
        validate_advanced_inventory_storage(self.db)

    def test_port_groups_do_not_convert_simple_networking(self):
        original = reconstruct_inventory(self.db)
        request = {'details':{'portGroups':[dict(id=new_id(), portType='RJ45', count=8)]}, 'reviews':{}}
        self.reservations.save(self.db, self.actor, 'router', self.reserve(), self.simple, networking=request)
        saved = reconstruct_inventory(self.db)
        hardware = active_records(saved, 'devices')['router']
        self.assertEqual(hardware['portGroups'][0]['count'], 8)
        self.assertNotIn('networkInterfaces', hardware)
        self.assertEqual(saved['devices'][0]['primaryIp'], self.simple['primaryIp'])
        self.assertEqual(saved['ipAllocations'], original['ipAllocations'])
        cleared = {'details':{'portGroups':[]}, 'reviews':{}}
        self.reservations.save(self.db, self.actor, 'router', self.reserve(), self.simple, networking=cleared)
        saved = reconstruct_inventory(self.db)
        self.assertNotIn('router', active_records(saved, 'devices'))
        self.assertEqual(saved['ipAllocations'], original['ipAllocations'])
        record = {**self.simple, 'id':'no-address', 'name':'No address', 'primaryIp':''}
        create_device(self.db, self.actor, record, networking=request)
        saved = reconstruct_inventory(self.db)
        self.assertEqual(active_records(saved, 'devices')['no-address']['portGroups'][0]['count'], 8)
        self.assertEqual(saved['ipAllocations'], original['ipAllocations'])

    def test_historical_port_groups_can_be_corrected_but_not_created_or_replaced(self):
        server = dict(id='server', name='Server', type='Server - Physical', mountType='Unknown',
                      location='Unknown', primaryIp='')
        group = dict(id=uuid.uuid4().hex, count=6)
        corrected = dict(group, count=8)

        def request(*rows):
            return dict(details=dict(portGroups=list(rows)), reviews={})

        before = list(self.db.iterdump())
        with self.assertRaisesRegex(ValueError, 'supported physical'):
            create_device(self.db, self.actor, server, networking=request(dict(group, id=new_id())))
        self.assertEqual(list(self.db.iterdump()), before)
        create_device(self.db, self.actor, server)
        # Restore a pre-existing row without granting permission to add one today.
        self.db.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.db, 'devices', 'server', dict(portGroups=[group]))
        self.db.commit()
        allocations = reconstruct_inventory(self.db)['ipAllocations']
        revision = self.reserve('server')
        before = list(self.db.iterdump())
        for rows in ([dict(group, id=new_id())], [group, dict(group, id=new_id())],
                     [dict(group, count=0)], [dict(group, count=1.5)], [group, group]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                self.reservations.save(self.db, self.actor, 'server', revision, server, networking=request(*rows))
            self.assertEqual(list(self.db.iterdump()), before)
        for section in ('IPAM', 'Racks'):
            with self.assertRaises(PermissionError):
                self.reservations.save(self.db, self.actor, 'server', revision, server, section=section,
                                       networking=request(corrected))
            self.assertEqual(list(self.db.iterdump()), before)
        self.reservations.save(self.db, self.actor, 'server', revision, server, networking=request(corrected))
        saved = reconstruct_inventory(self.db)
        self.assertEqual(active_records(saved, 'devices')['server'], dict(portGroups=[corrected]))
        self.assertEqual(saved['ipAllocations'], allocations)
        self.reservations.save(self.db, self.actor, 'server', self.reserve('server'), server, networking=request())
        cleared = reconstruct_inventory(self.db)
        self.assertNotIn('server', active_records(cleared, 'devices'))
        self.assertEqual(cleared['ipAllocations'], allocations)

    def test_port_group_history_is_local_to_one_physical_device(self):
        group = dict(id=uuid.uuid4().hex, count=6, portType='RJ45')
        saved = dict(portGroups=[group])
        updated = dict(portGroups=[dict(group, count=8)])
        server = dict(id='server', type='Server - Physical')
        for destination in (dict(server, id='copy'), dict(server, type='Printer'), dict(server, isVirtual=True)):
            with self.subTest(destination=destination), self.assertRaises(ValueError):
                validate_interface_input(destination, saved, updated, server)
        for guest in (dict(server, type='Router', isVirtual=True), dict(server, type='Server - Virtual')):
            with self.subTest(guest=guest), self.assertRaises(ValueError):
                validate_interface_input(guest, saved, updated, guest)
        limited = dict(server, typeDetails=dict(portCount=5))
        self.assertEqual(validate_interface_input(limited, saved, saved, limited), saved)
        with self.assertRaisesRegex(ValueError, 'cannot exceed'):
            validate_interface_input(limited, saved, updated, limited)

    def test_historical_group_correction_keeps_named_interface_and_requires_devices_edit(self):
        server = dict(id='server', name='Server', type='Server - Physical', mountType='Unknown',
                      location='Unknown', primaryIp='')
        create_device(self.db, self.actor, server)
        group = dict(id=uuid.uuid4().hex, count=6, portType='RJ45')
        interface = dict(id=uuid.uuid4().hex, name='Management', addresses=[], portGroupId=group['id'])
        self.db.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.db, 'devices', 'server', dict(portGroups=[group], networkInterfaces=[interface]))
        self.db.commit()
        revision = self.reserve('server')
        corrected = dict(portGroups=[dict(group, count=8, maxSpeed='1 Gb/s')], networkInterfaces=[interface])
        request = dict(details=corrected, reviews={})
        before = list(self.db.iterdump())
        with self.assertRaisesRegex(PermissionError, 'managed address changes only'):
            self.reservations.save(self.db, self.actor, 'server', revision, server, section='IPAM', networking=request)
        with self.assertRaisesRegex(ValueError, 'supported physical'):
            extra = dict(corrected, portGroups=[group, dict(id=new_id(), count=2)])
            self.reservations.save(self.db, self.actor, 'server', revision, server,
                                   networking=dict(details=extra, reviews={}))
        self.assertEqual(list(self.db.iterdump()), before)
        self.reservations.save(self.db, self.actor, 'server', revision, server, networking=request)
        self.assertEqual(active_records(reconstruct_inventory(self.db), 'devices')['server'], corrected)

    def test_direct_addresses_require_review_to_release_legacy_address(self):
        primary = new_id()
        details = {'primaryAddressId': primary, 'networkInterfaces': [
            dict(id=new_id(), name=None, addresses=[
                dict(id=primary, family=4, address='192.0.2.21', mode='managed', subnetId='v4'),
            ]),
        ]}
        original = reconstruct_inventory(self.db)
        with self.assertRaisesRegex(ValueError, 'Review and confirm release'):
            self.reservations.save(self.db, self.actor, 'router', self.reserve(), self.simple,
                                 networking={'details':details, 'reviews':{}})
        self.assertEqual(reconstruct_inventory(self.db), original)
        review = {'oldIp':'192.0.2.20', 'newIp':'', 'expectedOld':original['ipAllocations']['192.0.2.20'],
                  'expectedNew':None, 'confirmed':True}
        self.reservations.save(self.db, self.actor, 'router', self.reserve(), self.simple,
                             networking={'details':details, 'reviews':{'192.0.2.20':review}})
        saved = reconstruct_inventory(self.db)
        self.assertEqual(saved['devices'][0]['primaryIp'], '192.0.2.21')
        self.assertEqual(saved['ipAllocations']['192.0.2.20']['status'], 'Available')
        self.assertEqual(saved['ipAllocations']['192.0.2.20']['notes'], 'Retain')
        self.assertEqual(saved['ipAllocations']['192.0.2.21']['deviceId'], 'router')

    def test_explicit_vm_adapter_preserves_historical_identity_and_recovers(self):
        create_device(self.db, self.actor, dict(id='host', type='Server - Physical', name='Fixture Host',
                      mountType='On A Desk', location='Unknown', typeDetails={
                          'serverService_Hypervisor':True, 'hypervisorProduct':'KVM'}))
        vm = dict(id='guest', name='Fixture Guest', type='Server - Virtual', isVirtual=True,
                  virtualHostId='host', virtualPlatform='KVM', status='Powered Off',
                  mountType='Not Applicable', location='Unknown', typeDetails={'vmNicCount':'2'})
        historical, first, second = new_id(), new_id(), new_id()
        details = {'primaryAddressId':first, 'networkInterfaces':[
            dict(id=historical, name='Virtual Adapter 2', mac='02:00:00:00:00:22', addresses=[
                dict(id=first, address='192.0.2.65', family=4, mode='managed', subnetId='v4')]),
            dict(id=new_id(), name=None, addresses=[
                dict(id=second, address='192.0.2.66', family=4, mode='managed', subnetId='v4')]),
        ]}
        create_device(self.db, self.actor, vm, networking={'details':details, 'reviews':{}})
        before = reconstruct_inventory(self.db)
        backup_before = sqlite3.connect(':memory:')
        self.addCleanup(backup_before.close)
        self.db.backup(backup_before)
        previous = active_records(before, 'devices')['guest']
        legacy, ordinary = previous['networkInterfaces']
        self.assertNotIn('adapterNumber', legacy)

        updated = copy.deepcopy(previous)
        moved_address = updated['networkInterfaces'][1]['addresses'].pop()
        updated['networkInterfaces'].append(dict(id=new_id(), name='Virtual Adapter 2',
                                                adapterNumber=2, addresses=[moved_address]))
        vm = next(row for row in before['devices'] if row['id']=='guest')
        self.reservations.save(self.db, self.actor, 'guest', self.reserve('guest'), vm,
                             networking={'details':updated, 'reviews':{}})
        after = reconstruct_inventory(self.db)
        current = active_records(after, 'devices')['guest']
        self.assertEqual(current['networkInterfaces'][0], legacy)
        self.assertEqual(current['networkInterfaces'][1]['id'], ordinary['id'])
        self.assertEqual(current['networkInterfaces'][2]['adapterNumber'], 2)
        self.assertEqual(current['networkInterfaces'][2]['addresses'][0], moved_address)
        self.assertEqual(before['ipAllocations'], after['ipAllocations'])
        self.assertEqual(current['primaryAddressId'], previous['primaryAddressId'])

        invalid = dict(vm, typeDetails={'vmNicCount':'1'})
        with self.assertRaisesRegex(ValueError, 'cannot be fewer'):
            self.reservations.save(self.db, self.actor, 'guest', self.reserve('guest'), invalid)
        forged = copy.deepcopy(current)
        forged['networkInterfaces'][0]['adapterNumber'] = 2
        with self.assertRaisesRegex(ValueError, 'cannot be renumbered'):
            self.reservations.save(self.db, self.actor, 'guest', self.reserve('guest'), vm,
                                 networking={'details':forged, 'reviews':{}})
        self.assertEqual(reconstruct_inventory(self.db), after)
        restored = sqlite3.connect(':memory:')
        self.addCleanup(restored.close)
        self.db.backup(restored)
        self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
        self.assertEqual(reconstruct_inventory(restored), after)
        backup_before.backup(restored)
        self.assertEqual(reconstruct_inventory(restored), before)
        self.assertEqual(restored.execute('PRAGMA user_version').fetchone()[0],
                         self.db.execute('PRAGMA user_version').fetchone()[0])

    def test_direct_addresses_without_named_interfaces(self):
        primary, secondary = new_id(), new_id()
        details = {'primaryAddressId': primary, 'networkInterfaces': [
            dict(id=new_id(), name=None, addresses=[
                dict(id=primary, family=4, address='192.0.2.20', mode='managed', subnetId='v4'),
                dict(id=secondary, family=4, address='192.0.2.21', mode='managed', subnetId='v4'),
            ]),
        ]}
        self.reservations.save(self.db, self.actor, 'router', self.reserve(), self.simple,
                             networking={'details':details, 'reviews':{}})
        saved = reconstruct_inventory(self.db)
        active = active_records(saved, 'devices')['router']
        self.assertIsNone(active['networkInterfaces'][0]['name'])
        self.assertEqual(saved['devices'][0]['primaryIp'], '192.0.2.20')
        self.assertEqual(saved['ipAllocations']['192.0.2.20']['notes'], 'Retain')
        self.assertEqual(saved['ipAllocations']['192.0.2.21']['deviceId'], 'router')
        self.assertEqual(active_records(saved, 'ipAllocations')['192.0.2.21']['addressId'],
                         active['networkInterfaces'][0]['addresses'][1]['id'])
        for invalid in ('hardware', 'wan'):
            proposed = copy.deepcopy(active)
            if invalid == 'hardware':
                proposed['networkInterfaces'][0]['mac'] = '00:11:22:33:44:55'
            else:
                proposed['wanConnections'] = [dict(id=new_id(), interfaceId=proposed['networkInterfaces'][0]['id'])]
            with self.assertRaises(ValueError):
                self.reservations.save(self.db, self.actor, 'router', self.reserve(), saved['devices'][0],
                                     networking={'details':proposed, 'reviews':{}})
            self.assertEqual(reconstruct_inventory(self.db).batch1, saved.batch1)

    def test_upgrade_coexistence_rollback_and_recovery(self):
        before = reconstruct_inventory(self.db)
        self.assertEqual(active_records(before, 'devices'), {})
        self.assertEqual(active_records(before, 'ipAllocations'), {})
        self.assertEqual(self.db.execute('SELECT max(version) FROM schema_migrations').fetchone(), (schema.SCHEMA_VERSION,))
        with patch.object(schema, 'SCHEMA_VERSION', 35), self.assertRaisesRegex(RuntimeError, 'newer'):
            schema.initialise_database(self.db)
        with self.assertRaisesRegex(ValueError, 'Historical'):
            create_device(self.db, self.actor, {**self.simple, 'id': 'forged', 'networkInterfaces': []})
        state = self.configure()
        device = state['devices'][0]
        self.assertEqual(device['networkInterfaces'], before['devices'][0]['networkInterfaces'])
        self.assertEqual(device['wanConnections'], 'Historical uplink')
        self.assertTrue(state['ipAllocations']['192.0.2.20']['honeypot'])
        self.assertEqual(state['ipAllocations']['192.0.2.20']['notes'], 'Retain')
        active = active_records(state, 'devices')['router']
        lan, wan = active['networkInterfaces']
        self.assertEqual(lan['mac'], '00:11:22:aa:bb:cc')
        self.assertTrue(wan['dhcpAssigned'])
        self.assertEqual(lan['addresses'][1]['address'], 'fd42::20')
        self.assertEqual(active_records(state, 'ipAllocations')['fd42::20']['addressId'],
                         lan['addresses'][1]['id'])

        message = ('This older inventory export cannot replace existing network or virtual drive records. '
                   'To recover the installation, restore a complete backup with its matching Caffoot Lite version.')
        with self.assertRaisesRegex(ImportRejected, '^' + re.escape(message) + '$'):
            stage_inventory(self.db, before)
        with sqlite3.connect(':memory:') as recovered:
            self.db.backup(recovered)
            schema.initialise_database(recovered)
            restored = reconstruct_inventory(recovered)
            self.assertEqual(restored, state)
            self.assertEqual(restored.batch1, state.batch1)
            self.assertEqual(recovered.execute('PRAGMA integrity_check').fetchone(), ('ok',))

        rev = self.reserve()
        proposed = copy.deepcopy(active)
        proposed['networkInterfaces'][0]['addresses'].pop()
        with self.assertRaisesRegex(ValueError, 'Review and confirm release'):
            self.reservations.save(self.db, self.actor, 'router', rev, {**device, 'notes':'Unsaved'},
                                 networking={'details':proposed, 'reviews':{}})
        self.assertEqual(reconstruct_inventory(self.db), state)
        self.assertEqual(reconstruct_inventory(self.db).batch1, state.batch1)
        self.reservations.save(self.db, self.actor, 'router', rev, {**device, 'notes':'Saved'})
        self.assertEqual(reconstruct_inventory(self.db).batch1, state.batch1)

    def test_secondary_address_ownership_and_strict_families(self):
        state = self.configure()
        active = active_records(state, 'devices')['router']
        rev = self.reserve()
        proposed = copy.deepcopy(active)
        proposed['networkInterfaces'][0]['addresses'].append(
            dict(id=new_id(), family=6, address='fd42::0020', mode='managed', subnetId='v6'))
        with self.assertRaisesRegex(ValueError, 'Duplicate Device address'):
            self.reservations.save(self.db, self.actor, 'router', rev, state['devices'][0],
                                 networking={'details':proposed, 'reviews':{}})
        change = dict(status='Assigned', deviceId='', notes='Forged ownership')
        with self.assertRaisesRegex(ValueError, 'through the device'):
            change_independent_allocation(self.db, self.actor, 'fd42::20', change)
        change_inventory_record(self.db, self.actor, 'subnets', 'new-block', {
            'id':'new-block', 'kind':'container', 'name':'IPv6 Block', 'cidr':'fd40::/16',
        }, expected_vlans=[])
        with self.assertRaisesRegex(ValueError, 'inside parent'):
            change_inventory_record(self.db, self.actor, 'subnets', 'v4', {
                **state['subnets'][0], 'parentId':'new-block',
            }, expected_record=state['subnets'][0], expected_vlans=[])
