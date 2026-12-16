"""Focused DNS/DHCP records and explicit honeypot designation regressions."""
import sqlite3
import time
import unittest
from uuid import uuid4

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.advanced_inventory_storage import active_records
from backend.collection_saves import change_inventory_record
from backend.device_saves import create_device, delete_reserved_device, save_reserved_device
from backend.inventory import reconstruct_inventory
from backend.inventory_projection import project_inventory_response
from backend.ipam_saves import change_bulk_allocations, change_independent_allocation
from backend.mfa import code_at, new_secret
from backend.permissions import create_user
from backend.schema import initialise_database
from enabled_inventory import enable_inventory_features


def new_id():
    return 'new-' + uuid4().hex


class NetworkServiceTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys=ON')
        initialise_database(self.db)
        enable_inventory_features(self.db)
        self.actor, secret = bootstrap_first_admin(self.db, 'test-owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.actor, code_at(secret, time.time()))
        self.network = self.add_subnet('office', '192.0.2.0/24')
        self.add_subnet('infra', '198.51.100.0/24')
        self.device = dict(id='dns-router', name='Private Device label', type='Router', mountType='Desktop',
                           location='Unknown', primaryIp='198.51.100.53')
        create_device(self.db, self.actor, self.device)

    def add_subnet(self, identity, cidr):
        record = dict(id=identity, name=identity, cidr=cidr, gatewayState='none', purpose='LAN')
        change_inventory_record(self.db, self.actor, 'subnets', identity, record, expected_vlans=[])
        return record

    def edit_services(self, expected, dns, dhcp=(), *, actor=None):
        return change_inventory_record(
            self.db, actor or self.actor, 'subnets', 'office', self.network,
            expected_record=self.network, expected_vlans=[],
            service_edit={'expected':expected, 'dnsServers':list(dns), 'dhcpServers':list(dhcp)})

    def reserve(self, record):
        revision = self.db.execute('SELECT revision FROM inventory_devices WHERE id=?', (record['id'],)).fetchone()[0]
        self.db.execute('INSERT OR REPLACE INTO device_edit_reservations VALUES(?,?,?,?)',
                        (record['id'], self.actor, int(time.time())+120, revision))
        self.db.commit()
        return revision

    def test_cross_network_services_order_projection_and_explicit_unlink(self):
        link = dict(id=new_id(), type='device', deviceId=self.device['id'],
                    address=self.device['primaryIp'], legacyAddress=self.device['primaryIp'], revision=0)
        external = dict(id=new_id(), type='external', label='External DNS', address='2001:db8:0:0::53')
        dhcp = dict(id=new_id(), type='external', label='DHCP relay target', notes='Documentation')
        self.edit_services({}, [link, external], [dhcp])
        state = reconstruct_inventory(self.db)
        services = active_records(state,'subnets')['office']
        linked, external_saved = services['dnsServers']
        self.assertEqual(external_saved['address'], '2001:db8::53')
        self.assertEqual(services['dhcpServers'][0]['label'], 'DHCP relay target')
        self.assertNotIn('dhcpPool', next(s for s in state['subnets'] if s['id']=='office'))
        self.assertEqual(len(state['ipAllocations']), 1)
        with self.assertRaisesRegex(ValueError, 'changed'):
            self.edit_services({}, [])
        with self.assertRaisesRegex(ValueError, 'already recorded'):
            self.edit_services(services, [linked, dict(link, id=new_id())])

        reader = create_user(self.db,self.actor,'ipam-only','Fictional password')
        self.db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?", (new_secret(),reader))
        self.db.execute("INSERT INTO account_permission_overrides VALUES(?,'IPAM','edit')", (reader,))
        self.db.commit()
        projected = project_inventory_response(self.db,reader,{
            'subnets':state['subnets'],'devices':state['devices'],'ipAllocations':state['ipAllocations']})
        self.assertNotIn('devices', projected)
        self.assertNotIn(self.device['name'], str(projected))
        redacted = projected['batch1']['subnets']['office']
        self.assertEqual(redacted['dnsServers'][0], {'id':linked['id'],'type':'device'})
        with self.assertRaises(PermissionError):
            self.edit_services(redacted, [link], actor=reader)
        self.edit_services(redacted, [external_saved, redacted['dnsServers'][0]], redacted['dhcpServers'], actor=reader)
        services = active_records(reconstruct_inventory(self.db),'subnets')['office']
        self.assertEqual([row['id'] for row in services['dnsServers']], [external_saved['id'],linked['id']])

        revision = self.reserve(self.device)
        before = list(self.db.iterdump())
        with self.assertRaisesRegex(ValueError, 'unlink or replace'):
            save_reserved_device(self.db, self.actor, self.device['id'], revision,
                                 dict(self.device, primaryIp='198.51.100.54'))
        self.assertEqual(list(self.db.iterdump()), before)
        with self.assertRaisesRegex(ValueError, 'unlink or replace'):
            delete_reserved_device(self.db, self.actor, self.device['id'], revision)
        saved_name = 'Renamed Device'
        save_reserved_device(self.db, self.actor, self.device['id'], revision, dict(self.device,name=saved_name))
        self.assertEqual(active_records(reconstruct_inventory(self.db),'subnets')['office'], services)
        self.edit_services(services, [external_saved, dict(id=linked['id'], type='external',
                                                         label=saved_name, address=linked['address'])], services['dhcpServers'])
        revision = self.reserve(self.device)
        save_reserved_device(self.db, self.actor, self.device['id'], revision,
                             dict(self.device,name=saved_name,primaryIp='198.51.100.54'))

    def test_honeypot_is_explicit_and_never_follows_allocation_release(self):
        ip = self.device['primaryIp']
        self.db.execute("UPDATE inventory_ip_allocations SET record_json=json_set(record_json, '$.honeypot', 'legacy marker') WHERE ip=?", (ip,))
        self.db.commit()
        before = reconstruct_inventory(self.db)
        allocation = before['ipAllocations'][ip]
        self.assertEqual(active_records(before, 'ipAllocations'), {})
        change_independent_allocation(self.db, self.actor, ip, allocation, expected=allocation,
                                      designation={'expected':False,'enabled':True})
        state = reconstruct_inventory(self.db)
        self.assertEqual(active_records(state,'ipAllocations')[ip], {'honeypot':True})
        self.assertEqual(state['ipAllocations'][ip], allocation)
        with self.assertRaisesRegex(ValueError,'changed'):
            change_independent_allocation(self.db, self.actor, ip, allocation, expected=allocation,
                                          designation={'expected':False,'enabled':False})
        revision = self.reserve(self.device)
        with self.assertRaisesRegex(ValueError,'clear the honeypot'):
            delete_reserved_device(self.db, self.actor, self.device['id'], revision)
        change_independent_allocation(self.db, self.actor, ip, allocation, expected=allocation,
                                      designation={'expected':True,'enabled':False})
        self.assertEqual(reconstruct_inventory(self.db)['ipAllocations'][ip]['honeypot'], 'legacy marker')
        delete_reserved_device(self.db, self.actor, self.device['id'], revision)
        free = reconstruct_inventory(self.db)['ipAllocations'][ip]
        self.assertEqual(free['status'], 'Available')
        with self.assertRaisesRegex(ValueError,'recorded assigned or reserved'):
            change_independent_allocation(self.db, self.actor, ip, free, expected=free,
                                          designation={'expected':False,'enabled':True})

        reserved = dict(status='Reserved',deviceId='',notes='Review')
        change_independent_allocation(self.db,self.actor,ip,reserved)
        reserved = reconstruct_inventory(self.db)['ipAllocations'][ip]
        change_independent_allocation(self.db,self.actor,ip,reserved,expected=reserved,
                                      designation={'expected':False,'enabled':True})
        with self.assertRaises(ValueError):
            change_bulk_allocations(self.db,self.actor,[dict(ip=ip,record=dict(status='Available',deviceId=''))])
        with sqlite3.connect(':memory:') as restored:
            self.db.backup(restored)
            initialise_database(restored)
            self.assertEqual(reconstruct_inventory(restored).batch1, reconstruct_inventory(self.db).batch1)

    def test_basic_address_honeypot_stays_with_its_recorded_owner(self):
        self.db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.db.commit()
        device = dict(id='basic', name='Basic Device', type='Printer', mountType='Desktop',
                      location='Unknown', primaryIp='203.0.113.5')
        create_device(self.db,self.actor,device)
        saved = next(record for record in reconstruct_inventory(self.db)['devices'] if record['id']=='basic')
        revision = self.reserve(saved)
        edit = dict(identity=saved['primaryIp'], address=saved['primaryIp'], expected=False, enabled=True)
        save_reserved_device(self.db,self.actor,'basic',revision,saved,honeypot_edits=[edit])
        active = reconstruct_inventory(self.db)
        self.assertEqual(active_records(active,'devices')['basic']['honeypots'], {'203.0.113.5':'203.0.113.5'})
        self.assertNotIn('203.0.113.5', active['ipAllocations'])
        revision = self.reserve(saved)
        with self.assertRaisesRegex(ValueError,'clear the honeypot'):
            save_reserved_device(self.db,self.actor,'basic',revision,dict(saved,primaryIp='203.0.113.6'))
        save_reserved_device(self.db,self.actor,'basic',revision,saved,
                             honeypot_edits=[dict(edit,expected=True,enabled=False)])
        revision = self.reserve(saved)
        delete_reserved_device(self.db,self.actor,'basic',revision)
        self.assertNotIn('basic',active_records(reconstruct_inventory(self.db),'devices'))
