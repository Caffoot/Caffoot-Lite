"""Check personal ownership, closed filters, unavailable values and stale writes."""
import copy
import json
import time
import unittest
from uuid import uuid4

import test_devices
from backend.device_inventory_views import (read_inventory_views,save_inventory_view,InventoryViewConflict,unique_view_fields)
from backend.collection_saves import change_inventory_record
from backend.device_types import PROFILES
from backend.device_catalogue import change_device_catalogue, seed_device_types
from backend.normalisation_pipeline import PUBLISHED_DEFAULTS
from backend.settings_saves import save_inventory_setting
from backend.inventory import reconstruct_inventory
from backend.mfa import code_at
from backend.permissions import create_user
from backend.sessions import login_session, revoke_account_sessions


def filters(**values):
    return dict(dict(version=1,search='',type='',status='',location='',assignment='',mounting='',
                     os='',service='',missing='',hardware=None,sort='name-asc'),**values)


class InventoryViewTests(unittest.TestCase):
    setUp=test_devices.DeviceTests.setUp
    device=test_devices.DeviceTests.device

    def read(self,actor=None,token=None):
        return read_inventory_views(self.database,actor or self.owner,token or self.token)

    def save(self,operation,revision=None,actor=None,token=None,**values):
        actor=actor or self.owner;token=token or self.token
        if revision is None:revision=self.read(actor,token)['revision']
        return save_inventory_view(self.database,actor,token,dict(operation=operation,expectedRevision=revision,**values))

    def reader(self):
        actor=create_user(self.database,self.owner,'view-reader','Fictional password')
        secret=self.database.execute('SELECT mfa_secret FROM accounts WHERE id=?',(self.owner,)).fetchone()[0]
        self.database.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,actor))
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",(actor,));self.database.commit()
        return actor,login_session(self.database,'view-reader','Fictional password',mfa_code=code_at(secret,time.time()))

    def test_read_only_ownership_and_no_inventory_or_audit_write(self):
        actor,token=self.reader();before=reconstruct_inventory(self.database)
        empty=self.read(actor,token);self.assertEqual(empty,{'revision':0,'selectedViewId':None,'views':[]})
        created=self.save('create',actor=actor,token=token,name='  My View  ',filters=filters(search='<literal & text>'))
        self.assertEqual(created['views'][0]['name'],'My View');self.assertEqual(created['selectedViewId'],created['views'][0]['id'])
        self.assertEqual(self.read()['views'],[])
        with self.assertRaises(ValueError):self.save('rename',viewId=created['selectedViewId'],name='Forged')
        self.assertEqual(reconstruct_inventory(self.database),before)
        self.database.execute('UPDATE accounts SET active=0 WHERE id=?',(actor,));self.database.commit()
        revoke_account_sessions(self.database,actor)
        with self.assertRaises(PermissionError):self.read(actor,token)
        self.database.execute('UPDATE accounts SET active=1 WHERE id=?',(actor,));self.database.commit()
        secret=self.database.execute('SELECT mfa_secret FROM accounts WHERE id=?',(actor,)).fetchone()[0]
        token=login_session(self.database,'view-reader','Fictional password',mfa_code=code_at(secret,time.time()))
        self.assertEqual(self.read(actor,token)['views'][0]['name'],'My View')

    def test_reserved_unique_names_and_twenty_five_limit(self):
        for name in ('All Devices',' ALL devices ','a'*101,'','Bad\x7fName'):
            with self.assertRaises(ValueError):self.save('create',name=name,filters=filters())
        first=self.save('create',name='Case Preserved',filters=filters())
        with self.assertRaises(ValueError):self.save('create',name='CASE PRESERVED',filters=filters())
        for index in range(24):self.save('create',name='View '+str(index),filters=filters())
        before=list(self.database.iterdump())
        with self.assertRaises(ValueError):self.save('create',name='View 26',filters=filters())
        self.assertEqual(list(self.database.iterdump()),before)
        self.assertEqual(len(self.read()['views']),25)
        with self.assertRaises(ValueError):self.save('rename',viewId=first['selectedViewId'],name='all devices')

    def test_update_save_new_select_delete_and_revision_conflicts(self):
        first=self.save('create',revision=0,name='First',filters=filters(search='first'))
        identity=first['selectedViewId'];revision=first['revision']
        updated=self.save('update',revision=revision,viewId=identity,filters=filters(search='updated',sort='name-desc'))
        second=self.save('create',name='Second',filters=filters(search='second'))
        self.assertEqual(second['views'][0]['filters']['search'],'updated')
        self.assertEqual(second['views'][0]['id'],identity)
        before=list(self.database.iterdump())
        with self.assertRaises(InventoryViewConflict):self.save('create',revision=revision,name='Uncertain retry',filters=filters())
        self.assertEqual(before,list(self.database.iterdump()))
        selected=self.save('select',viewId=identity);self.assertEqual(selected['selectedViewId'],identity)
        other=second['selectedViewId'];self.save('delete',viewId=other)
        self.assertEqual(self.read()['selectedViewId'],identity)
        self.save('delete',viewId=identity);self.assertIsNone(self.read()['selectedViewId'])
        self.save('select',viewId=None);self.assertEqual(self.read()['views'],[])

    def test_filter_contract_and_duplicate_json_keys(self):
        invalid=[filters(version=True),filters(version=2),filters(search='x'*1001),filters(search=' untrimmed'),
            filters(search='a\n'),filters(sort='random'),filters(assignment='any'),filters(missing='unknown'),
            filters(hardware={'field':'id','value':'hidden'}),filters(service='poeSupport'),filters(type='Unavailable')]
        extra=filters();extra['sql']='unsafe';invalid.append(extra)
        missing=filters();missing.pop('search');invalid.append(missing)
        for value in invalid:
            before=list(self.database.iterdump())
            with self.assertRaises(ValueError):self.save('create',name='Invalid',filters=value)
            self.assertEqual(before,list(self.database.iterdump()))
        with self.assertRaises(ValueError):json.loads('{"filters":{"search":"one","search":"two"}}',object_pairs_hook=unique_view_fields)
        with self.assertRaises(ValueError):self.save('create',revision=True,name='Invalid',filters=filters())
        with self.assertRaises(PermissionError):self.read(self.owner,'0'*64)

    def test_unavailable_values_and_permissions_preserve_original_filters(self):
        self.device('source',type='Switch',mountType='On A Desk',manufacturer='Fictional Manufacturer',location='Office')
        document=self.save('create',name='Restricted',filters=filters(type='Switch',location='Office',assignment='assigned',mounting='racked'))
        raw=self.database.execute('SELECT * FROM device_inventory_view_preferences').fetchall()
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature IN ('ipam','racks')");self.database.commit()
        view=self.read()['views'][0]
        self.assertEqual(set(view['unavailable']),{'assignment','mounting'})
        self.assertEqual(self.database.execute('SELECT * FROM device_inventory_view_preferences').fetchall(),raw)
        self.assertEqual(view['filters'],document['views'][0]['filters'])
        self.save('rename',viewId=view['id'],name='Still Restricted')
        with self.assertRaises(ValueError):self.save('update',viewId=view['id'],filters=view['filters'])
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'");self.database.commit()
        with self.assertRaises(PermissionError):self.read()

    def test_missing_option_is_unavailable_but_recognised_empty_option_is_valid(self):
        self.device('source',type='Switch',mountType='On A Desk',location='Office',manufacturer='Fictional Manufacturer')
        document=self.save('create',name='Maker',filters=filters(hardware={'field':'manufacturer','value':'Fictional Manufacturer'}))
        self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.manufacturer','Different Manufacturer') WHERE id='source'");self.database.commit()
        view=self.read()['views'][0];self.assertEqual(view['unavailable'],['hardware'])
        self.assertEqual(view['filters']['hardware']['value'],'Fictional Manufacturer')
        empty=self.save('create',name='Known Empty Location',filters=filters(location='Mobile Working'))
        self.assertEqual(empty['views'][-1]['unavailable'],[])

    def test_inherited_location_and_attention_permission_transitions(self):
        actor,token=self.reader()
        self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Racks','read')",(actor,));self.database.commit()
        rack=dict(id='view-rack',name='Fictional Rack',heightU=12,widthMm=600,depthMm=800,location='Office',type='Free Standing')
        change_inventory_record(self.database,self.owner,'racks',rack['id'],rack)
        self.device('host',type='Server - Physical',location='Unknown',mountType='Rack Mounted',
                    rackId=rack['id'],rackUStart=1,rackUEnd=1,rackUHeight=1,face='front',
                    typeDetails={'serverService_Hypervisor':True})
        self.device('guest',isVirtual=True,status='Powered Off',location='Unknown',virtualHostId='host')
        for missing in ('location','needs-attention'):
            self.save('create',actor=actor,token=token,name=missing,filters=filters(missing=missing))
        before=self.read(actor,token)
        self.assertTrue(all(not view['unavailable'] for view in before['views']))
        for feature_off in (False,True):
            if feature_off:
                self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
            else:self.database.execute("DELETE FROM account_permission_overrides WHERE account_id=? AND section='Racks'",(actor,))
            self.database.commit()
            hidden=self.read(actor,token)
            self.assertTrue(all(view['unavailable']==['missing'] for view in hidden['views']))
            self.assertEqual([view['filters'] for view in hidden['views']],[view['filters'] for view in before['views']])
            self.assertEqual(hidden['revision'],before['revision'])
            self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='racks'")
            if not feature_off:self.database.execute("INSERT INTO account_permission_overrides VALUES(?,'Racks','read')",(actor,))
            self.database.commit()
            self.assertEqual(self.read(actor,token),before)

    def test_retired_rack_reference_does_not_block_missing_location(self):
        rack=dict(id='archived-placement',name='Fictional Rack',heightU=12,widthMm=600,depthMm=800,location='Office',type='Free Standing')
        change_inventory_record(self.database,self.owner,'racks',rack['id'],rack)
        self.device('retired',type='Switch',status='Retired',location='Unknown',mountType='Rack Mounted',
                    rackId=rack['id'],rackUStart=1,rackUEnd=1,rackUHeight=1,face='front')
        self.device('missing',type='Desktop',status='Active',location='Unknown',mountType='On A Desk')
        for key in ('location','needs-attention'):
            self.save('create',name=key,filters=filters(missing=key))
        saved=self.read()
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'");self.database.commit()
        self.assertEqual(self.read(),saved)
        self.assertTrue(all(view['unavailable']==[] for view in saved['views']))

    def test_fresh_builtin_and_renamed_type_options_match_inventory(self):
        # An empty inventory still offers built-in types in its normal selector.
        seed_device_types(self.database)
        self.database.commit()
        for kind in (*PUBLISHED_DEFAULTS['deviceTypes'], 'IP Camera', 'IP Phone', *PROFILES):
            document=self.save('create',name='Empty '+kind,filters=filters(type=kind))
            self.assertEqual(document['views'][-1]['unavailable'],[])
            if kind in PROFILES:
                self.save('delete',viewId=document['views'][-1]['id'])
        saved=next(view for view in self.read()['views'] if view['filters']['type']=='Switch')
        with self.assertRaises(ValueError):
            change_device_catalogue(self.database,self.owner,'type','rename','Switch','Fictional Edge Switch',[])
        # Recreate a rename made before built-in protection was introduced.
        names=reconstruct_inventory(self.database)['deviceTypes']
        with self.database:
            self.database.execute("UPDATE inventory_settings SET value_json=? WHERE key='deviceTypes'",
                                  (json.dumps(['Fictional Edge Switch' if n=='Switch' else n for n in names]),))
            self.database.execute("UPDATE equipment_lifecycle_types SET name='Fictional Edge Switch' WHERE name='Switch'")
            seed_device_types(self.database)
        for operation in ('rename','delete'):
            with self.assertRaises(ValueError):
                change_device_catalogue(self.database,self.owner,'type',operation,'Fictional Edge Switch','Switch',[])
        current=next(view for view in self.read()['views'] if view['id']==saved['id'])
        self.assertEqual(current['filters']['type'],'Switch');self.assertEqual(current['unavailable'],['type'])
        with self.assertRaises(ValueError):self.save('create',name='Old Type',filters=filters(type='Switch'))
        current=self.save('create',name='Renamed Type',filters=filters(type='Fictional Edge Switch'))
        self.assertEqual(current['views'][-1]['unavailable'],[])
        self.device('legacy-server',type='Server',mountType='Unknown')
        current=self.save('create',name='Recorded Legacy Server',filters=filters(type='Server'))
        self.assertEqual(current['views'][-1]['unavailable'],[])

    def test_local_entries_hide_colliding_filter_defaults(self):
        for field, title, key, hidden in (
                ('installedSoftware', 'Pi hole', 'customSoftware_dns', 'catalogSoftware_pi_hole'),
                ('serverFunctions', 'MAIL SERVER', 'customServerFunction_mail', 'serverService_Mail')):
            with self.database:
                self.database.execute('INSERT OR REPLACE INTO inventory_settings VALUES(?,?)',
                                      (field, json.dumps([dict(key=key, label=title)])))
            self.assertEqual(self.save('create', name=title, filters=filters(service=key))['views'][-1]['unavailable'], [])
            with self.assertRaises(ValueError):
                self.save('create', name='Hidden', filters=filters(service=hidden))

    def test_current_catalogue_and_legacy_option_parity(self):
        save_inventory_setting(self.database,self.owner,'installedSoftware',[
            dict(key='customSoftware_fictional',label='Fictional Tool'),
            dict(key='customSoftware_archived',label='Archived Tool',archived=True)])
        save_inventory_setting(self.database,self.owner,'serverFunctions',[
            dict(key='customService_fictional',label='Fictional Service')])
        self.device('legacy',type='Desktop',location='Office',mountType='Unknown',
                    typeDetails={'softwarePlatform':'Windows','softwareVersion':'11','Swan':True})
        self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json, "
                              "'$.mountType','Desktop') WHERE id='legacy'")
        self.database.commit()
        for key,value in [('type','Desktop'),('status','Active'),('location','Mobile Working'),
                          ('os','Windows'),('hardware',{'field':'mountType','value':'Free Standing'}),
                          ('service','customSoftware_fictional'),('service','customService_fictional'),
                          ('service','DNS'),('service','Swan')]:
            with self.subTest(key=key,value=value):
                document=self.save('create',name=str(value),filters=filters(**{key:value}))
                self.assertEqual(document['views'][-1]['unavailable'],[])
        for key,value in [('service','customSoftware_archived'),('type','No Such Type'),('os','No Such Platform')]:
            with self.assertRaises(ValueError):self.save('create',name='Unavailable',filters=filters(**{key:value}))

    def test_malformed_stored_document_is_not_silently_reset(self):
        self.save('create',name='Original',filters=filters())
        self.database.execute("UPDATE device_inventory_view_preferences SET views_json='[{\"id\":\"broken\"}]'");self.database.commit()
        before=list(self.database.iterdump())
        with self.assertRaises(InventoryViewConflict):self.read()
        with self.assertRaises(InventoryViewConflict):self.save('select',revision=1,viewId=None)
        self.assertEqual(before,list(self.database.iterdump()))

    def test_account_rename_and_recreation_do_not_transfer_preferences(self):
        actor,token=self.reader();self.save('create',actor=actor,token=token,name='Personal',filters=filters())
        self.database.execute("UPDATE accounts SET username='renamed-reader' WHERE id=?",(actor,));self.database.commit()
        self.assertEqual(self.read(actor,token)['views'][0]['name'],'Personal')
        self.database.execute('PRAGMA foreign_keys=ON')
        self.database.execute('DELETE FROM accounts WHERE id=?',(actor,));self.database.commit()
        fresh=create_user(self.database,self.owner,'renamed-reader','Fictional password')
        self.assertNotEqual(fresh,actor)
        self.assertEqual(self.database.execute('SELECT account_id FROM device_inventory_view_preferences').fetchall(),[])


if __name__=='__main__':unittest.main()
