"""Opt-in previous-published-release upgrade and complete stopped-volume recovery verification.

Uses shared transport, archive and fictional data helpers.
No production resources.
"""
import hashlib
import json
import os
import re
import subprocess
import time
from pathlib import Path
import unittest

from fixtures import volume_recovery as recovery
from fixtures.schema36_recovery import batch1_recovery_view

ROOT = Path(__file__).resolve().parents[2]
FUNCTIONAL_AUDIT = [('sign_in_failed', 'disabled')] + [('sign_in', name) for name in
                    ('restore-owner', 'reader-enrolled', 'editor', 'staff', 'staff-voluntary')]


# Keep the approved storage keys in registration order (#620 and #621).
CATALOGUE_ADDITIONS = (
    'IP Camera', 'IP Phone', '__caffoot_builtin_access_control_controller__',
    '__caffoot_builtin_drive_array__', '__caffoot_builtin_environmental_sensor__',
    '__caffoot_builtin_ip_intercom__', '__caffoot_builtin_media_converter__',
    '__caffoot_builtin_modem__', '__caffoot_builtin_nvr__', '__caffoot_builtin_poe_injector__',
    '__caffoot_builtin_print_server__', '__caffoot_builtin_tape_drive__',
    '__caffoot_builtin_voip_gateway__', '__caffoot_builtin_wireless_bridge__',
)


def recovery_catalogues():
    """Build the two expected catalogues without consulting the application being tested."""
    # The v2.3.3 fixture has no saved settings. Its 17 default types include a
    # virtual server, which has no entry in the separate list of lifespans.
    defaults = [
        'Server - Physical', 'Server - Virtual', 'Desktop', 'Laptop', 'Tablet', 'Switch',
        'Layer 3 Switch', 'Router', 'Firewall', 'NAS', 'Printer', 'Scanner', 'Access Point',
        'Wireless LAN Controller', 'PDU', 'UPS', 'Unknown',
    ]
    lifespans = [
        ('Desktop', 3), ('Laptop', 3), ('Server - Physical', 5), ('Switch', 7),
        ('Tablet', 4), ('Layer 3 Switch', 7), ('Router', 7), ('Firewall', 5),
        ('NAS', 5), ('Printer', 5), ('Scanner', 5), ('Access Point', 5),
        ('Wireless LAN Controller', 7), ('PDU', 7), ('UPS', 5), ('Unknown', None),
    ]

    def table_facts(rows):
        # The snapshot records each value's type as well as its contents.
        typed = [[[type(value).__name__, value] for value in row] for row in rows]
        data = json.dumps(typed, ensure_ascii=True, separators=(',', ':')).encode()
        return [len(rows), hashlib.sha256(data).hexdigest()]

    original = [(number, name, years, 0, name) for number, (name, years) in enumerate(lifespans, 1)]
    extra = [(number, name, None, 0, name) for number, name in enumerate(CATALOGUE_ADDITIONS, 17)]
    source = {'inventory_settings': table_facts([]), 'equipment_lifecycle_types': table_facts(original)}
    upgraded = {
        'inventory_settings': table_facts([('deviceTypes', json.dumps([*defaults, *CATALOGUE_ADDITIONS]))]),
        'equipment_lifecycle_types': table_facts(original + extra),
    }
    return source, upgraded


