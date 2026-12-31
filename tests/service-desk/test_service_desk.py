"""Check ticket conversations, audience changes and the retained service history."""
import base64
import http.client
from io import BytesIO
import zipfile
import json
import sqlite3
import tempfile
import threading
import time
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from zoneinfo import ZoneInfo

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.device_assignments import assign_devices
from backend.device_handovers import device_handover_context, reassign_device
from backend.device_saves import create_device
from backend.http_security import COOKIE_NAME
from backend.mfa import code_at
from backend.profiles import save_profile_photo, read_profile_photo, remove_profile_photo
from backend.device_assignments import read_assignments
from backend.stock_intake import receive_stock, stock_item, update_stock_readiness
from backend.stock_circulation import issue_stock
from backend.request_auth import csrf_for_session
from backend.roles import confirm_role_change, preview_role_change
from backend.schema import initialise_database
from backend.service_desk import (read_ticket, read_ticket_attachment, read_ticket_categories,
                                  read_ticket_equipment_choices, read_ticket_list, save_ticket_request)
from backend.service_desk_email import authorised_mailbox
from backend.service_desk_attachments import validate_ticket_attachments
from backend.service_desk_calendar import DEFAULT_WORKING_HOURS, activate_deployment_timezone, eligible_working_time
from backend.service_desk_reads import acknowledge_conversation, conversation_read_proof, read_unread_counts
from backend.service_desk_reporting import read_service_desk_report, save_report_period
from backend.server import Handler
from backend.sessions import _digest, login_session
from backend.staff_directory import save_department, save_staff_member, read_staff_member
from uuid import uuid4
from enabled_inventory import enable_inventory_features


