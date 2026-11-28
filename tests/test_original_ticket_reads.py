"""Focused schema-32 and original submission receipt security/lifecycle checks."""
import base64
import sqlite3
import unittest
from unittest.mock import patch

from backend import schema
from backend.request_auth import csrf_for_session
from backend.service_desk_reads import conversation_read_proof, read_unread_counts
from backend.sessions import _digest
import test_service_desk_http as desk
import test_service_desk_schema as storage


class OriginalTicketSchemaTests(unittest.TestCase):
    setUp = storage.ServiceDeskSchemaTests.setUp

    def test_schema31_addition_preserves_every_original_table_and_restart(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 31):
            schema.initialise_database(db)
        db.executemany("INSERT INTO accounts(id,username,password_hash) VALUES(?,?,?)",
                       [(1, 'owner', 'hash'), (2, 'reader', 'hash')])
        ticket = storage.insert_ticket(db)
        message = db.execute("""INSERT INTO service_desk_messages
            (ticket_id,kind,actor_id,actor_label,created_at,employee_visible,body)
            VALUES(?,'Reply',1,'Owner','2026-11-28',1,'Original reply')""", (ticket,)).lastrowid
        db.execute("UPDATE accounts SET mfa_confirmed=1,mfa_secret='JBSWY3DPEHPK3PXP' WHERE id=2")
        db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
        db.executemany("INSERT INTO account_permission_overrides VALUES(2,?,'read')", [('Devices',), ('Service Desk',)])
        db.execute("INSERT INTO service_desk_message_reads VALUES(2,?)", (message,))
        db.execute("""INSERT INTO service_desk_attachments(ticket_id,message_id,filename,contents)
            VALUES(?,?,'original.txt',?)""", (ticket, message, b'Original attachment'))
        db.execute("""INSERT INTO service_desk_events(ticket_id,kind,actor_id,actor_label,happened_at,employee_visible,details)
            VALUES(?,'Created',1,'Owner','2026-11-28',1,'{}')""", (ticket,))
        db.commit()
        before = {name: db.execute(f'SELECT * FROM "{name}"').fetchall()
                  for (name,) in db.execute("SELECT name FROM sqlite_schema WHERE type='table'")
                  if name != 'schema_migrations'}
        schema.initialise_database(db)
        self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(), (32,))
        self.assertEqual(db.execute('SELECT * FROM service_desk_ticket_reads').fetchall(), [])
        for name, rows in before.items():
            self.assertEqual(db.execute(f'SELECT * FROM "{name}"').fetchall(), rows, name)
        self.assertEqual(read_unread_counts(db, 2, 'it')['tickets']['it'], {str(ticket): 1})
        db.executemany('INSERT INTO service_desk_ticket_reads VALUES(?,?)', [(1, ticket), (2, ticket)])
        for values in ((1, ticket), (999, ticket), (2, 999)):
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute('INSERT INTO service_desk_ticket_reads VALUES(?,?)', values)
        db.commit()
        saved = tuple(db.iterdump())
        schema.initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), saved)
        db.execute('DELETE FROM accounts WHERE id=2')
        self.assertEqual(db.execute('SELECT * FROM service_desk_ticket_reads').fetchall(), [(1, ticket)])
        self.assertEqual(db.execute('SELECT * FROM service_desk_message_reads').fetchall(), [])
        db.execute('DELETE FROM service_desk_tickets WHERE id=?', (ticket,))
        self.assertEqual(db.execute('SELECT * FROM service_desk_ticket_reads').fetchall(), [])
        self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
        self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])

    def test_failed_migration_is_atomic_and_marker_storage_and_rollback_fail_closed(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 31):
            schema.initialise_database(db)
        saved = tuple(db.iterdump())
        with patch('backend.schema.validate_ticket_reads', side_effect=RuntimeError('Receipt validation failed')):
            with self.assertRaisesRegex(RuntimeError, 'Receipt validation failed'):
                schema.initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), saved)
        schema.initialise_database(db)
        upgraded = tuple(db.iterdump())
        with patch.object(schema, 'SCHEMA_VERSION', 31):
            with self.assertRaisesRegex(RuntimeError, 'newer'):
                schema.initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), upgraded)
        db.execute('DROP INDEX service_desk_ticket_reads_ticket')
        db.commit()
        with self.assertRaisesRegex(RuntimeError, 'original-request receipt index'):
            schema.initialise_database(db)
        db.execute('DROP TABLE service_desk_ticket_reads')
        db.commit()
        with self.assertRaisesRegex(RuntimeError, 'original-request receipt schema'):
            schema.initialise_database(db)


