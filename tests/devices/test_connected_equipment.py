"""Exercise real equipment reservations, sparse ports and cross-section edits."""
import json
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.collection_saves import change_inventory_record, change_ipam_subnet_and_vlan_records
from backend.device_saves import create_device
from backend.infrastructure import project_connections, change_sockets, save_relationship
from backend.inventory import reconstruct_inventory, require_legacy_replacement_compatible, ImportRejected
from backend.mfa import code_at
from backend.schema import initialise_database
from enabled_inventory import DeviceReservationFixtures, enable_inventory_features


def port(device, number, kind='network'):
    return dict(device=device, kind=kind, number=number)


class ConnectedEquipmentTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys=ON')
        initialise_database(self.db)
        enable_inventory_features(self.db)
        self.actor, secret = bootstrap_first_admin(self.db, 'owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.actor, code_at(secret, time.time()))
        self.grants = DeviceReservationFixtures(self.db)
        for key, kind, details in [('a','Switch',dict(portCount=4)), ('b','Switch',dict(portCount=8)),
                                   ('p','PDU',dict(pduOutletCount=4, powerInputCount=1)),
                                   ('u','UPS',dict(powerOutlets=5, powerInputCount=2))]:
            create_device(self.db, self.actor, dict(id=key, name=key.upper(), type=kind,
                          typeDetails=details, location='Office', primaryIp='', status='Active'))

    def view(self, **rights):
        return project_connections(self.db, dict({'Devices':True,'Racks':True,'IPAM':True}, **rights))

    def save(self, key, **changes):
        revision = self.grants.reserve(key, self.actor)
        record = next(d for d in reconstruct_inventory(self.db)['devices'] if d['id'] == key)
        record.update(changes.pop('fields', {}))
        changes.setdefault('revisions', dict(self.db.execute('SELECT id,revision FROM inventory_devices')))
        self.grants.save(self.db, self.actor, key, revision, record, connections=changes)

    def vlan(self, key, number, expected=None):
        record = dict(id=key, name=key.upper(), vlanId=number) if number else None
        change_inventory_record(self.db, self.actor, 'vlans', key, record, expected_record=expected)
        return record

    def test_management_socket_is_distinct_and_survives_catalogue_changes(self):
        import json
        from backend.schema import initialise_database
        model = 'FlexNetwork 5140 HI R9L61A'
        create_device(self.db, self.actor, dict(id='core', name='Core', type='Layer 3 Switch',
                      manufacturer='HPE', model=model, typeDetails=dict(portCount=28),
                      location='Office', primaryIp='', status='Active'))
        jack = dict(device='core', kind='network', socket='management')
        link = dict(kind='network', source=jack, target=port('a', 1))
        self.save('core', links=[link, dict(kind='network', source=port('core', 28), target=port('b', 1))])
        links = self.view()['links']
        self.assertEqual(len(links), 2)
        self.assertFalse(self.view(Devices=False)['links'])
        self.assertEqual(self.db.execute("SELECT slot,label FROM connection_points WHERE device='core' "
                                         "ORDER BY slot").fetchall(), [('28', ''), ('management', '')])
        initialise_database(self.db)
        self.assertEqual(self.view()['links'], links)
        with self.assertRaises(ValueError):
            self.save('core', fields={'model': 'FlexNetwork 5140 HI R9L63A'})
        with self.assertRaises(ValueError):
            self.save('b', links=[dict(link, target=jack, source=port('b', 2))])
        with self.assertRaises(ValueError):
            self.save('core', memberships=[dict(port=jack, native=False, tags=[])])
        self.assertFalse(self.view()['memberships'])
        self.assertEqual(self.view()['links'], links)
        self.db.execute("INSERT OR REPLACE INTO inventory_settings VALUES('hardwareSeedPreferences',?)",
                        (json.dumps({'maker:hpe': {'hidden': True}}),))
        self.db.commit()
        self.save('core', fields={'name': 'Renamed'})
        self.assertEqual(self.view()['links'], links)
        key = next(item['id'] for item in links if item['source'] == jack)
        self.save('a', remove=[dict(table='links', id=key)])
        self.assertEqual(len(self.view()['links']), 1)
        self.assertFalse(self.db.execute("SELECT 1 FROM connection_points WHERE slot='management'").fetchone())
        with self.assertRaises(ValueError):
            self.save('a', links=[link])

    def test_management_proof_and_exclusive_connector_shape(self):
        from backend.connection_points import resolve_point
        from backend.port_inventory import ordered_models
        rows = [row for row in ordered_models()[1].values() if row.get('managementSocket')]
        self.assertEqual(len(rows), 31)
        for index, row in enumerate(rows):
            key = 'managed' + str(index)
            create_device(self.db, self.actor, dict(id=key, name=key, type=row['t'], manufacturer=row['m'],
                          model=row['v'], typeDetails=dict(portCount=int(row['f']['portCount'])),
                          location='Office', primaryIp='', status='Active'))
            jack = dict(kind='network', device=key, socket='management')
            self.db.execute('BEGIN')
            self.assertTrue(resolve_point(self.db, jack), row['v'])
            self.db.rollback()
        for extra in (dict(number=1), dict(interface='x'), dict(label='x'), dict(accessory='a'),
                      dict(location='x'), dict(kind='powerInput'), dict(socket='other'), dict(id='new'),
                      dict(device='b'), dict(poe=True), dict(vlan=5)):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                self.save('a', links=[dict(kind='network', source=port('a', 1), target={**jack, **extra})])
        for left, right in [(jack, port('a', 1)), (port('a', 1), jack)]:
            with self.assertRaises(ValueError):
                self.save('a', links=[dict(kind='network', source=left, target=right, poe=True)])
        self.assertFalse(self.view()['links'])
        self.assertFalse(self.db.execute('SELECT 1 FROM connection_points').fetchone())

    def test_management_rejects_uncertain_inventory_and_numeric_mappings(self):
        from backend.connection_points import management_socket
        from backend.port_inventory import map_members, map_interfaces
        record = dict(type='Layer 3 Switch', manufacturer='HPE', model='FlexNetwork 5140 HI R9L61A',
                      typeDetails=dict(portCount=28))
        space = dict(allocated=[dict(first=1, ordinal=1, length=28)], retired=[], overrides={})
        inventory = dict(network=space, baseline=dict(mode='manual'), groups={}, bindings={})
        self.assertEqual(management_socket(self.db, record, {'portInventory': inventory}), ('management', ''))
        for bad in [dict(isVirtual=True), dict(typeDetails={}), dict(typeDetails=dict(portCount=29)),
                    dict(model='FlexNetwork'), dict(manufacturer='Other')]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                management_socket(self.db, {**record, **bad}, {})
        for conflict in [dict(groups={'g': [1]}), dict(bindings={'i': 1}),
                         dict(network=dict(space, overrides={'1': {'label': 'MGMT'}})),
                         dict(network=dict(space, retired=[1])), dict(baseline=dict(mode='copper'))]:
            with self.subTest(conflict=conflict), self.assertRaises(ValueError):
                management_socket(self.db, record, {'portInventory': {**inventory, **conflict}})
        for item in ['management', {'socket': 'management'}, {'socket': 'management', 'number': 1}]:
            with self.assertRaises(ValueError):
                map_members(inventory, {'g': [item]}, {'g': 'g'}, [{'id': 'g'}])
            with self.assertRaises(ValueError):
                map_interfaces(inventory, {'bindings': {'i': item}}, {'i': 'i'}, [], [], self.actor, {})
        self.assertFalse(inventory['bindings'] or inventory['groups'])

    def test_connected_management_backup_and_invalid_downgrade_marker(self):
        create_device(self.db, self.actor, dict(id='core', name='Core', type='Layer 3 Switch',
                      manufacturer='Cisco', model='C9200L-24T-4G-E', typeDetails=dict(portCount=28),
                      location='Office', primaryIp='', status='Active'))
        jack = dict(device='core', kind='network', socket='management')
        self.save('a', links=[dict(kind='network', source=port('a', 2), target=jack)])
        copy = sqlite3.connect(':memory:')
        self.addCleanup(copy.close)
        self.db.backup(copy)
        initialise_database(copy)
        self.assertEqual(project_connections(copy, dict(Devices=True, Racks=True, IPAM=True)), self.view())
        with copy:
            copy.execute('DELETE FROM schema_migrations WHERE version=41')
        with self.assertRaisesRegex(RuntimeError, 'management'):
            initialise_database(copy)
        self.assertEqual(copy.execute('SELECT max(version) FROM schema_migrations').fetchone(), (40,))

    def test_shared_vlan_renumber_and_delete(self):
        main = self.vlan('v', 24)
        extra = self.vlan('t', 30)
        self.vlan('x', 35)
        operations = [dict(collection='subnets', id=str(i), expected=None,
                           record=dict(id=str(i), name='Area '+str(i), kind='network', purpose='LAN', gatewayState='configured', vlan=24,
                                       cidr=f'10.64.{i}.0/24', gateway=f'10.64.{i}.1')) for i in (1,2)]
        change_ipam_subnet_and_vlan_records(self.db, self.actor, operations, expected_vlans=[main])
        self.save('a', memberships=[dict(port=port('a',1),native='v',tags=['t','x']),
                                    dict(port=port('a',2),native='x',tags=['v','t'])])
        updated = self.vlan('v', 25, main)
        self.assertEqual([s['vlan'] for s in reconstruct_inventory(self.db)['subnets']], [25,25])
        with self.assertRaises(ValueError):
            self.vlan('v', None, updated)
        self.assertFalse(self.view(IPAM=False)['memberships'])
        self.vlan('t', None, extra)
        self.assertEqual(self.view()['memberships'][0]['tags'], ['x'])
        for item in operations:
            new = dict(item['record'],vlan=25)
            change_inventory_record(self.db,self.actor,'subnets',item['id'],dict(new,vlan=None),
                                    expected_record=new,expected_vlans=[updated])
        self.vlan('v', None, updated)
        self.assertEqual(self.view()['memberships'], [dict(port=port('a',2),native='x',tags=None)])

    def test_connected_panel_resize_keeps_used_ports(self):
        rack = dict(id='r', name='Office', heightU=42, location='Office')
        panel = dict(id='panel', type='patch', rackId='r', face='front', portCount=24, startU=2, heightU=1)
        change_inventory_record(self.db, self.actor, 'racks', 'r', rack)
        change_inventory_record(self.db, self.actor, 'rackAccessories', 'panel', panel)
        # Reopen an older panel with an occupied last port outside the current choices.
        with self.db:
            self.db.execute("UPDATE inventory_rack_accessories SET record_json="
                            "json_set(record_json, '$.portCount', 16, '$.heightU', 13) WHERE id='panel'")
        panel = dict(panel, portCount=16, heightU=13)
        peer = dict(accessory='panel', kind='network', number=16)
        self.save('a', links=[dict(kind='network', source=port('a', 4), target=peer)])
        links = self.view()['links']
        panel = dict(panel, name='Reopened panel')
        change_inventory_record(self.db, self.actor, 'rackAccessories', 'panel', panel)
        self.assertEqual(reconstruct_inventory(self.db)['rackAccessories'], [panel])
        self.assertEqual(self.view()['links'], links)
        before = list(self.db.iterdump())
        with self.assertRaises(ValueError):
            change_inventory_record(self.db, self.actor, 'rackAccessories', 'panel', dict(panel, portCount=12))
        self.assertEqual(list(self.db.iterdump()), before)
        change_inventory_record(self.db, self.actor, 'rackAccessories', 'panel', dict(panel, portCount=48))
        self.assertEqual(self.view()['links'], links)

    def test_ordinary_hardware_ports(self):
        from backend.connection_points import ordinary_ports, physical_interfaces
        from backend.device_types import PROFILES
        for kind in [*PROFILES, 'Server - Physical', 'Desktop', 'NAS', 'IP Camera', 'IP Phone',
                     'Wireless LAN Controller', 'Laptop', 'Tablet', 'Access Point', 'Printer', 'Scanner',
                     'UPS', 'PDU', 'Unknown']:
            if kind == '__caffoot_builtin_poe_injector__':
                continue
            with self.subTest(kind=kind):
                device = dict(type=kind, typeDetails=dict(networkConnection='Ethernet'))
                self.assertEqual(ordinary_ports(device, {}), 1)
                self.assertEqual(ordinary_ports(dict(device, isVirtual=True), {}), 0)
                device['typeDetails']['networkConnection'] = 'Wi-Fi'
                self.assertEqual(ordinary_ports(device, {}), 0)
        for kind in ['Server - Physical', 'Desktop', 'NAS', 'Wireless LAN Controller', 'Access Point']:
            self.assertEqual(ordinary_ports(dict(type=kind), {}), 1)
        for kind in ['Printer', 'Scanner', 'Laptop', 'Tablet', 'Unknown', 'UPS', 'PDU']:
            self.assertEqual(ordinary_ports(dict(type=kind), {}), 0)
        group = dict(portType='rj45', count=6)
        active = dict(portGroups=[group, dict(portType='USB', count=5)])
        self.assertEqual(ordinary_ports(dict(type='Access Point'), active), 6)
        self.assertEqual(ordinary_ports(dict(type='Access Point', typeDetails=dict(portCount=8)), active), 8)
        groups = dict(portGroups=[dict(id='optical',portType='SFP+',count=2),dict(id='dock',portType='USB',count=4)],
                      networkInterfaces=[dict(id='wired',name='Uplink',portGroupId='optical'),
                                         dict(id='direct',name='Dock',portGroupId='dock')])
        self.assertEqual(ordinary_ports(dict(type='Access Point'), groups, recorded_only=True), 2)
        self.assertEqual(physical_interfaces(dict(type='Access Point'), groups), ['wired'])
        storage = dict(type='__caffoot_builtin_drive_array__', typeDetails=dict(controllerCount=2,
                       storagePortGroups={'iSCSI':[dict(count=3, countAppliesTo='Each Controller')]}))
        self.assertEqual(ordinary_ports(storage, {}), 6)
        for key, kind, details in [('server','Server - Physical',dict(networkConnection='Ethernet')),
                                   ('ap','Access Point',dict(portCount=2)),
                                   ('printer','Printer',dict(networkConnection='Ethernet')),
                                   ('scanner','Scanner',dict(networkConnection='Wi-Fi'))]:
            create_device(self.db, self.actor, dict(id=key, name=key.upper(), type=kind,
                          typeDetails=details, location='Office', primaryIp='', status='Active'))
        counts = self.view()['ordinaryPorts']
        self.assertEqual(counts, {'server':1, 'ap':2, 'printer':1})
        self.assertNotIn('ordinaryPorts', self.view(Devices=False))
        self.save('server', links=[dict(kind='network', source=port('server',1), target=port('ap',2))])
        self.save('printer', links=[dict(kind='network', source=dict(device='printer', kind='network', label='Port 1'),
                                         target=port('a',1))])
        before = self.view()['links']
        self.assertIn(port('server',1), [item['source'] for item in before])
        for peer in [port('server',1), port('server',2), port('ap',3), port('printer',1), port('scanner',1),
                     dict(device='scanner',kind='network',label='LAN'),
                     dict(device='server',kind='network',label='Port 1')]:
            with self.subTest(peer=peer), self.assertRaises(ValueError):
                self.save('b', links=[dict(kind='network',source=port('b',1),target=peer)])
        with self.assertRaises(ValueError):
            self.save('ap', fields={'typeDetails':dict(portCount=1)})
        self.assertEqual(self.view()['links'], before)

    def earlier_phone(self, key, details, networking=None):
        """Restore the saved values from before the office-only creation rule."""
        create_device(self.db, self.actor, dict(id=key, name=key.upper(), type='IP Phone',
                      mountType='Unknown', location='Office', primaryIp='', status='Active'), networking=networking)
        mount = 'Not Applicable' if details.get('ipPhoneType') == 'Mobile' else 'Unknown'
        with self.db:
            self.db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,"
                            "'$.typeDetails',json(?),'$.mountType',?) WHERE id=?", (json.dumps(details), mount, key))

    def test_phone_ports_follow_saved_hardware(self):
        from backend.connection_points import ordinary_ports, physical_interfaces
        desktop = dict(type='IP Phone', typeDetails=dict(ipPhoneType='Desktop', powerInput='Battery'))
        self.assertEqual(ordinary_ports(desktop, {}), 0)
        self.assertEqual(ordinary_ports(dict(desktop, typeDetails=dict(ipPhoneType='Desktop'), mountType='Mobile'), {}), 0)
        for variant in ({}, {'ipPhoneType': 'Mobile'}, {'ipPhoneType': 'Desktop'}):
            phone = dict(type='IP Phone', typeDetails=variant)
            with self.subTest(variant=variant):
                self.assertEqual(ordinary_ports(phone, {}), int(variant.get('ipPhoneType') == 'Desktop'))
                for method in ('Wi-Fi', 'Other'):
                    self.assertEqual(ordinary_ports(dict(phone, typeDetails=dict(variant, networkConnection=method)), {}), 0)
                for details, count in [(dict(networkConnection='Ethernet'), 1), (dict(networkConnection='Fibre'), 1),
                                       (dict(powerInput='PoE+'), 1), (dict(portCount=2), 2)]:
                    self.assertEqual(ordinary_ports(dict(phone, typeDetails=dict(variant, **details)), {}), count)
                self.assertEqual(ordinary_ports(phone, dict(portGroups=[dict(portType='RJ45', count=3)])), 3)
                active = dict(networkInterfaces=[dict(id='dock', name='Dock', portType='RJ45'),
                                                 dict(id='usb', name='USB', portType='USB')])
                self.assertEqual(physical_interfaces(phone, active), ['dock'])
                self.assertEqual(physical_interfaces(dict(phone, isVirtual=True), active), [])
                untyped = dict(networkInterfaces=[dict(id='one', name='One')])
                self.assertEqual(physical_interfaces(phone, untyped), ['one'] if variant.get('ipPhoneType') == 'Desktop' else [])
                self.assertEqual(physical_interfaces(dict(phone, typeDetails=dict(variant, portCount=1)), untyped), ['one'])

    def test_both_writers_require_hardware_before_creating_a_cable_or_socket(self):
        from uuid import uuid4
        from backend.connection_points import equipment
        mobile = dict(ipPhoneType='Mobile', powerInput='Battery')
        dock = dict(id='new-' + uuid4().hex, name='Dock', addresses=[])
        self.earlier_phone('untyped', mobile, dict(details=dict(networkInterfaces=[dock]), reviews={}))
        interface = equipment(self.db, 'untyped')[1]['networkInterfaces'][0]['id']
        self.earlier_phone('mobile', mobile)
        self.earlier_phone('unknown', {})
        for key, kind in [('tablet', 'Tablet'), ('printer', 'Printer')]:
            create_device(self.db, self.actor, dict(id=key, name=key.upper(), type=kind,
                          mountType='Not Applicable' if key == 'tablet' else 'Unknown',
                          typeDetails={}, location='Office', primaryIp='', status='Active'))
        wall = dict(location='Office', kind='wallNetwork', label='Bench', create=True)
        session = self.grants.session(self.actor)
        for key in ('mobile', 'unknown', 'untyped', 'tablet', 'printer', 'u'):
            self.assertNotIn(key, self.view()['ordinaryPorts'])
            if key == 'untyped':
                self.assertEqual(self.view()['physicalInterfaces'][key], [])
            else:
                self.assertNotIn(key, self.view()['physicalInterfaces'])
            revision = self.grants.reserve(key, self.actor)
            record = next(d for d in reconstruct_inventory(self.db)['devices'] if d['id'] == key)
            before = list(self.db.iterdump())
            points = [port(key, 1), dict(device=key, kind='network', label='Desk LAN')]
            if key == 'untyped':
                points.append(dict(device=key, kind='network', interface=interface))
            for point in points:
                for source, target in ((wall, point), (point, wall)):
                    edits = dict(links=[dict(kind='network', source=source, target=target)], revisions={})
                    request = dict(deviceId=key, revision=revision, reservationId=self.grants.identities[self.actor, key],
                                   connections=edits)
                    with self.subTest(source=source, target=target):
                        with self.assertRaises(ValueError):
                            save_relationship(self.db, self.actor, request, session)
                        self.assertEqual(list(self.db.iterdump()), before)
                        with self.assertRaises(ValueError):
                            self.grants.save(self.db, self.actor, key, revision, record, connections=edits)
                        self.assertEqual(list(self.db.iterdump()), before)

    def test_selected_switch_port_rejects_an_unwired_peer_atomically(self):
        revision = self.grants.reserve('a', self.actor)
        revisions = dict(self.db.execute('SELECT id,revision FROM inventory_devices'))
        peer = dict(device='u', kind='network', label='Management LAN')
        link = dict(kind='network', source=port('a', 1), target=peer)
        request = dict(deviceId='a', revision=revision, reservationId=self.grants.identities[self.actor, 'a'],
                       ports=dict(numbers=[1], updates=dict(maxSpeed='1 Gb/s')),
                       connections=dict(links=[link], memberships=[], revisions=revisions))
        before = list(self.db.iterdump())
        with self.assertRaisesRegex(ValueError, 'documented connections'):
            save_relationship(self.db, self.actor, request, self.grants.session(self.actor))
        self.assertEqual(list(self.db.iterdump()), before)
        self.save('u', fields={'typeDetails':dict(powerOutlets=5, powerInputCount=2, networkConnection='Ethernet')})
        revisions['u'] += 1
        saved = save_relationship(self.db, self.actor, request, self.grants.session(self.actor))
        self.assertEqual(saved['item']['target'], peer)
        self.assertEqual(self.view()['links'], [saved['item']])
        with self.assertRaisesRegex(ValueError, 'documented connections'):
            self.save('u', fields={'typeDetails':dict(powerOutlets=5, powerInputCount=2)})
        self.assertEqual(self.view()['links'], [saved['item']])

    def test_saved_wired_interface_allows_a_custom_reference_without_a_number(self):
        from uuid import uuid4
        interface = dict(id='new-' + uuid4().hex, name='Dock', portType='RJ45', addresses=[])
        self.earlier_phone('mobile', dict(ipPhoneType='Mobile', powerInput='Battery'),
                           dict(details=dict(networkInterfaces=[interface]), reviews={}))
        self.assertNotIn('mobile', self.view()['ordinaryPorts'])
        saved_id, = self.view()['physicalInterfaces']['mobile']
        custom = dict(device='mobile', kind='network', label='Desk LAN')
        self.save('mobile', links=[dict(kind='network', source=custom, target=port('a', 1))])
        self.assertEqual(self.view()['links'][0]['source'], custom)
        named = dict(device='mobile', kind='network', interface=saved_id)
        self.save('mobile', remove=[dict(table='links', id=self.view()['links'][0]['id'])],
                  links=[dict(kind='network', source=port('a', 1), target=named)])
        self.assertEqual(self.view()['links'][0]['target'], named)

    def test_earlier_phone_ports_and_custom_labels_survive_unrelated_edits(self):
        for key, details in [('mobile', dict(ipPhoneType='Mobile', powerInput='Battery')), ('unknown', {})]:
            self.earlier_phone(key, dict(details, networkConnection='Ethernet'))
            custom = dict(device=key, kind='network', label='Desk LAN')
            self.save(key, links=[dict(kind='network', source=port(key, 1), target=port('a', 1)),
                                  dict(kind='network', source=port('a', 2), target=custom)])
            with self.assertRaises(ValueError):
                self.save(key, fields={'typeDetails':details})
            # Recreate a phone saved when the general type alone provided Port 1.
            with self.db:
                self.db.execute("UPDATE inventory_devices SET record_json=json_remove(record_json,"
                                "'$.typeDetails.networkConnection') WHERE id=?", (key,))
            earlier = self.view()['links']
            self.assertEqual(len(earlier), 2)
            self.assertNotIn(key, self.view()['ordinaryPorts'])
            self.save(key, fields={'name':'Renamed ' + key})
            self.assertEqual(self.view()['links'], earlier)
            with self.assertRaisesRegex(ValueError, 'connector number'):
                self.save(key, fields={'typeDetails':dict(details, networkConnection='Wi-Fi')})
            self.assertEqual(self.view()['links'], earlier)
            self.save(key, remove=[dict(table='links', id=item['id']) for item in earlier])
            self.assertEqual(self.view()['links'], [])
            for point in (port(key, 1), custom):
                with self.assertRaises(ValueError):
                    self.save(key, links=[dict(kind='network', source=point, target=port('a', 1))])

    def test_counted_custom_ports_share_capacity_at_both_ends(self):
        create_device(self.db, self.actor, dict(id='ap', name='Access Point', type='Access Point',
                      typeDetails=dict(portCount=2), location='Office', primaryIp='', status='Active'))
        custom = dict(device='ap', kind='network', label='Studio LAN')
        link = dict(kind='network', source=port('a', 1), target=custom)
        first = dict(link, source=port('a', 2), target=port('ap', 1))
        for label in ['Port 3', 'port 0003', 'Port 0', 'PORT  01']:
            with self.subTest(label=label), self.assertRaisesRegex(ValueError, 'connector'):
                self.save('a', links=[first, dict(link, target=dict(custom, label=label))])
            self.assertFalse(self.view()['links'])
            self.assertFalse(self.db.execute('SELECT 1 FROM connection_points').fetchone())
        self.save('a', links=[first, link])
        saved = self.view()['links']
        self.assertEqual(len(saved), 2)
        self.assertIn(custom, [item['target'] for item in saved])
        for extra in [port('ap', 2), dict(custom, label='New LAN'), dict(custom, label='Port 3')]:
            with self.subTest(extra=extra), self.assertRaisesRegex(ValueError, 'available connector'):
                self.save('b', links=[dict(link, source=extra, target=port('b', 1))])
        with self.assertRaisesRegex(ValueError, 'documented connections'):
            self.save('ap', fields={'typeDetails':dict(portCount=1)})
        self.assertEqual(self.view()['links'], saved)
        self.save('ap', remove=[dict(table='links', id=saved[0]['id'])],
                  links=[dict(link, target=dict(custom, label='Uplink'), source=port('a', 3))])
        self.assertEqual(len(self.view()['links']), 2)
        # A historical label beyond the total remains available for review and disconnect.
        with self.db:
            self.db.execute("UPDATE connection_points SET slot='label:port 3',label='Port 3' WHERE device='ap' AND label='Uplink'")
        prior = self.view()['links']
        self.save('ap', fields={'name':'Reception AP'})
        self.assertEqual(self.view()['links'], prior)
        self.assertTrue(any(link['target'].get('label')=='Port 3' for link in prior))

    def test_wired_interfaces_and_earlier_connections(self):
        from uuid import uuid4
        from backend.connection_points import equipment
        entries = [dict(id='new-' + uuid4().hex, name=name, portType=name, addresses=[])
                   for name in ('USB','Wi-Fi','Bluetooth','HDMI','Cellular','RJ45','SFP+')]
        create_device(self.db, self.actor, dict(id='ap', name='Office AP', type='Access Point',
                      typeDetails=dict(portCount=2), location='Office', primaryIp='', status='Active'),
                      networking=dict(details=dict(networkInterfaces=entries), reviews={}))
        active = equipment(self.db, 'ap')[1]
        ids = {item['name']:item['id'] for item in active['networkInterfaces']}
        self.assertEqual(set(self.view()['physicalInterfaces']['ap']), {ids['RJ45'],ids['SFP+']})
        self.assertNotIn('physicalInterfaces', self.view(Devices=False))
        self.assertNotIn('portLimits', self.view(Devices=False))
        def cable(name, number):
            return dict(kind='network', source=port('a', number),
                        target=dict(device='ap', kind='network', interface=ids[name]))
        for name in ('USB','Wi-Fi','Bluetooth','HDMI','Cellular'):
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'physical network interface'):
                self.save('a', links=[cable(name, 1)])
        self.save('a', links=[cable('RJ45', 1),dict(kind='network',source=port('a', 2),target=port('ap', 2))])
        with self.assertRaisesRegex(ValueError, 'available connector'):
            self.save('a', links=[cable('SFP+', 3)])
        saved = self.view()['links']
        record = equipment(self.db, 'ap')[0]
        for item in active['networkInterfaces']:
            if item['name']=='RJ45':
                item['portType']='USB'
        revision = self.grants.reserve('ap', self.actor)
        with self.assertRaisesRegex(ValueError, 'documented connections'):
            self.grants.save(self.db, self.actor, 'ap', revision, record,
                             networking=dict(details=active, reviews={}))
        self.assertEqual(self.view()['links'], saved)
        self.assertIn(ids['RJ45'], self.view()['physicalInterfaces']['ap'])
        # Simulate a pre-correction link to a now ineligible interface. Keep its original ID and endpoints.
        with self.db:
            self.db.execute('UPDATE connection_points SET slot=? WHERE device=? AND slot=?',
                            ('interface:' + ids['USB'], 'ap', 'interface:' + ids['RJ45']))
        prior = self.view()['links']
        self.save('ap', fields={'name':'Renamed AP'})
        self.assertEqual(self.view()['links'], prior)
        old = next(row for row in prior if row['target'].get('interface') == ids['USB'])
        self.save('a', remove=[dict(table='links', id=old['id'])])
        with self.assertRaises(ValueError):
            self.save('a', links=[cable('USB', 1)])
        self.save('a', links=[cable('SFP+', 1)])
        self.assertEqual(len(self.view()['links']), 2)

    def test_patch_and_occupancy(self):
        rack = dict(id='r', name='Office', heightU=12, location='Office')
        panel = dict(id='panel', type='patch', rackId='r', face='front', portCount=12, startU=2, heightU=1)
        for table, row in [('racks',rack), ('rackAccessories',panel)]:
            change_inventory_record(self.db,self.actor,table,row['id'],row)
        peer = dict(accessory='panel', kind='network', number=3)
        for key in 'ab':
            self.save(key, links=[dict(kind='network', source=port(key,4), target=peer)])
        self.assertEqual(len(self.view()['links']), 2)
        self.assertFalse(self.view(Racks=False)['links'])
        with self.assertRaises(ValueError):
            self.save('a', links=[dict(kind='network', source=port('a',1), target=peer)])
        with self.assertRaises(ValueError):
            self.save('a', fields={'typeDetails':dict(portCount=3)})
        with self.assertRaises(ImportRejected):
            require_legacy_replacement_compatible(self.db)
        self.save('a', remove=[dict(table='links', id=self.view()['links'][0]['id'])])
        self.assertEqual(len(self.view()['links']), 1)

    def test_port_save_requires_ipam_read_for_membership_but_not_speed(self):
        from backend.permissions import create_user
        self.vlan('red', 101)
        editor = create_user(self.db, self.actor, 'hardware-editor', 'Fictional password')
        with self.db:
            self.db.execute('UPDATE accounts SET mfa_confirmed=1,mfa_secret=(SELECT mfa_secret FROM accounts WHERE id=?) WHERE id=?',
                            (self.actor, editor))
            self.db.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','edit')", (editor,))
        revision = self.grants.reserve('a', editor)
        session = self.grants.session(editor)
        settings = dict(maxSpeed='100 Mb/s')
        changes = dict(revisions={}, links=[], memberships=[dict(port=port('a', 2), native='red', tags=[])])
        request = dict(deviceId='a', revision=revision, reservationId=self.grants.identities[editor, 'a'],
                       ports=dict(numbers=[2], updates=settings), connections=changes)
        before = list(self.db.iterdump())
        with self.assertRaises(PermissionError):
            save_relationship(self.db, editor, request, session)
        self.assertEqual(list(self.db.iterdump()), before)
        changes['memberships'] = []
        result = save_relationship(self.db, editor, request, session)
        self.assertEqual(result['portInventory']['network']['overrides'], {'2':settings})
        self.assertEqual(self.view()['memberships'], [])

    def test_selected_port_save_is_atomic_and_limited_to_selected_numbers(self):
        self.vlan('red', 101)
        self.vlan('blue', 102)
        session = self.grants.session(self.actor)
        revision = self.grants.reserve('a', self.actor)
        local = port('a', 1)
        settings = dict(portType='RJ45', maxSpeed='1 Gb/s')
        membership = dict(port=local, native='red', tags=['blue'])
        wall = dict(location='Office', kind='wallNetwork', label='LAN 1', create=True)
        cable = dict(kind='network', source=local, target=wall)
        request = dict(deviceId='a', revision=revision, reservationId=self.grants.identities[self.actor, 'a'],
                       ports=dict(numbers=[1], updates=settings),
                       connections=dict(revisions={}, links=[cable], memberships=[membership]))
        before = list(self.db.iterdump())
        for selection in ([True], [2], [1, 2], [1, 1], [5]):
            with self.assertRaises(ValueError):
                save_relationship(self.db, self.actor, dict(request, ports=dict(numbers=selection, updates=settings)), session)
        # Reject the VLAN after the port settings, socket and link have been written in the transaction.
        membership['tags'] = ['missing']
        with self.assertRaisesRegex(ValueError, 'current VLAN'):
            save_relationship(self.db, self.actor, request, session)
        self.assertEqual(list(self.db.iterdump()), before)
        membership['tags'] = ['blue']
        saved = save_relationship(self.db, self.actor, request, session)
        self.assertEqual(saved['portInventory']['network']['overrides'], {'1':settings})
        self.assertEqual(self.view()['links'], [saved['item']])
        self.assertEqual(self.view()['memberships'], [membership])
        self.assertEqual(self.view()['sockets'][0]['label'], 'LAN 1')
        request['revision'] += 1
        snapshot = list(self.db.iterdump())
        settings['maxSpeed'] = '10 Gb/s'
        wall['label'] = 'LAN 2'
        membership['tags'] = []
        with self.assertRaises(ValueError):
            save_relationship(self.db, self.actor, request, session)
        self.assertEqual(list(self.db.iterdump()), snapshot)
        request['connections']['links'] = []
        settings['portType'] = 'SFP'
        with self.assertRaises(ValueError):
            save_relationship(self.db, self.actor, request, session)
        self.assertEqual(list(self.db.iterdump()), snapshot)

    def test_independent_connection_save_holds_reservation_and_rolls_back_conflicts(self):
        session = self.grants.session(self.actor)
        revision = self.grants.reserve('u', self.actor)
        request = dict(deviceId='u', revision=revision, reservationId=self.grants.identities[self.actor, 'u'])
        wall = dict(kind='wallPower', location='Office', label='Bench A', create=True)
        link = dict(kind='power', source=wall, target=port('u', 1, 'powerInput'))
        request['connections'] = dict(links=[link], revisions={})
        before = reconstruct_inventory(self.db)['devices']
        result = save_relationship(self.db, self.actor, request, session)
        self.assertEqual(self.view()['links'], [result['item']])
        self.assertEqual(self.view()['sockets'], result['sockets'])
        self.assertEqual(result['sockets'][0]['label'], 'Bench A')
        self.assertEqual(reconstruct_inventory(self.db)['devices'], before)
        with self.assertRaisesRegex(ValueError, 'changed since'):
            save_relationship(self.db, self.actor, request, session)
        request['revision'] += 1
        wall['label'] = 'Bench B'
        snapshot = list(self.db.iterdump())
        # Creating the inline socket must roll back when the target is occupied.
        with self.assertRaises(ValueError):
            save_relationship(self.db, self.actor, request, session)
        self.assertEqual(list(self.db.iterdump()), snapshot)
        link['target']['number'] = 2
        for invalid in (dict(request, record={}), dict(request, reservationId='0'*64),
                        dict(request, connections=dict(request['connections'], remove=[]))):
            with self.assertRaises(ValueError):
                save_relationship(self.db, self.actor, invalid, session)
        self.assertEqual(list(self.db.iterdump()), snapshot)
        peer = self.grants.reserve('p', self.actor)
        link['source'] = port('p', 1, 'powerOutput')
        request['connections']['revisions']['p'] = peer
        with self.assertRaisesRegex(ValueError, 'Connections changed'):
            save_relationship(self.db, self.actor, request, session)
        self.assertEqual(len(self.view()['links']), 1)
        record = next(d for d in before if d['id'] == 'u')
        self.grants.save(self.db, self.actor, 'u', revision+1, dict(record, name='Renamed UPS'))
        self.assertEqual(self.view()['links'], [result['item']])

    def test_connection_save_checks_saved_accessory_and_both_permissions(self):
        from backend.permissions import create_user
        rack = dict(id='r', name='Office', heightU=42, location='Office')
        rail = dict(id='rail', type='pdu_vertical', rackId='r', face='rear', side='left',
                    startU=1, heightU=4, pduOutletCount=12, name='Workshop')
        for table, row in [('racks',rack), ('rackAccessories',rail)]:
            change_inventory_record(self.db, self.actor, table, row['id'], row)
        link = dict(kind='power', source=port('p', 2, 'powerOutput'),
                    target=dict(kind='powerInput', accessory='rail'))
        revision, = self.db.execute("SELECT revision FROM inventory_devices WHERE id='p'").fetchone()
        request = dict(accessoryId='rail', expectedRecord=rail, connections=dict(links=[link], revisions={'p':revision}))
        editor = create_user(self.db, self.actor, 'rack-editor', 'Fictional password')
        with self.db:
            self.db.execute('UPDATE accounts SET mfa_confirmed=1,mfa_secret=(SELECT mfa_secret FROM accounts WHERE id=?) WHERE id=?',
                            (self.actor, editor))
            self.db.execute("INSERT INTO account_permission_overrides VALUES(?,'Racks','edit')", (editor,))
        with self.assertRaises(PermissionError):
            save_relationship(self.db, editor, request, self.grants.session(editor))
        session = self.grants.session(self.actor)
        for invalid in (dict(request, expectedRecord=dict(rail, name='Earlier')),
                        dict(request, connections=dict(links=[link], revisions={'p':revision-1}))):
            with self.assertRaises(ValueError):
                save_relationship(self.db, self.actor, invalid, session)
        self.assertEqual(self.view()['links'], [])
        saved = save_relationship(self.db, self.actor, request, session)
        self.assertEqual(self.view()['links'], [saved['item']])
        self.assertEqual(self.view(Racks=False)['links'], [])

    def test_reciprocal_power_cycles_and_atomic_save(self):
        def feed(source,target):
            return dict(kind='power',source=port(source,1,'powerOutput'),target=port(target,1,'powerInput'))
        self.save('p', links=[feed('u','p')])
        with self.assertRaisesRegex(ValueError, 'circular'):
            self.save('u', links=[feed('p','u')])
        self.assertEqual(len(self.view()['links']), 1)
        self.save('a', dependencies=[dict(device='a',provider='b'),dict(device='b',provider='a')])
        with self.assertRaises(ValueError):
            self.save('a', links=[dict(kind='network',source=port('a',1),target=port('b',1),poe=True)],
                      dependencies=[dict(device='a',provider='b')])
        self.assertEqual(len(self.view()['links']), 1)
        self.assertEqual(len(self.view()['dependencies']), 2)
        with self.assertRaises(ValueError):
            self.save('a', revisions={'b':0}, links=[dict(kind='network',source=port('a',1),target=port('b',1))])

    def test_socket_conflict_rolls_back_and_hides_restricted_links(self):
        change_sockets(self.db,self.actor,dict(location='Office',kind='wallNetwork',references=['A1','A2']))
        with self.assertRaises(ValueError):
            change_sockets(self.db,self.actor,dict(location='Office',kind='wallNetwork',references=['A3','a1']))
        self.assertEqual(len(self.view()['sockets']), 2)
        self.save('a', links=[dict(kind='network',source=port('a',2),target=dict(location='Office',kind='wallNetwork',label='A1'))])
        self.assertFalse(self.view(Devices=False)['links'])
        self.assertFalse(self.view(Devices=False)['sockets'])
        with self.assertRaises(ValueError):
            change_sockets(self.db,self.actor,dict(remove=self.view()['sockets'][0]['id']))

    def test_wall_feeds_are_independent_even_for_an_earlier_blank_point(self):
        def feed(number, **wall):
            return dict(kind='power', source=dict(location='Office', kind='wallPower', **wall),
                        target=port('u', number, 'powerInput'))

        self.save('u', links=[feed(1), feed(2)])
        links = self.view()['links']
        self.assertEqual(len(links), 2)
        self.assertEqual({link['source']['feed'] for link in links}, {link['id'] for link in links})
        self.assertFalse(self.view()['sockets'])
        self.assertFalse(self.view(Devices=False)['links'])
        self.assertEqual(self.db.execute('SELECT count(DISTINCT source) FROM physical_links').fetchone()[0], 2)
        restored = sqlite3.connect(':memory:')
        self.addCleanup(restored.close)
        self.db.backup(restored)
        initialise_database(restored)
        self.assertEqual(project_connections(restored, dict(Devices=True, Racks=False, IPAM=False))['links'], links)
        with self.db:
            self.db.execute('UPDATE physical_links SET source=(SELECT source FROM physical_links LIMIT 1)')
        self.assertEqual(self.view()['links'], links)
        first, second = links
        self.save('u', remove=[dict(table='links', id=first['id'])])
        self.assertEqual(self.view()['links'], [second])
        self.save('u', links=[feed(first['target']['number'], label='A1', create=True)])
        before = self.view()
        with self.assertRaisesRegex(ValueError, 'available'):
            self.save('u', remove=[dict(table='links', id=second['id'])],
                      links=[feed(second['target']['number'], label='a1')])
        self.assertEqual(self.view(), before)
        self.assertEqual(len(before['sockets']), 1)

    def test_denied_cleanup_and_reserved_peer_leave_everything_intact(self):
        from backend.permissions import create_user, can_access
        vlan = self.vlan('v', 8)
        self.save('a', memberships=[dict(port=port('a', 1), native='v', tags=[])])
        editor = create_user(self.db, self.actor, 'ipam-editor', 'Fictional password')
        self.db.execute('UPDATE accounts SET mfa_confirmed=1,mfa_secret=(SELECT mfa_secret FROM accounts WHERE id=?) WHERE id=?',
                        (self.actor, editor))
        self.db.execute("INSERT INTO account_permission_overrides VALUES(?,'IPAM','edit')", (editor,))
        self.db.commit()
        self.assertTrue(can_access(self.db, editor, 'IPAM', edit=True))
        before = self.view()
        with self.assertRaises(PermissionError):
            change_inventory_record(self.db, editor, 'vlans', 'v', None, expected_record=vlan)
        self.grants.reserve('b', self.actor)
        with self.assertRaises(ValueError):
            self.save('a', links=[dict(kind='network', source=port('a', 1), target=port('b', 1))])
        self.assertEqual(self.view(), before)
        self.assertEqual(reconstruct_inventory(self.db)['vlans'], [vlan])

    def test_injector_dual_supply_backup_and_clean_start(self):
        from backend.device_catalogue import seed_device_types
        from backend.reset_inventory import _clear_operational_records
        with self.db:
            seed_device_types(self.db)
        from backend.infrastructure_schema import TABLES
        create_device(self.db, self.actor, dict(id='inject', name='Injector', mountType='On A Desk',
                      type='__caffoot_builtin_poe_injector__', status='Active', location='Office',
                      primaryIp='', typeDetails=dict(poeChannelCount=2, powerInputCount=1)))
        self.save('inject', links=[
            dict(kind='network', source=port('a', 1), target=port('inject', 2)),
            dict(kind='network', source=port('inject', 2, 'poeOut'), target=port('b', 4), poe=True),
            dict(kind='power', source=port('p', 3, 'powerOutput'), target=port('inject', 1, 'powerInput'))])
        self.save('u', links=[dict(kind='power', source=dict(location='Office', kind='wallPower',
                         label=f'A-{i}', create=True), target=port('u', i, 'powerInput')) for i in (1, 2)])
        self.assertEqual(len(self.view()['links']), 5)
        restored = sqlite3.connect(':memory:')
        self.addCleanup(restored.close)
        self.db.backup(restored)
        restored.execute('PRAGMA foreign_keys=ON')
        initialise_database(restored)
        self.assertEqual(project_connections(restored, dict(Devices=True, Racks=True, IPAM=True)), self.view())
        restored.execute('BEGIN IMMEDIATE')
        _clear_operational_records(restored)
        for table in TABLES:
            self.assertEqual(restored.execute(f'SELECT count(*) FROM {table}').fetchone()[0], 0)
        restored.rollback()
        self.assertEqual(project_connections(restored, dict(Devices=True, Racks=True, IPAM=True)), self.view())
