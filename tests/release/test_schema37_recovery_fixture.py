"""Verify populated Batch 2 recovery preparation without claiming container recovery."""
from contextlib import closing, redirect_stdout
import io
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.device_duplication import duplicate_devices
from backend.device_inventory_views import read_inventory_views
from backend.inventory import reconstruct_inventory
from backend.mfa import code_at
from backend.permissions import create_user
from backend.schema import initialise_database
from backend.sessions import login_session, logout_session
from fixtures.enabled_inventory import enable_inventory_features
from fixtures.schema36_recovery import batch1_recovery_view, seed_batch1_recovery
from fixtures.schema37_recovery import batch2_recovery_rows, batch2_replay_facts, seed_final_with_batch2


class Schema37RecoveryFixtureTests(unittest.TestCase):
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
