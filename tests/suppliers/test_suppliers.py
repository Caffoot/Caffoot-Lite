"""Check Supplier records, retained commercial history and equipment links."""
import sqlite3
import time
import unittest
from uuid import uuid4

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.device_saves import create_device
from backend.equipment_suppliers import assign_equipment_supplier, read_supplier_choices, read_supplied_equipment
from backend.mfa import code_at
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.suppliers import read_issue, read_supplier, read_supply_impact, save_supplier_operation, supplier_access
from enabled_inventory import enable_inventory_features


class SupplierTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='suppliers'")
        self.database.commit()
        self.address = dict(address='1 Fictional Street', city='London', postcode='AB1 2CD', country='UK')

    def save(self, operation, data, supplier=None, record=None, revision=None):
        request = dict(operation=operation, data=data)
        if supplier is not None:
            request.update(supplierId=supplier, revision=read_supplier(self.database, supplier, self.owner)['revision'] if revision is None else revision)
        if supplier is None and revision is not None:
            request['revision'] = revision
        if record is not None:
            request['recordId'] = record
        return save_supplier_operation(self.database, self.owner, self.token, request)

    def company(self, name='Fictional Supplier'):
        return self.save('supplier.save', dict(name=name, website='https://example.test', description='Fictional company',
                                              address=self.address, categoryIds=[]))

    def test_company_location_contact_and_note_retention(self):
        company = self.company()
        identity = company['id']
        main = company['locations'][0]
        self.assertTrue(main['main'])
        with self.assertRaises(FileExistsError):
            self.save('location.delete', {'confirmed': True}, identity, main['id'])
        company = self.save('location.save', dict(name='Warehouse', address=self.address), identity)
        location = next(item for item in company['locations'] if item['name'] == 'Warehouse')
        contact = dict(name='Morgan Reed', role='Account Manager', phones=['01234567890'], emails=['morgan@example.test'],
                       profiles=[dict(label='Company Profile', url='https://example.test/profile')],
                       companyWide=False, locationIds=[location['id']])
        company = self.save('contact.save', contact, identity)
        person = company['contacts'][0]
        with self.assertRaises(FileExistsError):
            self.save('location.delete', {'confirmed': True}, identity, location['id'])
        company = self.save('note.save', dict(contactId=person['id'], text='Original commercial note'), identity)
        note = company['notes'][0]
        company = self.save('note.save', dict(contactId=person['id'], text='Corrected note'), identity, note['id'])
        self.assertEqual(company['notes'][0]['createdAt'], note['createdAt'])
        self.save('note.delete', {'confirmed': True}, identity, note['id'])
        for operation, record in [('contact.delete', person['id']), ('supplier.delete', None)]:
            with self.assertRaises(FileExistsError):
                self.save(operation, {'confirmed': True}, identity, record)
        company = self.save('contact.archive', {'confirmed': True}, identity, person['id'])
        self.assertTrue(company['contacts'][0]['archived'])
        company = self.save('supplier.archive', {'confirmed': True}, identity)
        self.assertEqual(company['status'], 'archived')
        self.assertEqual(read_supplier_choices(self.database, self.owner, 'Devices')['suppliers'], [])
        self.save('supplier.reactivate', {'confirmed': True}, identity)
        self.assertEqual(len(read_supplier_choices(self.database, self.owner, 'Devices')['suppliers']), 1)

    def test_issue_updates_and_original_attribution(self):
        company = self.company()
        identity = company['id']
        company = self.save('issue.save', dict(title='Fictional delayed delivery', description='Original description'), identity)
        issue = company['issue']
        company = self.save('issue.save', dict(title=issue['title'], description=issue['description'],
            categoryId=issue['categoryId'], contactIds=[], status='In Progress', newUpdate='Supplier contacted'), identity, issue['id'])
        update = company['issue']['updates'][0]
        self.save('issue-update.correct', dict(issueId=issue['id'], text='Corrected contact detail'), identity, update['id'])
        changed = read_issue(self.database, identity, issue['id'])
        self.assertEqual(changed['updates'][0]['createdBy'], update['createdBy'])
        self.assertEqual(changed['updates'][0]['createdAt'], update['createdAt'])
        self.assertEqual(changed['updates'][0]['text'], 'Corrected contact detail')
        history = '\n'.join(row[0] for row in self.database.execute('SELECT record_json FROM inventory_change_history'))
        self.assertIn('Supplier contacted', history)
        with self.assertRaises(FileExistsError):
            self.save('supplier.delete', {'confirmed': True}, identity)
        with self.assertRaises(sqlite3.DatabaseError), self.database:
            self.database.execute('DELETE FROM supplier_issues')

    def test_equipment_links_impact_revision_and_confirmation(self):
        company = self.company()
        identity = company['id']
        create_device(self.database, self.owner, dict(id='desktop', name='Fictional Workstation', type='Desktop',
                      mountType='Desktop', primaryIp='', location='Office'))
        payload = dict(operationId=uuid4().hex, confirmed=True, supplierId=identity, records=[dict(id='desktop', revision=0)])
        self.assertEqual(assign_equipment_supplier(self.database, self.owner, self.token, 'Devices', payload), {'updated': 1})
        self.assertEqual(assign_equipment_supplier(self.database, self.owner, self.token, 'Devices', payload), {'updated': 1})
        equipment = read_supplied_equipment(self.database, self.owner, identity)
        self.assertEqual(equipment['quantity'], '1')
        self.assertEqual(equipment['records'][0]['id'], 'desktop')
        impact = read_supply_impact(self.database, self.owner, identity)
        self.assertEqual(impact['sections'], ['Devices'])
        before = list(self.database.iterdump())
        for data in [dict(confirmed=False, sections=['Devices']), dict(confirmed=True, sections=[])]:
            with self.assertRaises((ValueError, FileExistsError)):
                self.save('supplier.disable', data, identity)
            self.assertEqual(list(self.database.iterdump()), before)
        changed = self.save('supplier.disable', dict(confirmed=True, sections=impact['sections']), identity)
        self.assertEqual(changed['status'], 'disabled')
        self.assertEqual(read_supplier_choices(self.database, self.owner, 'Devices')['suppliers'], [])
        self.assertEqual(read_supplied_equipment(self.database, self.owner, identity)['quantity'], '1')
        with self.assertRaises(FileExistsError):
            self.save('supplier.enable', dict(confirmed=True, sections=['Devices']), identity, revision=impact['revision'])

    def test_validation_duplicate_names_and_unavailable_permissions(self):
        self.company()
        for name in ['Fictional Supplier', ' fictional supplier ']:
            before = list(self.database.iterdump())
            with self.assertRaises(FileExistsError):
                self.company(name)
            self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(ValueError):
            self.save('supplier.save', dict(name='Invalid', website='javascript:alert(1)', description='', address=self.address, categoryIds=[]))
        with self.assertRaises(PermissionError):
            supplier_access(self.database, 999)
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='suppliers'")
        self.database.commit()
        with self.assertRaises(PermissionError):
            self.company('Unavailable')

    def test_categories_and_unused_company_deletion(self):
        catalogue = self.save('category.save', {'name': 'Fictional Services'})
        category = next(item for item in catalogue['categories'] if item['name'] == 'Fictional Services')
        company = self.company()
        self.save('category.archive', {'confirmed': True}, record=category['id'], revision=category['revision'])
        payload = dict(name=company['name'], website=company['website'], description=company['description'],
                       address=self.address, categoryIds=[category['id']])
        before = list(self.database.iterdump())
        with self.assertRaises(ValueError):
            self.save('supplier.save', payload, company['id'])
        self.assertEqual(list(self.database.iterdump()), before)
        self.save('category.reactivate', {'confirmed': True}, record=category['id'], revision=category['revision'] + 1)
        self.save('supplier.save', payload, company['id'])
        self.assertEqual(read_supplier(self.database, company['id'], self.owner)['categoryIds'], [category['id']])
        unused = self.company('Unused company')
        self.save('supplier.delete', {'confirmed': True}, unused['id'])
        with self.assertRaises(LookupError):
            read_supplier(self.database, unused['id'], self.owner)
