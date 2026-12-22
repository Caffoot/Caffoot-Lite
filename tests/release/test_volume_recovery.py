"""Opt-in final 10→38 upgrade and complete stopped-volume recovery verification.

Uses shared transport, archive and fictional data helpers.
No production resources.
"""
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path
import unittest

from fixtures import volume_recovery as recovery
from fixtures.schema36_recovery import batch1_recovery_view

PUBLISHED = 'c3237114108cad9f7d4e57657b6aed5e0091a5ef'
ROOT = Path(__file__).resolve().parents[2]


def assemble_recovery_fixture():
    """Assemble the exact helper sent to both stopped-image containers."""
    fixtures = Path(__file__).parent.parent / 'fixtures'
    historical = (fixtures / 'recovery_inventory.py').read_text().split("if __name__ == '__main__':")[0]
    precondition = "assert db.execute('SELECT max(version) FROM schema_migrations').fetchone() == (28,)"
    if historical.count(precondition) != 1:
        raise AssertionError("Unexpected retained recovery fixture precondition")
    historical = historical.replace(precondition, precondition.replace('(28,)', '(38,)'))
    return '\n'.join([
        (fixtures / 'upgrade_inventory.py').read_text(), historical,
        (fixtures / 'schema32_recovery.py').read_text().split("if __name__ == '__main__':")[0],
        (fixtures / 'schema36_recovery.py').read_text(),
        (fixtures / 'schema37_recovery.py').read_text(),
        (fixtures / 'schema35_recovery.py').read_text(),
    ])


@unittest.skipUnless(os.environ.get('CAFFOOT_FINAL_RECOVERY') == '1',
                     'set CAFFOOT_FINAL_RECOVERY=1 for the isolated final rehearsal')
