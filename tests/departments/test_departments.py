"""Check Department maintenance and preservation of membership history."""
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, hash_password
from backend.mfa import code_at
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.staff_directory import (list_directory, read_department, save_department, save_staff_member,
                                     StaleDepartmentEdit)


class DepartmentTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        self.secret = secret
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))

    def test_department_lifecycle_and_historical_membership(self):
        department = save_department(self.database, self.owner, self.token, {'name': ' Operations '})
        identity = department['id']
        self.assertEqual(read_department(self.database, self.owner, identity)['name'], 'Operations')
        person = save_staff_member(self.database, self.owner, self.token,
                    dict(firstName='Morgan', lastName='Reed', departmentId=identity))
        self.assertFalse(read_department(self.database, self.owner, identity)['canDelete'])
        save_staff_member(self.database, self.owner, self.token,
                          dict(departmentId=None, revision=person['revision']), staff_id=person['id'])
        # Moving the last person away must not allow removal of their historical Department.
        with self.assertRaises(FileExistsError):
            save_department(self.database, self.owner, self.token, {'revision': department['revision']}, department_id=identity, delete=True)
        archived = save_department(self.database, self.owner, self.token, {'archived': True, 'revision': department['revision']}, department_id=identity)
        self.assertTrue(read_department(self.database, self.owner, identity)['archived'])
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save_staff_member(self.database, self.owner, self.token,
                               dict(firstName='Other', lastName='Person', departmentId=identity))
        self.assertEqual(list(self.database.iterdump()), before)
        save_department(self.database, self.owner, self.token, {'archived': False, 'name': 'Facilities', 'revision': archived['revision']}, department_id=identity)
        self.assertEqual(list_directory(self.database, self.owner, 'Departments', query='Facilities')[0]['id'], identity)
        unused = save_department(self.database, self.owner, self.token, {'name': 'Unused'})
        self.assertEqual(save_department(self.database, self.owner, self.token, {'revision': unused['revision']},
                         department_id=unused['id'], delete=True), {'id': unused['id'], 'deleted': True})
        self.assertEqual(len(list_directory(self.database, self.owner, 'Departments')), 1)

    def test_department_validation_and_authorisation(self):
        # Reject malformed writes atomically and check rights before revealing saved names.
        for payload in [{'name': ''}, {'name': 'x' * 121}, {'name': 'Bad\nname'},
                        {'name': 'Valid', 'archived': 1}, {'name': 'Valid', 'extra': True}]:
            before = list(self.database.iterdump())
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                save_department(self.database, self.owner, self.token, payload)
            self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(PermissionError):
            save_department(self.database, self.owner, '0' * 64, {'name': 'Forbidden'})
        with self.assertRaises(PermissionError):
            read_department(self.database, 999, 'missing')
        for options in [dict(limit=0), dict(limit=True), dict(offset=-1), dict(query='x' * 101)]:
            with self.assertRaises(ValueError):
                list_directory(self.database, self.owner, 'Departments', **options)
        save_department(self.database, self.owner, self.token, {'name': '100% Operations'})
        save_department(self.database, self.owner, self.token, {'name': '1000 Operations'})
        self.assertEqual(len(list_directory(self.database, self.owner, 'Departments', query='%')), 1)

    def test_stale_department_rename_archive_reactivate_and_delete(self):
        """Every stale action refuses the write and leaves the entire database unchanged."""
        save = lambda payload, **options: save_department(self.database, self.owner, self.token, payload, **options)
        original = save({'name': 'Operations'})
        identity = original['id']
        self.assertEqual(read_department(self.database, self.owner, identity)['revision'], original['revision'])
        # Unrelated changes do not invalidate this Department.
        save({'name': 'Elsewhere'})
        self.assertEqual(read_department(self.database, self.owner, identity)['revision'], original['revision'])
        renamed = save({'name': 'Facilities', 'revision': original['revision']}, department_id=identity)
        self.assertNotEqual(renamed['revision'], original['revision'])
        for payload, delete in [({'name': 'Stale name'}, False), ({'archived': True}, False), ({}, True)]:
            before = list(self.database.iterdump())
            with self.subTest(payload=payload, delete=delete), self.assertRaises(StaleDepartmentEdit):
                save({**payload, 'revision': original['revision']}, department_id=identity, delete=delete)
            self.assertEqual(list(self.database.iterdump()), before)
        archived = save({'archived': True, 'revision': renamed['revision']}, department_id=identity)
        changed = save({'name': 'Renamed while archived', 'revision': archived['revision']}, department_id=identity)
        before = list(self.database.iterdump())
        with self.assertRaises(StaleDepartmentEdit):
            save({'archived': False, 'revision': archived['revision']}, department_id=identity)
        self.assertEqual(list(self.database.iterdump()), before)
        # Changing back to identical values is still a newer review.
        restored = save({'name': 'Operations', 'archived': False, 'revision': changed['revision']}, department_id=identity)
        self.assertNotEqual(restored['revision'], original['revision'])
        before = list(self.database.iterdump())
        with self.assertRaises(StaleDepartmentEdit):
            save({'revision': original['revision']}, department_id=identity, delete=True)
        self.assertEqual(list(self.database.iterdump()), before)
        self.assertEqual(save({'revision': restored['revision']}, department_id=identity, delete=True),
                         {'id': identity, 'deleted': True})

    def test_department_revision_required_and_authorisation_preserved(self):
        original = save_department(self.database, self.owner, self.token, {'name': 'Operations'})
        identity = original['id']
        for revision in [None, '', 1, 'x' * 64, 'a' * 63]:
            for payload, delete in [({'name': 'Changed'}, False), ({'archived': True}, False), ({}, True)]:
                before = list(self.database.iterdump())
                fields = payload if revision is None else {**payload, 'revision': revision}
                with self.subTest(fields=fields, delete=delete), self.assertRaises(ValueError):
                    save_department(self.database, self.owner, self.token, fields, department_id=identity, delete=delete)
                self.assertEqual(list(self.database.iterdump()), before)
        before = list(self.database.iterdump())
        with self.assertRaises(ValueError):
            save_department(self.database, self.owner, self.token, {'name': 'New', 'revision': original['revision']})
        with self.assertRaises(PermissionError):
            save_department(self.database, self.owner, '0' * 64, {'revision': original['revision']}, department_id=identity, delete=True)
        self.assertEqual(list(self.database.iterdump()), before)
        self.database.execute('INSERT INTO accounts(id,username,password_hash,mfa_secret,mfa_confirmed) VALUES(2,?,?,?,1)',
                              ('reader', hash_password('Fictional reader password'), self.secret))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Departments','read')")
        self.database.commit()
        reader = login_session(self.database, 'reader', 'Fictional reader password', mfa_code=code_at(self.secret, time.time()))
        self.assertEqual(read_department(self.database, 2, identity)['revision'], original['revision'])
        before = list(self.database.iterdump())
        for payload, delete in [({'name': 'Forbidden'}, False), ({'archived': True}, False), ({}, True)]:
            with self.assertRaises(PermissionError):
                save_department(self.database, 2, reader, {**payload,'revision': original['revision']},
                                department_id=identity, delete=delete)
            self.assertEqual(list(self.database.iterdump()), before)
        # An association added after review still wins over an otherwise current revision.
        save_staff_member(self.database, self.owner, self.token,
                          dict(firstName='Taylor', lastName='Jones', departmentId=identity))
        self.assertEqual(read_department(self.database, self.owner, identity)['revision'], original['revision'])
        before = list(self.database.iterdump())
        with self.assertRaisesRegex(FileExistsError, 'current or historical associations'):
            save_department(self.database, self.owner, self.token, {'revision': original['revision']}, department_id=identity, delete=True)
        self.assertEqual(list(self.database.iterdump()), before)
