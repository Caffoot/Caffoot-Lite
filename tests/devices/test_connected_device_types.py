"""Verify existing Device storage for approved recording and injector hardware."""

import json
import sqlite3
import time
import unittest
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.advanced_inventory_storage import active_records
from backend.connected_device_types import (
    IP_CAMERA, IP_PHONE, NETWORK_VIDEO_RECORDER, POE_INJECTOR, PRINT_SERVER,
    SPECIALIST_DEVICE_TYPES, TAPE_DRIVE, public_connected_device_type_name,
    validate_legacy_connected_device_keys,
)
from backend.device_catalogue import change_device_catalogue
from backend.device_duplication import copied_detail_fields
from backend.device_hardware import validate_device_hardware
from backend.device_placement import validate_new_device_placement
from backend.device_saves import create_device
from backend.inventory import ImportRejected, reconstruct_inventory, require_legacy_replacement_compatible
from backend.mfa import code_at
from backend.schema import initialise_database
from enabled_inventory import enable_inventory_features


class ConnectedDeviceTypeTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        self.database.execute('PRAGMA foreign_keys=ON')
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))

    def record(self, identity, kind, details):
        return dict(id=identity, type=kind, name=identity, location='Office',
                    mountType='On A Desk', typeDetails=details)

    def test_nvr_reuses_nas_storage_and_independent_port_groups(self):
        storage = dict(storageType='SATA HDD', driveCount='2', storage='12', storageUnit='TB', raid='RAID 1')
        nas = self.record('fictional-nas', 'NAS', storage)
        nvr = self.record('fictional-nvr', NETWORK_VIDEO_RECORDER, dict(storage, cameraChannelCount='8'))
        groups = [{'id': 'new-0123456789abcdef', 'portType': 'RJ45', 'maxSpeed': '1 Gbps', 'count': 8}]
        create_device(self.database, self.owner, nas)
        create_device(self.database, self.owner, nvr, networking={'details': {'portGroups': groups}, 'reviews': {}})
        snapshot = reconstruct_inventory(self.database)
        saved = {row['id']: row for row in snapshot['devices']}
        self.assertEqual(saved['fictional-nas']['typeDetails'], storage)
        self.assertEqual(saved['fictional-nvr']['typeDetails'], nvr['typeDetails'])
        recorded_groups = active_records(snapshot, 'devices')['fictional-nvr']['portGroups']
        self.assertEqual(len(recorded_groups), 1)
        self.assertNotEqual(recorded_groups[0]['id'], groups[0]['id'])
        self.assertEqual({key: value for key, value in recorded_groups[0].items() if key != 'id'},
                         {'portType': 'RJ45', 'maxSpeed': '1 Gbps', 'count': 8})
        with self.assertRaisesRegex(ValueError, 'Choose Rack Mounted, On A Shelf or On A Desk'):
            create_device(self.database, self.owner, dict(nvr, id='not-saved', mountType='Standalone'))
        self.assertFalse(snapshot['ipAllocations'])

    def test_conventional_channel_count_never_creates_interfaces(self):
        injector = self.record('fictional-injector', POE_INJECTOR, {'poeChannelCount': 6})
        create_device(self.database, self.owner, injector)
        saved = json.loads(self.database.execute(
            'SELECT record_json FROM inventory_devices WHERE id=?', (injector['id'],)).fetchone()[0])
        self.assertEqual(saved['typeDetails'], {'poeChannelCount': 6})
        self.assertNotIn('networkInterfaces', saved)
        for kind in (POE_INJECTOR, NETWORK_VIDEO_RECORDER):
            key = 'poeChannelCount' if kind == POE_INJECTOR else 'cameraChannelCount'
            for value in (0, -1, 1.5, True, '2.0', '2e1', 'other', '9007199254740992'):
                with self.subTest(kind=kind, value=value), self.assertRaisesRegex(ValueError, 'positive whole'):
                    create_device(self.database, self.owner, self.record('invalid', kind, {key: value}))
        with self.assertRaisesRegex(ImportRejected, 'cannot remove Connected Infrastructure'):
            require_legacy_replacement_compatible(self.database)
        self.assertEqual(self.database.execute('SELECT count(*) FROM inventory_devices').fetchone(), (1,))

    def test_poe_injector_mount_validation_preserves_unchanged_historical_placement(self):
        injector = self.record('new-injector', POE_INJECTOR, {'poeChannelCount': 1})
        for mount in ('Unknown', 'On A Desk', 'Shelf Mounted', 'Rack Mounted', 'Wall Mounted'):
            with self.subTest(mount=mount):
                validate_new_device_placement(dict(injector, mountType=mount))
        historical = dict(injector, mountType='Floor Standing')
        for before in (None, injector, dict(historical, type='Switch')):
            with self.subTest(before=before), self.assertRaisesRegex(ValueError, 'for a PoE Injector'):
                validate_new_device_placement(historical, before)
        with self.assertRaisesRegex(ValueError, 'for a PoE Injector'):
            create_device(self.database, self.owner, historical)
        self.assertEqual(self.database.execute('SELECT count(*) FROM inventory_devices').fetchone(), (0,))
        validate_new_device_placement(dict(historical, name='Renamed injector'), historical)

    def test_camera_mount_options_and_optional_hardware_are_independent(self):
        for index, (mount, camera_type) in enumerate(zip(
                ('Wall Mounted', 'Ceiling Mounted', 'Pole Mounted', 'On A Desk'),
                ('Dome', 'Bullet', 'PTZ', 'Other'), strict=True)):
            record = dict(self.record('camera-' + str(index), IP_CAMERA, {'cameraType': camera_type}),
                          mountType=mount)
            create_device(self.database, self.owner, record)
        for invalid in ('Other', 'Floor Standing', 'Rack Mounted'):
            record = dict(self.record('invalid', IP_CAMERA, {}), mountType=invalid)
            with self.assertRaisesRegex(ValueError, 'Choose Wall Mounted, Ceiling Mounted, Pole Mounted or On A Desk'):
                create_device(self.database, self.owner, record)
        with self.assertRaisesRegex(ValueError, 'valid Camera Type'):
            create_device(self.database, self.owner, self.record('invalid', IP_CAMERA, {'cameraType': 'Custom Type'}))
        create_device(self.database, self.owner, self.record('without-subtype', IP_CAMERA, {}))
        saved = reconstruct_inventory(self.database)
        self.assertEqual([row['typeDetails'].get('cameraType') for row in saved['devices']],
                         ['Dome', 'Bullet', 'PTZ', 'Other', None])
        self.assertEqual(active_records(saved, 'devices'), {})
        self.assertFalse(saved['ipAllocations'])

    def old_database(self):
        old = sqlite3.connect(':memory:')
        self.addCleanup(old.close)
        old.execute('PRAGMA foreign_keys=ON')
        with patch('backend.schema.SCHEMA_VERSION', 37):
            initialise_database(old)
        enable_inventory_features(old)
        owner, secret = bootstrap_first_admin(old, 'owner', 'Fictional password')
        confirm_admin_mfa(old, owner, code_at(secret, time.time()))
        return old, owner

    def test_schema_37_exact_custom_labels_and_hardware_have_no_new_meaning(self):
        old, owner = self.old_database()
        for identity, label, key in (
                ('old-nvr', 'Network Video Recorder (NVR)', 'cameraChannelCount'),
                ('old-injector', 'PoE Injector', 'poeChannelCount'),
                ('old-alias', 'PoE Injector - Custom', 'poeChannelCount'),
                ('old-camera', 'IP Camera', 'cameraType')):
            with patch('backend.device_catalogue.CONNECTED_DEVICE_TYPES', ()):
                change_device_catalogue(old, owner, 'type', 'add', '', label, [])
            create_device(old, owner, dict(self.record(identity, label, {key: '3'}), mountType='Wall Mounted'))
        saved = old.execute('SELECT id,name,record_json,revision,ordinal FROM inventory_devices ORDER BY id').fetchall()
        initialise_database(old)
        self.assertEqual(old.execute('SELECT id,name,record_json,revision,ordinal FROM inventory_devices ORDER BY id').fetchall(), saved)
        for _, _, raw, _, _ in saved:
            record = json.loads(raw)
            key = next(iter(record['typeDetails']))
            validate_device_hardware(dict(record, typeDetails={key: 'Still a custom field'}), record)
            validate_new_device_placement(dict(record, mountType='Floor Standing'), record)

    def test_schema_37_reserved_key_collision_stops_before_changing_data(self):
        old, _ = self.old_database()
        old.execute("INSERT INTO inventory_settings(key,value_json) VALUES('deviceTypes',?)",
                    (json.dumps([IP_CAMERA]),))
        old.commit()
        before = list(old.iterdump())
        with self.assertRaisesRegex(ValueError, 'uses a reserved Connected Infrastructure key'):
            initialise_database(old)
        self.assertEqual(list(old.iterdump()), before)

    def test_specialist_types_preserve_custom_names_and_have_no_defaults(self):
        for kind, label in zip(SPECIALIST_DEVICE_TYPES, ('IP Phone', 'Print Server', 'Tape Drive'), strict=True):
            change_device_catalogue(self.database, self.owner, 'type', 'add', '', label, [])
            create_device(self.database, self.owner, self.record(label, label, {}))
            create_device(self.database, self.owner, self.record(kind, kind, {}))
            self.assertEqual(public_connected_device_type_name(kind), label)
            self.assertEqual(public_connected_device_type_name(label), label + ' (Custom)')
            with self.assertRaisesRegex(ValueError, 'uses a reserved Connected Infrastructure'):
                validate_legacy_connected_device_keys({'devices': [dict(type=kind)]})
        before = self.database.execute(
            'SELECT id,name,record_json FROM inventory_devices ORDER BY ordinal').fetchall()
        initialise_database(self.database)
        self.assertEqual(
            self.database.execute('SELECT id,name,record_json FROM inventory_devices ORDER BY ordinal').fetchall(),
            before)
        self.assertEqual(self.database.execute('PRAGMA user_version').fetchone(), (39,))
        self.assertEqual([json.loads(row[2])['typeDetails'] for row in before], [{}] * 6)
        self.assertEqual(self.database.execute(
            'SELECT count(*) FROM equipment_lifecycle_types WHERE original_name IN (?,?,?)',
            SPECIALIST_DEVICE_TYPES).fetchone(), (3,))

    def test_unactivated_schema_39_reserved_key_collision_does_not_change_data(self):
        for source in ('settings', 'lifecycle', 'inventory'):
            with self.subTest(source=source):
                prior = sqlite3.connect(':memory:')
                self.addCleanup(prior.close)
                with patch('backend.connected_device_types.activate_specialist_device_types'):
                    initialise_database(prior)
                if source == 'settings':
                    prior.execute("INSERT OR REPLACE INTO inventory_settings VALUES('deviceTypes',?)",
                                  (json.dumps([PRINT_SERVER]),))
                elif source == 'lifecycle':
                    prior.execute('INSERT INTO equipment_lifecycle_types(name) VALUES(?)', (PRINT_SERVER,))
                else:
                    prior.execute('INSERT INTO inventory_devices VALUES(?,?,?,?,?)', (
                        'custom', 'Historical custom inventory', json.dumps(self.record('custom', PRINT_SERVER, {})),
                        0, 0))
                prior.commit()
                before = list(prior.iterdump())
                with self.assertRaisesRegex(ValueError, 'uses a reserved Connected Infrastructure key'):
                    initialise_database(prior)
                self.assertEqual(list(prior.iterdump()), before)

    def test_specialist_fields_are_optional_and_validate_changed_records(self):
        library = self.record('library', TAPE_DRIVE, {'tapeDriveType': 'Tape Library', 'tapeSlotCount': '32',
                                                    'driveCount': '2'})
        printer = self.record('printer', 'Printer', {'printerType': 'Multifunction', 'printerDesign': 'Laser'})
        for record in (library, printer):
            create_device(self.database, self.owner, record)
            self.assertEqual(copied_detail_fields(record, reconstruct_inventory(self.database)),
                             record['typeDetails'])
        for value in (0, -1, 1.5, True, '2.0', '2e1', '9007199254740992'):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'positive whole Number Of Tape Slots'):
                validate_device_hardware(dict(library, typeDetails=dict(library['typeDetails'], tapeSlotCount=value)))
        with self.assertRaisesRegex(ValueError, 'Clear Number Of Tape Slots'):
            validate_device_hardware(dict(library, typeDetails=dict(library['typeDetails'],
                                     tapeDriveType='Standalone Tape Drive')), library)
        validate_device_hardware(dict(library, typeDetails={'tapeDriveType': 'Standalone Tape Drive'}), library)
        with self.assertRaisesRegex(ValueError, 'valid Printer Type'):
            validate_device_hardware(dict(printer, typeDetails={'printerType': 'Laser'}), printer)
        with self.assertRaisesRegex(ValueError, 'valid Printer Type'):
            validate_device_hardware(dict(printer, type='Scanner'))
        self.assertEqual(self.database.execute('SELECT count(*) FROM connected_network_endpoints').fetchone(), (0,))
