"""Schema-only checks; no application inventory or compatibility claims."""
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import schema
from backend.schema import initialise_database, SCHEMA_VERSION
from backend.service_desk_reads import read_unread_counts


class SchemaTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "test.sqlite3"
        self.connection = sqlite3.connect(self.path)
        self.connection.execute("PRAGMA foreign_keys=ON")

    def tearDown(self):
        self.connection.close()
        self.temp.cleanup()

    def test_initialisation_is_repeatable(self):
        initialise_database(self.connection)
        initialise_database(self.connection)
        versions = [row[0] for row in self.connection.execute(
            "SELECT version FROM schema_migrations ORDER BY version"
        )]
        self.assertEqual(versions, list(range(1, SCHEMA_VERSION + 1)))
        from backend.inventory import read_shared_location_names
        self.assertEqual(read_shared_location_names(self.connection), ['Unknown', 'Mobile Working'])

    def test_reservation_schema_38_copy_repeat_cascade_and_rollback(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 37):
            initialise_database(db)
        db.executemany("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
                       [('a','A','{"id":"a","name":"A"}',0),('b','B','{"id":"b","name":"B"}',1)])
        db.execute("INSERT INTO accounts(id,username,password_hash) VALUES(5,'reader','unused')")
        db.executemany("INSERT INTO device_edit_reservations VALUES(?,?,?,?)",
                       [('a',5,2000000000,2),('b',5,0,3)])
        db.commit()
        before=list(db.iterdump())
        with patch('backend.device_edit_reservations.secrets.token_hex',return_value='a'*64), self.assertRaises(sqlite3.IntegrityError):
            initialise_database(db)
        self.assertEqual(list(db.iterdump()),before)
        initialise_database(db)
        rows=db.execute("SELECT * FROM device_edit_reservations ORDER BY device_id").fetchall()
        self.assertEqual([row[:4] for row in rows],[('a',5,2000000000,2),('b',5,0,3)])
        self.assertEqual(len({row[4] for row in rows}),2)
        for row in rows:self.assertRegex(row[4],r'^[0-9a-f]{64}$')
        self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(),(38,))
        initialise_database(db)
        self.assertEqual(db.execute("SELECT * FROM device_edit_reservations ORDER BY device_id").fetchall(),rows)
        for invalid in (None,'short','F'*64,'g'*64,rows[1][4]):
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("UPDATE device_edit_reservations SET reservation_hash=? WHERE device_id='a'",(invalid,))
            db.rollback()
        with patch.object(schema,'SCHEMA_VERSION',37),self.assertRaisesRegex(RuntimeError,'newer'):
            initialise_database(db)
        self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(),[])
        db.execute("DELETE FROM inventory_devices WHERE id='a'");db.commit()
        self.assertEqual(db.execute("SELECT device_id FROM device_edit_reservations").fetchall(),[('b',)])
        db.execute("DELETE FROM accounts WHERE id=5");db.commit()
        self.assertEqual(db.execute("SELECT * FROM device_edit_reservations").fetchall(),[])

    def test_schema38_marker_requires_constrained_grant_table(self):
        db=self.connection
        initialise_database(db)
        db.execute("DROP TABLE device_edit_reservations");db.commit()
        with self.assertRaisesRegex(RuntimeError,'reservation storage'):
            initialise_database(db)

    def test_mobile_working_is_seeded_once_without_reassigning_equipment(self):
        from backend.inventory import read_shared_location_names
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 33):
            initialise_database(db)
        db.execute("INSERT INTO inventory_settings(key,value_json) VALUES('deviceLocations',?)",
                   (json.dumps(['Unknown', 'Workshop']),))
        record = dict(id='laptop', name='Laptop', type='Laptop', location='Workshop', mountType='Vehicle Mounted')
        raw = json.dumps(record)
        db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES('laptop','Laptop',?,0)", (raw,))
        db.commit()
        initialise_database(db)
        self.assertEqual(read_shared_location_names(db), ['Unknown', 'Workshop', 'Mobile Working'])
        self.assertEqual(db.execute("SELECT record_json FROM inventory_devices WHERE id='laptop'").fetchone(), (raw,))
        db.execute("UPDATE inventory_settings SET value_json=? WHERE key='deviceLocations'", (json.dumps(['Unknown', 'Workshop']),))
        db.commit()
        initialise_database(db)
        self.assertEqual(read_shared_location_names(db), ['Unknown', 'Workshop'])

    def test_mobile_working_reuses_existing_case_insensitive_name(self):
        from backend.inventory import read_shared_location_names
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 33):
            initialise_database(db)
        db.execute("INSERT INTO inventory_settings(key,value_json) VALUES('deviceLocations',?)",
                   (json.dumps(['Unknown', 'mobile working']),))
        db.commit()
        initialise_database(db)
        self.assertEqual(read_shared_location_names(db), ['Unknown', 'mobile working'])

    def test_reject_newer_database_without_downgrade(self):
        initialise_database(self.connection)
        self.connection.execute(
            "INSERT INTO schema_migrations(version) VALUES (999)"
        )
        self.connection.commit()
        with self.assertRaisesRegex(RuntimeError, "newer"):
            initialise_database(self.connection)
        self.assertEqual(
            self.connection.execute(
                "SELECT count(*) FROM schema_migrations WHERE version=999"
            ).fetchone()[0], 1
        )

    def test_device_identity_and_json_constraints(self):
        initialise_database(self.connection)
        self.connection.execute(
            "INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
            ("one", "LAB-01", '{"id":"one"}', 0)
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
                ("two", "lab-01", '{"id":"two"}', 1)
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)",
                ("three", "LAB-03", "{invalid", 2)
            )


    def stock_database(self, version=15):
        # Current startup still supports these numbered upgrades.
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('PRAGMA foreign_keys=ON')
        with patch.object(schema, 'SCHEMA_VERSION', version):
            initialise_database(db)
        return db

    def upgrade_stock_foundation(self, db):
        with patch.object(schema, 'SCHEMA_VERSION', 16):
            initialise_database(db)

    def test_last_trigger_and_migration_marker_failures_roll_back_everything(self):
        for action, name in ((sqlite3.SQLITE_CREATE_TRIGGER, "it_asset_specifications_apply"),
                             (sqlite3.SQLITE_INSERT, "schema_migrations")):
            with self.subTest(name=name):
                db = self.stock_database()
                db.execute("INSERT INTO accounts(username,password_hash) VALUES('fixture','fixture hash')")
                db.commit()
                before = tuple(db.iterdump())
                db.set_authorizer(lambda operation, target, *args:
                                  sqlite3.SQLITE_DENY if (operation, target) == (action, name)
                                  else sqlite3.SQLITE_OK)
                with self.assertRaises(sqlite3.DatabaseError):
                    self.upgrade_stock_foundation(db)
                db.set_authorizer(None)
                self.assertEqual(tuple(db.iterdump()), before)

    def test_unexpected_objects_and_feature_dependencies_fail_without_adoption(self):
        definitions = (
            "CREATE TABLE it_asset_stock_items(unexpected TEXT)",
            "CREATE VIEW IT_ASSET_unexpected AS SELECT 1",
            "CREATE TABLE organisation_features_next(unexpected TEXT)",
            "CREATE INDEX custom_features ON organisation_features(enabled)",
            "CREATE VIEW custom_feature_view AS SELECT * FROM organisation_features",
            "CREATE TABLE custom_link(feature TEXT REFERENCES organisation_features(feature))",
        )
        for definition in definitions:
            with self.subTest(definition=definition):
                db = self.stock_database()
                db.execute(definition)
                db.commit()
                before = tuple(db.iterdump())
                with self.assertRaises(RuntimeError):
                    self.upgrade_stock_foundation(db)
                self.assertEqual(tuple(db.iterdump()), before)

    def test_completed_schema_rejects_missing_guards_and_unexpected_dependencies(self):
        for definition in (
                "DROP TRIGGER it_asset_entries_no_update",
                "CREATE INDEX unexpected_stock_index ON it_asset_stock_items(name)",
                "CREATE VIEW IT_ASSET_unexpected AS SELECT 1"):
            with self.subTest(definition=definition):
                db = self.stock_database(16)
                db.execute(definition)
                db.commit()
                before = tuple(db.iterdump())
                with self.assertRaises(RuntimeError):
                    self.upgrade_stock_foundation(db)
                self.assertEqual(tuple(db.iterdump()), before)

    def test_existing_broken_relationships_are_not_silently_repaired(self):
        db = self.stock_database()
        db.execute("PRAGMA foreign_keys=OFF")
        db.execute("INSERT INTO staff_members(first_name,department_id) VALUES('Fixture','missing')")
        db.commit()
        db.execute("PRAGMA foreign_keys=ON")
        before = tuple(db.iterdump())
        with self.assertRaisesRegex(RuntimeError, "relationships"):
            self.upgrade_stock_foundation(db)
        self.assertEqual(tuple(db.iterdump()), before)

    def test_schema31_addition_preserves_every_original_table_and_restart(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 31):
            schema.initialise_database(db)
        db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES('host','Host','{}',0)")
        db.executemany("INSERT INTO accounts(id,username,password_hash) VALUES(?,?,?)",
                       [(1, 'owner', 'hash'), (2, 'reader', 'hash')])
        ticket = db.execute("""INSERT INTO service_desk_tickets
            (device_id,created_by,created_by_label,category_id,category_label,
             subject,description,created_at,updated_at)
            VALUES('host',1,'Technician',1,'Access Permissions / Folder Access',
                   'Cannot open folder','An existing shared folder fails','2026-11-23','2026-11-23')""").lastrowid
        message = db.execute("""INSERT INTO service_desk_messages
            (ticket_id,kind,actor_id,actor_label,created_at,employee_visible,body)
            VALUES(?,'Reply',1,'Owner','2026-11-28',1,'Original reply')""", (ticket,)).lastrowid
        db.execute("UPDATE accounts SET mfa_confirmed=1,mfa_secret='JBSWY3DPEHPK3PXP' WHERE id=2")
        db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
        db.executemany("INSERT INTO account_permission_overrides VALUES(2,?,'read')", [('Devices',), ('Service Desk',)])
        db.execute("INSERT INTO service_desk_message_reads VALUES(2,?)", (message,))
        db.execute("""INSERT INTO service_desk_attachments(ticket_id,message_id,filename,contents)
            VALUES(?,?,'original.txt',?)""", (ticket, message, b'Original attachment'))
        db.execute("""INSERT INTO service_desk_events(ticket_id,kind,actor_id,actor_label,happened_at,employee_visible,details)
            VALUES(?,'Created',1,'Owner','2026-11-28',1,'{}')""", (ticket,))
        db.commit()
        before = {name: db.execute(f'SELECT * FROM "{name}"').fetchall()
                  for (name,) in db.execute("SELECT name FROM sqlite_schema WHERE type='table'")
                  if name != 'schema_migrations'}
        schema.initialise_database(db)
        self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(), (SCHEMA_VERSION,))
        # The optional location and General Question are additive; ticket identities remain equipment.
        old_locations = next((value for key, value in before['inventory_settings'] if key == 'deviceLocations'), None)
        expected_locations = json.loads(old_locations) if old_locations is not None else ['Unknown']
        if not any(name.casefold() == 'mobile working' for name in expected_locations):
            expected_locations.append('Mobile Working')
            before['inventory_settings'] = [(key, value) for key, value in before['inventory_settings'] if key != 'deviceLocations']
            before['inventory_settings'].append(('deviceLocations', json.dumps(expected_locations, ensure_ascii=False, separators=(',', ':'))))
        before['service_desk_tickets'] = [(*row, 'equipment', None) for row in before['service_desk_tickets']]
        before['service_desk_categories'].append((13, 'General Question', 0))
        self.assertEqual(db.execute('SELECT * FROM organisation_onboarding').fetchall(), [(1, 1)])
        self.assertEqual(db.execute('SELECT * FROM inventory_network_groups').fetchall(), [])
        self.assertEqual(db.execute('SELECT * FROM service_desk_ticket_reads').fetchall(), [])
        for name, rows in before.items():
            actual = db.execute(f'SELECT * FROM "{name}"').fetchall()
            if name == 'inventory_settings':
                self.assertEqual(sorted(actual), sorted(rows), name)
            else:
                self.assertEqual(actual, rows, name)
        self.assertEqual(read_unread_counts(db, 2, 'it')['tickets']['it'], {str(ticket): 1})
        db.executemany('INSERT INTO service_desk_ticket_reads VALUES(?,?)', [(1, ticket), (2, ticket)])
        for values in ((1, ticket), (999, ticket), (2, 999)):
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute('INSERT INTO service_desk_ticket_reads VALUES(?,?)', values)
        db.commit()
        saved = tuple(db.iterdump())
        schema.initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), saved)
        db.execute('DELETE FROM accounts WHERE id=2')
        self.assertEqual(db.execute('SELECT * FROM service_desk_ticket_reads').fetchall(), [(1, ticket)])
        self.assertEqual(db.execute('SELECT * FROM service_desk_message_reads').fetchall(), [])
        db.execute('DELETE FROM service_desk_tickets WHERE id=?', (ticket,))
        self.assertEqual(db.execute('SELECT * FROM service_desk_ticket_reads').fetchall(), [])
        self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
        self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])

    def test_failed_migration_is_atomic_and_marker_storage_and_rollback_fail_closed(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 31):
            schema.initialise_database(db)
        saved = tuple(db.iterdump())
        with patch('backend.schema.validate_ticket_reads', side_effect=RuntimeError('Receipt validation failed')):
            with self.assertRaisesRegex(RuntimeError, 'Receipt validation failed'):
                schema.initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), saved)
        schema.initialise_database(db)
        upgraded = tuple(db.iterdump())
        with patch.object(schema, 'SCHEMA_VERSION', 31):
            with self.assertRaisesRegex(RuntimeError, 'newer'):
                schema.initialise_database(db)
        self.assertEqual(tuple(db.iterdump()), upgraded)
        db.execute('DROP INDEX service_desk_ticket_reads_ticket')
        db.commit()
        with self.assertRaisesRegex(RuntimeError, 'original-request receipt index'):
            schema.initialise_database(db)
        db.execute('DROP TABLE service_desk_ticket_reads')
        db.commit()
        with self.assertRaisesRegex(RuntimeError, 'original-request receipt schema'):
            schema.initialise_database(db)

if __name__ == "__main__":
    unittest.main()
