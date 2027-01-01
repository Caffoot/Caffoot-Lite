"""Check atomic copies, explicit VM status, safe children and permission-aware retries."""
import copy
import json
import sqlite3
from contextlib import closing
import unittest
from unittest.mock import patch
from uuid import uuid4

import test_devices
from backend.advanced_inventory_storage import active_records, write_advanced_inventory
from backend.device_duplication import (preview_duplication, duplicate_devices, DuplicationConflict,
                                        DuplicationRowError)
from backend.inventory import ReviewedInventoryConflict, reconstruct_inventory
from backend.settings_saves import save_inventory_setting


class DeviceDuplicationTests(unittest.TestCase):
    setUp = test_devices.DeviceTests.setUp
    device = test_devices.DeviceTests.device

    def preview(self, identity='source'):
        return preview_duplication(self.database,self.owner,self.token,{'sourceId':identity})

    def request(self, preview=None, count=1, **values):
        preview = preview or self.preview()
        return dict({key:preview[key] for key in ('sourceId','sourceRevision','sourceFingerprint')},
                    operationId=str(uuid4()), rows=[dict(name=f'Copy {i}',serialNumber='',location='Office',**values) for i in range(count)])

    def save(self, payload):
        return duplicate_devices(self.database,self.owner,self.token,payload)

    def snapshot(self):
        return list(self.database.iterdump())

    def test_numbered_copy_translates_members_and_omits_bindings(self):
        from backend.device_saves import create_device
        group, interface = 'new-' + uuid4().hex, 'new-' + uuid4().hex
        details = {'portGroups': [{'id': group, 'count': 2}],
                   'networkInterfaces': [{'id': interface, 'name': 'LAN', 'addresses': [], 'mac': '00:11:22:33:44:55'}],
                   'portInventory': {'version': 1, 'groups': {group: [2, 4]}, 'bindings': {interface: 2},
                                     'overrides': {'network': {'2': {'portType': 'RJ45'}}}}}
        create_device(self.database, self.owner, dict(id='source', type='Switch', name='Source',
                      location='Office', mountType='On A Desk', typeDetails={'portCount': '4'}, primaryIp=''),
                      networking={'details': details, 'reviews': {}})
        identity, = self.save(self.request(mountType='On A Desk'))['deviceIds']
        records = active_records(reconstruct_inventory(self.database), 'devices')
        source, copied = records['source'], records[identity]
        self.assertNotEqual(source['portGroups'][0]['id'], copied['portGroups'][0]['id'])
        self.assertEqual(copied['portInventory']['groups'], {copied['portGroups'][0]['id']: [2, 4]})
        self.assertFalse(copied['portInventory']['bindings'])
        self.assertNotIn('mac', copied['networkInterfaces'][0])
        self.assertNotEqual(copied['networkInterfaces'][0]['id'], source['networkInterfaces'][0]['id'])
        self.assertEqual(copied['portInventory']['network']['overrides'], {'2': {'portType': 'RJ45'}})

    def test_new_physical_profiles_copy_applicable_specifications(self):
        from backend.device_types import PROFILES
        from backend.device_catalogue import seed_device_types
        with self.database:
            seed_device_types(self.database)
        examples = {
            'NVR': dict(cameraChannelCount='16', driveCount=2, portCount='8', poeSupport='some', poePortCount=4,
                        storage='12', storageUnit='TB', storageType='SAS HDD', raid='RAID 1'),
            'Drive Array': dict(driveBayCount='8', installedDriveCount=0, controllerCount=2,
                                storageConnectionMethods=['Fibre Channel', 'iSCSI'], storageUnit='PB'),
            'Environmental Sensor': dict(sensorType='Temperature And Humidity', powerInput='Battery'),
            'Modem': dict(modemType='DSL'), 'Tape Drive': dict(tapeDriveType='Tape Library', tapeSlotCount=32),
            'PoE Injector': dict(poeChannelCount=2, powerInputCount=1),
        }
        cases = [(key, 'Unknown', examples.get(profile['label'], {})) for key, profile in PROFILES.items()]
        cases += [('Scanner', 'Not Applicable', dict(scannerType='Handheld', scannerConnectionMethod='USB')),
                  ('Printer', 'On A Desk', dict(printerType='Multifunction', printerColour='Colour'))]
        for index, (kind, placement, details) in enumerate(cases):
            if PROFILES.get(kind, {}).get('networkSummary') is False:
                with self.assertRaises(ValueError):
                    self.device('invalid', type=kind, mountType=placement, typeDetails=dict(networkCard='Example'))
            else:
                details['networkCard'] = 'Example'
            self.device(str(index), type=kind, mountType=placement, typeDetails=details)
            request = self.request(self.preview(str(index)), mountType=placement)
            request['rows'][0]['name'] = 'Example copy '+str(index)
            identity, = self.save(request)['deviceIds']
            record = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id']==identity)
            self.assertEqual(record['typeDetails'], details)
            self.assertEqual(record['type'], kind)
            self.assertFalse(record.get('serialNumber') or record.get('primaryIp'))

    def test_asymmetric_storage_groups_and_history(self):
        from backend.device_catalogue import seed_device_types
        with self.database:
            seed_device_types(self.database)
        method = 'Fibre Channel'
        rows = [dict(countAppliesTo='Specific Controller', controllerLabel='Controller '+str(i),
                     portUse='Host', count=count, ratedSpeed=speed) for i, count, speed in [(1, 2, 8), (2, 4, 16), (2, 1, 8)]]
        details = dict(storageConnectionMethods=[method, 'SAS'], storagePortGroups={method: rows, 'SAS': [{}]})
        source = self.device('source', type='__caffoot_builtin_drive_array__', mountType='Unknown', typeDetails=details)
        copies = self.save(self.request(count=2))['deviceIds']
        for copy_id in copies:
            self.assertEqual(self.preview(copy_id)['specifications']['typeDetails'], details)
        revision = self.reservations.reserve('source', self.owner, None, None)
        for invalid in [dict(count=0), dict(count=1.5), dict(ratedSpeed=0), dict(countAppliesTo='Each Controller',
                        controllerLabel='Hidden'), dict(portUse='Invalid'), dict(countAppliesTo='Named Controller')]:
            with self.assertRaises(ValueError):
                self.reservations.save(self.database, self.owner, 'source', revision, dict(source,
                    typeDetails=dict(details, storagePortGroups={method: [invalid]})))
        with self.assertRaises(ValueError):
            self.reservations.save(self.database, self.owner, 'source', revision, dict(source,
                typeDetails=dict(details, storageConnectionMethods=['SAS'])))
        for key, value in [('count', True), ('count', 1.0), ('method', None)]:
            altered = copy.deepcopy(source)
            if key == 'method':
                del altered['typeDetails']['storageConnectionMethods']
            else:
                altered['typeDetails']['storagePortGroups'][method][-1][key] = value
            with self.assertRaises(ValueError):
                self.reservations.save(self.database, self.owner, 'source', revision, altered)
        changed = copy.deepcopy(source)
        changed['typeDetails']['storagePortGroups'][method][1] = dict(countAppliesTo='Whole Device', count=3)
        self.reservations.save(self.database, self.owner, 'source', revision, changed)
        saved = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == 'source')
        self.assertEqual(saved['previousTypeDetails'][-1]['details']['storagePortGroups'], details['storagePortGroups'])
        self.assertEqual(saved['typeDetails'], changed['typeDetails'])
        with closing(sqlite3.connect(':memory:')) as restored:
            self.database.backup(restored)
            self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
            self.assertFalse(restored.execute('PRAGMA foreign_key_check').fetchall())
            self.assertEqual(reconstruct_inventory(restored), reconstruct_inventory(self.database))
        self.assertEqual(self.preview(copies[0])['specifications']['typeDetails'], details)
        tape = '__caffoot_builtin_tape_drive__'
        for invalid in (dict(storageConnectionMethods=['USB']), dict(storageConnectionMethods=['iSCSI', 'iSCSI']),
                        dict(storageConnectionMethods=['SAS'], storagePortGroups={'iSCSI': [{}]}), details):
            with self.assertRaises(ValueError):
                self.device('invalid', type=tape, mountType='Unknown', typeDetails=invalid)
        self.device('tape', type=tape, mountType='Unknown', typeDetails=dict(storageConnectionMethods=['SAS'],
                    storagePortGroups={'SAS': [dict(count=1, ratedSpeed=6.5)]}))

    def test_tape_storage_and_management_are_independent(self):
        from backend.device_catalogue import seed_device_types
        from backend.device_saves import create_device
        with self.database:
            seed_device_types(self.database)
        tape = '__caffoot_builtin_tape_drive__'
        allocations = reconstruct_inventory(self.database)['ipAllocations']
        standalone = dict(tapeDriveType='Standalone Tape Drive', storageConnectionMethods=['iSCSI'])
        self.device('standalone', type=tape, typeDetails=standalone)
        self.assertEqual(self.preview('standalone')['specifications']['typeDetails'], standalone)
        groups = {'iSCSI': [dict(portUse='Host', connector='RJ45', count=2, ratedSpeed=10), dict(count=1)],
                  'Fibre Channel': [{}], 'SAS': [dict(count=1, ratedSpeed=6.5)], 'Other': [{}]}
        library = dict(tapeDriveType='Tape Library', tapeSlotCount=16, storagePortGroups=groups,
                       storageConnectionMethods=['Fibre Channel', 'iSCSI', 'SAS', 'Other'])
        self.device('source', type=tape, typeDetails=library)
        copies = self.save(self.request(count=2))['deviceIds']
        for identity in copies:
            self.assertEqual(self.preview(identity)['specifications']['typeDetails'], library)
        state = reconstruct_inventory(self.database)
        self.assertEqual(state['ipAllocations'], allocations)
        for record in state['devices']:
            self.assertFalse(record.get('primaryIp'))
            self.assertNotIn(record['id'], active_records(state, 'devices'))

        # An explicitly recorded management interface must survive a change to the storage methods.
        self.add_network()
        address = 'new-' + uuid4().hex
        network = dict(primaryAddressId=address, networkInterfaces=[dict(id='new-' + uuid4().hex, name='Management',
                       addresses=[dict(id=address, family=4, address='192.0.2.21', mode='managed', subnetId='v4')])])
        create_device(self.database, self.owner, dict(id='managed', name='Managed Tape', type=tape,
                      mountType='Unknown', location='Office', primaryIp='', typeDetails=dict(tapeDriveType='Tape Library')),
                      networking=dict(details=network, reviews={}))
        before = reconstruct_inventory(self.database)
        managed = next(row for row in before['devices'] if row['id'] == 'managed')
        revision = self.reservations.reserve('managed', self.owner, None, None)
        for invalid in (dict(count=1.5), dict(count=0), dict(countAppliesTo='Whole Device'), dict(controllerLabel='A')):
            with self.assertRaises(ValueError):
                self.reservations.save(self.database, self.owner, 'managed', revision, dict(managed,
                    typeDetails=dict(library, storagePortGroups={'iSCSI': [invalid]})))
        self.reservations.save(self.database, self.owner, 'managed', revision, dict(managed, typeDetails=library))
        after = reconstruct_inventory(self.database)
        saved = next(row for row in after['devices'] if row['id'] == 'managed')
        self.assertEqual(saved['primaryIp'], '192.0.2.21')
        self.assertEqual(saved['typeDetails'], library)
        self.assertEqual(active_records(after, 'devices'), active_records(before, 'devices'))
        self.assertEqual(after['ipAllocations'], before['ipAllocations'])
        self.assertEqual(after['ipAllocations']['192.0.2.21']['deviceId'], 'managed')

    def test_mobile_phones_and_camera_copies(self):
        for kind, placement, details in (
                ('IP Phone', 'Not Applicable', dict(ipPhoneType='Mobile', powerInput='Battery')),
                ('IP Camera', 'Pole Mounted', dict(cameraType='PTZ Camera', powerInput='PoE'))):
            if kind == 'IP Phone':
                self.device(kind, type=kind, mountType='Unknown')
                with self.database:
                    self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json,"
                                          "'$.mountType',?,'$.typeDetails',json(?)) WHERE id=?",
                                          (placement, json.dumps(details), kind))
            else:
                self.device(kind, type=kind, mountType=placement, typeDetails=details)
            preview = self.preview(kind)
            target = 'Unknown' if kind == 'IP Phone' else placement
            expected = dict(ipPhoneType='Desktop') if kind == 'IP Phone' else details
            self.assertEqual(preview['specifications']['typeDetails'], expected)
            self.assertEqual(preview['specifications']['mountType'], target)
            payload = self.request(preview, count=2, mountType=target)
            for index, row in enumerate(payload['rows']):
                row['name'] = f'{kind} copy {index}'
            invalid = copy.deepcopy(payload)
            invalid['rows'][1]['mountType'] = 'Shelf Mounted'
            before = self.snapshot()
            with self.assertRaises(DuplicationRowError):
                self.save(invalid)
            self.assertEqual(self.snapshot(), before)
            copies = self.save(payload)['deviceIds']
            self.assertEqual(len(set(copies)), 2)
            for record in reconstruct_inventory(self.database)['devices']:
                if record['id'] in copies:
                    self.assertEqual(record['mountType'], target)
                    self.assertEqual(record['typeDetails'], expected)
                    self.assertFalse(record.get('primaryIp'))
                if record['id'] == kind:
                    self.assertEqual(record['mountType'], placement)
                    self.assertEqual(record['typeDetails'], details)

    def test_one_fifty_identity_and_source_preservation(self):
        original=self.device('source',serialNumber='Original serial',notes='Do not copy',status='Maintenance',
            typeDetails={'processor':'Recorded CPU','windowsLicence':'Private','historical':'Keep',
                         'softwarePlatform':'Linux','softwareVersion':'1','storage':'999'})
        raw=self.database.execute("SELECT record_json FROM inventory_devices WHERE id='source'").fetchone()
        result=self.save(self.request(count=50))
        self.assertEqual(len(set(result['deviceIds'])),50)
        state=reconstruct_inventory(self.database)
        for device in state['devices'][1:]:
            self.assertEqual(device['status'],'Active')
            self.assertEqual(device['typeDetails'],{'processor':'Recorded CPU','softwarePlatform':'Linux','softwareVersion':'1'})
            self.assertEqual(device['serialNumber'],'')
            self.assertNotIn('notes',device)
            self.assertNotEqual(device['id'],original['id'])
        self.assertEqual(self.database.execute("SELECT record_json FROM inventory_devices WHERE id='source'").fetchone(),raw)
        payload=self.request();payload['rows'][0]['name']='Another copy'
        self.assertEqual(len(self.save(payload)['deviceIds']),1)
        for rows in ([],[{}]*51,True,1,1.5):
            before=self.snapshot()
            with self.assertRaises(ValueError):self.save(dict(payload,operationId=str(uuid4()),rows=rows))
            self.assertEqual(before,self.snapshot())

    def test_specialist_current_fields_and_private_exclusions(self):
        cases=[
            ('Switch',{'softwarePlatform':'Cisco IOS','softwareVersion':'15.2','portCount':8}),
            ('Layer 3 Switch',{'softwarePlatform':'ArubaOS-CX','softwareVersion':'10.15','portCount':8}),
            ('Router',{'softwarePlatform':'OpenWrt','softwareVersion':'24.10'}),
            ('Firewall',{'softwarePlatform':'OPNsense Community','softwareVersion':'26.1'}),
            ('NAS',{'softwarePlatform':'Synology DSM','softwareVersion':'7.2','storage':'24',
                    'storageUnit':'TB','raid':'RAID 6','installedDriveCount':'6','storageType':'SATA HDD'}),
            ('Tape Drive',{'driveCount':'2'}),
        ]
        for index,(kind,expected) in enumerate(cases):
            with self.subTest(kind=kind):
                identity='specialist-'+str(index)
                self.device(identity,type=kind,mountType='On A Desk',serialNumber='Source '+str(index),
                            notes='Private notes',typeDetails={**expected,'windowsLicence':'Private licence',
                            'hiddenMetadata':'Private metadata','assetId':'Private identity','vmDiskGb':'999'})
                original=self.database.execute('SELECT record_json FROM inventory_devices WHERE id=?',(identity,)).fetchone()
                preview=self.preview(identity)
                self.assertEqual(preview['specifications']['typeDetails'],expected)
                payload=self.request(preview);payload['rows'][0]['name']='Specialist copy '+str(index)
                result=self.save(payload)
                device=next(row for row in reconstruct_inventory(self.database)['devices'] if row['id']==result['deviceIds'][0])
                self.assertEqual(device['typeDetails'],expected)
                self.assertEqual(device['serialNumber'],'');self.assertNotIn('notes',device)
                self.assertEqual(self.database.execute('SELECT record_json FROM inventory_devices WHERE id=?',(identity,)).fetchone(),original)

    def test_vm_status_is_explicit_and_drives_are_fresh(self):
        self.device('host',type='Server - Physical',typeDetails={'serverService_Hypervisor':True,'hypervisorProduct':'KVM'})
        self.device('source',type='Server - Virtual',isVirtual=True,status='Powered Off',mountType='Not Applicable',
                    virtualHostId='host',virtualPlatform='KVM',typeDetails={'vmVcpu':'2','vmRamGb':'4','vmNicCount':'1','vmDiskGb':'999'})
        self.database.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.database,'devices','source',{'typeDetails':{'virtualDrives':[
            {'id':'original-drive','name':'Boot','capacity':2,'unit':'TB'}, {'id':'unknown-drive','purpose':'Data'}]}})
        self.database.commit()
        preview=self.preview();payload=self.request(preview,count=2,mountType='Not Applicable')
        for invalid in ('',None,'Active',True):
            before=self.snapshot();payload['rows'][0]['status']=invalid
            with self.assertRaisesRegex(DuplicationRowError,'Powered On or Powered Off'): self.save(payload)
            self.assertEqual(before,self.snapshot())
        payload['rows'][0]['status']='Powered On';payload['rows'][1]['status']='Powered Off'
        result=self.save(payload);state=reconstruct_inventory(self.database)
        self.assertEqual([d['status'] for d in state['devices'] if d['id'] in result['deviceIds']],['Powered On','Powered Off'])
        identities=[]
        for identity in result['deviceIds']:
            device=next(d for d in state['devices'] if d['id']==identity)
            self.assertNotIn('vmDiskGb',device['typeDetails'])
            drives=active_records(state,'devices')[identity]['typeDetails']['virtualDrives']
            identities.extend(d['id'] for d in drives)
            self.assertEqual([{k:v for k,v in d.items() if k!='id'} for d in drives],preview['virtualDrives'])
        self.assertEqual(len(set(identities)),4)
        self.assertNotIn('original-drive',identities)

    def test_storage_and_interface_children_are_not_shared(self):
        self.device('source',type='Server - Physical',typeDetails={
            'zfsPools':[{'id':'pool','name':'Data','vdevs':[{'id':'vdev','layout':'Mirror','driveCount':2,'capacity':1,'unit':'TB','driveType':'SATA SSD'}]}],
            'bootStorage':{'source':'pool','poolId':'pool'},
            'additionalStorage':[{'id':'extra','name':'Archive','method':'No RAID','capacity':2,'unit':'TB'}]})
        self.database.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.database,'devices','source',{'networkInterfaces':[
            {'id':'interface','name':'LAN','mac':'00:11:22:33:44:55','dhcpAssigned':True,'addresses':[]}],
            'portGroups':[]})
        self.database.commit();preview=self.preview();payload=self.request(preview,count=2)
        result=self.save(payload);state=reconstruct_inventory(self.database)
        children=[]
        for device in state['devices'][1:]:
            details=device['typeDetails'];pool=details['zfsPools'][0]
            self.assertEqual(details['bootStorage']['poolId'],pool['id'])
            children.extend([pool['id'],pool['vdevs'][0]['id'],details['additionalStorage'][0]['id']])
            interface=active_records(state,'devices')[device['id']]['networkInterfaces'][0]
            children.append(interface['id']);self.assertNotIn('mac',interface);self.assertNotIn('dhcpAssigned',interface)
            self.assertEqual(interface['addresses'],[])
        self.assertEqual(len(children),len(set(children)))
        self.assertTrue(set(children).isdisjoint({'pool','vdev','extra','interface'}))

    def test_historical_groups_do_not_become_new_server_hardware_on_copy(self):
        self.device('source', type='Server - Physical')
        group = dict(id=uuid4().hex, count=6)
        original = dict(portGroups=[group], networkInterfaces=[
            dict(id=uuid4().hex, name='Management', addresses=[], portGroupId=group['id'])])
        self.database.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.database, 'devices', 'source', original)
        self.database.commit()
        preview = self.preview()
        self.assertFalse(preview['networking'].get('portGroups'))
        request = self.request(preview, mountType='Unknown')
        request['rows'][0]['networking'] = dict(details=preview['networking'], reviews={})
        identity, = self.save(request)['deviceIds']
        active = active_records(reconstruct_inventory(self.database), 'devices')
        self.assertEqual(active['source'], original)
        self.assertNotIn('portGroups', active[identity])
        interface, = active[identity]['networkInterfaces']
        self.assertEqual(interface['name'], 'Management')
        self.assertNotIn('portGroupId', interface)

    def test_hardware_only_port_groups_copy_without_address_conversion(self):
        self.device('source',type='Switch',mountType='On A Desk')
        original = {'id':'physical-ports','portType':'RJ45','maxSpeed':'1 Gbit/s','count':8}
        self.database.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.database,'devices','source',{'portGroups':[original]})
        self.database.commit()
        preview = self.preview()
        self.assertNotIn('networkInterfaces',preview['networking'])
        payload = self.request(preview,count=2,mountType='On A Desk')
        for row in payload['rows']:
            row['networking'] = {'details':copy.deepcopy(preview['networking']),'reviews':{}}
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.database.commit()
        payload['rows'][1].update(primaryIp='192.0.2.77')
        result = self.save(payload)
        self.assertEqual(self.save(payload),result)
        self.assertEqual(next(row for row in reconstruct_inventory(self.database)['devices']
                              if row['id']==result['deviceIds'][1])['primaryIp'],'192.0.2.77')
        state = reconstruct_inventory(self.database)
        active = active_records(state,'devices')
        self.assertEqual(active['source']['portGroups'],[original])
        ids = []
        for identity in result['deviceIds']:
            self.assertNotIn('networkInterfaces',active[identity])
            group = active[identity]['portGroups'][0]
            self.assertEqual({k:v for k,v in group.items() if k!='id'},
                             {k:v for k,v in original.items() if k!='id'})
            ids.append(group['id'])
        self.assertEqual(len(set(ids)),2)
        self.assertNotIn(original['id'],ids)
        self.assertFalse(state['ipAllocations'])

        # A source without saved interfaces does not lock the new Device's own interfaces.
        named = self.request(preview,mountType='On A Desk')
        named['rows'][0]['name'] = 'Copy with its own interface'
        details = copy.deepcopy(preview['networking'])
        details['networkInterfaces'] = [
            {'id':'new-'+str(uuid4()), 'name':'New management interface', 'addresses':[]}
        ]
        named['rows'][0]['networking'] = {'details':details,'reviews':{}}
        result = self.save(named)
        active = active_records(reconstruct_inventory(self.database),'devices')
        self.assertEqual(active[result['deviceIds'][0]]['networkInterfaces'][0]['name'],
                         'New management interface')
        self.assertEqual(active['source'],{'portGroups':[original]})

    def test_direct_addresses_are_independent_of_shared_named_interfaces(self):
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.database.commit()
        for index,source_kind in enumerate(('none','direct','named','both')):
            with self.subTest(source_kind=source_kind):
                source_id='address-source-'+source_kind
                self.device(source_id,type='Switch',mountType='On A Desk')
                original=[]
                if source_kind in ('named','both'):
                    original.append({'id':'existing-named','name':'LAN','addresses':[]})
                if source_kind in ('direct','both'):
                    original.append({'id':'existing-direct','name':None,'addresses':[
                        {'id':'existing-ip','family':4,'address':'192.0.2.'+str(10+index),'mode':'basic'}]})
                if original:
                    details={'networkInterfaces':original}
                    if source_kind in ('direct','both'):
                        details['primaryAddressId']='existing-ip'
                    self.database.execute('BEGIN IMMEDIATE')
                    write_advanced_inventory(self.database,'devices',source_id,details)
                    self.database.commit()
                preview=self.preview(source_id)
                shared=copy.deepcopy(preview['networking'] or {'networkInterfaces':[]})
                self.assertTrue(all(row['name'] is not None for row in shared['networkInterfaces']))
                record_id='new-'+str(uuid4())
                shared['networkInterfaces'].append({'id':'new-'+str(uuid4()),'name':None,'addresses':[
                    {'id':record_id,'family':4,'address':'198.51.100.'+str(10+index),'mode':'basic'}]})
                shared['primaryAddressId']=record_id
                payload=self.request(preview,mountType='On A Desk',
                                     networking={'details':shared,'reviews':{}})
                payload['rows'][0]['name']='Copy '+source_kind
                identity=self.save(payload)['deviceIds'][0]
                saved=active_records(reconstruct_inventory(self.database),'devices')
                copied=saved[identity]['networkInterfaces']
                self.assertEqual([row['name'] for row in copied],['LAN',None] if source_kind in ('named','both') else [None])
                self.assertEqual(copied[-1]['addresses'][0]['address'],'198.51.100.'+str(10+index))
                self.assertNotEqual(copied[-1]['addresses'][0]['id'],'existing-ip')
                self.assertEqual(saved.get(source_id,{}).get('networkInterfaces',[]),original)

    def test_last_row_failure_rolls_back_everything(self):
        self.device('source',type='Switch',mountType='On A Desk')
        for field,value in (('name','copy 0'),('serialNumber',' SERIAL '),('location','Unavailable')):
            payload=self.request(count=2)
            if field=='serialNumber':payload['rows'][0]['serialNumber']='serial'
            payload['rows'][1][field]=value
            before=self.snapshot()
            with self.assertRaises(ValueError):self.save(payload)
            self.assertEqual(before,self.snapshot())
        payload=self.request();payload['rows'][0]['name']=' SOURCE '
        with self.assertRaises(DuplicationRowError):self.save(payload)

    def assert_catalogue_conflict(self, payload):
        before = self.snapshot()
        with patch('backend.device_duplication.create_device_in_transaction') as create:
            with self.assertRaisesRegex(DuplicationConflict, 'The source changed'):
                self.save(payload)
            create.assert_not_called()
        self.assertEqual(self.snapshot(), before)
        fresh = self.preview(payload['sourceId'])
        self.assertEqual(fresh['sourceRevision'], payload['sourceRevision'])
        self.assertNotEqual(fresh['sourceFingerprint'], payload['sourceFingerprint'])
        return fresh

    def test_software_applicability_reload_and_completed_retry(self):
        title = dict(key='customSoftware_example', label='Fictional Toolkit', deviceTypes=['Desktop'])
        save_inventory_setting(self.database, self.owner, 'installedSoftware', [title])
        details = {'customSoftware_example': True, 'processor': 'Recorded CPU'}
        self.device('source', typeDetails=details)
        preview = self.preview()
        self.assertEqual(preview['specifications']['typeDetails'], details)
        payload = self.request(preview, count=2)

        laptop = dict(title, deviceTypes=['Laptop'])
        save_inventory_setting(self.database, self.owner, 'installedSoftware', [laptop],
                               expected=[title], reviewed=True)
        fresh = self.assert_catalogue_conflict(payload)
        self.assertEqual(fresh['specifications']['typeDetails'], {'processor': 'Recorded CPU'})
        reviewed = self.request(fresh, count=2)
        result = self.save(reviewed)
        copies = [device for device in reconstruct_inventory(self.database)['devices']
                  if device['id'] in result['deviceIds']]
        self.assertEqual([item['typeDetails'] for item in copies], [{'processor': 'Recorded CPU'}] * 2)

        # The completed request must still return its receipt after the title applies again.
        save_inventory_setting(self.database, self.owner, 'installedSoftware', [title])
        self.assertEqual(self.preview()['specifications']['typeDetails'], details)
        before = self.snapshot()
        self.assertEqual(self.save(reviewed), result)
        self.assertEqual(self.snapshot(), before)

    def test_built_in_exclusions_only_block_changed_copies(self):
        self.device('source', typeDetails={'catalogSoftware_libreoffice': True})
        preview = self.preview()
        self.assertTrue(preview['specifications']['typeDetails']['catalogSoftware_libreoffice'])
        payload = self.request(preview)
        save_inventory_setting(self.database, self.owner, 'softwareTypeExclusions', {'LibreOffice': ['Desktop']})
        fresh = self.assert_catalogue_conflict(payload)
        self.assertNotIn('catalogSoftware_libreoffice', fresh['specifications']['typeDetails'])
        save_inventory_setting(self.database, self.owner, 'softwareTypeExclusions', {'LibreOffice': ['Laptop']})
        self.assert_catalogue_conflict(self.request(fresh))
        self.assertEqual(self.preview()['sourceFingerprint'], preview['sourceFingerprint'])
        self.assertEqual(len(self.save(payload)['deviceIds']), 1)

    def test_all_server_roles_copy_independently_from_software_and_licences(self):
        from backend.ticket_software import SERVICES
        from backend.device_duplication import copied_detail_fields
        self.assertEqual(len(SERVICES), 25)
        for kind in ('Server - Physical', 'Server - Virtual'):
            for key in SERVICES:
                details = {key: True, 'windowsLicence': 'Source only', 'catalogSoftware_adguard_home': False}
                source = dict(type=kind, typeDetails=details, catalogSoftware_adguard_home=True)
                self.assertEqual(copied_detail_fields(source, {}), {key: True, 'catalogSoftware_adguard_home': False})
        state = dict(serverFunctions=[dict(key='local', label='Mail Server', archived=True)],
                     installedSoftware=[dict(key='localTool', label='Pi hole', deviceTypes=['Server - Virtual'])])
        source = dict(type='Server - Physical', typeDetails=dict(serverService_Mail=True, local=True,
                      catalogSoftware_pi_hole=True, localTool=True, catalogSoftware_iis=True))
        self.assertEqual(copied_detail_fields(source, state), {'catalogSoftware_iis': True})

    def test_server_service_archive_respects_recorded_selections(self):
        # Older Devices also stored choices directly on the record.
        self.device('source', type='Server - Physical', DNS=True, typeDetails={'DHCP': False})
        preview = self.preview()
        self.assertEqual(preview['specifications']['typeDetails'], {'DNS': True, 'DHCP': False})
        before = self.snapshot()
        with self.assertRaises(ReviewedInventoryConflict):
            save_inventory_setting(self.database, self.owner, 'serverFunctions',
                                   [dict(key='DNS', label='DNS Server', archived=True)])
        self.assertEqual(self.snapshot(), before)
        save_inventory_setting(self.database, self.owner, 'serverFunctions',
                               [dict(key='DHCP', label='DHCP Server', archived=True)])
        fresh = self.assert_catalogue_conflict(self.request(preview))
        self.assertEqual(fresh['specifications']['typeDetails'], {'DNS': True})

    def test_source_changes_retry_and_revoked_permissions(self):
        self.device('source')
        payload=self.request();before=self.snapshot()
        with self.assertRaises(PermissionError):duplicate_devices(self.database,self.owner,'0'*64,payload)
        self.assertEqual(before,self.snapshot())
        changed=copy.deepcopy(payload);changed['sourceFingerprint']='changed'
        with self.assertRaisesRegex(DuplicationConflict,r'^The source changed\.$'):self.save(changed)
        self.assertEqual(before,self.snapshot())
        with self.assertRaisesRegex(DuplicationRowError,r'^New physical Devices start as Active\.$'):
            self.save(self.request(status='Maintenance'))
        self.assertEqual(before,self.snapshot())
        result=self.save(payload);before=self.snapshot()
        self.database.execute("DELETE FROM inventory_devices WHERE id='source'");self.database.commit()
        self.assertEqual(self.save(payload),result)
        after=self.snapshot();self.assertEqual(len(after),len(before)-1)
        self.assertEqual(self.save(payload),result);self.assertEqual(after,self.snapshot())
        with self.assertRaisesRegex(DuplicationConflict,r'^This operation identifier was already used\.$'):
            self.save(dict(payload,sourceRevision=99))
        with self.assertRaisesRegex(DuplicationConflict,r'^The source Device is unavailable\.$'):self.preview()
        with self.assertRaisesRegex(DuplicationConflict,r'^The source Device is unavailable\.$'):
            self.save(dict(payload,operationId=str(uuid4())))
        self.assertEqual(after,self.snapshot())
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'");self.database.commit()
        before=self.snapshot()
        with self.assertRaises(PermissionError):self.save(payload)
        self.assertEqual(before,self.snapshot())

    def test_batch_checks_do_not_copy_arbitrary_input(self):
        self.device('source')
        for key,value in (('notes','private'),('id','forged'),('type','Router'),('typeDetails',{})):
            payload=self.request();payload['rows'][0][key]=value;before=self.snapshot()
            with self.assertRaises(ValueError):self.save(payload)
            self.assertEqual(before,self.snapshot())
        preview=self.preview()
        self.assertNotIn('notes',json.dumps(preview))
        self.assertNotIn('serialNumber',preview['specifications'])
        self.assertNotIn('status',preview['specifications'])

    def test_basic_address_uses_existing_disabled_ipam_path(self):
        self.device('source')
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'");self.database.commit()
        payload=self.request();payload['rows'][0]['primaryIp']='192.0.2.40'
        result=self.save(payload)
        record=next(d for d in reconstruct_inventory(self.database)['devices'] if d['id']==result['deviceIds'][0])
        self.assertEqual(record['primaryIpMode'],'basic')
        self.assertEqual(record['primaryIp'],'192.0.2.40')
        self.assertEqual(self.save(payload),result)

    def test_explicit_unmounted_copy_does_not_require_hidden_source_placement(self):
        rack={'id':'rack','name':'Source Rack','location':'Office','heightU':12}
        self.database.execute("INSERT INTO inventory_racks(id,record_json,ordinal) VALUES('rack',?,0)",(json.dumps(rack),));self.database.commit()
        self.device('source',type='Switch',mountType='Rack Mounted',rackId='rack',face='front',rackUStart=1,rackUEnd=2,rackUHeight=2)
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'");self.database.commit()
        payload=self.request(mountType='On A Desk')
        result=self.save(payload)
        record=next(d for d in reconstruct_inventory(self.database)['devices'] if d['id']==result['deviceIds'][0])
        self.assertFalse(record.get('rackId'))
        self.assertNotIn('rackUHeight',record)

    def test_staged_rack_collisions_are_atomic_and_distinct_positions_succeed(self):
        rack={'id':'rack','name':'Batch Rack','location':'Office','heightU':12}
        self.database.execute("INSERT INTO inventory_racks(id,record_json,ordinal) VALUES('rack',?,0)",(json.dumps(rack),));self.database.commit()
        self.device('source',type='Switch',mountType='On A Desk')
        payload=self.request(count=2,mountType='Rack Mounted',rackId='rack',face='front',rackUStart=1,rackUHeight=1)
        before=self.snapshot()
        with self.assertRaises(DuplicationRowError) as error:self.save(payload)
        self.assertEqual(error.exception.row,1);self.assertEqual(self.snapshot(),before)
        payload['rows'][1]['rackUStart']=2
        result=self.save(payload)
        records=[device for device in reconstruct_inventory(self.database)['devices'] if device['id'] in result['deviceIds']]
        self.assertEqual([device['rackUStart'] for device in records],[1,2])

    def test_staged_managed_address_collision_rolls_back_allocations_and_receipt(self):
        self.add_network();self.device('source',type='Switch',mountType='On A Desk')
        payload=self.request(count=2,primaryIp='192.0.2.31');before=self.snapshot()
        with self.assertRaises(DuplicationRowError) as error:self.save(payload)
        self.assertEqual(error.exception.row,1);self.assertEqual(self.snapshot(),before)

    def add_network(self):
        self.database.execute("INSERT INTO inventory_subnets(id,record_json,ordinal) VALUES('v4',?,0)",
            (json.dumps({'id':'v4','name':'IPv4','cidr':'192.0.2.0/24','gateway':'192.0.2.1','gatewayState':'configured','purpose':'LAN'}),))
        self.database.commit()

    def test_retry_revalidates_racks_and_ipam_even_after_success(self):
        self.add_network()
        from backend.permissions import create_user
        from backend.sessions import login_session
        from backend.mfa import code_at
        import time
        self.device('source',type='Switch',mountType='On A Desk')
        actor=create_user(self.database,self.owner,'duplicate-editor','Fictional-Password')
        secret=self.database.execute('SELECT mfa_secret FROM accounts WHERE id=?',(self.owner,)).fetchone()[0]
        self.database.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,actor))
        self.database.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',[(actor,section,'edit') for section in ('Devices','IPAM','Racks')]);self.database.commit()
        token=login_session(self.database,'duplicate-editor','Fictional-Password',mfa_code=code_at(secret,time.time()))
        payload=self.request();payload['rows'][0]['primaryIp']='192.0.2.20'
        payload['rows'][0]['networking']={'details':{'networkInterfaces':[{'id':'new-'+str(uuid4()),'name':'LAN','addresses':[
            {'id':'new-'+str(uuid4()),'address':'192.0.2.20','family':4,'mode':'managed','subnetId':'v4'}]}]},'reviews':{}}
        payload['rows'][0]['networking']['details']['primaryAddressId']=payload['rows'][0]['networking']['details']['networkInterfaces'][0]['addresses'][0]['id']
        payload['rows'][0].pop('primaryIp')
        result=duplicate_devices(self.database,actor,token,payload)
        # A later rack placement makes returning that result conditional on current Racks access.
        identity=result['deviceIds'][0]
        raw=json.loads(self.database.execute('SELECT record_json FROM inventory_devices WHERE id=?',(identity,)).fetchone()[0])
        raw.update(rackId='later-rack',mountType='Rack Mounted')
        self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',(json.dumps(raw),identity));self.database.commit()
        self.database.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=? AND section='Racks'",(actor,));self.database.commit()
        before=self.snapshot()
        with self.assertRaises(PermissionError):duplicate_devices(self.database,actor,token,payload)
        self.assertEqual(before,self.snapshot())
        self.database.execute("UPDATE account_permission_overrides SET level='edit' WHERE account_id=? AND section='Racks'",(actor,))
        raw.pop('rackId');raw['mountType']='On A Desk';raw.pop('primaryIpMode',None);raw['primaryIp']='10.0.0.2'
        self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',(json.dumps(raw),identity))
        self.database.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=? AND section='IPAM'",(actor,));self.database.commit()
        with self.assertRaises(PermissionError):duplicate_devices(self.database,actor,token,payload)

    def test_changed_children_and_malformed_network_are_rejected(self):
        self.device('source',type='Switch',mountType='On A Desk')
        payload=self.request()
        self.database.execute('BEGIN IMMEDIATE')
        write_advanced_inventory(self.database,'devices','source',{'networkInterfaces':[{'id':'changed','name':'New interface','addresses':[]}]})
        self.database.commit()
        with self.assertRaises(DuplicationConflict):self.save(payload)
        for network in (True,[],{'details':[],'reviews':{}},{'details':{'networkInterfaces':[False]},'reviews':{}}):
            payload=self.request();payload['rows'][0]['networking']=network;before=self.snapshot()
            with self.assertRaises(ValueError):self.save(payload)
            self.assertEqual(before,self.snapshot())

    def test_staged_address_and_audit_roll_back_on_last_row(self):
        self.add_network()
        self.device('source',type='Switch',mountType='On A Desk')
        payload=self.request(count=2)
        payload['rows'][0]['networking']={'details':{'networkInterfaces':[{'id':'new-'+str(uuid4()),'name':'LAN','addresses':[
            {'id':'new-'+str(uuid4()),'address':'192.0.2.25','family':4,'mode':'managed','subnetId':'v4'}]}]},'reviews':{}}
        payload['rows'][0]['networking']['details']['primaryAddressId']=payload['rows'][0]['networking']['details']['networkInterfaces'][0]['addresses'][0]['id']
        payload['rows'][1]['location']='Unavailable'
        before=self.snapshot()
        with self.assertRaises(ValueError):self.save(payload)
        self.assertEqual(before,self.snapshot())


if __name__=='__main__': unittest.main()