def office_example(extension, strict=False, *, relationship=None, namespace=None,
                   mode='Internal', declaration='', extra=None):
    """Build small independent Word and Excel examples without an Office dependency."""
    base = 'http://purl.oclc.org/ooxml' if strict else 'http://schemas.openxmlformats.org'
    year = '' if strict else '/2006'
    relations = f'{base}/officeDocument{year}/relationships'
    package = 'http://schemas.openxmlformats.org/package/2006'
    mime = 'application/vnd.openxmlformats-officedocument'
    parts = {}
    if extension == 'docx':
        part, kind = 'word/document.xml', 'wordprocessingml.document'
        namespace = namespace or f'{base}/wordprocessingml{year}/main'
        document = (f'<w:document xmlns:w="{namespace}"><w:body><w:p><w:r><w:t>Training</w:t>'
                    '</w:r></w:p></w:body></w:document>')
        sheet = ''
    else:
        part, kind = 'xl/workbook.xml', 'spreadsheetml.sheet'
        namespace = namespace or f'{base}/spreadsheetml{year}/main'
        document = (f'<workbook xmlns="{namespace}" xmlns:r="{relations}"><sheets>'
                    '<sheet name="Training" sheetId="1" r:id="rId1"/></sheets></workbook>')
        sheet = (f'<Override PartName="/xl/worksheets/sheet1.xml" '
                 f'ContentType="{mime}.spreadsheetml.worksheet+xml"/>')
        parts['xl/worksheets/sheet1.xml'] = f'<worksheet xmlns="{namespace}"><sheetData/></worksheet>'
        parts['xl/_rels/workbook.xml.rels'] = (
            f'<Relationships xmlns="{package}/relationships"><Relationship Id="rId1" '
            f'Type="{relations}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
    parts[part] = declaration + document
    parts['[Content_Types].xml'] = (
        f'<Types xmlns="{package}/content-types"><Default Extension="xml" ContentType="application/xml"/>'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        f'<Override PartName="/{part}" ContentType="{mime}.{kind}.main+xml"/>{sheet}</Types>')
    relationship = relationship or relations + '/officeDocument'
    parts['_rels/.rels'] = (
        f'<Relationships xmlns="{package}/relationships"><Relationship Id="rId1" '
        f'Type="{relationship}" TargetMode="{mode}" Target="{part}"/></Relationships>')
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as archive:
        for name, data in {**parts, **(extra or {})}.items():
            archive.writestr(name, data)
    return buffer.getvalue()


def upload(filename, contents):
    return dict(filename=filename, contents=base64.b64encode(contents).decode())


class ServiceDeskTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        person = save_staff_member(self.database, self.owner, self.token,
            dict(firstName='Morgan', lastName='Reed', login=dict(username='morgan', password='Fictional staff password')))
        self.employee = person['accountId']
        create_device(self.database, self.owner, dict(id='laptop', name='Fictional Laptop', type='Laptop',
            mountType='Not Applicable', primaryIp='', location='Office', notes='Private inventory note'))
        assign_devices(self.database, self.owner, self.token,
                       dict(recipientKind='staff', recipientId=person['id'], devices=[dict(id='laptop', revision=0)]))
        self.category = read_ticket_categories(self.database, self.employee, 'personal')['categories'][0]['id']
        self.payload = dict(equipmentKind='device', equipmentId='laptop', categoryId=self.category,
                            subject='Fictional fault', description='Original employee request')

    def write(self, actor, scope, payload, **options):
        # The HTTP service owns the transaction; use the same boundary around real ticket operations.
        with self.database:
            self.database.execute('BEGIN IMMEDIATE')
            return save_ticket_request(self.database, actor, scope, payload, **options)

    def start_http(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        path = Path(directory) / 'service-desk.sqlite3'
        with closing(sqlite3.connect(path)) as db:
            self.database.backup(db)
        self.origin = 'https://caffoot.example'
        self.enterContext(patch.multiple('backend.server', DB_PATH=path, PUBLIC_ORIGIN=self.origin))
        server = self.enterContext(ThreadingHTTPServer(('127.0.0.1', 0), Handler))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(server.shutdown)
        self.address = server.server_address
        return path

    def request(self, route, token, *, payload=None, headers=None):
        supplied = {'Origin': self.origin, 'Cookie': COOKIE_NAME + '=' + token,
                    'X-CSRF-Token': csrf_for_session(token)}
        if payload is not None:
            supplied['Content-Type'] = 'application/json'
        supplied.update(headers or {})
        with closing(http.client.HTTPConnection(*self.address, timeout=10)) as client:
            client.request('GET' if payload is None else 'POST', route,
                           None if payload is None else json.dumps(payload), supplied)
            response = client.getresponse()
            return response.status, response.read(), response.headers

    def create_it_reader(self):
        reader = self.database.execute(
            "INSERT INTO accounts(username,password_hash,mfa_secret,mfa_confirmed) "
            "VALUES('receipt-reader','fixture hash','fixture secret',1)"
        ).lastrowid
        self.database.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',
                                  [(reader, section, 'read') for section in ('Devices', 'Service Desk')])
        token = uuid4().hex * 2
        self.database.execute('INSERT INTO account_sessions VALUES(?,?,9999999999,1)', (_digest(token), reader))
        self.database.commit()
        return reader, token

    def transfer_laptop(self, connection):
        department = save_department(connection, self.owner, self.token, {'name': 'New holder'})
        context = device_handover_context(connection, self.owner, 'laptop')
        reassign_device(connection, self.owner, self.token, dict(operationId=uuid4().hex, deviceId='laptop',
            version=context['version'], recipientKind='department', recipientId=department['id'],
            handedOverOn=datetime.now(timezone.utc).date().isoformat(), readyConfirmed=True,
            checks=dict(cleanedWorking=True, dataPreparationConfirmed=True), note='Prepared for new holder'))

    def test_conversation_privacy_original_request_and_unread_receipts(self):
        ticket = self.write(self.employee, 'personal', self.payload)['id']
        self.assertEqual(read_unread_counts(self.database, self.owner, 'it')['it'], 1)
        # Email delivery rechecks the live audience and verified mailbox, not just a recorded recipient.
        self.database.execute("UPDATE account_profiles SET email='morgan@example.test',email_verified=0 WHERE account_id=?", (self.employee,))
        self.database.commit()
        self.assertIsNone(authorised_mailbox(self.database, 'personal', ticket, self.employee))
        self.database.execute('UPDATE account_profiles SET email_verified=1 WHERE account_id=?', (self.employee,))
        self.database.commit()
        self.assertEqual(authorised_mailbox(self.database, 'personal', ticket, self.employee), ('morgan@example.test', 'Morgan Reed'))
        self.assertIsNone(authorised_mailbox(self.database, 'it', ticket, self.owner, require_current_assignee=True))
        private = self.write(self.owner, 'it', {'body': 'Private technician note'}, ticket_id=ticket, action='messages')['id']
        public = self.write(self.owner, 'it', {'body': 'Visible update', 'employeeVisible': True}, ticket_id=ticket, action='messages')['id']
        conversation = read_ticket(self.database, self.employee, 'personal', ticket, 'messages')
        self.assertEqual([item['id'] for item in conversation['messages']], [public])
        self.assertNotIn('originalRequest', conversation)
        internal = read_ticket(self.database, self.owner, 'it', ticket, 'messages')
        self.assertEqual(internal['originalRequest']['body'], 'Original employee request')
        self.assertEqual(len(internal['messages']), 2)
        proof = conversation_read_proof(self.database, self.employee, 'personal', ticket, 'employee-session', conversation['messages'])
        self.assertIsNotNone(proof)
        with self.assertRaises(PermissionError), self.database:
            self.database.execute('BEGIN IMMEDIATE')
            acknowledge_conversation(self.database, self.employee, 'personal', ticket, 'different-session', {'proof': proof})
        self.write(self.owner, 'it', {'body': 'Newer update', 'employeeVisible': True}, ticket_id=ticket, action='messages')
        with self.database:
            self.database.execute('BEGIN IMMEDIATE')
            result = acknowledge_conversation(self.database, self.employee, 'personal', ticket, 'employee-session', {'proof': proof})
        self.assertEqual(result['unreadCount'], 1)
        reviewed_note = next(item for item in internal['messages'] if item['id'] == private)
        self.write(self.owner, 'it', {'body': 'Corrected private note', 'expectedEditedAt': reviewed_note['editedAt']},
                   ticket_id=ticket, action='messages', message_id=private)
        history = read_ticket(self.database, self.employee, 'personal', ticket, 'history')
        self.assertNotIn('Private technician note', str(history))
        self.assertIn('Private technician note', str(read_ticket(self.database, self.owner, 'it', ticket, 'history')))
        with self.assertRaises(LookupError):
            self.write(self.employee, 'personal', {'body': 'Forbidden'}, ticket_id=ticket, action='messages', message_id=public)

    def test_lifecycle_validation_conflicts_and_closure_history(self):
        ticket = self.write(self.employee, 'personal', self.payload)['id']
        before = list(self.database.iterdump())
        for action, payload, exception in [('close', {'resolutionNote': ''}, ValueError),
                                          ('resume', {}, FileExistsError),
                                          ('priority', {'priority': 'Urgent'}, ValueError),
                                          ('assign', {'technicianId': self.employee}, ValueError),
                                          ('priority', {'priority': 'High', 'expectedUpdatedAt': 'stale'}, FileExistsError)]:
            with self.subTest(action=action), self.assertRaises(exception):
                self.write(self.owner, 'it', payload, ticket_id=ticket, action=action)
            self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(PermissionError):
            self.write(self.employee, 'personal', {'priority': 'High'}, ticket_id=ticket, action='priority')
        self.write(self.owner, 'it', {'technicianId': self.owner}, ticket_id=ticket, action='assign')
        self.assertEqual(read_ticket(self.database, self.owner, 'it', ticket)['status'], 'In Progress')
        self.write(self.owner, 'it', {'reason': 'Waiting for Parts', 'explanation': 'Private supplier detail'}, ticket_id=ticket, action='hold')
        with self.assertRaises(FileExistsError):
            self.write(self.owner, 'it', {'resolutionNote': 'Premature'}, ticket_id=ticket, action='close')
        self.write(self.owner, 'it', {}, ticket_id=ticket, action='resume')
        self.write(self.owner, 'it', {'resolutionNote': 'First resolution'}, ticket_id=ticket, action='close')
        with self.assertRaises(FileExistsError):
            self.write(self.employee, 'personal', {'body': 'Reply to closed ticket'}, ticket_id=ticket, action='messages')
        self.write(self.employee, 'personal', {}, ticket_id=ticket, action='reopen')
        self.write(self.owner, 'it', {'resolutionNote': 'Second resolution'}, ticket_id=ticket, action='close')
        self.assertEqual(len(read_ticket(self.database, self.owner, 'it', ticket, 'history')['closureAttempts']), 2)
        self.assertNotIn('Private supplier detail', str(read_ticket(self.database, self.employee, 'personal', ticket, 'history')))
        self.assertEqual(read_ticket_list(self.database, self.owner, 'it', status='Closed')['filteredTotal'], 1)
        self.assertEqual(read_ticket_list(self.database, self.owner, 'it', search='%')['filteredTotal'], 0)
        # Removing custody immediately removes the former holder's access to the conversation.
        self.transfer_laptop(self.database)
        with self.assertRaises(LookupError):
            read_ticket(self.database, self.employee, 'personal', ticket)
        self.assertEqual(read_ticket_list(self.database, self.employee, 'personal')['tickets'], [])
        self.assertIsNone(authorised_mailbox(self.database, 'personal', ticket, self.employee))

    def test_attachment_validation_audience_removal_and_retained_limit(self):
        encoded = base64.b64encode(b'Fictional diagnostic text\n').decode()
        attachments = validate_ticket_attachments([dict(filename='diagnostic.txt', contents=encoded)])
        ticket = self.write(self.employee, 'personal', self.payload, attachments=attachments)['id']
        files = read_ticket(self.database, self.employee, 'personal', ticket, 'messages')['attachments']
        identity = files[0]['id']
        self.assertEqual(read_ticket_attachment(self.database, self.employee, 'personal', ticket, identity), attachments[0])
        for filename, contents in [('../secret.txt', encoded), ('script.html', encoded), ('fake.png', encoded),
                                   ('empty.txt', ''), ('valid.txt', 'not base64')]:
            with self.subTest(filename=filename), self.assertRaises(ValueError):
                validate_ticket_attachments([dict(filename=filename, contents=contents)])
        before = list(self.database.iterdump())
        with patch('backend.service_desk_attachments.MAX_RETAINED_TICKET_BYTES', 1):
            with self.assertRaises(ValueError):
                self.write(self.owner, 'it', {'body': 'Extra file'}, ticket_id=ticket, action='messages', attachments=attachments)
        self.assertEqual(list(self.database.iterdump()), before)
        self.write(self.owner, 'it', {}, ticket_id=ticket, action='attachments', message_id=identity)
        with self.assertRaises(LookupError):
            read_ticket_attachment(self.database, self.employee, 'personal', ticket, identity)
        self.assertIn('diagnostic.txt', str(read_ticket(self.database, self.owner, 'it', ticket, 'history')))

    def test_office_package_boundaries(self):
        for ext, family in [('docx', 'wordprocessingml'), ('xlsx', 'spreadsheetml')]:
            filename = 'Training.' + ext
            for strict in (False, True):
                valid = office_example(ext, strict)
                self.assertEqual(validate_ticket_attachments([upload(filename, valid)]), [(filename, valid)])
            wrong = 'xlsx' if ext == 'docx' else 'docx'
            for example in [
                office_example(wrong), b'Plain text', valid[:-30],
                office_example(ext, relationship='http://schemas.openxmlformats.org/officeDocument/relationships/officeDocument'),
                office_example(ext, namespace=f'http://schemas.openxmlformats.org/{family}/main'),
                office_example(ext, namespace=f'http://purl.oclc.org/ooxml/{family}/main'),
                office_example(ext, mode='External'), office_example(ext, declaration='<!DOCTYPE example>'),
                office_example(ext, extra={'_RELS/.RELS': ''}),
                office_example(ext, extra={'word/vbaProject.bin': b'placeholder'}),
                office_example(ext, extra={'[Content_Types].xml': '<Types/>'}),
            ]:
                with self.assertRaises(ValueError):
                    validate_ticket_attachments([upload(filename, example)])
            with patch('backend.service_desk_attachments.MAX_TICKET_ATTACHMENT_BYTES', len(valid) - 1):
                with self.assertRaises(ValueError):
                    validate_ticket_attachments([upload(filename, valid)])

    def test_office_uploads_and_downloads_follow_the_current_ticket_audience(self):
        employee = login_session(self.database, 'morgan', 'Fictional staff password')
        staff = self.database.execute('SELECT id FROM staff_members WHERE account_id=?', (self.employee,)).fetchone()[0]
        general = dict(ticketKind='general', subject='Training', description='Files', categoryId=self.category)
        path = self.start_http()
        db = self.enterContext(closing(sqlite3.connect(path)))
        db.execute('PRAGMA foreign_keys=ON')
        examples = {f'Training.{ext}': office_example(ext) for ext in ('docx', 'xlsx')}
        files = [upload(name, data) for name, data in examples.items()]

        def submit(route, token, payload, expected):
            before = list(db.iterdump())
            bad = files + [upload('Renamed.docx', b'Only text')]
            self.assertEqual(self.request(route, token, payload=dict(payload, attachments=bad))[0], 400)
            self.assertEqual(list(db.iterdump()), before)
            status, body, _ = self.request(route, token, payload=dict(payload, attachments=files))
            self.assertEqual(status, expected, body)
            return json.loads(body)

        def exercise(scope, payload, audience):
            base = '/api/service-desk/' + scope + '/tickets'
            result = submit(base, self.token if scope == 'it' else employee, payload, 201)
            personal = f"/api/service-desk/{audience}/tickets/{result['id']}"
            it = f"/api/service-desk/it/tickets/{result['id']}"
            submit(personal + '/messages', employee, dict(body='Training reply'), 200)
            submit(it + '/messages', self.token, dict(body='Shared update', employeeVisible=True), 200)
            submit(it + '/messages', self.token, dict(body='Internal note'), 200)
            self.assertEqual(self.request(it + '/assign', self.token, payload=dict(technicianId=self.owner))[0], 200)
            self.assertEqual(self.request(it + '/close', self.token, payload=dict(resolutionNote='Resolved'))[0], 200)
            closed = list(db.iterdump())
            for url, token, fields in [(personal, employee, {}), (it, self.token, {'employeeVisible': True})]:
                reply = dict(body='Visible reply', attachments=files, **fields)
                self.assertEqual(self.request(url + '/messages', token, payload=reply)[0], 409)
                self.assertEqual(list(db.iterdump()), closed)
            submit(it + '/messages', self.token, dict(body='Internal note after closure'), 200)
            public_files = json.loads(self.request(personal + '/messages', employee)[1])['attachments']
            all_files = json.loads(self.request(it + '/messages', self.token)[1])['attachments']
            self.assertEqual((len(public_files), len(all_files)), (6, 10))
            self.assertEqual(public_files, all_files[:6])
            for index, attachment in enumerate(all_files):
                suffix = f"/attachments/{attachment['id']}"
                expected = examples[attachment['filename']]
                self.assertEqual(self.request(it + suffix, self.token)[:2], (200, expected))
                status, data, headers = self.request(personal + suffix, employee)
                if index < 6:
                    self.assertEqual((status, data), (200, expected))
                    self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
                else:
                    self.assertEqual(status, 404)
            return personal + f"/attachments/{public_files[0]['id']}"

        original = exercise('personal', self.payload, 'personal')
        exercise('it', self.payload, 'personal')
        private = exercise('personal', general, 'personal')
        exercise('it', dict(general, requesterStaffId=staff), 'personal')
        self.transfer_laptop(db)
        self.assertEqual(self.request(original, employee)[0], 404)
        self.assertEqual(self.request(private, employee)[0], 200)
        with db:
            db.execute("UPDATE staff_members SET department_id=(SELECT id FROM departments WHERE name='New holder') "
                       "WHERE account_id=?", (self.employee,))
        department = exercise('department', self.payload, 'department')
        with db:
            db.execute('UPDATE staff_members SET department_id=NULL WHERE account_id=?', (self.employee,))
        self.assertEqual(self.request(department, employee)[0], 404)

    def test_calendar_working_time_and_reporting(self):
        zone = ZoneInfo('Europe/London')
        start = datetime(2026, 12, 3, 8, tzinfo=timezone.utc)
        end = datetime(2026, 12, 4, 18, tzinfo=timezone.utc)
        self.assertEqual(eligible_working_time(start, end, zone, DEFAULT_WORKING_HOURS, {}), timedelta(hours=16))
        self.assertEqual(eligible_working_time(start, end, zone, DEFAULT_WORKING_HOURS, {'2026-12-04': 'Closed'}), timedelta(hours=8))
        # Clock changes count real elapsed support time rather than assuming every local hour exists once.
        sunday_hours = [dict(enabled=True, start='00:00', end='04:00') for _ in range(7)]
        for start, end, expected in [
            (datetime(2026, 3, 29, 0, tzinfo=timezone.utc), datetime(2026, 3, 29, 3, tzinfo=timezone.utc), 3),
            (datetime(2026, 10, 24, 23, tzinfo=timezone.utc), datetime(2026, 10, 25, 4, tzinfo=timezone.utc), 5)]:
            with self.subTest(start=start):
                self.assertEqual(eligible_working_time(start, end, zone, sunday_hours, {}), timedelta(hours=expected))
        activate_deployment_timezone(self.database, 'Europe/London', at='2026-01-01T00:00:00.000000Z')
        with patch('backend.service_desk.utc_timestamp', return_value='2026-12-03T10:00:00.000000Z'):
            ticket = self.write(self.employee, 'personal', self.payload)['id']
        with patch('backend.service_desk.utc_timestamp', return_value='2026-12-03T11:00:00.000000Z'):
            self.write(self.owner, 'it', {'resolutionNote': 'Resolved'}, ticket_id=ticket, action='close')
        with self.database:
            save_report_period(self.database, self.owner, {'period': 'today'})
        report = read_service_desk_report(self.database, self.owner, now=datetime(2026, 12, 3, 12, tzinfo=timezone.utc))
        self.assertEqual(report['counts'], {'created': 1, 'closed': 1, 'reopened': 0})
        self.assertEqual(report['averageSeconds'], 3600)
        with self.assertRaises(ValueError):
            save_report_period(self.database, self.owner, {'period': 'custom', 'from': '2026-12-04', 'to': '2026-12-03'})

    def test_original_request_http_acknowledgement_requires_current_exact_snapshot(self):
        # Reuse the existing custody and ticket setup. Two real sessions and a
        # separate account must not be able to reuse another reader's proof.
        ticket = self.write(self.employee, 'personal', self.payload)['id']
        reader, reader_token = self.create_it_reader()
        alternate_token = uuid4().hex * 2
        with self.database:
            self.database.execute('INSERT INTO account_sessions VALUES(?,?,9999999999,1)',
                                  (_digest(alternate_token), reader))
        self.assertIsNone(conversation_read_proof(self.database, reader, 'it', ticket, reader_token, []))
        filename = self.start_http()
        path = f'/api/service-desk/it/tickets/{ticket}'

        def request(route, *, token=reader_token, payload=None, headers=None):
            status, body, _ = self.request(route, token, payload=payload, headers=headers)
            return status, json.loads(body)

        def receipts():
            with closing(sqlite3.connect(filename)) as db:
                return db.execute('SELECT account_id,ticket_id FROM service_desk_ticket_reads ORDER BY account_id').fetchall()

        def unread(token=reader_token):
            status, result = request('/api/service-desk/it/unread', token=token)
            self.assertEqual(status, 200, result)
            return result['tickets']['it']

        self.assertEqual(unread(), {str(ticket): 1})
        self.assertEqual(request(path)[1]['unreadCount'], 1)
        self.assertEqual(request(path+'/history')[0], 200)
        status, snapshot = request(path+'/messages')
        self.assertEqual(status, 200, snapshot)
        self.assertEqual(snapshot['messages'], [])
        self.assertEqual(snapshot['originalRequest']['body'], self.payload['description'])
        proof = snapshot['readProof']
        self.assertTrue(proof)
        self.assertEqual(receipts(), [])
        for token in (self.token, alternate_token):
            self.assertEqual(request(path+'/read', token=token, payload={'proof': proof})[0], 403)
        for headers in ({'Origin': 'https://outside.example'}, {'X-CSRF-Token': ''},
                        {'Sec-Fetch-Site': 'cross-site'}):
            self.assertEqual(request(path+'/read', payload={'proof': proof}, headers=headers)[0], 403)
        with patch('backend.service_desk_reads._PROOF_SECONDS', 0):
            expired = request(path+'/messages')[1]['readProof']
        self.assertEqual(request(path+'/read', payload={'proof': expired})[0], 403)
        with closing(sqlite3.connect(filename)) as db, db:
            db.execute("UPDATE service_desk_tickets SET description='Changed original' WHERE id=?", (ticket,))
        self.assertEqual(request(path+'/read', payload={'proof': proof})[0], 403)
        self.assertEqual(receipts(), [])
        self.assertEqual(unread(), {str(ticket): 1})

        proof = request(path+'/messages')[1]['readProof']
        with closing(sqlite3.connect(filename)) as db, db:
            db.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=? AND section='Service Desk'", (reader,))
        self.assertEqual(request(path+'/read', payload={'proof': proof})[0], 403)
        with closing(sqlite3.connect(filename)) as db, db:
            db.execute("UPDATE account_permission_overrides SET level='read' WHERE account_id=? AND section='Service Desk'", (reader,))
            db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
        self.assertEqual(request(path+'/read', payload={'proof': proof})[0], 404)
        self.assertEqual(receipts(), [])
        with closing(sqlite3.connect(filename)) as db, db:
            db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
        # A reply received after display must remain unread.
        proof = request(path+'/messages')[1]['readProof']
        status, result = request(path+'/messages', token=self.token, payload={'body': 'Later reply'})
        self.assertEqual(status, 200, result)
        self.assertEqual(request(path+'/read', payload={'proof': proof}), (200, {'unreadCount': 1}))
        self.assertEqual(receipts(), [(reader, ticket)])
        with closing(sqlite3.connect(filename)) as db:
            self.assertEqual(db.execute('SELECT * FROM service_desk_message_reads').fetchall(), [])
            db.execute('PRAGMA foreign_keys=ON')
            initialise_database(db)
            with patch('backend.service_desk_reads._PROOF_KEY', b'restarted-server-key'):
                self.assertEqual(read_unread_counts(db, reader, 'it')['tickets']['it'], {str(ticket): 1})
        latest = request(path+'/messages')[1]['readProof']
        self.assertEqual(request(path+'/read', payload={'proof': latest}), (200, {'unreadCount': 0}))
        self.assertEqual(unread(), {})
        self.assertEqual(unread(self.token), {str(ticket): 1})
        status, result = request(path+'/hold', token=self.token, payload={'reason': 'Waiting for Parts'})
        self.assertEqual(status, 200, result)
        self.assertEqual(unread(), {})  # Status alone adds nothing.

        # An attachment included in the original submission must not count as a reply.
        status, result = request('/api/service-desk/it/tickets', token=self.token,
            payload=dict(self.payload, subject='Technician submission',
                         attachments=[{'filename': 'original.txt',
                                       'contents': base64.b64encode(b'original').decode()}]))
        self.assertEqual(status, 201, result)
        attached = result['id']
        self.assertEqual(unread(), {str(attached): 1})
        self.assertNotIn(str(attached), unread(self.token))
        attached_path = f'/api/service-desk/it/tickets/{attached}'
        status, snapshot = request(attached_path+'/messages')
        self.assertEqual(status, 200, snapshot)
        self.assertEqual(len(snapshot['attachments']), 1)
        self.assertEqual(len(snapshot['messages']), 1)
        with closing(sqlite3.connect(filename)) as db:
            before = db.execute('SELECT * FROM service_desk_message_reads ORDER BY account_id,message_id').fetchall()
        self.assertEqual(request(attached_path+'/read', payload={'proof': snapshot['readProof']}),
                         (200, {'unreadCount': 0}))
        self.assertEqual(receipts(), [(reader, ticket), (reader, attached)])
        with closing(sqlite3.connect(filename)) as db:
            self.assertEqual(db.execute('SELECT * FROM service_desk_message_reads ORDER BY account_id,message_id').fetchall(), before)
        self.assertEqual(unread(), {})

    def test_device_preview_follows_live_access_and_only_projects_the_drawing(self):
        db = self.database
        ticket = self.write(self.employee, 'personal', self.payload)['id']
        with db:
            db.execute("""UPDATE inventory_devices SET record_json=json_set(record_json,
                '$.manufacturer','Example', '$.model','Notebook', '$.serialNumber','SECRET',
                '$.typeDetails.cameraType','Dome Camera') WHERE id='laptop'""")
        preview = dict(name='Fictional Laptop', type='Laptop', manufacturer='Example',
                       model='Notebook', art={'type': 'Laptop'})
        for actor, scope in ((self.employee, 'personal'), (self.owner, 'it')):
            choices = read_ticket_equipment_choices(db, actor, scope)['equipment']
            self.assertEqual(choices[0]['preview'], preview)
            self.assertEqual(read_ticket(db, actor, scope, ticket)['preview'], preview)
            self.assertNotIn('preview', read_ticket_list(db, actor, scope)['tickets'][0])
            self.assertNotIn('preview', read_ticket(db, actor, scope, ticket, 'history'))
        reader, _ = self.create_it_reader()
        self.assertEqual(read_ticket(db, reader, 'it', ticket)['preview'], preview)
        with self.assertRaises(PermissionError):
            read_ticket_equipment_choices(db, reader, 'it')
        with db:
            db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
        for actor, scope in ((self.employee, 'personal'), (self.owner, 'it')):
            self.assertFalse(read_ticket_equipment_choices(db, actor, scope)['equipment'])
            with self.assertRaises(LookupError):
                read_ticket(db, actor, scope, ticket)
        with db:
            db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
        self.transfer_laptop(db)
        self.assertFalse(read_ticket_equipment_choices(db, self.employee, 'personal')['equipment'])
        with self.assertRaises(LookupError):
            read_ticket(db, self.employee, 'personal', ticket)
        self.assertEqual(read_ticket(db, self.owner, 'it', ticket)['preview'], preview)
        with db:
            db.execute("""UPDATE staff_members SET department_id=(SELECT id FROM departments WHERE name='New holder')
                          WHERE account_id=?""", (self.employee,))
        shared = read_ticket_equipment_choices(db, self.employee, 'department')['equipment']
        self.assertEqual(shared[0]['preview'], preview)
        with self.assertRaises(LookupError):
            read_ticket(db, self.employee, 'department', ticket)
        current = self.write(self.employee, 'department', self.payload)['id']
        self.assertEqual(read_ticket(db, self.employee, 'department', current)['preview'], preview)
        with db:
            db.execute("UPDATE staff_members SET department_id=NULL WHERE account_id=?", (self.employee,))
        with self.assertRaises(LookupError):
            read_ticket(db, self.employee, 'department', current)
        with db:
            db.execute("UPDATE inventory_devices SET record_json=json_remove(record_json,'$.type') WHERE id='laptop'")
        self.assertNotIn('preview', read_ticket(db, self.owner, 'it', ticket))
        self.assertEqual(read_ticket(db, self.owner, 'it', ticket)['equipmentLabel'], 'Fictional Laptop')

    def test_contextual_photo_routes_preserve_identity_and_audience(self):
        employee_image = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAF0lEQVR4nGOUbKpgYGBgYGBgYoABBAsAHi0BGYjmHPwAAAAASUVORK5CYII=')
        owner_image = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAF0lEQVR4nGPc4i3JwMDAwMDAxAADCBYAH7MBHuT2+zkAAAAASUVORK5CYII=')
        save_profile_photo(self.database, self.employee, 'image/png', employee_image)
        save_profile_photo(self.database, self.owner, 'image/png', owner_image)
        employee_token = login_session(self.database, 'morgan', 'Fictional staff password')
        reader, reader_token = self.create_it_reader()
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Staff Members','read')", (reader,))
        self.database.commit()
        staff_id = self.database.execute('SELECT id FROM staff_members WHERE account_id=?', (self.employee,)).fetchone()[0]
        duplicate = save_staff_member(self.database, self.owner, self.token,
                                      dict(firstName='Morgan', lastName='Reed'))
        ticket = self.write(self.employee, 'personal', self.payload)['id']
        other = self.write(self.owner, 'it', dict(self.payload, subject='Technician-created ticket'))['id']
        reply = self.write(self.employee, 'personal', {'body': 'Employee reply'}, ticket_id=ticket, action='messages')['id']
        private = self.write(self.owner, 'it', {'body': 'Internal note'}, ticket_id=ticket, action='messages')['id']
        public = self.write(self.owner, 'it', {'body': 'Visible reply', 'employeeVisible': True},
                            ticket_id=ticket, action='messages')['id']
        foreign = self.write(self.owner, 'it', {'body': 'Other ticket reply', 'employeeVisible': True},
                             ticket_id=other, action='messages')['id']
        # These two identities differ: the ticket's employee is not its creator.
        detail = read_ticket(self.database, self.owner, 'it', other)
        self.assertNotEqual(detail['author'], detail['employee'])
        self.assertTrue(detail['creatorHasPhoto'])
        with self.assertRaises(PermissionError):
            read_profile_photo(self.database, self.employee, self.owner)
        path = self.start_http()
        staff_url = f'/api/staff-members/{staff_id}/photo'
        person_url = f'/api/service-desk/personal/tickets/{ticket}'
        it_url = f'/api/service-desk/it/tickets/{ticket}'
        for url, token, expected in [
            (staff_url, reader_token, employee_image),
            (person_url+'/creatorphoto', employee_token, employee_image),
            (it_url+'/creatorphoto', reader_token, employee_image),
            (f'/api/service-desk/it/tickets/{other}/creatorphoto', reader_token, owner_image),
            (person_url+f'/messagephoto/{public}', employee_token, owner_image),
            (it_url+f'/messagephoto/{private}', reader_token, owner_image),
        ]:
            status, body, headers = self.request(url, token)
            self.assertEqual((status, body), (200, expected))
            self.assertEqual(headers['Content-Type'], 'image/png')
            self.assertEqual(headers['Cache-Control'], 'private, no-store')
            self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(self.request(staff_url, employee_token)[0], 403)
        self.assertEqual(self.request(staff_url, employee_token, headers={'Cookie':''})[0], 401)
        self.assertEqual(self.request(staff_url, reader_token, headers={'Sec-Fetch-Site':'cross-site'})[0], 403)
        self.assertEqual(self.request(f'/api/staff-members/{duplicate["id"]}/photo', reader_token)[0], 404)
        self.assertEqual(self.request(person_url+f'/messagephoto/{private}', employee_token)[0], 404)
        self.assertEqual(self.request(person_url+f'/messagephoto/{foreign}', employee_token)[0], 404)
        self.assertEqual(self.request(person_url+'/creatorphoto/1', employee_token)[0], 404)
        self.assertEqual(self.request(it_url+'/creatorphoto', employee_token)[0], 403)
        self.assertEqual(self.request(it_url+'/creatorphoto', reader_token, payload={})[0], 404)
        visible = json.loads(self.request(person_url+'/messages', employee_token)[1])
        self.assertEqual([m['id'] for m in visible['messages']], [reply, public])
        self.assertTrue(visible['messages'][0]['hasPhoto'])
        self.assertNotIn('actorId', visible['messages'][0])
        directory = json.loads(self.request('/api/staff-members/'+staff_id, reader_token)[1])['staffMember']
        self.assertTrue(directory['hasPhoto'])
        self.assertNotIn('accountId', directory)
        with closing(sqlite3.connect(path)) as db:
            db.execute('PRAGMA foreign_keys=ON')
            save_profile_photo(db, self.employee, 'image/png', owner_image)
            self.assertEqual(self.request(staff_url, reader_token)[:2], (200, owner_image))
            remove_profile_photo(db, self.employee)
            self.assertEqual(self.request(it_url+'/creatorphoto', reader_token)[0], 404)
            save_profile_photo(db, self.employee, 'image/png', employee_image)
            self.transfer_laptop(db)
            self.assertEqual(self.request(person_url+'/creatorphoto', employee_token)[0], 404)
            self.assertEqual(self.request(person_url+f'/messagephoto/{public}', employee_token)[0], 404)
            # Leaving the company keeps the saved author label but not the photograph.
            revision = read_staff_member(db, self.owner, staff_id)['revision']
            record = save_staff_member(db, self.owner, self.token, {'active':False,'revision':revision},
                staff_id=staff_id)
            self.assertFalse(record['active'])
            self.assertEqual(self.request(staff_url, reader_token)[0], 404)
            self.assertEqual(self.request(it_url+'/creatorphoto', reader_token)[0], 404)
            detail = json.loads(self.request(it_url, reader_token)[1])
            self.assertFalse(detail['creatorHasPhoto'])
            self.assertEqual(detail['author'], 'morgan')
            self.assertNotIn('createdById', detail)
            self.assertEqual(self.request(it_url+f'/messagephoto/{reply}', reader_token)[0], 404)
            self.assertEqual(self.request(it_url+f'/messagephoto/{public}', reader_token)[:2], (200, owner_image))
            db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
            db.commit()
            self.assertEqual(self.request(it_url+f'/messagephoto/{public}', reader_token)[0], 404)

    def test_asset_ticket_type_and_original_issue_category(self):
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='it_assets'")
        self.database.commit()
        staff = self.database.execute('SELECT id FROM staff_members WHERE account_id=?', (self.employee,)).fetchone()[0]
        today = datetime.now(timezone.utc).date().isoformat()
        for tracking, category in [('quantity', 'Keyboard'), ('individual', 'Mouse')]:
            individual = tracking == 'individual'
            receipt = receive_stock(self.database, self.owner, self.token,
                dict(operationId=uuid4().hex, item=dict(category=category, trackingMode=tracking,
                     manufacturer='Fictional', model='Fictional '+category, sharedSpecifications={}),
                     quantity=1 if individual else 3, readyQuantity=0 if individual else 3,
                     receivedOn=today, checks=dict(itemsChecked=True, conditionChecked=True),
                     **({'serialNumber':'TYPE-TEST-1'} if individual else {})))
            item = stock_item(self.database, receipt['stockItemId'])
            unit = item['units'][0]['id'] if individual else None
            if individual:
                update_stock_readiness(self.database, self.owner, self.token,
                    dict(operationId=uuid4().hex, stockItemId=item['id'], version=item['version'],
                         readyQuantity=1, readyUnitIds=[unit], minimumStockLevel=None,
                         checks=dict(itemsChecked=True, conditionChecked=True), reason='Checked'))
                item = stock_item(self.database, item['id'])
            issue_stock(self.database, self.owner, self.token,
                dict(operationId=uuid4().hex, stockItemId=item['id'], version=item['version'],
                     quantity=1 if individual else 2, recipientKind='staff', recipientId=staff,
                     issuedOn=today, note='Issued', **({'stockUnitIds':[unit]} if individual else {})))
            issue_key = 'stockUnitId' if individual else 'stockItemId'
            issue_identity = unit if individual else item['id']
            issue = next(x for x in read_assignments(self.database, self.owner, staff_id=staff)['assetCurrent']
                         if x[issue_key] == issue_identity)
            self.assertEqual(issue['specification']['category'], category)
            self.assertEqual(issue['outstanding'], 1 if individual else 2)
            payload = dict(self.payload, equipmentKind='stockUnit' if individual else 'stockItem',
                           equipmentId=unit if individual else item['id'], stockIssueId=issue['id'],
                           subject='Fictional '+category+' fault')
            ticket = self.write(self.employee, 'personal', payload)['id']
            for actor, scope in [(self.employee,'personal'), (self.owner,'it')]:
                self.assertEqual(read_ticket(self.database, actor, scope, ticket)['equipmentType'], category)
        device = self.write(self.employee, 'personal', self.payload)['id']
        self.assertEqual(read_ticket(self.database, self.employee, 'personal', device)['equipmentType'], 'Laptop')
        self.assertNotIn('equipmentType', read_ticket(self.database, self.owner, 'it', device))

    def test_http_attachment_download_headers_and_current_audience(self):
        employee_token = login_session(self.database, 'morgan', 'Fictional staff password')
        reader, reader_token = self.create_it_reader()
        ticket = self.write(self.employee, 'personal', self.payload,
                            attachments=[('diagnostic-écran.txt', b'Fictional diagnostic')])['id']
        self.write(self.owner, 'it', {'body': 'Internal update'}, ticket_id=ticket, action='messages',
                   attachments=[('internal.txt', b'Internal analysis')])
        original, internal = read_ticket(self.database, self.owner, 'it', ticket, 'messages')['attachments']
        path = self.start_http()
        employee_url = f"/api/service-desk/personal/tickets/{ticket}/attachments/{original['id']}"
        internal_url = f"/api/service-desk/it/tickets/{ticket}/attachments/{internal['id']}"
        status, body, headers = self.request(employee_url, employee_token)
        self.assertEqual((status, body), (200, b'Fictional diagnostic'))
        self.assertEqual(headers['Content-Type'], 'application/octet-stream')
        self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertEqual(headers['Content-Disposition'], "attachment; filename*=UTF-8''diagnostic-%C3%A9cran.txt")
        self.assertEqual(self.request(internal_url, reader_token)[:2], (200, b'Internal analysis'))
        self.assertEqual(self.request(internal_url.replace('/it/', '/personal/'), employee_token)[0], 404)
        with closing(sqlite3.connect(path)) as db:
            db.execute('PRAGMA foreign_keys=ON')
            self.transfer_laptop(db)
            action = dict(type='override.set', userId=reader, section='Service Desk', level='deny')
            preview = preview_role_change(db, self.owner, self.token, action)
            self.assertEqual(confirm_role_change(db, self.owner, self.token, action, preview['proof'])['status'], 'updated')
        self.assertEqual(self.request(employee_url, employee_token)[0], 404)
        self.assertEqual(self.request(internal_url, reader_token)[0], 401)
        self.assertEqual(self.request(internal_url, self.token)[:2], (200, b'Internal analysis'))
