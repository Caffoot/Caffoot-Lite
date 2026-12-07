"""Check saved subnets, protected addresses and deliberate Device linking."""
import json
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.collection_saves import (
    StaleIpamReview, change_ipam_subnet_and_vlan_records, delete_subnet_with_dependencies, related_subnet_vlans,
)
from backend.device_saves import create_device
from backend.inventory import reconstruct_inventory
from backend.ipam_linking import link_device_to_ipam
from backend.ipam_repair import apply_ipam_repairs, plan_ipam_repairs
from backend.ipam_saves import change_bulk_allocations, change_independent_allocation
from backend.mfa import code_at
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.subnet_validation import validate_subnet_hierarchy, validate_subnet_types
from enabled_inventory import enable_inventory_features


class IpamTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        self.network = dict(id='network', name='Office LAN', kind='network', purpose='LAN',
                            cidr='10.64.0.0/24', gateway='10.64.0.1')
        self.save_subnets(self.network)

    def save_subnets(self, *records):
        state = reconstruct_inventory(self.database)
        previous = {subnet['id']: subnet for subnet in state['subnets']}
        changes = [dict(collection='subnets', id=record['id'], record=record,
                        expected=previous.get(record['id'])) for record in records]
        reviewed = [subnet for change in changes for subnet in (change['expected'], change['record'])]
        change_ipam_subnet_and_vlan_records(self.database, self.owner, changes,
                                           expected_vlans=related_subnet_vlans(reviewed, state['vlans']))

    def delete_subnet(self, subnet_id, devices, ips):
        state = reconstruct_inventory(self.database)
        subnet = next(item for item in state['subnets'] if item['id'] == subnet_id)
        delete_subnet_with_dependencies(self.database, self.owner, subnet_id, devices, ips,
                                        expected_subnet=subnet, expected_vlans=[],
                                        expected_allocations={ip: state['ipAllocations'][ip] for ip in ips})

    def reject_unchanged(self, exception, operation, *arguments, **keywords):
        before = list(self.database.iterdump())
        with self.assertRaises(exception):
            operation(*arguments, **keywords)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_subnet_hierarchy_batch_validation_and_dependencies(self):
        block = dict(id='block', name='Office Space', kind='container', cidr='10.64.0.0/16')
        self.save_subnets(block, dict(self.network, parentId='block', vlan=7))
        state = reconstruct_inventory(self.database)
        self.assertEqual(validate_subnet_hierarchy(state['subnets']), [])
        self.assertEqual(validate_subnet_types(state['subnets']), [])
        for changes in [dict(id='overlap', name='Overlapping', cidr='10.64.0.0/25'),
                        dict(id='misaligned', name='Misaligned', cidr='10.64.1.1/24'),
                        dict(id='duplicate-name', name='Office LAN', cidr='10.64.2.0/24'),
                        dict(id='invalid-vlan', name='Invalid VLAN', cidr='10.64.3.0/24', vlan=True)]:
            candidate = dict(self.network, **changes)
            with self.subTest(candidate=candidate['id']):
                self.reject_unchanged(ValueError, self.save_subnets, candidate)
        vpn = dict(id='vpn', name='Remote Access', kind='network', purpose='VPN', cidr='10.65.0.0/24')
        self.save_subnets(vpn)
        self.reject_unchanged(ValueError, self.delete_subnet, 'block', [], [])
        self.reject_unchanged(PermissionError, change_ipam_subnet_and_vlan_records,
                              self.database, 999, [dict(collection='subnets', id='network', record=None)], expected_vlans=[])
        self.delete_subnet('vpn', [], [])
        self.assertNotIn('vpn', [item['id'] for item in reconstruct_inventory(self.database)['subnets']])

    def test_bulk_and_device_owned_addresses(self):
        record = dict(id='desktop', name='Workstation', type='Desktop', mountType='Desktop',
                      primaryIp='10.64.0.10', location='Office')
        create_device(self.database, self.owner, record)
        allocation = reconstruct_inventory(self.database)['ipAllocations']['10.64.0.10']
        change_independent_allocation(self.database, self.owner, '10.64.0.10', dict(allocation, notes='Address-specific note'))
        self.reject_unchanged(ValueError, change_independent_allocation, self.database, self.owner, '10.64.0.10', None)
        for address in ['10.64.0.1', '10.64.0.10', '10.64.0.0', '10.64.0.255', '10.65.0.2']:
            changes = [dict(ip='10.64.0.20', record={'status': 'Reserved'}), dict(ip=address, record={'status': 'Reserved'})]
            with self.subTest(address=address):
                self.reject_unchanged(ValueError, change_bulk_allocations, self.database, self.owner, changes)
        changes = [dict(ip='10.64.0.20', record={'status': 'Reserved', 'hostname': 'Spare', 'notes': 'Keep'}),
                   dict(ip='10.64.0.21', record={'status': 'Reserved'})]
        change_bulk_allocations(self.database, self.owner, changes)
        history_count = self.database.execute('SELECT count(*) FROM inventory_change_history').fetchone()[0]
        change_bulk_allocations(self.database, self.owner, changes)
        self.assertEqual(self.database.execute('SELECT count(*) FROM inventory_change_history').fetchone()[0], history_count)
        self.reject_unchanged(ValueError, change_bulk_allocations, self.database, self.owner, [changes[0], changes[0]])
        self.reject_unchanged(ValueError, self.save_subnets, dict(self.network, cidr='10.64.2.0/24', gateway='10.64.2.1'))
        change_independent_allocation(self.database, self.owner, '10.64.0.20', None)
        change_independent_allocation(self.database, self.owner, '10.64.0.21', None)
        self.delete_subnet('network', [dict(id='desktop', ip='10.64.0.10')], ['10.64.0.10'])
        state = reconstruct_inventory(self.database)
        self.assertEqual(state['devices'][0]['primaryIp'], '')
        self.assertEqual(state['ipAllocations'], {})

    def test_single_allocation_status_and_gateway_protection(self):
        for status in (None, 'Unexpected status', 'DHCP Pool', ['Reserved']):
            self.reject_unchanged(ValueError, change_independent_allocation, self.database,
                                  self.owner, '10.64.0.10', {'status': status})
        for status in ('Available', 'Assigned', 'Reserved'):
            change_independent_allocation(self.database, self.owner, '10.64.0.10', {'status': status})
        for gateway in ('10.64.0.1', '10.64.0.001'):
            self.reject_unchanged(ValueError, change_independent_allocation, self.database,
                                  self.owner, gateway, {'status': 'Reserved'})
            self.reject_unchanged(ValueError, change_independent_allocation, self.database,
                                  self.owner, gateway, None)
            self.reject_unchanged(ValueError, change_bulk_allocations, self.database,
                                  self.owner, [dict(ip=gateway, record={'status': 'Reserved'})])
        router = dict(id='router', name='Office router', type='Router', mountType='On A Desk',
                      location='Office', primaryIp='10.64.0.1')
        create_device(self.database, self.owner, router)
        self.assertEqual(reconstruct_inventory(self.database)['ipAllocations']['10.64.0.1']['deviceId'],
                         'router')

    def test_subnet_and_vlan_reviews_reject_intervening_writes(self):
        original = dict(self.network, vlan=7)
        vlan = dict(id='office-vlan', vlanId=7, name='Office LAN')
        change_ipam_subnet_and_vlan_records(self.database, self.owner, [
            dict(collection='subnets', id=original['id'], record=original, expected=self.network),
            dict(collection='vlans', id=vlan['id'], record=vlan, expected=None),
        ], expected_vlans=[])
        current = dict(original, dhcpPool={'mode': 'all'})
        self.save_subnets(current)
        stale = dict(collection='subnets', id=original['id'], expected=original,
                     record=dict(original, description='Stale edit'))
        self.reject_unchanged(StaleIpamReview, change_ipam_subnet_and_vlan_records,
                              self.database, self.owner, [stale], expected_vlans=[vlan])
        self.reject_unchanged(StaleIpamReview, delete_subnet_with_dependencies,
                              self.database, self.owner, original['id'], [], [],
                              expected_subnet=original, expected_vlans=[vlan], expected_allocations={})

        newer_vlan = dict(vlan, description='Updated in another editor')
        change_ipam_subnet_and_vlan_records(self.database, self.owner, [
            dict(collection='vlans', id=vlan['id'], record=newer_vlan, expected=vlan),
        ], expected_vlans=[])
        stale['expected'] = current
        self.reject_unchanged(StaleIpamReview, change_ipam_subnet_and_vlan_records,
                              self.database, self.owner, [stale], expected_vlans=[vlan])
        self.reject_unchanged(StaleIpamReview, delete_subnet_with_dependencies,
                              self.database, self.owner, current['id'], [], [],
                              expected_subnet=current, expected_vlans=[vlan], expected_allocations={})

    def test_documented_dhcp_pool_and_device_association(self):
        pool = {'mode': 'custom', 'from': '10.64.0.100', 'to': '10.64.0.200'}
        configured = dict(self.network, dhcpPool=pool)
        record = dict(id='dhcp', name='DHCP workstation', type='Desktop',
                      mountType='Desktop', primaryIp='', location='Office',
                      dhcpAssigned=True, dhcpSubnetId='network')
        self.save_subnets(configured)
        create_device(self.database, self.owner, record)
        state = reconstruct_inventory(self.database)
        self.assertEqual(state['subnets'][0]['dhcpPool'], pool)
        self.assertEqual(state['devices'][0]['dhcpSubnetId'], 'network')
        self.assertIs(state['devices'][0]['dhcpAssigned'], True)
        self.assertEqual(state['ipAllocations'], {})
        restored = sqlite3.connect(':memory:')
        self.addCleanup(restored.close)
        self.database.backup(restored)
        self.assertEqual(reconstruct_inventory(restored), state)
        self.reject_unchanged(ValueError, self.delete_subnet, 'network', [], [])
        for address in ['10.64.0.100', '10.64.0.200']:
            self.reject_unchanged(ValueError, change_independent_allocation,
                                  self.database, self.owner, address, {'status': 'Reserved'})
        self.reject_unchanged(ValueError, change_bulk_allocations, self.database,
                              self.owner, [dict(ip='10.64.0.150', record={'status': 'Reserved'})])
        self.reject_unchanged(ValueError, create_device, self.database, self.owner,
                              dict(id='static', name='Static conflict', type='Desktop',
                                   mountType='Desktop', location='Office', primaryIp='10.64.0.150'))
        change_independent_allocation(self.database, self.owner, '10.64.0.150',
                                      {'status': 'Available', 'notes': 'Keep'})
        change_independent_allocation(self.database, self.owner, '10.64.0.20',
                                      {'status': 'Reserved'})
        self.reject_unchanged(ValueError, self.save_subnets,
                              dict(self.network, dhcpPool={'mode': 'all'}))
        for start, end in [('10.64.0.1', '10.64.0.20'), ('10.64.0.200', '10.64.0.100'),
                           ('10.64.0.100', '10.64.1.1')]:
            self.reject_unchanged(ValueError, self.save_subnets,
                                  dict(self.network, dhcpPool={'mode': 'custom', 'from': start, 'to': end}))
        self.save_subnets(self.network)
        state = reconstruct_inventory(self.database)
        self.assertNotIn('dhcpPool', state['subnets'][0])
        self.assertEqual(state['devices'][0]['dhcpSubnetId'], 'network')
        self.assertEqual(state['ipAllocations']['10.64.0.150']['notes'], 'Keep')

    def test_repair_preview_and_explicit_basic_address_link(self):
        record = dict(id='desktop', name='Workstation', type='Desktop', mountType='Desktop',
                      primaryIp='10.64.0.10', location='Office')
        create_device(self.database, self.owner, record)
        self.database.execute("UPDATE inventory_ip_allocations SET record_json=? WHERE ip='10.64.0.10'",
                              (json.dumps(dict(status='Available', notes='Preserve note')),))
        self.database.commit()
        before = list(self.database.iterdump())
        plan = plan_ipam_repairs(reconstruct_inventory(self.database))
        self.assertEqual(list(self.database.iterdump()), before)
        self.assertEqual(len(plan), 1)
        self.reject_unchanged(ValueError, apply_ipam_repairs, self.database, self.owner,
                              [dict(ip='10.64.0.11', deviceId='desktop')])
        self.assertEqual(apply_ipam_repairs(self.database, self.owner, [dict(ip='10.64.0.10', deviceId='desktop')]), 1)
        self.assertEqual(reconstruct_inventory(self.database)['ipAllocations']['10.64.0.10']['notes'], 'Preserve note')
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.database.commit()
        create_device(self.database, self.owner, dict(record, id='basic', name='Basic workstation', primaryIp='10.64.0.11'))
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='ipam'")
        self.database.commit()
        payload = dict(deviceId='basic', revision=0, subnetId='network', primaryIp='10.64.0.11')
        self.reject_unchanged(ValueError, link_device_to_ipam, self.database, self.owner, self.token, dict(payload, revision=9))
        self.assertEqual(link_device_to_ipam(self.database, self.owner, self.token, payload), {'revision': 1})
        state = reconstruct_inventory(self.database)
        self.assertNotIn('primaryIpMode', next(item for item in state['devices'] if item['id'] == 'basic'))
        self.assertEqual(state['ipAllocations']['10.64.0.11']['deviceId'], 'basic')
