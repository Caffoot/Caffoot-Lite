"""General requests reuse ticket safeguards without acquiring an equipment audience."""
import base64
import json
import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor
import unittest
from contextlib import closing
from unittest.mock import patch

import test_service_desk as fixtures
from backend.service_desk import (read_ticket, read_ticket_attachment, read_ticket_list, read_ticket_photo,
    read_ticket_equipment_choices, read_ticket_assignment_choices)
from backend.service_desk_access import ticket_scope_filter
from backend.service_desk_attachments import validate_ticket_attachments
from backend.service_desk_email import authorised_mailbox, employee_audience, send_ticket_email
from backend.service_desk_reads import read_unread_counts, conversation_read_proof, acknowledge_conversation, original_ticket_request
from backend.service_desk_reporting import read_service_desk_report
from backend.sessions import login_session


class GeneralRequestTests(unittest.TestCase):
    def setUp(self):
        fixtures.ServiceDeskTests.setUp(self)
        self.database.execute('PRAGMA foreign_keys=ON')
        self.assertEqual(self.database.execute('PRAGMA foreign_keys').fetchone(), (1,))

    write = fixtures.ServiceDeskTests.write
    start_http = fixtures.ServiceDeskTests.start_http
    request = fixtures.ServiceDeskTests.request
    create_it_reader = fixtures.ServiceDeskTests.create_it_reader

    def general(self, actor=None, scope='personal', **extra):
        return self.write(actor or self.employee, scope, dict(ticketKind='general', categoryId=self.category,
            subject='General fictional question', description='A private general request', **extra))['id']

    def all_off(self):
        with self.database:
            self.database.execute('UPDATE organisation_features SET enabled=0')

    def staff_id(self):
        return self.database.execute('SELECT id FROM staff_members WHERE account_id=?', (self.employee,)).fetchone()[0]

    def test_all_off_personal_creation_and_separate_it_creator(self):
        self.all_off()
        personal = self.general()
        behalf = self.general(self.owner, 'it', requesterStaffId=self.staff_id())
        for identity in (personal, behalf):
            ticket = read_ticket(self.database, self.employee, 'personal', identity)
            self.assertEqual(ticket['ticketKind'], 'general')
            self.assertNotIn('preview', ticket)
            self.assertTrue(all(ticket[field] is None for field in ('equipmentKind','equipmentId','equipmentLabel','equipmentType','affectedSoftware')))
            self.assertEqual(ticket['employee'], 'Morgan Reed')
            self.assertEqual(read_ticket(self.database, self.owner, 'it', identity)['id'], identity)
        self.assertEqual(read_ticket(self.database, self.employee, 'personal', behalf)['author'], 'owner')
        self.assertEqual(self.database.execute('SELECT requester_account_id FROM service_desk_tickets WHERE id=?', (behalf,)).fetchone(), (self.employee,))
        self.assertEqual(read_ticket_list(self.database, self.employee, 'department')['tickets'], [])
        self.assertEqual(read_ticket_list(self.database, self.owner, 'it', equipment_kind='device', equipment_id='laptop')['tickets'], [])
        choices = read_ticket_equipment_choices(self.database, self.owner)
        self.assertEqual(choices['equipment'], [])
        self.assertIn({'id': self.staff_id(), 'name':'Morgan Reed'}, choices['requesters'])
        self.assertTrue(all(set(row) == {'id','name'} for row in choices['requesters']))
        own_staff = self.database.execute('SELECT id FROM staff_members WHERE account_id=?', (self.owner,)).fetchone()[0]
        self.assertIn(own_staff, [row['id'] for row in choices['requesters']])

    def test_unnamed_requester_remains_distinct_from_creator_for_readers(self):
        with self.database:
            self.database.execute("UPDATE staff_members SET first_name='',last_name='' WHERE id=?", (self.staff_id(),))
        reader, _ = self.create_it_reader()
        for identity in (self.general(), self.general(self.owner, 'it', requesterStaffId=self.staff_id()),
                         self.write(self.owner, 'it', self.payload)['id']):
            ticket = read_ticket(self.database, reader, 'it', identity)
            self.assertFalse(ticket['canEdit'])
            self.assertEqual(ticket['employee'], '')
            personal = read_ticket(self.database, self.employee, 'personal', identity)
            self.assertEqual(personal['employee'], '')
            self.assertEqual(ticket['author'], personal['author'])
            event = read_ticket(self.database, reader, 'it', identity, 'history')['history'][0]
            self.assertEqual(event['author'], ticket['author'])
        self.assertEqual(ticket['author'], 'owner')

    def test_forged_and_mixed_payloads_preserve_database(self):
        for scope, extra in [('personal', {'requesterStaffId': self.staff_id()}), ('department', {}),
                             ('personal', {'createdBy': self.owner}), ('personal', {'employeeId': self.staff_id()}),
                             *[('personal', {field: None}) for field in ('equipmentKind','equipmentId','stockIssueId','associationId','affectedSoftware')]]:
            before = list(self.database.iterdump())
            with self.assertRaises((ValueError, LookupError)):
                self.general(scope=scope, **extra)
            self.assertEqual(list(self.database.iterdump()), before)
        for requester in (None, True, '', 'missing'):
            with self.assertRaises((ValueError, LookupError)):
                self.general(self.owner, 'it', requesterStaffId=requester)
        # Existing omitted-kind equipment payload remains valid and has no snapshot.
        equipment = self.write(self.employee, 'personal', self.payload)['id']
        self.assertEqual(self.database.execute('SELECT ticket_kind,requester_account_id FROM service_desk_tickets WHERE id=?', (equipment,)).fetchone(), ('equipment', None))

    def test_unlink_inactive_and_different_login_cannot_inherit_history(self):
        ticket = self.general()
        staff = self.staff_id()
        with self.database:
            other = self.database.execute("INSERT INTO accounts(username,password_hash) VALUES('other-requester','hash')").lastrowid
            self.database.execute("INSERT INTO departments(id,name) VALUES('same','Same Department')")
            self.database.execute("UPDATE staff_members SET department_id='same' WHERE id=?", (staff,))
            self.database.execute("INSERT INTO staff_members(first_name,department_id,account_id) VALUES('Other','same',?)", (other,))
        for actor, scope in ((other, 'personal'), (other, 'department'), (self.employee, 'department')):
            self.assertEqual(read_ticket_list(self.database, actor, scope)['filteredTotal'], 0)
            with self.assertRaises(LookupError):
                read_ticket(self.database, actor, scope, ticket)
        for change in ('account_id=NULL', 'active=0'):
            with self.database:
                self.database.execute(f'UPDATE staff_members SET {change} WHERE id=?', (staff,))
            self.assertEqual(read_ticket_list(self.database, self.employee, 'personal')['filteredTotal'], 0)
            self.assertIsNone(authorised_mailbox(self.database, 'personal', ticket, self.employee))
            with self.database:
                self.database.execute('UPDATE staff_members SET active=1,account_id=? WHERE id=?', (self.employee, staff))
            self.assertEqual(read_ticket(self.database, self.employee, 'personal', ticket)['id'], ticket)
        with self.database:
            self.database.execute('UPDATE staff_members SET account_id=NULL WHERE account_id=?', (other,))
            self.database.execute('UPDATE staff_members SET account_id=? WHERE id=?', (other, staff))
        self.assertEqual(read_ticket_list(self.database, other, 'personal')['filteredTotal'], 0)
        self.assertIsNone(authorised_mailbox(self.database, 'personal', ticket, other))

    def test_unlinked_request_remains_it_only_after_later_link(self):
        with self.database:
            self.database.execute("INSERT INTO staff_members(id,first_name) VALUES('unlinked','No Login')")
        ticket = self.general(self.owner, 'it', requesterStaffId='unlinked')
        self.assertEqual(self.database.execute('SELECT requester_account_id FROM service_desk_tickets WHERE id=?', (ticket,)).fetchone(), (None,))
        with self.database:
            self.database.execute('UPDATE staff_members SET account_id=NULL WHERE account_id=?', (self.employee,))
            self.database.execute("UPDATE staff_members SET account_id=? WHERE id='unlinked'", (self.employee,))
        with self.assertRaises(LookupError):
            read_ticket(self.database, self.employee, 'personal', ticket)
        self.assertEqual(read_ticket(self.database, self.owner, 'it', ticket)['id'], ticket)

    def test_permissions_assignment_lifecycle_private_updates_receipts_and_reporting(self):
        self.all_off()
        ticket = self.general()
        self.assertIn(self.owner, [row['id'] for row in read_ticket_assignment_choices(self.database, self.owner, ticket)['technicians']])
        self.write(self.owner, 'it', {'technicianId': self.owner}, ticket_id=ticket, action='assign')
        self.write(self.owner, 'it', {'priority':'High'}, ticket_id=ticket, action='priority')
        private = self.write(self.owner, 'it', {'body':'IT-only content'}, ticket_id=ticket, action='messages')['id']
        public = self.write(self.owner, 'it', {'body':'Public answer','employeeVisible':True}, ticket_id=ticket, action='messages')['id']
        messages = read_ticket(self.database, self.employee, 'personal', ticket, 'messages')
        self.assertEqual([row['id'] for row in messages['messages']], [public])
        history = read_ticket(self.database, self.employee, 'personal', ticket, 'history')
        self.assertNotIn('IT-only content', json.dumps(history))
        self.assertNotIn(str(private), [str(row['details'].get('messageId')) for row in history['history']])
        self.assertEqual(read_unread_counts(self.database, self.employee, 'personal')['tickets']['personal'], {str(ticket):1})
        proof = conversation_read_proof(self.database, self.employee, 'personal', ticket, 'test-session', messages['messages'])
        with self.database:
            self.database.execute('BEGIN IMMEDIATE')
            self.assertEqual(acknowledge_conversation(self.database, self.employee, 'personal', ticket, 'test-session', {'proof':proof}), {'unreadCount':0})
        self.write(self.owner, 'it', {'resolutionNote':'Resolved with advice'}, ticket_id=ticket, action='close')
        self.write(self.employee, 'personal', {}, ticket_id=ticket, action='reopen')
        self.assertEqual(read_ticket(self.database, self.employee, 'personal', ticket)['status'], 'Open')
        self.assertEqual(len(read_ticket(self.database, self.owner, 'it', ticket, 'history')['closureAttempts']), 1)
        fixtures.activate_deployment_timezone(self.database, 'UTC')
        self.assertEqual(read_service_desk_report(self.database, self.owner)['counts']['created'], 1)
        with self.database:
            self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Service Desk','deny')", (self.employee,))
        # Personal requester access is independent of an IT grant.
        self.assertEqual(read_ticket(self.database, self.employee, 'personal', ticket)['id'], ticket)
        with self.assertRaises(PermissionError):
            read_ticket(self.database, self.employee, 'it', ticket)
        with self.assertRaises(PermissionError):
            read_ticket_equipment_choices(self.database, self.employee)

    def test_sql_kind_and_identity_constraints_remain_strict(self):
        ticket = self.general()
        columns = 'created_by,created_by_label,category_id,category_label,subject,description,created_at,updated_at,ticket_kind,employee_id'
        for extra, values in (('', ''), (',device_id', ",'laptop'"), (',affected_software', ",'Editor'"), (',requester_account_id', ',-1')):
            with self.assertRaises(sqlite3.IntegrityError):
                self.database.execute(f"INSERT INTO service_desk_tickets({columns}{extra}) VALUES(1,'Creator',1,'Category','Subject','Description','2026-12-11','2026-12-11','general',?{values})", (None if not extra else self.staff_id(),))
        self.database.rollback()
        for field, value in (('ticket_kind', "'equipment'"), ('requester_account_id','NULL'), ('employee_id','NULL')):
            with self.assertRaises(sqlite3.IntegrityError):
                self.database.execute(f'UPDATE service_desk_tickets SET {field}={value} WHERE id=?', (ticket,))
            self.database.rollback()


    def test_http_audience_covers_every_child_route_and_revoked_read_edit(self):
        self.all_off()
        employee_token = login_session(self.database, 'morgan', 'Fictional staff password')
        reader, reader_token = self.create_it_reader()
        files = validate_ticket_attachments([{'filename':'private.txt', 'contents':base64.b64encode(b'Original attachment').decode()}])
        ticket = self.write(self.employee, 'personal', dict(ticketKind='general',categoryId=self.category,
            subject='Private general request',description='Original question'), attachments=files)['id']
        message = self.write(self.owner, 'it', {'body':'Private IT update'}, ticket_id=ticket, action='messages')['id']
        hidden_files = validate_ticket_attachments([{'filename':'internal.txt','contents':base64.b64encode(b'IT only').decode()}])
        self.write(self.owner, 'it', {'body':'Internal attachment'}, ticket_id=ticket, action='messages', attachments=hidden_files)
        attachment = self.database.execute("SELECT id FROM service_desk_attachments WHERE filename='private.txt'").fetchone()[0]
        hidden_attachment = self.database.execute("SELECT id FROM service_desk_attachments WHERE filename='internal.txt'").fetchone()[0]
        path = self.start_http()
        self.assertEqual(self.request('/api/service-desk/it/tickets/' + str(ticket), reader_token)[0], 200)
        self.assertEqual(self.request('/api/service-desk/it/tickets', reader_token, payload={})[0], 403)
        personal = '/api/service-desk/personal/tickets/' + str(ticket)
        self.assertEqual(self.request(personal+'/attachments/'+str(attachment), employee_token)[0], 200)
        for suffix in ('/attachments/'+str(hidden_attachment), '/messagephoto/'+str(message)):
            self.assertEqual(self.request(personal+suffix, employee_token)[0], 404)
        for mutation in ("UPDATE staff_members SET account_id=NULL WHERE account_id="+str(self.employee),
                         "INSERT OR REPLACE INTO account_permission_overrides VALUES("+str(reader)+",'Service Desk','deny')"):
            with closing(sqlite3.connect(path)) as db, db:
                db.execute(mutation)
        for token, scope in ((employee_token,'personal'),(reader_token,'it')):
            for suffix in ('','/messages','/history','/creatorphoto','/messagephoto/'+str(message),'/attachments/'+str(attachment)):
                self.assertIn(self.request('/api/service-desk/'+scope+'/tickets/'+str(ticket)+suffix, token)[0], (403,404))
            status, raw, _ = self.request('/api/service-desk/'+scope+'/tickets?search=Private', token)
            if scope == 'personal':
                self.assertEqual((status,json.loads(raw)['filteredTotal']), (200,0))
                self.assertEqual(self.request('/api/service-desk/personal/unread',token)[0],200)
            else:
                self.assertEqual(status,403)
        status, raw, _ = self.request('/api/session',employee_token)
        self.assertEqual(status,200)
        self.assertFalse(json.loads(raw)['can_use_my_tickets'])

    def test_verified_mailbox_uses_pinned_requester_and_live_access(self):
        ticket = self.general()
        with self.database:
            self.database.execute("UPDATE account_profiles SET email='morgan@example.test',email_verified=1 WHERE account_id=?", (self.employee,))
        self.assertEqual(authorised_mailbox(self.database,'personal',ticket,self.employee), ('morgan@example.test','Morgan Reed'))
        path = self.start_http()
        from backend.service_desk import TicketNotification
        smtp = {'itSupportEmail':'support@example.test'}
        with patch('backend.service_desk_email.read_delivery_settings', return_value=smtp), patch('backend.service_desk_email.deliver_email') as send:
            send_ticket_email(path,self.origin,ticket,TicketNotification('ticket-update', {'visible_update':'Visible answer'}))
            self.assertEqual(send.call_count,1)
            self.assertEqual(send.call_args.args[1], 'morgan@example.test')
            self.assertIn('General IT Request', send.call_args.args[3])
            with closing(sqlite3.connect(path)) as db, db:
                db.execute('UPDATE staff_members SET account_id=NULL WHERE account_id=?',(self.employee,))
            send.reset_mock()
            send_ticket_email(path,self.origin,ticket,TicketNotification('ticket-update', {'visible_update':'Visible answer'}))
            send.assert_not_called()

    def test_http_general_creation_csrf_and_session_projection_with_features_off(self):
        self.all_off()
        token = login_session(self.database,'morgan','Fictional staff password')
        self.start_http()
        payload = dict(ticketKind='general',categoryId=self.category,subject='Question',description='Request')
        for headers in ({'Origin':'https://other.test'}, {'X-CSRF-Token':'invalid'}, {'Cookie':''}):
            self.assertIn(self.request('/api/service-desk/personal/tickets', token,payload=payload,headers=headers)[0], (401,403))
        status, body, _ = self.request('/api/service-desk/personal/tickets',token,payload=payload)
        self.assertEqual(status,201,body)
        session = json.loads(self.request('/api/session',token)[1])
        self.assertTrue(session['can_use_my_tickets'])
        self.assertFalse(session['can_use_my_equipment'])
        self.assertFalse(session['can_enter_inventory'])
        self.assertEqual(self.request('/api/service-desk/department/tickets',token,payload=payload)[0],404)


    def test_waiting_http_create_rechecks_requester_and_session_under_lock(self):
        self.all_off()
        path = self.start_http()
        for sql, expected in (("UPDATE staff_members SET active=0 WHERE account_id="+str(self.employee),404),
                              ('DELETE FROM account_sessions',403)):
            with self.subTest(change=sql), closing(sqlite3.connect(path)) as writer:
                self.database.backup(writer)
                waiting = threading.Event()
                def connect():
                    db = sqlite3.connect(path,timeout=8)
                    db.execute('PRAGMA foreign_keys=ON')
                    db.set_trace_callback(lambda query: waiting.set() if query == 'BEGIN IMMEDIATE' else None)
                    return db
                writer.execute('BEGIN IMMEDIATE')
                writer.execute(sql)
                with ThreadPoolExecutor(max_workers=1) as pool, patch('backend.server.connect',side_effect=connect):
                    request = pool.submit(self.request, '/api/service-desk/it/tickets', self.token,
                        payload=dict(ticketKind='general',requesterStaffId=self.staff_id(),categoryId=self.category,
                                     subject='Question',description='Request'))
                    try:
                        self.assertTrue(waiting.wait(5))
                    finally:
                        writer.commit()
                    self.assertEqual(request.result(timeout=10)[0],expected)
                self.assertEqual(writer.execute('SELECT count(*) FROM service_desk_tickets').fetchone(), (0,))

    def test_general_account_deactivation_deletion_and_editor_only_creation(self):
        self.all_off()
        reader, _ = self.create_it_reader()
        with self.database:
            self.database.execute("UPDATE account_permission_overrides SET level='edit' WHERE account_id=? AND section='Service Desk'", (reader,))
        ticket = self.general(reader,'it',requesterStaffId=self.staff_id())
        self.assertEqual(read_ticket(self.database,self.employee,'personal',ticket)['author'],'receipt-reader')
        with self.database:
            self.database.execute('UPDATE accounts SET active=0 WHERE id=?',(self.employee,))
        with self.assertRaises(PermissionError):
            read_ticket(self.database,self.employee,'personal',ticket)
        with self.database:
            self.database.execute('DELETE FROM accounts WHERE id=?',(self.employee,))
        self.assertEqual(self.database.execute('SELECT requester_account_id FROM service_desk_tickets WHERE id=?',(ticket,)).fetchone(),(self.employee,))
        self.assertIsNone(self.database.execute("SELECT account_id FROM staff_members WHERE first_name='Morgan'").fetchone()[0])
        self.assertEqual(self.database.execute('PRAGMA foreign_key_check').fetchall(), [])
        self.assertEqual(read_ticket(self.database,reader,'it',ticket)['employee'],'Morgan Reed')
        with self.database:
            self.database.execute("UPDATE account_permission_overrides SET level='read' WHERE account_id=? AND section='Service Desk'",(reader,))
        with self.assertRaises(PermissionError):
            self.general(reader,'it',requesterStaffId=self.database.execute("SELECT id FROM staff_members WHERE first_name='Morgan'").fetchone()[0])