def assemble_recovery_fixture(revision=None, expected_schema=None):
    """Use the matching release's population functions and current source setup."""
    from backend.schema import SCHEMA_VERSION
    fixtures = ROOT / 'tests/fixtures'
    expected_schema = SCHEMA_VERSION if expected_schema is None else expected_schema
    assert type(expected_schema) is int and expected_schema > 0
    if revision is not None:
        assert re.fullmatch(r'[a-f0-9]{40}', revision)
    def read(name):
        if revision is None:
            return (fixtures / name).read_text()
        return subprocess.check_output(['git', 'show', revision + ':tests/fixtures/' + name],
                                       cwd=ROOT, text=True)
    population = read('recovery_inventory.py').split("if __name__ == '__main__':")[0]
    legacy = "assert db.execute('SELECT max(version) FROM schema_migrations').fetchone() == (28,)"
    current = legacy.replace('(28,)', '(RECOVERY_SCHEMA,)')
    # The historical schema 37 source retained the original schema-28 assertion.
    # Verify the exact text before applying the already reviewed adaptation.
    if population.count(legacy) == 1 and current not in population and expected_schema == 37:
        population = population.replace(legacy, current)
    assert population.count(current) == 1 and legacy not in population
    return '\n'.join([
        f'RECOVERY_SCHEMA = {expected_schema}',
        (fixtures / 'upgrade_inventory.py').read_text(), population,
        read('schema32_recovery.py').split("if __name__ == '__main__':")[0],
        read('schema36_recovery.py'), read('schema37_recovery.py'), read('schema35_recovery.py'),
    ])


@unittest.skipUnless(os.environ.get('CAFFOOT_FINAL_RECOVERY') == '1',
                     'set CAFFOOT_FINAL_RECOVERY=1 for the isolated final rehearsal')
