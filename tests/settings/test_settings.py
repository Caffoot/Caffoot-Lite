"""Check organisation settings, private mail configuration and Clean Start safeguards."""
import copy
import json
import sqlite3
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, hash_password
from backend.collection_saves import change_ipam_subnet_and_vlan_records
from backend.device_saves import create_device
from backend.email_templates import email_template_state, mutate_email_templates, read_email_branding, sample_email
from backend.equipment_lifecycle import read_lifecycle_settings, save_lifecycle_settings
from backend.feature_settings import read_feature_settings, save_feature_setting, unique_feature_fields
from backend.inventory import reconstruct_inventory
from backend.inventory_projection import project_inventory_response
from backend.ipam_linking import unique_link_fields
from backend.mfa import code_at
from backend.reset_inventory import reset_inventory
from backend.schema import initialise_database
from backend.service_desk_schema import OTHER_TICKET_CATEGORY_ID, SOFTWARE_TICKET_CATEGORY_ID
from backend.service_desk_settings import read_service_desk_settings, save_service_desk_settings
from backend.sessions import login_session, session_account
from backend.settings_saves import save_inventory_setting
from backend.smtp_settings import public_settings, read_delivery_settings, save_settings, send_test_email
from backend.staff_directory import unique_directory_fields
from enabled_inventory import enable_inventory_features


class SettingsTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        self.secret = secret
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))

    def test_feature_choices_hide_without_destroying_saved_data(self):
        create_device(self.database, self.owner, dict(id='desktop', name='Saved workstation', type='Desktop',
                      mountType='Unknown', primaryIp='', location='Office'))
        before = reconstruct_inventory(self.database)
        with self.assertRaises(ValueError):
            save_feature_setting(self.database, self.owner, self.token, dict(feature='devices', enabled=False))
        save_feature_setting(self.database, self.owner, self.token, dict(feature='devices', enabled=False, confirmDisable=True))
        projected = project_inventory_response(self.database, self.owner, copy.deepcopy(before))
        self.assertNotIn('devices', projected)
        self.assertEqual(reconstruct_inventory(self.database)['devices'], before['devices'])
        save_feature_setting(self.database, self.owner, self.token, dict(feature='devices', enabled=True))
        self.assertTrue(read_feature_settings(self.database, self.owner)['devices'])
        self.assertEqual(reconstruct_inventory(self.database)['devices'], before['devices'])
        for payload in [dict(feature='unknown', enabled=True), dict(feature='devices', enabled=1),
                        dict(feature='devices', enabled=True, extra=True)]:
            with self.assertRaises(ValueError):
                save_feature_setting(self.database, self.owner, self.token, payload)
        with self.assertRaises(PermissionError):
            save_feature_setting(self.database, self.owner, '0' * 64, dict(feature='devices', enabled=True))

    def test_all_existing_optional_features_keep_the_same_write_rules(self):
        features = ('devices', 'ipam', 'racks', 'suppliers', 'equipment_lifecycle', 'it_assets')
        self.assertEqual(set(read_feature_settings(self.database, self.owner)), set(features))
        for feature in features:
            with self.subTest(feature=feature):
                before = read_feature_settings(self.database, self.owner)
                enabled = save_feature_setting(self.database, self.owner, self.token,
                                               dict(feature=feature, enabled=True))
                self.assertEqual(enabled, dict(before, **{feature: True}))
                saved = list(self.database.iterdump())
                with self.assertRaisesRegex(ValueError, 'Disabling a feature requires confirmation'):
                    save_feature_setting(self.database, self.owner, self.token,
                                         dict(feature=feature, enabled=False))
                self.assertEqual(list(self.database.iterdump()), saved)
                disabled = save_feature_setting(self.database, self.owner, self.token,
                                                dict(feature=feature, enabled=False, confirmDisable=True))
                self.assertEqual(disabled, dict(before, **{feature: False}))
                restored = save_feature_setting(self.database, self.owner, self.token,
                                                dict(feature=feature, enabled=before[feature], confirmDisable=True))
                self.assertEqual(restored, before)
        saved = list(self.database.iterdump())
        with self.assertRaisesRegex(ValueError, 'Invalid feature setting'):
            save_feature_setting(self.database, self.owner, self.token, dict(feature='unknown', enabled=True))
        self.assertEqual(list(self.database.iterdump()), saved)

    def test_duplicate_request_fields_preserve_route_contracts(self):
        # All live request hooks reject duplicates, including in nested objects.
        for hook, message in (
            (unique_directory_fields, 'Duplicate directory field'),
            (unique_feature_fields, 'Duplicate feature setting field'),
            (unique_link_fields, 'Duplicate Link to IPAM field'),
        ):
            with self.subTest(hook=hook.__name__):
                self.assertEqual(json.loads('{"enabled":true,"nested":{"enabled":false}}',
                                            object_pairs_hook=hook),
                                 {'enabled': True, 'nested': {'enabled': False}})
                self.assertEqual(json.loads('{}', object_pairs_hook=hook), {})
                for raw in ('{"enabled":true,"enabled":false}',
                            '{"nested":{"enabled":true,"enabled":true}}',
                            '{"nested":[{"enabled":true,"enabled":false}]}'):
                    with self.assertRaisesRegex(ValueError, '^' + message + '$'):
                        json.loads(raw, object_pairs_hook=hook)

    def test_managed_settings_and_clean_start_preserve_security_and_history(self):
        software = [dict(key='editor', label='Fictional Editor')]
        save_inventory_setting(self.database, self.owner, 'installedSoftware', software)
        self.assertEqual(reconstruct_inventory(self.database)['installedSoftware'], software)
        before = list(self.database.iterdump())
        with self.assertRaises(ValueError):
            save_inventory_setting(self.database, self.owner, 'installedSoftware', [dict(key='editor', label='x' * 101)])
        self.assertEqual(list(self.database.iterdump()), before)
        subnet = dict(id='office', name='Office LAN', kind='network', purpose='LAN',
                      cidr='192.0.2.0/24', gateway='192.0.2.1', gatewayState='configured')
        change_ipam_subnet_and_vlan_records(self.database, self.owner, [
            dict(collection='subnets', id=subnet['id'], record=subnet, expected=None)
        ], expected_vlans=[])
        create_device(self.database, self.owner, dict(id='desktop', name='Saved workstation',
                      type='Desktop', mountType='Unknown', primaryIp='', dhcpAssigned=True,
                      dhcpSubnetId=subnet['id']))
        categories_query = 'SELECT id,name,hidden FROM service_desk_categories ORDER BY id'
        default_categories = self.database.execute(categories_query).fetchall()
        self.assertEqual(len(default_categories), 13)
        self.assertIn((10, 'Software / Applications', 0), default_categories)
        self.assertIn((12, 'Other / Not Listed', 0), default_categories)
        self.assertEqual((SOFTWARE_TICKET_CATEGORY_ID, OTHER_TICKET_CATEGORY_ID), (10, 12))
        self.assertEqual([row for row in default_categories if row[1] == 'General Question'],
                         [(13, 'General Question', 0)])
        with self.database:
            self.database.execute("UPDATE service_desk_categories SET hidden=1 WHERE id=13")
            self.database.execute("INSERT INTO service_desk_categories(name) VALUES('Fictional custom category')")
        accounts = self.database.execute('SELECT * FROM accounts').fetchall()
        history = self.database.execute('SELECT record_json FROM inventory_change_history ORDER BY id').fetchall()
        guards = self.database.execute("SELECT name,sql FROM sqlite_schema WHERE type='trigger' ORDER BY name").fetchall()
        with self.assertRaises(PermissionError):
            reset_inventory(self.database, 999, session_token=self.token)
        reset_inventory(self.database, self.owner, session_token=self.token)
        self.assertEqual(reconstruct_inventory(self.database)['devices'], [])
        self.assertEqual(reconstruct_inventory(self.database)['subnets'], [])
        from backend.device_types import PROFILES
        self.assertEqual(len(reconstruct_inventory(self.database)['deviceTypes']), 31)
        for name in ('IP Phone', 'IP Camera', *PROFILES):
            self.assertEqual(reconstruct_inventory(self.database)['deviceTypes'].count(name), 1)
        self.assertTrue(reconstruct_inventory(self.database)['managedOptionsCleared'])
        self.assertEqual(reconstruct_inventory(self.database)['deviceLocations'], ['Unknown', 'Mobile Working'])
        self.assertEqual(self.database.execute(categories_query).fetchall(), default_categories)
        self.assertEqual(self.database.execute('SELECT * FROM accounts').fetchall(), accounts)
        self.assertEqual(session_account(self.database, self.token), self.owner)
        self.assertEqual(self.database.execute('SELECT record_json FROM inventory_change_history ORDER BY id').fetchall()[:len(history)], history)
        self.assertEqual(self.database.execute("SELECT name,sql FROM sqlite_schema WHERE type='trigger' ORDER BY name").fetchall(), guards)
        self.assertEqual(self.database.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_clean_start_rechecks_authorisation_after_waiting_for_writer(self):
        create_device(self.database, self.owner, dict(id='desktop', name='Saved workstation', type='Desktop',
                      mountType='Unknown', primaryIp=''))
        # Keep full section grants after losing administrator status.
        with self.database:
            self.database.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',
                                      [(self.owner, section, 'edit') for section in ('Devices', 'IPAM', 'Racks')])
        changes = (
            ('DELETE FROM account_sessions WHERE account_id=?', (self.owner,)),
            ('UPDATE accounts SET is_admin=0 WHERE id=?', (self.owner,)),
            ("UPDATE organisation_features SET enabled=0 WHERE feature='racks'", ()),
        )
        with tempfile.TemporaryDirectory() as directory, ThreadPoolExecutor(max_workers=1) as pool:
            for index, (sql, parameters) in enumerate(changes):
                path = Path(directory) / f'clean-start-{index}.sqlite3'
                waiting = threading.Event()

                def reset():
                    with closing(sqlite3.connect(path, timeout=8)) as connection:
                        connection.set_trace_callback(
                            lambda statement: waiting.set() if statement == 'BEGIN IMMEDIATE' else None)
                        reset_inventory(connection, self.owner, session_token=self.token)

                with self.subTest(change=sql), closing(sqlite3.connect(path)) as writer:
                    self.database.backup(writer)
                    writer.execute('BEGIN IMMEDIATE')
                    writer.execute(sql, parameters)
                    expected = list(writer.iterdump())
                    request = pool.submit(reset)
                    try:
                        self.assertTrue(waiting.wait(5))
                    finally:
                        writer.commit()
                    with self.assertRaises(PermissionError):
                        request.result(timeout=10)
                    self.assertEqual(list(writer.iterdump()), expected)

    def test_template_drafts_publication_and_safe_sample(self):
        identity = 'ticket-closed'
        original = email_template_state(self.database, identity)
        wording = dict(subject='Fictional subject', body='<p>Hello {{employee_name}}</p><script>bad()</script>')
        draft = mutate_email_templates(self.database, self.owner, self.token,
                    dict(action='draft', id=identity, revision=original['revision'], **wording))
        self.assertEqual(draft['published'], original['published'])
        self.assertNotIn('<script', draft['draft']['body'])
        with self.assertRaises(FileExistsError):
            mutate_email_templates(self.database, self.owner, self.token, dict(action='publish', id=identity, revision=0))
        published = mutate_email_templates(self.database, self.owner, self.token,
                        dict(action='publish', id=identity, revision=draft['revision']))
        self.assertEqual(published['published']['subject'], 'Fictional subject')
        sample, _ = sample_email(self.database, self.owner, dict(action='preview', id=identity, **published['published']))
        self.assertNotIn('bad()', sample['html'])
        self.assertNotIn('Saved workstation', sample['text'])
        for body in ['<a href="javascript:alert(1)">Link</a>', '{{unknown_token}}']:
            with self.assertRaises(ValueError):
                mutate_email_templates(self.database, self.owner, self.token,
                    dict(action='draft', id=identity, revision=published['revision'], subject='Subject', body=body))
        restored = mutate_email_templates(self.database, self.owner, self.token, dict(action='restore', id=identity))
        self.assertEqual(restored, original['default'])
        self.assertEqual(email_template_state(self.database, identity)['published'], published['published'])

    def test_private_smtp_storage_password_retention_and_encrypted_delivery(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'smtp-settings.json'
            payload = dict(host='mail.example.test', port=587, security='starttls', authenticate=True,
                username='mailer', password='Private SMTP password', fromName='Fictional Organisation',
                fromEmail='support@example.test', insecureConfirmed=False, itSupportEmail='help@example.test')
            visible = save_settings(path, payload)
            self.assertNotIn('password', visible)
            self.assertTrue(visible['passwordConfigured'])
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            save_settings(path, dict(payload, password=''))
            self.assertEqual(read_delivery_settings(path)['password'], payload['password'])
            before = path.read_bytes()
            for changed in [dict(security='none'), dict(port=True), dict(host='bad\nhost'),
                            dict(password='', username='different user')]:
                with self.assertRaises(ValueError):
                    save_settings(path, dict(payload, **changed))
                self.assertEqual(path.read_bytes(), before)
            # Replace only the external mail transport; verify TLS precedes credential delivery.
            with patch('backend.smtp_settings.smtplib.SMTP') as transport, patch('backend.smtp_settings._NEXT_TEST_AT', 0):
                send_test_email(path, 'recipient@example.test')
                calls = transport.return_value.method_calls
                self.assertLess([item[0] for item in calls].index('starttls'), [item[0] for item in calls].index('login'))
                with self.assertRaises(ValueError):
                    send_test_email(path, 'recipient@example.test')
            path.chmod(0o644)
            with self.assertRaises(OSError):
                public_settings(path)

    def test_lifecycle_and_service_desk_configuration_conflicts(self):
        save_feature_setting(self.database, self.owner, self.token, dict(feature='equipment_lifecycle', enabled=True))
        current = read_lifecycle_settings(self.database, self.owner)
        self.assertEqual(next(item['label'] for item in current['types'] if item['name'] == 'Desktop'), 'Workstation PC')
        payload = dict(revision=current['revision'], warrantyDays=45, replacementDays=90,
                       types=[dict(name=item['name'], years=item['years']) for item in current['types']])
        updated = save_lifecycle_settings(self.database, self.owner, self.token, payload)
        self.assertEqual(updated['warrantyDays'], 45)
        with self.assertRaises(FileExistsError):
            save_lifecycle_settings(self.database, self.owner, self.token, payload)
        support = save_service_desk_settings(self.database, self.owner, self.token, dict(action='add-category', name='Fictional category'))
        category = next(item for item in support['categories'] if item['name'] == 'Fictional category')
        save_service_desk_settings(self.database, self.owner, self.token, dict(action='hide-category', id=category['id'],
                     previousName=category['name'], previousHidden=bool(category['hidden'])))
        with self.assertRaises(ValueError):
            save_service_desk_settings(self.database, self.owner, self.token, dict(action='add-category', name='Fictional category'))

    def test_branding_preview_and_calendar_edits_remain_separate_from_saved_values(self):
        branding = read_email_branding(self.database)
        payload = dict(action='branding', revision=branding['revision'], name='Fictional <Company>',
                       primary='#123456', accent='#654321', footer='Fictional footer', logo=None)
        saved = mutate_email_templates(self.database, self.owner, self.token, payload)
        self.assertEqual(saved['name'], 'Fictional <Company>')
        with self.assertRaises(FileExistsError):
            mutate_email_templates(self.database, self.owner, self.token, payload)
        before = list(self.database.iterdump())
        invalid = dict(payload, revision=saved['revision'], primary='red; background:url(https://other.test)')
        with self.assertRaises(ValueError):
            mutate_email_templates(self.database, self.owner, self.token, invalid)
        self.assertEqual(list(self.database.iterdump()), before)
        template = email_template_state(self.database, 'ticket-closed')['published']
        mail, _ = sample_email(self.database, self.owner, dict(action='preview', id='ticket-closed', **template))
        self.assertIn('Fictional &lt;Company&gt;', mail['html'])
        self.assertEqual(list(self.database.iterdump()), before)
        calendar = read_service_desk_settings(self.database, self.owner)
        hours = copy.deepcopy(calendar['workingHours'])
        hours[0]['end'] = '16:00'
        request = dict(action='working-hours', calendarRevision=calendar['calendarRevision'], workingHours=hours)
        saved_calendar = save_service_desk_settings(self.database, self.owner, self.token, request)
        self.assertEqual(saved_calendar['workingHours'][0]['end'], '16:00')
        with self.assertRaises(FileExistsError):
            save_service_desk_settings(self.database, self.owner, self.token, request)
        saved_exclusion = save_service_desk_settings(self.database, self.owner, self.token, dict(action='add-date', date='2027-01-01', reason='Closed'))
        self.assertIn({'date': '2027-01-01', 'reason': 'Closed'}, read_service_desk_settings(self.database, self.owner)['excludedDates'])
        save_service_desk_settings(self.database, self.owner, self.token, dict(action='remove-date', date='2027-01-01', calendarRevision=saved_exclusion['calendarRevision']))
        self.assertNotIn({'date': '2027-01-01', 'reason': 'Closed'}, read_service_desk_settings(self.database, self.owner)['excludedDates'])

    def test_reviewed_excluded_date_removal_refuses_replacement(self):
        def save(**payload):
            return save_service_desk_settings(self.database, self.owner, self.token, payload)

        day = '2027-01-02'
        first = save(action='add-date', date=day, reason='Original closure')
        original = dict(action='remove-date', date=day, calendarRevision=first['calendarRevision'])
        save(**original)
        replacement = save(action='add-date', date=day, reason='Replacement closure')
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save(**original)
        self.assertEqual(list(self.database.iterdump()), before)
        self.assertEqual(replacement['excludedDates'], [{'date': day, 'reason': 'Replacement closure'}])
        for payload in [dict(action='remove-date', date=day),
                        dict(original, calendarRevision=True), dict(original, calendarRevision='3'),
                        dict(original, calendarRevision=None), dict(original, calendarRevision=0)]:
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                save(**payload)
            self.assertEqual(list(self.database.iterdump()), before)
        save(action='remove-date', date=day, calendarRevision=replacement['calendarRevision'])
        restored = save(action='add-date', date=day, reason='Original closure')
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save(**original)
        self.assertEqual(list(self.database.iterdump()), before)
        removed = save(action='remove-date', date=day, calendarRevision=restored['calendarRevision'])
        self.assertEqual(removed['excludedDates'], [])
        self.assertGreater(removed['calendarRevision'], restored['calendarRevision'])

    def test_reviewed_category_visibility_refuses_intervening_changes(self):
        def save(**payload):
            return save_service_desk_settings(self.database, self.owner, self.token, payload)

        def category(result):
            return next(item for item in result['categories'] if item['id'] == identity)

        added = save(action='add-category', name='Fictional support')
        identity = next(item['id'] for item in added['categories'] if item['name'] == 'Fictional support')
        original_hide = dict(action='hide-category', id=identity, previousName='Fictional support', previousHidden=False)
        renamed = category(save(action='rename-category', id=identity, previousName='Fictional support', name='Fictional revised'))
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save(**original_hide)
        self.assertEqual(list(self.database.iterdump()), before)
        current_hide = dict(original_hide, previousName=renamed['name'])
        for payload in [dict(action='hide-category', id=identity),
                        dict(current_hide, previousHidden=0), dict(current_hide, previousName=None)]:
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                save(**payload)
            self.assertEqual(list(self.database.iterdump()), before)
        hidden = category(save(**current_hide))
        self.assertTrue(hidden['hidden'])
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save(**current_hide)
        self.assertEqual(list(self.database.iterdump()), before)
        reviewed_restore = dict(action='restore-category', id=identity, previousName=hidden['name'], previousHidden=True)
        renamed_again = category(save(action='rename-category', id=identity, previousName=hidden['name'], name='Fictional final'))
        self.assertTrue(renamed_again['hidden'])
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save(**reviewed_restore)
        self.assertEqual(list(self.database.iterdump()), before)
        current_restore = dict(reviewed_restore, previousName=renamed_again['name'])
        visible = category(save(**current_restore))
        self.assertFalse(visible['hidden'])
        before = list(self.database.iterdump())
        with self.assertRaises(FileExistsError):
            save(**current_restore)
        self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(ValueError):
            save(action='hide-category', id=OTHER_TICKET_CATEGORY_ID, previousName='Other / Not Listed', previousHidden=False)
        with self.assertRaises(PermissionError):
            save_service_desk_settings(self.database, self.owner, '0' * 64, dict(current_hide, previousName=visible['name']))
        self.assertEqual(list(self.database.iterdump()), before)

        calendar = save(action='add-date', date='2027-01-03', reason='Fictional closure')
        self.database.execute('INSERT INTO accounts(id,username,password_hash,mfa_secret,mfa_confirmed) VALUES(2,?,?,?,1)',
                              ('reader', hash_password('Fictional reader password'), self.secret))
        self.database.commit()
        reader = login_session(self.database, 'reader', 'Fictional reader password', mfa_code=code_at(self.secret, time.time()))
        self.assertEqual(session_account(self.database, reader), 2)
        before = list(self.database.iterdump())
        for payload in [dict(action='remove-date', date='2027-01-03', calendarRevision=calendar['calendarRevision']),
                        dict(action='hide-category', id=identity, previousName=visible['name'], previousHidden=False),
                        dict(action='restore-category', id=identity, previousName=visible['name'], previousHidden=False)]:
            with self.subTest(payload=payload), self.assertRaises(PermissionError):
                save_service_desk_settings(self.database, 2, reader, payload)
            self.assertEqual(list(self.database.iterdump()), before)
