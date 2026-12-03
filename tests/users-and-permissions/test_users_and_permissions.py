"""Check reviewed role changes, account controls and private personal profiles."""
import base64
import sqlite3
import time
import unittest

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
