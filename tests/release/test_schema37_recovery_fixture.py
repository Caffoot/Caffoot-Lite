"""Verify populated Batch 2 recovery preparation without claiming container recovery."""
from contextlib import closing, redirect_stdout
import io
import json
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import time
import unittest
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.device_duplication import duplicate_devices
from backend.device_inventory_views import read_inventory_views
from backend.inventory import reconstruct_inventory
from backend.mfa import code_at
from backend.permissions import create_user
from backend import schema
from backend.schema import initialise_database
from backend.sessions import login_session, logout_session
from fixtures.enabled_inventory import enable_inventory_features
from fixtures.schema36_recovery import batch1_recovery_view, seed_batch1_recovery
from fixtures.schema37_recovery import batch2_recovery_rows, batch2_replay_facts, seed_final_with_batch2


class Schema37RecoveryFixtureTests(unittest.TestCase):
    def test_assembled_reservation_recovery_contract(self):
        from test_volume_recovery import assemble_recovery_fixture, VolumeRecoveryTests
        fixture = compile(assemble_recovery_fixture(), 'assembled recovery helper', 'exec')
        driver = VolumeRecoveryTests('test_complete_named_volume_recovery_and_matching_rollback')
        connect = sqlite3.connect

        # Execute the actual helper command dispatcher, replacing only its
        # stopped-volume transport with the disposable SQLite file.
        def run_helper(image, mount, action):
            def local_connection(database, *args, **kwargs):
                if str(database) == '/data/caffoot.sqlite3':
                    database = mount
                elif str(database) == 'file:/data/caffoot.sqlite3?mode=ro':
                    database = Path(mount).as_uri() + '?mode=ro'
                else:
                    raise AssertionError('Unexpected recovery helper path')
                return connect(database, *args, **kwargs)

            with patch.object(sqlite3, 'connect', side_effect=local_connection), \
                    patch.object(sys, 'argv', ['-', action]), redirect_stdout(io.StringIO()) as output:
                exec(fixture, {'__name__': '__main__'})
            return output.getvalue()

        driver.helper = run_helper
        for populated in (False, True):
            with self.subTest(populated=populated), TemporaryDirectory() as folder:
                original = Path(folder) / 'original.sqlite3'
                restored = Path(folder) / 'restored.sqlite3'
                with closing(connect(original)) as db:
                    db.execute('PRAGMA foreign_keys=ON')
                    with patch.object(schema, 'SCHEMA_VERSION', 37):
                        initialise_database(db)
                    if populated:
                        db.executemany("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
                                       [('z-device','Z','{"id":"z-device","name":"Z"}',0),
                                        ('restore-device','A','{"id":"restore-device","name":"A"}',1)])
                        db.execute("INSERT INTO accounts(id,username,password_hash) VALUES(5,'fictional','unused')")
                        db.executemany("INSERT INTO device_edit_reservations VALUES(?,?,?,?)",
                                       [('z-device',5,0,3),('restore-device',5,2000000000,2)])
                        db.commit()
                legacy = json.loads(run_helper(None, original, 'upgrade-facts'))
                projection = driver.read_reservation_facts(None, original)
                self.assertEqual(projection, [['restore-device',5,2000000000,2],['z-device',5,0,3]]
                                 if populated else [])
                self.assertRegex(legacy['device_edit_reservations'], r'^[0-9a-f]{64}$')
                with closing(connect(original)) as db:
                    db.execute('PRAGMA foreign_keys=ON')
                    initialise_database(db)
                    with closing(connect(restored)) as target:
                        db.backup(target)
                current = json.loads(run_helper(None, original, 'upgrade-facts'))
                current_projection = driver.read_reservation_facts(None, original)
                current_rows = driver.read_reservation_facts(None, original, complete=True)
                driver.verify_upgrade_table_facts(legacy, current, projection, current_projection, current_rows)
                self.assertTrue(driver.read_reservation_facts(None, restored, complete=True) == current_rows)
                self.assertEqual(json.loads(run_helper(None, restored, 'upgrade-facts')), current)
                if populated:
                    changed = [row[:] for row in current_rows]
                    changed[0][4] += '\x00'
                    with self.assertRaisesRegex(AssertionError, 'Invalid stored reservation verifier'):
                        driver.check_reservation_facts(changed, True)
                    changed[0][4] = changed[1][4]
                    with self.assertRaisesRegex(AssertionError, 'Duplicate reservation verifier'):
                        driver.check_reservation_facts(changed, True)
                    changed[0][2] += 1
                    changed[0][4] = current_rows[0][4]
                    with self.assertRaisesRegex(AssertionError, 'Complete reservation row projection changed'):
                        driver.verify_upgrade_table_facts(legacy, current, projection, current_projection, changed)
                # The separate digest checks still reject loss of an original table.
                changed_digests = dict(current, inventory_devices='0'*64)
                with self.assertRaises(AssertionError):
                    driver.verify_upgrade_table_facts(legacy, changed_digests, projection, current_projection, current_rows)

    def test_populated_views_and_receipts_survive_sqlite_backup_and_exact_replay(self):
        with TemporaryDirectory() as folder:
            original = Path(folder) / 'original.sqlite3'
            restored_path = Path(folder) / 'restored.sqlite3'
            password = 'Fictional recovery password'
            def connect():
                db = sqlite3.connect(original)
                db.execute('PRAGMA foreign_keys=ON')
                return db
            with closing(connect()) as db:
                initialise_database(db)
                enable_inventory_features(db)
                actor, secret = bootstrap_first_admin(db, 'restore-owner', password)
                confirm_admin_mfa(db, actor, code_at(secret, time.time()))
                batch1 = seed_batch1_recovery(db, actor)
                editor = create_user(db, actor, 'editor', password)
                db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?', (secret,editor))
                db.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','edit')", (editor,))
                db.commit()
            with redirect_stdout(io.StringIO()) as output:
                seed_final_with_batch2(lambda: print(json.dumps({'earlierFixture':'preserved','batch1':batch1})), connect, password, secret)
            expected = json.loads(output.getvalue())
            self.assertEqual(expected['earlierFixture'], 'preserved')
            data = expected['batch2']
            self.assertEqual(len(data['rows']['preferences']), 2)
            self.assertEqual(len(data['rows']['operations']), 2)
            self.assertNotEqual(data['rows']['preferences'][0][0], data['rows']['preferences'][1][0])
            with closing(connect()) as db, closing(sqlite3.connect(restored_path)) as target:
                self.assertEqual(batch2_recovery_rows(db), data['rows'])
                db.backup(target)
            # Reopen twice to check persisted state and replay after connection recreation.
            # This is SQLite fixture verification, not a Docker stopped-volume rehearsal.
            for _ in range(2):
                with closing(sqlite3.connect(restored_path)) as db:
                    db.execute('PRAGMA foreign_keys=ON')
                    initialise_database(db)
                    self.assertEqual(batch2_recovery_rows(db), data['rows'])
                    inventory = reconstruct_inventory(db)
                    self.assertEqual(batch1_recovery_view(inventory, inventory.batch1), batch1)
                    for name, account in data['accounts'].items():
                        token = login_session(db, name, password, mfa_code=code_at(secret, time.time()))
                        try:
                            before = batch2_replay_facts(db)
                            document = read_inventory_views(db, account['accountId'], token)
                            self.assertEqual(document, account['document'])
                            selected, = document['views']
                            self.assertEqual(document['selectedViewId'], selected['id'])
                            self.assertEqual(selected['unavailable'], [])
                            matches = {device['id'] for device in reconstruct_inventory(db)['devices'] if
                                       selected['filters']['search'] in device['name']}
                            self.assertEqual(matches, set(account['result']['deviceIds']))
                            self.assertEqual(duplicate_devices(db, account['accountId'], token, account['payload']), account['result'])
                            self.assertEqual(batch2_replay_facts(db), before)
                        finally:
                            logout_session(db, token)
                    self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
                    self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])


if __name__ == '__main__':
    unittest.main()
