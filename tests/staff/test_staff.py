"""Check directory records, linked personal details and employment safeguards."""
import json
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, hash_password
from backend.mfa import code_at
from backend.profiles import read_personal_details
from backend.role_policy import evaluate_role_policy
from backend.schema import initialise_database
from backend.sessions import login_session, session_account
from backend.staff_directory import (DuplicateStaffLoginUsername, StaleStaffEdit, list_directory,
    list_staff_department_choices, read_staff_member, save_department, save_staff_member)


class StaffTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        self.database.execute('INSERT INTO accounts(id,username,password_hash,mfa_secret,mfa_confirmed) VALUES(2,?,?,?,1)',
                              ('editor', hash_password('Fictional editor password'), secret))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Staff Members','edit')")
        self.database.commit()
        self.editor_token = login_session(self.database, 'editor', 'Fictional editor password', mfa_code=code_at(secret, time.time()))

    def test_reserved_logins_reject_combined_existing_and_login_only_saves(self):
        person = save_staff_member(self.database, self.owner, self.token,
                                   dict(firstName='Root', lastName='System'))
        before = list(self.database.iterdump())
        for name in ('root', 'admin', 'administrator', 'sudo', 'system', 'sysadmin',
                     'superuser', 'support', 'security', 'caffoot', 'caffoot-admin', 'caffoot-system'):
            login = dict(username='  ' + name.upper() + '  ', password='Fictional password')
            for staff_id, payload, login_only in [
                    (None, dict(firstName='Root', lastName='Admin', login=login), False),
                    (person['id'], dict(firstName='Changed', revision=person['revision'], login=login), False),
                    (person['id'], login, True)]:
                with self.subTest(name=name, staff_id=staff_id, login_only=login_only):
                    with self.assertRaisesRegex(ValueError, '^This name is reserved'):
                        save_staff_member(self.database, self.owner, self.token, payload,
                                          staff_id=staff_id, login_only=login_only)
                    self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(PermissionError):
            save_staff_member(self.database, 2, self.editor_token,
                              dict(firstName='Root', lastName='Admin', login=login))
        self.assertEqual(list(self.database.iterdump()), before)
        linked = save_staff_member(self.database, self.owner, self.token,
                                   dict(username='support.person', password='Fictional password'),
                                   staff_id=person['id'], login_only=True)
        self.database.execute("UPDATE accounts SET username='support' WHERE id=?", (linked['accountId'],))
        self.database.execute("UPDATE account_profiles SET display_name='Support' WHERE account_id=?", (linked['accountId'],))
        self.database.commit()
        linked = read_staff_member(self.database, self.owner, person['id'])
        saved = save_staff_member(self.database, self.owner, self.token,
                                  dict(jobTitle='Engineer', revision=linked['revision']), staff_id=person['id'])
        self.assertEqual(saved['username'], 'support')
        self.assertEqual(read_personal_details(self.database, saved['accountId'])['displayName'], 'Support')

    def test_audit_display_name_is_bounded_without_altering_the_directory(self):
        first, last = 'A' * 100, 'B' * 100
        person = save_staff_member(self.database, self.owner, self.token,
                                   dict(firstName=first, lastName=last))
        raw, = self.database.execute('SELECT record_json FROM inventory_change_history ORDER BY id DESC LIMIT 1').fetchone()
        subject = json.loads(raw)['changes'][0]['recordSubject']
        self.assertEqual(subject['id'], person['id'])
        self.assertEqual(subject['name'], first + ' ' + 'B' * 58 + '…')
        self.assertEqual((person['firstName'], person['lastName']), (first, last))

    def test_staff_creation_optional_login_and_atomic_duplicate_rejection(self):
        department = save_department(self.database, self.owner, self.token, {'name': 'Operations'})
        person = save_staff_member(self.database, self.owner, self.token,
                                  dict(firstName='Morgan', lastName='Reed', departmentId=department['id']))
        self.assertIsNone(person['accountId'])
        linked = save_staff_member(self.database, self.owner, self.token,
                    dict(username='morgan', password='Fictional staff password'), staff_id=person['id'], login_only=True)
        self.assertEqual(linked['id'], person['id'])
        self.assertFalse(evaluate_role_policy(self.database, linked['accountId']).permissions)
        self.assertEqual(read_personal_details(self.database, linked['accountId'])['firstName'], 'Morgan')
        before = list(self.database.iterdump())
        with self.assertRaises(DuplicateStaffLoginUsername):
            save_staff_member(self.database, self.owner, self.token,
                dict(firstName='Other', lastName='Person', login=dict(username='MORGAN', password='Another password')))
        self.assertEqual(list(self.database.iterdump()), before)
        visible = read_staff_member(self.database, 2, person['id'])
        self.assertNotIn('accountId', visible)
        self.assertNotIn('username', visible)
        self.assertEqual(list_directory(self.database, 2, 'Staff Members', query='morgan')[0]['id'], person['id'])
        with self.assertRaises(PermissionError):
            save_staff_member(self.database, 2, self.editor_token,
                dict(firstName='Other', lastName='Person', login=dict(username='other', password='Another password')))

    def test_stale_edits_shared_profile_conflicts_and_email_permissions(self):
        person = save_staff_member(self.database, self.owner, self.token,
            dict(firstName='Morgan', lastName='Reed', email='morgan@example.test',
                 login=dict(username='morgan', password='Fictional staff password')))
        changed = save_staff_member(self.database, self.owner, self.token,
                                   dict(jobTitle='Engineer', revision=person['revision']), staff_id=person['id'])
        before = list(self.database.iterdump())
        with self.assertRaises(StaleStaffEdit):
            save_staff_member(self.database, self.owner, self.token,
                              dict(jobTitle='Old form', revision=person['revision']), staff_id=person['id'])
        self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(PermissionError):
            save_staff_member(self.database, 2, self.editor_token,
                              dict(email='changed@example.test', revision=changed['revision']), staff_id=person['id'])
        # A historical disagreement needs an explicit administrator choice, never a silent overwrite.
        self.database.execute('UPDATE account_profiles SET first_name=? WHERE account_id=?', ('Account name', person['accountId']))
        self.database.commit()
        current = read_staff_member(self.database, self.owner, person['id'])
        self.assertEqual(current['profileConflicts']['firstName'], {'staff': 'Morgan', 'account': 'Account name'})
        with self.assertRaises(ValueError):
            save_staff_member(self.database, self.owner, self.token,
                              dict(firstName='Replacement', revision=current['revision']), staff_id=person['id'])
        saved = save_staff_member(self.database, self.owner, self.token,
                                 dict(resolveProfile={'firstName': 'account'}, revision=current['revision']), staff_id=person['id'])
        self.assertEqual(saved['firstName'], 'Account name')
        self.assertEqual(read_personal_details(self.database, person['accountId'])['firstName'], 'Account name')

    def test_offboarding_revokes_login_and_reactivation_keeps_it_disabled(self):
        person = save_staff_member(self.database, self.owner, self.token,
            dict(firstName='Morgan', lastName='Reed', login=dict(username='morgan', password='Fictional staff password')))
        token = login_session(self.database, 'morgan', 'Fictional staff password')
        changed = save_staff_member(self.database, self.owner, self.token,
                                   dict(active=False, revision=person['revision']), staff_id=person['id'])
        self.assertIsNone(session_account(self.database, token))
        self.assertEqual(self.database.execute('SELECT active FROM accounts WHERE id=?', (person['accountId'],)).fetchone()[0], 0)
        save_staff_member(self.database, self.owner, self.token,
                          dict(active=True, revision=changed['revision']), staff_id=person['id'])
        self.assertIsNone(login_session(self.database, 'morgan', 'Fictional staff password'))
        own = list_directory(self.database, self.owner, 'Staff Members', query='owner')[0]
        with self.assertRaises(ValueError):
            save_staff_member(self.database, self.owner, self.token,
                              dict(active=False, revision=own['revision']), staff_id=own['id'])
        self.assertEqual(session_account(self.database, self.token), self.owner)

    def test_validation_and_limited_department_choices(self):
        for payload in [dict(firstName='', lastName='Reed'), dict(firstName='Morgan', lastName=''),
                        dict(firstName='Morgan', lastName='Reed', email='invalid'),
                        dict(firstName='Morgan', lastName='Reed', active=1)]:
            before = list(self.database.iterdump())
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                save_staff_member(self.database, self.owner, self.token, payload)
            self.assertEqual(list(self.database.iterdump()), before)
        active = save_department(self.database, self.owner, self.token, {'name': 'Active'})
        save_department(self.database, self.owner, self.token, {'name': 'Archived', 'archived': True})
        self.assertEqual([item['id'] for item in list_staff_department_choices(self.database, 2)], [active['id']])
        with self.assertRaises(PermissionError):
            read_staff_member(self.database, 999, 'unknown')
