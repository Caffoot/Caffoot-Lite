"""Check directory records, linked personal details and employment safeguards."""
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, hash_password
from backend.mfa import code_at
from backend.profiles import read_personal_details, read_profile, save_profile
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
