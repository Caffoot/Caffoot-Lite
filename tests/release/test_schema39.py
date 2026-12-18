"""Verify an upgrade preserves all schema 38 port references."""
from contextlib import closing
import json
import sqlite3
import unittest
from unittest.mock import patch

from backend.network_connectivity import resolve_network_endpoint, stage_physical_port_assignments
from backend.schema import initialise_database
from backend.inventory import ImportRejected, require_legacy_replacement_compatible
from backend.reset_inventory import reset_inventory
from backend.sessions import _digest
from enabled_inventory import enable_inventory_features


class PhysicalPortsMigrationTests(unittest.TestCase):
    def setUp(self):
        self.db = self.enterContext(closing(sqlite3.connect(':memory:')))
        self.db.execute('PRAGMA foreign_keys=ON')
        with patch('backend.schema.SCHEMA_VERSION', 38):
            initialise_database(self.db)
        enable_inventory_features(self.db)
        with self.db:
            self.db.execute(
                "INSERT INTO accounts(id,username,password_hash,is_admin,mfa_confirmed,mfa_secret) VALUES(1,'owner','test',1,1,'test')")
            for ordinal, (device_id, first) in enumerate((('recorded', 1), ('unnumbered', None), ('remote', 1))):
                device = dict(id=device_id, name=device_id, type='Switch', typeDetails={'portCount': 8})
                self.db.execute('INSERT INTO inventory_devices(id,name,record_json,ordinal,revision) VALUES(?,?,?,?,?)',
                                (device_id, device_id, json.dumps(device), ordinal, 0))
                group = dict(id='old-group', count=4, portType='RJ45')
                if first:
                    group['firstPortNumber'] = first
                details = dict(portGroups=[group, dict(id='other-group', count=1, portType='SFP')],
                               networkInterfaces=[dict(id='kept-interface', name='Existing LAN', addresses=[])])
                self.db.execute('INSERT INTO inventory_batch1_devices VALUES(?,?)',
                                (device_id, json.dumps(details)))
                self.db.execute('INSERT INTO connected_network_endpoints VALUES(?,?,?,?,?,?,?,?)',
                                (device_id + '-endpoint', 'group', device_id, None, None, 'old-group', 1,
                                 'kept-interface' if device_id == 'recorded' else None))
            self.db.execute("INSERT INTO connected_network_cables VALUES('cable','recorded-endpoint','remote-endpoint',NULL)")
            self.db.execute('INSERT INTO inventory_vlans VALUES (?,?,?)',
                            ('vlan', json.dumps(dict(id='vlan', name='Workshop', vlanId=40, parentId=None)), 0))
            self.db.execute("INSERT INTO connected_vlan_memberships VALUES('recorded-endpoint','selected','vlan','not-recorded')")

    def saved_references(self):
        return {table: self.db.execute(f'SELECT * FROM {table} ORDER BY rowid').fetchall()
                for table in ('connected_network_endpoints', 'connected_network_cables',
                              'connected_vlan_memberships', 'connected_vlan_tagged_memberships',
                              'inventory_devices', 'inventory_batch1_devices')}

    def test_reuses_exact_confirmed_endpoint_and_does_not_guess_unnumbered_slot(self):
        before = self.saved_references()
        backup = self.enterContext(closing(sqlite3.connect(':memory:')))
        self.db.backup(backup)
        initialise_database(self.db)
        self.assertEqual(self.saved_references(), before)
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])
        self.assertEqual(self.db.execute('PRAGMA user_version').fetchone(), (39,))
        with patch('backend.schema.SCHEMA_VERSION', 38):
            with self.assertRaisesRegex(RuntimeError, 'newer than this application'):
                initialise_database(self.db)
            initialise_database(backup)
        self.assertEqual(backup.execute('SELECT MAX(version) FROM schema_migrations').fetchone(), (38,))
        self.assertEqual(backup.execute('SELECT * FROM connected_network_cables').fetchall(),
                         before['connected_network_cables'])
        self.assertEqual(backup.execute('PRAGMA foreign_key_check').fetchall(), [])
        self.assertEqual(self.db.execute('SELECT * FROM connected_physical_ports ORDER BY device_id').fetchall(),
                         [('recorded', 1, 'recorded-endpoint', 'old-group'),
                          ('remote', 1, 'remote-endpoint', 'old-group')])
        initialise_database(self.db)
        self.assertEqual(self.saved_references(), before)
        device = json.loads(self.db.execute("SELECT record_json FROM inventory_devices WHERE id='recorded'").fetchone()[0])
        active = json.loads(self.db.execute("SELECT details FROM inventory_batch1_devices WHERE identity='recorded'").fetchone()[0])
        self.db.execute('BEGIN IMMEDIATE')
        stage_physical_port_assignments(self.db, device, active, [
            dict(position=1, expectedGroupId='old-group', groupId='other-group')])
        self.assertEqual(resolve_network_endpoint(self.db, 1, dict(kind='physical', deviceId='recorded', position=1)),
                         'recorded-endpoint')
        with self.assertRaisesRegex(ValueError, 'existing physical port identity'):
            resolve_network_endpoint(self.db, 1, dict(kind='physical', deviceId='unnumbered', position=1))
        self.db.commit()
        self.assertEqual(self.saved_references(), before)
        self.assertEqual(self.db.execute("SELECT group_id FROM connected_physical_ports WHERE device_id='recorded'").fetchone(),
                         ('other-group',))

    def test_legacy_replacement_is_protected_and_clean_start_clears_slot_records(self):
        initialise_database(self.db)
        initial = self.saved_references()
        with self.assertRaisesRegex(ImportRejected, 'Connected Infrastructure records'):
            require_legacy_replacement_compatible(self.db)
        self.assertEqual(self.saved_references(), initial)
        token = '4' * 64
        with self.db:
            self.db.execute('INSERT INTO account_sessions VALUES(?,?,9999999999,1)', (_digest(token), 1))
            self.db.execute("INSERT INTO inventory_change_history(record_json) VALUES(?)",
                            (json.dumps({'reason':'Existing historical record','changes':[]}),))
        with self.assertRaises(PermissionError):
            reset_inventory(self.db, 1, session_token='5' * 64)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM connected_physical_ports').fetchone(), (2,))
        reset_inventory(self.db, 1, session_token=token)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM connected_physical_ports').fetchone(), (0,))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM accounts').fetchone(), (1,))
        self.assertEqual(self.db.execute("SELECT json_extract(record_json,'$.reason') FROM inventory_change_history "
                                         "ORDER BY id LIMIT 1").fetchone(), ('Existing historical record',))
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_failed_migration_leaves_the_old_schema_and_rows_untouched(self):
        before = self.saved_references()
        with patch('backend.network_connectivity.validate_physical_port_storage', side_effect=ValueError('Injected migration failure')):
            with self.assertRaisesRegex(ValueError, 'Injected migration failure'):
                initialise_database(self.db)
        self.assertEqual(self.saved_references(), before)
        self.assertEqual(self.db.execute('SELECT MAX(version) FROM schema_migrations').fetchone(), (38,))
        self.assertIsNone(self.db.execute(
            "SELECT 1 FROM sqlite_schema WHERE name='connected_physical_ports'").fetchone())
        self.assertEqual(self.db.execute('PRAGMA foreign_keys').fetchone(), (1,))
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])