class VolumeRecoveryTests(recovery.VolumeRecoveryChecks):
    __unittest_skip__ = os.environ.get('CAFFOOT_FINAL_RECOVERY') != '1'

    def setUp(self):
        os.umask(0o077)
        # The final image must match the exact clean checkout under test.
        revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
        self.assertRegex(revision, r'^[0-9a-f]{40}$')
        self.assertEqual(subprocess.run(['git', 'diff', '--quiet', 'HEAD'], cwd=ROOT).returncode, 0,
                         'Recovery requires a committed final candidate')
        self.source_revision = os.environ['CAFFOOT_PUBLISHED_SOURCE_REVISION']
        self.source_schema = int(os.environ['CAFFOOT_SOURCE_SCHEMA'])
        self.target_schema = int(os.environ['CAFFOOT_TARGET_SCHEMA'])
        self.assertEqual((self.source_schema, self.target_schema), (38, 41),
                         'Unsupported recovery migration contract')
        self.assertRegex(self.source_revision, r'^[0-9a-f]{40}$')
        super().setUp((('CAFFOOT_PUBLISHED_TEST_IMAGE', self.source_revision),
                       ('CAFFOOT_FINAL_TEST_IMAGE', revision)))
        self.fixture = assemble_recovery_fixture(expected_schema=self.target_schema)
        self.source_fixture = assemble_recovery_fixture(self.source_revision, self.source_schema)
        self.evidence = Path(os.environ['CAFFOOT_FINAL_EVIDENCE']) if os.environ.get('CAFFOOT_FINAL_EVIDENCE') else None
        if self.evidence:
            self.evidence.mkdir(parents=True, exist_ok=True)
        print('\nSESSION', self.name, 'Docker', self.docker('version', '--format', '{{.Server.Version}}'),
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

    def check_catalogues(self, tables, expected):
        for name, entry in expected.items():
            self.assertIn(name, tables)
            self.assertEqual(tables[name], entry, name)
            self.assertIs(type(tables[name][0]), int, name)

    def verify_upgrade_table_facts(self, legacy_facts, facts, legacy_projection, projection, rows,
                                   *, catalogue_snapshots=None):
        # Only the 38 to 41 rehearsal registers the new types. The earlier
        # reservation fixture still requires unchanged catalogue digests.
        expected = dict(legacy_facts)
        if catalogue_snapshots is not None:
            source, upgraded = catalogue_snapshots
            before, after = recovery_catalogues()
            self.check_catalogues(source, before)
            self.check_catalogues(upgraded, after)
            for name in before:
                self.assertIn(name, legacy_facts)
                self.assertIn(name, facts)
                self.assertEqual(legacy_facts[name], before[name][1], name)
                expected[name] = after[name][1]
        # The original whole-table digests still cover every unaffected table.
        # Compare the four original facts separately for legacy fixtures and the full row on 38 → 41.
        exceptions = {'schema_migrations', 'sqlite_sequence', 'account_sessions', 'account_email_proofs'}
        for name, value in legacy_facts.items():
            self.assertRegex(value, r'^[0-9a-f]{64}$')
            self.assertRegex(facts[name], r'^[0-9a-f]{64}$')
            if name not in exceptions | {'device_edit_reservations'}:
                self.assertEqual(facts[name], expected[name], name)
        for result in (legacy_projection, projection):
            self.check_reservation_facts(result, False)
        self.check_reservation_facts(rows, True)
        self.assertTrue(legacy_projection == projection, 'Original reservation facts changed')
        self.assertTrue([row[:4] for row in rows] == projection, 'Complete reservation row projection changed')

    def verify_upgrade_snapshots(self, source, upgraded):
        from backend.infrastructure_schema import TABLES

        self.assertEqual(upgraded['account_sessions'][0], 0)
        self.assertEqual(set(upgraded), set(source) | set(TABLES))
        for name in set(TABLES) - {'subnet_vlans', 'vlan_definitions'}:
            self.assertEqual(upgraded[name][0], 0, name)
        # Unlike the earlier digest, the complete snapshot includes saved locations.
        before, after = recovery_catalogues()
        self.check_catalogues(source, before)
        self.check_catalogues(upgraded, after)
        for name in source.keys() - {'schema_migrations', 'account_sessions'}:
            self.assertEqual(upgraded[name], after.get(name, source[name]), name)

    def verify_populated_fixture(self, image, mount, snapshot, data):
        """Retain the populated-data assertions on both release images."""
        expected_counts = {
            'device_inventory_view_preferences': 2,
            'device_duplication_operations': 2,
            'service_desk_attachments': 4,
            'service_desk_ticket_reads': 1,
            'inventory_batch1_devices': 2,
            'inventory_batch1_subnets': 1,
            'inventory_batch1_allocations': 2,
        }
        for table, count in expected_counts.items():
            self.assertEqual(snapshot['tables'][table][0], count, table)
        self.assertGreater(snapshot['tables']['service_desk_message_reads'][0], 0)
        self.assertGreater(snapshot['tables']['device_equipment_associations'][0], 0)
        facts = json.loads(self.helper(image, mount, 'batch2-facts'))
        self.assertEqual(facts['rows'], data['batch2']['rows'])
        self.assertTrue(all(len(account['result']['deviceIds']) == 2
                            for account in data['batch2']['accounts'].values()))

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
        checksum = self.helper(self.review, restored, 'save', 'candidate-grant')
        self.assertRegex(checksum, r'^[a-f0-9]{64}$')
        grant_volume = self.volume('restore41-grant')
        self.helper(self.review, grant_volume, 'restore', 'candidate-grant')
        self.compare(self.snapshot(self.review, grant_volume), held)
        clone = self.compose('restore41-grant', self.review, grant_volume)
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
        # Racks is deliberately disabled in this fixture: the API must hide it.
        # Check the stored rack rows separately after the final container stop.
        for inventory in (state, final_state):
            self.assertIs(inventory['sections']['Racks'], False)
            self.assertIs(inventory['racksEnabled'], False)
            self.assertNotIn('racks', inventory)
            self.assertNotIn('rackAccessories', inventory)
        for key in ('devices', 'ipAllocations', 'deviceRevisions'):
            self.assertEqual(final_state[key], state[key], key)
        self.request('/api/logout', session=owner, payload={})
        self.stop(clone, container)
        final_snapshot = self.snapshot(self.review, grant_volume)
        for table in ('inventory_racks', 'inventory_rack_accessories'):
            self.assertEqual(final_snapshot['tables'][table], held['tables'][table], table)
        print('RESERVATION RESTORE PASS: matched stopped archive; live old proof rejected, exact row retained, fresh acquisition released without data changes', flush=True)

    def test_complete_named_volume_recovery_and_matching_rollback(self):
        t = self
        old, new = t.published, t.review
        evidence = t.evidence
        self.assertIsNotNone(evidence, "Private recovery evidence directory is required")
        print("RECOVERY OPERATION source-population", flush=True)
        t.backups = t.volume("archives")
        source = t.volume("source")
        oldstack = t.compose("source", old, source)
        container = t.start(oldstack, source, old)
        t.trust_published(container)
        t.stop(oldstack, container)
        self.assertEqual(json.loads(t.helper(old, source, "snapshot"))["version"], t.source_schema)
        current_fixture = t.fixture
        try:
            t.fixture = t.source_fixture
            t.helper(old, source, "seed-published")
            data = json.loads(t.helper(old, source, "seed-final"))
        finally:
            t.fixture = current_fixture
        print(t.helper(old, source, "verify-final-security"), flush=True)
        populated_source = t.snapshot(old, source)
        self.assertEqual(populated_source["version"], t.source_schema)
        t.verify_populated_fixture(old, source, populated_source, data)

        def functional(image, mount):
            t.review, t.restored = image, mount
            try:
                t.functional_final(data)
            finally:
                t.review = new

        print("RECOVERY OPERATION source-backup", flush=True)
        # The previous published image already stores session-bound reservation verifiers.
        c = t.start(oldstack, source, old, recreate=True)
        functional(old, source)
        legacy_session = t.login("restore-owner")
        grant, _ = t.request("/api/devices/edit/start", session=legacy_session,
                              payload={"deviceId":"restore-device", "reservationVersion":1})
        assert grant["status"] == "reserved" and re.fullmatch(r"[0-9a-f]{64}", grant["reservationId"])
        t.stop(oldstack, c)
        b38 = t.snapshot(old, source)
        audit38 = t.audit_facts(old, source)
        p38 = t.read_reservation_facts(old, source)
        original_rows = t.read_reservation_facts(old, source, complete=True)
        assert len(p38) == 1 and p38[0][0] == "restore-device"
        assert p38[0][2:4] == [grant["expiresAt"], grant["revision"]]
        f38 = json.loads(t.helper(old, source, "upgrade-facts"))
        loc38 = json.loads(t.helper(old, source, "upgrade-locations"))
        assert b38["version"] == t.source_schema
        t.record_json("source-stopped", b38)
        t.retain_archive(old, source, "source", evidence)

        print("RECOVERY OPERATION source-restore", flush=True)
        # Prove complete stopped backup restore with the matching source image.
        rest38 = t.volume("restore38")
        t.helper(old, rest38, "restore", "source")
        t.compare(t.snapshot(old, rest38), b38)
        stack38 = t.compose("restore38", old, rest38)
        c = t.start(stack38, rest38, old)
        t.request("/api/session", session=legacy_session)
        functional(old, rest38)
        t.stop(stack38, c)
        t.compare_after_probes(old, rest38, b38, audit38, FUNCTIONAL_AUDIT)
        print("DIRECT SOURCE RESTORE PASS", flush=True)

        print("RECOVERY OPERATION upgrade", flush=True)
        # Independent restored copy; change only the image for the direct migration.
        up = t.volume("upgrade41")
        t.helper(old, up, "restore", "source")
        t.compare(t.snapshot(old, up), b38)
        stack41 = t.compose("upgrade41", new, up)
        c = t.start(stack41, up, new)
        t.stop(stack41, c)
        b41 = t.snapshot(new, up)
        audit41 = t.audit_facts(new, up)
        rows = t.read_reservation_facts(new, up, complete=True)
        t.verify_upgrade_table_facts(f38, json.loads(t.helper(new, up, "upgrade-facts")),
                                     p38, t.read_reservation_facts(new, up), rows,
                                     catalogue_snapshots=(b38["tables"], b41["tables"]))
        assert rows == original_rows, "Reservation verifiers changed during the marker upgrade"
        assert b41["version"] == t.target_schema and b41["tables"]["schema_migrations"][0] == t.target_schema
        assert json.loads(t.helper(new, up, "upgrade-locations")) == loc38
        t.verify_upgrade_snapshots(b38["tables"], b41["tables"])
        assert {k:v for k,v in b41["files"].items() if not k.startswith("caffoot.sqlite3")} == {k:v for k,v in b38["files"].items() if not k.startswith("caffoot.sqlite3")}
        for key in ("mode","uid","gid"):
            assert b41["files"]["caffoot.sqlite3"][key] == b38["files"]["caffoot.sqlite3"][key]
        t.compare(t.snapshot(old, source), b38)
        t.record_json("candidate-upgraded", b41)
        print(t.helper(new, up, "verify-final-security"), flush=True)

        # Both the old session proof and a stored verifier must fail under the new session.
        # The live-grant check must complete before original expiry, not merely pass
        # because the lock expired. Keep raw proof material out of logs/evidence.
        print("RECOVERY OPERATION migration-reservation", flush=True)
        c = t.start(stack41, up, new, recreate=True)
        assert time.time() < grant["expiresAt"], "Expired before live migration check"
        t.request("/api/session", status=401, session=legacy_session)
        owner = t.login("restore-owner")
        state, _ = t.request("/api/inventory/state", session=owner)
        device, = [d for d in state["devices"] if d["id"]=="restore-device"]
        for invalid in (rows[0][4], grant["reservationId"]):
            proof = {"deviceId":"restore-device","reservationId":invalid}
            assert t.request("/api/devices/edit/cancel", session=owner, payload=proof)[0] == {"status":"not_current"}
            for route, fields in (("/api/devices/edit/save",{"record":device}),("/api/devices/delete",{})):
                assert t.request(route, session=owner, status=409,
                                 payload=dict(proof, revision=grant["revision"], **fields))[0]["code"] == "stale_device_reservation"
        assert time.time() < grant["expiresAt"], "Grant expired during rejection checks"
        t.stop(stack41, c)
        assert t.read_reservation_facts(new, up, complete=True) == rows
        c = t.start(stack41, up, new, recreate=True)
        fresh, _ = t.request("/api/devices/edit/start", session=owner,
                             payload={"deviceId":"restore-device","reservationVersion":1})
        assert fresh["status"]=="reserved" and fresh["reservationId"]!=proof["reservationId"]
        assert t.request("/api/devices/edit/cancel", session=owner, payload=proof)[0] == {"status":"not_current"}
        assert t.request("/api/devices/edit/cancel", session=owner, payload={"deviceId":"restore-device","reservationId":fresh["reservationId"]})[0] == {"status":"released"}
        final, _ = t.request("/api/inventory/state", session=owner)
        # Racks is disabled; the stopped snapshot comparison below still
        # checks every stored rack and accessory row without exposing them.
        for inventory in (state, final):
            t.assertIs(inventory["sections"]["Racks"], False)
            t.assertIs(inventory["racksEnabled"], False)
            t.assertNotIn("racks", inventory)
            t.assertNotIn("rackAccessories", inventory)
        for key in ("devices", "ipAllocations", "deviceRevisions"):
            t.assertEqual(final[key], state[key], key)
        t.request("/api/logout", session=owner, payload={})
        functional(new, up)
        t.stop(stack41, c)
        saved41, saved_audit = t.compare_after_probes(
            new, up, b41, audit41, [('sign_in', 'restore-owner')] + FUNCTIONAL_AUDIT,
            changed_tables=('device_edit_reservations',))
        self.assertEqual(saved41["tables"]["device_edit_reservations"][0], 0)
        self.assertEqual(saved41["tables"]["account_sessions"][0], 0)
        t.verify_populated_fixture(new, up, saved41, data)
        t.check_catalogues(saved41["tables"], recovery_catalogues()[1])
        print("RECOVERY OPERATION candidate-backup", flush=True)
        t.record_json("candidate-stopped", saved41)
        t.retain_archive(new, up, "candidate", evidence)
        print("DIRECT UPGRADE PASS", flush=True)

        print("RECOVERY OPERATION candidate-restore", flush=True)
        # Fresh matching candidate restore, restart, recreate, complete comparisons.
        r41 = t.volume("restore41")
        t.helper(new, r41, "restore", "candidate")
        t.compare(t.snapshot(new, r41), saved41)
        target = t.compose("restore41", new, r41)
        c = t.start(target, r41, new)
        functional(new, r41)
        print("RECOVERY OPERATION candidate-restart", flush=True)
        t.docker(*target, "restart")
        t.wait_ready(target)
        functional(new, r41)
        t.stop(target, c)
        t.compare_after_probes(new, r41, saved41, saved_audit, FUNCTIONAL_AUDIT * 2)
        print("RECOVERY OPERATION candidate-recreate", flush=True)
        replacement = t.start(target, r41, new, recreate=True)
        assert replacement != c
        functional(new, r41)
        t.stop(target, replacement)
        restored_snapshot, restored_audit = t.compare_after_probes(new, r41, saved41, saved_audit, FUNCTIONAL_AUDIT * 3)
        print("DIRECT CANDIDATE RESTORE AND RECREATE PASS", flush=True)
        print(t.helper(new, r41, "verify-final-security"), flush=True)

        print("RECOVERY OPERATION independent-receipts", flush=True)
        # Retain the independent employee and IT-reader acknowledgement check.
        replacement = t.start(target, r41, new, recreate=True)
        t.acknowledge_one_member(data)
        t.docker(*target, "restart")
        t.wait_ready(target)
        t.verify_acknowledged_member(data)
        t.stop(target, replacement)
        receipt_events = [('sign_in', name) for name in
                          ('staff', 'reader-enrolled', 'staff', 'staff-voluntary', 'reader-enrolled', 'editor')]
        after, after_audit = t.compare_after_probes(
            new, r41, restored_snapshot, restored_audit, receipt_events,
            changed_tables=('service_desk_message_reads', 'service_desk_ticket_reads'))
        t.record_json("candidate-after-receipt", after)
        assert after["tables"]["service_desk_ticket_reads"][0] == 2
        assert after["tables"]["service_desk_message_reads"][0] > saved41["tables"]["service_desk_message_reads"][0]
        replacement = t.start(target, r41, new, recreate=True)
        t.verify_acknowledged_member(data)
        t.stop(target, replacement)
        t.compare_after_probes(new, r41, after, after_audit, receipt_events[2:])
        print("INDEPENDENT RECEIPT WRITE PASS", flush=True)
        print("RECOVERY OPERATION restored-reservation", flush=True)
        t.verify_restored_reservation(target, r41)
        print("RECOVERY OPERATION bind-restore", flush=True)
        t.focus_bind(saved41, saved_audit)
        print("CANDIDATE GRANT AND BIND PASS", flush=True)

        print("RECOVERY OPERATION rollback", flush=True)
        # Matching prior-image rollback from untouched pre-upgrade archive, not
        # downgrading an upgraded DB. Separate storage, original remains untouched.
        rb = t.volume("rollback38")
        t.helper(old, rb, "restore", "source")
        t.compare(t.snapshot(old, rb), b38)
        rollback = t.compose("rollback38", old, rb)
        c = t.start(rollback, rb, old)
        t.request("/api/session", session=legacy_session)
        functional(old, rb)
        t.stop(rollback, c)
        print("RECOVERY OPERATION rollback-recreate", flush=True)
        replacement = t.start(rollback, rb, old, recreate=True)
        assert replacement != c
        functional(old, rb)
        t.stop(rollback, replacement)
        t.compare_after_probes(old, rb, b38, audit38, FUNCTIONAL_AUDIT * 2)
        t.compare(t.snapshot(old, source), b38)
        t.compare(t.snapshot(new, up), saved41)
        print("RECOVERY OPERATION fixture-cleanup", flush=True)
        assert t.doCleanups()
        print("PREVIOUS RELEASE BACKUP UPGRADE RESTORE ROLLBACK PASS", flush=True)