class OriginalTicketHttpTests(unittest.TestCase):
    setUp = desk.ServiceDeskHttpTests.setUp
    request = desk.ServiceDeskHttpTests.request
    close_server = desk.ServiceDeskHttpTests.close_server
    create = desk.ServiceDeskHttpTests.create
    assign_device = desk.ServiceDeskHttpTests.assign_device
    hand_over = desk.ServiceDeskHttpTests.hand_over
    ticket_path = desk.ServiceDeskHttpTests.ticket_path
    save = desk.ServiceDeskHttpTests.save

    def unread(self, actor=3, scope='it'):
        status, data, _ = self.request(f'{desk.SERVICE_DESK}/{scope}/unread', actor=actor,
                                      headers={'X-CSRF-Token': csrf_for_session(self.tokens[actor])})
        self.assertEqual(status, 200, data)
        return data

    def original_receipts(self):
        with sqlite3.connect(self.path) as db:
            return db.execute('SELECT * FROM service_desk_ticket_reads ORDER BY account_id,ticket_id').fetchall()

    def test_no_reply_original_snapshot_accounts_creator_status_and_restart(self):
        self.assign_device()
        ticket = self.create()
        path = self.ticket_path('it', f'/{ticket}')
        for actor in (1, 2, 3):
            self.assertEqual(self.unread(actor)['tickets']['it'], {str(ticket): 1})
        self.assertEqual(self.unread(4, 'personal')['combined'], 0)
        self.assertEqual(self.request(path, actor=3)[1]['unreadCount'], 1)
        self.request(path+'/history', actor=3)
        snapshot = self.request(path+'/messages', actor=3)[1]
        self.assertEqual(snapshot['messages'], [])
        self.assertEqual(snapshot['originalRequest']['body'], desk.CREATE['description'])
        self.assertTrue(snapshot['readProof'])
        self.assertEqual(self.original_receipts(), [])  # GET/background is never acknowledgement.
        later = self.save('it', ticket, 'messages', {'body': 'Concurrent later reply'})[1]['id']
        self.assertEqual(self.save('it', ticket, 'read', {'proof': snapshot['readProof']}, actor=3)[1], {'unreadCount': 1})
        self.assertEqual(self.original_receipts(), [(3, ticket)])
        self.assertEqual(self.unread(2)['tickets']['it'], {str(ticket): 2})
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute('SELECT * FROM service_desk_message_reads').fetchall(), [])
            db.execute('PRAGMA foreign_keys=ON')
            schema.initialise_database(db)  # Another startup/connection preserves durable state.
            with patch('backend.service_desk_reads._PROOF_KEY', b'restarted-server-key'):
                self.assertEqual(read_unread_counts(db, 3, 'it')['tickets']['it'], {str(ticket): 1})
        latest = self.request(path+'/messages', actor=3)[1]
        self.assertEqual(self.save('it', ticket, 'read', {'proof': latest['readProof']}, actor=3)[1], {'unreadCount': 0})
        self.assertEqual(self.save('it', ticket, 'hold', {'reason': 'Waiting for Parts'})[0], 200)
        self.assertEqual(self.unread(3)['it'], 0)  # Status alone adds nothing.
        second = self.request(path+'/messages', actor=2)[1]
        self.assertEqual(self.save('it', ticket, 'read', {'proof': second['readProof']}, actor=2)[1], {'unreadCount': 0})
        self.assertEqual(self.original_receipts(), [(2, ticket), (3, ticket)])
        own = self.create('it', actor=2, subject='Technician submission')
        self.assertNotIn(str(own), self.unread(2)['tickets']['it'])
        self.assertEqual(self.unread(3)['tickets']['it'][str(own)], 1)
        self.assertEqual(self.original_receipts(), [(2, ticket), (3, ticket)])

    def test_attachments_count_once_existing_private_ticket_and_permission_change(self):
        self.assign_device()
        ticket = self.create(attachments=[{'filename': 'original.txt', 'contents': base64.b64encode(b'original').decode()}])
        self.assertEqual(self.unread()['tickets']['it'], {str(ticket): 1})
        path = self.ticket_path('it', f'/{ticket}')
        snapshot = self.request(path+'/messages', actor=3)[1]
        self.assertEqual(len(snapshot['attachments']), 1)
        self.assertEqual(len(snapshot['messages']), 1)
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=3 AND section='Service Desk'")
        self.assertEqual(self.save('it', ticket, 'read', {'proof': snapshot['readProof']}, actor=3)[0], 403)
        self.assertEqual(self.original_receipts(), [])
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE account_permission_overrides SET level='read' WHERE account_id=3 AND section='Service Desk'")
        self.assertEqual(self.unread()['tickets']['it'], {str(ticket): 1})
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
        self.assertEqual(self.save('it', ticket, 'read', {'proof': snapshot['readProof']}, actor=3)[0], 404)
        self.assertEqual(self.original_receipts(), [])
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
        latest = self.request(path+'/messages', actor=3)[1]
        self.assertEqual(self.save('it', ticket, 'read', {'proof': latest['readProof']}, actor=3)[1], {'unreadCount': 0})
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute('SELECT * FROM service_desk_message_reads').fetchall(), [])
        self.assertEqual(self.unread(2)['tickets']['it'], {str(ticket): 1})

    def test_original_proof_security_exact_submission_and_missing_display(self):
        self.assign_device()
        ticket = self.create()
        path = self.ticket_path('it', f'/{ticket}')
        snapshot = self.request(path+'/messages', actor=3)[1]
        proof = snapshot['readProof']
        self.assertEqual(self.save('it', ticket, 'read', {'proof': proof}, actor=2)[0], 403)
        original = self.tokens[3]
        alternate = 'a'*64
        with sqlite3.connect(self.path) as db:
            db.execute('INSERT INTO account_sessions VALUES(?,?,9999999999,1)', (_digest(alternate), 3))
            self.assertIsNone(conversation_read_proof(db, 3, 'it', ticket, original, []))
        self.tokens[3] = alternate
        self.assertEqual(self.save('it', ticket, 'read', {'proof': proof}, actor=3)[0], 403)
        self.tokens[3] = original
        for headers in ({'Origin': 'https://outside.example'}, {'X-CSRF-Token': ''}, {'Sec-Fetch-Site': 'cross-site'}):
            self.assertEqual(self.request(path+'/read', method='POST', actor=3, payload={'proof': proof}, headers=headers)[0], 403)
        with patch('backend.service_desk_reads._PROOF_SECONDS', 0):
            expired = self.request(path+'/messages', actor=3)[1]['readProof']
        self.assertEqual(self.save('it', ticket, 'read', {'proof': expired}, actor=3)[0], 403)
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE service_desk_tickets SET description='Changed original' WHERE id=?", (ticket,))
        self.assertEqual(self.save('it', ticket, 'read', {'proof': proof}, actor=3)[0], 403)
        self.assertEqual(self.original_receipts(), [])
        self.assertEqual(self.unread()['tickets']['it'], {str(ticket): 1})
