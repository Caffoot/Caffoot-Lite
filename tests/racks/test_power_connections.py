"""Exercise documented power feeds against the existing application database."""

import json
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at, new_secret
from backend.permissions import create_user
from backend.power_connections import (
    delete_power_connection,
    protect_power_equipment_change, read_power_connections, save_power_connection,
    validate_power_connection_storage, validate_power_cycles,
)
from backend.schema import initialise_database
from enabled_inventory import enable_inventory_features


class PowerConnectionTests(unittest.TestCase):

    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys=ON')
        initialise_database(self.db)
        enable_inventory_features(self.db)
        self.owner, secret = bootstrap_first_admin(self.db, 'power-owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.owner, code_at(secret, time.time()))
        self.db.execute("INSERT INTO connected_locations VALUES ('office','Office'), ('store','Store')")
        self.db.execute("""
            INSERT INTO connected_wall_sockets VALUES
            ('wall','office','power','A12','a12'),
            ('network','office','network','A12','a12'),
            ('other-wall','store','power','A12','a12')
        """)
        for order, (identity, kind, fields) in enumerate((
                ('ups', 'UPS', {'powerOutlets': '8', 'powerInputCount': 4}),
                ('pdu', 'PDU', {'pduOutletCount': 4, 'powerInputCount': 4}),
                ('server', 'Server - Physical', {'powerInputCount': 4}),
                ('switch', 'Switch', {'powerInputCount': 4}),
                ('desktop', 'Desktop', {}),
        )):
            record = dict(id=identity, name=identity, type=kind, typeDetails=fields)
            self.db.execute(
                'INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES (?,?,?,?)',
                (identity, identity, json.dumps(record), order))
        accessory = dict(id='rack-pdu', name='Rack PDU', type='pdu_horizontal', pduOutletCount=8)
        self.db.execute("""
            INSERT INTO inventory_rack_accessories(id,rack_id,record_json,ordinal) VALUES (?,?,?,0)
        """, ('rack-pdu', 'rack', json.dumps(accessory)))
        self.db.commit()

    def record(self, identity='feed', **options):
        record = dict(id=identity, inputDeviceId='server', inputAccessoryId=None, inputNumber=1,
                      sourceDeviceId='ups', sourceAccessoryId=None, sourceLocationId=None,
                      sourceSocketId=None, outletNumber=None)
        return record | options

    def save(self, record, *, expected=None, edges=(), account=None, audit=None):
        return save_power_connection(self.db, account or self.owner, record, expected=expected,
                                     documented_poe_edges=edges, audit=audit)

    def test_multiple_inputs_and_unknown_outlets_do_not_conflict(self):
        first = self.save(self.record(outletNumber=2))
        second = self.save(self.record('secondary', inputNumber=2))
        third = self.save(self.record('third', inputDeviceId='switch'))
        self.assertCountEqual(read_power_connections(self.db, self.owner), [first, second, third])
        with self.assertRaisesRegex(ValueError, 'already in use'):
            self.save(self.record('duplicate', inputDeviceId='switch', inputNumber=2, outletNumber=2))
        with self.assertRaisesRegex(ValueError, 'already in use'):
            self.save(self.record('duplicate'))
        with self.assertRaisesRegex(ValueError, 'documented outlet count'):
            self.save(self.record('bad', inputNumber=3, outletNumber=9))
        self.assertCountEqual(read_power_connections(self.db, self.owner), [first, second, third])

    def test_unnumbered_input_does_not_invent_a_psu_number(self):
        feed = self.save(self.record(inputNumber=None))
        self.assertIsNone(feed['inputNumber'])
        self.save(self.record('documented-input', inputNumber=1))
        with self.assertRaisesRegex(ValueError, 'already in use'):
            self.save(self.record('duplicate-unnumbered', inputNumber=None))
        self.assertIn(feed, read_power_connections(self.db, self.owner))

    def test_numbered_input_requires_confirmed_count_and_preserves_existing_feeds(self):
        old = self.save(self.record('unnumbered', inputNumber=None))
        numbered = self.save(self.record('numbered', inputNumber=4))
        with self.assertRaisesRegex(ValueError, 'within the documented Hardware count'):
            self.save(self.record('out-of-range', inputNumber=5))
        previous = {'id': 'server', 'type': 'Server - Physical', 'typeDetails': {'powerInputCount': 4}}
        for count in (3, None):
            candidate = previous | {'typeDetails': {'powerInputCount': count} if count else {}}
            with self.assertRaisesRegex(ValueError, 'documented power input connections'):
                protect_power_equipment_change(self.db, previous, candidate)
        protect_power_equipment_change(self.db, previous, previous | {'typeDetails': {'powerInputCount': 5}})
        self.assertCountEqual(read_power_connections(self.db, self.owner), [old, numbered])

    def test_large_confirmed_count_preserves_high_input_numbers(self):
        record = {'id': 'server', 'name': 'server', 'type': 'Server - Physical',
                  'typeDetails': {'powerInputCount': '1000000'}}
        self.db.execute('UPDATE inventory_devices SET record_json=? WHERE id=?', (json.dumps(record), 'server'))
        self.db.commit()
        saved = self.save(self.record(inputNumber=1000000))
        self.assertEqual(saved['inputNumber'], 1000000)
        with self.assertRaisesRegex(ValueError, 'within the documented Hardware count'):
            self.save(self.record('past-count', inputNumber=1000001))

    def test_legacy_numbered_feed_without_count_can_reopen_but_not_gain_unconfirmed_inputs(self):
        legacy = self.save(self.record('legacy', inputNumber=3))
        self.db.execute(
            "UPDATE inventory_devices SET record_json=json_remove(record_json,'$.typeDetails.powerInputCount') WHERE id='server'")
        self.db.commit()
        validate_power_connection_storage(self.db)
        self.save(legacy | {'outletNumber': 2}, expected=legacy)
        with self.assertRaisesRegex(ValueError, 'within the documented Hardware count'):
            self.save(self.record('unconfirmed', inputNumber=4))

    def test_wall_location_without_device_and_named_socket_occupancy(self):
        first = self.save(self.record(sourceDeviceId=None, sourceLocationId='office'))
        self.assertIsNone(first['sourceSocketId'])
        named = self.save(self.record('named', sourceDeviceId=None, sourceLocationId='office',
                                     inputNumber=2, sourceSocketId='wall'))
        with self.assertRaisesRegex(ValueError, 'already in use'):
            self.save(self.record('occupied', sourceDeviceId=None, sourceLocationId='office',
                                  inputNumber=3, sourceSocketId='wall'))
        for socket in ('network', 'other-wall'):
            with self.assertRaisesRegex(ValueError, 'power socket at the selected location'):
                self.save(self.record('wrong-socket', sourceDeviceId=None, sourceLocationId='office',
                                      inputNumber=3, sourceSocketId=socket))
        self.assertCountEqual(read_power_connections(self.db, self.owner), [first, named])

    def test_location_name_resolves_in_the_save_transaction_and_auth_checks_first(self):
        entry = self.record(inputNumber=None, sourceDeviceId=None)
        reader = create_user(self.db, self.owner, 'no-power-edit', 'Fictional password')
        self.db.execute("""
            INSERT INTO inventory_settings (key,value_json) VALUES ('deviceLocations',?)
            ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json
        """, (json.dumps(['Store Annex', 'Test Room']),))
        self.db.commit()

        with self.assertRaises(PermissionError):
            save_power_connection(self.db, reader, entry, source_location='Store Annex', documented_poe_edges=())
        self.assertIsNone(self.db.execute("SELECT id FROM connected_locations WHERE name='Store Annex'").fetchone())
        invalid = entry | {'inputDeviceId': 'desktop'}
        with self.assertRaisesRegex(ValueError, 'eligible physical'):
            save_power_connection(self.db, self.owner, invalid, source_location='Test Room', documented_poe_edges=())
        self.assertIsNone(self.db.execute("SELECT id FROM connected_locations WHERE name='Test Room'").fetchone())
        saved = save_power_connection(self.db, self.owner, entry, source_location='Store Annex',
                                      documented_poe_edges=())
        self.assertEqual(saved['sourceLocationId'], self.db.execute(
            "SELECT id FROM connected_locations WHERE name='Store Annex'").fetchone()[0])

    def test_conventional_and_explicit_poe_cycles_rollback(self):
        upstream = self.save(self.record('upstream', inputDeviceId='pdu'))
        with self.assertRaisesRegex(ValueError, 'circular power path'):
            self.save(self.record(inputDeviceId='ups', sourceDeviceId='pdu'))
        with self.assertRaisesRegex(ValueError, 'circular power path'):
            self.save(self.record(inputDeviceId='ups', sourceDeviceId='ups'))
        with self.assertRaisesRegex(ValueError, 'circular power path'):
            validate_power_cycles(self.db, [('pdu', 'ups')])
        first = self.save(self.record('switch-feed', inputDeviceId='switch', sourceDeviceId='pdu'))
        with self.assertRaisesRegex(ValueError, 'circular power path'):
            self.save(self.record('cycle', inputDeviceId='ups', sourceDeviceId='pdu'),
                      edges=(('switch', 'ups'),))
        # Switching, discovery and capability are not represented by the graph.
        validate_power_cycles(self.db)
        self.assertCountEqual(read_power_connections(self.db, self.owner), [upstream, first])

    def test_accessory_scope_edit_projection_and_old_participant(self):
        row = self.save(self.record(sourceDeviceId=None, sourceAccessoryId='rack-pdu', outletNumber=1))
        reader = create_user(self.db, self.owner, 'device-reader', 'Fictional password')
        self.db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',
                        (new_secret(), reader))
        self.db.execute("INSERT INTO account_permission_overrides VALUES (?,'Devices','edit')", (reader,))
        self.db.commit()
        self.assertEqual(read_power_connections(self.db, reader), [])
        with self.assertRaises(PermissionError):
            self.save(self.record(), expected=row, account=reader)
        with self.assertRaises(PermissionError):
            delete_power_connection(self.db, reader, row['id'], expected=row)
        self.assertEqual(read_power_connections(self.db, self.owner), [row])
        self.db.execute("INSERT INTO account_permission_overrides VALUES (?,'Racks','read')", (reader,))
        self.db.commit()
        self.assertEqual(read_power_connections(self.db, reader), [row])
        with self.assertRaises(PermissionError):
            delete_power_connection(self.db, reader, row['id'], expected=row)

    def test_stale_and_ineligible_changes_preserve_record_and_can_disconnect(self):
        original = self.save(self.record(outletNumber=2))
        for kwargs in (dict(inputDeviceId='desktop'), dict(sourceDeviceId='server'),
                       dict(inputNumber=True), dict(outletNumber='2')):
            with self.assertRaises(ValueError):
                self.save(self.record('invalid', **kwargs))
        with self.assertRaisesRegex(ValueError, 'changed'):
            self.save(self.record(outletNumber=3))
        with self.assertRaisesRegex(ValueError, 'selected power input'):
            self.save(self.record(inputNumber=2), expected=original)
        with self.assertRaisesRegex(ValueError, 'changed'):
            delete_power_connection(self.db, self.owner, 'feed', expected={})
        delete_power_connection(self.db, self.owner, 'feed', expected=original)
        self.assertEqual(read_power_connections(self.db, self.owner), [])
        self.assertEqual(self.db.execute('SELECT count(*) FROM inventory_devices').fetchone(), (5,))

    def test_equipment_guard_preserves_references_and_owned_outlets(self):
        row = self.save(self.record(sourceDeviceId=None, sourceAccessoryId='rack-pdu', outletNumber=4))
        pdu = dict(id='rack-pdu', type='pdu_horizontal', pduOutletCount=8)
        for candidate in (None, dict(pdu, type='shelf')):
            with self.assertRaisesRegex(ValueError, 'documented power'):
                protect_power_equipment_change(self.db, pdu, candidate, accessory=True)
        with self.assertRaisesRegex(ValueError, 'outlet count'):
            protect_power_equipment_change(self.db, pdu, dict(pdu, pduOutletCount=3), accessory=True)
        protect_power_equipment_change(self.db, pdu, dict(pdu, pduOutletCount=4), accessory=True)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM inventory_devices WHERE id='server'")
        self.assertEqual(read_power_connections(self.db, self.owner), [row])

    def test_failed_audit_rolls_back_the_write(self):
        def audit(*_):
            raise RuntimeError('Audit failed')

        with self.assertRaisesRegex(RuntimeError, 'Audit failed'):
            self.save(self.record(), audit=audit)
        self.assertEqual(read_power_connections(self.db, self.owner), [])
