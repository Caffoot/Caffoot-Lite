"""Check original-backup review, atomic replacement and local administrator recovery."""
import copy
import http.client
import json
import sqlite3
import tempfile
import threading
import time
import unittest
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa, verify_password
from backend.device_assignments import assign_devices
from backend.collection_saves import change_inventory_record, change_ipam_subnet_and_vlan_records
from backend.device_saves import create_device
from backend.advanced_inventory_storage import active_records
from backend.http_security import session_cookie
from backend.import_drafts import ImportDrafts
from backend.import_review import prepare_published_export_review
from backend.inventory import ImportRejected, ProtectedDeviceConflict, inspect_export, reconstruct_inventory
from backend.mfa import code_at
from backend.normalisation_pipeline import PUBLISHED_DEFAULTS
from backend.recover_admin import recover_sole_administrator
from backend.request_auth import csrf_for_session
from backend.schema import initialise_database
from backend.server import Handler
from backend.sessions import login_session, session_account
from backend.staff_directory import save_department
from enabled_inventory import enable_inventory_features


class ImportAndRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, self.secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(self.secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(self.secret, time.time()))
        self.proofs = dict(cookie_header=session_cookie(self.token), origin='https://example.test',
                           allowed_origin='https://example.test', csrf_header=csrf_for_session(self.token))
        self.backup = copy.deepcopy(PUBLISHED_DEFAULTS)
        self.backup['caffootBackup'] = dict(format='caffoot-inventory', schemaVersion=1,
            app='Caffoot Lite', appVersion='1.3.3', exportedAt='2026-12-03T10:00:00Z')
        self.backup['devices'] = [dict(id='imported', name='Imported workstation', type='Desktop',
                                      mountType='Desktop', location='Office', primaryIp='')]

    def raw(self, value=None):
        return json.dumps(self.backup if value is None else value).encode()

    def test_legacy_ip_type_references_refuse_preview_and_offline_replacement(self):
        from backend.device_catalogue import seed_device_types
        from backend.import_commit import restore_reviewed_export_offline
        from backend.inventory import LegacyTypeConflict
        with self.database:
            seed_device_types(self.database)
            self.database.execute("UPDATE equipment_lifecycle_types SET years=6,archived=1 WHERE name='IP Phone'")
            self.database.execute("UPDATE equipment_lifecycle_types SET years=8,archived=1 WHERE name='IP Camera'")
        phone, camera = 'IP Phone', 'IP Camera'
        device = self.backup['devices'][0]
        for names, fields in (
                ('IP Camera and IP Phone', dict(devices=[dict(device, type=phone)], deviceTypes=[camera])),
                (camera, dict(devices=[dict(device, type='ip CAMERA')])),
                (phone, dict(devices=[dict(device, previousTypeDetails=[dict(type=phone)])])),
                (camera, dict(deviceTypeGraphics={'ip camera': 'old'})),
                (phone, dict(hardwareCatalogue=[dict(type=phone)])),
                (phone, dict(hardwareSeedPreferences={'model:' + json.dumps([phone, 'A', 'B']): {}})),
                (camera, dict(installedSoftware=[dict(deviceTypes=['IP CAMERA'])])),
                (phone, dict(softwareTypeExclusions={'Tool': [' ip phone ']}))):
            with self.subTest(fields=fields):
                raw = self.raw(dict(self.backup, **fields))
                before = list(self.database.iterdump())
                with self.assertRaisesRegex(LegacyTypeConflict, names) as preview:
                    ImportDrafts().begin(self.database, raw, **self.proofs)
                with self.assertRaisesRegex(LegacyTypeConflict, names) as offline:
                    restore_reviewed_export_offline(self.database, raw, final_confirmed=True)
                self.assertEqual(str(offline.exception), str(preview.exception))
                self.assertIn('administrator', str(preview.exception))
                self.assertFalse(self.database.in_transaction)
                self.assertEqual(list(self.database.iterdump()), before)

    def test_legacy_ip_type_rechecked_under_write_lock_after_preview(self):
        from backend.device_catalogue import seed_device_types
        from backend.inventory import LegacyTypeConflict
        self.backup['deviceTypes'].append('Office Handsets')
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        # Simulate a previously renamed built-in appearing after the read-only review.
        with self.database:
            seed_device_types(self.database)
            self.database.execute("UPDATE equipment_lifecycle_types SET name='Office Handsets' WHERE name='IP Phone'")
        before = list(self.database.iterdump())
        with self.assertRaises(PermissionError):
            drafts.confirm(self.database, identity, replacement_confirmed=True,
                           **dict(self.proofs, csrf_header='wrong'))
        with self.assertRaisesRegex(ValueError, 'explicit confirmation'):
            drafts.confirm(self.database, identity, **self.proofs)
        statements = []
        self.database.set_trace_callback(statements.append)
        try:
            with self.assertRaisesRegex(LegacyTypeConflict, 'Office Handsets .*IP Phone'):
                drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        finally:
            self.database.set_trace_callback(None)
        locked = statements[statements.index('BEGIN IMMEDIATE'):]
        self.assertTrue(any('FROM equipment_lifecycle_types' in sql for sql in locked))
        self.assertEqual(locked[-1], 'ROLLBACK')
        self.assertFalse(any(sql.startswith(('INSERT', 'UPDATE', 'DELETE')) for sql in locked))
        with self.assertRaisesRegex(ValueError, 'no longer available'):
            drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_legacy_ip_type_conflict_ends_access_point_review(self):
        from backend.device_catalogue import seed_device_types
        from backend.inventory import LegacyTypeConflict
        self.backup['devices'][0].update(type='Access Point', rackId='old-rack', mountType='Rack Mounted')
        self.backup['deviceTypes'].append('IP Camera')
        drafts = ImportDrafts()
        identity, preview = drafts.begin(self.database, self.raw(), **self.proofs)
        self.assertTrue(preview['requiresAccessPointMountReview'])
        with self.database:
            seed_device_types(self.database)
        before = list(self.database.iterdump())
        with self.assertRaisesRegex(LegacyTypeConflict, 'IP Camera'):
            drafts.choose_access_point_mounts(self.database, identity, ['On A Desk'], **self.proofs)
        with self.assertRaisesRegex(ValueError, 'no longer available'):
            drafts.choose_access_point_mounts(self.database, identity, ['On A Desk'], **self.proofs)
        with self.assertRaisesRegex(LegacyTypeConflict, 'IP Camera'):
            drafts.begin(self.database, self.raw(), **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_legacy_ip_type_checks_leave_unrelated_text_and_manual_identities_alone(self):
        from backend.device_catalogue import seed_device_types
        with self.database:
            self.database.execute("INSERT INTO equipment_lifecycle_types(name,years) VALUES('ip phone',4)")
            seed_device_types(self.database)
        self.backup['devices'][0].update(type='ip phone', name='IP Camera', notes='IP Camera',
                                         model='IP Camera', location='IP Camera')
        self.backup['deviceTypes'].extend(['Phone System', 'IP Camera Stand'])
        self.backup['hardwareCatalogue'] = [dict(type='Printer', model='IP Camera')]
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(reconstruct_inventory(self.database)['devices'], self.backup['devices'])
        self.assertEqual(self.database.execute(
            "SELECT years,original_name FROM equipment_lifecycle_types WHERE name='ip phone'"
        ).fetchone(), (4, None))

    def test_reserved_device_type_claims_are_rejected_before_writes(self):
        from backend.device_catalogue import seed_device_types
        from backend.device_types import PROFILES
        key = next(iter(PROFILES)).upper()
        for setting, value in (
                ('deviceTypes', [key]), ('deviceTypeGraphics', {key: 'existing'}),
                ('hardwareCatalogue', [{'type': key}]),
                ('hardwareSeedPreferences', {'model:' + json.dumps([key, 'Maker', 'Model']): {}}),
                ('installedSoftware', [{'deviceTypes': [key]}]), ('softwareTypeExclusions', {'Name': [key]})):
            with self.subTest(setting=setting):
                self.database.execute('INSERT INTO inventory_settings VALUES(?,?)', (setting, json.dumps(value)))
                before = list(self.database.iterdump())
                with self.assertRaisesRegex(ValueError, 'reserved Device Type'):
                    seed_device_types(self.database)
                with self.assertRaisesRegex(ValueError, 'reserved Device Type'):
                    ImportDrafts().begin(self.database, self.raw(dict(self.backup, **{setting: value})), **self.proofs)
                self.assertEqual(list(self.database.iterdump()), before)
                self.database.rollback()
        # Unrelated legacy preference names do not identify a type.
        with self.database:
            self.database.execute('INSERT INTO inventory_settings VALUES(?,?)',
                                  ('hardwareSeedPreferences', json.dumps({'model:old': {'hidden': True}})))
        for name, original in ((key, None), ('Renamed', key), (key.lower(), None)):
            self.database.execute('INSERT INTO equipment_lifecycle_types(name,original_name) VALUES(?,?)',
                                  (name, original))
            before = list(self.database.iterdump())
            with self.assertRaisesRegex(ValueError, 'reserved Device Type'):
                seed_device_types(self.database)
            self.assertEqual(list(self.database.iterdump()), before)
            self.database.rollback()
        self.database.execute('INSERT INTO device_inventory_view_preferences VALUES(?,1,NULL,?)',
                              (self.owner, json.dumps([{'filters': {'type': key}}])))
        with self.assertRaisesRegex(ValueError, 'reserved Device Type'):
            seed_device_types(self.database)
        self.database.rollback()
        with self.database:
            seed_device_types(self.database)
        for name in PROFILES:
            self.backup['devices'][0]['type'] = name
            before = list(self.database.iterdump())
            with self.assertRaisesRegex(ValueError, 'reserved Device Type'):
                ImportDrafts().begin(self.database, self.raw(), **self.proofs)
            self.assertEqual(list(self.database.iterdump()), before)

    def test_physical_type_collisions_across_import_and_restart(self):
        from backend import server
        from backend.device_catalogue import seed_device_types, change_device_catalogue
        from backend.device_types import PROFILES
        from backend.equipment_lifecycle import lifecycle_types, project_device_lifecycle
        manual = [name for profile in PROFILES.values() for name in (profile['label'], profile['label'].swapcase())]
        devices = [dict(self.backup['devices'][0], id=str(i), name='Manual '+str(i), type=name)
                   for i, name in enumerate(manual)]
        self.backup.update(devices=devices, deviceTypes=manual)
        with self.database:
            self.database.execute("INSERT INTO inventory_settings VALUES('deviceTypes',?)", (json.dumps(manual),))
            self.database.executemany("INSERT INTO equipment_lifecycle_types(name,years) VALUES(?,3)",
                                      [(name,) for name in manual])
            seed_device_types(self.database)
            self.database.executemany("UPDATE equipment_lifecycle_types SET years=6 WHERE name=?",
                                      [(key,) for key in PROFILES])
        for key in PROFILES:
            change_device_catalogue(self.database, self.owner, 'type', 'archive', key, '', [])
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        with tempfile.TemporaryDirectory() as folder, patch.object(server, 'DB_PATH', Path(folder)/'inventory.sqlite3'):
            with closing(sqlite3.connect(server.DB_PATH)) as backup:
                self.database.backup(backup)
            server.initialise_database()
            with closing(server.connect()) as restored:
                state = reconstruct_inventory(restored)
                self.assertEqual(state['devices'], devices)
                self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
                self.assertEqual(restored.execute('PRAGMA foreign_key_check').fetchall(), [])
                types = {row['name']: row for row in lifecycle_types(restored)}
                for key, profile in PROFILES.items():
                    self.assertEqual(state['deviceTypes'].count(key), 1)
                    self.assertEqual(types[key], dict(name=key, label=profile['label'], years=6, archived=True))
                for name in manual:
                    self.assertEqual(types[name], dict(name=name, label=name+' (Manually Added)', years=3, archived=False))
                projection = project_device_lifecycle(restored, devices)
                self.assertEqual([d['lifespan'] for d in projection['devices']], [3]*len(manual))
                change_device_catalogue(restored, self.owner, 'type', 'rename', 'NVR', 'Recorder', [str(manual.index('NVR'))])
                self.assertEqual(next(row for row in lifecycle_types(restored) if row['name']=='Recorder')['years'], 3)

    def test_catalogue_upgrade_keeps_local_keys_preferences_and_historical_flags(self):
        from backend.import_commit import restore_reviewed_export_offline
        settings = dict(
            hardwareCatalogue=[dict(id='maker', type='Switch', manufacturer='MikroTik', model='')],
            hardwareSeedPreferences={'maker:dell': dict(label='Training PCs', hidden=True)},
            installedSoftware=[dict(key='customSoftware_dns', label='Pi hole', archived=True, deviceTypes=['Desktop'])],
            softwareTypeExclusions={'LibreOffice': ['Desktop']},
            serverFunctions=[dict(key='localMail', label='Mail Server', archived=True)])
        self.backup.update(settings)
        record = self.backup['devices'][0]
        record.update(MicrosoftOffice=True, ExchangeServer=True, SQLServer=False, customSoftware_dns=True,
                      typeDetails=dict(customSoftware_dns=False, softwarePlatform='QNAP QuTS hero', softwareVersion='h5.3'))
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        for field, value in settings.items():
            self.assertEqual(reconstruct_inventory(self.database)[field], value)
        self.assertEqual(reconstruct_inventory(self.database)['devices'], [record])
        record['typeDetails'].update(catalogSoftware_malwarebytes=True, serverService_Time=False)
        restore_reviewed_export_offline(self.database, self.raw(), final_confirmed=True)
        with closing(sqlite3.connect(':memory:')) as restored:
            self.database.backup(restored)
            initialise_database(restored)
            result = reconstruct_inventory(restored)
            self.assertEqual(result['devices'], [record])
            self.assertEqual({field: result[field] for field in settings}, settings)
            self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0], 'ok')

    def test_restore_distinct_local_software_titles_after_upgrade(self):
        from backend.import_commit import restore_reviewed_export_offline
        from backend.settings_saves import save_inventory_setting
        from backend.ticket_software import available_defaults, employee_installed_software

        first = dict(key='customSoftware_dns', label='Pi hole', deviceTypes=['Desktop'], archived=True)
        second = dict(first, key='customSoftware_filter', label='Pi-hole', archived=False)
        previous = self.backup['installedSoftware'] = [first, second]
        record = self.backup['devices'][0]
        record.update(customSoftware_dns=True, typeDetails=dict(customSoftware_dns=False, customSoftware_filter=False))
        restore_reviewed_export_offline(self.database, self.raw(), final_confirmed=True)
        # Restore either title while its punctuation variant is still present.
        for entries in ([dict(first, archived=False), second],
                        [dict(first, archived=False), dict(second, archived=True)],
                        [dict(first, archived=False), second]):
            save_inventory_setting(self.database, self.owner, 'installedSoftware', entries,
                                   reviewed=True, expected=previous)
            actual = reconstruct_inventory(self.database)
            self.assertEqual(actual['installedSoftware'], entries)
            self.assertEqual(actual['devices'], [record])
            self.assertEqual(employee_installed_software(self.database, record), [])
            self.assertNotIn('catalogSoftware_pi_hole', available_defaults(entries, True))
            previous = entries
        for extra in (dict(second, key='new', label='PI.HOLE'), dict(second, key='catalogSoftware_pi_hole')):
            with self.assertRaisesRegex(ValueError, 'already exists'):
                save_inventory_setting(self.database, self.owner, 'installedSoftware', previous + [extra])
        self.assertEqual(reconstruct_inventory(self.database)['installedSoftware'], previous)

    def test_offline_restore_checks_and_reinstates_registered_types(self):
        from backend.import_commit import restore_reviewed_export_offline
        from backend.device_types import PROFILES
        from backend.device_catalogue import seed_device_types
        with self.database:
            seed_device_types(self.database)
        self.backup['devices'][0]['type'] = 'NVR'
        restore_reviewed_export_offline(self.database, self.raw(), final_confirmed=True)
        names = reconstruct_inventory(self.database)['deviceTypes']
        self.assertIn('NVR', names)
        self.assertTrue(PROFILES.keys() <= set(names))
        self.backup['devices'][0]['type'] = '__caffoot_builtin_nvr__'
        before = list(self.database.iterdump())
        with self.assertRaisesRegex(ValueError, 'reserved Device Type'):
            restore_reviewed_export_offline(self.database, self.raw(), final_confirmed=True)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_optional_network_details_import_and_sqlite_recovery(self):
        # The historical import keeps optional details; it is not a new JSON export.
        details = [{}, {'portCount': '10', 'legacyNote': 'Keep fictional detail'},
                   {'poeSupport': 'all'}, {'portCount': '24', 'poeSupport': 'none'},
                   {'poeSupport': 'some'},
                   {'portCount': '24', 'poeSupport': 'some', 'poePortCount': 8}]
        self.backup['devices'] = [dict(id=f'switch-{index}', name=f'Fictional switch {index}',
            type=device_type, mountType='Desktop', location='Office', primaryIp='',
            typeDetails=copy.deepcopy(value))
            for index, (device_type, value) in enumerate(
                (kind, value) for kind in ('Switch', 'Layer 3 Switch', 'Router', 'Firewall') for value in details)]
        self.backup['devices'] += [dict(id='import-host', name='Fictional import host', type='Server - Physical',
            mountType='Desktop', location='Office', primaryIp='', status='Active',
            typeDetails={'serverService_Hypervisor': True, 'hypervisorProduct': 'KVM'})]
        self.backup['devices'] += [dict(id='virtual-'+kind, name='Fictional virtual '+kind, type=kind,
            isVirtual=True, virtualHostId='import-host', virtualPlatform='KVM', status='Powered Off',
            mountType='Not Applicable', location='Office', primaryIp='',
            typeDetails={'legacyNote': 'Unrelated virtual detail', 'portCount': 10}) for kind in ('Router', 'Firewall')]
        self.backup['devices'].extend([
            dict(id='old-printer', name='Earlier printer', type='Printer', mountType='On A Desk',
                 location='Office', primaryIp='', typeDetails={'printerConnectionMethod': 'USB',
                 'networkConnection': 'Ethernet', 'networkCard': 'Original adapter'}),
            dict(id='old-scanner', name='Earlier scanner', type='Scanner', mountType='On A Desk',
                 location='Office', primaryIp='', typeDetails={'scannerConnectionMethod': 'Parallel',
                 'networkConnection': 'Local bridge', 'networkCard': 'Earlier card'}),
            dict(id='old-phone', name='Existing phone', type='IP Phone', mountType='Mobile',
                 location='Office', primaryIp='', typeDetails={'powerInput': 'Battery'}),
            dict(id='old-mobile', name='Classified handset', type='IP Phone', mountType='Not Applicable',
                 location='Office', primaryIp='', typeDetails={'ipPhoneType':'Mobile', 'powerInput':'Battery'}),
            dict(id='office-phone', name='Office telephone', type='IP Phone', mountType='Wall Mounted',
                 location='Office', primaryIp='', typeDetails={'ipPhoneType':'Desktop', 'powerInput':'PoE'}),
            dict(id='old-camera', name='Existing camera', type='IP Camera', mountType='Pole Mounted',
                 location='Office', primaryIp='', typeDetails={'cameraType': 'Bullet Camera'}),
            dict(id='pbx', name='Phone system', type='Phone System', mountType='Desktop',
                 location='Office', primaryIp='', typeDetails={'handsetCount': '14'}),
        ])
        expected = [item['typeDetails'] for item in self.backup['devices']]
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual([item['typeDetails'] for item in reconstruct_inventory(self.database)['devices']], expected)
        # Exercise SQLite serialisation and a separate restored database, not just an in-memory copy.
        with tempfile.TemporaryDirectory() as folder:
            destination = Path(folder) / 'inventory.sqlite3'
            with closing(sqlite3.connect(destination)) as backup:
                self.database.backup(backup)
            with closing(sqlite3.connect(destination)) as restored:
                initialise_database(restored)
                self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
                self.assertEqual([item['typeDetails'] for item in reconstruct_inventory(restored)['devices']], expected)

    def test_import_colliding_batch1_names_remains_historical(self):
        self.backup['devices'][0].update(networkInterfaces=[{'id':'looks-valid','name':'Legacy'}],
            wanConnections='Historical text', typeDetails={'virtualDrives':[{'id':'disk','capacity':20,'unit':'GB'}]})
        self.backup['subnets'] = [dict(id='legacy', name='Legacy', cidr='192.0.2.0/24',
            gateway='192.0.2.1', dhcpServers='Historical text', dnsServers=[{'address':'192.0.2.53'}])]
        self.backup['ipAllocations'] = {'192.0.2.20': dict(status='Reserved', honeypot=True)}
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        saved = reconstruct_inventory(self.database)
        self.assertEqual(saved['devices'], self.backup['devices'])
        self.assertEqual(saved['subnets'], self.backup['subnets'])
        self.assertTrue(saved['ipAllocations']['192.0.2.20']['honeypot'])
        for collection in ('devices','subnets','ipAllocations'):
            self.assertEqual(active_records(saved,collection), {})

    def test_original_accessory_specifications_survive_import_and_rename(self):
        self.backup['racks'] = [dict(id='r', name='Rack', location='Office', heightU=42)]
        panel = dict(id='panel', name='Original', type='patch', rackId='r', face='front',
                     portCount=16, startU=2, heightU=13)
        self.backup['rackAccessories'] = [panel]
        drafts = ImportDrafts()
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        imported, = reconstruct_inventory(self.database)['rackAccessories']
        self.assertEqual((imported['portCount'], imported['heightU']), (16, 13))
        renamed = dict(imported, name='Renamed')
        change_inventory_record(self.database, self.owner, 'rackAccessories', 'panel', renamed)
        self.assertEqual(reconstruct_inventory(self.database)['rackAccessories'], [renamed])

    def test_historical_placement_and_tablet_hardware_import_and_sqlite_restore(self):
        rack = dict(id='historical-rack', name='Historical Rack', location='Office', heightU=12)
        self.backup['racks'] = [rack]
        self.backup['devices'] = [
            dict(id=kind.lower(), name='Historical ' + kind, type=kind, mountType='Rack Mounted',
                 rackId=rack['id'], rackUStart=index, rackUEnd=index, rackUHeight=1,
                 face='front', location='Office', primaryIp='')
            for index, kind in enumerate(('Printer', 'Scanner'), 1)
        ]
        details = dict(graphics='Recorded graphics', networkCard='Recorded network', processor='Recorded processor')
        self.backup['devices'].append(dict(id='tablet', name='Historical Tablet', type='Tablet',
            mountType='Desktop', location='Office', primaryIp='', typeDetails=details))
        drafts = ImportDrafts()
        identity, preview = drafts.begin(self.database, self.raw(), **self.proofs)
        self.assertFalse(preview['requiresLegacyMountReview'])
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        imported = {d['id']: d for d in reconstruct_inventory(self.database)['devices']}
        for index, kind in enumerate(('printer', 'scanner'), 1):
            self.assertEqual(imported[kind]['mountType'], 'Rack Mounted')
            self.assertEqual(imported[kind]['rackId'], rack['id'])
            self.assertEqual(imported[kind]['rackUStart'], index)
        self.assertEqual(imported['tablet']['typeDetails'], details)
        # A current database may contain a historical directly racked Tablet. A
        # SQLite restoration is not a v1.3.3 import or a new placement operation.
        self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json,"
            "'$.mountType','Rack Mounted','$.rackId','historical-rack','$.rackUStart',3,"
            "'$.rackUEnd',3,'$.rackUHeight',1,'$.face','front') WHERE id='tablet'")
        self.database.commit()
        expected = reconstruct_inventory(self.database)
        with tempfile.TemporaryDirectory() as folder:
            destination = Path(folder) / 'inventory.sqlite3'
            with closing(sqlite3.connect(destination)) as backup:
                self.database.backup(backup)
            with closing(sqlite3.connect(destination)) as restored:
                initialise_database(restored)
                self.assertEqual(restored.execute('SELECT MAX(version) FROM schema_migrations').fetchone()[0], 41)
                self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
                actual = reconstruct_inventory(restored)
                self.assertEqual(actual['devices'], expected['devices'])
                self.assertEqual(actual['racks'], expected['racks'])

    def test_legacy_import_rejects_new_reservation_intent_before_repair(self):
        for key, value in [('dhcpReservation',True)]:
            candidate=copy.deepcopy(self.backup);candidate['devices'][0][key]=value
            with self.assertRaisesRegex(ValueError,'DHCP reservation'):
                prepare_published_export_review(self.raw(candidate))
        for record in ({'status':'DHCP Reservation'},{'status':'Assigned','staticInDhcpPoolConfirmed':True}):
            candidate=copy.deepcopy(self.backup);candidate['ipAllocations']={'192.0.2.10':record}
            with self.assertRaisesRegex(ValueError,'DHCP reservation'):
                prepare_published_export_review(self.raw(candidate))
        self.database.execute("INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?)",('192.0.2.10',json.dumps({'status':'DHCP Reservation'})))
        self.database.commit()
        before=list(self.database.iterdump())
        drafts=ImportDrafts()
        with self.assertRaises(ValueError):
            identity,_=drafts.begin(self.database,self.raw(),**self.proofs)
            drafts.confirm(self.database,identity,replacement_confirmed=True,**self.proofs)
        self.assertEqual(list(self.database.iterdump()),before)

    def test_legacy_replacement_preserves_confirmed_static_pool_claim(self):
        from backend.ipam_saves import change_independent_allocation
        network=dict(id='network',name='Office LAN',kind='network',purpose='LAN',
                     cidr='10.64.0.0/24',gateway='10.64.0.1',gatewayState='configured',dhcpPool={'mode':'all'})
        change_ipam_subnet_and_vlan_records(self.database,self.owner,
            [dict(collection='subnets',id='network',record=network,expected=None)],expected_vlans=[])
        change_independent_allocation(self.database,self.owner,'10.64.0.100',
            dict(status='Assigned',notes='Fictional static address'),
            confirmation={'confirmed':True,'staticAcknowledged':True})
        before=list(self.database.iterdump())
        drafts=ImportDrafts()
        with self.assertRaises(ValueError):
            identity,_=drafts.begin(self.database,self.raw(),**self.proofs)
            drafts.confirm(self.database,identity,replacement_confirmed=True,**self.proofs)
        self.assertEqual(list(self.database.iterdump()),before)

    def test_import_format_and_integrity_gates(self):
        # Untrusted JSON must be rejected before a draft or database write is possible.
        malformed = [b'[]', b'{', b'{"devices":[],"devices":[]}', b'{"__proto__":{}}', b'{"x":NaN}']
        for raw in malformed:
            with self.subTest(raw=raw), self.assertRaises((ValueError, ImportRejected)):
                inspect_export(raw)
        for field, value in [('caffootBackup', {}), ('devices', [None]), ('vlans', None), ('ipAllocations', [])]:
            with self.subTest(field=field), self.assertRaises((ValueError, ImportRejected)):
                inspect_export(self.raw(dict(self.backup, **{field: value})))
        for change in [dict(primaryIp='192.0.2.12'), dict(mountType='Unsupported'), dict(id=''), dict(dhcpAssigned=True)]:
            candidate = copy.deepcopy(self.backup)
            candidate['devices'][0].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                prepare_published_export_review(self.raw(candidate))
        candidate = copy.deepcopy(self.backup)
        candidate['devices'].append(copy.deepcopy(candidate['devices'][0]))
        with self.assertRaises(ValueError):
            prepare_published_export_review(self.raw(candidate))
        malformed_status = dict(self.backup, subnets=[dict(id='office', name='Office LAN',
            cidr='192.0.2.0/24', gateway='192.0.2.1')], ipAllocations={
                '192.0.2.10': {'status': 'Unexpected status', 'notes': 'Recorded note'}
            })
        with self.assertRaisesRegex(ValueError, 'Invalid allocation status'):
            prepare_published_export_review(self.raw(malformed_status))


    def test_network_groups_are_disclosed_reviewed_and_removed_atomically(self):
        from backend.network_groups import change_network_group
        group = dict(id='office', name='Fictional Office')
        change_network_group(self.database, self.owner, group['id'], group, expected=None, expected_members=[])
        drafts = ImportDrafts()
        identity, preview = drafts.begin(self.database, self.raw(), **self.proofs)
        self.assertEqual(preview['counts']['current']['networkGroups'], 1)
        self.assertEqual(preview['affectedNetworkGroups'], [group])
        changed = dict(group, name='Fictional Warehouse')
        change_network_group(self.database, self.owner, group['id'], changed, expected=group, expected_members=[])
        before = list(self.database.iterdump())
        with self.assertRaisesRegex(ValueError, 'Network Groups changed'):
            drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        with patch('backend.inventory._write_detached', side_effect=sqlite3.OperationalError('Fictional storage failure')):
            with self.assertRaises(sqlite3.OperationalError):
                drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(reconstruct_inventory(self.database)['networkGroups'], [])
        events = [json.loads(raw) for (raw,) in self.database.execute('SELECT record_json FROM inventory_change_history')]
        self.assertTrue(any(c.get('kind') == 'Network Group' and c['action'] == 'Deleted' for e in events for c in e['changes']))

    def test_server_owned_confirmation_and_atomic_replacement(self):
        drafts = ImportDrafts()
        before = list(self.database.iterdump())
        identity, preview = drafts.begin(self.database, self.raw(), **self.proofs)
        self.assertFalse(preview['approved'])
        self.assertFalse(preview['persistenceAllowed'])
        self.assertEqual(preview['counts']['backup']['devices'], 1)
        self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(ValueError):
            drafts.confirm(self.database, identity, **self.proofs)
        with self.assertRaises(PermissionError):
            drafts.confirm(self.database, identity, replacement_confirmed=True,
                           **dict(self.proofs, csrf_header='0' * 64))
        accounts = self.database.execute('SELECT * FROM accounts').fetchall()
        history = self.database.execute('SELECT * FROM inventory_change_history ORDER BY id').fetchall()
        self.assertTrue(drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs))
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['name'], 'Imported workstation')
        self.assertEqual(self.database.execute('SELECT * FROM accounts').fetchall(), accounts)
        self.assertEqual(session_account(self.database, self.token), self.owner)
        self.assertEqual(self.database.execute('SELECT * FROM inventory_change_history ORDER BY id LIMIT ?', (len(history),)).fetchall(), history)
        with self.assertRaises(ValueError):
            drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        # A failed write must roll back every replacement, including the original inventory.
        identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
        before = list(self.database.iterdump())
        with patch('backend.inventory._write_detached', side_effect=sqlite3.OperationalError('Fictional storage failure')):
            with self.assertRaises(sqlite3.OperationalError):
                drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_draft_session_expiry_capacity_and_cancellation(self):
        drafts = ImportDrafts(ttl_seconds=10, max_drafts=1)
        with patch('backend.import_drafts.time.monotonic', return_value=100):
            identity, _ = drafts.begin(self.database, self.raw(), **self.proofs)
            with self.assertRaises(ValueError):
                drafts.begin(self.database, self.raw(), **self.proofs)
            with self.assertRaises(ValueError):
                drafts.cancel(identity, cookie_header=session_cookie('0' * 64))
        with patch('backend.import_drafts.time.monotonic', return_value=110):
            with self.assertRaises(ValueError):
                drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
            replacement, _ = drafts.begin(self.database, self.raw(), **self.proofs)
            drafts.cancel_authenticated(self.database, replacement, **self.proofs)
            with self.assertRaises(ValueError):
                drafts.confirm(self.database, replacement, replacement_confirmed=True, **self.proofs)

    def test_mounting_reviews_and_protected_devices(self):
        candidate = copy.deepcopy(self.backup)
        candidate['devices'][0].update(type='Access Point', rackId='old-rack', mountType='Rack Mounted')
        drafts = ImportDrafts()
        identity, preview = drafts.begin(self.database, self.raw(candidate), **self.proofs)
        self.assertTrue(preview['requiresAccessPointMountReview'])
        with self.assertRaises(ValueError):
            drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        preview = drafts.choose_access_point_mounts(self.database, identity, ['On A Desk'], **self.proofs)
        self.assertFalse(preview['requiresAccessPointMountReview'])
        drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['mountType'], 'On A Desk')
        legacy = copy.deepcopy(self.backup)
        legacy['devices'][0].update(location='Racked', mountType='Rack Mounted')
        identity, preview = drafts.begin(self.database, self.raw(legacy), **self.proofs)
        self.assertTrue(preview['requiresLegacyMountReview'])
        before = list(self.database.iterdump())
        with self.assertRaises(ValueError):
            drafts.confirm(self.database, identity, replacement_confirmed=True, **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)
        identity, _ = drafts.begin(self.database, self.raw(legacy), **self.proofs)
        drafts.confirm(self.database, identity, replacement_confirmed=True, legacy_mount_approved=True, **self.proofs)
        department = save_department(self.database, self.owner, self.token, {'name': 'Operations'})
        assign_devices(self.database, self.owner, self.token,
            dict(recipientKind='department', recipientId=department['id'], devices=[dict(id='imported', revision=0)]))
        self.database.execute('UPDATE organisation_features SET enabled=0 WHERE feature IN (\'it_assets\',\'equipment_lifecycle\',\'suppliers\')')
        self.database.commit()
        before = list(self.database.iterdump())
        with self.assertRaises(ProtectedDeviceConflict):
            drafts.begin(self.database, self.raw(dict(self.backup, devices=[])), **self.proofs)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_legacy_replacement_cannot_remove_dhcp_subnet_association(self):
        network = dict(id='network', name='Office LAN', kind='network', purpose='LAN',
                       cidr='10.64.0.0/24', gateway='10.64.0.1', gatewayState='configured', dhcpPool={'mode':'all'})
        change_ipam_subnet_and_vlan_records(self.database, self.owner,
            [dict(collection='subnets', id='network', record=network, expected=None)], expected_vlans=[])
        create_device(self.database, self.owner, dict(self.backup['devices'][0], mountType='Unknown',
                      dhcpAssigned=True, dhcpSubnetId='network'))
        before = list(self.database.iterdump())
        with self.assertRaises(ProtectedDeviceConflict) as error:
            ImportDrafts().begin(self.database, self.raw(), **self.proofs)
        self.assertIn('DHCP subnet association', str(error.exception))
        self.assertEqual(list(self.database.iterdump()), before)

    def test_http_import_rechecks_new_protected_dependency_after_preview(self):
        create_device(self.database, self.owner, dict(self.backup['devices'][0], mountType='Unknown'))
        department = save_department(self.database, self.owner, self.token, {'name': 'Operations'})
        directory = self.enterContext(tempfile.TemporaryDirectory())
        path = Path(directory) / 'import.sqlite3'
        with closing(sqlite3.connect(path)) as db:
            self.database.backup(db)
        self.enterContext(patch.multiple('backend.server', DB_PATH=path, PUBLIC_ORIGIN=self.proofs['origin'],
                                         IMPORT_DRAFTS=ImportDrafts()))
        server = self.enterContext(ThreadingHTTPServer(('127.0.0.1', 0), Handler))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 5)
        self.addCleanup(server.shutdown)

        def post(stage, content, mime):
            headers = {'Origin': self.proofs['origin'], 'Cookie': self.proofs['cookie_header'],
                       'X-CSRF-Token': self.proofs['csrf_header'], 'Content-Type': mime}
            with closing(http.client.HTTPConnection(*server.server_address, timeout=5)) as client:
                client.request('POST', '/api/import/' + stage, content, headers)
                response = client.getresponse()
                return response.status, json.loads(response.read())

        status, preview = post('preview', self.raw(dict(self.backup, devices=[])), 'application/octet-stream')
        self.assertEqual(status, 200, preview)
        with closing(sqlite3.connect(path)) as db:
            db.execute('PRAGMA foreign_keys=ON')
            assign_devices(db, self.owner, self.token, dict(recipientKind='department', recipientId=department['id'],
                                                           devices=[dict(id='imported', revision=0)]))
            before = list(db.iterdump())
            request = json.dumps(dict(draftId=preview['draftId'], replacementConfirmed=True))
            status, body = post('confirm', request, 'application/json')
            self.assertEqual(status, 400, body)
            self.assertEqual(body['code'], 'protected_devices')
            status, body = post('confirm', request, 'application/json')
            self.assertEqual(status, 400, body)
            self.assertEqual(body['error'], 'This import review is no longer available. Select the export file again to start a new review.')
            self.assertEqual(list(db.iterdump()), before)

    def test_local_sole_administrator_recovery(self):
        create_device(self.database, self.owner, dict(self.backup['devices'][0], mountType='Unknown'))
        inventory = reconstruct_inventory(self.database)
        with self.assertRaises(ValueError):
            recover_sole_administrator(self.database, 'different username', 'New password')
        history = self.database.execute('SELECT * FROM inventory_change_history ORDER BY id').fetchall()
        recover_sole_administrator(self.database, 'owner', 'New password')
        row = self.database.execute('SELECT id,password_hash,mfa_secret,mfa_confirmed FROM accounts').fetchone()
        self.assertEqual(row[0], self.owner)
        self.assertTrue(verify_password('New password', row[1]))
        self.assertNotEqual(row[2], self.secret)
        self.assertEqual(row[3], 0)
        self.assertIsNone(session_account(self.database, self.token))
        self.assertEqual(reconstruct_inventory(self.database)['devices'], inventory['devices'])

        event=json.loads(self.database.execute('SELECT record_json FROM inventory_change_history ORDER BY id DESC LIMIT 1').fetchone()[0])
        self.assertEqual(event['actor'],'Local host operator')
        self.assertNotIn('actorId',event)
        self.assertEqual(event['changes'][0]['recordSubject']['id'],str(self.owner))
        self.assertEqual(self.database.execute('SELECT * FROM inventory_change_history ORDER BY id LIMIT ?', (len(history),)).fetchall(),history)
