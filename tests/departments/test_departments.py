"""Check Department maintenance and preservation of membership history."""
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.staff_directory import list_directory, read_department, save_department, save_staff_member


class DepartmentTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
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
            save_department(self.database, self.owner, self.token, {}, department_id=identity, delete=True)
        save_department(self.database, self.owner, self.token, {'archived': True}, department_id=identity)
        self.assertTrue(read_department(self.database, self.owner, identity)['archived'])
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save_staff_member(self.database, self.owner, self.token,
                               dict(firstName='Other', lastName='Person', departmentId=identity))
        self.assertEqual(list(self.database.iterdump()), before)
        save_department(self.database, self.owner, self.token, {'archived': False, 'name': 'Facilities'}, department_id=identity)
        self.assertEqual(list_directory(self.database, self.owner, 'Departments', query='Facilities')[0]['id'], identity)
        unused = save_department(self.database, self.owner, self.token, {'name': 'Unused'})
        self.assertEqual(save_department(self.database, self.owner, self.token, {},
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
