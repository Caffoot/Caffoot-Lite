"""Check who can read saved history and which details it may contain."""
import http.client
import json
from concurrent.futures import ThreadPoolExecutor
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from backend.http_security import session_cookie

from backend.audit_events import record_credential_observation, is_authentication_observation, audit_subject, record_actor_event, safe_device_differences, safe_inventory_differences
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

    def test_public_budget_survives_restart_concurrent_writers_and_utc_boundary(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        path = Path(folder) / 'audit.sqlite3'
        with closing(sqlite3.connect(path)) as db:
            self.database.backup(db)
        period = 1796774400 // 900 * 900

        def observe(index):
            with closing(sqlite3.connect(path, timeout=20)) as db:
                return record_credential_observation(db, ['sign_in_failed', 'setup_blocked',
                                                     'required_mfa_failed', 'email_recovery_failed'][index % 4],
                                                     sign_in_target={'id':2,'username':'reader'}, now=period+1)

        with ThreadPoolExecutor(max_workers=8) as pool:
            self.assertEqual(sum(pool.map(observe, range(140))), 101)
        with closing(sqlite3.connect(path)) as db:
            events = [json.loads(row[0]) for row in db.execute('SELECT record_json FROM inventory_change_history')]
            self.assertEqual(len(events), 101)
            self.assertEqual(sum(event['authenticationObservation'] == 'suppressed' for event in events), 1)
            self.assertTrue(all(is_authentication_observation(event) for event in events))
            marker=next(event for event in events if event['authenticationObservation']=='suppressed')
            self.assertNotIn('targetAccount',marker['changes'][0])
            self.assertFalse(record_credential_observation(db, 'sign_in_failed', now=period+899))
            self.assertTrue(record_credential_observation(db, 'sign_in_failed', actor_id=1, subject_id=1, now=period+899))
            self.assertTrue(record_credential_observation(db, 'sign_in_failed', now=period+900))
            history = db.execute('SELECT record_json FROM inventory_change_history').fetchall()
            self.assertEqual(len(history), 103)
            self.assertNotIn('actorId', events[0])
            self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone()[0], 38)

    def test_recognised_legacy_blocked_rows_share_the_public_budget(self):
        event = dict(at='2026-12-09T08:00:01.000000Z', actor='Unauthenticated',outcome='Blocked',
                     reason='Repeated sign-in failures; temporary login throttle applied',
                     changes=[dict(kind='Security',action='Blocked',label='Sign In',fields=[])])
        with self.database:
            self.database.executemany('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                                      [(json.dumps(event),)]*100)
        from datetime import datetime
        now=datetime.fromisoformat(event['at'].replace('Z','+00:00')).timestamp()
        self.assertTrue(record_credential_observation(self.database,'sign_in_failed',now=now))
        self.assertFalse(record_credential_observation(self.database,'setup_blocked',now=now+1))
        latest=json.loads(self.database.execute('SELECT record_json FROM inventory_change_history ORDER BY id DESC LIMIT 1').fetchone()[0])
        self.assertEqual(latest['authenticationObservation'],'suppressed')
        self.assertEqual(self.database.execute('SELECT count(*) FROM inventory_change_history').fetchone()[0],101)

    def test_failed_sign_in_targets_are_admin_only_and_legacy_absence_is_retained(self):
        target={'id':2,'username':'reader'}
        record_credential_observation(self.database,'sign_in_failed',sign_in_target=target)
        record_credential_observation(self.database,'sign_in_failed',sign_in_target=None)
        record_credential_observation(self.database,'sign_in_failed')
        record_credential_observation(self.database,'required_mfa_failed',sign_in_target=target)
        full=visible_change_history(self.database,1)
        self.assertEqual(full[0]['changes'][0]['targetAccount'],{'id':'2','username':'reader'})
        self.assertIsNone(full[1]['changes'][0]['targetAccount'])
        self.assertNotIn('targetAccount',full[2]['changes'][0])
        self.assertNotIn('targetAccount',full[3]['changes'][0])
        self.assertTrue(all(event['actor']=='Unauthenticated' and 'actorId' not in event for event in full))
        self.assertTrue(all(is_authentication_observation(event) for event in full))
        with self.database:
            self.database.execute('UPDATE organisation_features SET enabled=0')
        restricted=visible_change_history(self.database,1)
        self.assertEqual([event['changes'][0].get('targetAccount','absent') for event in restricted],
                         [{'id':'2','username':'reader'},None,'absent','absent'])
        for level in ('read','edit'):
            with self.database:
                self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
                self.database.execute('UPDATE account_permission_overrides SET level=? WHERE account_id=2',(level,))
            self.assertEqual(visible_change_history(self.database,2),[])
        # Extra supplied payload properties cannot enter a restricted projection.
        from backend.audit_events import sign_in_target_metadata
        self.assertEqual(sign_in_target_metadata(dict(target,password='private')), {})
        self.assertEqual(sign_in_target_metadata(dict(target,id='9'*10000)), {})

    def test_restricted_admin_keeps_safe_observations_and_legacy_blocked_only(self):
        record_credential_observation(self.database, 'sign_in_failed', subject_id=2)
        record_credential_observation(self.database, 'password_change_failed', actor_id=1, subject_id=1)
        legacy = dict(actor='Unauthenticated', outcome='Blocked',
                      reason='Repeated sign-in failures; temporary login throttle applied',
                      changes=[dict(kind='Security', action='Blocked', label='Sign In', fields=[],
                                    before={'private': 'hidden'})], secret='hidden')
        unknown = dict(actor='Recorded account', outcome='Failed', reason='Private text',
                       changes=[dict(kind='Security', action='Failed', label='Account', fields=[], before={'private': 'hidden'})])
        with self.database:
            for event in (legacy, unknown):
                self.database.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)', (json.dumps(event),))
            self.database.execute('UPDATE organisation_features SET enabled=0')
        before = list(self.database.iterdump())
        history = visible_change_history(self.database, 1)
        self.assertEqual([event.get('outcome') for event in history], ['Failed', 'Failed', 'Blocked', None])
        self.assertEqual(history[0]['changes'][0]['recordSubject'], {'kind':'Account','id':'2','name':'reader'})
        self.assertEqual(history[1]['actorId'], 1)
        self.assertEqual(history[2]['reason'], legacy['reason'])
        self.assertNotIn('reason', history[3])
        self.assertNotIn('hidden', json.dumps(history))
        self.assertEqual(visible_change_history(self.database, 2), [])
        self.assertEqual(list(self.database.iterdump()), before)
        for level in ('read', 'edit'):
            with self.database:
                self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
                self.database.execute("UPDATE account_permission_overrides SET level=? WHERE account_id=2", (level,))
            self.assertEqual(visible_change_history(self.database, 2), [])

    def test_audit_storage_failure_is_bounded_and_does_not_claim_success(self):
        self.database.execute("CREATE TRIGGER reject_audit BEFORE INSERT ON inventory_change_history BEGIN SELECT RAISE(ABORT,'secret database error'); END")
        self.database.commit()
        before = list(self.database.iterdump())
        with self.assertLogs('backend.audit_events', 'WARNING') as logs:
            self.assertFalse(record_credential_observation(self.database, 'sign_in_failed'))
        self.assertEqual(logs.output, ['WARNING:backend.audit_events:Credential audit observation could not be stored'])
        self.assertEqual(list(self.database.iterdump()), before)
        closed = sqlite3.connect(':memory:')
        closed.close()
        with self.assertLogs('backend.audit_events', 'WARNING'):
            self.assertFalse(record_credential_observation(closed, 'sign_in_failed'))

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

    def test_connected_changes_require_every_participant_and_project_only_approved_fields(self):
        cable = dict(kind='Network Connection', action='Created', label='Device to patch panel',
                     fields=['Private field value'], connectedSections=['Devices', 'Racks'],
                     before={'name': 'Hidden before value'}, notes='Private notes')
        ordinary = dict(kind='Device', action='Updated', label='Workstation', fields=['name'])
        events = [
            dict(at='2026-12-03T10:00:00Z', reason='Inventory saved', actor='Original owner',
                 outcome='Succeeded', changes=[cable, ordinary], omitted=11),
            dict(at='2026-12-03T11:00:00Z', reason='Restricted reason', actor='Restricted actor',
                 outcome='Succeeded', changes=[cable], omitted=22),
        ]
        self.database.executemany('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                                  [(json.dumps(event),) for event in events])
        self.database.commit()
        saved = list(self.database.iterdump())
        self.assertEqual(visible_change_history(self.database, 2),
                         [{'changes': [ordinary], 'omitted': 0}])
        owner_events = visible_change_history(self.database, 1)
        self.assertEqual(len(owner_events), 2)
        self.assertEqual(owner_events[0]['actor'], 'Original owner')
        self.assertEqual(owner_events[0]['reason'], 'Inventory saved')
        self.assertEqual(owner_events[0]['omitted'], 0)
        visible_cable = {'kind': cable['kind'], 'action': cable['action'], 'label': cable['label'], 'fields': []}
        self.assertEqual(owner_events[0]['changes'], [visible_cable, ordinary])
        self.assertEqual(owner_events[1]['changes'], [visible_cable])
        self.assertNotIn('reason', owner_events[1])
        self.assertEqual(list(self.database.iterdump()), saved)
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Racks','read')")
        self.assertEqual(visible_change_history(self.database, 2), owner_events)
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
        for actor in (1, 2):
            with self.subTest(actor=actor):
                self.assertEqual(visible_change_history(self.database, actor),
                                 [{'changes': [ordinary], 'omitted': 0}])

    def test_connected_scope_fails_closed_before_administrator_full_history(self):
        permitted = dict(kind='Rack', action='Updated', label='VLAN Membership',
                         fields=['VLAN membership', 'notes'], connectedSections=['Racks', 'IPAM'],
                         **audit_subject('Rack Accessory', 'panel', 'Previously recorded panel'))
        self.database.executemany('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                                  [(json.dumps(dict(changes=[change], reason='Inventory saved', omitted=0)),)
                                   for change in [
                                       permitted,
                                       dict(permitted, connectedSections=['Racks']),
                                       dict(permitted, connectedSections=['Racks', None]),
                                       dict(permitted, connectedSections=['Racks', 'IPAM', 'Suppliers']),
                                       dict(permitted, connectedSections=['Racks', 'Racks']),
                                       dict(permitted, connectedSections=[]),
                                       dict(permitted, connectedSections='Racks'),
                                       dict(kind='Network Connection', action='Created', label='Missing scope'),
                                       dict(kind='Power Connection', action='Created', label='Missing scope'),
                                       dict(kind='Wall Socket', action='Created', label='Missing scope'),
                                  ]])
        self.database.commit()
        expected = dict(permitted, fields=['VLAN membership'])
        del expected['connectedSections']
        self.assertEqual(visible_change_history(self.database, 1),
                         [{'changes': [expected], 'omitted': 0, 'reason': 'Inventory saved'}])
        self.assertEqual(visible_change_history(self.database, 2), [])
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Racks','read')")
        self.assertEqual(visible_change_history(self.database, 2), [])
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'IPAM','read')")
        self.assertEqual(visible_change_history(self.database, 2), visible_change_history(self.database, 1))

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

        with closing(sqlite3.connect(path)) as db:
            db.execute('UPDATE organisation_features SET enabled=0')
            db.commit()
            record_credential_observation(db,'sign_in_failed',sign_in_target={'id':2,'username':'reader'})
        for endpoint in endpoints:
            status, body = history(endpoint,owner_token)
            self.assertEqual(status,200,body)
            self.assertEqual(body['changeHistory'][-1]['changes'][0]['targetAccount'],{'id':'2','username':'reader'})
            self.assertEqual(body['changeHistory'][-1]['outcome'],'Failed')
            self.assertEqual(body['changeHistory'][-1]['reason'],'Sign-in credentials rejected')
            self.assertEqual(body['changeHistory'][-1]['changes'][0]['kind'],'Security')
            self.assertFalse(any(change['kind']=='Device' for event in body['changeHistory'] for change in event['changes']))
