"""Check additive storage, deliberate grouping and reviewed gateway transitions."""
import copy
import json
import sqlite3
import unittest
from unittest.mock import patch

from backend import schema
from backend.application_integrity import validate_live_application_state
from backend.collection_saves import change_inventory_record, change_ipam_subnet_and_vlan_records
from backend.dhcp_claims import reviewed_pool_rows
from backend.device_saves import create_device
from backend.history_permissions import visible_change_history
from backend.inventory import inspect_export, preview_inventory_counts, reconstruct_inventory, ImportRejected
from backend.inventory_projection import project_inventory_response
from backend.network_groups import change_network_group, validate_network_groups
from backend.permissions import create_user
from backend.reset_inventory import reset_inventory
from backend.schema import initialise_database
from backend.subnet_validation import effective_gateway_state, effective_pool, validate_subnet_types
import test_ipam as ipam_baseline


class NetworkOrganisationTests(unittest.TestCase):
    setUp = ipam_baseline.IpamTests.setUp
    save_subnets = ipam_baseline.IpamTests.save_subnets
    reject_unchanged = ipam_baseline.IpamTests.reject_unchanged

    def group(self, record, expected=None, members=None, identifier='office'):
        change_network_group(self.database, self.owner, identifier, record,
                             expected=expected, expected_members=members or [])

    def test_fresh_upgrade_repeat_and_failed_migration_preserve_records(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        with patch.object(schema, 'SCHEMA_VERSION', 32):
            initialise_database(db)
        legacy = [{k:v for k,v in self.network.items() if k != 'gatewayState'}, dict(id='vpn', name='Legacy VPN', kind='network', purpose='VPN', cidr='10.65.0.0/24')]
        for ordinal, subnet in enumerate(legacy):
            db.execute('INSERT INTO inventory_subnets VALUES(?,?,?)', (subnet['id'], json.dumps(subnet), ordinal))
        db.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)', ('{"reason":"Historical gateway record"}',))
        db.commit()
        before = tuple(db.iterdump())
        db.set_authorizer(lambda action, table, *args: sqlite3.SQLITE_DENY if action == sqlite3.SQLITE_INSERT and table == 'schema_migrations' else sqlite3.SQLITE_OK)
        with self.assertRaises(sqlite3.DatabaseError):
            initialise_database(db)
        db.set_authorizer(None)
        self.assertEqual(tuple(db.iterdump()), before)
        initialise_database(db)
        self.assertEqual(reconstruct_inventory(db)['subnets'], legacy)
        self.assertEqual(reconstruct_inventory(db)['networkGroups'], [])
        self.assertEqual(effective_gateway_state(legacy[0]), 'configured')
        self.assertEqual(effective_gateway_state(legacy[1]), 'unknown')
        upgraded = tuple(db.iterdump())
        initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), upgraded)
        restored = sqlite3.connect(':memory:')
        self.addCleanup(restored.close)
        db.backup(restored)
        initialise_database(restored)
        self.assertEqual(tuple(restored.iterdump()), upgraded)

    def test_migration_refuses_a_conflicting_legacy_setting_without_loss(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        with patch.object(schema, 'SCHEMA_VERSION', 32):
            initialise_database(db)
        db.execute("INSERT INTO inventory_settings VALUES('networkGroups','[\"legacy extension\"]')")
        db.commit()
        before = tuple(db.iterdump())
        with self.assertRaisesRegex(RuntimeError, 'conflicts'):
            initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), before)

    def test_group_crud_independent_parent_staleness_and_atomic_delete(self):
        group = dict(id='office', name='Head Office', description='Fictional workshop')
        self.group(group)
        self.reject_unchanged(ValueError, self.group, dict(id='office', name='   '), expected=group)
        self.reject_unchanged(ValueError, self.group, dict(id='other', name='head OFFICE'), identifier='other')
        self.reject_unchanged(ValueError, self.group, dict(group, name='x'*121), expected=group)
        self.reject_unchanged(ValueError, self.group, dict(group, description='x'*501), expected=group)
        block = dict(id='space', name='Office address space', kind='container', cidr='10.64.0.0/16')
        network = dict(self.network, parentId='space', networkGroupId='office', vlan=7)
        other = dict(id='lab', name='Disjoint Lab', kind='network', cidr='10.90.0.0/27', purpose='Management', gatewayState='none', networkGroupId='office')
        self.save_subnets(block, network, other)
        before = reconstruct_inventory(self.database)
        self.assertEqual(validate_live_application_state(before), [])
        self.reject_unchanged(ValueError, self.group, None, expected=group, members=[network])
        renamed = dict(group, name='Workshop')
        self.group(renamed, expected=group, members=[network, other])
        self.assertEqual(reconstruct_inventory(self.database)['subnets'], before['subnets'])
        restored = sqlite3.connect(':memory:')
        self.addCleanup(restored.close)
        self.database.backup(restored)
        initialise_database(restored)
        self.assertEqual(reconstruct_inventory(restored), reconstruct_inventory(self.database))
        home = dict(id='home', name='Home Lab')
        self.group(home, identifier='home')
        reassigned = dict(other, networkGroupId='home')
        change_inventory_record(self.database, self.owner, 'subnets', other['id'], reassigned, expected_record=other, expected_vlans=[])
        self.assertEqual(reconstruct_inventory(self.database)['subnets'][-1], reassigned)
        self.save_subnets(other)
        self.group(None, expected=home, identifier='home')
        moved = dict(other, networkGroupId='missing')
        self.reject_unchanged(ValueError, self.save_subnets, moved)
        self.reject_unchanged(ValueError, self.save_subnets, dict(block, networkGroupId='office'))
        self.database.set_authorizer(lambda action, table, *args: sqlite3.SQLITE_DENY if action == sqlite3.SQLITE_UPDATE and table == 'inventory_subnets' else sqlite3.SQLITE_OK)
        try:
            self.reject_unchanged(sqlite3.DatabaseError, self.group, None, expected=renamed, members=[network, other])
        finally:
            self.database.set_authorizer(None)
        self.group(None, expected=renamed, members=[network, other])
        after = reconstruct_inventory(self.database)
        self.assertEqual(after['networkGroups'], [])
        for subnet in after['subnets']:
            self.assertNotIn('networkGroupId', subnet)
        self.assertEqual(after['subnets'][0]['parentId'], 'space')
        self.assertEqual(after['subnets'][0]['vlan'], 7)
        self.assertEqual(after['ipAllocations'], before['ipAllocations'])
        self.assertEqual(after['devices'], before['devices'])
        history = [json.loads(raw) for (raw,) in self.database.execute('SELECT record_json FROM inventory_change_history')]
        self.assertEqual(sum(c.get('after', {}).get('Network Group') == 'Ungrouped' and c.get('before', {}).get('Network Group') == 'Workshop' for e in history for c in e['changes']), 2)

    def test_group_permissions_projection_audit_reset_and_legacy_boundary(self):
        group = dict(id='office', name='Head Office')
        self.group(group)
        self.save_subnets(dict(self.network, networkGroupId='office'))
        actor = create_user(self.database, self.owner, 'device-reader', 'Fictional password')
        self.reject_unchanged(PermissionError, change_network_group, self.database, actor, 'office', None, expected=group, expected_members=[])
        from backend.mfa import new_secret
        self.database.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?', (new_secret(), actor))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')", (actor,))
        self.database.commit()
        projected = project_inventory_response(self.database, actor, copy.deepcopy(reconstruct_inventory(self.database)))
        self.assertNotIn('networkGroups', projected)
        self.assertFalse(any(c.get('kind') == 'Network Group' for e in visible_change_history(self.database, actor) for c in e['changes']))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'IPAM','read')", (actor,))
        self.database.commit()
        self.assertEqual(project_inventory_response(self.database, actor, copy.deepcopy(reconstruct_inventory(self.database)))['networkGroups'], [group])
        self.reject_unchanged(PermissionError, change_network_group, self.database, actor, 'office', None, expected=group, expected_members=[])
        described = dict(group, description='Private fictional notes')
        self.group(described, expected=group, members=[dict(self.network, networkGroupId='office')])
        history = visible_change_history(self.database, actor)
        change = next(c for e in history for c in e['changes']
                      if c['kind'] == 'Network Group' and c['action'] == 'Updated')
        self.assertEqual(change['fields'], ['description'])
        self.assertEqual(change['recordSubject'], dict(kind='Network Group', id='office', name='Head Office'))
        self.assertNotIn(described['description'], json.dumps(visible_change_history(self.database, self.owner)))
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.database.commit()
        self.reject_unchanged(PermissionError, self.group, None, expected=group)
        self.assertNotIn('networkGroups', project_inventory_response(self.database, self.owner, copy.deepcopy(reconstruct_inventory(self.database))))
        self.assertFalse(any(c.get('kind') == 'Network Group' for e in visible_change_history(self.database, actor) for c in e['changes']))
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='ipam'")
        self.database.commit()
        state = reconstruct_inventory(self.database)
        self.assertEqual(preview_inventory_counts(dict(devices=[], racks=[], subnets=[], ipAllocations={}), state)['current']['networkGroups'], 1)
        raw = dict(devices=[], racks=[], subnets=[], vlans=[], ipAllocations={}, networkGroups=[])
        with self.assertRaisesRegex(ImportRejected, 'legacy'):
            inspect_export(json.dumps(raw).encode())
        reset_inventory(self.database, self.owner, session_token=self.token)
        self.assertEqual(reconstruct_inventory(self.database)['networkGroups'], [])
        self.assertEqual(reconstruct_inventory(self.database)['subnets'], [])
        self.assertTrue(any(c.get('kind') == 'Network Group' and c['action'] == 'Deleted' for e in visible_change_history(self.database, self.owner) for c in e['changes']))

    def test_gateway_states_all_purposes_and_atomic_invalid_batch(self):
        records = []
        for index, (purpose, state) in enumerate((p, s) for p in ('LAN', 'Management', 'VPN') for s in ('configured', 'none', 'unknown')):
            record = dict(id='net-'+str(index), name=purpose+' '+state, cidr='10.91.'+str(index)+'.0/27', purpose=purpose, gatewayState=state)
            if state == 'configured':
                record['gateway'] = '10.91.'+str(index)+'.1'
            records.append(record)
        self.save_subnets(*records)
        self.assertEqual(validate_subnet_types(reconstruct_inventory(self.database)['subnets']), [])
        invalid = dict(records[0], id='invalid', name='Invalid', cidr='10.92.0.0/24', gatewayState='none')
        valid = dict(records[1], id='valid', name='Valid', cidr='10.93.0.0/24')
        self.reject_unchanged(ValueError, self.save_subnets, valid, invalid)
        for change in [dict(valid, gatewayState=''), {k:v for k,v in valid.items() if k != 'gatewayState'}, dict(valid, gatewayState='configured', gateway='10.93.0.0')]:
            self.reject_unchanged(ValueError, self.save_subnets, change)
        # Unknown permits documenting known claims without making an implicit gateway reservation.
        from backend.ipam_saves import change_independent_allocation
        change_independent_allocation(self.database, self.owner, '10.91.2.1', dict(status='Reserved'))
        self.assertEqual(reconstruct_inventory(self.database)['ipAllocations']['10.91.2.1']['status'], 'Reserved')

    def test_gateway_release_reviews_effective_dhcp_in_both_save_routes(self):
        for route in ('batch', 'record'):
            with self.subTest(route=route):
                index = 0 if route == 'batch' else 1
                previous = dict(id='pool-'+route, name='Pool '+route, cidr=f'10.94.{index}.0/24', kind='network', purpose='LAN', gatewayState='configured', gateway=f'10.94.{index}.1', dhcpPool={'mode':'all'})
                self.save_subnets(previous)
                router = dict(id='router-'+route, name='Router '+route, type='Router', mountType='On A Desk', primaryIp=previous['gateway'])
                create_device(self.database, self.owner, router)
                proposed = {k:v for k,v in dict(previous, gatewayState='unknown').items() if k != 'gateway'}
                self.assertNotEqual(effective_pool(previous), effective_pool(proposed))
                def save(pool_review=None, gateway_review=None):
                    if route == 'batch':
                        change_ipam_subnet_and_vlan_records(self.database, self.owner, [dict(collection='subnets', id=previous['id'], expected=previous, record=proposed)], expected_vlans=[], pool_reviews={previous['id']:pool_review} if pool_review else {}, gateway_reviews={previous['id']:gateway_review} if gateway_review else {})
                    else:
                        change_inventory_record(self.database, self.owner, 'subnets', previous['id'], proposed, expected_record=previous, expected_vlans=[], pool_review=pool_review, gateway_review=gateway_review)
                confirmation = dict(gateway=previous['gateway'], confirmed=True)
                self.reject_unchanged(ValueError, save)
                self.reject_unchanged(ValueError, save, gateway_review=confirmation)
                rows = reviewed_pool_rows(self.database, self.owner, reconstruct_inventory(self.database), previous, proposed)
                self.assertEqual([r['ip'] for r in rows], [previous['gateway']])
                review = dict(rows=rows, actions=[dict(ip=previous['gateway'], status='Assigned', staticAcknowledged=False)])
                stale = copy.deepcopy(review)
                stale['rows'][0]['allocation']['hostname'] = 'Stale'
                self.reject_unchanged(ValueError, save, stale, confirmation)
                save(review, confirmation)
                saved = reconstruct_inventory(self.database)
                self.assertEqual(next(d for d in saved['devices'] if d['id'] == router['id']), router)
                self.assertTrue(saved['ipAllocations'][previous['gateway']]['staticInDhcpPoolConfirmed'])
                self.assertEqual(saved['ipAllocations'][previous['gateway']]['deviceId'], router['id'])
                self.assertEqual(validate_live_application_state(saved), [])
