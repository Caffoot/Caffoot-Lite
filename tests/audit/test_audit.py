"""Check who can read saved history and which details it may contain."""
import http.client
import json
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from backend.http_security import session_cookie

from backend.audit_events import audit_subject, record_actor_event, safe_device_differences, safe_inventory_differences
from backend.history_permissions import visible_change_history
from backend.roles import confirm_role_change, preview_role_change
from backend.schema import initialise_database
from backend.server import Handler
from backend.sessions import _digest
from enabled_inventory import enable_inventory_features


class AuditTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.database.executemany(
            'INSERT INTO accounts(id,username,password_hash,is_admin,mfa_secret,mfa_confirmed) VALUES(?,?,?,?,?,1)',
            [(1, 'owner', 'unused', 1, 'unused'), (2, 'reader', 'unused', 0, 'unused')])
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','read')")
        self.database.commit()

    def test_event_attribution_and_permission_projection(self):
        # A mixed event must never reveal another section's records or private values.
        event = dict(at='2026-12-03T10:00:00Z', reason='Private maintenance detail',
                     changes=[dict(kind='Device', action='Updated', label='Workstation', fields=['name'],
                                   before={'name': 'Old'}, after={'name': 'New'},
                                   **audit_subject('Device', 'desktop', 'Recorded workstation')),
                              dict(kind='Rack', action='Updated', label='Private rack', fields=['name'])],
                     actor='Original owner', outcome='Succeeded', omitted=7, secret='Private extension')
        self.database.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)', (json.dumps(event),))
        self.database.commit()
        saved = list(self.database.iterdump())
        projected = visible_change_history(self.database, 2)
        self.assertEqual(len(projected), 1)
        self.assertEqual(projected[0]['actor'], 'Original owner')
        self.assertEqual(projected[0]['changes'], [dict(kind='Device', action='Updated', label='Workstation',
                         fields=['name'], **audit_subject('Device', 'desktop', 'Recorded workstation'))])
        self.assertEqual(projected[0]['omitted'], 0)
        self.assertNotIn('reason', projected[0])
        self.assertEqual(visible_change_history(self.database, 1), [event])
        self.assertEqual(list(self.database.iterdump()), saved)
        self.database.execute('DELETE FROM account_permission_overrides WHERE account_id=2')
        self.database.commit()
        self.assertEqual(visible_change_history(self.database, 2), [])
        record_actor_event(self.database, 1, kind='Account', action='Updated', label='Reader',
                           reason='Account changed', fields=['Active'], subject=('Account', 2, 'Reader'))
        self.database.commit()
        self.database.execute("UPDATE accounts SET username='renamed' WHERE id=1")
        self.database.commit()
        self.assertEqual(visible_change_history(self.database, 1)[-1]['actor'], 'owner')
        self.database.execute('UPDATE accounts SET active=0 WHERE id=2')
        with self.assertRaises(PermissionError):
            record_actor_event(self.database, 2, kind='Account', action='Updated', label='Reader', reason='Changed')

    def test_bounded_history_values(self):
        # History keeps useful identification and placement changes without copying secrets.
        before = dict(name='Old', notes='Private', password='Secret', typeDetails={'softwarePlatform': 'Linux'})
        after = dict(name='New', notes='Changed private note', password='Changed secret',
                     typeDetails={'softwarePlatform': 'BSD', 'licenceKey': 'Secret'})
        self.assertEqual(safe_device_differences(before, after),
                         {'before': {'name': 'Old', 'Operating System': 'Linux'},
                          'after': {'name': 'New', 'Operating System': 'BSD'}})
        for unsafe in ['x' * 161, 'bad\nname', {'nested': 'value'}, 2**64]:
            with self.subTest(value=unsafe):
                self.assertEqual(safe_device_differences({'name': 'Old'}, {'name': unsafe}), {})
                self.assertEqual(audit_subject('Device', unsafe, 'Name'), {})
        for collection, field in [('racks', 'heightU'), ('rackAccessories', 'startU'),
                                  ('subnets', 'cidr'), ('vlans', 'vlanId'), ('ipAllocations', 'status')]:
            with self.subTest(collection=collection):
                self.assertEqual(safe_inventory_differences({field: 1, 'notes': 'Private'},
                                 {field: 2, 'notes': 'Changed'}, collection),
                                 {'before': {field: 1}, 'after': {field: 2}})
        self.assertEqual(safe_inventory_differences({}, {'name': 'New'}, 'unknown'), {})
        self.assertEqual(audit_subject('Unknown', 'id', 'Name'), {})
        self.assertEqual(audit_subject('Account', 2, 'Reader'),
                         {'recordSubject': {'kind': 'Account', 'id': '2', 'name': 'Reader'}})

    def test_administrator_events_when_inventory_is_disabled(self):
        # Account safeguards remain auditable even on installations without inventory features.
        record_actor_event(self.database, 1, kind='Security', action='Updated', label='Owner',
                           reason='Security changed', fields=['MFA'])
        self.database.commit()
        self.database.execute('UPDATE organisation_features SET enabled=0')
        self.database.commit()
        history = visible_change_history(self.database, 1)
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0]['changes'][0]['kind'], 'Security')
        self.assertEqual(visible_change_history(self.database, 2), [])

    def test_both_http_history_routes_deny_revoked_permissions(self):
        owner_token, reader_token, renewed_token = '1' * 64, '2' * 64, '3' * 64
        with self.database:
            self.database.executemany('INSERT INTO account_sessions VALUES(?,?,9999999999,1)',
                                      [(_digest(owner_token), 1), (_digest(reader_token), 2)])
            record_actor_event(self.database, 1, kind='Device', action='Updated', label='Workstation',
                               reason='Inventory saved', fields=['name'], subject=('Device', 'desktop', 'Workstation'))
        directory = self.enterContext(tempfile.TemporaryDirectory())
        path = Path(directory) / 'audit.sqlite3'
        with closing(sqlite3.connect(path)) as db:
            self.database.backup(db)
        self.enterContext(patch('backend.server.DB_PATH', path))
        server = self.enterContext(ThreadingHTTPServer(('127.0.0.1', 0), Handler))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(server.shutdown)

        def history(endpoint, token):
            with closing(http.client.HTTPConnection(*server.server_address, timeout=5)) as client:
                client.request('GET', '/api/inventory/' + endpoint, headers={'Cookie': session_cookie(token)})
                response = client.getresponse()
                return response.status, json.loads(response.read())

        endpoints = ('state', 'history')
        for endpoint in endpoints:
            status, body = history(endpoint, reader_token)
            self.assertEqual(status, 200, body)
            self.assertEqual(body['changeHistory'][0]['changes'][0]['label'], 'Workstation')
        with closing(sqlite3.connect(path)) as db:
            action = dict(type='override.set', userId=2, section='Devices', level='deny')
            preview = preview_role_change(db, 1, owner_token, action)
            self.assertEqual(confirm_role_change(db, 1, owner_token, action, preview['proof'])['status'], 'updated')
            with db:
                db.execute('INSERT INTO account_sessions VALUES(?,?,9999999999,1)', (_digest(renewed_token), 2))
        for endpoint in endpoints:
            for token, expected in ((reader_token, 401), (renewed_token, 403)):
                with self.subTest(endpoint=endpoint, status=expected):
                    status, body = history(endpoint, token)
                    self.assertEqual(status, expected, body)
                    self.assertNotIn('changeHistory', body)