class VolumeRecoveryTests(recovery.VolumeRecoveryChecks):
    __unittest_skip__ = os.environ.get('CAFFOOT_FINAL_RECOVERY') != '1'

    def setUp(self):
        # The final image must match the exact clean checkout under test.
        revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
        self.assertRegex(revision, r'^[0-9a-f]{40}$')
        self.assertEqual(subprocess.run(['git', 'diff', '--quiet', 'HEAD'], cwd=ROOT).returncode, 0,
                         'Recovery requires a committed final candidate')
        candidate = 'CAFFOOT_FINAL_TEST_IMAGE' if os.environ.get('CAFFOOT_FINAL_TEST_IMAGE') else 'CAFFOOT_V22_TEST_IMAGE'
        super().setUp((('CAFFOOT_V21_TEST_IMAGE', PUBLISHED), (candidate, revision)))
        self.fixture = assemble_recovery_fixture()
        self.evidence = Path(os.environ['CAFFOOT_FINAL_EVIDENCE']) if os.environ.get('CAFFOOT_FINAL_EVIDENCE') else None
        if self.evidence:
            self.evidence.mkdir(parents=True, exist_ok=True)
        print('SESSION', self.name, 'Docker', self.docker('version', '--format', '{{.Server.Version}}'),
              self.docker('compose', 'version', '--short'), flush=True)

    def compose(self, *args, **options):
        command = super().compose(*args, **options)
        config = Path(command[-1])
        saved = json.loads(config.read_text())
        # Kept separately from /data and the data archive, as in real stacks.
        self.assertEqual(saved['services']['caffoot-lite']['environment']['TZ'], recovery.ZONE)
        checksum = hashlib.sha256(config.read_bytes()).hexdigest()
        self.record_json(args[0] + '-configuration', saved)
        print('SAVED CONFIG', command[4], 'sha256=' + checksum,
              'TZ=' + recovery.ZONE, 'loopback HTTPS, one /data mount, pull=never', flush=True)
        return command

    def record_json(self, name, value):
        if self.evidence:
            (self.evidence / (name + '.json')).write_text(json.dumps(value, indent=2, sort_keys=True) + '\n')

    def record_archive(self, image, mount, snapshot):
        super().record_archive(image, mount, snapshot)
        self.record_json('schema' + str(snapshot['version']) + '-stopped', snapshot)

    def read_reservation_facts(self, image, mount, complete=False):
        action = 'reservation-rows' if complete else 'reservation-projection'
        rows = json.loads(self.helper(image, mount, action))
        self.check_reservation_facts(rows, complete)
        return rows

    def check_reservation_facts(self, rows, complete):
        # Keep the exact row values private even when a check fails.
        self.assertIsInstance(rows, list)
        self.assertTrue(all(isinstance(row, list) and len(row) == (5 if complete else 4)
                            and isinstance(row[0], str)
                            and all(type(value) is int for value in row[1:4])
                            for row in rows), 'Expected typed reservation rows')
        self.assertTrue([row[0] for row in rows] == sorted({row[0] for row in rows}),
                        'Reservation rows must be unique and ordered by Device')
        if complete:
            self.assertTrue(all(isinstance(row[4], str) and re.fullmatch(r'[0-9a-f]{64}', row[4])
                                for row in rows), 'Invalid stored reservation verifier')
            self.assertEqual(len({row[4] for row in rows}), len(rows), 'Duplicate reservation verifier')

    def verify_upgrade_table_facts(self, legacy_facts, facts, legacy_projection, projection, rows):
        # The original whole-table digests still cover every unaffected table.
        # The reservation table has one new column; compare its original facts separately.
        exceptions = {'schema_migrations', 'sqlite_sequence', 'account_sessions', 'account_email_proofs'}
        for name, value in legacy_facts.items():
            self.assertRegex(value, r'^[0-9a-f]{64}$')
            self.assertRegex(facts[name], r'^[0-9a-f]{64}$')
            if name not in exceptions | {'device_edit_reservations'}:
                self.assertEqual(facts[name], value, name)
        for result in (legacy_projection, projection):
            self.check_reservation_facts(result, False)
        self.check_reservation_facts(rows, True)
        self.assertTrue(legacy_projection == projection, 'Original reservation facts changed')
        self.assertTrue([row[:4] for row in rows] == projection, 'Complete reservation row projection changed')

    def verify_upgrade(self, before, after):
        facts = json.loads(self.helper(self.review, self.upgrade, 'upgrade-facts'))
        projection = self.read_reservation_facts(self.review, self.upgrade)
        rows = self.read_reservation_facts(self.review, self.upgrade, complete=True)
        self.verify_upgrade_table_facts(self.legacy_facts, facts, self.legacy_reservation_projection,
                                        projection, rows)
        locations = json.loads(self.helper(self.review, self.upgrade, 'upgrade-locations'))
        expected_locations = list(self.legacy_locations)
        if not any(name.casefold() == 'mobile working' for name in expected_locations):
            expected_locations.append('Mobile Working')
        self.assertEqual(locations, expected_locations)
        self.assertEqual(after['version'], 38)
        self.assertEqual(after['tables']['schema_migrations'][0], 38)
        for table in ('device_inventory_view_preferences', 'device_duplication_operations'):
            self.assertEqual(after['tables'][table][0], 0, table)
        self.assertEqual(after['tables']['account_sessions'][0], 0)
        self.assertEqual(after['tables']['account_email_proofs'][0], 0)
        self.assertEqual(after['tables']['staff_members'][0], 8)
        # All private and hidden files and permissions survive migration.
        for name, value in before['files'].items():
            if not name.startswith('caffoot.sqlite3'):
                self.assertEqual(after['files'][name], value, name)
        for field in ('mode', 'uid', 'gid'):
            self.assertEqual(after['files']['caffoot.sqlite3'][field], before['files']['caffoot.sqlite3'][field])
        print('UPGRADE PASS: 10→38, all original table projections, eight Staff links, '
              'five sessions and one email proof revoked; private/hidden files retained', flush=True)

    def functional_final(self, data):
        self.active_sessions = []
        self.request('/health')
        self.request('/api/session', status=401)
        # Missing MFA is denied without granting a session.
        result, cookie = self.request('/api/login', payload={
            'username': 'restore-owner', 'password': recovery.PASSWORD}, status=401)
        self.assertEqual(result.get('code'), 'mfa_required')
        self.assertIsNone(cookie)
        self.request('/api/login', payload={'username': 'disabled', 'password': recovery.PASSWORD,
                     'mfa_code': recovery.code_at(recovery.SECRET, recovery.time.time())}, status=401)
        try:
            for name, mfa in (('restore-owner', True), ('reader-enrolled', True), ('editor', True),
                              ('staff', False), ('staff-voluntary', True)):
                self.active_sessions.append(self.login(name, mfa=mfa))
            owner, reader, editor, staff, other = self.active_sessions
            def get(path, session=owner, **options):
                return self.request(path, session=session, **options)[0]
            self.assertFalse(get('/api/setup/status')['setupRequired'])
            self.assertTrue(get('/api/settings/onboarding')['onboarding']['complete'])
            general = f"/api/service-desk/personal/tickets/{data['generalTicket']}"
            self.assertEqual(get(general, staff)['ticketKind'], 'general')
            self.assertIsNone(get(general, staff)['equipmentId'])
            self.assertEqual(get(f"/api/service-desk/it/tickets/{data['generalTicket']}", reader)['ticketKind'], 'general')
            get(general, other, status=404)
            get(f"/api/service-desk/department/tickets/{data['generalTicket']}", staff, status=404)
            unlinked = f"/api/service-desk/personal/tickets/{data['unlinkedGeneralTicket']}"
            get(unlinked, staff, status=404)
            self.assertEqual(get(f"/api/service-desk/it/tickets/{data['unlinkedGeneralTicket']}")['ticketKind'], 'general')
            general_messages = get(general + '/messages', staff)
            self.assertNotIn('General private IT note', {row['body'] for row in general_messages['messages']})
            general_attachment, = general_messages['attachments']
            self.assertEqual(get(general + f"/attachments/{general_attachment['id']}", staff, binary=True),
                             b'Fictional general attachment')
            self.assertEqual(get('/api/settings/email')['host'], '127.0.0.1')
            self.assertTrue(get('/api/settings/email')['passwordConfigured'])
            device_inventory = get('/api/inventory/devices', reader)
            ipam_inventory = get('/api/inventory/ipam')
            self.assertIn('restore-device', {row['id'] for row in device_inventory['devices']})
            self.assertIn('192.0.2.10', ipam_inventory['ipAllocations'])
            full_inventory = get('/api/inventory/state')
            self.assertEqual(batch1_recovery_view(full_inventory, full_inventory['batch1']), data['batch1'])
            facts = json.loads(self.helper(self.review, self.restored, 'batch2-facts'))
            self.assertEqual(facts['rows'], data['batch2']['rows'])
            for name, session in (('restore-owner', owner), ('editor', editor)):
                expected = data['batch2']['accounts'][name]
                document = get('/api/devices/views', session)
                self.assertEqual(document, expected['document'])
                selected, = [view for view in document['views'] if view['id'] == document['selectedViewId']]
                self.assertEqual(selected['unavailable'], [])
                filters = selected['filters']
                matches = [device['id'] for device in full_inventory['devices'] if
                    filters['search'].casefold() in device['name'].casefold() and
                    device['type'] == filters['type'] and device['status'] == filters['status'] and
                    device.get('typeDetails',{}).get('softwarePlatform') == filters['os']]
                self.assertEqual(set(matches), set(expected['result']['deviceIds']))
                replay = self.request('/api/devices/duplicate', session=session, payload=expected['payload'])[0]
                self.assertEqual(replay, expected['result'])
            self.assertEqual(get('/api/devices/views', reader)['views'], [])
            self.assertEqual(json.loads(self.helper(self.review, self.restored, 'batch2-facts')), facts,
                             'Exact receipt replay must not create copies, audit records or preferences')
            for section, response in (('devices', device_inventory), ('subnets', ipam_inventory),
                                      ('ipAllocations', ipam_inventory)):
                projected = response['batch1'][section]
                expected = data['batch1']['active'][section]
                self.assertEqual({identity: projected[identity] for identity in expected}, expected)
            self.assertEqual(get('/api/account/photo', reader, binary=True), recovery.PNG)
            get('/api/settings/email', reader, status=403)
            saved = get('/api/settings/features')['features']
            self.assertTrue(all(saved[name] is False for name in recovery.DISABLED))
            get('/api/inventory/racks', status=403)
            self.assertNotIn('equipmentLifecycle', get('/api/inventory/state'))
            self.assertEqual(get('/api/it-assets/stock/' + data['stock'])['item']['balances']['physicallyHeld'], 2)
            self.assertEqual(get(f"/api/suppliers/{data['supplier']}")['name'], 'Fictional Purchasing Supplier')
            self.assertTrue(get('/api/suppliers/issues')['issues'])
            self.assertEqual(get(f"/api/staff-members/{data['staff']}")['staffMember']['departmentId'], 'recovery')
            self.assertEqual(get('/api/departments/recovery')['department']['name'], 'Fictional Reception')
            self.assertTrue(get('/api/equipment/assignments?deviceId=restore-device')['history'])
            shared = get('/api/equipment/assignments?deviceId=shared-device')['current']
            self.assertEqual([row['id'] for row in shared], [data['sharedAssignment']])
            self.assertEqual({row['id'] for row in shared[0]['departments']}, {'recovery', 'other'})
            associated, = get('/api/equipment/associations?deviceId=shared-device')['current']
            self.assertEqual(associated['id'], data['sharedAssociation'])
            self.assertEqual(associated['issue']['id'], data['sharedIssue'])
            self.assertEqual(associated['issue']['custodyRecipientId'], data['sharedAssignment'])
            self.assertEqual(associated['issue']['outstanding'], 1)
            templates = get('/api/settings/email-templates')
            self.assertIn('Support request {{ticket_number}}', {row['published']['subject'] for row in templates['templates']})
            self.assertEqual(templates['branding']['name'], 'Fictional Support')
            self.assertEqual(get('/api/service-desk/it/report')['timezone'], recovery.ZONE)
            ticket = str(data['ticket'])
            it = '/api/service-desk/it/tickets/' + ticket
            personal = '/api/service-desk/personal/tickets/' + ticket
            self.assertEqual(get(it)['status'], 'Closed')
            self.assertEqual(len(get(it + '/history')['closureAttempts']), 2)
            self.assertIn('Private technician note', {row['body'] for row in get(it + '/messages')['messages']})
            messages = get(personal + '/messages', staff)
            self.assertNotIn('Private technician note', {row['body'] for row in messages['messages']})
            get(it, staff, status=403)
            get(personal, other, status=404)
            get('/api/inventory/devices', staff, status=403)
            expected = {'diagnostic.txt': recovery.ATTACHMENT, 'diagnostic.png': recovery.PNG}
            self.assertEqual({row['filename'] for row in messages['attachments']}, set(expected))
            for attachment in messages['attachments']:
                path = personal + f"/attachments/{attachment['id']}"
                self.assertEqual(get(path, staff, binary=True), expected[attachment['filename']])
                get(path, other, status=404)
            department = f"/api/service-desk/department/tickets/{data['sharedTicket']}"
            for member in (staff, other):
                conversation = get(department + '/messages', member)
                self.assertNotIn('Shared private IT note', {row['body'] for row in conversation['messages']})
                attachment, = conversation['attachments']
                self.assertEqual(get(department + f"/attachments/{attachment['id']}", member, binary=True),
                                 b'Fictional shared attachment')
                self.assertIn('shared-device', {row['id'] for row in get('/api/my-equipment', member)['sharedWithMyDepartment']})
            # Existing acknowledgements are independent for each account and
            # original attachments do not add a second original-request item.
            key = str(data['sharedTicket'])
            self.assertNotIn(key, get('/api/service-desk/it/unread')['tickets']['it'])
            self.assertEqual(get('/api/service-desk/it/unread', reader)['tickets']['it'][key], 3)
            self.assertEqual(get('/api/service-desk/it/unread', editor)['tickets']['it'][key], 3)
            self.assertEqual(get('/api/service-desk/personal/unread', staff)['tickets']['department'][key], 1)
            self.assertEqual(get('/api/service-desk/personal/unread', other)['tickets']['department'][key], 1)
            get('/api/service-desk/it/unread', staff, status=403)
        finally:
            for session in self.active_sessions[:]:
                self.logout_if_needed(session)

    def acknowledge_one_member(self, data):
        self.active_sessions = []
        staff = self.login('staff', mfa=False)
        self.active_sessions.append(staff)
        technician = self.login('reader-enrolled')
        self.active_sessions.append(technician)
        try:
            path = f"/api/service-desk/department/tickets/{data['sharedTicket']}"
            conversation = self.request(path + '/messages', session=staff)[0]
            self.assertEqual(self.request(path + '/read', session=staff,
                                         payload={'proof': conversation['readProof']})[0], {'unreadCount': 0})
            it = f"/api/service-desk/it/tickets/{data['sharedTicket']}"
            conversation = self.request(it + '/messages', session=technician)[0]
            self.assertEqual(self.request(it + '/read', session=technician,
                                         payload={'proof': conversation['readProof']})[0], {'unreadCount': 0})
        finally:
            for session in self.active_sessions[:]:
                self.logout_if_needed(session)

    def verify_acknowledged_member(self, data):
        self.active_sessions = []
        try:
            for name, mfa in (('staff', False), ('staff-voluntary', True)):
                self.active_sessions.append(self.login(name, mfa=mfa))
            key = str(data['sharedTicket'])
            counts = [self.request('/api/service-desk/personal/unread', session=session)[0]['tickets']['department']
                      for session in self.active_sessions]
            self.assertNotIn(key, counts[0])
            self.assertEqual(counts[1][key], 1)
            for name in ('reader-enrolled', 'editor'):
                self.active_sessions.append(self.login(name))
            first, second = [self.request('/api/service-desk/it/unread', session=session)[0]['tickets']['it']
                             for session in self.active_sessions[2:]]
            self.assertNotIn(key, first)
            self.assertEqual(second[key], 3)
        finally:
            for session in self.active_sessions[:]:
                self.logout_if_needed(session)

    def verify_restored_reservation(self, target, restored):
        # The isolated restored volume has already passed its original exact comparisons.
        # Preserve a second stopped archive with a live grant, including its session.
        container = self.start(target, restored, self.review, recreate=True)
        owner = self.login('restore-owner')
        device_id = 'restore-device'
        state, _ = self.request('/api/inventory/state', session=owner)
        device, = [record for record in state['devices'] if record['id'] == device_id]
        grant, _ = self.request('/api/devices/edit/start', session=owner,
                                payload={'deviceId': device_id, 'reservationVersion': 1})
        self.stop(target, container)
        held = self.snapshot(self.review, restored)
        facts = json.loads(self.helper(self.review, restored, 'upgrade-facts'))
        rows = self.read_reservation_facts(self.review, restored, complete=True)
        reservation, = [row for row in rows if row[0] == device_id]
        self.assertEqual(reservation[2:4], [grant['expiresAt'], grant['revision']])
        self.assertTrue(reservation[4] != grant['reservationId'], 'Raw reservation identity stored')
        checksum = self.helper(self.review, restored, 'save', 'schema38-grant')
        self.assertRegex(checksum, r'^[a-f0-9]{64}$')
        grant_volume = self.volume('restore38-grant')
        self.helper(self.review, grant_volume, 'restore', 'schema38-grant')
        self.compare(self.snapshot(self.review, grant_volume), held)
        clone = self.compose('restore38-grant', self.review, grant_volume)
        container = self.start(clone, grant_volume, self.review)
        self.assertLess(int(recovery.time.time()), grant['expiresAt'], 'The restored lock must still be live')
        self.request('/api/session', session=owner)
        proof = {'deviceId': device_id, 'reservationId': grant['reservationId']}
        cancelled, _ = self.request('/api/devices/edit/cancel', session=owner, payload=proof)
        self.assertEqual(cancelled, {'status': 'not_current'})
        for route, fields in (('/api/devices/edit/save', {'record': device}),
                              ('/api/devices/delete', {})):
            blocked, _ = self.request(route, session=owner, status=409,
                                      payload=dict(proof, revision=grant['revision'], **fields))
            self.assertEqual(blocked['code'], 'stale_device_reservation')
        self.stop(clone, container)
        # Neither old-token rejection nor cancel may change the held row or saved records.
        self.compare(self.snapshot(self.review, grant_volume), held, after_start=True)
        current = json.loads(self.helper(self.review, grant_volume, 'upgrade-facts'))
        self.assertEqual(current['device_edit_reservations'], facts['device_edit_reservations'])
        self.assertTrue(self.read_reservation_facts(self.review, grant_volume, complete=True) == rows,
                        'Restored reservation rows changed')
        container = self.start(clone, grant_volume, self.review, recreate=True)
        newer, _ = self.request('/api/devices/edit/start', session=owner,
                                payload={'deviceId': device_id, 'reservationVersion': 1})
        self.assertNotEqual(newer['reservationId'], grant['reservationId'])
        self.assertEqual(newer['revision'], grant['revision'])
        late, _ = self.request('/api/devices/edit/cancel', session=owner, payload=proof)
        self.assertEqual(late, {'status': 'not_current'})
        released, _ = self.request('/api/devices/edit/cancel', session=owner,
                                   payload={'deviceId': device_id, 'reservationId': newer['reservationId']})
        self.assertEqual(released, {'status': 'released'})
        final_state, _ = self.request('/api/inventory/state', session=owner)
        for key in ('devices', 'ipAllocations', 'racks', 'deviceRevisions'):
            self.assertEqual(final_state[key],state[key],key)
        self.request('/api/logout', session=owner, payload={})
        self.stop(clone, container)
        print('RESERVATION RESTORE PASS: matched stopped archive; live old proof rejected, exact row retained, fresh acquisition released without data changes', flush=True)

    def test_complete_named_volume_recovery_and_matching_rollback(self):
        original = self.volume('source10')
        restore10 = self.volume('restore10')
        self.upgrade = self.volume('upgrade38')
        restored = self.volume('restore38')
        rollback = self.volume('rollback10')
        self.backups = self.volume('archives')
        source = self.compose('source10', self.published, original)
        container = self.start(source, original, self.published)
        self.trust_published(container)
        self.stop(source, container)
        self.helper(self.published, original, 'seed-published')
        saved10 = self.snapshot(self.published, original)
        self.assertEqual(saved10['version'], 10)
        self.assertEqual(saved10['tables']['account_sessions'][0], 5)
        self.assertEqual(saved10['tables']['account_email_proofs'][0], 1)
        self.legacy_locations = json.loads(self.helper(self.published, original, 'upgrade-locations'))
        self.legacy_facts = json.loads(self.helper(self.published, original, 'upgrade-facts'))
        self.legacy_reservation_projection = self.read_reservation_facts(self.published, original)
        self.record_archive(self.published, original, saved10)

        self.helper(self.published, restore10, 'restore', 'schema10')
        self.compare(self.snapshot(self.published, restore10), saved10)
        preflight = self.compose('restore10', self.published, restore10)
        container = self.start(preflight, restore10, self.published)
        self.functional()
        self.stop(preflight, container)
        self.compare(self.snapshot(self.published, restore10), saved10, after_start=True)
        print('PRE-UPGRADE RESTORE PASS: complete schema-10 archive with matching v2.1 image', flush=True)

        self.helper(self.review, self.upgrade, 'restore', 'schema10')
        self.compare(self.snapshot(self.review, self.upgrade), saved10)
        upgrade = self.compose('upgrade38', self.review, self.upgrade)
        container = self.start(upgrade, self.upgrade, self.review)
        self.stop(upgrade, container)
        upgraded = self.snapshot(self.review, self.upgrade)
        self.record_json('upgraded-before-population', upgraded)
        self.verify_upgrade(saved10, upgraded)
        print(self.helper(self.review, self.upgrade, 'verify-upgrade-security'), flush=True)
        self.compare(self.snapshot(self.published, original), saved10)
        data = json.loads(self.helper(self.review, self.upgrade, 'seed-final'))
        saved38 = self.snapshot(self.review, self.upgrade)
        for table in ('device_inventory_view_preferences', 'device_duplication_operations'):
            self.assertEqual(saved38['tables'][table][0], 2, table)
        populated = json.loads(self.helper(self.review, self.upgrade, 'batch2-facts'))
        self.assertEqual(populated['rows'], data['batch2']['rows'])
        self.assertTrue(all(len(account['result']['deviceIds']) == 2 for account in data['batch2']['accounts'].values()))
        print(self.helper(self.review, self.upgrade, 'verify-final-security'), flush=True)
        self.assertEqual(saved38['tables']['service_desk_attachments'][0], 4)
        self.assertEqual(saved38['tables']['service_desk_ticket_reads'][0], 1)
        self.assertGreater(saved38['tables']['service_desk_message_reads'][0], 0)
        self.assertGreater(saved38['tables']['device_equipment_associations'][0], 0)
        tables = ('inventory_batch1_devices', 'inventory_batch1_subnets', 'inventory_batch1_allocations')
        for table, count in zip(tables, (2, 1, 2)):
            self.assertEqual(upgraded['tables'][table][0], 0, table)
            self.assertEqual(saved38['tables'][table][0], count, table)
        self.record_archive(self.review, self.upgrade, saved38)

        self.helper(self.review, restored, 'restore', 'schema38')
        self.compare(self.snapshot(self.review, restored), saved38)
        self.restored = restored
        target = self.compose('restore38', self.review, restored)
        container = self.start(target, restored, self.review)
        self.functional_final(data)
        self.docker(*target, 'restart')
        self.wait_ready(target)
        self.functional_final(data)
        self.stop(target, container)
        self.compare(self.snapshot(self.review, restored), saved38, after_start=True)
        print(self.helper(self.review, restored, 'verify-final-security'), flush=True)
        self.record_json('restored38-after-restart', self.snapshot(self.review, restored))
        replacement = self.start(target, restored, self.review, recreate=True)
        self.assertNotEqual(container, replacement)
        self.functional_final(data)
        self.stop(target, replacement)
        self.compare(self.snapshot(self.review, restored), saved38, after_start=True)
        print('SCHEMA 38 RESTORE PASS: exact rows/files, trusted HTTPS, access, attachments, '
              'Batch 1 records and bindings, personal views and exact duplication replay without new copies/audit, shared custody, private notes and independent ticket/message receipts after restart/recreation', flush=True)

        # Change one employee receipt, then prove it survives recreation and
        # another employee's state is still independent. Only receipts may change.
        replacement = self.start(target, restored, self.review, recreate=True)
        self.acknowledge_one_member(data)
        self.docker(*target, 'restart')
        self.wait_ready(target)
        self.verify_acknowledged_member(data)
        self.stop(target, replacement)
        after = self.snapshot(self.review, restored)
        self.record_json('restored38-after-receipt', after)
        expected = dict(saved38['tables'], service_desk_message_reads=after['tables']['service_desk_message_reads'],
                        service_desk_ticket_reads=after['tables']['service_desk_ticket_reads'])
        self.assertEqual(after['tables']['service_desk_ticket_reads'][0], 2)
        self.assertGreater(after['tables']['service_desk_message_reads'][0], saved38['tables']['service_desk_message_reads'][0])
        self.compare(after, dict(saved38, tables=expected), after_start=True)
        replacement = self.start(target, restored, self.review, recreate=True)
        self.verify_acknowledged_member(data)
        self.stop(target, replacement)
        self.compare(self.snapshot(self.review, restored), after, after_start=True)
        print('INDEPENDENT RECEIPT WRITE PASS: one employee and one IT reader acknowledged; '
              'other employee/IT accounts unread after restart/recreation; only receipt tables changed', flush=True)

        self.verify_restored_reservation(target, restored)

        self.helper(self.published, rollback, 'restore', 'schema10')
        self.compare(self.snapshot(self.published, rollback), saved10)
        command = self.compose('rollback10', self.published, rollback)
        container = self.start(command, rollback, self.published)
        self.functional()
        self.stop(command, container)
        replacement = self.start(command, rollback, self.published, recreate=True)
        self.assertNotEqual(container, replacement)
        self.functional()
        self.stop(command, replacement)
        self.compare(self.snapshot(self.published, rollback), saved10, after_start=True)
        self.compare(self.snapshot(self.published, original), saved10)
        self.compare(self.snapshot(self.review, self.upgrade), saved38)
        print('ROLLBACK PASS: complete schema-10 restore with v2.1 and recreation; original unchanged', flush=True)
        self.focus_bind(saved38)
        print('FINAL REHEARSAL PASS', flush=True)
