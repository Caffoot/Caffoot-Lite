"""Check reviewed role changes, account controls and private personal profiles."""
import base64
import sqlite3
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from pathlib import Path
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at
from backend.permissions import can_access, create_user, delete_user, reset_user_password, set_account_active, set_administrator
from backend.profiles import (StaleProfileEdit, read_profile, read_profile_photo, remove_profile_photo,
                              save_profile, save_profile_photo)
from backend.role_policy import evaluate_role_policy
from backend.roles import account_access_details, confirm_role_change, preview_role_change, role_catalogue
from backend.schema import initialise_database
from backend.sessions import login_session, session_account
from enabled_inventory import enable_inventory_features


class UsersAndPermissionsTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.database.execute('PRAGMA foreign_keys=ON')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, self.secret = bootstrap_first_admin(self.database, 'owner', 'Fictional owner password')
        confirm_admin_mfa(self.database, self.owner, code_at(self.secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional owner password', mfa_code=code_at(self.secret, time.time()))
        self.user = create_user(self.database, self.owner, 'reader', 'Fictional reader password',
            dict(firstName='Morgan', lastName='Reed', displayName='Morgan', email='morgan@example.test'))

    def test_reserved_usernames_and_initial_profiles_are_atomic(self):
        names = ('root', 'admin', 'administrator', 'sudo', 'system', 'sysadmin',
                 'superuser', 'support', 'security', 'caffoot', 'caffoot-admin', 'caffoot-system')
        before = list(self.database.iterdump())
        for name in names:
            for candidate in (name, name.upper(), '  ' + name.title() + '  '):
                with self.subTest(name=candidate):
                    with self.assertRaisesRegex(ValueError, '^This name is reserved'):
                        create_user(self.database, self.owner, candidate, 'Fictional password')
                    with self.assertRaisesRegex(ValueError, '^This name is reserved'):
                        create_user(self.database, self.owner, 'new-person', 'Fictional password',
                                    dict(firstName='Root', lastName='Admin', displayName=candidate, email=''))
                    self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(PermissionError):
            create_user(self.database, self.user, 'admin', 'Fictional password')
        self.assertEqual(list(self.database.iterdump()), before)
        for name in ('admin-team', 'support.person', 'caffoot admin', 'sys admin', 'rooted', 'admin_'):
            user = create_user(self.database, self.owner, name, 'Fictional password',
                               dict(firstName='Root', lastName='Admin', displayName='', email=''))
            self.assertEqual(read_profile(self.database, user)['displayName'], '')

    def test_reserved_profile_changes_preserve_legacy_values_and_history(self):
        from backend.profiles import reconcile_saved_staff_profiles
        names = ('root', 'admin', 'administrator', 'sudo', 'system', 'sysadmin',
                 'superuser', 'support', 'security', 'caffoot', 'caffoot-admin', 'caffoot-system')
        for actor in (self.owner, self.user):
            profile = read_profile(self.database, actor, self.user)
            fields = {key: profile[key] for key in ('firstName', 'lastName', 'displayName', 'email', 'revision')}
            before = list(self.database.iterdump())
            for name in names:
                for candidate in (name, name.upper(), '  ' + name.title() + '  '):
                    with self.subTest(actor=actor, name=candidate), self.assertRaisesRegex(ValueError, '^This name is reserved'):
                        save_profile(self.database, actor, dict(fields, firstName='Changed', displayName=candidate), self.user)
                    self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(PermissionError):
            save_profile(self.database, self.user, dict(fields, displayName='admin'), self.owner)
        # A historical reserved display name may stay, including normal field trimming.
        self.database.execute("UPDATE account_profiles SET display_name='Admin' WHERE account_id=?", (self.user,))
        self.database.commit()
        history = self.database.execute('SELECT * FROM inventory_change_history').fetchall()
        before = list(self.database.iterdump())
        reconcile_saved_staff_profiles(self.database)
        self.assertEqual(list(self.database.iterdump()), before)
        for actor in (self.user, self.owner):
            profile = read_profile(self.database, actor, self.user)
            fields = {key: profile[key] for key in ('firstName', 'lastName', 'displayName', 'email', 'revision')}
            saved = save_profile(self.database, actor, dict(fields, firstName='Root', lastName='System',
                                 displayName='  Admin  ', email='updated@example.test'), self.user)
            self.assertEqual(saved['displayName'], 'Admin')
            self.assertEqual(saved['firstName'], 'Root')
            before = list(self.database.iterdump())
            with self.assertRaisesRegex(ValueError, '^This name is reserved'):
                save_profile(self.database, actor, dict(fields, revision=saved['revision'], displayName='ADMIN'), self.user)
            with self.assertRaises(StaleProfileEdit):
                save_profile(self.database, actor, dict(fields, revision='0' * 64, displayName='root'), self.user)
            self.assertEqual(list(self.database.iterdump()), before)
        self.assertEqual(self.database.execute('SELECT * FROM inventory_change_history ORDER BY id LIMIT ?',
                         (len(history),)).fetchall(), history)
        fields['revision'] = saved['revision']
        for name in ('admin-team', ''):
            saved = save_profile(self.database, self.user, dict(fields, displayName=name), self.user)
            fields['revision'] = saved['revision']
            self.assertEqual(saved['displayName'], name)

    def test_observations_preserve_role_confirmation_but_current_sessions_do_not(self):
        from backend.audit_events import record_credential_observation
        from backend.sessions import logout_session
        action = dict(type='override.set', userId=self.user, section='Devices', level='read')
        preview = preview_role_change(self.database, self.owner, self.token, action)
        record_credential_observation(self.database, 'password_change_failed', actor_id=self.owner, subject_id=self.owner)
        # Sign in and end only the new session: the original security state remains.
        temporary = login_session(self.database, 'owner', 'Fictional owner password',
                                  mfa_code=code_at(self.secret, time.time()))
        logout_session(self.database, temporary)
        result = confirm_role_change(self.database, self.owner, self.token, action, preview['proof'])
        self.assertEqual(result['status'], 'updated')
        self.assertEqual(confirm_role_change(self.database, self.owner, self.token, action, preview['proof'])['status'], 'confirmation required')
        action = dict(type='override.set', userId=self.user, section='Devices', level='edit')
        preview = preview_role_change(self.database, self.owner, self.token, action)
        login_session(self.database, 'owner', 'Fictional owner password', mfa_code=code_at(self.secret, time.time()))
        self.assertEqual(confirm_role_change(self.database, self.owner, self.token, action, preview['proof'])['status'], 'confirmation required')

    def confirm(self, action):
        before = list(self.database.iterdump())
        preview = preview_role_change(self.database, self.owner, self.token, action)
        self.assertEqual(list(self.database.iterdump()), before)
        result = confirm_role_change(self.database, self.owner, self.token, action, preview['proof'])
        self.assertEqual(result['status'], 'updated')
        return result

    def test_inherited_grants_individual_choices_and_session_revocation(self):
        token = login_session(self.database, 'reader', 'Fictional reader password')
        self.assertFalse(can_access(self.database, self.user, 'Devices'))
        self.confirm(dict(type='role.create', roleKey='inventory_reader', name='Inventory Reader', grants={'Devices': 'read', 'IPAM': 'edit'}))
        role = next(item for item in role_catalogue(self.database) if item['roleKey'] == 'inventory_reader')
        action = dict(type='membership.assign', roleId=role['id'], userId=self.user)
        result = self.confirm(action)
        self.assertEqual(result['impact']['revokedSessionCount'], 1)
        self.assertIsNone(session_account(self.database, token))
        self.assertTrue(evaluate_role_policy(self.database, self.user).requires_mfa)
        self.assertFalse(can_access(self.database, self.user, 'Devices'))
        self.database.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?', (self.secret, self.user))
        self.database.commit()
        self.assertTrue(can_access(self.database, self.user, 'Devices'))
        self.assertFalse(can_access(self.database, self.user, 'Devices', edit=True))
        self.confirm(dict(type='override.set', userId=self.user, section='Devices', level='edit'))
        self.assertTrue(can_access(self.database, self.user, 'Devices', edit=True))
        self.confirm(dict(type='override.set', userId=self.user, section='Devices', level='deny'))
        details = account_access_details(self.database, self.user)['sections']['Devices']
        self.assertEqual((details['inherited'], details['override'], details['effective']), ('read', 'deny', None))
        self.confirm(dict(type='override.set', userId=self.user, section='Devices', level=None))
        self.assertTrue(can_access(self.database, self.user, 'Devices'))
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
        self.database.commit()
        self.assertFalse(can_access(self.database, self.user, 'Devices'))
        self.assertEqual(account_access_details(self.database, self.user)['sections']['Devices']['effective'], 'read')
        self.confirm(dict(type='role.update', roleId=role['id'], name=role['name'], enabled=False, grants=role['grants']))
        self.assertIn(role['id'], [item['id'] for item in account_access_details(self.database, self.user)['roles']])
        self.confirm(dict(type='membership.remove', roleId=role['id'], userId=self.user))
        self.confirm(dict(type='role.delete', roleId=role['id']))
        self.assertNotIn(role['id'], [item['id'] for item in role_catalogue(self.database)])

    def test_confirmation_tampering_expiry_and_changed_target_state(self):
        action = dict(type='override.set', userId=self.user, section='Devices', level='read')
        preview = preview_role_change(self.database, self.owner, self.token, action)
        before = list(self.database.iterdump())
        for proof in [None, dict(preview['proof'], signature='0' * 64), dict(preview['proof'], action=dict(action, level='edit'))]:
            self.assertEqual(confirm_role_change(self.database, self.owner, self.token, action, proof)['status'], 'confirmation required')
            self.assertEqual(list(self.database.iterdump()), before)
        expired = confirm_role_change(self.database, self.owner, self.token, action, preview['proof'],
                                     now=preview['proof']['expiresAt'] + 1)
        self.assertEqual(expired['status'], 'confirmation required')
        set_account_active(self.database, self.owner, self.user, False)
        set_account_active(self.database, self.owner, self.user, True)
        # Returning to the old visible values cannot revive an earlier confirmation.
        self.assertEqual(confirm_role_change(self.database, self.owner, self.token, action, preview['proof'])['status'], 'confirmation required')
        baseline = next(item for item in role_catalogue(self.database) if item['roleKey'] == 'staff_member')
        for candidate in [dict(type='role.delete', roleId=baseline['id']),
                          dict(type='membership.remove', roleId=baseline['id'], userId=self.user),
                          dict(type='role.create', roleKey='bad-key', name='Bad', grants={}),
                          dict(type='override.set', userId=self.user, section='Unknown', level='edit')]:
            with self.subTest(action=candidate), self.assertRaises(ValueError):
                preview_role_change(self.database, self.owner, self.token, candidate)
        with self.assertRaises(PermissionError):
            preview_role_change(self.database, self.user, self.token, action)

    def test_administrator_and_password_reset_safeguards(self):
        for operation, arguments in [(set_account_active, (False,)), (set_administrator, (False,)), (delete_user, ())]:
            before = list(self.database.iterdump())
            with self.subTest(operation=operation.__name__), self.assertRaises(ValueError):
                operation(self.database, self.owner, self.owner, *arguments)
            self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(ValueError):
            set_administrator(self.database, self.owner, self.user, True, session_token=self.token)
        self.database.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?', (self.secret, self.user))
        self.database.execute('UPDATE account_profiles SET email_verified=1 WHERE account_id=?', (self.user,))
        self.database.commit()
        set_administrator(self.database, self.owner, self.user, True, session_token=self.token)
        self.assertTrue(evaluate_role_policy(self.database, self.user).is_admin)
        with self.assertRaises(PermissionError):
            reset_user_password(self.database, self.owner, self.token, self.user, 'Reset password', 'Reset password')
        set_administrator(self.database, self.owner, self.user, False, session_token=self.token)
        token = login_session(self.database, 'reader', 'Fictional reader password', mfa_code=code_at(self.secret, time.time()))
        reset_user_password(self.database, self.owner, self.token, self.user, 'Reset password', 'Reset password')
        self.assertIsNone(session_account(self.database, token))
        self.assertEqual(self.database.execute('SELECT must_change_password FROM accounts WHERE id=?', (self.user,)).fetchone()[0], 1)
        with self.assertRaises(ValueError):
            set_administrator(self.database, self.owner, self.user, True, session_token=self.token)
        delete_user(self.database, self.owner, self.user)
        self.assertIsNotNone(self.database.execute('SELECT id FROM staff_members WHERE first_name=? AND account_id IS NULL', ('Morgan',)).fetchone())

    def test_profile_revisions_shared_values_and_private_photo(self):
        profile = read_profile(self.database, self.user)
        details = {key: profile[key] for key in ('firstName', 'lastName', 'displayName', 'email')}
        saved = save_profile(self.database, self.user, dict(details, revision=profile['revision'], displayName='Preferred name'))
        self.assertEqual(saved['displayName'], 'Preferred name')
        with self.assertRaises(StaleProfileEdit):
            save_profile(self.database, self.user, dict(details, revision=profile['revision'], displayName='Old form'))
        with self.assertRaises(PermissionError):
            read_profile(self.database, self.user, self.owner)
        image = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9XQAAAAASUVORK5CYII=')
        save_profile_photo(self.database, self.user, 'image/png', image)
        self.assertEqual(read_profile_photo(self.database, self.user), ('image/png', image))
        with self.assertRaises(PermissionError):
            read_profile_photo(self.database, self.user, self.owner)
        with self.assertRaises(ValueError):
            save_profile_photo(self.database, self.user, 'image/svg+xml', b'<svg/>')
        remove_profile_photo(self.database, self.user)
        self.assertEqual(read_profile_photo(self.database, self.user), (None, None))


class RoleConcurrencyTests(unittest.TestCase):
    """Check the protections that depend on separate database writers."""

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / 'roles.sqlite3'
        with self.connect() as database:
            initialise_database(database)
            self.owner, secret = bootstrap_first_admin(database, 'owner', 'Fictional owner password')
            confirm_admin_mfa(database, self.owner, code_at(secret, 59), timestamp=59)
            self.token = login_session(database, 'owner', 'Fictional owner password',
                                       mfa_code=code_at(secret, 59), now=59)
            self.user = create_user(database, self.owner, 'reader', 'Fictional reader password')
            self.role = database.execute("INSERT INTO roles(role_key,name) VALUES('readers','Readers')").lastrowid
            database.execute("INSERT INTO role_grants VALUES(?, 'Devices', 'read')", (self.role,))

    @contextmanager
    def connect(self):
        with closing(sqlite3.connect(self.path, timeout=5)) as database, database:
            database.execute('PRAGMA foreign_keys=ON')
            yield database

    def preview(self, action):
        with self.connect() as database:
            return preview_role_change(database, self.owner, self.token, action, now=60)

    def membership_action(self):
        return dict(type='membership.assign', userId=self.user, roleId=self.role)

    def confirm_while_writer_is_busy(self, action, change, *, now=61):
        # Hold the write lock until the confirmation reaches its own transaction.
        preview = self.preview(action)
        attempted = threading.Event()

        def confirm():
            with self.connect() as database:
                database.set_trace_callback(lambda query: attempted.set() if query == 'BEGIN IMMEDIATE' else None)
                return confirm_role_change(database, self.owner, self.token, action, preview['proof'], now=now)

        with ThreadPoolExecutor(max_workers=1) as pool:
            with self.connect() as writer:
                writer.execute('BEGIN IMMEDIATE')
                result = pool.submit(confirm)
                self.assertTrue(attempted.wait(3))
                self.assertFalse(result.done())
                change(writer)
            # The competing change is committed before the confirmation can proceed.
            return result.result(timeout=5)

    def assert_membership_not_saved(self):
        with self.connect() as database:
            self.assertFalse(database.execute('SELECT 1 FROM account_roles WHERE role_id=?', (self.role,)).fetchone())

    def test_parallel_confirmations_save_membership_and_history_once(self):
        action = self.membership_action()
        previews = [self.preview(action), self.preview(action)]
        barrier = threading.Barrier(2)

        def confirm(preview):
            with self.connect() as database:
                barrier.wait(timeout=5)
                return confirm_role_change(database, self.owner, self.token, action, preview['proof'], now=61)

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(confirm, previews))
        self.assertEqual(sorted(result['status'] for result in results), ['confirmation required', 'updated'])
        with self.connect() as database:
            self.assertEqual(database.execute('SELECT count(*) FROM account_roles WHERE role_id=?',
                                              (self.role,)).fetchone()[0], 1)
            self.assertEqual(database.execute(
                "SELECT count(*) FROM inventory_change_history WHERE json_extract(record_json,'$.confirmationId') IS NOT NULL"
            ).fetchone()[0], 1)

    def test_waiting_confirmation_rechecks_changed_permissions_and_account(self):
        action = dict(type='role.update', roleId=self.role, name='Readers', enabled=False, grants={'Devices': 'read'})
        for sql, parameters in [
            ("UPDATE role_grants SET level='edit' WHERE role_id=?", (self.role,)),
            ("INSERT INTO account_permission_overrides VALUES(?, 'Devices', 'deny')", (self.user,)),
            ('DELETE FROM account_roles WHERE account_id=? AND role_id=?', (self.user, self.role)),
            ('UPDATE accounts SET active=0 WHERE id=?', (self.user,)),
        ]:
            with self.subTest(sql=sql):
                with self.connect() as database:
                    database.execute('INSERT OR IGNORE INTO account_roles VALUES(?,?)', (self.user, self.role))
                result = self.confirm_while_writer_is_busy(action, lambda writer: writer.execute(sql, parameters))
                self.assertEqual(result['status'], 'confirmation required')
                self.assertTrue(result['preview']['available'])
                with self.connect() as database:
                    self.assertEqual(database.execute('SELECT enabled FROM roles WHERE id=?',
                                                      (self.role,)).fetchone()[0], 1)

    def test_waiting_confirmation_rejects_revoked_administrator_session(self):
        with self.assertRaises(PermissionError):
            self.confirm_while_writer_is_busy(
                self.membership_action(),
                lambda writer: writer.execute('DELETE FROM account_sessions WHERE account_id=?', (self.owner,)))
        self.assert_membership_not_saved()

    def test_waiting_for_writer_does_not_extend_confirmation_expiry(self):
        clock = [60]

        def expire_confirmation(writer):
            clock[0] = 400

        with patch('backend.roles.time.time', side_effect=lambda: clock[0]):
            result = self.confirm_while_writer_is_busy(self.membership_action(), expire_confirmation, now=None)
        self.assertEqual(result['status'], 'confirmation required')
        self.assert_membership_not_saved()
