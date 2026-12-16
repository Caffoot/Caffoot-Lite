"""First-run choices must be atomic, durable and restricted to live administrators."""
import json
import sqlite3
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.feature_settings import FEATURES, read_onboarding_settings, save_onboarding_settings, unique_feature_fields
from backend.mfa import code_at
from backend.schema import initialise_database
from backend.sessions import login_session


class OnboardingTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        initialise_database(self.db)
        self.admin, secret = bootstrap_first_admin(self.db, 'setup-owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.admin, code_at(secret, time.time()))
        self.token = login_session(self.db, 'setup-owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        self.off = dict.fromkeys(FEATURES, False)

    def payload(self, **choices):
        return {'expectedFeatures': self.off.copy(), 'features': dict(self.off, **choices)}

    def test_all_off_and_mixed_choices_complete_once_and_survive_restart(self):
        self.assertEqual(read_onboarding_settings(self.db, self.admin), {'complete': False, 'features': self.off})
        result = save_onboarding_settings(self.db, self.admin, self.token, self.payload(devices=True, suppliers=True))
        self.assertTrue(result['complete'])
        self.assertEqual(result['features'], dict(self.off, devices=True, suppliers=True))
        events = self.db.execute("SELECT record_json FROM inventory_change_history WHERE json_extract(record_json,'$.changes[0].kind')='Settings'").fetchall()
        self.assertEqual(len(events), 3)
        self.assertTrue(all(json.loads(row[0])['actorId'] == self.admin for row in events))
        before = list(self.db.iterdump())
        with self.assertRaises(FileExistsError):
            save_onboarding_settings(self.db, self.admin, self.token, self.payload())
        self.assertEqual(list(self.db.iterdump()), before)
        with tempfile.TemporaryDirectory() as folder, closing(sqlite3.connect(Path(folder) / 'restored.sqlite3')) as restored:
            self.db.backup(restored)
            initialise_database(restored)
            self.assertEqual(read_onboarding_settings(restored, self.admin), result)
        with self.db:
            self.db.execute('UPDATE organisation_onboarding SET complete=0')
            self.db.execute('UPDATE organisation_features SET enabled=0')
        self.assertTrue(save_onboarding_settings(self.db, self.admin, self.token, self.payload())['complete'])

    def test_invalid_stale_and_duplicate_payloads_do_not_write(self):
        for payload in ({}, {'features': self.off}, self.payload(devices=1),
                        dict(self.payload(), extra=True), self.payload(unknown=True),
                        {'features': self.off, 'expectedFeatures': dict(self.off, devices=True)}):
            before = list(self.db.iterdump())
            with self.assertRaises((ValueError, FileExistsError)):
                save_onboarding_settings(self.db, self.admin, self.token, payload)
            self.assertEqual(list(self.db.iterdump()), before)
        with self.assertRaises(ValueError):
            json.loads('{"features":{"devices":false,"devices":true}}', object_pairs_hook=unique_feature_fields)

    def test_audit_failure_rolls_back_all_choices_and_completion(self):
        before = list(self.db.iterdump())
        with patch('backend.feature_settings.record_actor_event', side_effect=RuntimeError('Fictional audit failure')):
            with self.assertRaises(RuntimeError):
                save_onboarding_settings(self.db, self.admin, self.token, self.payload(devices=True))
        self.assertEqual(list(self.db.iterdump()), before)

    def test_waiting_writers_recheck_session_admin_and_stale_state(self):
        changes = ('DELETE FROM account_sessions', 'UPDATE accounts SET is_admin=0',
                   'UPDATE accounts SET mfa_confirmed=0',
                   'UPDATE organisation_onboarding SET complete=1',
                   "UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
        with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(max_workers=1) as pool:
            for index, sql in enumerate(changes):
                with self.subTest(sql=sql), closing(sqlite3.connect(Path(folder) / str(index))) as writer:
                    self.db.backup(writer)
                    waiting = threading.Event()
                    def save():
                        with closing(sqlite3.connect(Path(folder) / str(index), timeout=8)) as reader:
                            reader.set_trace_callback(lambda query: waiting.set() if query == 'BEGIN IMMEDIATE' else None)
                            return save_onboarding_settings(reader, self.admin, self.token, self.payload())
                    writer.execute('BEGIN IMMEDIATE')
                    writer.execute(sql)
                    before = list(writer.iterdump())
                    future = pool.submit(save)
                    try:
                        self.assertTrue(waiting.wait(5))
                    finally:
                        writer.commit()
                    with self.assertRaises((PermissionError, FileExistsError)):
                        future.result(timeout=10)
                    self.assertEqual(list(writer.iterdump()), before)
