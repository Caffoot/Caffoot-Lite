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
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from backend.account_email import TOKEN_SECONDS, confirm_email_proof, email_proof_secret, issue_email_proof
from backend.account_security import (begin_mfa_enrolment, change_own_password, complete_mfa_enrolment,
                                      confirm_required_mfa_enrolment, remove_own_mfa, start_required_mfa_enrolment)
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, hash_password, verify_password
from backend.authentication import MFACodeRequired, MFAEnrolmentRequired, authenticate
from backend.http_security import COOKIE_NAME, read_session_cookie, session_cookie
from backend.login_throttle import LoginThrottle, MAX_FAILURES, WINDOW_SECONDS
from backend.mfa import code_at, provisioning_uri, verify_code
from backend.request_auth import authorised_mutation, csrf_for_session, logout
from backend.schema import initialise_database
from backend.server import Handler, validate_public_origin
from backend.sessions import (PASSWORD_CHANGE_SECONDS, SESSION_SECONDS, PasswordChangeRequired,
                              complete_password_change, login_session, session_account)


class AuthenticationTests(unittest.TestCase):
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
        with patch('backend.server.DB_PATH', self.path), patch('backend.server.PUBLIC_ORIGIN', 'https://example.test'):
            server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for origin, content_type, payload, expected in [
                    ('https://other.test', 'application/json', {}, 403),
                    ('https://example.test', 'text/plain', {}, 415),
                    ('https://example.test', 'application/json', [], 400),
                    ('https://example.test', 'application/json', {'username': 'owner', 'password': 'wrong'}, 401),
                    ('https://example.test', 'application/json', {'username': 'owner', 'password': self.password,
                     'mfa_code': code_at(self.secret, time.time())}, 200)]:
                    with self.subTest(expected=expected):
                        client = http.client.HTTPConnection(*server.server_address)
                        try:
                            client.request('POST', '/api/login', json.dumps(payload),
                                           {'Origin': origin, 'Content-Type': content_type})
                            response = client.getresponse()
                            self.assertEqual(response.status, expected, response.read())
                            self.assertEqual(response.getheader('X-Frame-Options'), 'DENY')
                            if expected == 200:
                                self.assertIsNotNone(read_session_cookie(response.getheader('Set-Cookie')))
                        finally:
                            client.close()
            finally:
                server.shutdown()
                server.server_close()
                thread.join()

    def test_voluntary_mfa_and_required_account_cannot_remove_it(self):
        self.database.execute('INSERT INTO accounts(id,username,password_hash) VALUES(2,?,?)',
                              ('staff', hash_password(self.password)))
        self.database.commit()
        secret = begin_mfa_enrolment(self.database, 2, self.password)
        self.assertEqual(self.database.execute('SELECT mfa_confirmed FROM accounts WHERE id=2').fetchone()[0], 0)
        with self.assertRaises(ValueError):
            complete_mfa_enrolment(self.database, 2, 'invalid', timestamp=self.now)
        complete_mfa_enrolment(self.database, 2, code_at(secret, self.now), timestamp=self.now)
        token = login_session(self.database, 'staff', self.password, mfa_code=code_at(secret, self.now), now=self.now)
        with self.assertRaises(PermissionError):
            remove_own_mfa(self.database, 2, 'wrong', code_at(secret, self.now), session_token=token, timestamp=self.now)
        remove_own_mfa(self.database, 2, self.password, code_at(secret, self.now), session_token=token, timestamp=self.now)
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
