"""Check sign-in, account recovery and the proofs protecting each request."""
import base64
import hashlib
import http.client
import json
import sqlite3
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from backend.account_email import TOKEN_SECONDS, confirm_email_proof, email_proof_secret, issue_email_proof
from backend.account_security import (begin_mfa_enrolment, change_own_password, complete_mfa_enrolment,
                                      confirm_required_mfa_enrolment, remove_own_mfa, start_required_mfa_enrolment)
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, hash_password, verify_password
from backend.audit_events import record_actor_event
from backend.authentication import MFACodeRequired, MFAEnrolmentRequired, authenticate
from backend.http_security import COOKIE_NAME, read_session_cookie, session_cookie
from backend.login_throttle import LoginThrottle, MAX_FAILURES, WINDOW_SECONDS
from backend.mfa import code_at, new_secret, provisioning_uri, verify_code
from backend.permissions import reset_user_password
from backend.request_auth import authorised_mutation, csrf_for_session, logout
from backend.schema import initialise_database
from backend.server import Handler, initialise_database as initialise_server_database, validate_public_origin
from backend.sessions import (APPLICATION_RELEASE, PASSWORD_CHANGE_SECONDS, SESSION_SECONDS, PasswordChangeRequired,
                              activate_application_release,
                              complete_password_change, login_session, session_account)


