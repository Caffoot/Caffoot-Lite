"""Check saved subnets, protected addresses and deliberate Device linking."""
import json
import sqlite3
import time
import unittest
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.collection_saves import (
    StaleIpamReview, change_inventory_record, change_ipam_subnet_and_vlan_records,
    delete_subnet_with_dependencies, related_subnet_vlans,
)
from backend.device_saves import create_device
from backend import schema
from backend.inventory import ImportRejected, reconstruct_inventory, require_legacy_replacement_compatible
from backend.ipam_linking import link_device_to_ipam
from backend.ipam_repair import apply_ipam_repairs, plan_ipam_repairs
from backend.ipam_saves import change_bulk_allocations, change_independent_allocation
from backend.mfa import code_at, new_secret
from backend.reset_inventory import reset_inventory
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.subnet_validation import validate_subnet_hierarchy, validate_subnet_types
from backend.subnet_vlan_associations import read_subnet_vlan_associations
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
                            cidr='10.64.0.0/24', gateway='10.64.0.1', gatewayState='configured')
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
                                        expected_subnet=subnet, expected_vlans=[vlan for vlan in state['vlans']
                                            if subnet.get('vlan') is not None and
                                            vlan.get('vlanId') == subnet.get('vlan') and
                                            vlan.get('parentId') == subnet.get('parentId')],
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
        vpn = dict(id='vpn', name='Remote Access', kind='network', purpose='VPN', cidr='10.65.0.0/24', gatewayState='unknown')
        self.save_subnets(vpn)
        self.reject_unchanged(ValueError, self.delete_subnet, 'block', [], [])
        self.reject_unchanged(PermissionError, change_ipam_subnet_and_vlan_records,
                              self.database, 999, [dict(collection='subnets', id='network', record=None)], expected_vlans=[])
        self.delete_subnet('vpn', [], [])
        self.assertNotIn('vpn', [item['id'] for item in reconstruct_inventory(self.database)['subnets']])

    def test_subnet_deletion_preserves_shared_and_last_vlan_and_scope(self):
        block = dict(id='office-space', name='Office Space', kind='container', cidr='10.64.0.0/16')
        subnet = dict(self.network, parentId=block['id'], vlan=7)
        vlan = dict(id='office-vlan', vlanId=7, name='Office VLAN', parentId=block['id'])
        change_ipam_subnet_and_vlan_records(self.database, self.owner, [
            dict(collection='subnets', id=block['id'], record=block, expected=None),
            dict(collection='subnets', id=subnet['id'], record=subnet, expected=self.network),
            dict(collection='vlans', id=vlan['id'], record=vlan, expected=None),
        ], expected_vlans=[])
        other = dict(subnet, id='shared-network', name='Shared Office LAN',
                     cidr='10.64.1.0/24', gateway='10.64.1.1')
        third = dict(subnet, id='third-network', name='Second Shared Office LAN',
                     cidr='10.64.2.0/24', gateway='10.64.2.1')
        self.save_subnets(other, third)
        self.assertEqual(read_subnet_vlan_associations(self.database),
                         {network['id']: vlan['id'] for network in (subnet, other, third)})
        with self.assertRaisesRegex(ImportRejected, 'shared VLAN associations'):
            require_legacy_replacement_compatible(self.database)

        for deleted, retained in ((subnet, [block, other, third]),
                                  (other, [block, third]), (third, [block])):
            with self.subTest(deleted=deleted['id']):
                self.delete_subnet(deleted['id'], [], [])
                state = reconstruct_inventory(self.database)
                self.assertEqual(state['vlans'], [vlan])
                self.assertEqual(state['subnets'], retained)
                self.assertEqual(read_subnet_vlan_associations(self.database),
                                 {row['id']: vlan['id'] for row in retained if row['kind'] == 'network'})
                raw = self.database.execute(
                    'SELECT record_json FROM inventory_change_history ORDER BY id DESC LIMIT 1').fetchone()[0]
                changes = json.loads(raw)['changes']
                self.assertEqual(len(changes), 1)
                self.assertEqual(changes[0]['action'], 'Deleted')
                self.assertEqual(changes[0]['recordSubject'],
                                 dict(kind='Subnet', id=deleted['id'], name=deleted['name']))

        self.reject_unchanged(ValueError, self.delete_subnet, block['id'], [], [])
        self.reject_unchanged(ValueError, change_inventory_record, self.database, self.owner,
                              'subnets', block['id'], None,
                              expected_record=block, expected_vlans=[])
        fresh = dict(id='new-network', name='Independent LAN', kind='network', purpose='LAN',
                     cidr='10.67.0.0/24', gateway='10.67.0.1', gatewayState='configured')
        mixed = [dict(collection='subnets', id=block['id'], record=None, expected=block),
                 dict(collection='subnets', id=fresh['id'], record=fresh, expected=None)]
        before = list(self.database.iterdump())
        with self.assertRaisesRegex(ValueError, 'IP Address Block still scopes VLANs'):
            change_ipam_subnet_and_vlan_records(self.database, self.owner, mixed, expected_vlans=[])
        self.assertEqual(list(self.database.iterdump()), before)

    def test_normal_subnet_change_uses_exact_site_scope_and_cleans_reset(self):
        block = dict(id='site', name='Remote Site', kind='container', cidr='10.65.0.0/16')
        self.save_subnets(block)
        scoped = dict(id='remote-vlan', vlanId=22, name='Remote VLAN', parentId=block['id'])
        unassigned = dict(id='unassigned-vlan', vlanId=22, name='Local VLAN', parentId=None)
        for vlan in (scoped, unassigned):
            change_inventory_record(self.database, self.owner, 'vlans', vlan['id'], vlan, expected_record=None)
        selected = dict(self.network, vlan=22)
        change_inventory_record(self.database, self.owner, 'subnets', selected['id'], selected,
                                expected_record=self.network, expected_vlans=[unassigned])
        self.assertEqual(read_subnet_vlan_associations(self.database), {selected['id']: unassigned['id']})
        moved = dict(selected, cidr='10.65.0.0/24', gateway='10.65.0.1', parentId=block['id'])
        self.reject_unchanged(StaleIpamReview, change_inventory_record, self.database, self.owner,
                              'subnets', moved['id'], moved, expected_record=selected, expected_vlans=[unassigned])
        change_inventory_record(self.database, self.owner, 'subnets', moved['id'], moved,
                                expected_record=selected, expected_vlans=[unassigned, scoped],
                                gateway_review=dict(gateway=selected['gateway'], confirmed=True))
        self.assertEqual(read_subnet_vlan_associations(self.database), {moved['id']: scoped['id']})
        self.assertEqual(reconstruct_inventory(self.database)['vlans'], [scoped, unassigned])
        reset_inventory(self.database, self.owner, session_token=self.token)
        self.assertEqual(read_subnet_vlan_associations(self.database), {})
        self.assertEqual(self.database.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_association_failure_rolls_back_new_catalogue_record_subnet_and_audit(self):
        vlan = dict(id='new-vlan', vlanId=77, name='VLAN 77', parentId=None)
        selected = dict(self.network, vlan=77)
        with self.database:
            self.database.execute("""
                CREATE TEMP TRIGGER fail_subnet_vlan_association BEFORE INSERT ON connected_subnet_vlans
                BEGIN SELECT raise(ABORT, 'Fictional association failure'); END
            """)
        changes = [dict(collection='subnets', id=selected['id'], record=selected, expected=self.network),
                   dict(collection='vlans', id=vlan['id'], record=vlan, expected=None)]
        self.reject_unchanged(sqlite3.IntegrityError, change_ipam_subnet_and_vlan_records, self.database,
                              self.owner, changes, expected_vlans=[])
        self.assertEqual(read_subnet_vlan_associations(self.database), {})

    def test_existing_schema38_and_historical_objects_migrate_once_without_guessing(self):
        for earlier_development in (False, True):
            with self.subTest(earlier_development=earlier_development):
                database = sqlite3.connect(':memory:')
                self.addCleanup(database.close)
                with patch.object(schema, 'SCHEMA_VERSION', 38 if earlier_development else 37):
                    initialise_database(database)
                if earlier_development:
                    database.execute('DROP TABLE connected_subnet_vlans')
                subnets = [dict(id='known', vlan=22, parentId='scope-a'),
                           dict(id='unscoped', vlan=23),
                           dict(id='scoped', vlan=23, parentId='scope-b'),
                           dict(id='unknown', vlan=24, parentId='scope-a')]
                vlans = [dict(id='stable', vlanId=22, parentId='scope-a'),
                         dict(id='legacy', vlanId=23),
                         dict(id='mismatch', vlanId=24, parentId=None)]
                with database:
                    for table, rows in (('inventory_subnets', subnets), ('inventory_vlans', vlans)):
                        database.executemany(f'INSERT INTO {table} VALUES (?,?,?)',
                                             [(row['id'], json.dumps(row), i) for i, row in enumerate(rows)])
                with patch('backend.subnet_vlan_associations.populate_subnet_vlan_associations',
                           side_effect=RuntimeError('Fictional interruption')):
                    with self.assertRaisesRegex(RuntimeError, 'Fictional interruption'):
                        initialise_database(database)
                self.assertIsNone(database.execute(
                    "SELECT name FROM sqlite_schema WHERE name='connected_subnet_vlans'").fetchone())
                initialise_database(database)
                initialise_database(database)
                self.assertEqual(read_subnet_vlan_associations(database), {'known': 'stable'})
                self.assertEqual(reconstruct_inventory(database)['subnets'], subnets)
                self.assertEqual(reconstruct_inventory(database)['vlans'], vlans)
                self.assertEqual(database.execute('SELECT max(version) FROM schema_migrations').fetchone(), (38,))
                self.assertEqual(database.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_independent_vlan_lifecycle_keeps_catalogue_identity_and_metadata(self):
        block = dict(id='secondary-block', name='Secondary Block', kind='container', cidr='10.65.0.0/16')
        self.save_subnets(block)
        first = dict(id='first-vlan', vlanId=17, name='Kept Name', parentId=None,
                     description='Kept description', color='indigo')
        target = dict(id='target-vlan', vlanId=27, name='Target Name', parentId=None,
                      description='Target description', color='blue')
        scoped = dict(id='scoped-vlan', vlanId=17, name='Scoped VLAN', parentId=block['id'])
        for vlan in (first, target, scoped):
            change_inventory_record(self.database, self.owner, 'vlans', vlan['id'], vlan,
                                    expected_record=None)
        untouched = reconstruct_inventory(self.database)
        self.assertEqual(untouched['vlans'], [first, target, scoped])
        self.reject_unchanged(ValueError, change_inventory_record, self.database, self.owner,
                              'vlans', 'duplicate-vlan', dict(first, id='duplicate-vlan'),
                              expected_record=None)
        self.reject_unchanged(ValueError, change_inventory_record, self.database, self.owner,
                              'vlans', 'invalid-scope', dict(first, id='invalid-scope',
                              parentId=self.network['id']), expected_record=None)
        self.reject_unchanged(PermissionError, change_inventory_record, self.database, 999,
                              'vlans', first['id'], None, expected_record=first)
        self.reject_unchanged(ValueError, change_inventory_record, self.database, self.owner,
                              'vlans', first['id'], dict(first, parentId=block['id']), expected_record=first)

        original = dict(self.network, vlan=first['vlanId'])
        self.save_subnets(original)
        self.reject_unchanged(ValueError, change_inventory_record, self.database, self.owner,
                              'vlans', first['id'], None, expected_record=first)
        self.reject_unchanged(ValueError, change_ipam_subnet_and_vlan_records,
                              self.database, self.owner,
                              [dict(collection='vlans', id=first['id'], record=None, expected=first)],
                              expected_vlans=[])
        proposed = dict(original, name='Renamed Subnet', vlan=target['vlanId'])
        mixed = [dict(collection='subnets', id=original['id'], record=proposed, expected=original),
                 dict(collection='vlans', id=first['id'], record=None, expected=first)]
        self.reject_unchanged(ValueError, change_ipam_subnet_and_vlan_records,
                              self.database, self.owner, mixed, expected_vlans=[first, target])
        self.save_subnets(proposed)
        self.assertEqual(read_subnet_vlan_associations(self.database), {proposed['id']: target['id']})
        state = reconstruct_inventory(self.database)
        self.assertEqual(state['vlans'], [first, target, scoped])
        self.assertEqual(state['subnets'][0], proposed)
        renamed = dict(target, name='Independently Renamed VLAN')
        change_ipam_subnet_and_vlan_records(
            self.database, self.owner,
            [dict(collection='vlans', id=target['id'], record=renamed, expected=target)],
            expected_vlans=[])
        self.assertEqual(reconstruct_inventory(self.database)['subnets'][0], proposed)
        self.reject_unchanged(StaleIpamReview, change_inventory_record, self.database, self.owner,
                              'vlans', target['id'], None, expected_record=target)
        change_inventory_record(self.database, self.owner, 'vlans', first['id'], None, expected_record=first)
        self.assertEqual(reconstruct_inventory(self.database)['vlans'], [renamed, scoped])

    def test_unused_catalogue_vlan_does_not_delete_or_claim_historical_number(self):
        historical = dict(self.network, vlan=30)
        with self.database:
            self.database.execute("UPDATE inventory_subnets SET record_json=? WHERE id=?",
                                  (json.dumps(historical), historical['id']))
        vlan = dict(id='standalone', vlanId=30, name='Independent VLAN', parentId=None)
        change_inventory_record(self.database, self.owner, 'vlans', vlan['id'], vlan, expected_record=None)
        self.assertEqual(read_subnet_vlan_associations(self.database), {})
        with self.assertRaisesRegex(ImportRejected, 'preserve subnet VLAN associations exactly'):
            require_legacy_replacement_compatible(self.database)
        change_inventory_record(self.database, self.owner, 'vlans', vlan['id'], None, expected_record=vlan)
        self.assertEqual(reconstruct_inventory(self.database)['subnets'], [historical])
        self.assertEqual(reconstruct_inventory(self.database)['vlans'], [])
        self.assertEqual(read_subnet_vlan_associations(self.database), {})
        require_legacy_replacement_compatible(self.database)

    def test_only_absent_scope_can_be_separately_reconciled_from_unique_legacy_evidence(self):
        block = dict(id='legacy-block', name='Legacy Block', kind='container', cidr='10.64.0.0/16')
        self.save_subnets(block, dict(self.network, parentId=block['id'], vlan=29))
        legacy = dict(id='legacy-vlan', vlanId=29, name='Legacy VLAN', description='Keep note')
        # Explicitly unassigned is not an unknown legacy scope, even with one
        # subnet in a different Address Block recording the same number.
        explicit = dict(legacy, parentId=None)
        change_inventory_record(self.database, self.owner, 'vlans', explicit['id'], explicit,
                                expected_record=None)
        reconciled = dict(legacy, parentId=block['id'])
        self.reject_unchanged(ValueError, change_inventory_record, self.database, self.owner,
                              'vlans', explicit['id'], reconciled, expected_record=explicit)
        change_inventory_record(self.database, self.owner, 'vlans', explicit['id'], None,
                                expected_record=explicit)
        change_inventory_record(self.database, self.owner, 'vlans', legacy['id'], legacy,
                                expected_record=None)
        change_inventory_record(self.database, self.owner, 'vlans', legacy['id'], reconciled,
                                expected_record=legacy)
        self.assertEqual(reconstruct_inventory(self.database)['vlans'], [reconciled])
        self.assertEqual(read_subnet_vlan_associations(self.database), {self.network['id']: legacy['id']})

    def test_retained_reserved_and_loopback_records(self):
        records = [dict(id='reserved-range', name='Recorded Reserve', kind='reserved', cidr='10.66.0.0/24'),
                   dict(id='loopback', name='Recorded Loopback', kind='loopback', cidr='10.67.0.1/32')]
        self.save_subnets(*records)
        for record in records:
            with self.subTest(kind=record['kind']):
                saved = next(item for item in reconstruct_inventory(self.database)['subnets']
                             if item['id'] == record['id'])
                self.assertEqual(saved['kind'], record['kind'])
                self.assertEqual(saved['cidr'], record['cidr'])
                self.save_subnets(dict(saved, description='Updated recorded description'))
                updated = next(item for item in reconstruct_inventory(self.database)['subnets']
                               if item['id'] == record['id'])
                self.assertEqual(updated['kind'], record['kind'])
                self.assertEqual(updated['cidr'], record['cidr'])
                self.assertEqual(updated['description'], 'Updated recorded description')
        state = reconstruct_inventory(self.database)
        self.assertEqual(validate_subnet_hierarchy(state['subnets']), [])
        self.assertEqual(validate_subnet_types(state['subnets']), [])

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

    def test_pool_review_permission_boundary_and_forged_markers(self):
        from backend.permissions import can_access, create_user
        from backend.dhcp_claims import reviewed_pool_rows
        record=dict(id='private',name='Fictional hidden identity',type='Printer',mountType='Desktop',location='Office',primaryIp='10.64.0.100')
        create_device(self.database,self.owner,record)
        actor=create_user(self.database,self.owner,'ipam-reviewer','Fictional password')
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'IPAM','edit')",(actor,))
        self.database.commit()
        self.assertFalse(can_access(self.database, actor, 'IPAM', edit=True))
        # Model an enrolled fictional account so this checks section access,
        # rather than the separate mandatory MFA enrolment safeguard.
        self.database.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",
                              (new_secret(), actor))
        self.database.commit()
        self.assertTrue(can_access(self.database, actor, 'IPAM', edit=True))
        self.assertFalse(can_access(self.database, actor, 'Devices'))
        previous=reconstruct_inventory(self.database)['subnets'][0]
        proposed=dict(previous,dhcpPool={'mode':'custom','from':'10.64.0.100','to':'10.64.0.110'})
        with self.assertRaisesRegex(PermissionError,'unavailable with your current access') as error:
            reviewed_pool_rows(self.database,actor,reconstruct_inventory(self.database),previous,proposed)
        self.assertNotIn(record['name'],str(error.exception))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",(actor,));self.database.commit()
        self.assertTrue(can_access(self.database, actor, 'Devices'))
        self.assertFalse(can_access(self.database, actor, 'Devices', edit=True))
        rows=reviewed_pool_rows(self.database,actor,reconstruct_inventory(self.database),previous,proposed)
        review=dict(rows=rows,actions=[dict(ip='10.64.0.100',status='Assigned',staticAcknowledged=True)])
        changes=[dict(collection='subnets',id='network',expected=previous,record=proposed)]
        self.database.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=? AND section='Devices'",(actor,));self.database.commit()
        self.assertTrue(can_access(self.database, actor, 'IPAM', edit=True))
        self.assertFalse(can_access(self.database, actor, 'Devices'))
        self.reject_unchanged(PermissionError,change_ipam_subnet_and_vlan_records,self.database,actor,changes,expected_vlans=[],pool_reviews={'network':review})
        self.database.execute("UPDATE account_permission_overrides SET level='read' WHERE account_id=? AND section='Devices'",(actor,));self.database.commit()
        change_ipam_subnet_and_vlan_records(self.database,actor,changes,expected_vlans=[],pool_reviews={'network':review})
        self.assertTrue(reconstruct_inventory(self.database)['ipAllocations']['10.64.0.100']['staticInDhcpPoolConfirmed'])
        self.reject_unchanged(ValueError,change_independent_allocation,self.database,self.owner,'10.64.0.20',dict(status='Assigned',staticInDhcpPoolConfirmed=True))
        self.reject_unchanged(ValueError,create_device,self.database,self.owner,dict(record,id='invalid',name='Invalid',primaryIp='10.64.0.105',dhcpReservation=False))

    def test_reviewed_pool_mixed_claims_staleness_and_reversal(self):
        from backend.dhcp_claims import reviewed_pool_rows
        from backend.device_saves import save_reserved_device
        from unittest.mock import patch
        device=dict(id='fixed',name='Fictional printer',type='Printer',location='Office',mountType='Desktop',primaryIp='10.64.0.100')
        create_device(self.database,self.owner,device)
        change_independent_allocation(self.database,self.owner,'10.64.0.101',dict(status='Reserved',notes='Preserve address note',hostname='Fictional static'))
        before=reconstruct_inventory(self.database)
        previous=before['subnets'][0]
        proposed=dict(previous,dhcpPool=dict(mode='custom',**{'from':'10.64.0.100','to':'10.64.0.110'}))
        rows=reviewed_pool_rows(self.database,self.owner,before,previous,proposed)
        self.assertEqual([r['ip'] for r in rows],['10.64.0.100','10.64.0.101'])
        review=dict(rows=rows,actions=[dict(ip=r['ip'],status='DHCP Reservation' if r['ip'].endswith('100') else 'Assigned',staticAcknowledged=False) for r in rows])
        changes=[dict(collection='subnets',id=previous['id'],record=proposed,expected=previous)]
        self.reject_unchanged(ValueError,change_ipam_subnet_and_vlan_records,self.database,self.owner,changes,expected_vlans=[])
        # The advisory is not a mandatory acknowledgement. Invalid or missing
        # explicit choices must still be rejected, with all records unchanged.
        forged=json.loads(json.dumps(review));forged['actions'][1]['status']='Reserved'
        self.reject_unchanged(ValueError,change_ipam_subnet_and_vlan_records,self.database,self.owner,changes,expected_vlans=[],pool_reviews={'network':forged})
        missing=json.loads(json.dumps(review));missing['actions'].pop()
        self.reject_unchanged(ValueError,change_ipam_subnet_and_vlan_records,self.database,self.owner,changes,expected_vlans=[],pool_reviews={'network':missing})
        self.database.execute('UPDATE inventory_devices SET revision=revision+1 WHERE id=?',('fixed',));self.database.commit()
        self.reject_unchanged(ValueError,change_ipam_subnet_and_vlan_records,self.database,self.owner,changes,expected_vlans=[],pool_reviews={'network':review})
        review['rows']=reviewed_pool_rows(self.database,self.owner,reconstruct_inventory(self.database),previous,proposed)
        change_ipam_subnet_and_vlan_records(self.database,self.owner,changes,expected_vlans=[],pool_reviews={'network':review})
        saved=reconstruct_inventory(self.database)
        self.assertTrue(saved['devices'][0]['dhcpReservation'])
        self.assertEqual(saved['ipAllocations']['10.64.0.101']['notes'],'Preserve address note')
        self.assertTrue(saved['ipAllocations']['10.64.0.101']['staticInDhcpPoolConfirmed'])
        self.assertEqual(plan_ipam_repairs(saved),[])
        self.reject_unchanged(ValueError,self.delete_subnet,'network',[],[])
        review=dict(rows=reviewed_pool_rows(self.database,self.owner,saved,proposed,previous))
        review['actions']=[dict(ip=r['ip'],status='Reserved' if r['status']=='DHCP Reservation' else r['status'],staticAcknowledged=False) for r in review['rows']]
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',('fixed',self.owner,int(time.time())+300,1));self.database.commit()
        reverse=[dict(collection='subnets',id='network',record=previous,expected=proposed)]
        self.reject_unchanged(ValueError,change_ipam_subnet_and_vlan_records,self.database,self.owner,reverse,expected_vlans=[],pool_reviews={'network':review})
        self.database.execute('DELETE FROM device_edit_reservations');self.database.commit()
        with patch('backend.collection_saves.persist_pool_claims',side_effect=sqlite3.OperationalError('Failure')):
            self.reject_unchanged(sqlite3.OperationalError,change_ipam_subnet_and_vlan_records,self.database,self.owner,reverse,expected_vlans=[],pool_reviews={'network':review})
        change_ipam_subnet_and_vlan_records(self.database,self.owner,reverse,expected_vlans=[],pool_reviews={'network':review})
        saved=reconstruct_inventory(self.database)
        self.assertNotIn('dhcpReservation',saved['devices'][0]);self.assertTrue(saved['devices'][0]['ipReserved'])
        self.assertNotIn('staticInDhcpPoolConfirmed',saved['ipAllocations']['10.64.0.101'])
        self.assertEqual(saved['ipAllocations']['10.64.0.101']['status'],'Assigned')

    def test_fixed_device_review_claim_release_and_sqlite_recovery(self):
        from backend.device_saves import save_reserved_device, delete_reserved_device
        from backend.dhcp_claims import STATIC_CONFIRMATION
        pool=dict(self.network,dhcpPool=dict(mode='custom',**{'from':'10.64.0.100','to':'10.64.0.110'}))
        self.save_subnets(pool)
        ip='10.64.0.100'
        fixed=dict(status='DHCP Reservation',hostname='Fictional standalone',notes='Retain')
        self.reject_unchanged(ValueError,change_independent_allocation,self.database,self.owner,ip,fixed)
        change_independent_allocation(self.database,self.owner,ip,fixed,expected=None,confirmation={'confirmed':True})
        device=dict(id='new-fixed',name='Fictional Device',type='Printer',mountType='Desktop',location='Office',primaryIp=ip,dhcpReservation=True)
        self.reject_unchanged(ValueError,create_device,self.database,self.owner,device)
        review=dict(oldIp='',newIp=ip,expectedOld=None,expectedNew=fixed,confirmed=True,claimReservation=True)
        create_device(self.database,self.owner,device,address_review=review)
        state=reconstruct_inventory(self.database)
        self.assertEqual(state['ipAllocations'][ip]['notes'],'Retain')
        self.reject_unchanged(ValueError,change_bulk_allocations,self.database,self.owner,[dict(ip=ip,record={'status':'Available'})])
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',('new-fixed',self.owner,int(time.time())+300,0));self.database.commit()
        self.reject_unchanged(ValueError,save_reserved_device,self.database,self.owner,'new-fixed',0,dict(device,dhcpReservation=None))
        static=dict(device);static.pop('dhcpReservation')
        review=dict(oldIp=ip,newIp=ip,expectedOld=state['ipAllocations'][ip],expectedNew=state['ipAllocations'][ip],confirmed=True,staticAcknowledged=True)
        save_reserved_device(self.database,self.owner,'new-fixed',0,static,address_review=review)
        state=reconstruct_inventory(self.database)
        self.assertTrue(state['ipAllocations'][ip][STATIC_CONFIRMATION])
        restored=sqlite3.connect(':memory:');self.addCleanup(restored.close);self.database.backup(restored);initialise_database(restored)
        self.assertEqual(reconstruct_inventory(restored),state)
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',('new-fixed',self.owner,int(time.time())+300,1));self.database.commit()
        self.reject_unchanged(ValueError,delete_reserved_device,self.database,self.owner,'new-fixed',1)
        review=dict(oldIp=ip,newIp='',expectedOld=state['ipAllocations'][ip],expectedNew=None,confirmed=True)
        delete_reserved_device(self.database,self.owner,'new-fixed',1,address_review=review)
        saved=reconstruct_inventory(self.database)['ipAllocations'][ip]
        self.assertEqual(saved['status'],'Available');self.assertEqual(saved['notes'],'Retain');self.assertEqual(saved['hostname'],'')
        self.assertNotIn(STATIC_CONFIRMATION,saved)

    def test_pool_expansion_shrink_and_independent_static_release(self):
        from backend.dhcp_claims import reviewed_pool_rows
        pool = dict(self.network, dhcpPool={'mode':'custom','from':'10.64.0.100','to':'10.64.0.110'})
        self.save_subnets(pool)
        static_ip, fixed_ip, outside_ip = '10.64.0.101', '10.64.0.109', '10.64.0.111'
        change_independent_allocation(self.database,self.owner,static_ip,
            dict(status='Assigned',notes='Static note'),confirmation={'confirmed':True,'staticAcknowledged':True})
        change_independent_allocation(self.database,self.owner,fixed_ip,
            dict(status='DHCP Reservation',notes='Fixed note'),confirmation={'confirmed':True})
        change_independent_allocation(self.database,self.owner,outside_ip,dict(status='Reserved',notes='Outside note'))
        def review_for(previous,proposed,actions):
            state=reconstruct_inventory(self.database)
            rows=reviewed_pool_rows(self.database,self.owner,state,previous,proposed)
            return dict(rows=rows,actions=[dict(ip=row['ip'],status=actions[row['ip']],
                        staticAcknowledged=actions[row['ip']]=='Assigned') for row in rows])
        def save(previous,proposed,review):
            change_ipam_subnet_and_vlan_records(self.database,self.owner,
                [dict(collection='subnets',id='network',record=proposed,expected=previous)],
                expected_vlans=[],pool_reviews={'network':review})
        expanded=dict(pool,dhcpPool=dict(pool['dhcpPool'],to='10.64.0.112'))
        review=review_for(pool,expanded,{outside_ip:'DHCP Reservation'})
        self.assertEqual([r['ip'] for r in review['rows']],[outside_ip])
        self.reject_unchanged(ValueError,save,pool,expanded,dict(review,actions=[]))
        change_independent_allocation(self.database,self.owner,outside_ip,dict(status='Reserved',notes='Updated outside note'))
        self.reject_unchanged(ValueError,save,pool,expanded,review)
        save(pool,expanded,review_for(pool,expanded,{outside_ip:'DHCP Reservation'}))
        state=reconstruct_inventory(self.database)
        self.assertEqual(state['ipAllocations'][outside_ip]['status'],'DHCP Reservation')
        self.assertEqual(state['ipAllocations'][outside_ip]['notes'],'Updated outside note')
        self.assertTrue(state['ipAllocations'][static_ip]['staticInDhcpPoolConfirmed'])
        smaller=dict(expanded,dhcpPool=dict(expanded['dhcpPool'],to='10.64.0.105'))
        save(expanded,smaller,review_for(expanded,smaller,{fixed_ip:'Assigned',outside_ip:'Reserved'}))
        allocations=reconstruct_inventory(self.database)['ipAllocations']
        self.assertEqual(allocations[fixed_ip],dict(status='Assigned',notes='Fixed note'))
        self.assertEqual(allocations[outside_ip],dict(status='Reserved',notes='Updated outside note'))
        current=allocations[static_ip]
        change_independent_allocation(self.database,self.owner,static_ip,dict(current,notes='Updated static note'))
        current=reconstruct_inventory(self.database)['ipAllocations'][static_ip]
        self.assertTrue(current['staticInDhcpPoolConfirmed'])
        release=dict(status='Available',notes=current['notes'])
        self.reject_unchanged(ValueError,change_independent_allocation,self.database,self.owner,static_ip,release)
        change_independent_allocation(self.database,self.owner,static_ip,release,
            expected=current,confirmation={'confirmed':True})
        self.assertEqual(reconstruct_inventory(self.database)['ipAllocations'][static_ip],release)

    def test_fixed_reservation_move_and_conflicting_standalone_owner(self):
        from backend.device_saves import save_reserved_device, delete_reserved_device
        pool=dict(self.network,dhcpPool={'mode':'custom','from':'10.64.0.100','to':'10.64.0.110'})
        self.save_subnets(pool)
        device=dict(id='fixed-move',name='Fictional Fixed Device',type='Printer',mountType='Desktop',location='Office',
                    primaryIp='10.64.0.100',dhcpReservation=True)
        create_device(self.database,self.owner,device,address_review=dict(oldIp='',newIp=device['primaryIp'],
                      expectedOld=None,expectedNew=None,confirmed=True))
        other=dict(id='other',name='Fictional Other Device',type='Printer',mountType='Desktop',location='Office',primaryIp='')
        create_device(self.database,self.owner,other)
        blocked='10.64.0.102'
        claim=dict(status='DHCP Reservation',reservedForDeviceId='other',hostname='Other equipment',notes='Keep other note')
        change_independent_allocation(self.database,self.owner,blocked,claim,confirmation={'confirmed':True})
        old_ip=device['primaryIp'];new_ip='10.64.0.101'
        old=reconstruct_inventory(self.database)['ipAllocations'][old_ip]
        change_independent_allocation(self.database,self.owner,old_ip,dict(old,notes='Keep released note'))
        old=reconstruct_inventory(self.database)['ipAllocations'][old_ip]
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',
                              (device['id'],self.owner,int(time.time())+300,0));self.database.commit()
        self.reject_unchanged(ValueError,save_reserved_device,self.database,self.owner,device['id'],0,
            dict(device,primaryIp=blocked),address_review=dict(oldIp=old_ip,newIp=blocked,expectedOld=old,
                expectedNew=claim,confirmed=True,claimReservation=True))
        moved=dict(device,primaryIp=new_ip)
        self.reject_unchanged(ValueError,save_reserved_device,self.database,self.owner,device['id'],0,moved)
        save_reserved_device(self.database,self.owner,device['id'],0,moved,
            address_review=dict(oldIp=old_ip,newIp=new_ip,expectedOld=old,expectedNew=None,confirmed=True))
        state=reconstruct_inventory(self.database)
        self.assertEqual(state['ipAllocations'][old_ip]['status'],'Available')
        self.assertEqual(state['ipAllocations'][old_ip]['notes'],'Keep released note')
        self.assertEqual(state['ipAllocations'][old_ip]['hostname'],'')
        self.assertEqual(state['ipAllocations'][new_ip]['status'],'DHCP Reservation')
        self.assertEqual(state['ipAllocations'][blocked],claim)
        from backend.permissions import can_access, create_user
        actor=create_user(self.database,self.owner,'device-reviewer','Fictional password')
        self.database.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",(new_secret(),actor))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','edit')",(actor,))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'IPAM','read')",(actor,))
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',
                              (device['id'],actor,int(time.time())+300,1));self.database.commit()
        self.assertTrue(can_access(self.database,actor,'Devices',edit=True))
        self.assertTrue(can_access(self.database,actor,'IPAM'))
        self.assertFalse(can_access(self.database,actor,'IPAM',edit=True))
        self.reject_unchanged(PermissionError,delete_reserved_device,self.database,actor,device['id'],1,
            address_review=dict(oldIp=new_ip,newIp='',expectedOld=state['ipAllocations'][new_ip],expectedNew=None,confirmed=True))
        self.database.execute('DELETE FROM device_edit_reservations WHERE device_id=?',(device['id'],))
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',
                              (device['id'],self.owner,int(time.time())+300,1));self.database.commit()
        self.reject_unchanged(ValueError,delete_reserved_device,self.database,self.owner,device['id'],1,
            address_review=dict(oldIp=new_ip,newIp='',expectedOld=None,expectedNew=None,confirmed=True))
        delete_reserved_device(self.database,self.owner,device['id'],1,
            address_review=dict(oldIp=new_ip,newIp='',expectedOld=state['ipAllocations'][new_ip],expectedNew=None,confirmed=True))
        self.assertEqual(reconstruct_inventory(self.database)['ipAllocations'][new_ip]['status'],'Available')
        self.assertEqual(reconstruct_inventory(self.database)['ipAllocations'][blocked],claim)

    def test_historical_pool_records_never_infer_confirmation(self):
        from backend.dhcp_claims import reviewed_pool_rows
        from backend.device_saves import save_reserved_device
        # A basic Device without an allocation must be a blocked review row, not a crash.
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.database.commit()
        create_device(self.database,self.owner,dict(id='basic-block',name='Fictional basic',type='Printer',
                      mountType='Desktop',location='Office',primaryIp='10.64.0.99'))
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='ipam'")
        self.database.commit()
        previous=reconstruct_inventory(self.database)['subnets'][0]
        proposed=dict(previous,dhcpPool={'mode':'custom','from':'10.64.0.99','to':'10.64.0.110'})
        rows=reviewed_pool_rows(self.database,self.owner,reconstruct_inventory(self.database),previous,proposed)
        self.assertEqual([(row['ip'],row['blocked']) for row in rows],[('10.64.0.99',True)])
        self.reject_unchanged(ValueError,change_ipam_subnet_and_vlan_records,self.database,self.owner,
            [dict(collection='subnets',id='network',record=proposed,expected=previous)],expected_vlans=[],
            pool_reviews={'network':dict(rows=rows,actions=[dict(ip='10.64.0.99',
                status='DHCP Reservation',staticAcknowledged=False)])})
        pool=dict(previous,dhcpPool={'mode':'custom','from':'10.64.0.100','to':'10.64.0.110'})
        self.save_subnets(pool)
        ip='10.64.0.100'
        historical=dict(status='Assigned',notes='Unconfirmed historical address')
        self.database.execute('INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?)',
                              (ip,json.dumps(historical)));self.database.commit()
        self.reject_unchanged(ValueError,change_independent_allocation,self.database,self.owner,ip,
                              dict(historical,notes='Notes only'))
        unknown=dict(status='Historical status',notes='Preserve')
        self.database.execute('UPDATE inventory_ip_allocations SET record_json=? WHERE ip=?',
                              (json.dumps(unknown),ip));self.database.commit()
        device=dict(id='historical-claim',name='Fictional claim',type='Printer',mountType='Desktop',
                    location='Office',primaryIp=ip,dhcpReservation=True)
        self.reject_unchanged(ValueError,create_device,self.database,self.owner,device,
            address_review=dict(oldIp='',newIp=ip,expectedOld=None,expectedNew=unknown,confirmed=True))
        self.database.execute('DELETE FROM inventory_ip_allocations WHERE ip=?',(ip,));self.database.commit()
        create_device(self.database,self.owner,device,
            address_review=dict(oldIp='',newIp=ip,expectedOld=None,expectedNew=None,confirmed=True))
        state=reconstruct_inventory(self.database)
        invalid=dict(state['ipAllocations'][ip],status='Historical status')
        self.database.execute('UPDATE inventory_ip_allocations SET record_json=? WHERE ip=?',
                              (json.dumps(invalid),ip));self.database.commit()
        self.database.execute('INSERT INTO device_edit_reservations VALUES(?,?,?,?)',
                              (device['id'],self.owner,int(time.time())+300,0));self.database.commit()
        current=next(d for d in state['devices'] if d['id']==device['id'])
        self.reject_unchanged(ValueError,save_reserved_device,self.database,self.owner,device['id'],0,
                              dict(current,name='Unrelated name edit'))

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
