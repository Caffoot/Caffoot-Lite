"""Check the saved Rack data and the rules that protect it."""

import json
import sqlite3
import time
import unittest

from backend.collection_saves import change_inventory_record, remove_linked_rack_shelf
from backend.device_saves import create_device
from backend.device_catalogue import change_device_catalogue
from backend.settings_saves import save_inventory_setting
from backend.inventory import reconstruct_inventory
from backend.inventory_projection import project_inventory_response
from backend.history_permissions import visible_change_history
from backend.schema import initialise_database
from enabled_inventory import DeviceReservationFixtures, enable_inventory_features


class RackTests(unittest.TestCase):
    def setUp(self):
        # Each test has its own temporary database, never a user's inventory.
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.database.executemany(
            'INSERT INTO accounts(id,username,password_hash,is_admin,mfa_secret,mfa_confirmed) '
            'VALUES(?,?,?,?,?,1)',
            [(1, 'owner', 'test', 1, 'test'), (2, 'reader', 'test', 0, 'test'),
             (3, 'editor', 'test', 0, 'test')],
        )
        self.database.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',
                                  [(2, 'Racks', 'read'), (3, 'Racks', 'edit')])
        self.database.commit()
        self.rack = dict(id='rack', name='Network Rack', heightU=12,
                         widthMm=600, depthMm=800, location='Room', type='Free Standing')
        self.save('racks', self.rack)
        self.reservations = DeviceReservationFixtures(self.database, None)

    def inventory(self):
        return reconstruct_inventory(self.database)

    def record(self, collection, identifier):
        return next(item for item in self.inventory()[collection] if item['id'] == identifier)

    def save(self, collection, record, account=1):
        change_inventory_record(self.database, account, collection, record['id'], record)

    def remove(self, collection, identifier):
        change_inventory_record(self.database, 1, collection, identifier, None)

    def mounted_device(self, identifier, start, height=1, face='front'):
        device = dict(id=identifier, name=identifier, type='Switch', status='Active',
                      mountType='Rack Mounted', rackId='rack', face=face,
                      rackUStart=start, rackUEnd=start + height - 1, rackUHeight=height,
                      location='Room', primaryIp='', notes='Private device notes')
        create_device(self.database, 1, device)
        return self.record('devices', identifier)

    def accessory(self, identifier, kind, start, height=1, face='front', side=None, rack='rack'):
        return dict(id=identifier, name=identifier, type=kind, startU=start,
                    heightU=height, face=face, side=side, rackId=rack,
                    portCount=24 if kind == 'patch' else None)

    def reserve(self, identifier, account=1, expiry=None, revision=None):
        return self.reservations.reserve(identifier, account, expiry, revision)

    def rejected(self, exception, message, operation, *arguments, **keywords):
        # A rejected change must leave every saved record, reservation and history entry alone.
        before = list(self.database.iterdump())
        with self.assertRaisesRegex(exception, message):
            operation(*arguments, **keywords)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_optional_vertical_pdu_outlet_count(self):
        pdu = self.accessory('pdu', 'pdu_vertical', 1, 3, side='left')
        self.save('rackAccessories', pdu)
        self.assertNotIn('pduOutletCount', self.record('rackAccessories', 'pdu'))
        self.save('rackAccessories', dict(pdu, pduOutletCount=8))
        self.assertEqual(self.record('rackAccessories', 'pdu')['pduOutletCount'], 8)
        for invalid in (0, -1, 1.5, True, '8'):
            self.rejected(ValueError, 'invalid number of power outlets', self.save,
                          'rackAccessories', dict(pdu, pduOutletCount=invalid))
        self.rejected(ValueError, 'invalid number of power outlets', self.save,
                      'rackAccessories', dict(pdu, type='cable_vertical', pduOutletCount=8))
        self.save('rackAccessories', dict(pdu, pduOutletCount=12, side='right'))
        self.assertEqual(self.record('rackAccessories', 'pdu')['pduOutletCount'], 12)
        self.save('rackAccessories', dict(pdu, pduOutletCount=None))
        self.assertIsNone(self.record('rackAccessories', 'pdu')['pduOutletCount'])

    def test_rack_placement_and_dependencies(self):
        device = self.mounted_device('moving', 1, 2)
        self.mounted_device('fixed', 5, 2)
        self.save('rackAccessories', self.accessory('panel', 'patch', 9))
        # Use the real save operation to check both valid moves and rejected positions.
        for start, face, error in [(3, 'front', None), (1, 'front', None),
                                   (4, 'front', 'overlaps'), (5, 'front', 'overlaps'),
                                   (8, 'front', 'overlaps'), (5, 'rear', None),
                                   (5, 'front', 'overlaps'), (11, 'rear', None), (12, 'rear', 'capacity'),
                                   (0, 'rear', 'position'), (1.5, 'rear', 'position'),
                                   (1, 'side', 'face')]:
            with self.subTest(start=start, face=face):
                revision = self.reserve('moving')
                candidate = dict(device, rackUStart=start, rackUEnd=start + 1, face=face)
                arguments = (self.database, 1, 'moving', revision, candidate)
                if error:
                    self.rejected(ValueError, error, self.reservations.save, *arguments, section='Racks')
                else:
                    self.assertEqual(self.reservations.save(*arguments, section='Racks'), revision + 1)
                    device = self.record('devices', 'moving')
                    self.assertEqual((device['rackUStart'], device['rackUEnd'], device['face']),
                                     (start, start + 1, face))
                    self.assertEqual(device['location'], 'Room')
        self.rejected(ValueError, 'capacity', self.save, 'racks', dict(self.rack, heightU=8))
        self.rejected(ValueError, 'missing rack', self.remove, 'racks', 'rack')

    def test_new_direct_printer_and_scanner_placements_are_not_offered(self):
        # Simulate a valid historical record without treating it as a newly created placement.
        for index, device_type in enumerate(('Printer', 'Scanner')):
            identifier = 'historical-' + device_type.lower()
            previous = self.mounted_device(identifier, 1 + index * 4)
            previous['type'] = device_type
            self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',
                                  (json.dumps(previous), identifier))
            self.database.commit()
            candidate = dict(previous, id='new-' + identifier, name='New ' + device_type,
                             rackUStart=10, rackUEnd=10)
            self.rejected(ValueError, 'cannot be newly mounted', create_device,
                          self.database, 1, candidate)
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision, dict(previous, notes='Checked'))
            saved = self.record('devices', identifier)
            self.assertEqual(saved, dict(previous, notes='Checked'))
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision,
                                 dict(saved, rackUStart=2 + index * 4, rackUEnd=2 + index * 4), section='Racks')
            placed = self.record('devices', identifier)
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision,
                                 dict(placed, rackId='', mountType='Unknown', face=None,
                                      rackUStart=None, rackUEnd=None, rackUHeight=None), section='Racks')
            detached = self.record('devices', identifier)
            self.assertEqual(detached['mountType'], 'Unknown')
            revision = self.reserve(identifier)
            self.rejected(ValueError, 'cannot be newly mounted', self.reservations.save,
                          self.database, 1, identifier, revision, placed, section='Racks')

    def test_new_physical_rack_and_shelf_choices(self):
        from backend.device_catalogue import seed_device_types
        from backend.device_types import PROFILES
        with self.database:
            seed_device_types(self.database)
        self.save('rackAccessories', self.accessory('equipment-shelf', 'shelf', 10))
        position = 1
        for key, profile in PROFILES.items():
            for mount in ('Rack Mounted', 'Shelf Mounted'):
                record = dict(id=key+mount, name=profile['label']+mount, type=key, status='Active',
                              rackId='rack', mountType=mount, location='Room', primaryIp='')
                if mount == 'Shelf Mounted':
                    record.update(mountType='Tabletop / Shelf Mounted', rackShelfAccessoryId='equipment-shelf',
                                  face=None, rackUStart=None, rackUEnd=None, rackUHeight=None)
                else:
                    record.update(face='front', rackUStart=position, rackUEnd=position, rackUHeight=1)
                if mount in profile['placements']:
                    create_device(self.database, 1, record)
                    self.assertEqual(self.record('devices', record['id'])['type'], key)
                    if mount == 'Rack Mounted':
                        position += 1
                else:
                    self.rejected(ValueError, 'Placement', create_device, self.database, 1, record)

    def test_historical_ip_placements_cannot_be_moved_to_another_slot_or_shelf(self):
        shelf = self.accessory('old-shelf', 'shelf', 4)
        self.save('rackAccessories', shelf)
        self.save('rackAccessories', self.accessory('next-shelf', 'shelf', 8))
        self.mounted_device('camera', 2)
        create_device(self.database, 1, dict(id='phone', name='Handset', type='Printer', status='Active',
            mountType='Tabletop / Shelf Mounted', rackId='rack', rackShelfAccessoryId='old-shelf',
            face=None, rackUStart=None, rackUEnd=None, rackUHeight=None, location='Room', primaryIp=''))
        # Reproduce earlier custom names without using today's restricted creation path.
        self.database.executemany("UPDATE inventory_devices SET record_json=json_set(record_json,'$.type',?) WHERE id=?",
                                  [('IP Camera', 'camera'), ('IP Phone', 'phone')])
        self.database.commit()
        self.rejected(ValueError, 'Placement', remove_linked_rack_shelf, self.database, 1, 'old-shelf', shelf,
                      [dict(deviceId='phone', revision=0, action='reassign', rackId='rack', shelfId='next-shelf')])
        for identity, change in [('camera', dict(rackUStart=3, rackUEnd=3)),
                                 ('phone', dict(rackShelfAccessoryId='next-shelf'))]:
            saved = self.record('devices', identity)
            revision = self.reserve(identity)
            self.rejected(ValueError, 'Placement', self.reservations.save, self.database, 1, identity,
                          revision, dict(saved, **change), section='Racks')
            self.reservations.save(self.database, 1, identity, revision, dict(saved, notes='Reviewed'))
            self.assertEqual(self.record('devices', identity), dict(saved, notes='Reviewed'))
            released = 'Unknown' if identity == 'phone' else 'On A Desk'
            self.reservations.save(self.database, 1, identity, self.reserve(identity),
                                   dict(saved, mountType=released, rackId='', rackShelfAccessoryId='',
                                        rackUStart=None, rackUEnd=None, rackUHeight=None, face=None))
            self.assertEqual(self.record('devices', identity)['mountType'], released)

    def test_historical_portable_shelf_can_be_moved_or_removed_individually(self):
        for name, start in [('old-shelf', 4), ('new-shelf', 8)]:
            self.save('rackAccessories', self.accessory(name, 'shelf', start))
        for kind in ('Laptop', 'Tablet'):
            identifier = kind.lower() + '-legacy'
            record = dict(id=identifier, name=identifier, type='Printer', status='Active',
                          mountType='Tabletop / Shelf Mounted', rackId='rack', rackShelfAccessoryId='old-shelf',
                          face=None, rackUStart=None, rackUEnd=None, rackUHeight=None, location='Room', primaryIp='')
            create_device(self.database, 1, record)
            record = self.record('devices', identifier)
            record['type'] = kind
            self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?', (json.dumps(record), identifier))
            self.database.commit()
            self.rejected(ValueError, 'cannot be newly associated', create_device, self.database, 1,
                          dict(record, id='copy-' + identifier, name='copy-' + identifier))
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision, dict(record, notes='Checked'))
            saved = self.record('devices', identifier)
            self.assertEqual(saved, dict(record, notes='Checked'))
            self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
            self.database.commit()
            revision = self.reserve(identifier)
            self.rejected(PermissionError, 'Hidden Rack placement', self.reservations.save,
                          self.database, 1, identifier, revision, dict(saved, rackShelfAccessoryId='new-shelf'))
            hidden = {key: value for key, value in saved.items() if key not in (
                'mountType', 'rackId', 'rackShelfAccessoryId', 'face', 'rackUStart', 'rackUEnd', 'rackUHeight', 'location')}
            self.reservations.save(self.database, 1, identifier, revision, dict(hidden, notes='Hidden placement retained'))
            saved = self.record('devices', identifier)
            self.assertEqual(saved['rackShelfAccessoryId'], 'old-shelf')
            self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='racks'")
            self.database.commit()
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision, dict(saved, rackShelfAccessoryId='new-shelf'))
            moved = self.record('devices', identifier)
            self.assertEqual(moved['rackShelfAccessoryId'], 'new-shelf')
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision,
                                 dict(moved, mountType='Not Applicable', rackId='', rackShelfAccessoryId=''))
            detached = self.record('devices', identifier)
            self.assertEqual(detached['status'], 'Active')
            self.assertEqual(detached['rackShelfAccessoryId'], '')
            revision = self.reserve(identifier)
            self.rejected(ValueError, 'cannot be newly associated', self.reservations.save,
                          self.database, 1, identifier, revision, moved)
        self.assertEqual(len(self.inventory()['rackAccessories']), 2)

    def test_historical_direct_portable_placement_retains_existing_permissions(self):
        for index, kind in enumerate(('Laptop', 'Tablet')):
            identifier = 'direct-' + kind.lower()
            previous = self.mounted_device(identifier, 1 + index * 4)
            previous['type'] = kind
            self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',
                                  (json.dumps(previous), identifier))
            self.database.commit()
            self.rejected(ValueError, 'cannot be newly associated', create_device,
                          self.database, 1, dict(previous, id='new-' + identifier, name='New ' + kind))
            revision = self.reserve(identifier)
            self.reservations.save(self.database, 1, identifier, revision, dict(previous, notes='Checked'))
            saved = self.record('devices', identifier)
            self.assertEqual(saved, dict(previous, notes='Checked'))
            moved = dict(saved, rackUStart=2 + index * 4, rackUEnd=2 + index * 4)
            revision = self.reserve(identifier, account=2)
            self.rejected(PermissionError, 'edit permission', self.reservations.save,
                          self.database, 2, identifier, revision, moved, section='Racks')
            revision = self.reserve(identifier, account=3)
            self.reservations.save(self.database, 3, identifier, revision, moved, section='Racks')
            placed = self.record('devices', identifier)
            self.assertEqual(placed['rackUStart'], 2 + index * 4)
            self.assertEqual(placed['type'], kind)
            self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
            self.database.commit()
            revision = self.reserve(identifier)
            self.rejected(PermissionError, 'Hidden Rack placement', self.reservations.save,
                          self.database, 1, identifier, revision, saved)
            hidden = {key: value for key, value in placed.items() if key not in (
                'mountType', 'rackId', 'face', 'rackUStart', 'rackUEnd', 'rackUHeight', 'location')}
            self.reservations.save(self.database, 1, identifier, revision, dict(hidden, notes='Hidden placement retained'))
            retained = self.record('devices', identifier)
            self.assertEqual(retained, dict(placed, notes='Hidden placement retained'))
            self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='racks'")
            self.database.commit()
            revision = self.reserve(identifier, account=3)
            self.reservations.save(self.database, 3, identifier, revision,
                                 dict(retained, rackId='', mountType='Not Applicable', face=None,
                                      rackUStart=None, rackUEnd=None, rackUHeight=None), section='Racks')
            detached = self.record('devices', identifier)
            self.assertEqual(detached['mountType'], 'Not Applicable')
            self.assertEqual(detached['status'], 'Active')
            self.assertFalse(detached['rackId'])
            revision = self.reserve(identifier)
            self.rejected(ValueError, 'cannot be newly associated', self.reservations.save,
                          self.database, 1, identifier, revision, retained, section='Racks')

    def test_rack_height_is_validated_without_rewriting_saved_values(self):
        baseline = self.record('racks', 'rack')
        for height in (0, 101, True, 4.5, 'Old height'):
            self.rejected(ValueError, 'Rack height', self.save, 'racks',
                          dict(baseline, id='new-rack', heightU=height))
            self.rejected(ValueError, 'Rack height', self.save, 'racks',
                          dict(baseline, heightU=height))
        historical = dict(baseline, heightU='Old height')
        self.database.execute("UPDATE inventory_racks SET record_json=? WHERE id='rack'",
                              (json.dumps(historical),))
        self.database.commit()
        self.save('racks', dict(historical, name='Historical Rack'))
        self.assertEqual(self.record('racks', 'rack')['heightU'], 'Old height')
        self.save('racks', dict(historical, heightU=100))
        self.assertEqual(self.record('racks', 'rack')['heightU'], 100)

    def test_vertical_pdu_device_rail_collisions_and_permissions(self):
        pdu = dict(id='pdu',name='Fictional PDU',type='PDU',status='Active',location='Room',primaryIp='',
                   mountType='Rack Mounted',rackId='rack',face='front',rackSide='left',
                   pduMountingOrientation='Vertical (0U)',rackUStart=2,rackUHeight=4,rackUEnd=5)
        create_device(self.database,1,pdu)
        self.mounted_device('central',2,4)
        self.save('rackAccessories',self.accessory('opposite','pdu_vertical',2,4,side='right'))
        self.save('rackAccessories',self.accessory('rear','cable_vertical',2,4,face='rear',side='left'))
        self.rejected(ValueError,'overlaps',self.save,'rackAccessories',self.accessory('collision','cable_vertical',3,2,side='left'))
        self.rejected(ValueError,'overlaps',create_device,self.database,1,dict(pdu,id='copy',name='Copy'))
        self.rejected(ValueError,'exceeds rack capacity',self.save,'racks',dict(self.rack,heightU=4))
        for changes in (dict(rackSide=''),dict(face=''),dict(rackUStart=True),dict(rackShelfAccessoryId='missing'),dict(type='UPS'),dict(isVirtual=True)):
            self.rejected(ValueError,'.',create_device,self.database,1,dict(pdu,id='bad',name='Bad',**changes))
        revision=self.reserve('pdu',account=3)
        self.rejected(PermissionError,'Devices read',self.reservations.save,self.database,3,'pdu',revision,dict(pdu,rackUStart=6,rackUEnd=9),section='Racks')
        revision=self.reserve('pdu')
        self.reservations.save(self.database,1,'pdu',revision,dict(pdu,rackUStart=6,rackUEnd=9),section='Racks')
        self.save('rackAccessories',self.accessory('released','cable_vertical',2,4,side='left'))
        restored=sqlite3.connect(':memory:');self.addCleanup(restored.close);self.database.backup(restored);initialise_database(restored)
        self.assertEqual(reconstruct_inventory(restored),self.inventory())
        revision=self.reserve('pdu')
        unmounted=dict(pdu,mountType='Unknown',rackId='',face=None,rackSide='',rackUStart=None,rackUEnd=None,rackUHeight=None)
        self.reservations.save(self.database,1,'pdu',revision,unmounted,section='Racks')
        self.assertEqual(self.record('devices','pdu')['pduMountingOrientation'],'Vertical (0U)')

    def test_vertical_pdu_existing_accessory_and_edit_boundaries(self):
        self.save('rackAccessories', self.accessory('cable','cable_vertical',1,4,side='left'))
        pdu=dict(id='rail-device',name='Fictional Rail Device',type='PDU',status='Active',
                 location='Room',primaryIp='',mountType='Rack Mounted',rackId='rack',
                 face='front',rackSide='left',pduMountingOrientation='Vertical (0U)',
                 rackUStart=3,rackUHeight=4,rackUEnd=6)
        self.rejected(ValueError,'overlaps',create_device,self.database,1,pdu)
        pdu=dict(pdu,rackSide='right')
        create_device(self.database,1,pdu)
        pdu=self.record('devices','rail-device')
        self.rejected(ValueError,'missing rack',self.remove,'racks','rack')
        self.database.execute("INSERT INTO account_permission_overrides VALUES(3,'Devices','read')")
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','edit')")
        self.database.commit()
        revision=self.reserve('rail-device',account=3)
        self.rejected(ValueError,'overlaps',self.reservations.save,self.database,3,'rail-device',revision,dict(pdu,rackSide='left'),section='Racks')
        self.rejected(PermissionError,'rack placement',self.reservations.save,self.database,3,'rail-device',revision,dict(pdu,pduMountingOrientation='Horizontal',rackSide=''),section='Racks')
        moved=dict(pdu,face='rear',rackSide='left')
        self.reservations.save(self.database,3,'rail-device',revision,moved,section='Racks')
        self.rejected(ValueError,'no longer current',self.reservations.save,self.database,3,'rail-device',revision,pdu,section='Racks')
        moved=self.record('devices','rail-device')
        revision=self.reserve('rail-device',account=2)
        self.rejected(PermissionError,'Racks edit',self.reservations.save,self.database,2,'rail-device',revision,dict(moved,pduMountingOrientation='Horizontal',rackSide=''))
        # An unmounted PDU may record orientation with Devices Edit alone.
        standalone=dict(id='spare-pdu',name='Fictional Spare PDU',type='PDU',status='Active',
                        location='Room',primaryIp='',mountType='Unknown')
        create_device(self.database,2,standalone)
        revision=self.reserve('spare-pdu',account=2)
        self.reservations.save(self.database,2,'spare-pdu',revision,dict(self.record('devices','spare-pdu'),pduMountingOrientation='Vertical (0U)'))
        self.assertEqual(self.record('devices','spare-pdu')['pduMountingOrientation'],'Vertical (0U)')
        # Hidden rack fields, including orientation and rail, must be preserved.
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
        self.database.commit()
        revision=self.reserve('rail-device')
        self.rejected(PermissionError,'Hidden Rack placement',self.reservations.save,self.database,1,'rail-device',revision,dict(moved,rackSide='right'))
        plain={k:v for k,v in moved.items() if k not in ('mountType','rackId','face','rackSide','rackUStart','rackUHeight','rackUEnd','pduMountingOrientation','location')}
        self.reservations.save(self.database,1,'rail-device',revision,dict(plain,name='Renamed PDU'))
        self.assertEqual(self.record('devices','rail-device'),dict(moved,name='Renamed PDU'))

    def test_live_accessory_limits_preserve_unchanged_saved_specifications(self):
        self.save('racks', dict(self.rack, heightU=42))
        panel = self.accessory('panel', 'patch', 1)
        for existing in (False, True):
            if existing:
                self.save('rackAccessories', panel)
            for value in (None, True, 0, 13, 1.5, '1'):
                self.rejected(ValueError, 'height', self.save, 'rackAccessories', dict(panel, heightU=value))
            for value in (None, True, 0, 16, 24.5, '24'):
                self.rejected(ValueError, 'ports', self.save, 'rackAccessories', dict(panel, portCount=value))
        self.rejected(ValueError, 'patch panel', self.save, 'rackAccessories', dict(panel, type='shelf'))
        # Simulate a previously saved panel with text values. A live save must
        # neither convert those values nor permit new ones outside the choices.
        saved = dict(panel, portCount='16', heightU='13')
        with self.database:
            self.database.execute('UPDATE inventory_rack_accessories SET record_json=? WHERE id=?',
                                  (json.dumps(saved), saved['id']))
        self.mounted_device('switch', 14)
        renamed = dict(saved, name='Old panel')
        self.save('rackAccessories', renamed)
        self.assertEqual(self.record('rackAccessories', 'panel'), renamed)
        change = visible_change_history(self.database, 1)[-1]['changes'][0]
        # History deliberately limits which fields can be projected.
        placement = {key: saved[key] for key in ('name', 'type', 'rackId', 'face', 'startU', 'heightU', 'side')}
        self.assertEqual(change['before'], placement)
        self.assertEqual(change['after'], dict(placement, name=renamed['name']))
        for fields, error in [({'portCount': 16}, 'ports'), ({'heightU': 14}, 'height'),
                              ({'startU': 2}, 'overlaps'), ({'startU': 31}, 'invalid rack U')]:
            self.rejected(ValueError, error, self.save, 'rackAccessories', dict(renamed, **fields))
        for count in (12, 24, 48):
            changed = dict(renamed, portCount=count)
            self.save('rackAccessories', changed)
            self.assertEqual(self.record('rackAccessories', 'panel'), changed)
        for height in (12, 1):
            resized = dict(changed, heightU=height)
            self.save('rackAccessories', resized)
            self.assertEqual(self.record('rackAccessories', 'panel'), resized)
        self.rejected(ValueError, 'height', self.save, 'rackAccessories', renamed)
        self.save('rackAccessories', self.accessory('rail', 'cable_vertical', 1, 42, side='right'))

    def test_accessory_positions(self):
        self.mounted_device('switch', 5, 2)
        self.save('rackAccessories', self.accessory('panel', 'patch', 3, 2))
        self.save('rackAccessories', self.accessory('left', 'pdu_vertical', 1, 12, side='left'))
        # Rails on the other side or face do not consume the numbered equipment positions.
        self.save('rackAccessories', self.accessory('right', 'cable_vertical', 1, 12, side='right'))
        self.save('rackAccessories', self.accessory('rear', 'pdu_vertical', 1, 12, 'rear', 'left'))
        for candidate, error in [
            (self.accessory('over-panel', 'blank', 4), 'overlaps'),
            (self.accessory('over-device', 'blank', 5), 'overlaps'),
            (self.accessory('over-rail', 'pdu_vertical', 2, side='left'), 'overlaps'),
            (self.accessory('past-end', 'shelf', 12, 2), 'invalid rack U'),
            (self.accessory('bad-side', 'pdu_vertical', 1, side='centre'), 'invalid side rail'),
            (self.accessory('bad-type', 'unknown', 1), 'unsupported accessory type'),
            (self.accessory('bad-face', 'blank', 1, face='side'), 'invalid rack face'),
        ]:
            with self.subTest(accessory=candidate['id']):
                self.rejected(ValueError, error, self.save, 'rackAccessories', candidate)
        # Editing the face must reject a collision without moving the saved shelf or rail.
        shelf = self.accessory('face-shelf', 'shelf', 5, face='rear')
        self.save('rackAccessories', shelf)
        self.rejected(ValueError, 'overlaps', self.save, 'rackAccessories', dict(shelf, face='front'))
        self.save('rackAccessories', dict(shelf, face='front', startU=7))
        rear_rail = self.record('rackAccessories', 'rear')
        self.rejected(ValueError, 'overlaps', self.save, 'rackAccessories', dict(rear_rail, face='front'))
        panel = dict(self.record('rackAccessories', 'panel'), startU=8, name='Moved panel')
        self.save('rackAccessories', panel)
        self.assertEqual(self.record('rackAccessories', 'panel'), panel)
        self.remove('rackAccessories', 'panel')
        self.assertNotIn('panel', [item['id'] for item in self.inventory()['rackAccessories']])

    def test_accessory_history_preserves_event_time_placement_and_permissions(self):
        accessory = dict(self.accessory('acc-fictional', 'pdu_vertical', 2, side='left'),
                         name='Fictional PDU')
        self.save('rackAccessories', accessory)
        self.save('rackAccessories', dict(accessory, side='right'))
        self.save('rackAccessories', dict(accessory, side='right', name='Renamed PDU'))
        self.remove('rackAccessories', accessory['id'])
        original_rows = self.database.execute('SELECT record_json FROM inventory_change_history').fetchall()
        history = visible_change_history(self.database, 1)[-4:]
        added, moved, renamed, removed = [event['changes'][0] for event in history]
        self.assertEqual(added['after']['startU'], 2)
        self.assertNotIn('before', added)
        self.assertEqual(moved['recordSubject']['name'], 'Fictional PDU')
        self.assertEqual((moved['before']['side'], moved['after']['side']), ('left', 'right'))
        self.assertEqual((renamed['before']['name'], renamed['after']['name']), ('Fictional PDU', 'Renamed PDU'))
        self.assertEqual(removed['before']['name'], 'Renamed PDU')
        self.assertNotIn('after', removed)
        self.assertEqual(removed['kind'], 'Rack')
        restricted = visible_change_history(self.database, 2)[-4:]
        self.assertTrue(all(not {'before', 'after'}.intersection(event['changes'][0]) for event in restricted))
        with self.database:
            self.database.execute('DELETE FROM account_permission_overrides WHERE account_id=2')
        self.assertEqual(visible_change_history(self.database, 2), [])
        self.assertEqual(self.database.execute('SELECT record_json FROM inventory_change_history').fetchall(),
                         original_rows)

    def test_shelves_and_linked_devices(self):
        self.save('racks', dict(self.rack, id='other-rack', name='Other Rack'))
        shelf = self.accessory('shelf', 'shelf', 4)
        destination = self.accessory('destination', 'shelf', 7, rack='other-rack')
        for item in (shelf, destination):
            self.save('rackAccessories', item)
        printer = dict(id='printer', name='Printer', type='Printer', status='Active',
                       mountType='Tabletop / Shelf Mounted', rackId='rack',
                       rackShelfAccessoryId='shelf', face=None, rackUStart=None,
                       rackUEnd=None, rackUHeight=None, location='Room', primaryIp='',
                       notes='Private printer notes')
        for identifier in ('printer', 'spare'):
            create_device(self.database, 1, dict(printer, id=identifier, name=identifier))
        for change, error in [({'rackShelfAccessoryId': ''}, 'existing rack shelf'),
                              ({'rackShelfAccessoryId': 'destination'}, 'another rack'),
                              ({'rackShelfAccessoryId': 'missing'}, 'missing'),
                              ({'face': 'front'}, 'must not have its own'),
                              ({'mountType': 'Rack Mounted'}, 'Only physical')]:
            candidate = dict(printer, id="invalid")
            candidate.update(change)
            self.rejected(ValueError, error, create_device, self.database, 1, candidate)
        # Moving a shelf must not move or change the individual device records.
        devices = self.inventory()['devices']
        shelf = dict(shelf, startU=6)
        self.save('rackAccessories', shelf)
        self.assertEqual(self.inventory()['devices'], devices)
        self.rejected(ValueError, 'linked devices', self.remove, 'rackAccessories', 'shelf')
        choices = [dict(deviceId='printer', revision=0, action='reassign',
                        rackId='other-rack', shelfId='destination'),
                   dict(deviceId='spare', revision=0, action='retire')]
        arguments = (self.database, 1, 'shelf', shelf)
        self.rejected(PermissionError, 'edit permissions', remove_linked_rack_shelf,
                      self.database, 2, 'shelf', shelf, choices)
        self.rejected(ValueError, 'every linked device', remove_linked_rack_shelf, *arguments, choices[:1])
        self.rejected(ValueError, 'changed after review', remove_linked_rack_shelf,
                      self.database, 1, 'shelf', dict(shelf, startU=4), choices)
        self.rejected(ValueError, 'changed after review', remove_linked_rack_shelf,
                      *arguments, [dict(choices[0], revision=1), choices[1]])
        self.reserve('spare', account=3)
        self.rejected(ValueError, 'being edited', remove_linked_rack_shelf, *arguments, choices)
        self.reserve('spare', account=1)
        self.rejected(ValueError, 'being edited', remove_linked_rack_shelf, *arguments, choices)
        self.reserve('spare', account=1, expiry=0)
        # A failure while recording the change must undo the whole shelf removal.
        self.database.execute("CREATE TRIGGER reject_history BEFORE INSERT ON inventory_change_history "
                              "BEGIN SELECT RAISE(ABORT, 'history unavailable'); END")
        self.rejected(sqlite3.IntegrityError, 'history unavailable', remove_linked_rack_shelf, *arguments, choices)
        self.database.execute('DROP TRIGGER reject_history')
        self.database.commit()
        self.assertEqual(remove_linked_rack_shelf(*arguments, choices), 2)
        self.assertEqual(self.record('devices', 'printer')['rackShelfAccessoryId'], 'destination')
        self.assertEqual(self.record('devices', 'printer')['rackId'], 'other-rack')
        spare = self.record('devices', 'spare')
        self.assertEqual((spare['status'], spare['rackId'], spare['rackShelfAccessoryId']), ('Retired', '', ''))
        self.assertEqual(spare['notes'], 'Private printer notes')
        self.assertNotIn('shelf', [item['id'] for item in self.inventory()['rackAccessories']])
        history = ' '.join(row[0] for row in self.database.execute('SELECT record_json FROM inventory_change_history'))
        self.assertNotIn('Private printer notes', history)
        removal = visible_change_history(self.database, 1)[-1]['changes'][-1]
        self.assertEqual(removal['label'], 'Network Rack · Shelf U6 (Front)')
        self.assertEqual(removal['recordSubject']['name'], 'shelf')
        self.assertEqual(removal['before']['startU'], 6)

    def test_shelf_removal_cannot_retire_a_host_with_guests(self):
        shelf = self.accessory('host-shelf', 'shelf', 4)
        self.save('rackAccessories', shelf)
        host = dict(id='host', name='Host', type='Server - Physical', status='Active',
                    mountType='Tabletop / Shelf Mounted', rackId='rack',
                    rackShelfAccessoryId='host-shelf', face=None, rackUStart=None,
                    rackUEnd=None, rackUHeight=None, location='Room', primaryIp='',
                    typeDetails=dict(serverService_Hypervisor=True))
        create_device(self.database, 1, host)
        create_device(self.database, 1, dict(id='guest', name='Guest', type='Server - Virtual',
                      isVirtual=True, virtualHostId='host', status='Powered Off',
                      mountType='Not Applicable', location='Room', primaryIp=''))
        self.rejected(ValueError, 'Migrate or delete every hosted virtual machine',
                      remove_linked_rack_shelf, self.database, 1, 'host-shelf', shelf,
                      [dict(deviceId='host', revision=0, action='retire')])

    def test_permissions_and_edit_reservations(self):
        device = self.mounted_device('switch', 2)
        self.rejected(PermissionError, 'edit permission', self.save, 'racks', dict(self.rack, name='Changed'), 2)
        visible = project_inventory_response(self.database, 2, self.inventory())
        self.assertIn('racks', visible)
        self.assertNotIn('devices', visible)
        self.assertNotIn('ipAllocations', visible)
        self.assertNotIn('racks', project_inventory_response(self.database, 99, self.inventory()))
        candidate = dict(device, rackUStart=3, rackUEnd=3)
        for account, expiry, base, error in [(1, None, None, 'no longer current'),
                                             (3, 0, None, 'no longer current'),
                                             (3, None, 9, 'changed since')]:
            self.reserve('switch', account=account, expiry=expiry, revision=base)
            self.rejected(ValueError, error, self.reservations.save,
                          self.database, 3, 'switch', 0, candidate, section='Racks')
        revision = self.reserve('switch', account=3)
        self.rejected(PermissionError, 'rack placement', self.reservations.save,
                      self.database, 3, 'switch', revision, dict(candidate, name='Forbidden'), section='Racks')
        self.assertEqual(self.reservations.save(self.database, 3, 'switch', revision, candidate, section='Racks'), 1)
        self.assertEqual(self.record('devices', 'switch')['rackUStart'], 3)
        self.rejected(ValueError, 'no longer current', self.reservations.save,
                      self.database, 3, 'switch', revision, candidate, section='Racks')

    def test_mounted_location_is_read_only_and_checked_under_the_write_lock(self):
        device = self.mounted_device('switch', 2)
        change_inventory_record(self.database, 3, 'racks', 'rack', dict(self.rack, location='Studio'),
                                expected_location='Room', new_location=True)
        self.assertEqual(self.record('devices', 'switch'), device)
        self.rejected(ValueError, 'Rack Location has changed', create_device, self.database, 1,
                      dict(device, id='new', name='New', rackUStart=4, rackUEnd=4))
        revision = self.reserve('switch')
        self.rejected(ValueError, 'comes from the Rack', self.reservations.save,
                      self.database, 1, 'switch', revision, dict(device, location='Studio'))
        self.reservations.save(self.database, 1, 'switch', revision, dict(device, name='Core'))
        current = self.record('devices', 'switch')
        self.assertEqual(current['location'], 'Room')
        revision = self.reserve('switch', account=3)
        self.rejected(PermissionError, 'rack placement', self.reservations.save,
                      self.database, 3, 'switch', revision, dict(current, location='Studio'), section='Racks')
        self.reservations.save(self.database, 3, 'switch', revision, dict(current, rackUStart=5, rackUEnd=5),
                               section='Racks')
        self.assertEqual(self.record('devices', 'switch')['location'], 'Room')

    def test_shared_locations(self):
        # Simulate an old Rack-only name missing from the managed list.
        self.database.execute("DELETE FROM inventory_settings WHERE key='deviceLocations'")
        self.database.commit()
        self.mounted_device('switch', 2)
        for account in (2, 3):
            visible = project_inventory_response(self.database, account, {
                'devices': self.inventory()['devices'], 'racks': self.inventory()['racks'],
                'settings': {'installedSoftware': [{'label': 'Private software'}]}})
            self.assertNotIn('devices', visible)
            self.assertEqual(set(visible['settings']), {'deviceLocations'})
            self.assertIn('Room', visible['settings']['deviceLocations'])
        self.database.execute("INSERT INTO accounts(id,username,password_hash,mfa_secret,mfa_confirmed) VALUES(4,'device-editor','test','test',1)")
        self.database.execute("INSERT INTO account_permission_overrides VALUES(4,'Devices','edit')")
        self.database.commit()
        self.rejected(PermissionError, 'additional section', change_device_catalogue,
                      self.database, 4, 'location', 'rename', 'Room', 'New Room', ['switch'], [])
        self.rejected(PermissionError, 'Devices edit', change_device_catalogue,
                      self.database, 3, 'location', 'rename', 'Room', 'New Room', ['switch'], ['rack'])
        self.rejected(ValueError, 'in use', change_device_catalogue,
                      self.database, 1, 'location', 'delete', 'Room', '', ['switch'], ['rack'])
        self.rejected(ValueError, 'Affected records', change_device_catalogue,
                      self.database, 1, 'location', 'rename', 'Room', 'New Room', ['switch'], [])
        self.reserve('switch')
        self.rejected(ValueError, 'being edited', change_device_catalogue,
                      self.database, 1, 'location', 'rename', 'Room', 'New Room', ['switch'], ['rack'])
        self.database.execute('DELETE FROM device_edit_reservations')
        self.database.commit()
        change_device_catalogue(self.database, 1, 'location', 'rename', 'Room', 'New Room', ['switch'], ['rack'])
        self.assertEqual(self.record('devices', 'switch')['location'], 'New Room')
        self.assertEqual(self.record('racks', 'rack')['location'], 'New Room')
        self.assertNotIn('Room', self.inventory()['deviceLocations'])
        self.rejected(ValueError, 'rack location has changed', change_inventory_record,
                      self.database, 3, 'racks', 'rack', self.rack,
                      expected_location='Room', new_location=False)
        change_inventory_record(self.database, 3, 'racks', 'rack',
                                dict(self.rack, location='Rack-only Room'),
                                expected_location='New Room', new_location=True)
        self.assertIn('Rack-only Room', self.inventory()['deviceLocations'])
        self.assertEqual(self.record('devices', 'switch')['location'], 'New Room')
        self.rejected(PermissionError, 'Inventory edit', save_inventory_setting,
                      self.database, 3, 'deviceLocations', ['Other'])
        save_inventory_setting(self.database, 1, 'deviceLocations', ['Other'])
        self.assertIn('Rack-only Room', self.inventory()['deviceLocations'])
        self.assertIn('New Room', self.inventory()['deviceLocations'])

    def test_disabled_racks_preserve_saved_placement(self):
        device = self.mounted_device('switch', 2)
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
        self.database.commit()
        revision = self.reserve('switch')
        self.rejected(PermissionError, 'Hidden Rack placement', self.reservations.save,
                      self.database, 1, 'switch', revision, dict(device, rackUStart=3, rackUEnd=3))
        # A normal Device edit may omit Rack fields when the feature is disabled.
        self.reservations.save(self.database, 1, 'switch', revision,
                             dict(id='switch', name='Renamed', type='Switch', primaryIp='', notes=device['notes'], status='Active'))
        self.assertEqual(self.record('devices', 'switch'), dict(device, name='Renamed'))
        self.assertEqual(self.record('racks', 'rack'), self.rack)
        self.assertNotIn('racks', project_inventory_response(self.database, 1, self.inventory()))
        self.rejected(PermissionError, 'edit permission', self.save, 'racks', self.rack)


if __name__ == '__main__':
    unittest.main()