class AuthenticationTests(unittest.TestCase):
    origin = "https://example.test"

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.path = Path(self.folder.name) / 'inventory.sqlite3'
        self.database = sqlite3.connect(self.path)
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        self.password = 'Fictional personal password 2026!'
        self.owner, self.secret = bootstrap_first_admin(self.database, 'owner', self.password)
        self.now = int(time.time())

    def enrol_owner(self):
        confirm_admin_mfa(self.database, self.owner, code_at(self.secret, self.now), timestamp=self.now)

    def create_staff_account(self, username='staff'):
        with self.database:
            return self.database.execute(
                "INSERT INTO accounts(username,password_hash) VALUES(?,?)",
                (username, hash_password(self.password)),
            ).lastrowid

    def start_http(self):
        throttle = LoginThrottle()
        self.enterContext(patch.multiple('backend.server', DB_PATH=self.path, PUBLIC_ORIGIN=self.origin,
                                         THROTTLE=throttle))
        self.enterContext(patch('backend.request_auth.THROTTLE', throttle))
        server = self.enterContext(ThreadingHTTPServer(('127.0.0.1', 0), Handler))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(server.shutdown)
        self.address = server.server_address

    def post(self, path, payload, *, token=None, origin=None, content_type='application/json'):
        headers = {'Content-Type': content_type, 'Origin': origin or self.origin}
        if token:
            headers['Cookie'] = session_cookie(token)
            headers['X-CSRF-Token'] = csrf_for_session(token)
        with closing(http.client.HTTPConnection(*self.address, timeout=10)) as client:
            client.request('POST', path, json.dumps(payload), headers)
            response = client.getresponse()
            return response.status, json.loads(response.read()), response.headers

    def connect(self):
        connection = sqlite3.connect(self.path, timeout=8)
        connection.execute('PRAGMA foreign_keys=ON')
        return connection

    def while_writer_changes(self, change, operation, *, http=False):
        """Run an account operation while a separate connection owns the write lock."""
        waiting = threading.Event()

        def traced_connection():
            connection = self.connect()
            connection.set_trace_callback(
                lambda query: waiting.set() if query == 'BEGIN IMMEDIATE' else None)
            return connection

        def run():
            if http:
                return operation()
            with closing(traced_connection()) as connection:
                return operation(connection)

        with ThreadPoolExecutor(max_workers=1) as pool, patch('backend.server.connect', side_effect=traced_connection):
            self.database.execute('BEGIN IMMEDIATE')
            try:
                change(self.database)
                result = pool.submit(run)
                self.assertTrue(waiting.wait(5), 'The operation did not reach its write transaction')
            finally:
                self.database.commit()
            return result.result(timeout=10)

    def security_events(self, reason):
        return self.database.execute(
            "SELECT count(*) FROM inventory_change_history WHERE json_extract(record_json,'$.reason')=?",
            (reason,),
        ).fetchone()[0]

    def recorded_history(self):
        return [json.loads(row[0]) for row in self.database.execute('SELECT record_json FROM inventory_change_history ORDER BY id')]

    def test_sign_in_events_only_for_issued_sessions_and_rejected_proofs(self):
        self.assertEqual(self.recorded_history()[0]['actor'], 'Initial setup')
        self.assertNotIn('actorId', self.recorded_history()[0])
        self.assertEqual(self.recorded_history()[0]['changes'][0]['recordSubject']['id'], str(self.owner))
        self.enrol_owner()
        self.assertEqual(self.recorded_history()[-1]['actor'], 'Setup operation')
        self.start_http()
        before = len(self.recorded_history())
        status, result, _ = self.post('/api/login', dict(username='owner', password=self.password))
        self.assertEqual((status, result['code']), (401, 'mfa_required'))
        self.assertEqual(len(self.recorded_history()), before)
        for username, password, code, subject in [
                ('supplied-identity-do-not-store', 'supplied-password-do-not-store', '123456', False),
                (' OwNeR ', 'supplied-password-do-not-store', '123456', False),
                ('owner', self.password, 'invalid', True)]:
            status, result, _ = self.post('/api/login', dict(username=username, password=password, mfa_code=code))
            self.assertEqual(status, 401, result)
            event = self.recorded_history()[-1]
            self.assertEqual((event['actor'], event['outcome'], event['changes'][0]['action']), ('Unauthenticated', 'Failed', 'Failed'))
            self.assertNotIn('actorId', event)
            self.assertEqual('recordSubject' in event['changes'][0], subject)
            self.assertIn('targetAccount',event['changes'][0])
            self.assertEqual(event['changes'][0]['targetAccount'],None if username.startswith('supplied-') else
                             {'id':str(self.owner),'username':'owner'})
        raw = json.dumps(self.recorded_history())
        for private in ('supplied-identity-do-not-store', 'supplied-password-do-not-store', ' OwNeR ', '127.0.0.1', self.password, self.secret, '123456'):
            self.assertNotIn(private, raw)
        status, result, _ = self.post('/api/login', dict(username='owner', password=self.password,
                                                        mfa_code=code_at(self.secret, time.time())))
        self.assertEqual(status, 200, result)
        event = self.recorded_history()[-1]
        self.assertEqual((event['actorId'], event['outcome'], event['changes'][0]['action']), (self.owner, 'Succeeded', 'Signed in'))
        self.assertEqual(sum(event.get('authenticationObservation')=='sign_in' for event in self.recorded_history()), 1)
        # Disabled identities still receive the neutral rejection, without a session.
        with self.database:
            self.database.execute('UPDATE accounts SET active=0 WHERE id=?', (self.owner,))
        status, result, _ = self.post('/api/login', dict(username='owner', password=self.password))
        self.assertEqual((status, result), (401, {'error':'invalid credentials'}))
        self.assertEqual(self.recorded_history()[-1]['outcome'], 'Failed')
        self.assertEqual(self.recorded_history()[-1]['changes'][0]['targetAccount'],{'id':str(self.owner),'username':'owner'})
        status,result,_=self.post('/api/login',dict(username=' OWNER ',password='incorrect'))
        self.assertEqual((status,result),(401,{'error':'invalid credentials'}))
        self.assertEqual(self.recorded_history()[-1]['changes'][0]['targetAccount'],{'id':str(self.owner),'username':'owner'})
        self.assertNotIn('actorId',self.recorded_history()[-1])

    def test_failed_sign_in_target_keeps_the_canonical_lookup_snapshot(self):
        from backend.audit_events import record_credential_observation
        def rename_before_observation(connection,code,**kwargs):
            with connection:
                connection.execute("UPDATE accounts SET username='Later name' WHERE id=?",(self.owner,))
            return record_credential_observation(connection,code,**kwargs)
        with patch('backend.sessions.record_credential_observation',side_effect=rename_before_observation):
            self.assertIsNone(login_session(self.database,' OWNER ','incorrect password'))
        event=self.recorded_history()[-1]
        self.assertEqual(event['changes'][0]['targetAccount'],{'id':str(self.owner),'username':'owner'})
        self.assertEqual(event['actor'],'Unauthenticated')
        self.assertNotIn('actorId',event)
        self.assertNotIn('recordSubject',event['changes'][0])
        self.assertNotIn(' OWNER ',json.dumps(event))

    def test_required_mfa_and_setup_failure_catalogue_and_blocked_deduplication(self):
        self.start_http()
        for path, operation in [('/api/setup/mfa-secret', 'setup_password_failed'),
                                ('/api/login/mfa/start', 'required_mfa_failed')]:
            username = 'unknown-'+operation
            for attempt in range(MAX_FAILURES+2):
                status, result, _ = self.post(path, dict(username=username, password='supplied-wrong-password'))
                self.assertIn(status, (400,401))
            events = self.recorded_history()
            self.assertEqual(sum(event.get('authenticationObservation')==operation for event in events), MAX_FAILURES)
            blocked = 'setup_blocked' if path.startswith('/api/setup') else 'required_mfa_blocked'
            self.assertEqual(sum(event.get('authenticationObservation')==blocked for event in events), 1)
        status, result, _ = self.post('/api/setup/mfa', dict(username='owner', password=self.password, mfa_code='invalid'))
        self.assertEqual(status,400,result)
        self.assertEqual(self.recorded_history()[-1]['authenticationObservation'], 'setup_mfa_failed')
        self.assertEqual(self.recorded_history()[-1]['changes'][0]['recordSubject']['id'], str(self.owner))
        self.assertEqual(self.database.execute('SELECT mfa_confirmed FROM accounts WHERE id=?',(self.owner,)).fetchone()[0],0)
        self.assertNotIn('supplied-wrong-password', json.dumps(self.recorded_history()))

    def test_blocked_public_routes_keep_throttle_feedback_when_database_cannot_open(self):
        import backend.server as server_module
        self.start_http()
        for path, expected in [('/api/login/mfa/start',401),('/api/setup/mfa-secret',400)]:
            username='blocked-person'
            for attempt in range(MAX_FAILURES):
                server_module.THROTTLE.failed('127.0.0.1',username)
            with patch('backend.server.connect',side_effect=sqlite3.OperationalError('private database path')), self.assertLogs('backend.server','WARNING') as logs:
                status,result,_=self.post(path,dict(username=username,password='supplied-not-checked'))
            self.assertEqual(status,expected,result)
            self.assertNotIn('private',json.dumps(result))
            self.assertEqual(logs.output,['WARNING:backend.server:Credential audit observation could not be stored'])
            server_module.THROTTLE.succeeded('127.0.0.1',username)

    def test_normal_block_notifications_survive_audit_failure_and_budget(self):
        import backend.account_email as account_email
        self.enrol_owner()
        self.start_http()
        self.enterContext(patch.dict(account_email._ALERTED_LOGINS, {}, clear=True))
        self.database.execute("CREATE TRIGGER reject_audit BEFORE INSERT ON inventory_change_history BEGIN SELECT RAISE(ABORT,'private error'); END")
        self.database.commit()
        with patch('backend.server.notify_security_change') as notify, self.assertLogs('backend.audit_events', 'WARNING'):
            for attempt in range(MAX_FAILURES+2):
                status, result, _ = self.post('/api/login', dict(username='unknown-person', password='wrong'))
                self.assertEqual(status,401,result)
            self.assertEqual(notify.call_count,1)
        self.assertEqual(result['code'],'login_throttled')
        self.assertEqual(self.database.execute('SELECT count(*) FROM account_sessions').fetchone()[0],0)
        self.assertEqual(sum(event.get('outcome')=='Succeeded' for event in self.recorded_history()),2)
        self.database.execute('DROP TRIGGER reject_audit')
        self.database.commit()

    def test_successful_session_and_setup_are_atomic_with_history(self):
        self.enrol_owner()
        self.start_http()
        self.database.execute("CREATE TRIGGER reject_audit BEFORE INSERT ON inventory_change_history BEGIN SELECT RAISE(ABORT,'private error'); END")
        self.database.commit()
        before = list(self.database.iterdump())
        status, result, _ = self.post('/api/login', dict(username='owner',password=self.password,
                                                       mfa_code=code_at(self.secret,time.time())))
        self.assertEqual((status,result),(503,{'error':'database unavailable'}))
        self.assertEqual(list(self.database.iterdump()),before)
        with closing(sqlite3.connect(':memory:')) as db:
            initialise_database(db)
            db.execute("CREATE TRIGGER reject_audit BEFORE INSERT ON inventory_change_history BEGIN SELECT RAISE(ABORT,'private error'); END")
            db.commit()
            before=list(db.iterdump())
            with self.assertRaises(sqlite3.Error):
                bootstrap_first_admin(db,'installer',self.password)
            self.assertEqual(list(db.iterdump()),before)

    def test_signed_in_security_failures_do_not_mutate_credentials(self):
        self.enrol_owner()
        self.start_http()
        token=login_session(self.database,'owner',self.password,mfa_code=code_at(self.secret,self.now),now=self.now)
        accounts=self.database.execute('SELECT * FROM accounts').fetchall()
        for path,payload,operation in [
                ('/api/account/password',dict(currentPassword='wrong',newPassword='Never applied'),'password_change_failed'),
                ('/api/account/mfa/start',dict(password='wrong'),'mfa_start_failed'),
                ('/api/account/email/request',dict(password='wrong'),'email_verify_failed')]:
            status,result,_=self.post(path,payload,token=token)
            self.assertEqual(status,400,result)
            event=self.recorded_history()[-1]
            self.assertEqual(event['authenticationObservation'],operation)
            self.assertEqual((event['actorId'],event['outcome']),(self.owner,'Failed'))
            self.assertEqual(self.database.execute('SELECT * FROM accounts').fetchall(),accounts)
        before=len(self.recorded_history())
        for path,payload,kwargs in [('/api/login',{'username':3},{}),
                ('/api/login',dict(username='owner',password='wrong'),{'origin':'https://wrong.test'}),
                ('/api/account/password',dict(currentPassword='wrong',newPassword='Never applied'),{})]:
            self.post(path,payload,**kwargs)
        self.assertEqual(len(self.recorded_history()),before)

    def test_email_failure_provenance_and_expired_challenge_exclusion(self):
        self.enrol_owner()
        with self.database:
            self.database.execute("INSERT INTO account_profiles(account_id,email,email_verified) VALUES(?,'fictional@example.test',1) "
                                  "ON CONFLICT(account_id) DO UPDATE SET email=excluded.email,email_verified=1", (self.owner,))
        code, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
        for supplied, subject in [('invalid', False), (code, True)]:
            with self.assertRaises(ValueError):
                confirm_email_proof(self.database, supplied, 'recover', challenge_id=challenge,
                                    password='Replacement password', mfa_code='invalid', now=self.now)
            event = self.recorded_history()[-1]
            self.assertEqual(event['authenticationObservation'], 'email_recovery_failed')
            self.assertEqual('recordSubject' in event['changes'][0], subject)
            self.assertNotIn('actorId', event)
        before = len(self.recorded_history())
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, code, 'recover', challenge_id=challenge,
                                password='Replacement password', now=self.now+TOKEN_SECONDS)
        self.assertEqual(len(self.recorded_history()), before)
        code, _, challenge = issue_email_proof(self.database, self.owner, 'verify', now=self.now)
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, 'invalid', 'verify', challenge_id=challenge,
                                account_id=self.owner, now=self.now)
        event = self.recorded_history()[-1]
        self.assertEqual(event['authenticationObservation'], 'email_verify_failed')
        self.assertEqual(event['actorId'], self.owner)
        self.assertNotIn(code, json.dumps(event))
        self.assertNotIn(challenge, json.dumps(event))
        # Even if audit storage fails, the existing durable failed-code counter commits.
        self.database.execute("CREATE TRIGGER reject_audit BEFORE INSERT ON inventory_change_history BEGIN SELECT RAISE(ABORT,'private'); END")
        self.database.commit()
        with self.assertLogs('backend.audit_events', 'WARNING'), self.assertRaises(ValueError):
            confirm_email_proof(self.database, 'invalid', 'verify', challenge_id=challenge,
                                account_id=self.owner, now=self.now)
        self.assertEqual(self.database.execute("SELECT count(*) FROM account_email_attempts WHERE purpose='verify'").fetchone()[0],2)

    def test_public_limit_does_not_limit_genuine_sign_in_or_security_success(self):
        from backend.audit_events import record_credential_observation
        self.enrol_owner()
        for attempt in range(105):
            record_credential_observation(self.database, 'sign_in_failed', now=self.now)
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret,self.now), now=self.now)
        self.assertIsNotNone(token)
        self.assertEqual(self.recorded_history()[-1]['authenticationObservation'],'sign_in')
        self.assertEqual(sum(event.get('publicCredentialObservation',False) for event in self.recorded_history()),101)

    def test_required_and_voluntary_mfa_proof_observations_exclude_state_errors(self):
        staff = self.create_staff_account('pending-person')
        with self.database:
            self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",(staff,))
        before=len(self.recorded_history())
        with self.assertRaises(MFAEnrolmentRequired):
            login_session(self.database,'pending-person',self.password,report_enrolment=True)
        self.assertEqual(len(self.recorded_history()),before)
        _, secret=start_required_mfa_enrolment(self.database,'pending-person',self.password)
        with self.assertRaises(PermissionError):
            confirm_required_mfa_enrolment(self.database,'pending-person',self.password,'invalid')
        self.assertEqual(self.recorded_history()[-1]['authenticationObservation'],'required_mfa_failed')
        self.assertEqual(self.recorded_history()[-1]['changes'][0]['recordSubject']['id'],str(staff))
        confirm_required_mfa_enrolment(self.database,'pending-person',self.password,code_at(secret,self.now),timestamp=self.now)
        self.assertEqual(self.security_events('MFA enrolment confirmed'),1)
        person=self.create_staff_account('voluntary-person')
        token=login_session(self.database,'voluntary-person',self.password,now=self.now)
        _,secret=begin_mfa_enrolment(self.database,person,self.password,session_token=token)
        with self.assertRaises(ValueError):
            complete_mfa_enrolment(self.database,person,'invalid',session_token=token,timestamp=self.now)
        self.assertEqual(self.recorded_history()[-1]['authenticationObservation'],'mfa_confirm_failed')
        complete_mfa_enrolment(self.database,person,code_at(secret,self.now),session_token=token,timestamp=self.now)
        token=login_session(self.database,'voluntary-person',self.password,mfa_code=code_at(secret,self.now),now=self.now)
        with self.assertRaises(PermissionError):
            remove_own_mfa(self.database,person,self.password,'invalid',session_token=token,timestamp=self.now)
        self.assertEqual(self.recorded_history()[-1]['authenticationObservation'],'mfa_remove_failed')
        before=len(self.recorded_history())
        with self.assertRaises(ValueError):
            complete_mfa_enrolment(self.database,person,'invalid',session_token=token,timestamp=self.now)
        self.assertEqual(len(self.recorded_history()),before)

    def test_reserved_first_administrator_names_leave_database_unchanged(self):
        names = ('root', 'admin', 'administrator', 'sudo', 'system', 'sysadmin',
                 'superuser', 'support', 'security', 'caffoot', 'caffoot-admin', 'caffoot-system')
        with closing(sqlite3.connect(':memory:')) as db:
            initialise_database(db)
            before = list(db.iterdump())
            for name in names:
                for candidate in (name, name.upper(), '  ' + name.title() + '  '):
                    with self.subTest(name=candidate), self.assertRaisesRegex(ValueError, '^This name is reserved'):
                        bootstrap_first_admin(db, candidate, self.password)
                    self.assertEqual(list(db.iterdump()), before)
            owner, secret = bootstrap_first_admin(db, 'admin-team', self.password)
            confirm_admin_mfa(db, owner, code_at(secret, self.now), timestamp=self.now)
            self.assertEqual(authenticate(db, 'admin-team', self.password,
                             mfa_code=code_at(secret, self.now), timestamp=self.now), owner)

    def test_legacy_reserved_administrator_resume_mfa_and_recovery(self):
        from backend.recover_admin import recover_sole_administrator
        # Seed a saved identity from before the naming rule, never an exception to new writes.
        self.database.execute("UPDATE accounts SET username='admin' WHERE id=?", (self.owner,))
        self.database.commit()
        before = list(self.database.iterdump())
        initialise_database(self.database)
        self.assertEqual(list(self.database.iterdump()), before)
        self.start_http()
        status, result, _ = self.post('/api/setup/mfa-secret', dict(username='admin', password=self.password))
        self.assertEqual(status, 200, result)
        self.assertEqual(result['mfaSecret'], self.secret)
        status, result, _ = self.post('/api/setup/mfa', dict(username='admin', password=self.password,
                                                         mfa_code=code_at(self.secret, time.time())))
        self.assertEqual(status, 200, result)
        token = login_session(self.database, 'admin', self.password, mfa_code=code_at(self.secret, self.now), now=self.now)
        self.assertIsNotNone(token)
        self.database.execute("INSERT INTO account_profiles(account_id,email,email_verified) VALUES(?,'admin@example.test',1) "
                              "ON CONFLICT(account_id) DO UPDATE SET email=excluded.email,email_verified=1", (self.owner,))
        self.database.commit()
        history = self.database.execute('SELECT * FROM inventory_change_history').fetchall()
        code, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
        confirm_email_proof(self.database, code, 'recover', challenge_id=challenge,
                           password='Recovered password', mfa_code=code_at(self.secret, self.now), now=self.now)
        self.assertEqual(authenticate(self.database, 'admin', 'Recovered password',
                         mfa_code=code_at(self.secret, self.now), timestamp=self.now), self.owner)
        recover_sole_administrator(self.database, 'admin', self.password)
        secret = self.database.execute('SELECT mfa_secret FROM accounts WHERE id=?', (self.owner,)).fetchone()[0]
        confirm_admin_mfa(self.database, self.owner, code_at(secret, self.now), timestamp=self.now)
        self.assertEqual(authenticate(self.database, 'admin', self.password,
                         mfa_code=code_at(secret, self.now), timestamp=self.now), self.owner)
        self.assertEqual(self.database.execute('SELECT * FROM inventory_change_history ORDER BY id LIMIT ?',
                         (len(history),)).fetchall(), history)

    def test_http_reserved_names_are_authoritative_and_staff_errors_are_specific(self):
        self.enrol_owner()
        self.start_http()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, self.now), now=self.now)
        before = list(self.database.iterdump())
        profile = dict(firstName='Morgan', lastName='Reed', displayName='Support', email='')
        for path, payload in [
                ('/api/users/create', dict(username=' Root ', password=self.password)),
                ('/api/users/create', dict(username='morgan', password=self.password, profile=profile)),
                ('/api/account/profile', profile),
                ('/api/users/profile', dict(userId=self.owner, profile=profile)),
                ('/api/staff-members', dict(firstName='Morgan', lastName='Reed',
                                           login=dict(username='Admin', password=self.password)))]:
            with self.subTest(path=path, payload=payload):
                status, result, _ = self.post(path, payload, token=token)
                self.assertEqual(status, 400, result)
                self.assertEqual(result['error'], 'This name is reserved. Please choose another.')
                if path == '/api/staff-members':
                    self.assertEqual(result['code'], 'reserved_name')
                self.assertEqual(list(self.database.iterdump()), before)
        status, _, _ = self.post('/api/users/create', dict(username='root', password=self.password))
        self.assertEqual(status, 403)

    def test_setup_and_authenticator_sign_in(self):
        # Setup cannot create a second administrator or admit the first before enrolment.
        with self.assertRaises(ValueError):
            bootstrap_first_admin(self.database, 'another', self.password)
        with self.assertRaises(MFAEnrolmentRequired):
            authenticate(self.database, 'owner', self.password, report_enrolment=True)
        with self.assertRaises(ValueError):
            confirm_admin_mfa(self.database, self.owner, 'invalid', timestamp=self.now)
        self.enrol_owner()
        with self.assertRaises(MFACodeRequired):
            authenticate(self.database, 'owner', self.password, report_mfa_challenge=True)
        self.assertEqual(authenticate(self.database, ' OWNER ', self.password,
                         mfa_code=code_at(self.secret, self.now), timestamp=self.now), self.owner)
        for username, password, code in [('missing', self.password, '000000'),
                                         ('owner', 'wrong', code_at(self.secret, self.now)),
                                         ('owner', self.password, 'invalid')]:
            with self.subTest(username=username, code=code):
                self.assertIsNone(authenticate(self.database, username, password, mfa_code=code, timestamp=self.now))
        # A published authenticator example verifies interoperability without copying the algorithm.
        secret = base64.b32encode(b'12345678901234567890').decode().rstrip('=')
        self.assertEqual(code_at(secret, 59), '287082')
        self.assertTrue(verify_code(secret, '287082', timestamp=59))
        self.assertFalse(verify_code(secret, '287082', timestamp=150))
        self.assertIn('otpauth://totp/Caffoot%20Lite%3Aowner?', provisioning_uri('owner', secret))
        for value in [None, '', '１２３４５６', '12345', '1234567']:
            self.assertFalse(verify_code(secret, value, timestamp=59))
        encoded = hash_password(self.password)
        self.assertTrue(verify_password(self.password, encoded))
        self.assertFalse(verify_password('wrong', encoded))
        self.assertNotEqual(hash_password(self.password), encoded)
        for value in ['', 'bad', encoded.replace('600000', '1')]:
            self.assertFalse(verify_password(self.password, value))

    def test_session_request_proofs_and_revocation(self):
        self.enrol_owner()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, self.now), now=self.now)
        self.assertEqual(session_account(self.database, token, now=self.now), self.owner)
        stored = self.database.execute('SELECT token_hash FROM account_sessions').fetchone()[0]
        self.assertEqual(stored, hashlib.sha256(token.encode('ascii')).hexdigest())
        cookie = session_cookie(token)
        for flag in ['HttpOnly', 'SameSite=Strict', 'Secure', 'Path=/']:
            self.assertIn(flag, cookie)
        origin = 'https://inventory.example.test'
        proof = csrf_for_session(token)
        self.assertEqual(authorised_mutation(self.database, cookie, origin, origin, proof, now=self.now), self.owner)
        for supplied_cookie, supplied_origin, supplied_proof in [('', origin, proof),
                (cookie, 'https://other.example.test', proof), (cookie, origin, '0' * 64),
                (cookie + '; ' + COOKIE_NAME + '=' + token, origin, proof)]:
            with self.subTest(origin=supplied_origin, cookie=supplied_cookie[:10]):
                self.assertIsNone(authorised_mutation(self.database, supplied_cookie, supplied_origin,
                                                     origin, supplied_proof, now=self.now))
        self.assertIsNone(session_account(self.database, token, now=self.now + SESSION_SECONDS))
        self.assertTrue(logout(self.database, cookie, origin, origin, proof, now=self.now))
        self.assertIsNone(session_account(self.database, token, now=self.now))
        for malformed in [None, '', COOKIE_NAME + '=invalid', COOKIE_NAME + '=' + 'z' * 64]:
            self.assertIsNone(read_session_cookie(malformed))
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, self.now), now=self.now)
        with self.assertRaises(PermissionError):
            change_own_password(self.database, self.owner, 'wrong', 'Changed password')
        self.assertEqual(session_account(self.database, token, now=self.now), self.owner)
        change_own_password(self.database, self.owner, self.password, 'Changed personal password')
        self.assertIsNone(session_account(self.database, token, now=self.now))

    def test_release_changes_revoke_sessions_but_same_release_restarts_retain_them(self):
        self.enrol_owner()
        staff = self.create_staff_account()

        def sign_in():
            return (
                login_session(self.database, 'owner', self.password,
                              mfa_code=code_at(self.secret, self.now), now=self.now),
                login_session(self.database, 'staff', self.password, now=self.now),
            )

        def start_release(release):
            with patch.multiple('backend.server', DB_PATH=self.path, APPLICATION_RELEASE=release):
                initialise_server_database()

        def verify_sessions(tokens, expected):
            for token, account in zip(tokens, expected):
                self.assertEqual(session_account(self.database, token, now=self.now), account)
                self.assertEqual(authorised_mutation(
                    self.database, session_cookie(token), self.origin, self.origin,
                    csrf_for_session(token), now=self.now), account)

        # A pre-v2.3 database has no release marker, even at the same schema.
        self.assertEqual(self.database.execute('PRAGMA user_version').fetchone()[0], 0)
        accounts = self.database.execute('SELECT * FROM accounts ORDER BY id').fetchall()
        schema = self.database.execute('SELECT * FROM schema_migrations ORDER BY version').fetchall()
        tokens = sign_in()
        verify_sessions(tokens, (self.owner, staff))
        start_release(APPLICATION_RELEASE)
        verify_sessions(tokens, (None, None))
        self.assertEqual(self.database.execute('SELECT count(*) FROM account_sessions').fetchone()[0], 0)
        self.assertIsNone(login_session(self.database, 'owner', self.password, now=self.now))

        tokens = sign_in()
        start_release(APPLICATION_RELEASE)
        verify_sessions(tokens, (self.owner, staff))
        start_release('v99.0.0')
        verify_sessions(tokens, (None, None))
        newer = sign_in()
        start_release('v99.0.0')
        verify_sessions(newer, (self.owner, staff))
        start_release(APPLICATION_RELEASE)
        verify_sessions(newer, (None, None))
        verify_sessions(tokens, (None, None))
        restored = sign_in()
        start_release(APPLICATION_RELEASE)
        verify_sessions(restored, (self.owner, staff))
        self.assertEqual(self.database.execute('SELECT * FROM accounts ORDER BY id').fetchall(), accounts)
        self.assertEqual(self.database.execute('SELECT * FROM schema_migrations ORDER BY version').fetchall(), schema)

    def test_release_marker_and_revocation_are_atomic(self):
        self.enrol_owner()
        activate_application_release(self.database, APPLICATION_RELEASE)
        marker = self.database.execute('PRAGMA user_version').fetchone()[0]
        token = login_session(self.database, 'owner', self.password,
                              mfa_code=code_at(self.secret, self.now), now=self.now)
        self.database.execute(
            "CREATE TRIGGER block_session_delete BEFORE DELETE ON account_sessions "
            "BEGIN SELECT RAISE(ABORT, 'Fictional write failure'); END")
        with self.assertRaises(sqlite3.IntegrityError):
            activate_application_release(self.database, 'v99.0.0')
        self.assertEqual(self.database.execute('PRAGMA user_version').fetchone()[0], marker)
        self.assertEqual(session_account(self.database, token, now=self.now), self.owner)
        self.database.execute('DROP TRIGGER block_session_delete')
        with self.assertRaises(ValueError):
            activate_application_release(self.database, 'development')
        self.assertEqual(session_account(self.database, token, now=self.now), self.owner)
        activate_application_release(self.database, 'v99.0.0')
        self.assertIsNone(session_account(self.database, token, now=self.now))

    def test_temporary_password_and_required_mfa(self):
        # A temporary password grants only a short, single-use password-change proof.
        self.database.execute('INSERT INTO accounts(id,username,password_hash,must_change_password) VALUES(2,?,?,1)',
                              ('staff', hash_password(self.password)))
        self.database.commit()
        with self.assertRaises(PasswordChangeRequired) as issued:
            login_session(self.database, 'staff', self.password, now=self.now, report_password_change=True)
        proof = issued.exception.proof
        self.assertIsNone(session_account(self.database, proof, now=self.now))
        for password, confirmation in [(self.password, self.password), ('New password', 'Different')]:
            with self.assertRaises(ValueError):
                complete_password_change(self.database, proof, password, confirmation, now=self.now)
        with self.assertRaises(PermissionError):
            complete_password_change(self.database, proof, 'New password', 'New password',
                                     now=self.now + PASSWORD_CHANGE_SECONDS)
        complete_password_change(self.database, proof, 'New password', 'New password', now=self.now)
        with self.assertRaises(PermissionError):
            complete_password_change(self.database, proof, 'Another password', 'Another password', now=self.now)
        token = login_session(self.database, 'staff', 'New password', now=self.now)
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','read')")
        self.database.commit()
        self.assertIsNone(session_account(self.database, token, now=self.now))
        username, secret = start_required_mfa_enrolment(self.database, 'staff', 'New password')
        self.assertEqual(username, 'staff')
        with self.assertRaises(PermissionError):
            confirm_required_mfa_enrolment(self.database, 'staff', 'New password', 'invalid', timestamp=self.now)
        self.assertEqual(confirm_required_mfa_enrolment(self.database, 'staff', 'New password',
                         code_at(secret, self.now), timestamp=self.now), 2)
        self.assertIsNotNone(login_session(self.database, 'staff', 'New password',
                             mfa_code=code_at(secret, self.now), now=self.now))

    def test_email_confirmation_recovery_and_attempt_budget(self):
        self.enrol_owner()
        self.database.execute("INSERT INTO account_profiles(account_id,email) VALUES(?,?) "
                              "ON CONFLICT(account_id) DO UPDATE SET email=excluded.email", (self.owner, 'owner@example.test'))
        self.database.commit()
        code, email, challenge = issue_email_proof(self.database, self.owner, 'verify', now=self.now)
        self.assertEqual(email, 'owner@example.test')
        self.assertEqual(len(email_proof_secret(self.database)), 32)
        self.assertNotIn(code, self.database.execute('SELECT token_hash FROM account_email_proofs').fetchone()[0])
        confirm_email_proof(self.database, code, 'verify', challenge_id=challenge,
                            account_id=self.owner, now=self.now)
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, code, 'verify', challenge_id=challenge,
                                account_id=self.owner, now=self.now)
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, self.now), now=self.now)
        code, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, code, 'recover', challenge_id=challenge,
                                password='Recovered password', mfa_code='invalid', now=self.now)
        confirm_email_proof(self.database, code, 'recover', challenge_id=challenge, password='Recovered password',
                            mfa_code=code_at(self.secret, self.now), now=self.now)
        self.assertIsNone(session_account(self.database, token, now=self.now))
        self.assertEqual(self.database.execute('SELECT mfa_secret,mfa_confirmed FROM accounts WHERE id=?',
                         (self.owner,)).fetchone(), (self.secret, 1))
        # Resending a code must not reset the account's durable failed-guess limit.
        for attempt in range(MAX_FAILURES - 1):
            _, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
            with self.assertRaises(ValueError):
                confirm_email_proof(self.database, 'invalid', 'recover', challenge_id=challenge,
                                    password='Guess', now=self.now)
        self.assertIsNone(issue_email_proof(self.database, self.owner, 'recover', now=self.now))
        self.assertIsNotNone(issue_email_proof(self.database, self.owner, 'recover', now=self.now + TOKEN_SECONDS))

    def test_throttling_and_public_origin(self):
        throttle = LoginThrottle()
        for attempt in range(MAX_FAILURES):
            self.assertTrue(throttle.allowed('peer', 'OWNER', now=100))
            throttle.failed('peer', ' owner ', now=100)
        self.assertFalse(throttle.allowed('peer', 'owner', now=101))
        self.assertTrue(throttle.allowed('different peer', 'owner', now=101))
        self.assertTrue(throttle.allowed('peer', 'owner', now=100 + WINDOW_SECONDS))
        throttle.succeeded('peer', 'OWNER')
        self.assertTrue(throttle.allowed('peer', 'owner', now=101))
        self.assertEqual(validate_public_origin('https://inventory.example.test:9443'), 'https://inventory.example.test:9443')
        for value in ['', 'http://inventory.example.test', 'https://user:password@example.test',
                      'https://example.test/', 'https://example.test?token=secret', ' https://example.test']:
            with self.assertRaises(ValueError):
                validate_public_origin(value)

    def test_http_sign_in_boundary(self):
        # Exercise the actual request handler's origin, JSON, cookie and authentication responses.
        self.enrol_owner()
        self.start_http()
        for origin, content_type, payload, expected in [
            ('https://other.test', 'application/json', {}, 403),
            (self.origin, 'text/plain', {}, 415),
            (self.origin, 'application/json', [], 400),
            (self.origin, 'application/json', {'username': 'owner', 'password': 'wrong'}, 401),
            (self.origin, 'application/json', {'username': 'owner', 'password': self.password,
             'mfa_code': code_at(self.secret, time.time())}, 200),
        ]:
            with self.subTest(expected=expected):
                status, body, headers = self.post('/api/login', payload, origin=origin, content_type=content_type)
                self.assertEqual(status, expected, body)
                self.assertEqual(headers['X-Frame-Options'], 'DENY')
                if expected == 200:
                    self.assertIsNotNone(read_session_cookie(headers['Set-Cookie']))

    def test_voluntary_mfa_and_required_account_cannot_remove_it(self):
        self.start_http()
        staff = self.create_staff_account()
        pending_session = login_session(self.database, 'staff', self.password)

        def post_enrolment(action, payload):
            return self.post('/api/account/mfa/' + action, payload, token=pending_session)

        status, pending, _ = post_enrolment('start', {'password': self.password})
        self.assertEqual(status, 200, pending)
        self.assertEqual(post_enrolment('start', {'password': self.password})[:2], (200, pending))
        secret = pending['mfaSecret']
        self.assertEqual(self.database.execute('SELECT mfa_confirmed FROM accounts WHERE id=?', (staff,)).fetchone(), (0,))
        self.assertEqual(post_enrolment('confirm', {'code': 'invalid'})[0], 400)
        self.assertEqual(post_enrolment('confirm', {'code': code_at(secret, time.time())})[0], 200)
        self.assertIsNone(session_account(self.database, pending_session))
        token = login_session(self.database, 'staff', self.password, mfa_code=code_at(secret, time.time()))
        with self.assertRaises(PermissionError):
            remove_own_mfa(self.database, staff, 'wrong', code_at(secret, time.time()), session_token=token)
        remove_own_mfa(self.database, staff, self.password, code_at(secret, time.time()), session_token=token)
        self.assertIsNone(session_account(self.database, token, now=self.now))
        self.assertIsNotNone(login_session(self.database, 'staff', self.password, now=self.now))
        self.enrol_owner()
        owner_token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, self.now), now=self.now)
        with self.assertRaises(PermissionError):
            remove_own_mfa(self.database, self.owner, self.password, code_at(self.secret, self.now),
                           session_token=owner_token, timestamp=self.now)
        self.assertEqual(session_account(self.database, owner_token, now=self.now), self.owner)

    def test_email_codes_expire_and_remain_bound_to_the_saved_address(self):
        self.enrol_owner()
        self.database.execute("INSERT INTO account_profiles(account_id,email,email_verified) VALUES(?,?,1) "
                              "ON CONFLICT(account_id) DO UPDATE SET email=excluded.email,email_verified=1",
                              (self.owner, 'owner@example.test'))
        self.database.commit()
        code, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, code, 'recover', challenge_id=challenge,
                                password='Rejected password', mfa_code=code_at(self.secret, self.now),
                                now=self.now + TOKEN_SECONDS)
        self.database.execute('UPDATE account_profiles SET email=? WHERE account_id=?', ('changed@example.test', self.owner))
        self.database.commit()
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, code, 'recover', challenge_id=challenge,
                                password='Rejected password', mfa_code=code_at(self.secret, self.now), now=self.now)
        saved_hash = self.database.execute('SELECT password_hash FROM accounts WHERE id=?', (self.owner,)).fetchone()[0]
        self.assertTrue(verify_password(self.password, saved_hash))

    def test_voluntary_enrolment_start_rechecks_password_and_session(self):
        self.start_http()
        staff = self.create_staff_account()
        token = login_session(self.database, 'staff', self.password)
        replacement = hash_password('New fictional password')

        def start():
            return self.post('/api/account/mfa/start', {'password': self.password}, token=token)[0]

        for sql, parameters, status in (
            ('UPDATE accounts SET password_hash=? WHERE id=?', (replacement, staff), 400),
            ('DELETE FROM account_sessions WHERE account_id=?', (staff,), 403),
        ):
            with self.subTest(status=status):
                self.assertEqual(self.while_writer_changes(lambda db: db.execute(sql, parameters), start, http=True), status)
                self.assertEqual(self.database.execute('SELECT mfa_secret,mfa_confirmed FROM accounts WHERE id=?',
                                                       (staff,)).fetchone(), (None, 0))

    def test_voluntary_confirmation_proves_latest_secret_and_records_once(self):
        self.start_http()
        staff = self.create_staff_account()
        token = login_session(self.database, 'staff', self.password)
        _, old_secret = begin_mfa_enrolment(self.database, staff, self.password, session_token=token)
        old_code = code_at(old_secret, self.now)
        replacement = new_secret()
        while verify_code(replacement, old_code, timestamp=self.now):
            replacement = new_secret()

        def confirm(code, session=token):
            return self.post('/api/account/mfa/confirm', {'code': code}, token=session)[0]

        self.assertEqual(self.while_writer_changes(
            lambda db: db.execute('UPDATE accounts SET mfa_secret=? WHERE id=?', (replacement, staff)),
            lambda: confirm(old_code), http=True,
        ), 400)
        self.assertEqual(self.security_events('MFA enrolment confirmed'), 0)
        self.assertEqual(self.database.execute('SELECT mfa_secret,mfa_confirmed FROM accounts WHERE id=?',
                                               (staff,)).fetchone(), (replacement, 0))
        revoked = login_session(self.database, 'staff', self.password)
        current_code = code_at(replacement, time.time())
        self.assertEqual(self.while_writer_changes(
            lambda db: db.execute('DELETE FROM account_sessions WHERE token_hash=?',
                                  (hashlib.sha256(revoked.encode('ascii')).hexdigest(),)),
            lambda: confirm(current_code, revoked), http=True,
        ), 403)
        self.assertEqual(self.security_events('MFA enrolment confirmed'), 0)
        with ThreadPoolExecutor(max_workers=2) as pool:
            attempts = [pool.submit(confirm, current_code) for _ in range(2)]
            self.assertEqual(sorted(request.result(timeout=10) for request in attempts), [200, 403])
        self.assertEqual(self.security_events('MFA enrolment confirmed'), 1)
        self.assertIsNone(session_account(self.database, token))

    def test_waiting_required_confirmation_rechecks_mandate_and_pending_state(self):
        changes = (
            'DELETE FROM account_permission_overrides WHERE account_id=?',
            'UPDATE accounts SET active=0 WHERE id=?',
            'UPDATE accounts SET mfa_confirmed=1 WHERE id=?',
            'UPDATE accounts SET mfa_secret=NULL WHERE id=?',
            'UPDATE roles SET enabled=0 WHERE id=?',
            'DELETE FROM account_roles WHERE role_id=?',
        )
        for index, sql in enumerate(changes):
            with self.subTest(change=sql):
                username = f'staff-{index}'
                staff = self.create_staff_account(username)
                with self.database:
                    if index < 4:
                        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')", (staff,))
                        target = staff
                    else:
                        target = self.database.execute('INSERT INTO roles(role_key,name) VALUES(?,?)',
                                                       (username.replace('-', '_'), username)).lastrowid
                        self.database.execute('INSERT INTO account_roles VALUES(?,?)', (staff, target))
                _, secret = start_required_mfa_enrolment(self.database, username, self.password)
                with self.assertRaises(PermissionError):
                    self.while_writer_changes(
                        lambda db: db.execute(sql, (target,)),
                        lambda db: confirm_required_mfa_enrolment(db, username, self.password,
                                                                  code_at(secret, self.now), timestamp=self.now),
                    )
                self.assertEqual(self.security_events('MFA enrolment confirmed'), 0)

    def test_waiting_removal_rechecks_grants_account_and_session(self):
        changes = (
            "INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",
            "INSERT INTO account_permission_overrides VALUES(?,'Devices','edit')",
            'INSERT INTO account_roles VALUES(?,?)',
            'UPDATE accounts SET active=0 WHERE id=?',
            'UPDATE accounts SET mfa_confirmed=0 WHERE id=?',
            'DELETE FROM account_sessions WHERE account_id=?',
        )
        for index, sql in enumerate(changes):
            with self.subTest(change=sql):
                username = f'staff-{index}'
                staff = self.create_staff_account(username)
                token = login_session(self.database, username, self.password)
                _, secret = begin_mfa_enrolment(self.database, staff, self.password, session_token=token)
                code = code_at(secret, self.now)
                complete_mfa_enrolment(self.database, staff, code, session_token=token, timestamp=self.now)
                token = login_session(self.database, username, self.password, mfa_code=code, now=self.now)
                parameters = (staff,)
                if index == 2:
                    with self.database:
                        role = self.database.execute("INSERT INTO roles(role_key,name) VALUES('other','Other')").lastrowid
                    parameters = (staff, role)
                with self.assertRaises(PermissionError):
                    self.while_writer_changes(
                        lambda db: db.execute(sql, parameters),
                        lambda db: remove_own_mfa(db, staff, self.password, code, session_token=token, timestamp=self.now),
                    )
                self.assertEqual(self.database.execute('SELECT mfa_secret FROM accounts WHERE id=?',
                                                       (staff,)).fetchone(), (secret,))
                self.assertEqual(self.security_events('MFA removed by account owner'), 0)

    def test_waiting_sign_in_does_not_create_session_after_new_mfa_mandate(self):
        staff = self.create_staff_account()
        with self.assertRaises(MFAEnrolmentRequired):
            self.while_writer_changes(
                lambda db: db.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')", (staff,)),
                lambda db: login_session(db, 'staff', self.password, report_enrolment=True),
            )
        self.assertIsNone(self.database.execute('SELECT 1 FROM account_sessions WHERE account_id=?', (staff,)).fetchone())

    def test_waiting_http_password_change_cannot_overwrite_or_use_revoked_session(self):
        self.enrol_owner()
        self.start_http()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, time.time()))
        replacement = hash_password('Password from the other transaction')

        def change():
            return self.post('/api/account/password', dict(currentPassword=self.password, newPassword='New password'),
                             token=token)[0]

        for sql, parameters, status in (
            ('UPDATE accounts SET password_hash=? WHERE id=?', (replacement, self.owner), 400),
            ('DELETE FROM account_sessions WHERE account_id=?', (self.owner,), 403),
        ):
            with self.subTest(status=status):
                self.assertEqual(self.while_writer_changes(lambda db: db.execute(sql, parameters), change, http=True), status)
                self.assertEqual(self.database.execute('SELECT password_hash FROM accounts WHERE id=?',
                                                       (self.owner,)).fetchone(), (replacement,))
                self.assertEqual(self.security_events('Account password changed'), 0)

    def test_http_password_change_revokes_recovery_proof_in_the_same_commit(self):
        self.enrol_owner()
        self.start_http()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, time.time()))
        with self.database:
            self.database.execute("INSERT INTO account_profiles(account_id,email,email_verified) "
                                  "VALUES(?,'owner@example.test',1) ON CONFLICT(account_id) DO UPDATE SET "
                                  "email=excluded.email,email_verified=1", (self.owner,))
        code, _, challenge = issue_email_proof(self.database, self.owner, 'recover')
        observed = []

        class ObserveCommit(sqlite3.Connection):
            def commit(connection):
                super().commit()
                with closing(sqlite3.connect(self.path)) as observer:
                    observed.append(observer.execute(
                        'SELECT 1 FROM account_email_proofs WHERE challenge_id=?', (challenge,),
                    ).fetchone())

        with patch('backend.server.connect', side_effect=lambda: sqlite3.connect(self.path, factory=ObserveCommit)):
            status, body, _ = self.post('/api/account/password', dict(currentPassword=self.password,
                                        newPassword='New fictional password'), token=token)
        self.assertEqual(status, 200, body)
        self.assertEqual(observed, [None])
        self.assertEqual(self.security_events('Account password changed'), 1)
        self.assertIsNone(session_account(self.database, token))
        with self.assertRaises(ValueError):
            confirm_email_proof(self.database, code, 'recover', challenge_id=challenge,
                                password='Another password', mfa_code=code_at(self.secret, time.time()))

    def test_new_assisted_reset_supersedes_waiting_temporary_proof(self):
        self.enrol_owner()
        staff = self.create_staff_account()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, time.time()))
        reset_user_password(self.database, self.owner, token, staff, 'First temporary', 'First temporary')
        with self.assertRaises(PasswordChangeRequired) as issued:
            login_session(self.database, 'staff', 'First temporary', report_password_change=True)
        waiting = threading.Event()

        def complete():
            with closing(self.connect()) as db:
                db.set_trace_callback(lambda query: waiting.set() if query == 'BEGIN IMMEDIATE' else None)
                complete_password_change(db, issued.exception.proof, 'New personal', 'New personal')

        with ThreadPoolExecutor(max_workers=1) as pool:
            completion = []

            def record_and_wait(*args, **kwargs):
                record_actor_event(*args, **kwargs)
                completion.append(pool.submit(complete))
                self.assertTrue(waiting.wait(5))

            with patch('backend.permissions.record_actor_event', side_effect=record_and_wait):
                reset_user_password(self.database, self.owner, token, staff, 'Second temporary', 'Second temporary')
            with self.assertRaises(PermissionError):
                completion[0].result(timeout=10)
        with self.assertRaises(PasswordChangeRequired):
            login_session(self.database, 'staff', 'Second temporary', report_password_change=True)
        self.assertIsNone(login_session(self.database, 'staff', 'New personal'))

    def test_http_password_and_enrolment_steps_do_not_reset_attempt_limits(self):
        self.enrol_owner()
        self.start_http()
        owner = dict(username='owner', password=self.password)
        staff = self.create_staff_account()
        with self.database:
            self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')", (staff,))
        pending = dict(username='staff', password=self.password)
        clock = [100]
        with patch('backend.login_throttle.time.monotonic', side_effect=lambda: clock[0]):
            saved_secret = self.post('/api/login/mfa/start', pending)[1]['mfaSecret']
            for index in range(MAX_FAILURES):
                self.assertEqual(self.post('/api/login', owner)[1]['code'], 'mfa_required')
                self.assertEqual(self.post('/api/login/mfa/start', pending)[0], 200)
                self.assertEqual(self.post('/api/login', pending)[1]['status'], 'mfa enrolment required')
                for route, credentials in (('/api/login', owner), ('/api/login/mfa/confirm', pending)):
                    status, body, headers = self.post(route, dict(credentials, mfa_code='invalid'))
                    self.assertEqual(status, 401)
                    self.assertIsNone(headers.get('Set-Cookie'))
                    self.assertEqual(body.get('code') == 'login_throttled', index == MAX_FAILURES - 1)
            valid = dict(owner, mfa_code=code_at(self.secret, time.time()))
            self.assertEqual(self.post('/api/login', valid)[1]['code'], 'login_throttled')
            for route in ('/api/login', '/api/login/mfa/start', '/api/login/mfa/confirm'):
                payload = dict(pending, username=' STAFF ')
                if route.endswith('confirm'):
                    payload['mfa_code'] = code_at(saved_secret, time.time())
                status, body, headers = self.post(route, payload)
                self.assertEqual(status, 401)
                self.assertEqual(body['retry_after_minutes'], 15)
                self.assertIsNone(headers.get('Set-Cookie'))
            clock[0] += WINDOW_SECONDS
            self.assertEqual(self.post('/api/login', valid)[0], 200)
            self.assertEqual(self.post('/api/login/mfa/start', pending)[1]['mfaSecret'], saved_secret)
            valid_pending = dict(pending, mfa_code=code_at(saved_secret, time.time()))
            status, body, headers = self.post('/api/login/mfa/confirm', valid_pending)
            self.assertEqual((status, body['status'], headers.get('Set-Cookie')), (200, 'mfa enrolled', None))

    def test_http_prelogin_routes_share_the_failed_password_budget(self):
        self.start_http()
        self.create_staff_account()
        routes = ('/api/login', '/api/login/mfa/start', '/api/login/mfa/confirm')
        for attempt in range(MAX_FAILURES):
            route = routes[attempt % len(routes)]
            payload = dict(username='staff', password='Wrong fictional password')
            if route.endswith('confirm'):
                payload['mfa_code'] = 'invalid'
            status, body, headers = self.post(route, payload)
            self.assertEqual(status, 401)
            self.assertIsNone(headers.get('Set-Cookie'))
            self.assertEqual(body.get('code') == 'login_throttled', attempt == MAX_FAILURES - 1)
        self.assertEqual(self.post('/api/login', dict(username='Staff', password=self.password))[1]['code'],
                         'login_throttled')

    def test_concurrent_email_recovery_consumes_once_and_keeps_durable_budget(self):
        self.enrol_owner()
        with self.database:
            self.database.execute("INSERT INTO account_profiles(account_id,email,email_verified) "
                                  "VALUES(?,'owner@example.test',1) ON CONFLICT(account_id) DO UPDATE SET "
                                  "email=excluded.email,email_verified=1", (self.owner,))
        code, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
        mfa = code_at(self.secret, self.now)

        def recover(guess, challenge_id):
            with closing(self.connect()) as db:
                try:
                    confirm_email_proof(db, guess, 'recover', challenge_id=challenge_id,
                                        password='Recovered password', mfa_code=mfa, now=self.now)
                except ValueError:
                    return False
                return True

        with ThreadPoolExecutor(max_workers=MAX_FAILURES + 1) as pool:
            outcomes = list(pool.map(lambda _: recover(code, challenge), range(2)))
            self.assertCountEqual(outcomes, [True, False])
            _, _, challenge = issue_email_proof(self.database, self.owner, 'recover', now=self.now)
            self.assertFalse(any(pool.map(lambda _: recover('invalid', challenge), range(MAX_FAILURES + 1))))
        with closing(self.connect()) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM account_email_attempts WHERE account_id=? AND purpose='recover'",
                                        (self.owner,)).fetchone(), (MAX_FAILURES,))
            self.assertIsNone(issue_email_proof(db, self.owner, 'recover', now=self.now))

    def test_server_health_is_read_only_and_requires_current_administrator_mfa(self):
        self.enrol_owner()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, time.time()))
        self.create_staff_account()
        staff = login_session(self.database, 'staff', self.password)
        self.start_http()
        route = '/api/settings/server-health'

        def get(identity, expected, path=route):
            with closing(http.client.HTTPConnection(*self.address, timeout=10)) as client:
                client.request('GET', path, headers={'Cookie': session_cookie(identity)} if identity else {})
                response = client.getresponse()
                self.assertEqual(response.status, expected)
                self.assertEqual(response.getheader('Cache-Control'), 'no-store')
                return json.loads(response.read())

        with patch('backend.server.read_server_health') as collect:
            self.assertEqual(get(None, 200, '/health'), {'status': 'ok'})
            get(None, 401)
            get(staff, 403)
            self.assertEqual(self.post(route, {}, token=token)[0], 404)
            collect.assert_not_called()
        reading = get(token, 200)
        self.assertEqual(reading['version'], APPLICATION_RELEASE)
        self.assertGreater(reading['storage']['total'], 0)
        self.assertEqual(set(reading), {'version', 'system', 'architecture', 'kernel', 'uptime',
                                        'resources', 'storage', 'interfaces'})
        with self.database:
            self.database.execute('UPDATE accounts SET mfa_confirmed=0 WHERE id=?', (self.owner,))
        get(token, 401)
        with self.database:
            self.database.execute('UPDATE accounts SET mfa_confirmed=1 WHERE id=?', (self.owner,))
            self.database.execute('UPDATE account_sessions SET expires_at=0')
        get(token, 401)

    def test_onboarding_http_requires_live_admin_session_origin_and_csrf(self):
        self.enrol_owner()
        token = login_session(self.database, 'owner', self.password, mfa_code=code_at(self.secret, time.time()))
        staff = self.create_staff_account('onboarding-staff')
        staff_token = login_session(self.database, 'onboarding-staff', self.password)
        self.start_http()
        route = '/api/settings/onboarding'
        payload = {'expectedFeatures': dict.fromkeys(('devices','ipam','racks','suppliers','equipment_lifecycle','it_assets'), False)}
        payload['features'] = payload['expectedFeatures'].copy()
        for identity, expected in ((None, 401), (staff_token, 403), (token, 200)):
            with closing(http.client.HTTPConnection(*self.address, timeout=10)) as client:
                headers = {'Cookie': session_cookie(identity)} if identity else {}
                client.request('GET', route, headers=headers)
                response = client.getresponse()
                self.assertEqual(response.status, expected)
                response.read()
        for identity, origin in ((None, self.origin), (staff_token, self.origin), (token, 'https://other.test')):
            self.assertEqual(self.post(route, payload, token=identity, origin=origin)[0], 403)
        with closing(http.client.HTTPConnection(*self.address, timeout=10)) as client:
            client.request('POST', route, json.dumps(payload), {'Origin': self.origin,
                'Cookie': session_cookie(token), 'Content-Type': 'application/json'})
            response = client.getresponse()
            self.assertEqual(response.status, 403)
            response.read()
        self.assertEqual(self.post(route, payload, token=token)[0], 200)
        self.assertEqual(self.post(route, payload, token=token)[0], 409)
