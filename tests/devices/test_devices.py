"""Check Device editing, physical identity, custody and optional recorded details."""
import json
import sqlite3
import time
import unittest
from datetime import date
from unittest.mock import patch
from uuid import uuid4

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.advanced_inventory_storage import active_records
from backend.device_assignments import assign_devices, my_equipment, read_assignments
from backend.collection_saves import change_ipam_subnet_and_vlan_records
from backend.device_catalogue import change_device_catalogue, seed_device_types
from backend.device_types import PROFILES
from backend.device_handovers import device_handover_context, reassign_device
from backend.device_saves import DeviceIdentityConflict, create_device
from backend.device_stock import device_stock_sources, register_stock_device, reissue_stock_device
from backend.equipment_associations import add_associated_equipment, read_equipment_associations
from backend.equipment_lifecycle import project_device_lifecycle
from backend.inventory import ReviewedInventoryConflict, reconstruct_inventory
from backend.mfa import code_at
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.settings_saves import save_inventory_setting
from backend.shared_devices import manage_departments
from backend.staff_directory import save_department, save_staff_member
from backend.stock_circulation import canonical_device_choice, return_stock, stock_issue_records
from backend.stock_intake import receive_stock, stock_item
from backend.ticket_software import employee_installed_software, ticket_software_choices
from enabled_inventory import DeviceReservationFixtures, enable_inventory_features


class DeviceTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        self.database.execute('UPDATE organisation_features SET enabled=1')
        self.database.execute("INSERT INTO accounts(id,username,password_hash,mfa_secret,mfa_confirmed) VALUES(2,'reader','unused','unused',1)")
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'Devices','read')")
        self.database.commit()
        self.reservations = DeviceReservationFixtures(self.database, {self.owner: self.token})

    def device(self, identity='desktop', **values):
        record = dict(id=identity, name=identity, type='Desktop', status='Active', mountType='Unknown',
                      location='Office', primaryIp='', notes='Private device note', typeDetails={})
        if values.get('type') in ('Laptop', 'Tablet') or values.get('isVirtual'):
            record['mountType'] = 'Not Applicable'
        record.update(values)
        create_device(self.database, self.owner, record)
        return next(item for item in reconstruct_inventory(self.database)['devices'] if item['id'] == identity)

    def reserve(self, identity, *, account=None, expiry=None, base_revision=None):
        return self.reservations.reserve(identity, self.owner if account is None else account, expiry, base_revision)

    def reject_unchanged(self, exception, operation, *arguments, **keywords):
        before = list(self.database.iterdump())
        with self.assertRaises(exception):
            operation(*arguments, **keywords)
        self.assertEqual(list(self.database.iterdump()), before)

    def receipt(self, category, model, quantity=2):
        return receive_stock(self.database, self.owner, self.token,
            dict(operationId=uuid4().hex, item=dict(category=category, trackingMode='quantity', manufacturer='Fictional',
                 model=model, sharedSpecifications={}), quantity=quantity, readyQuantity=quantity,
                 receivedOn=date.today().isoformat(), checks=dict(itemsChecked=True, conditionChecked=True)))

    def test_vm_recorded_adapter_count_does_not_create_or_limit_interfaces(self):
        self.device('host', type='Server - Physical',
                    typeDetails={'serverService_Hypervisor': True, 'hypervisorProduct': 'KVM'})
        vm = self.device('vm', type='Server - Virtual', isVirtual=True, status='Powered Off',
                         mountType='Not Applicable', virtualHostId='host', virtualPlatform='KVM',
                         typeDetails={'vmVcpu': '2', 'vmRamGb': '4', 'vmNicCount': '2'})
        self.assertNotIn('vm', active_records(reconstruct_inventory(self.database), 'devices'))
        interface = {'id': 'new-' + uuid4().hex, 'name': 'Management', 'addresses': []}
        revision = self.reserve('vm')
        self.reservations.save(self.database, self.owner, 'vm', revision, vm,
                             networking={'details': {'networkInterfaces': [interface]}, 'reviews': {}})
        saved = reconstruct_inventory(self.database)
        vm = next(device for device in saved['devices'] if device['id'] == 'vm')
        self.assertEqual(vm['typeDetails']['vmNicCount'], '2')
        self.assertEqual(vm['virtualHostId'], 'host')
        self.assertEqual(vm.get('primaryIp') or '', '')
        self.assertEqual(saved['ipAllocations'], {})
        interfaces = active_records(saved, 'devices')['vm']['networkInterfaces']
        self.assertEqual([(row['name'], row['addresses']) for row in interfaces], [('Management', [])])

    def test_quick_add_catalogues_keep_devices_edit_and_name_limits(self):
        for field in ('installedSoftware','serverFunctions'):
            before=list(self.database.iterdump())
            with self.assertRaises(PermissionError):
                save_inventory_setting(self.database,2,field,[dict(key='fictional',label='Fictional catalogue item')])
            self.assertEqual(list(self.database.iterdump()),before)
            with self.assertRaises(ValueError):
                save_inventory_setting(self.database,self.owner,field,[dict(key='fictional',label='x'*101)])
            self.assertEqual(list(self.database.iterdump()),before)

    def test_catalogue_removal_rechecks_assignments_after_review(self):
        for field, custom, built_in, label in (
                ('installedSoftware', 'customSoftware_tool', 'catalogSoftware_libreoffice', 'LibreOffice'),
                ('serverFunctions', 'customServerFunction_role', 'DNS', 'DNS Server')):
            with self.subTest(field=field):
                entry = dict(key=custom, label='Fictional choice')
                suggestion = dict(key=built_in, label=label)
                reviewed = [entry]
                save_inventory_setting(self.database, self.owner, field, reviewed)
                # Another editor assigns both choices without changing the reviewed list.
                self.device(field, type='Server - Physical' if field == 'serverFunctions' else 'Desktop',
                            typeDetails={custom: True}, **{built_in: True})
                for proposed in ([], [dict(entry, archived=True)], [entry, dict(suggestion, archived=True)]):
                    self.reject_unchanged(ReviewedInventoryConflict, save_inventory_setting,
                                          self.database, self.owner, field, proposed, reviewed=True, expected=reviewed)
                override = dict(suggestion, label='Fictional override')
                save_inventory_setting(self.database, self.owner, field, [entry, override],
                                       reviewed=True, expected=reviewed)
                self.reject_unchanged(ReviewedInventoryConflict, save_inventory_setting,
                                      self.database, self.owner, field, [entry, dict(override, archived=True)])
                self.reject_unchanged(ReviewedInventoryConflict, save_inventory_setting,
                                      self.database, self.owner, field, [entry, override], reviewed=True, expected=reviewed)

    def test_catalogue_names_and_recovery_leave_older_rows_intact(self):
        for field, built_in, label in (('installedSoftware', 'catalogSoftware_libreoffice', 'LibreOffice'),
                                       ('serverFunctions', 'serverService_File', 'File Server')):
            with self.subTest(field=field):
                original = dict(key=built_in, label=label)
                renamed = dict(original, label='Fictional option')
                other = dict(key='other_key', label='Another option')
                save_inventory_setting(self.database, self.owner, field, [original, other])
                save_inventory_setting(self.database, self.owner, field, [renamed, other])
                for name in (' ', '  ' + label.upper(), 'fictional OPTION ', '😀' * 51):
                    self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner,
                                          field, [renamed, dict(other, label=name)])
                archived = dict(renamed, archived=True)
                save_inventory_setting(self.database, self.owner, field, [archived, other])
                for proposed in ([other], None, [archived, other, dict(other, label='Repeated key')],
                                 [archived, other, dict(key='new', label='FICTIONAL OPTION')]):
                    self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner, field, proposed)
                save_inventory_setting(self.database, self.owner, field, [renamed, other])
                self.assertEqual(reconstruct_inventory(self.database)[field], [renamed, other])
                # An earlier version allowed a second key with a built-in name.
                legacy = [dict(key='old', label=label, archived=True), dict(key='long', label='x' * 101),
                          dict(key='duplicate', label=' another OPTION ')]
                self.database.execute('UPDATE inventory_settings SET value_json=? WHERE key=?',
                                      (json.dumps(legacy + [other]), field))
                self.database.commit()
                saved = legacy + [other, dict(key='fresh', label='Fresh entry')]
                save_inventory_setting(self.database, self.owner, field, saved)
                self.assertEqual(reconstruct_inventory(self.database)[field], saved)
                self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner, field,
                                      [dict(saved[0], archived=False), *saved[1:]])

    def test_software_names_reserve_the_generated_key_before_and_after_rename(self):
        original = dict(key='catalogSoftware_google_chrome', label='Edited Browser')
        save_inventory_setting(self.database, self.owner, 'installedSoftware', [original])
        for label in (' Google-Chrome ', 'EDITED_BROWSER', 'edited.browser'):
            proposed = [original, dict(key='customSoftware_extra', label=label)]
            self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner,
                                  'installedSoftware', proposed, reviewed=True, expected=[original])

    def test_pre_existing_local_names_survive_catalogue_expansion(self):
        for field, local, builtin, label in (
                ('installedSoftware', 'customSoftware_pi', 'catalogSoftware_pi_hole', 'Pi hole'),
                ('installedSoftware', 'customSoftware_dns', 'catalogSoftware_adguard_home', 'AdGuard Home'),
                ('serverFunctions', 'customServerFunction_mail', 'serverService_Mail', ' Mail SERVER ')):
            with self.subTest(label=label):
                entry = dict(key=local, label=label, archived=True)
                if field == 'installedSoftware':
                    entry['deviceTypes'] = ['Laptop']
                with self.database:
                    self.database.execute('INSERT OR REPLACE INTO inventory_settings VALUES(?,?)',
                                          (field, json.dumps([entry])))
                active = dict(entry, archived=False)
                self.reject_unchanged(PermissionError, save_inventory_setting, self.database, 2, field, [active])
                self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner,
                                      field, [dict(active, label='Replaced')])
                save_inventory_setting(self.database, self.owner, field, [active], reviewed=True, expected=[entry])
                self.assertEqual(reconstruct_inventory(self.database)[field], [active])
                for other in (dict(key='new', label=label.strip()), dict(key=builtin, label='Renamed default')):
                    self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner,
                                          field, [active, other])
                self.reject_unchanged(ReviewedInventoryConflict, save_inventory_setting, self.database,
                                      self.owner, field, [entry], reviewed=True, expected=[entry])
                if field == 'serverFunctions':
                    # This laptop predates the rule that limits new service assignments to Servers.
                    record = self.device(local, type='Laptop', typeDetails={local: False})
                    record[local] = True
                    with self.database:
                        self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',
                                              (json.dumps(record), local))
                else:
                    record = self.device(local, type='Laptop', typeDetails={local: False}, **{local: True})
                self.assertEqual(employee_installed_software(self.database, record), [])
                self.reject_unchanged(ReviewedInventoryConflict, save_inventory_setting, self.database,
                                      self.owner, field, [entry], reviewed=True, expected=[active])

    def test_device_save_rechecks_archives_and_keeps_the_reservation_for_retry(self):
        record = self.device()
        revision = self.reserve(record['id'])
        for field, key, name in (('installedSoftware', 'customSoftware_tool', 'Fictional Tool'),
                                 ('serverFunctions', 'DNS', 'DNS Server')):
            with self.subTest(field=field):
                entry = dict(key=key, label=name)
                save_inventory_setting(self.database, self.owner, field, [dict(entry, archived=True)])
                for selection in ({key: True}, {'typeDetails': {key: True}}):
                    proposed = dict(record, notes='Draft note', **selection)
                    self.reject_unchanged(ReviewedInventoryConflict, self.reservations.save, self.database,
                                          self.owner, record['id'], revision, proposed)
                    self.reject_unchanged(ReviewedInventoryConflict, create_device, self.database, self.owner,
                                          dict(proposed, id='new', name='New Device'))
        self.reservations.save(self.database, self.owner, record['id'], revision, dict(record, notes='Draft note'))
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['notes'], 'Draft note')
        save_inventory_setting(self.database, self.owner, 'serverFunctions', [dict(key='DNS', label='DNS Server')])
        self.reject_unchanged(ValueError, self.device, 'desktop-with-service', typeDetails={'DNS': True})
        self.assertTrue(self.device('restored', type='Server - Physical', typeDetails={'DNS': True})['typeDetails']['DNS'])

    def test_new_service_assignments_follow_the_final_type_in_both_storage_locations(self):
        save_inventory_setting(self.database, self.owner, 'serverFunctions',
                               [dict(key='localRole', label='Fictional Server Role')])
        for key, value in (('serverService_Hypervisor', True), ('serverService_Mail', True),
                           ('DNS', True), ('customServerFunction_example', True), ('localRole', True),
                           ('hypervisorProduct', 'KVM'), ('hypervisorVersion', '1')):
            for fields in ({key: value}, {'typeDetails': {key: value}}):
                with self.subTest(key=key, fields=fields):
                    self.reject_unchanged(ValueError, self.device, 'wrong', type='Switch', **fields)
        self.device('host', type='Server - Physical',
                    typeDetails=dict(serverService_Hypervisor=True, hypervisorProduct='KVM', localRole=True))
        guest = dict(isVirtual=True, virtualHostId='host', virtualPlatform='KVM', status='Powered On')
        roles = dict(serverService_Hypervisor=True, serverService_Mail=True, localRole=True)
        for purpose in ('Desktop', 'NAS', 'Firewall', 'Router', 'Wireless LAN Controller'):
            self.reject_unchanged(ValueError, self.device, 'wrong', type=purpose, typeDetails=roles, **guest)
        for key in ('hypervisorProduct', 'hypervisorVersion'):
            self.reject_unchanged(ValueError, self.device, 'wrong', type='Server - Virtual',
                                  typeDetails={key: 'physical only'}, **guest)
        saved = self.device('guest', type='Server - Virtual', typeDetails=roles, **guest)
        self.assertEqual(saved['typeDetails'], roles)
        self.assertEqual(saved['virtualPlatform'], 'KVM')
        self.assertEqual(saved['virtualHostId'], 'host')

    def test_inapplicable_service_cannot_consume_ready_stock(self):
        receipt = self.receipt('Laptop', 'Fictional Laptop')
        source = device_stock_sources(self.database, self.owner)['sources'][0]
        details = dict(serverService_Mail=True, processor='Fictional CPU')
        record = dict(id='new', name='Stock Laptop', type='Laptop', status='Active', mountType='Not Applicable',
                      primaryIp='', location='Office', typeDetails=details)
        payload = dict(operationId=uuid4().hex, stockItemId=receipt['stockItemId'], version=source['version'], record=record)
        self.reject_unchanged(ValueError, register_stock_device, self.database, self.owner, self.token, payload)
        del details['serverService_Mail']
        self.assertEqual(register_stock_device(self.database, self.owner, self.token, payload)['deviceId'], 'new')
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['typeDetails']['processor'], 'Fictional CPU')

    def test_archived_selection_cannot_consume_stock(self):
        receipt = self.receipt('Laptop', 'Fictional Laptop')
        source = device_stock_sources(self.database, self.owner)['sources'][0]
        entry = dict(key='customSoftware_tool', label='Fictional Tool', archived=True)
        save_inventory_setting(self.database, self.owner, 'installedSoftware', [entry])
        record = dict(id='new', name='Stock Laptop', type='Laptop', status='Active', mountType='Not Applicable',
                      primaryIp='', location='Office', typeDetails={entry['key']: True})
        payload = dict(operationId=uuid4().hex, stockItemId=receipt['stockItemId'],
                       version=source['version'], record=record)
        self.reject_unchanged(ReviewedInventoryConflict, register_stock_device, self.database, self.owner,
                              self.token, payload)
        record['typeDetails'].clear()
        self.assertEqual(register_stock_device(self.database, self.owner, self.token, payload)['deviceId'], 'new')

    def test_archived_installations_keep_their_equipment_and_ticket_names(self):
        entry = dict(key='customSoftware_archive', label='Fictional archive')
        archived = dict(entry, archived=True)
        save_inventory_setting(self.database, self.owner, 'installedSoftware', [archived])
        save_inventory_setting(self.database, self.owner, 'serverFunctions',
                               [dict(key='DNS', label='DNS Server', archived=True)])
        # Seed genuine historical flags directly. Normal Device creation must reject them now.
        record = self.device(MicrosoftOffice=True)
        record.update(typeDetails={entry['key']: True}, DNS=True)
        self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',
                              (json.dumps(record), record['id']))
        self.database.commit()
        revision = self.reserve(record['id'])
        self.reservations.save(self.database, self.owner, record['id'], revision, dict(record, notes='New note'))
        record = reconstruct_inventory(self.database)['devices'][0]
        self.assertTrue(record['DNS'])
        self.assertTrue(record['typeDetails'][entry['key']])
        save_inventory_setting(self.database, self.owner, 'installedSoftware',
                               [archived, dict(key='another', label='Another title')])
        self.reject_unchanged(ReviewedInventoryConflict, save_inventory_setting, self.database, self.owner,
                              'installedSoftware', [])
        self.assertEqual(employee_installed_software(self.database, record), ['Fictional archive', 'Microsoft Office'])
        self.assertIn(entry, ticket_software_choices(self.database, record['id']))
        revision = self.reserve(record['id'])
        self.reservations.save(self.database, self.owner, record['id'], revision, dict(record, typeDetails={}, DNS=False))
        self.reject_unchanged(ReviewedInventoryConflict, self.reservations.save, self.database, self.owner,
                              record['id'], self.reserve(record['id']), record)

    def test_recorded_only_ticket_software_names_preserve_keys_and_visibility(self):
        record = self.device('historical-software')
        record['typeDetails'] = {'catalogSoftware_microsoft_sql_server': True,
                                 'catalogSoftware_retired_sql_tool': True,
                                 'customSoftware_random_a123': True, 'MicrosoftOffice': True}
        self.database.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',
                              (json.dumps(record), record['id']))
        self.database.commit()
        before = list(self.database.iterdump())
        self.assertEqual(dict((item['key'], item['label']) for item in
                              ticket_software_choices(self.database, record['id'])),
                         {'catalogSoftware_microsoft_sql_server': 'Microsoft SQL Server',
                          'catalogSoftware_retired_sql_tool': 'Retired SQL Tool',
                          'customSoftware_random_a123': 'Previously Recorded Software (Name Not Recorded)',
                          'MicrosoftOffice': 'Microsoft Office', 'other': 'Other / Not Listed'})
        self.assertEqual(employee_installed_software(self.database, record),
                         ['Microsoft Office', 'Microsoft SQL Server'])
        self.assertEqual(list(self.database.iterdump()), before)

    def test_optional_physical_hardware_preserves_history_and_rejects_invalid_saves(self):
        from backend.device_hardware import HARDWARE_CHOICES, HARDWARE_NUMBERS, POWER_INPUTS_BY_TYPE, validate_device_hardware
        with self.database:
            seed_device_types(self.database)
        fields = [*HARDWARE_CHOICES.items(), *(('powerInput', item) for item in POWER_INPUTS_BY_TYPE.items())]
        for key, (kind, choices) in fields:
            subtype = {'scannerType': 'Handheld'} if key == 'scannerConnectionMethod' else {}
            mount = 'Unknown' if kind in PROFILES or kind == 'IP Phone' else 'On A Desk'
            for index, value in enumerate(choices):
                placement = 'Not Applicable' if subtype or value in ('Handheld', 'Mobile') else mount
                record = self.device(f'{kind}-{key}-{index}', type=kind, mountType=placement,
                                     typeDetails={key:value, 'custom':'Retain', **subtype})
                self.assertEqual(record['typeDetails'][key], value)
            for value in ('', None, True, 'Unexpected'):
                self.reject_unchanged(ValueError, self.device, 'invalid-'+key, type=kind, mountType=mount, typeDetails={key:value, **subtype})
            self.reject_unchanged(ValueError, self.device, 'unsupported-'+key, type='Desktop', typeDetails={key:choices[0]})
            old = dict(type=kind, typeDetails={key:'Historical custom value'})
            validate_device_hardware(dict(old, notes='Unrelated edit'), old)
        for key, (kind, whole) in HARDWARE_NUMBERS.items():
            for index, value in enumerate(('12', 12, '12.5') if not whole else ('12', 12)):
                record = self.device(f'{key}-{index}', type=kind, typeDetails={key:value})
                revision = self.reserve(record['id'])
                self.reservations.save(self.database,self.owner,record['id'],revision,dict(record,typeDetails={}))
                self.assertEqual(next(d for d in reconstruct_inventory(self.database)['devices'] if d['id']==record['id'])['typeDetails'],{})
            for value in (0,-1,True,None,'', 'invalid','NaN','Infinity', *([1.5,9007199254740992] if whole else [])):
                self.reject_unchanged(ValueError,self.device,'bad-'+key,type=kind,typeDetails={key:value})
        for kind in ('Switch','Layer 3 Switch','Router','Firewall'):
            for value in (0,True,1.5,'0','1.5','１２','-2','1e2',9007199254740992):
                self.reject_unchanged(ValueError,self.device,'invalid-port',type=kind,typeDetails={'portCount':value})
            self.device('ports-'+kind,type=kind,typeDetails={'portCount':'10'})
        self.device('sas-nas',type='NAS',typeDetails={'storageType':'SAS HDD'})
        self.reject_unchanged(ValueError,self.device,'structured-nas',type='NAS',typeDetails={'bootStorage':{'source':'independent'}})

    def test_switch_poe_saves_validation_permissions_and_audit_boundary(self):
        from backend.audit_events import safe_device_differences
        from backend.device_saves import validate_device_poe
        for kind in ('Switch', 'Layer 3 Switch', 'Router', 'Firewall'):
            for index, details in enumerate(({}, {'poeSupport': 'all'}, {'poeSupport': 'none'},
                    {'poeSupport': 'some'}, {'portCount': '10', 'poeSupport': 'some', 'poePortCount': 3})):
                identity = f'{kind}-{index}'
                record = self.device(identity, type=kind, typeDetails=dict(details, legacyNote='Retain'))
                self.assertEqual(record['typeDetails'], dict(details, legacyNote='Retain'))
                revision = self.reserve(identity)
                self.reject_unchanged(PermissionError, self.reservations.save, self.database, 2,
                                      identity, revision, dict(record, typeDetails={'poeSupport': 'all'}))
                self.reservations.save(self.database, self.owner, identity, revision, dict(record, notes='Changed'))
        blank = self.device('blank-poe', type='Switch', typeDetails={'portCount': '24'})
        blank_revision = self.reserve('blank-poe')
        for details in ({'portCount': '24', 'poeSupport': None},
                        {'portCount': '24', 'poePortCount': None}):
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                  'blank-poe', blank_revision, dict(blank, typeDetails=details))
        original = self.device('poe', type='Switch', typeDetails={'portCount': '24', 'poeSupport': 'some', 'poePortCount': 8})
        revision = self.reserve('poe')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'poe', revision, dict(original, type='Desktop'))
        invalid = [{'poeSupport': 'unexpected'}, {'poeSupport': ''}, {'poeSupport': 'all', 'poePortCount': 8},
                   {'poeSupport': 'none', 'poePortCount': 0}]
        invalid += [dict(portCount='24', poeSupport='some', poePortCount=count)
                    for count in (0, -1, 1.5, 8.0, True, '8', 24, 25, 9007199254740992)]
        invalid += [dict(portCount=total, poeSupport='some', poePortCount=8)
                    for total in ('', None, '7', '8', 8.5, True, 'not recorded')]
        for details in invalid:
            with self.subTest(details=details):
                self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                      'poe', revision, dict(original, typeDetails=details))
                self.reject_unchanged(ValueError, self.device, 'invalid', type='Switch', typeDetails=details)
        self.reject_unchanged(ValueError, self.device, 'unrelated', type='Desktop', typeDetails={'poeSupport': 'all'})
        # Unchanged historical values are preserved on ordinary edits, not silently repaired.
        legacy = dict(original, typeDetails={'portCount': '10', 'poeSupport': 'legacy', 'poePortCount': -1})
        validate_device_poe(dict(legacy, notes='Changed'), legacy)
        self.assertEqual(safe_device_differences(original, dict(original, typeDetails={'poeSupport': 'none'})), {})
        self.reservations.save(self.database, self.owner, 'poe', revision,
                             dict(original, typeDetails={'portCount': '24', 'poeSupport': 'none'}))
        self.assertEqual(next(d for d in reconstruct_inventory(self.database)['devices'] if d['id']=='poe')
                         ['typeDetails'], {'portCount': '24', 'poeSupport': 'none'})

    def test_physical_network_poe_virtual_exclusions_and_type_changes(self):
        self.device('poe-host', type='Server - Physical',
                    typeDetails={'serverService_Hypervisor': True, 'hypervisorProduct': 'KVM'})
        for kind in ('Router', 'Firewall'):
            physical = self.device('physical-'+kind, type=kind,
                typeDetails={'portCount': 10, 'poeSupport': 'some', 'poePortCount': 3, 'legacyNote': 'Retain'})
            revision = self.reserve(physical['id'])
            for change in ({'poeSupport': 'invalid'}, {'poePortCount': 0}, {'poePortCount': -1},
                           {'poePortCount': 1.5}, {'poePortCount': True}, {'poePortCount': '3'},
                           {'poePortCount': 9007199254740992}, {'poePortCount': 10},
                           {'portCount': 3}, {'portCount': ''}, {'poeSupport': 'all'}):
                details = dict(physical['typeDetails'], **change)
                self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                      physical['id'], revision, dict(physical, typeDetails=details))
                self.reject_unchanged(ValueError, self.device, 'invalid-'+kind, type=kind, typeDetails=details)
            copy = dict(physical, id='copy-'+kind, name='Copy '+kind)
            create_device(self.database, self.owner, copy)
            self.assertEqual(next(d for d in reconstruct_inventory(self.database)['devices']
                                  if d['id']==copy['id'])['typeDetails'], physical['typeDetails'])
            vm = self.device('virtual-'+kind, type=kind, isVirtual=True, status='Powered Off',
                             virtualHostId='poe-host', virtualPlatform='KVM', mountType='Not Applicable',
                             typeDetails={'legacyNote': 'Retain virtual data'})
            vm_revision = self.reserve(vm['id'])
            for details in ({'poeSupport': 'all'}, {'poeSupport': 'none'}, {'poeSupport': 'some'},
                            {'portCount': '8', 'poeSupport': 'some', 'poePortCount': 2}):
                self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                      vm['id'], vm_revision, dict(vm, typeDetails=details))
                self.reject_unchanged(ValueError, create_device, self.database, self.owner,
                                      dict(vm, id='invalid-vm-'+kind, name='Invalid virtual '+kind, typeDetails=details))
            if kind == 'Firewall':
                self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                      vm['id'], vm_revision, dict(vm, typeDetails={'portCount': '8'}))
            self.reservations.save(self.database, self.owner, vm['id'], vm_revision, dict(vm, notes='Unrelated edit'))
        record = self.device('type-change-poe', type='Switch',
                             typeDetails={'portCount': '24', 'poeSupport': 'some', 'poePortCount': 8})
        for kind in ('Layer 3 Switch', 'Router', 'Firewall'):
            revision = self.reserve(record['id'])
            record = dict(record, type=kind)
            self.reservations.save(self.database, self.owner, record['id'], revision, record)
        revision = self.reserve(record['id'])
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              record['id'], revision, dict(record, type='Desktop'))
        self.reservations.save(self.database, self.owner, record['id'], revision,
                             dict(record, type='Desktop', typeDetails={'legacyNote': 'Retained after type change'}))

    def test_reserved_edit_and_deletion(self):
        record = self.device()
        # Wrong owners, expired forms and stale revisions cannot replace a saved Device.
        for options in [dict(account=2), dict(expiry=0), dict(base_revision=99)]:
            revision = self.reserve('desktop', **options)
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                  'desktop', revision, dict(record, name='Rejected'))
        revision = self.reserve('desktop')
        self.reject_unchanged(PermissionError, self.reservations.save, self.database, 2, 'desktop', revision, record)
        self.assertEqual(self.reservations.save(self.database, self.owner, 'desktop', revision,
                         dict(record, name='Renamed desktop', notes='Changed note')), revision + 1)
        saved = reconstruct_inventory(self.database)['devices'][0]
        self.assertEqual((saved['name'], saved['notes']), ('Renamed desktop', 'Changed note'))
        self.assertIsNone(self.database.execute('SELECT 1 FROM device_edit_reservations').fetchone())
        self.reject_unchanged(ValueError, create_device, self.database, self.owner, saved)
        revision = self.reserve('desktop')
        self.assertTrue(self.reservations.delete(self.database, self.owner, 'desktop', revision))
        self.assertEqual(reconstruct_inventory(self.database)['devices'], [])

    def test_exact_reservation_ownership_session_expiry_and_restart(self):
        from backend.device_edit_reservations import (StaleDeviceReservation, start_device_reservation,
                                                       cancel_device_reservation)
        from backend.device_saves import save_reserved_device, delete_reserved_device
        from backend.sessions import login_session, logout_session
        record=self.device('ownership')
        secret,=self.database.execute("SELECT mfa_secret FROM accounts WHERE id=?",(self.owner,)).fetchone()
        second=login_session(self.database,'owner','Fictional password',mfa_code=code_at(secret,time.time()))
        self.assertTrue(second)
        def start(session):
            return start_device_reservation(self.database,self.owner,session,'ownership')
        def row():
            return self.database.execute("SELECT * FROM device_edit_reservations WHERE device_id='ownership'").fetchone()
        before=int(time.time());first=start(self.token);newer=start(second)
        self.assertGreaterEqual(newer['expiresAt'],before+300)
        self.assertLessEqual(newer['expiresAt'],int(time.time())+300)
        self.assertEqual(first['revision'],newer['revision'])
        self.assertNotEqual(first['reservationId'],newer['reservationId'])
        self.assertNotIn(newer['reservationId'],str(row()))
        current=row()
        for token,grant in ((self.token,first),(self.token,newer),(second,first)):
            self.assertEqual(cancel_device_reservation(self.database,self.owner,token,'ownership',grant['reservationId']),
                             {'status':'not_current'})
            self.reject_unchanged(StaleDeviceReservation,save_reserved_device,self.database,self.owner,
                'ownership',0,dict(record,name='Stale'),session_token=token,reservation_id=grant['reservationId'])
            self.reject_unchanged(StaleDeviceReservation,delete_reserved_device,self.database,self.owner,
                'ownership',0,session_token=token,reservation_id=grant['reservationId'])
            self.assertEqual(row(),current)
        for malformed in ('short',newer['reservationId']+'\x00',newer['reservationId']+'\x00suffix'):
            self.reject_unchanged(ValueError,save_reserved_device,self.database,self.owner,'ownership',0,
                                  record,session_token=second,reservation_id=malformed)
            self.reject_unchanged(ValueError,delete_reserved_device,self.database,self.owner,'ownership',0,
                                  session_token=second,reservation_id=malformed)
            self.reject_unchanged(ValueError,cancel_device_reservation,self.database,self.owner,second,
                                  'ownership',malformed)
            self.assertEqual(row(),current)
        self.assertEqual(save_reserved_device(self.database,self.owner,'ownership',0,dict(record,name='Current'),
                         session_token=second,reservation_id=newer['reservationId']),1)
        self.assertIsNone(row())
        third=start(second)
        self.assertEqual(third['revision'],1)
        with patch('backend.device_edit_reservations.RESERVATION_KEY',b'x'*32):
            self.reject_unchanged(StaleDeviceReservation,delete_reserved_device,self.database,self.owner,
                'ownership',1,session_token=second,reservation_id=third['reservationId'])
            self.assertEqual(cancel_device_reservation(self.database,self.owner,second,'ownership',third['reservationId']),
                             {'status':'not_current'})
        logout_session(self.database,second)
        self.reject_unchanged(PermissionError,cancel_device_reservation,self.database,self.owner,second,
                              'ownership',third['reservationId'])
        with patch('backend.device_edit_reservations.time.time',return_value=third['expiresAt']):
            self.assertEqual(cancel_device_reservation(self.database,self.owner,self.token,'ownership',third['reservationId']),
                             {'status':'not_current'})
            fourth=start(self.token)
            self.assertEqual(fourth['expiresAt'],third['expiresAt']+300)
        self.assertTrue(delete_reserved_device(self.database,self.owner,'ownership',1,
                        session_token=self.token,reservation_id=fourth['reservationId']))
        self.assertIsNone(row())

    def test_migrated_reservation_has_no_issued_proof_and_keeps_expiry(self):
        from backend import schema
        from backend.device_edit_reservations import (start_device_reservation,cancel_device_reservation,
                                                       StaleDeviceReservation)
        from backend.device_saves import save_reserved_device,delete_reserved_device
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('PRAGMA foreign_keys=ON')
        with patch.object(schema,'SCHEMA_VERSION',37):
            initialise_database(db)
        enable_inventory_features(db)
        owner,secret=bootstrap_first_admin(db,'migration-owner','Fictional password')
        confirm_admin_mfa(db,owner,code_at(secret,time.time()))
        token=login_session(db,'migration-owner','Fictional password',mfa_code=code_at(secret,time.time()))
        record=dict(id='migrated-device',name='Fictional migrated Device',type='Desktop',status='Active',
                    mountType='On A Desk',location='Office',primaryIp='',typeDetails={})
        create_device(db,owner,record)
        expiry=int(time.time())+240
        db.execute("INSERT INTO device_edit_reservations VALUES(?,?,?,?)",(record['id'],owner,expiry,0))
        db.commit()
        initialise_database(db)
        row=db.execute('SELECT * FROM device_edit_reservations').fetchone()
        self.assertEqual(row[:4],(record['id'],owner,expiry,0))
        # The upgrade ends the older session without releasing its reservation.
        with self.assertRaises(PermissionError):
            cancel_device_reservation(db,owner,token,record['id'],row[4])
        token=login_session(db,'migration-owner','Fictional password',mfa_code=code_at(secret,time.time()))
        before=list(db.iterdump())
        # Even revealing the stored verifier would not make it an issued raw proof.
        self.assertEqual(cancel_device_reservation(db,owner,token,record['id'],row[4]),{'status':'not_current'})
        for write,args in ((save_reserved_device,(record,)),(delete_reserved_device,())):
            with self.assertRaises(StaleDeviceReservation):
                write(db,owner,record['id'],0,*args,session_token=token,reservation_id=row[4])
            self.assertEqual(list(db.iterdump()),before)
        initialise_database(db)
        self.assertEqual(db.execute('SELECT * FROM device_edit_reservations').fetchone(),row)
        grant=start_device_reservation(db,owner,token,record['id'])
        self.assertNotEqual(grant['reservationId'],row[4])
        self.assertEqual(grant['revision'],0)
        self.assertEqual(cancel_device_reservation(db,owner,token,record['id'],row[4]),{'status':'not_current'})
        self.assertEqual(cancel_device_reservation(db,owner,token,record['id'],grant['reservationId']),{'status':'released'})
        self.assertIsNone(db.execute('SELECT 1 FROM device_edit_reservations').fetchone())

    def test_same_account_acquisition_does_not_rebase_stale_review(self):
        from backend.device_edit_reservations import start_device_reservation, cancel_device_reservation
        from backend.device_saves import save_reserved_device
        record=self.device('stale-base')
        old=start_device_reservation(self.database,self.owner,self.token,'stale-base')
        # Simulate a saved revision change independently of this original review.
        self.database.execute("UPDATE inventory_devices SET revision=revision+1 WHERE id='stale-base'")
        self.database.commit()
        newer=start_device_reservation(self.database,self.owner,self.token,'stale-base')
        self.assertNotEqual(old['reservationId'],newer['reservationId'])
        self.assertEqual(newer['revision'],old['revision'])
        for attempted in (old['revision'],old['revision']+1):
            self.reject_unchanged(ValueError,save_reserved_device,self.database,self.owner,'stale-base',attempted,
                                  record,session_token=self.token,reservation_id=newer['reservationId'])
        self.assertEqual(cancel_device_reservation(self.database,self.owner,self.token,'stale-base',newer['reservationId']),
                         {'status':'released'})
        reviewed=start_device_reservation(self.database,self.owner,self.token,'stale-base')
        self.assertEqual(reviewed['revision'],old['revision']+1)
        self.assertEqual(save_reserved_device(self.database,self.owner,'stale-base',reviewed['revision'],record,
                         session_token=self.token,reservation_id=reviewed['reservationId']),reviewed['revision']+1)

    def test_restored_database_does_not_revive_previous_process_proof(self):
        import json, subprocess, sys, tempfile
        from backend.device_edit_reservations import start_device_reservation, cancel_device_reservation
        self.device('process-proof')
        original=start_device_reservation(self.database,self.owner,self.token,'process-proof')
        facts=self.database.execute("SELECT * FROM device_edit_reservations").fetchall()
        with tempfile.TemporaryDirectory() as folder:
            path=folder+'/restored.sqlite3'
            with sqlite3.connect(path) as restored:
                self.database.backup(restored)
            script='''
import json,sqlite3,sys
from backend.device_edit_reservations import cancel_device_reservation
from backend.schema import initialise_database
values=json.load(sys.stdin)
with sqlite3.connect(values["path"]) as db:
    db.execute("PRAGMA foreign_keys=ON")
    initialise_database(db)
    result=cancel_device_reservation(db,values["account"],values["session"],"process-proof",values["identity"])
    print(json.dumps(result))
'''
            result=subprocess.run([sys.executable,'-c',script],
                input=json.dumps(dict(path=path,account=self.owner,session=self.token,identity=original['reservationId'])),
                text=True,capture_output=True,check=True)
            self.assertEqual(json.loads(result.stdout),{'status':'not_current'})
            with sqlite3.connect(path) as restored:
                self.assertEqual(restored.execute("SELECT * FROM device_edit_reservations").fetchall(),facts)
        self.assertEqual(cancel_device_reservation(self.database,self.owner,self.token,'process-proof',original['reservationId']),
                         {'status':'released'})

    def test_edit_session_revoked_while_waiting_for_writer_lock(self):
        import tempfile, threading
        from backend.device_edit_reservations import start_device_reservation
        from backend.device_saves import save_reserved_device
        from backend.sessions import logout_session
        record=self.device('wait-lock')
        grant=start_device_reservation(self.database,self.owner,self.token,'wait-lock')
        with tempfile.TemporaryDirectory() as folder:
            path=folder+'/fixture.sqlite3'
            first=sqlite3.connect(path);self.addCleanup(first.close)
            self.database.backup(first)
            first.execute('BEGIN IMMEDIATE')
            entered=threading.Event();outcome=[]
            def attempt():
                with sqlite3.connect(path,timeout=5) as second:
                    second.set_trace_callback(lambda statement: entered.set() if statement=="BEGIN IMMEDIATE" else None)
                    try:
                        save_reserved_device(second,self.owner,'wait-lock',0,dict(record,name='Rejected'),
                                             session_token=self.token,reservation_id=grant['reservationId'])
                    except Exception as error:
                        outcome.append(error)
            worker=threading.Thread(target=attempt)
            worker.start()
            self.assertTrue(entered.wait(2))
            logout_session(first,self.token)
            worker.join(6)
            self.assertFalse(worker.is_alive())
            self.assertEqual(len(outcome),1)
            self.assertIsInstance(outcome[0],PermissionError)
            self.assertEqual(first.execute("SELECT name,revision FROM inventory_devices WHERE id='wait-lock'").fetchone(),
                             ('wait-lock',0))
            self.assertEqual(first.execute("SELECT * FROM device_edit_reservations").fetchall(),
                             self.database.execute("SELECT * FROM device_edit_reservations").fetchall())
            first.close()

    def test_dhcp_assignment_preserves_addresses_and_permissions(self):
        network = dict(id='network', name='Office LAN', kind='network', purpose='LAN',
                       cidr='10.64.0.0/24', gateway='10.64.0.1', gatewayState='configured')
        change_ipam_subnet_and_vlan_records(self.database, self.owner,
            [dict(collection='subnets', id='network', record=network, expected=None)], expected_vlans=[])
        record = self.device(primaryIp='10.64.0.20', ipReserved=True)
        revision = self.reserve('desktop')
        cleared = dict(record, primaryIp='', ipReserved=False)
        dynamic = dict(cleared, dhcpAssigned=True, dhcpSubnetId='network')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'desktop', revision, dynamic)
        self.reservations.save(self.database, self.owner, 'desktop', revision, cleared)
        revision = self.reserve('desktop')
        for section in ('IPAM', 'Racks'):
            self.reject_unchanged(PermissionError, self.reservations.save, self.database, self.owner,
                                  'desktop', revision, dynamic, section=section)
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'desktop', revision, dict(dynamic, dhcpAssigned='true'))
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'desktop', revision, dict(dynamic, dhcpSubnetId='missing'))
        self.reservations.save(self.database, self.owner, 'desktop', revision, dynamic)
        state = reconstruct_inventory(self.database)
        self.assertIs(state['devices'][0]['dhcpAssigned'], True)
        self.assertEqual(state['devices'][0]['dhcpSubnetId'], 'network')
        self.assertEqual(state['devices'][0]['primaryIp'], '')
        self.assertEqual(state['ipAllocations']['10.64.0.20']['status'], 'Available')
        self.assertFalse(state['ipAllocations']['10.64.0.20'].get('deviceId'))
        allocations = state['ipAllocations']
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='ipam'")
        self.database.commit()
        self.device('unlinked', dhcpAssigned=True)
        revision = self.reserve('desktop')
        self.reject_unchanged(PermissionError, self.reservations.save, self.database, self.owner,
                              'desktop', revision, cleared)
        saved = dict(state['devices'][0], notes='Preserve the hidden network')
        self.reservations.save(self.database, self.owner, 'desktop', revision, saved)
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['dhcpSubnetId'], 'network')
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='ipam'")
        self.database.commit()
        revision = self.reserve('desktop')
        self.reservations.save(self.database, self.owner, 'desktop', revision, cleared)
        state = reconstruct_inventory(self.database)
        self.assertNotIn('dhcpAssigned', state['devices'][0])
        self.assertNotIn('dhcpSubnetId', state['devices'][0])
        self.assertEqual(state['ipAllocations'], allocations)
        self.assertTrue(next(d for d in state['devices'] if d['id']=='unlinked')['dhcpAssigned'])

    def test_ip_device_types_and_existing_catalogues(self):
        from backend.equipment_lifecycle import lifecycle_types
        from backend.normalisation_pipeline import PUBLISHED_DEFAULTS

        seed_device_types(self.database)
        before = list(self.database.iterdump())
        seed_device_types(self.database)
        self.assertEqual(before, list(self.database.iterdump()))
        for name in ('IP Phone', 'IP Camera'):
            self.assertNotIn(name, PUBLISHED_DEFAULTS['deviceTypes'])
            self.assertEqual(reconstruct_inventory(self.database)['deviceTypes'].count(name), 1)
            self.assertIsNone(next(row['years'] for row in lifecycle_types(self.database) if row['name'] == name))
        self.database.commit()
        self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                              'type', 'rename', 'IP Phone', 'Office Handset', [])
        change_device_catalogue(self.database, self.owner, 'type', 'add', '', 'Handset', [])
        change_device_catalogue(self.database, self.owner, 'type', 'rename', 'Handset', 'Office Handset', [])
        change_device_catalogue(self.database, self.owner, 'type', 'archive', 'IP Camera', '', [])
        seed_device_types(self.database)
        types = {row['name']: row for row in lifecycle_types(self.database)}
        self.assertIn('Office Handset', types)
        self.assertIn('IP Phone', types)
        self.assertNotIn('Handset', types)
        self.assertTrue(types['IP Camera']['archived'])
        self.reject_unchanged(ValueError, self.device, 'archived', type='IP Camera', mountType='On A Desk')

    def test_ip_catalogue_preserves_case_and_custom_settings(self):
        self.database.execute("INSERT INTO inventory_settings VALUES('deviceTypes', ?)",
                              (json.dumps(['Phone System', 'ip phone', 'Custom']),))
        self.database.execute("INSERT INTO equipment_lifecycle_types(name,years,archived) VALUES('ip phone',8,1)")
        seed_device_types(self.database)
        self.assertEqual(reconstruct_inventory(self.database)['deviceTypes'],
                         ['Phone System', 'ip phone', 'Custom', 'IP Camera', *PROFILES])
        self.assertEqual(self.database.execute(
            "SELECT name,years,archived FROM equipment_lifecycle_types WHERE lower(name)='ip phone'"
        ).fetchall(), [('ip phone', 8, 1)])

    def test_registered_and_manual_lifespans_are_independent(self):
        from backend.device_catalogue import seed_device_types, change_device_catalogue
        from backend.device_types import PROFILES
        from backend.equipment_lifecycle import read_lifecycle_settings, save_lifecycle_settings
        for name in ('NVR', 'nVr', 'Server', 'Workstation PC'):
            self.database.execute('INSERT INTO equipment_lifecycle_types(name) VALUES(?)', (name,))
        self.database.execute("INSERT INTO inventory_settings VALUES('deviceTypes',?)",
                              (json.dumps(['NVR', 'nVr', 'Server', 'Workstation PC']),))
        seed_device_types(self.database)
        self.database.commit()
        key = '__caffoot_builtin_nvr__'
        settings = read_lifecycle_settings(self.database, self.owner)
        years = {key: 6, 'NVR': 3, 'nVr': 4}
        settings['types'] = [dict(name=row['name'], years=years.get(row['name'], row['years']))
                             for row in settings['types']]
        save_lifecycle_settings(self.database, self.owner, self.token, settings)
        change_device_catalogue(self.database, self.owner, 'type', 'archive', 'NVR', '', [])
        self.reject_unchanged(ValueError, self.device, 'forged', type='nvr')
        for index, name in enumerate((key, 'nVr')):
            self.device(str(index), type=name, mountType='On A Desk')
        types = {row['name']: row for row in read_lifecycle_settings(self.database, self.owner)['types']}
        self.assertEqual(types[key]['label'], 'NVR')
        for name in ('NVR', 'nVr', 'Server', 'Workstation PC'):
            self.assertEqual(types[name]['label'], name + ' (Manually Added)')
        for name, value in years.items():
            self.assertEqual(types[name]['years'], value)
            self.assertEqual(types[name]['archived'], name == 'NVR')
        for name in PROFILES.keys() - {key}:
            self.assertIsNone(types[name]['years'])

    def test_management_uses_origin_and_keeps_archive_separate(self):
        from backend.equipment_lifecycle import device_type_availability, lifecycle_types
        seed_device_types(self.database)
        self.database.commit()
        names = reconstruct_inventory(self.database)['deviceTypes']
        self.assertEqual(len(set(names)), 31)
        actions = device_type_availability(self.database)['actions']
        self.assertNotIn('Server - Virtual', [row['name'] for row in lifecycle_types(self.database)])
        for name in names:
            with self.subTest(name=name):
                self.assertFalse(actions[name]['canRenameOrDelete'])
                for operation in ('rename', 'delete'):
                    self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                                          'type', operation, name, 'Other Type', [])
                self.reject_unchanged(PermissionError, change_device_catalogue, self.database, 2,
                                      'type', 'archive', name, '', [])
                for operation in ('archive', 'unarchive'):
                    args = (self.database, self.owner, 'type', operation, name, '', [])
                    if name in ('Unknown', 'Server - Virtual'):
                        self.assertFalse(actions[name]['canArchive'])
                        self.reject_unchanged(ValueError, change_device_catalogue, *args)
                    else:
                        self.assertTrue(actions[name]['canArchive'])
                        change_device_catalogue(*args)
                        self.assertEqual(name in device_type_availability(self.database)['archived'],
                                         operation == 'archive')
        self.reject_unchanged(ValueError, save_inventory_setting, self.database, self.owner,
                              'deviceTypes', names[:-1])
        for key, profile in PROFILES.items():
            self.reject_unchanged(ValueError, self.device, 'history',
                                  previousTypeDetails=[{'type': key.upper(), 'details': {}}])
            for name in (key.upper(), profile['label'].swapcase()):
                self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                                      'type', 'add', '', name, [])

    def test_manual_type_reservations_rename_and_delete(self):
        change_device_catalogue(self.database, self.owner, 'type', 'add', '', 'Recorder', [])
        self.device('manual', type='Recorder')
        self.reserve('manual')
        for operation in ('rename', 'delete', 'archive'):
            self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                                  'type', operation, 'Recorder', 'Old Recorder', ['manual'])
        with self.database:
            self.database.execute("DELETE FROM device_edit_reservations")
        for operation in ('archive', 'unarchive', 'rename'):
            change_device_catalogue(self.database, self.owner, 'type', operation, 'Recorder', 'Old Recorder', ['manual'])
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['type'], 'Old Recorder')
        change_device_catalogue(self.database, self.owner, 'type', 'delete', 'Old Recorder', '', ['manual'])
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['type'], 'Unknown')
        self.assertNotIn('Old Recorder', reconstruct_inventory(self.database)['deviceTypes'])

    def test_simple_raid_levels_round_trip_without_inferred_storage(self):
        seed_device_types(self.database)
        self.database.commit()
        for kind in ('NAS', '__caffoot_builtin_drive_array__', '__caffoot_builtin_nvr__'):
            for level in ('RAID 50', 'RAID 60'):
                details = {'raid': level}
                record = self.device(kind + level, type=kind, typeDetails=details)
                self.assertEqual(record['typeDetails'], details)
                revision = self.reserve(record['id'])
                self.reservations.save(self.database, self.owner, record['id'], revision,
                                       dict(record, notes='Unrelated edit'))
                self.assertEqual(next(d['typeDetails'] for d in reconstruct_inventory(self.database)['devices']
                                      if d['id'] == record['id']), details)

    def test_physical_profiles_and_incompatible_fields(self):
        seed_device_types(self.database)
        self.database.commit()
        keys = {value['label']: key for key, value in PROFILES.items()}
        for key, profile in PROFILES.items():
            self.reject_unchanged(ValueError, self.device, 'virtual', type=key, isVirtual=True,
                                  mountType='Unknown')
            self.reject_unchanged(ValueError, self.device, 'wrong', type=key, mountType='Mobile')
            for mount in profile['placements']:
                if mount != 'Rack Mounted':
                    self.device(key + mount, type=key, mountType=mount)
        for label, details in (
                ('Drive Array', dict(installedDriveCount=4, driveBayCount=3)),
                ('Drive Array', dict(storageConnectionMethods=['SAS', 'SAS'])),
                ('Drive Array', dict(storageConnectionMethods=['USB'])),
                ('Drive Array', dict(controllerCount=0)), ('Drive Array', dict(installedDriveCount=-1)),
                ('Drive Array', dict(raid='RAID 70')), ('Tape Drive', dict(tapeSlotCount=5)),
                ('PoE Injector', dict(powerInputCount=0)), ('PoE Injector', dict(poeChannelCount=1.5)),
                ('NVR', dict(cameraChannelCount=9007199254740992)),
                ('NVR', dict(portCount=8, poeSupport='some', poePortCount=8)),
                ('Modem', dict(modemType='Dial-up')), ('Wireless Bridge', dict(powerInput='Battery')),
                ('Environmental Sensor', dict(sensorType='Noise')), ('Printer', dict(printerType='Laser')),
                ('Scanner', dict(scannerType='Handheld', scannerDocumentSize='A4')),
                ('Scanner', dict(scannerType='Portable', scannerConnectionMethod='Serial'))):
            with self.subTest(label=label, details=details):
                self.reject_unchanged(ValueError, self.device, 'invalid', type=keys.get(label, label),
                                      mountType='Unknown' if label != 'Scanner' else 'On A Desk', typeDetails=details)
        for label in ('NVR', 'Modem', 'Tape Drive'):
            self.device(label, type=label, mountType='Unknown')
            self.reject_unchanged(ValueError, self.device, 'manual', type=label,
                                  mountType='On A Desk', typeDetails={'cameraChannelCount': 4})

    def test_physical_ip_device_choices_and_historical_values(self):
        for placement, camera in zip(('On A Desk', 'Ceiling Mounted', 'Wall Mounted', 'Pole Mounted'),
                                     ('Bullet Camera', 'Dome Camera', 'Turret Camera', 'PTZ Camera')):
            self.device(camera, type='IP Camera', mountType=placement,
                        typeDetails=dict(cameraType=camera, powerInput='PoE+'))
        for kind in ('IP Phone', 'IP Camera'):
            new = self.device(kind, type=kind, mountType='Unknown')
            self.assertEqual(new['typeDetails'], {'ipPhoneType':'Desktop'} if kind == 'IP Phone' else {})
            for extra in (dict(mountType='Rack Mounted'), dict(mountType='Shelf Mounted'),
                          dict(rackId='rack'), dict(rackShelfAccessoryId='shelf'), dict(isVirtual=True),
                          dict(virtualHostId='host'), dict(typeDetails={'powerInput': 'Solar'})):
                self.reject_unchanged(ValueError, self.device, 'invalid', type=kind,
                                      **dict({'mountType': 'Unknown'}, **extra))
        for kind, details in [('IP Camera', {'cameraType': 'Other'}), ('IP Phone', {'cameraType': 'PTZ Camera'}),
                              ('IP Camera', {'powerInput': 'Battery'}), ('Access Point', {'powerInput': 'Battery'})]:
            self.reject_unchanged(ValueError, self.device, 'invalid', type=kind, mountType='On A Desk',
                                  typeDetails=details)
        for mount in ('On A Desk', 'Wall Mounted'):
            office = self.device(mount, type='IP Phone', mountType=mount, typeDetails=dict(powerInput='PoE'))
            self.assertEqual(office['typeDetails'], dict(ipPhoneType='Desktop', powerInput='PoE'))
        for details in [dict(ipPhoneType='Mobile'), dict(powerInput='Battery'), dict(ipPhoneType='Mobile', powerInput='Battery')]:
            self.reject_unchanged(ValueError, self.device, 'invalid', type='IP Phone', mountType='Unknown', typeDetails=details)
        self.device('old', type='IP Phone', mountType='Unknown')
        self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json, "
                              "'$.mountType','Mobile','$.typeDetails.powerInput','Legacy') WHERE id='old'")
        self.database.commit()
        old = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == 'old')
        revision = self.reserve('old')
        self.reservations.save(self.database, self.owner, 'old', revision, dict(old, notes='Kept'))
        saved = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == 'old')
        self.assertEqual(saved, dict(old, notes='Kept'))

    def test_historical_phone_classification_and_battery_survive_edits(self):
        for key, classification, mount in [('mobile', 'Mobile', 'Not Applicable'), ('unclassified', None, 'Mobile'),
                                           ('desk', 'Desktop', 'Wall Mounted')]:
            self.device(key, type='IP Phone', mountType='Unknown')
            details = {'powerInput': 'Battery'}
            if classification:
                details['ipPhoneType'] = classification
            with self.database:
                self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json,"
                                      "'$.typeDetails',json(?),'$.mountType',?) WHERE id=?", (json.dumps(details), mount, key))
            old = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == key)
            revision = self.reserve(key)
            change = dict(old, typeDetails=dict(details, ipPhoneType='Desktop' if classification != 'Desktop' else 'Mobile'))
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner, key, revision, change)
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner, key, revision,
                                  dict(old, typeDetails=['Mobile']))
            self.reservations.save(self.database, self.owner, key, revision, dict(old, notes='Reviewed'))
            saved = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == key)
            self.assertEqual(saved, dict(old, notes='Reviewed'))

    def test_placement_counts_and_output_eligibility(self):
        from backend.device_hardware import validate_device_hardware
        from backend.device_placement import validate_new_device_placement
        from backend.network_interfaces import validate_interface_input
        from backend.device_types import PORT_GROUP_TYPES, POE_TYPES
        for kind, placement, details in [
                ('Desktop', 'Desktop', {}), ('Scanner', 'Pole Mounted', {}), ('Laptop', 'On A Desk', {}),
                ('IP Phone', 'Mobile', {}), ('IP Phone', 'On A Desk', {}),
                ('Scanner', 'Shelf Mounted', {'scannerType': 'Handheld'}),
                ('Scanner', 'Not Applicable', {'scannerType': 'Sheet-fed'}),
                ('__caffoot_builtin_modem__', 'Not Applicable', {'modemType': 'DSL'})]:
            old = dict(type=kind, mountType=placement, typeDetails=details)
            validate_new_device_placement(old, old)
            with self.assertRaises(ValueError):
                validate_new_device_placement(old)
        for kind, key, minimum in [('NAS', 'installedDriveCount', 0), ('NAS', 'driveBayCount', 1),
                                   ('UPS', 'powerOutlets', 1), ('Phone System', 'handsetCount', 0),
                                   ('Tape Drive', 'driveCount', 0)]:
            for value in (minimum - 1, True, 1.5, '1.5', '1e2', 2**53):
                old = dict(type=kind, typeDetails={key: value})
                validate_device_hardware(old, old)
                with self.assertRaises(ValueError):
                    validate_device_hardware(old)
            for value in (minimum, 5):
                validate_device_hardware(dict(type=kind, typeDetails={key: value}))
        for kind in POE_TYPES:
            validate_device_hardware(dict(type=kind, typeDetails=dict(poeSupport='all', poeBudget=12.5)))
            for value in (True, 0, -1, 'Infinity'):
                with self.assertRaises(ValueError):
                    validate_device_hardware(dict(type=kind, typeDetails=dict(poeSupport='some', poeBudget=value)))
        for kind, details in [
                ('Scanner', dict(scannerType='Flatbed with Feeder', scannerAdf='yes')),
                ('NAS', dict(driveCount=1)), ('NAS', dict(driveBayCount=1, installedDriveCount=2)),
                ('Switch', dict(management='Unmanaged', networkConnection='Ethernet')),
                ('Switch', dict(poeSupport='none', poeBudget=1)), ('Layer 3 Switch', dict(management='Managed')),
                ('Desktop', dict(networkConnection='Cellular')), ('UPS', dict(serialPort=1)),
                ('Printer', dict(powerOutlets=3)), ('Printer', dict(handsetCount=2)),
                ('Printer', dict(networkConnection='USB')),
                ('__caffoot_builtin_modem__', dict(modemType='DSL', powerInput='USB'))]:
            with self.assertRaises(ValueError):
                validate_device_hardware(dict(type=kind, typeDetails=details))
        def check(kind, *groups):
            validate_interface_input(dict(type=kind, typeDetails=dict(portCount=5)), {}, dict(
                portGroups=[dict(id='new-'+str(uuid4()), portType=label, count=n) for label, n in groups]))
        for kind in PORT_GROUP_TYPES:
            check(kind, ('RJ45', 3), ('RJ45', 4), ('FXS', 8), ('Console', 9), ('Combo', 10))
        with self.assertRaises(ValueError):
            check('Switch', ('RJ45', 8))
        with self.assertRaises(ValueError):
            check('__caffoot_builtin_drive_array__', ('SAS', 2))

    def test_mounting_values_preserve_existing_records(self):
        # New desk and standalone shelf records and all retired historical values stay intact.
        for index, mount in enumerate(('On A Desk', 'Shelf Mounted', 'Tabletop / Shelf Mounted',
                                      'Under-Desk Mounted', 'Tower / Floor Standing', 'Mobile', 'Not Applicable')):
            identity = 'mount-' + str(index)
            self.device(identity, mountType='Unknown')
            self.database.execute("UPDATE inventory_devices SET record_json=json_set(record_json, "
                                  "'$.mountType',?) WHERE id=?", (mount, identity))
            self.database.commit()
            record = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == identity)
            self.assertEqual(record['mountType'], mount)
            revision = self.reserve(identity)
            self.reservations.save(self.database, self.owner, identity, revision, dict(record, notes='Edited notes'))
            saved = next(item for item in reconstruct_inventory(self.database)['devices'] if item['id'] == identity)
            self.assertEqual(saved['mountType'], mount)
            self.assertEqual(saved['notes'], 'Edited notes')

    def test_virtual_drive_capacity_history_duplication_and_atomicity(self):
        self.device('host', type='Server - Physical',
                    typeDetails=dict(serverService_Hypervisor=True, hypervisorProduct='KVM'))
        guest = self.device('guest', type='Router', isVirtual=True, virtualHostId='host',
                            virtualPlatform='KVM', mountType='Not Applicable', status='Powered Off',
                            typeDetails=dict(vmDiskGb='0130', vmNicCount=2, vmVcpu=1, vmRamGb=4))
        revision = self.reserve('guest')
        drive_id = 'new-' + uuid4().hex
        second_id = 'new-' + uuid4().hex
        rows = [dict(id=drive_id, name='System', capacity=1.5, unit='TB'),
                dict(id=second_id, purpose='Scratch')]
        for bad in (dict(rows[0], capacity=True), dict(rows[0], capacity=float('inf')),
                    dict(rows[0], capacity=0), dict(rows[0], unit='PB'), dict(rows[0], id='forged')):
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                  'guest', revision, guest, virtual_drives=[bad])
        self.reject_unchanged(PermissionError, self.reservations.save, self.database, self.owner,
                              'guest', revision, guest, 'IPAM', virtual_drives=rows)
        record = dict(guest, typeDetails=dict(vmNicCount=2, vmVcpu=1, vmRamGb=4))
        self.reservations.save(self.database, self.owner, 'guest', revision, record, virtual_drives=rows)
        snapshot = reconstruct_inventory(self.database)
        original = active_records(snapshot, 'devices')['guest']['typeDetails']['virtualDrives']
        self.assertEqual([(item.get('capacity'), item.get('unit')) for item in original], [(1.5, 'TB'), (None, None)])
        saved = next(item for item in snapshot['devices'] if item['id'] == 'guest')
        self.assertEqual(saved['typeDetails']['vmDiskGb'], '0130')
        self.assertEqual(saved['virtualHostId'], 'host')
        self.assertEqual(saved['typeDetails']['vmNicCount'], 2)
        with sqlite3.connect(':memory:') as restored:
            self.database.backup(restored)
            initialise_database(restored)
            self.assertEqual(reconstruct_inventory(restored).batch1, snapshot.batch1)
        self.assertTrue(any('Virtual Drives' in row[0] for row in
                            self.database.execute('SELECT record_json FROM inventory_change_history')))
        duplicate = dict(saved, id='copy', name='Copy')
        self.reject_unchanged(ValueError, create_device, self.database, self.owner, duplicate, virtual_drives=original)
        create_device(self.database, self.owner, duplicate,
                      virtual_drives=[dict(row, id='new-' + uuid4().hex) for row in original])
        copies = active_records(reconstruct_inventory(self.database), 'devices')
        self.assertEqual(copies['guest']['typeDetails']['virtualDrives'], original)
        self.assertNotEqual(copies['copy']['typeDetails']['virtualDrives'][0]['id'], original[0]['id'])
        self.reject_unchanged(ValueError, create_device, self.database, self.owner,
                              dict(id='physical', name='physical', type='Desktop', location='Office', mountType='Unknown'),
                              virtual_drives=rows)
        revision = self.reserve('guest')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'guest', revision - 1, saved, virtual_drives=[])
        self.reservations.save(self.database, self.owner, 'guest', revision, saved, virtual_drives=[])
        cleared = reconstruct_inventory(self.database)
        self.assertNotIn('guest', active_records(cleared, 'devices'))
        self.assertEqual(next(d for d in cleared['devices'] if d['id']=='guest')['typeDetails']['vmDiskGb'], '0130')

    def test_host_guest_relationships(self):
        host = self.device('host', type='Server - Physical',
                           typeDetails=dict(serverService_Hypervisor=True, hypervisorProduct='KVM'))
        vm = dict(type='Server - Virtual', isVirtual=True, virtualHostId='host',
                  virtualPlatform='KVM', mountType='Not Applicable', status='Powered Off')
        guest = self.device('guest', **vm)
        # New VMs need an eligible host and an explicitly recorded power status.
        for invalid in (dict(vm, virtualHostId=''), dict(vm, virtualHostId='missing'),
                        dict(vm, status='Active'), dict(vm, virtualPlatform='Other')):
            self.reject_unchanged(ValueError, create_device, self.database, self.owner,
                                  dict({**guest, **invalid}, id='invalid', name='invalid'))
        revision = self.reserve('guest')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'guest', revision, dict(guest, virtualHostId=''))
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'guest', revision, dict(guest, status='Retired'))
        self.reservations.save(self.database, self.owner, 'guest', revision,
                             dict(guest, status='Powered On'))
        guest = dict(guest, status='Powered On')
        revision = self.reserve('host')
        for change in (dict(host, status='Retired'),
                       dict(host, typeDetails=dict(serverService_Hypervisor=False))):
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                  'host', revision, change)
        self.reject_unchanged(ValueError, self.reservations.delete, self.database, self.owner,
                              'host', revision)
        # Existing resolutions can only migrate, not unassign or retire.
        for action in ('unassign', 'retire'):
            related = [dict(deviceId='guest', revision=1, record=dict(
                guest, virtualHostId='', previousVirtualHosts=[dict(hostId='host', action=action)]))]
            self.reject_unchanged(ValueError, self.reservations.delete, self.database, self.owner,
                                  'host', revision, related_devices=related)
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                  'host', revision, dict(host, status='Retired'), related_devices=related)
        self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                              'type', 'rename', 'Server - Physical', 'Former Server', ['host'])
        second = self.device('second', **vm)
        destination = self.device('destination', type='Server - Physical',
                                  typeDetails=dict(serverService_Hypervisor=True, hypervisorProduct='Proxmox VE'))
        # Simulate an existing historical record without creating a new orphan through the API.
        import json
        legacy = dict(guest, id='legacy', name='legacy', virtualHostId='missing', status='Active')
        self.database.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
                              ('legacy', 'legacy', json.dumps(legacy), 99))
        self.database.commit()
        legacy_revision = self.reserve('legacy')
        self.reservations.save(self.database, self.owner, 'legacy', legacy_revision,
                             dict(legacy, notes='Historical edit'))
        decision = dict(guest, virtualHostId='destination', virtualPlatform='Proxmox VE',
                        previousVirtualHosts=[dict(hostId='host', action='host:destination')],
                        previousVirtualPlatforms=[dict(hostId='host', platform='KVM')])
        second_decision = dict(second, virtualHostId='destination', virtualPlatform='Proxmox VE',
                               previousVirtualHosts=decision['previousVirtualHosts'],
                               previousVirtualPlatforms=decision['previousVirtualPlatforms'])
        related = [dict(deviceId='guest', revision=1, record=decision),
                   dict(deviceId='second', revision=0, record=second_decision)]
        self.reject_unchanged(ValueError, self.reservations.delete, self.database, self.owner,
                              'host', revision, related_devices=related[:1])
        self.reject_unchanged(ValueError, self.reservations.delete, self.database, self.owner,
                              'host', revision, related_devices=[dict(related[0], revision=99), related[1]])
        for invalid in (dict(decision, virtualHostId='host'), dict(decision, virtualPlatform='KVM'),
                        dict(decision, status='Powered Off'), dict(decision, previousVirtualHosts=[])):
            self.reject_unchanged(ValueError, self.reservations.delete, self.database, self.owner,
                                  'host', revision, related_devices=[dict(related[0], record=invalid), related[1]])
        from backend.device_edit_reservations import start_device_reservation, cancel_device_reservation
        guest_grant=start_device_reservation(self.database,self.owner,self.token,'guest')
        self.reject_unchanged(ValueError,self.reservations.delete,self.database,self.owner,'host',revision,related_devices=related)
        self.reject_unchanged(ValueError,self.reservations.save,self.database,self.owner,'host',revision,
                              dict(host,status='Retired'),related_devices=related)
        self.assertEqual(cancel_device_reservation(self.database,self.owner,self.token,'guest',guest_grant['reservationId']),
                         {'status':'released'})
        self.assertTrue(self.reservations.delete(self.database, self.owner, 'host', revision,
                                              related_devices=related))
        records = {item['id']: item for item in reconstruct_inventory(self.database)['devices']}
        self.assertEqual(records, {'guest': decision, 'second': second_decision,
                                   'destination': destination, 'legacy': dict(legacy, notes='Historical edit')})
        # An individually deleted VM releases its host relationship. A protected
        # or remaining guest still prevents retirement of the destination.
        self.assertTrue(self.reservations.delete(self.database, self.owner, 'guest', self.reserve('guest')))
        revision = self.reserve('destination')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'destination', revision, dict(destination, status='Retired'))
        self.assertTrue(self.reservations.delete(self.database, self.owner, 'second', self.reserve('second')))
        self.reservations.save(self.database, self.owner, 'destination', revision,
                             dict(destination, status='Retired'))

    def test_catalogues_and_dependent_records(self):
        self.device(location='Office')
        self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                              'location', 'rename', 'Office', 'Workshop', [])
        self.assertEqual(change_device_catalogue(self.database, self.owner, 'location', 'rename',
                         'Office', 'Workshop', ['desktop']), 1)
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['location'], 'Workshop')
        self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                              'location', 'delete', 'Workshop', '', ['desktop'])
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['location'], 'Workshop')
        change_device_catalogue(self.database, self.owner, 'location', 'add', '', 'Unused Room', [])
        change_device_catalogue(self.database, self.owner, 'location', 'delete', 'Unused Room', '', [])
        self.assertNotIn('Unused Room', reconstruct_inventory(self.database)['deviceLocations'])
        change_device_catalogue(self.database, self.owner, 'type', 'archive', 'Desktop', '', ['desktop'])
        self.reject_unchanged(ValueError, self.device, 'new')
        record = reconstruct_inventory(self.database)['devices'][0]
        self.reservations.save(self.database, self.owner, 'desktop', self.reserve('desktop'), dict(record, notes='Allowed existing type'))
        change_device_catalogue(self.database, self.owner, 'type', 'unarchive', 'Desktop', '', ['desktop'])
        for kind, name in [('type', 'Unknown'), ('location', 'Racked')]:
            self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner, kind, 'add', '', name, [])

    def test_storage_and_lifecycle_saved_in_device_transaction(self):
        server = self.device('server', type='Server - Physical')
        pool = dict(id='pool', name='Data', vdevs=[dict(id='vdev', layout='Mirror', driveCount=2,
                    capacity=1, unit='TB', driveType='SSD')])
        details = dict(zfsPools=[pool], bootStorage=dict(source='pool', poolId='pool'))
        revision = self.reserve('server')
        for change in [dict(zfsPools=[dict(pool, vdevs=[dict(pool['vdevs'][0], driveCount=1)])]),
                       dict(zfsPools=[pool, pool]), dict(bootStorage=dict(source='pool', poolId='missing'))]:
            candidate = dict(server, typeDetails=dict(details, **change))
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner, 'server', revision, candidate)
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner, 'server', revision,
                              dict(server, typeDetails=details), lifecycle={'purchaseDate': '2999-01-01'})
        self.reservations.save(self.database, self.owner, 'server', revision, dict(server, typeDetails=details),
                             lifecycle=dict(purchaseDate='2020-02-29', warrantyExpiry='2024-02-29'))
        with patch('backend.equipment_lifecycle.utc_today', return_value=date(2024, 2, 29)):
            projected = project_device_lifecycle(self.database, reconstruct_inventory(self.database)['devices'])['devices'][0]
        self.assertEqual(projected['plannedReplacementDate'], '2025-02-28')
        self.assertEqual(projected['warrantyWarning'], 'upcoming')
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0]['typeDetails'], details)

    def test_mobile_working_is_an_ordinary_optional_location(self):
        from backend.inventory import read_shared_location_names
        self.assertIn('Mobile Working', read_shared_location_names(self.database))
        self.assertIn('Office', read_shared_location_names(self.database))
        names = read_shared_location_names(self.database)
        enable_inventory_features(self.database)
        self.assertEqual(read_shared_location_names(self.database), names)
        self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                              'location', 'add', '', 'mobile working', [])
        old = self.device('portable-mobile', type='Laptop', mountType='Not Applicable', location='Mobile Working')
        self.assertEqual(old['location'], 'Mobile Working')
        self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                              'location', 'delete', 'Mobile Working', '', [old['id']])
        change_device_catalogue(self.database, self.owner, 'location', 'rename', 'Mobile Working',
                                'Remote Working', [old['id']])
        saved = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == old['id'])
        self.assertEqual(saved['location'], 'Remote Working')
        self.assertEqual(saved['mountType'], 'Not Applicable')
        revision = self.reserve(old['id'])
        self.reservations.save(self.database, self.owner, old['id'], revision, dict(saved, location='Unknown'))
        change_device_catalogue(self.database, self.owner, 'location', 'delete', 'Remote Working', '', [])
        initialise_database(self.database)
        self.assertNotIn('Mobile Working', read_shared_location_names(self.database))
        self.assertNotIn('Remote Working', read_shared_location_names(self.database))

    def test_device_location_selection_is_checked_against_current_catalogue(self):
        change_device_catalogue(self.database, self.owner, 'location', 'add', '', 'Previous Office', [])
        old = self.device('current')
        change_device_catalogue(self.database, self.owner, 'location', 'rename', 'Previous Office', 'New Office', [])
        self.reject_unchanged(ValueError, self.device, 'stale-new', location='Previous Office')
        revision = self.reserve('current')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'current', revision, dict(old, location='Previous Office'))
        self.reservations.save(self.database, self.owner, 'current', revision, dict(old, location='New Office'))
        self.assertNotIn('Previous Office', reconstruct_inventory(self.database)['deviceLocations'])

    def test_sas_media_across_existing_storage_paths(self):
        for medium in ('HDD','SATA HDD','SAS HDD','SATA SSD','SAS SSD','NVMe SSD','Other'):
            details=dict(
                bootStorage=dict(source='independent',method='Hardware RAID',configuration='RAID 1',driveCount=2,driveType=medium,capacity=512,unit='GB',capacityMeaning='perDrive'),
                additionalStorage=[dict(id='data',method='Hardware RAID',raidLevel='RAID 1',driveCount=2,driveType=medium,capacity=2,unit='TB')],
                zfsPools=[dict(id='pool',name='Fictional pool',vdevs=[dict(id='vdev',layout='Mirror',driveCount=2,driveType=medium,capacity=2,unit='TB')])])
            record=self.device('media-'+medium,typeDetails=details)
            self.assertEqual(record['typeDetails'],details)
            revision=self.reserve(record['id'])
            self.reservations.save(self.database,self.owner,record['id'],revision,dict(record,notes='Unrelated edit'))
            saved=next(d for d in reconstruct_inventory(self.database)['devices'] if d['id']==record['id'])
            self.assertEqual(saved['typeDetails'],details)
            for kind in ('NAS','Laptop','Server - Physical'):
                legacy=self.device(kind+'-'+medium,type=kind,typeDetails=dict(storageType=medium,storage='2',storageUnit='TB'))
                self.assertEqual(legacy['typeDetails']['storageType'],medium)
        restored=sqlite3.connect(':memory:');self.addCleanup(restored.close)
        self.database.backup(restored);initialise_database(restored)
        self.assertEqual(reconstruct_inventory(restored),reconstruct_inventory(self.database))

    def test_simple_storage_preserves_recorded_capacity_without_guessing_configuration(self):
        for kind in ('Laptop', 'Desktop'):
            for index, fields in enumerate(({}, {'driveType': 'NVMe SSD'}, {'capacity': '512'},
                                           {'capacity': '512', 'unit': 'GB', 'driveType': 'NVMe SSD'})):
                details = ({'bootStorage': dict(fields, source='independent', capacityMeaning='recorded')}
                           if kind == 'Laptop' else {'additionalStorage': [dict(fields, id='ordinary')]})
                record = self.device(f'simple-{kind}-{index}', type=kind, typeDetails=details)
                self.assertEqual(record['typeDetails'], details)
                revision = self.reserve(record['id'])
                self.reservations.save(self.database, self.owner, record['id'], revision, dict(record, notes='Unrelated edit'))
                saved = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == record['id'])
                self.assertEqual(saved['typeDetails'], details)

    def test_shared_storage_configurations(self):
        boot = dict(source='independent', method='Hardware RAID', configuration='RAID 1',
                    driveType='NVMe SSD', driveCount=2, capacity=512, unit='GB', capacityMeaning='perDrive')
        additional = [dict(id='data', method='Hardware RAID', raidLevel='RAID 6',
                           driveCount=4, capacity=12, unit='TB', driveType='HDD'),
                      dict(id='ssd', method='No RAID', driveCount=1, capacity=2, unit='TB', driveType='SATA SSD')]
        pool = dict(id='pool', name='Data', vdevs=[
            dict(id='first', layout='Mirror', driveCount=2, capacity=2, unit='TB', driveType='HDD'),
            dict(id='second', layout='RAIDZ2', driveCount=4, capacity=4, unit='TB', driveType='HDD')])
        details = dict(bootStorage=boot, additionalStorage=additional, zfsPools=[pool])
        workstation = self.device('workstation', typeDetails=details)
        self.assertEqual(workstation['typeDetails'], details)
        revision = self.reserve('workstation')
        for changed in (dict(bootStorage=dict(boot, configuration='RAID 5')),
                        dict(bootStorage=dict(boot, driveCount=1)),
                        dict(additionalStorage=[dict(additional[0], driveCount=2)]),
                        dict(additionalStorage=[additional[0], additional[0]]),
                        dict(bootStorage=dict(source='pool', poolId='missing'))):
            self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                                  'workstation', revision, dict(workstation, typeDetails=dict(details, **changed)))
        linked = dict(details, bootStorage=dict(source='pool', poolId='pool'))
        self.reservations.save(self.database, self.owner, 'workstation', revision,
                             dict(workstation, typeDetails=linked))
        revision = self.reserve('workstation')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'workstation', revision, dict(workstation, typeDetails=dict(linked, zfsPools=[])))
        legacy = dict(storage='512', storageUnit='GB', storageType='NVMe SSD')
        laptop = self.device('laptop', type='Laptop', mountType='Not Applicable', typeDetails=legacy)
        revision = self.reserve('laptop')
        self.reject_unchanged(ValueError, self.reservations.save, self.database, self.owner,
                              'laptop', revision, dict(laptop, typeDetails=details))
        self.reservations.save(self.database, self.owner, 'laptop', revision, dict(laptop, notes='Changed'))
        stored = next(item for item in reconstruct_inventory(self.database)['devices'] if item['id']=='laptop')
        self.assertEqual(stored['typeDetails'], legacy)
        revision = self.reserve('laptop')
        converted = dict(bootStorage=dict(source='independent', capacityMeaning='recorded',
                                         capacity='512', unit='GB', driveType='NVMe SSD'))
        self.reservations.save(self.database, self.owner, 'laptop', revision, dict(stored, typeDetails=converted))
        stored = next(item for item in reconstruct_inventory(self.database)['devices'] if item['id']=='laptop')
        self.assertEqual(stored['typeDetails'], converted)
        for type in ('NAS', 'Router'):
            self.reject_unchanged(ValueError, self.device, 'unsupported-'+type, type=type, typeDetails=details)

    def test_shared_custody_personal_privacy_and_handover(self):
        first = save_department(self.database, self.owner, self.token, {'name': 'Operations'})
        second = save_department(self.database, self.owner, self.token, {'name': 'Facilities'})
        staff = save_staff_member(self.database, self.owner, self.token,
            dict(firstName='Morgan', lastName='Reed', departmentId=first['id'], login={'username': 'morgan', 'password': 'Fictional staff password'}))
        shared = self.device('printer', type='Printer')
        self.device('personal', type='Laptop')
        assign_devices(self.database, self.owner, self.token,
            dict(recipientKind='staff', recipientId=staff['id'], devices=[dict(id='personal', revision=0)]))
        assign_devices(self.database, self.owner, self.token,
            dict(recipientKind='department', departmentIds=[first['id'], second['id']], devices=[dict(id='printer', revision=0)]))
        equipment = my_equipment(self.database, staff['accountId'])
        self.assertEqual([item['id'] for item in equipment['assignedToMe']], ['personal'])
        self.assertEqual([item['id'] for item in equipment['sharedWithMyDepartment']], ['printer'])
        self.assertNotIn('notes', equipment['assignedToMe'][0])
        directory = read_assignments(self.database, self.owner, department_id=first['id'])
        self.assertEqual([item['deviceId'] for item in directory['current']], ['printer'])
        identity = directory['current'][0]['id']
        manage_departments(self.database, self.owner, self.token, dict(deviceId='printer', assignmentId=identity,
                            revision=0, departmentIds=[second['id']]))
        self.assertEqual(my_equipment(self.database, staff['accountId'])['sharedWithMyDepartment'], [])
        self.assertEqual(len(read_assignments(self.database, self.owner, department_id=first['id'])['history']), 1)
        self.reject_unchanged(DeviceIdentityConflict, self.reservations.save, self.database, self.owner,
                              'printer', self.reserve('printer'), dict(shared, type='Desktop'))
        self.database.execute('DELETE FROM device_edit_reservations')
        self.database.commit()
        context = device_handover_context(self.database, self.owner, 'printer')
        payload = dict(operationId=uuid4().hex, deviceId='printer', version=context['version'],
            recipientKind='staff', recipientId=staff['id'], handedOverOn=date.today().isoformat(),
            readyConfirmed=True, checks=dict(cleanedWorking=True, dataPreparationConfirmed=True), note='Prepared')
        self.reject_unchanged(ValueError, reassign_device, self.database, self.owner, self.token,
                              dict(payload, readyConfirmed=False))
        result = reassign_device(self.database, self.owner, self.token, payload)
        self.assertEqual(reassign_device(self.database, self.owner, self.token, payload), result)
        self.assertEqual(len(read_assignments(self.database, self.owner, device_id='printer')['history']), 2)

    def test_stock_registration_checks_hardware_before_consuming_a_unit(self):
        receipt = self.receipt('Laptop', 'Fictional Laptop')
        source = device_stock_sources(self.database, self.owner)['sources'][0]
        record = dict(id='cellular', name='Travel Laptop', type='Laptop', status='Active',
                      mountType='Not Applicable', primaryIp='', location='Office',
                      typeDetails=dict(networkConnection='Cellular', powerOutlets=1))
        payload = dict(operationId=uuid4().hex, stockItemId=receipt['stockItemId'],
                       version=source['version'], record=record)
        self.reject_unchanged(ValueError, register_stock_device, self.database, self.owner, self.token, payload)
        del record['typeDetails']['powerOutlets']
        register_stock_device(self.database, self.owner, self.token, payload)
        saved = next(row for row in reconstruct_inventory(self.database)['devices'] if row['id'] == 'cellular')
        self.assertEqual(saved['typeDetails']['networkConnection'], 'Cellular')
        self.assertEqual(device_stock_sources(self.database, self.owner)['sources'][0]['ready'], 1)
        self.assertEqual(stock_item(self.database, receipt['stockItemId'])['balances']['physicallyHeld'], 2)

    def test_stock_registration_rejects_new_portable_placement_atomically(self):
        from backend.collection_saves import change_inventory_record
        rack = dict(id='stock-rack', name='Stock Rack', heightU=12, location='Office')
        change_inventory_record(self.database, self.owner, 'racks', rack['id'], rack)
        shelf = dict(id='stock-shelf', name='Stock Shelf', type='shelf', rackId=rack['id'],
                     face='front', startU=5, heightU=1)
        change_inventory_record(self.database, self.owner, 'rackAccessories', shelf['id'], shelf)
        receipt = self.receipt('Laptop', 'Fictional Laptop')
        source = device_stock_sources(self.database, self.owner)['sources'][0]
        record = dict(id='portable-stock', name='Stock Laptop', type='Laptop', status='Active',
                      mountType='Not Applicable', primaryIp='', location='Office', typeDetails={})
        payload = dict(operationId=uuid4().hex, stockItemId=receipt['stockItemId'],
                       version=source['version'], record=record)
        with self.database:
            seed_device_types(self.database)
        for kind in ('IP Camera', 'IP Phone', *PROFILES):
            incompatible = dict(record, type=kind, mountType='Unknown' if kind in PROFILES else 'On A Desk')
            self.reject_unchanged(ValueError, register_stock_device, self.database, self.owner, self.token,
                                  dict(payload, record=incompatible))
        for placement in (
            dict(mountType='Rack Mounted', rackId=rack['id'], face='front',
                 rackUStart=1, rackUEnd=1, rackUHeight=1),
            dict(mountType='Shelf Mounted', rackId=rack['id'], rackShelfAccessoryId=shelf['id']),
        ):
            with self.subTest(placement=placement):
                before = list(self.database.iterdump())
                with self.assertRaisesRegex(ValueError, 'cannot be newly associated'):
                    register_stock_device(self.database, self.owner, self.token,
                                          dict(payload, record=dict(record, **placement)))
                self.assertEqual(list(self.database.iterdump()), before)
        result = register_stock_device(self.database, self.owner, self.token, payload)
        self.assertEqual(result['deviceId'], record['id'])
        saved = next(d for d in reconstruct_inventory(self.database)['devices'] if d['id'] == record['id'])
        self.assertEqual(saved['mountType'], 'Not Applicable')
        self.assertFalse(saved.get('rackId'))
        self.assertFalse(saved.get('rackShelfAccessoryId'))
        self.assertEqual(stock_item(self.database, receipt['stockItemId'])['balances']['physicallyHeld'], 2)

    def test_catalogue_cannot_merge_custom_type_into_existing_portable_type(self):
        change_device_catalogue(self.database, self.owner, 'type', 'add', '', 'Fictional Appliance', [])
        original = self.device('custom-appliance', type='Fictional Appliance')
        for name in ('Laptop', 'Tablet', 'Printer', 'Scanner'):
            with self.subTest(name=name):
                self.reject_unchanged(ValueError, change_device_catalogue, self.database, self.owner,
                                      'type', 'rename', 'Fictional Appliance', name, [original['id']])
        self.assertEqual(reconstruct_inventory(self.database)['devices'][0], original)

    def test_registration_reissue_and_associated_equipment(self):
        receipt = self.receipt('Laptop', 'Fictional Laptop')
        source = device_stock_sources(self.database, self.owner)['sources'][0]
        payload = dict(operationId=uuid4().hex, stockItemId=receipt['stockItemId'], version=source['version'],
            record=dict(id='registered', name='Registered Laptop', type='Laptop', status='Active',
                        mountType='Not Applicable', primaryIp='', location='Office', typeDetails={}))
        registered = register_stock_device(self.database, self.owner, self.token, payload)
        self.assertEqual(register_stock_device(self.database, self.owner, self.token, payload), registered)
        self.assertEqual(stock_item(self.database, receipt['stockItemId'])['balances']['physicallyHeld'], 2)
        person = save_staff_member(self.database, self.owner, self.token, dict(firstName='Morgan', lastName='Reed'))
        choice = canonical_device_choice(self.database, 'registered')
        issued = reissue_stock_device(self.database, self.owner, self.token,
            dict(operationId=uuid4().hex, deviceId='registered', version=choice['version'], recipientKind='staff',
                 recipientId=person['id'], issuedOn=date.today().isoformat(), note='First issue'))
        accessory = self.receipt('Mouse', 'Fictional Mouse')
        item = stock_item(self.database, accessory['stockItemId'])
        association = dict(operationId=uuid4().hex, deviceId='registered', deviceRevision=0,
            deviceAssignmentId=issued['assignmentId'], stockItemId=item['id'], version=item['version'],
            quantity=1, issuedOn=date.today().isoformat(), note='Associated accessory')
        linked = add_associated_equipment(self.database, self.owner, self.token, association, issue_new=True)
        self.assertEqual(add_associated_equipment(self.database, self.owner, self.token, association, issue_new=True), linked)
        self.assertEqual(len(read_equipment_associations(self.database, self.owner, 'registered')['current']), 1)
        self.assertIsNone(device_handover_context(self.database, self.owner, 'registered'))
        self.reject_unchanged(PermissionError, read_equipment_associations, self.database, 2, 'registered')
        self.assertEqual(project_device_lifecycle(self.database, reconstruct_inventory(self.database)['devices'])['devices'][0]
                         ['originalInServiceDate'], date.today().isoformat())

        # Resolve the original accessory issue before offering another physical handover.
        issue = next(item for item in stock_issue_records(self.database) if item['id'] == linked['issueEntryIds'][0])
        return_stock(self.database, self.owner, self.token, dict(operationId=uuid4().hex,
            issueEntryId=issue['id'], version=issue['version'], quantityReturned=1, readyQuantity=1,
            writeOffQuantity=0, returnedOn=date.today().isoformat(),
            checks=dict(cleanedWorking=True, dataPreparationConfirmed=True), writeOffReason='', note='Accessory returned'))
        associations = read_equipment_associations(self.database, self.owner, 'registered')
        self.assertEqual(associations['current'], [])
        self.assertEqual(len(associations['history']), 1)
        self.assertIsNotNone(device_handover_context(self.database, self.owner, 'registered'))
