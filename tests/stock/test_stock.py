"""Check the stock journal from receipt through issue, return and correction."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sqlite3
import tempfile
import time
import unittest
from datetime import date
from uuid import uuid4

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at
from backend.device_saves import create_device
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.staff_directory import save_department
from backend.stock_circulation import canonical_device_choice, registered_stock_devices, issue_stock, prepare_stock, return_stock, stock_issue_records, write_off_stock
from backend.stock_corrections import preview_stock_correction, save_stock_correction, stock_correction_context
from backend.stock_intake import receive_stock, stock_item, update_stock_readiness
from backend.stock_reporting import read_stock_report
from enabled_inventory import enable_inventory_features


class StockTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(':memory:')
        self.addCleanup(self.database.close)
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, 'owner', 'Fictional password')
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.token = login_session(self.database, 'owner', 'Fictional password', mfa_code=code_at(secret, time.time()))
        self.database.execute("UPDATE organisation_features SET enabled=1 WHERE feature='it_assets'")
        self.database.commit()
        self.department = save_department(self.database, self.owner, self.token, {'name': 'Operations'})
        self.today = date.today().isoformat()
        self.checks = dict(cleanedWorking=True, dataPreparationConfirmed=True)

    def receipt_payload(self, *, tracking='quantity', quantity=5, ready=4):
        return dict(operationId=uuid4().hex, item=dict(category='Mouse', trackingMode=tracking,
            manufacturer='Fictional', model='Fictional Mouse', sharedSpecifications={}),
            quantity=quantity, readyQuantity=ready, receivedOn=self.today,
            checks=dict(itemsChecked=True, conditionChecked=True))

    def reject_unchanged(self, exception, operation, payload):
        before = list(self.database.iterdump())
        with self.assertRaises(exception):
            operation(self.database, self.owner, self.token, payload)
        self.assertEqual(list(self.database.iterdump()), before)

    def test_quantity_circulation_dispositions_corrections_and_reports(self):
        payload = self.receipt_payload()
        receipt = receive_stock(self.database, self.owner, self.token, payload)
        self.assertEqual(receive_stock(self.database, self.owner, self.token, payload), receipt)
        self.reject_unchanged(FileExistsError, receive_stock, dict(payload, quantity=6))
        item = stock_item(self.database, receipt['stockItemId'])
        issue_payload = dict(operationId=uuid4().hex, stockItemId=item['id'], version=item['version'], quantity=3,
                             recipientKind='department', recipientId=self.department['id'], issuedOn=self.today, note='Issued')
        issue_stock(self.database, self.owner, self.token, issue_payload)
        source = stock_issue_records(self.database)[0]
        returned = dict(operationId=uuid4().hex, issueEntryId=source['id'], version=source['version'], quantityReturned=3,
            readyQuantity=1, writeOffQuantity=1, returnedOn=self.today, checks=self.checks, writeOffReason='Damaged', note='Returned')
        self.reject_unchanged(ValueError, return_stock, dict(returned, quantityReturned=4))
        result = return_stock(self.database, self.owner, self.token, returned)
        self.assertEqual((result['readyQuantity'], result['writtenOffQuantity'], result['awaitingQuantity']), (1, 1, 1))
        self.assertEqual(stock_issue_records(self.database)[0]['outstanding'], 0)
        item = stock_item(self.database, item['id'])
        self.assertEqual(item['balances'], dict(physicallyHeld=4, readyToIssue=2, awaitingChecks=2))
        prepare_stock(self.database, self.owner, self.token, dict(operationId=uuid4().hex, stockItemId=item['id'],
            version=item['version'], quantity=1, checkedOn=self.today, checks=self.checks, note='Prepared'))
        item = stock_item(self.database, item['id'])
        write_off_stock(self.database, self.owner, self.token, dict(operationId=uuid4().hex, stockItemId=item['id'],
            version=item['version'], quantity=1, fromState='ready', writtenOffOn=self.today, reason='Broken', note='Recorded'))
        entry = self.database.execute('SELECT id FROM it_asset_stock_entries WHERE movement_id=?', (receipt['receiptId'],)).fetchone()[0]
        context = stock_correction_context(self.database, self.owner, entry)
        correction = dict(entryId=entry, version=context['version'], correctedQuantity=6, reason='Count corrected')
        before = list(self.database.iterdump())
        self.assertTrue(preview_stock_correction(self.database, self.owner, self.token, correction)['allowed'])
        self.assertEqual(list(self.database.iterdump()), before)
        blocked = preview_stock_correction(self.database, self.owner, self.token, dict(correction, correctedQuantity=1))
        self.assertFalse(blocked['allowed'])
        original = self.database.execute('SELECT * FROM it_asset_stock_entries WHERE id=?', (entry,)).fetchone()
        save_stock_correction(self.database, self.owner, self.token, dict(correction, operationId=uuid4().hex))
        self.assertEqual(self.database.execute('SELECT * FROM it_asset_stock_entries WHERE id=?', (entry,)).fetchone(), original)
        self.assertEqual(stock_correction_context(self.database, self.owner, entry)['effectiveQuantity'], 6)
        report = read_stock_report(self.database, self.owner)
        self.assertEqual(report['totals']['physicallyHeld'], '4')
        self.assertEqual(report['totals']['readyToIssue'], '2')
        self.assertEqual(report['totals']['writtenOff'], '2')
        self.assertEqual(report['totals']['currentlyIssued'], '0')
        self.assertEqual(sum(int(bucket['counts']['received']) for bucket in report['movements']), 6)
        self.assertEqual(self.database.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_receipt_date_validation_keeps_field_name_and_rejects_atomically(self):
        invalid = ['2027-02-30', '2026-13-01', '2026-02-29', 'not-a-date',
                   '2026-2-11', '20260211', '2026-W01-1', '', None, 20260211, True, []]

        def reject_dates(payload):
            for value in invalid:
                before = list(self.database.iterdump())
                with self.subTest(value=value, existing='stockItemId' in payload):
                    with self.assertRaisesRegex(ValueError, '^Enter a valid Date Received$'):
                        receive_stock(self.database, self.owner, self.token, dict(payload, receivedOn=value))
                    self.assertEqual(list(self.database.iterdump()), before)

        new = self.receipt_payload()
        reject_dates(new)
        before = list(self.database.iterdump())
        with self.assertRaises(PermissionError):
            receive_stock(self.database, self.owner, '0' * 64, dict(new, receivedOn='2027-02-30'))
        self.assertEqual(list(self.database.iterdump()), before)
        # A corrected canonical leap date saves on the same reviewed operation; no rejected receipt exists.
        first = receive_stock(self.database, self.owner, self.token, dict(new, receivedOn='2024-02-29'))
        self.assertEqual(self.database.execute(
            'SELECT event_date FROM it_asset_stock_movements WHERE id=?', (first['receiptId'],)).fetchone(),
            ('2024-02-29',))
        item = stock_item(self.database, first['stockItemId'])
        existing = dict(operationId=uuid4().hex, stockItemId=item['id'], configurationKey=item['configurationKey'],
                        quantity=2, readyQuantity=0, receivedOn=self.today, checks=dict(itemsChecked=False, conditionChecked=False))
        reject_dates(existing)
        # Ordinary receipts do not gain a future-date prohibition from other Stock workflows.
        corrected = dict(existing, receivedOn='2099-12-31')
        second = receive_stock(self.database, self.owner, self.token, corrected)
        self.assertEqual(receive_stock(self.database, self.owner, self.token, corrected), second)
        self.assertEqual(self.database.execute(
            'SELECT event_date FROM it_asset_stock_movements WHERE id=?', (second['receiptId'],)).fetchone(),
            ('2099-12-31',))
        self.assertEqual(stock_item(self.database, item['id'])['balances']['physicallyHeld'], 7)
        self.assertEqual(self.database.execute("SELECT count(*) FROM it_asset_stock_movements WHERE kind='received'").fetchone(), (2,))

    def test_individual_identity_readiness_and_protected_journal(self):
        receipt = receive_stock(self.database, self.owner, self.token,
                               dict(self.receipt_payload(tracking='individual', quantity=1, ready=0), serialNumber='SERIAL-1'))
        item = stock_item(self.database, receipt['stockItemId'])
        unit = item['units'][0]
        readiness = dict(operationId=uuid4().hex, stockItemId=item['id'], version=item['version'],
            readyQuantity=1, readyUnitIds=[unit['id']], minimumStockLevel=None,
            checks=dict(itemsChecked=True, conditionChecked=True), reason='Checked')
        update_stock_readiness(self.database, self.owner, self.token, readiness)
        item = stock_item(self.database, item['id'])
        self.assertEqual(item['units'][0]['serialNumber'], 'SERIAL-1')
        self.assertTrue(item['units'][0]['ready'])
        issue = dict(operationId=uuid4().hex, stockItemId=item['id'], version=item['version'], quantity=1,
            stockUnitIds=[unit['id']], recipientKind='department', recipientId=self.department['id'], issuedOn=self.today, note='Issued')
        self.reject_unchanged(ValueError, issue_stock, dict(issue, stockUnitIds=[]))
        issue_stock(self.database, self.owner, self.token, issue)
        entry = self.database.execute('SELECT id FROM it_asset_stock_entries WHERE movement_id=?', (receipt['receiptId'],)).fetchone()[0]
        context = stock_correction_context(self.database, self.owner, entry)
        self.assertFalse(preview_stock_correction(self.database, self.owner, self.token,
            dict(entryId=entry, version=context['version'], correctedQuantity=2, reason='Forbidden duplicate identity'))['allowed'])
        # Historical movements are permanent; ordinary SQL cannot rewrite or erase them.
        for statement in ['DELETE FROM it_asset_stock_movements', 'UPDATE it_asset_stock_entries SET quantity=99']:
            with self.assertRaises(sqlite3.DatabaseError), self.database:
                self.database.execute(statement)

    def test_validation_permissions_and_exact_large_totals(self):
        for changes in [dict(quantity=True), dict(quantity=-1), dict(readyQuantity=6),
                        dict(checks=dict(itemsChecked=False, conditionChecked=True)), dict(quantity=2**53)]:
            with self.subTest(changes=changes):
                self.reject_unchanged(ValueError, receive_stock, dict(self.receipt_payload(), **changes))
        with self.assertRaises(PermissionError):
            receive_stock(self.database, self.owner, '0' * 64, self.receipt_payload())
        large = self.receipt_payload(quantity=2**53-1, ready=0)
        receive_stock(self.database, self.owner, self.token, large)
        self.assertEqual(read_stock_report(self.database, self.owner)['totals']['physicallyHeld'], str(2**53-1))
        self.database.execute("INSERT INTO accounts(id,username,password_hash,mfa_secret,mfa_confirmed) VALUES(2,'stock-reader','unused','unused',1)")
        self.database.execute("INSERT INTO account_permission_overrides VALUES(2,'IT Assets','read')")
        self.database.commit()
        report = read_stock_report(self.database, 2)
        self.assertIsNone(report['classification'])
        self.assertFalse(report['canDrillAggregates'])
        self.assertEqual(report['totals']['physicallyHeld'], str(2**53-1))

    def test_unassigned_device_return_requires_physical_confirmation_and_preparation(self):
        create_device(self.database, self.owner, dict(id='returned', name='Returned Printer', type='Printer',
                      mountType='Unknown', primaryIp='', location='Office'))
        choice = canonical_device_choice(self.database, 'returned')
        returned = dict(operationId=uuid4().hex, deviceId='returned', physicalReturnConfirmed=True,
            version=choice['version'], quantityReturned=1, readyQuantity=0, writeOffQuantity=0,
            returnedOn=self.today, checks=dict(cleanedWorking=False, dataPreparationConfirmed=False),
            writeOffReason='', note='Physically returned')
        self.reject_unchanged(ValueError, return_stock, dict(returned, physicalReturnConfirmed=False))
        return_stock(self.database, self.owner, self.token, returned)
        held = registered_stock_devices(self.database)[0]
        self.assertEqual(held['states'].get('awaiting_preparation'), 1)
        prepared = dict(operationId=uuid4().hex, stockUnitId=held['stockUnitId'], version=held['version'],
                        quantity=1, checkedOn=self.today, checks=self.checks, note='Checked printer data and condition')
        self.reject_unchanged(ValueError, prepare_stock, dict(prepared, checks=dict(cleanedWorking=True, dataPreparationConfirmed=False)))
        prepare_stock(self.database, self.owner, self.token, prepared)
        choice = canonical_device_choice(self.database, 'returned')
        self.assertEqual(choice['states'].get('ready'), 1)
        written = dict(operationId=uuid4().hex, deviceId='returned', version=choice['version'], quantity=1,
                       fromState='ready', writtenOffOn=self.today, reason='Permanently damaged', note='Retain identity')
        result = write_off_stock(self.database, self.owner, self.token, written)
        self.assertEqual(write_off_stock(self.database, self.owner, self.token, written), result)
        self.assertEqual(canonical_device_choice(self.database, 'returned')['states'].get('written_off'), 1)
        self.assertEqual(self.database.execute('SELECT count(*) FROM inventory_devices').fetchone()[0], 1)

    def test_simultaneous_quantity_writers_cannot_oversubscribe_ready_stock(self):
        # Use real stock intake and separate SQLite connections. Test the database
        # guard itself, not just the application writer's stale-version check.
        receipt = receive_stock(self.database, self.owner, self.token,
                                self.receipt_payload(quantity=10, ready=10))
        key = receipt['stockItemId']
        department = self.department['id']
        with tempfile.TemporaryDirectory() as directory:
            filename = Path(directory) / 'stock.sqlite3'
            target = sqlite3.connect(filename)
            try:
                self.database.backup(target)
            finally:
                target.close()

            def issue():
                connection = sqlite3.connect(filename, timeout=5)
                try:
                    connection.execute('PRAGMA foreign_keys=ON')
                    with connection:
                        connection.execute('BEGIN IMMEDIATE')
                        movement = connection.execute(
                            'SELECT coalesce(max(id),0)+1 FROM it_asset_stock_movements'
                        ).fetchone()[0]
                        connection.execute(
                            """INSERT INTO it_asset_stock_entries
                               (movement_id,stock_item_id,quantity,from_state,to_state,department_id,recipient_label)
                               VALUES(?,?,7,'ready','issued',?,'Operations')""",
                            (movement, key, department))
                        connection.execute(
                            """INSERT INTO it_asset_stock_movements
                               (id,operation_key,kind,event_date,actor_id,actor_label)
                               VALUES(?,?,'issued',?,?,'Fictional Owner')""",
                            (movement, uuid4().hex, self.today, self.owner))
                    return True
                except sqlite3.IntegrityError as error:
                    self.assertIn('Stock balances or original issue quantities would be invalid', str(error))
                    return False
                finally:
                    connection.close()

            with ThreadPoolExecutor(max_workers=2) as pool:
                results = list(pool.map(lambda _: issue(), range(2)))
            self.assertEqual(sorted(results), [False, True])
            with sqlite3.connect(filename) as connection:
                self.assertEqual(stock_item(connection, key)['balances']['readyToIssue'], 3)
                self.assertEqual(connection.execute(
                    "SELECT count(*) FROM it_asset_stock_movements WHERE kind='issued'"
                ).fetchone(), (1,))
                self.assertEqual(connection.execute('PRAGMA foreign_key_check').fetchall(), [])
