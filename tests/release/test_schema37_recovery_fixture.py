"""Verify populated Batch 2 recovery preparation without claiming container recovery."""
from contextlib import closing, redirect_stdout
import ast
import hashlib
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


class CatalogueRecoveryFixtureTests(unittest.TestCase):
    """Check the two catalogue comparisons using disposable SQLite data only."""

    def setUp(self):
        from backend import server
        from backend.inventory import stage_inventory
        from backend.sessions import activate_application_release
        from test_volume_recovery import VolumeRecoveryTests, assemble_recovery_fixture

        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(server, 'DB_PATH', Path(folder.name) / 'caffoot.sqlite3'))
        self.server = server
        self.driver = VolumeRecoveryTests('test_complete_named_volume_recovery_and_matching_rollback')
        self.fixture = {'__name__': 'fixture'}
        exec(compile(assemble_recovery_fixture(), 'local catalogue fixture', 'exec'), self.fixture)
        self.fixture['connect'] = server.connect

        # Use the same replacement behaviour as the published fictional inventory.
        # It supplies no saved Device Types or Locations.
        with closing(server.connect()) as db:
            with patch.object(schema, 'SCHEMA_VERSION', 38):
                initialise_database(db)
            activate_application_release(db, 'v2.3.3')
            stage_inventory(db, {
                'devices': [{'id': 'desk', 'name': 'Desk', 'type': 'Desktop'}],
                'ipAllocations': {},
            })

    def tables(self):
        # Include every column, including locations omitted by the earlier digest.
        with closing(self.server.connect()) as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
            self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
            facts = {}
            for name, sql in db.execute("SELECT name,sql FROM sqlite_schema WHERE type='table'"):
                keys = sorted((row[5], row[1]) for row in db.execute(f'PRAGMA table_info("{name}")') if row[5])
                order = ','.join(f'"{key}"' for _, key in keys) if 'WITHOUT ROWID' in sql.upper() else 'rowid'
                rows = db.execute(f'SELECT * FROM "{name}" ORDER BY {order}').fetchall()
                facts[name] = self.row_facts(rows)
            return facts

    def row_facts(self, rows):
        typed = [[['blob', value.hex()] if isinstance(value, bytes) else [type(value).__name__, value]
                  for value in row] for row in rows]
        return [len(rows), self.fixture['digest'](typed)]

    def receipt_check(self):
        # Read only the standalone comparison from the reconciled launcher.
        # No shell, workflow or recovery phase runs in this regression.
        launcher = Path(__file__).resolve().parents[2] / 'scripts/run_hosted_recovery.sh'
        receipt = launcher.read_text().split("<<'PY_RECEIPT'\n", 1)[1].split('\nPY_RECEIPT\n', 1)[0]
        comparison, = (node for node in ast.parse(receipt).body if isinstance(node, ast.FunctionDef)
                       and node.name == 'verify_catalogue_receipts')
        namespace = {'hashlib': hashlib, 'json': json}
        exec(compile(ast.Module(body=[comparison], type_ignores=[]), str(launcher), 'exec'), namespace)
        return namespace['verify_catalogue_receipts']

    def test_startup_and_catalogue_comparisons(self):
        from test_volume_recovery import recovery_catalogues

        source = self.tables()
        earlier = self.fixture['upgrade_facts']()
        locations = self.fixture['upgrade_locations']()
        self.server.initialise_database()
        upgraded = self.tables()
        current = self.fixture['upgrade_facts']()
        self.assertEqual(self.fixture['upgrade_locations'](), locations)
        self.assertEqual((len(source), len(upgraded)), (68, 76))
        self.server.initialise_database()
        stopped = self.tables()
        self.assertEqual(stopped, upgraded)
        expected = recovery_catalogues()[1]
        check_receipt = self.receipt_check()

        def check_early(before, after, old=earlier, new=current):
            self.driver.verify_upgrade_table_facts(old, new, [], [], [], catalogue_snapshots=(before, after))

        check_early(source, upgraded)
        self.driver.verify_upgrade_snapshots(source, upgraded)
        self.driver.check_catalogues(stopped, expected)
        self.assertEqual(check_receipt(source, upgraded, stopped), expected)
        # The legacy reservation comparison must still reject the same changes.
        with self.assertRaisesRegex(AssertionError, 'inventory_settings'):
            self.driver.verify_upgrade_table_facts(earlier, current, [], [], [])

        for table in expected:
            with self.subTest(table=table):
                with self.assertRaises(AssertionError):
                    check_early(source, upgraded, old={**earlier, table: '0' * 64})
                with self.assertRaises(AssertionError):
                    check_early(source, upgraded, new={**current, table: '0' * 64})
                for bad in ([source[table][0] + 1, source[table][1]], [source[table][0], '0' * 64]):
                    changed = {**source, table: bad}
                    with self.assertRaises(AssertionError):
                        check_early(changed, upgraded)
                    with self.assertRaises(AssertionError):
                        self.driver.verify_upgrade_snapshots(changed, upgraded)
                    with self.assertRaises(AssertionError):
                        check_receipt(changed, upgraded, stopped)

        for reason, table, bad in self.changed_catalogues():
            with self.subTest(change=reason):
                changed = {**upgraded, table: bad}
                with self.assertRaises(AssertionError):
                    check_early(source, changed)
                with self.assertRaises(AssertionError):
                    self.driver.verify_upgrade_snapshots(source, changed)
                with self.assertRaises(AssertionError):
                    self.driver.check_catalogues(changed, expected)
                with self.assertRaises(AssertionError):
                    check_receipt(source, changed, stopped)
                with self.assertRaises(AssertionError):
                    check_receipt(source, upgraded, changed)

    def changed_catalogues(self):
        with closing(self.server.connect()) as db:
            settings = db.execute('SELECT * FROM inventory_settings ORDER BY rowid').fetchall()
            types = json.loads(dict(settings)['deviceTypes'])
            lifespan = db.execute('SELECT * FROM equipment_lifecycle_types ORDER BY id').fetchall()
        for reason, values in (
            ('missing type', types[:-1]), ('duplicate type', types + types[-1:]),
            ('wrong order', types[:-2] + types[-2:][::-1]), ('extra type', types + ['Extra']),
            ('changed original type', ['Different'] + types[1:]),
        ):
            yield reason, 'inventory_settings', self.row_facts([('deviceTypes', json.dumps(values))])
        for key, raw in (('deviceLocations', '["Unknown"]'), ('otherSetting', 'true')):
            yield key, 'inventory_settings', self.row_facts(settings + [(key, raw)])
        yield 'missing row', 'equipment_lifecycle_types', self.row_facts(lifespan[:-1])
        yield 'extra row', 'equipment_lifecycle_types', self.row_facts(lifespan + [(31, 'Extra', None, 0, 'Extra')])
        for reason, row, column, value in (
            ('original ID', 0, 0, 99), ('original name', 0, 1, 'Other'), ('old lifespan', 0, 2, 9),
            ('new lifespan', 16, 2, 9), ('archive flag', 17, 3, 1), ('registered key', 18, 4, 'Other'),
        ):
            changed = [list(entry) for entry in lifespan]
            changed[row][column] = value
            yield reason, 'equipment_lifecycle_types', self.row_facts(changed)

    def test_startup_preserves_existing_catalogues(self):
        from test_volume_recovery import CATALOGUE_ADDITIONS

        managed = ['Desktop', 'My Router', 'NVR', 'ip PhOnE']
        additions = [key for key in CATALOGUE_ADDITIONS if key != 'IP Phone']
        locations = '["Unknown", "Office", "Mobile Working"]'
        with closing(self.server.connect()) as db, db:
            db.executemany('INSERT INTO inventory_settings VALUES(?,?)', [
                ('deviceTypes', json.dumps(managed)), ('deviceLocations', locations), ('managedOptionsCleared', 'true')])
            db.execute("UPDATE equipment_lifecycle_types SET name='My Router', years=12 WHERE name='Router'")
            db.executemany('INSERT INTO equipment_lifecycle_types(name,years,archived) VALUES(?,?,1)',
                           [('NVR', 6), ('ip PhOnE', 11)])
            original = db.execute('SELECT * FROM equipment_lifecycle_types ORDER BY id').fetchall()
        before = self.tables()
        self.server.initialise_database()
        with closing(self.server.connect()) as db:
            settings = dict(db.execute('SELECT * FROM inventory_settings'))
            types = json.loads(settings.pop('deviceTypes'))
            self.assertEqual(settings, {'deviceLocations': locations, 'managedOptionsCleared': 'true'})
            self.assertEqual(types, managed + additions)
            saved = db.execute('SELECT * FROM equipment_lifecycle_types ORDER BY id').fetchall()
            self.assertEqual(saved[:len(original)], original)
            extra = [(i, key, None, 0, key) for i, key in enumerate(additions, len(original) + 1)]
            self.assertEqual(saved[len(original):], extra)
        after = self.tables()
        self.assertEqual(after['inventory_devices'], before['inventory_devices'])
        self.server.initialise_database()
        self.assertEqual(self.tables(), after)

    def test_reserved_key_stops_registration(self):
        with closing(self.server.connect()) as db, db:
            db.execute("INSERT INTO inventory_settings VALUES('deviceTypes', ?)",
                       (json.dumps(['Desktop', '__caffoot_builtin_nvr__']),))
        before = self.tables()
        with self.assertRaisesRegex(ValueError, 'reserved Device Type identifier'):
            self.server.initialise_database()
        after = self.tables()
        for name in ('inventory_settings', 'equipment_lifecycle_types', 'inventory_devices'):
            self.assertEqual(after[name], before[name], name)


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

    def test_current_source_bootstrap_creates_real_onboarding_and_role_state(self):
        from test_volume_recovery import assemble_recovery_fixture
        from backend.role_policy import evaluate_role_policy
        from backend.schema import SCHEMA_VERSION
        from backend.smtp_settings import public_settings

        with TemporaryDirectory() as folder:
            root = Path(folder)
            database = root / 'caffoot.sqlite3'
            def connect():
                db = sqlite3.connect(database)
                db.execute('PRAGMA foreign_keys=ON')
                return db
            with closing(connect()) as db:
                initialise_database(db)
            fixture = {'__name__': 'fixture'}
            exec(compile(assemble_recovery_fixture(), 'assembled recovery helper', 'exec'), fixture)
            fixture['connect'] = connect
            fixture['DATA'] = root
            fixture['seed_installation']()
            with closing(connect()) as db:
                self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(),
                                 (SCHEMA_VERSION,))
                self.assertEqual(db.execute('SELECT complete FROM organisation_onboarding').fetchone(), (1,))
                self.assertEqual(db.execute('SELECT count(*) FROM organisation_features WHERE enabled=1').fetchone(), (6,))
                self.assertEqual(db.execute('SELECT count(*) FROM accounts').fetchone(), (8,))
                self.assertEqual(db.execute('SELECT count(*) FROM staff_members WHERE account_id IS NOT NULL').fetchone(), (8,))
                self.assertEqual(db.execute('SELECT count(*) FROM account_sessions').fetchone(), (0,))
                self.assertEqual(db.execute('SELECT count(*) FROM account_email_proofs').fetchone(), (1,))
                for account, level in ((2, 'read'), (3, 'read'), (4, 'read'), (5, 'edit')):
                    policy = evaluate_role_policy(db, account)
                    self.assertTrue(policy.mfa_mandatory)
                    self.assertEqual(policy.mfa_enrolled, account in (4, 5))
                    self.assertEqual(policy.permissions, {name: level for name in ('Devices', 'IPAM', 'Racks')})
                self.assertFalse(evaluate_role_policy(db, 6).active)
                self.assertEqual(evaluate_role_policy(db, 7).permissions, {})
                self.assertTrue(evaluate_role_policy(db, 8).mfa_enrolled)
                self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
                self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
            self.assertTrue((root / 'account-email-secret.key').is_file())
            self.assertEqual((root / 'account-email-secret.key').stat().st_mode & 0o777, 0o600)
            self.assertEqual(public_settings(root / 'smtp-settings.json')['host'], '127.0.0.1')

            # Real login probes append history. Preserve every original event
            # and reject unexpected new events or sequence changes.
            from fixtures.volume_recovery import VolumeRecoveryChecks
            from test_volume_recovery import FUNCTIONAL_AUDIT
            driver = VolumeRecoveryChecks()
            def facts():
                with closing(connect()) as db:
                    return {
                        'history': [list(row) for row in db.execute('SELECT id,record_json FROM inventory_change_history ORDER BY id')],
                        'sequences': [list(row) for row in db.execute('SELECT name,seq FROM sqlite_sequence ORDER BY rowid')],
                        'features': [list(row) for row in db.execute('SELECT feature,enabled FROM organisation_features ORDER BY feature')],
                    }
            before = facts()
            with closing(connect()) as db:
                self.assertIsNone(login_session(db, 'disabled', fixture['PASSWORD'],
                                               mfa_code=code_at(fixture['SECRET'], time.time())))
                for name, mfa in (('restore-owner', True), ('reader-enrolled', True), ('editor', True),
                                  ('staff', False), ('staff-voluntary', True)):
                    token = login_session(db, name, fixture['PASSWORD'],
                                          mfa_code=code_at(fixture['SECRET'], time.time()) if mfa else None)
                    self.assertTrue(token)
                    logout_session(db, token)
            after = facts()
            driver.verify_probe_audit(before, after, FUNCTIONAL_AUDIT)
            from copy import deepcopy
            for defect in ('prefix', 'unexpected-event', 'target', 'sequence'):
                with self.subTest(defect=defect):
                    changed = deepcopy(after)
                    if defect == 'prefix':
                        changed['history'][0][1] = '{}'
                    elif defect == 'unexpected-event':
                        changed['history'].append(changed['history'][-1][:])
                    elif defect == 'target':
                        index = len(before['history'])
                        event = json.loads(changed['history'][index][1])
                        event['changes'][0]['targetAccount']['username'] = 'other'
                        changed['history'][index][1] = json.dumps(event)
                    else:
                        changed['sequences'][0][1] += 1
                    with self.assertRaises(AssertionError):
                        driver.verify_probe_audit(before, changed, FUNCTIONAL_AUDIT)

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
