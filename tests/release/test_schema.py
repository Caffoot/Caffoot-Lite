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

    def test_management_marker_preserves_schema_40_and_refuses_older_readers(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 40):
            initialise_database(db)
        before = list(db.iterdump())
        initialise_database(db)
        upgraded = list(db.iterdump())
        self.assertEqual([line for line in upgraded if not line.startswith(
            'INSERT INTO "schema_migrations" VALUES(41,')], before)
        with patch.object(schema, 'SCHEMA_VERSION', 40), self.assertRaisesRegex(RuntimeError, 'newer'):
            initialise_database(db)
        self.assertEqual(list(db.iterdump()), upgraded)
        clone = sqlite3.connect(':memory:')
        self.addCleanup(clone.close)
        db.backup(clone)
        initialise_database(clone)
        self.assertEqual(list(clone.iterdump()), upgraded)

    def test_schema_40_adopts_only_scoped_unique_matches(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 39):
            initialise_database(db)
        for ordinal, parent in enumerate(['a', 'b', 'b', 'c']):
            record = dict(id=str(ordinal), parentId=parent, vlan=10)
            db.execute('INSERT INTO inventory_subnets VALUES(?,?,?)', (str(ordinal), json.dumps(record), ordinal))
        for ordinal, parent in enumerate(['a', 'b', '']):
            record = dict(id=parent or 'legacy', parentId=parent, vlanId=10, name='Office')
            db.execute('INSERT INTO inventory_vlans VALUES(?,?,?)', (record['id'], json.dumps(record), ordinal))
        db.commit()
        before = db.execute('SELECT * FROM inventory_subnets').fetchall()
        self.assertEqual(SCHEMA_VERSION, 41)
        initialise_database(db)
        initialise_database(db)
        self.assertEqual(db.execute('SELECT * FROM subnet_vlans').fetchall(), [('0','a')])
        self.assertEqual(db.execute('SELECT * FROM inventory_subnets').fetchall(), before)
        self.assertFalse(db.execute('SELECT * FROM physical_links').fetchall())
        with patch.object(schema, 'SCHEMA_VERSION', 39), self.assertRaisesRegex(RuntimeError, 'newer'):
            initialise_database(db)

    @patch.object(schema, 'SCHEMA_VERSION', 39)
    def test_marker_39_preserves_records_and_refuses_older_writers(self):
        db = self.connection
        with patch.object(schema, 'SCHEMA_VERSION', 38):
            initialise_database(db)
        db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES('a','A',?,0)",
                   ('{"id":"a","name":"A","portInventory":"historical"}',))
        db.execute("INSERT INTO inventory_batch1_devices VALUES('a',?)", ('{"portGroups":[]}',))
        db.commit()
        before = list(db.iterdump())
        initialise_database(db)
        self.assertEqual(schema.SCHEMA_VERSION, 39)
        after = list(db.iterdump())
        applied = db.execute('SELECT applied_at FROM schema_migrations WHERE version=39').fetchone()[0]
        self.assertRegex(applied, r'^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$')
        self.assertEqual([line for line in after if line not in before],
                         [f'''INSERT INTO "schema_migrations" VALUES(39,'{applied}');'''])
        self.assertTrue(all(line in after for line in before))
        with patch.object(schema, 'SCHEMA_VERSION', 38), self.assertRaisesRegex(RuntimeError, 'newer'):
            initialise_database(db)
        initialise_database(db)
        self.assertEqual(list(db.iterdump()), after)
        db.execute("UPDATE inventory_batch1_devices SET details=?", ('{"portInventory":{"version":2}}',))
        db.commit()
        with self.assertRaisesRegex(RuntimeError, 'port inventory version'):
            initialise_database(db)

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
        # The marker belongs to the same transaction as the rebuilt table.
        db.execute("""CREATE TRIGGER reject_reservation_marker BEFORE INSERT ON schema_migrations
                      WHEN NEW.version=38 BEGIN SELECT RAISE(ABORT,'Fictional marker failure'); END""")
        db.commit()
        before_marker=list(db.iterdump())
        with self.assertRaisesRegex(sqlite3.IntegrityError,'Fictional marker failure'):
            initialise_database(db)
        self.assertEqual(list(db.iterdump()),before_marker)
        db.execute('DROP TRIGGER reject_reservation_marker');db.commit()
        def other_tables():
            return {name:(sql,db.execute('SELECT * FROM "'+name+'"').fetchall())
                    for name,sql in db.execute("SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'")
                    if name not in ('schema_migrations','device_edit_reservations')}
        other_before=other_tables()
        markers=db.execute('SELECT * FROM schema_migrations ORDER BY version').fetchall()
        initialise_database(db)
        from backend.infrastructure_schema import TABLES
        other_after = other_tables()
        self.assertEqual(set(other_after) - set(other_before), set(TABLES))
        for table in TABLES:
            self.assertEqual(other_after.pop(table)[1], [])
        self.assertEqual(other_after, other_before)
        self.assertEqual(db.execute('SELECT * FROM schema_migrations WHERE version<38 ORDER BY version').fetchall(),markers)
        rows=db.execute("SELECT * FROM device_edit_reservations ORDER BY device_id").fetchall()
        self.assertEqual([row[:4] for row in rows],[('a',5,2000000000,2),('b',5,0,3)])
        self.assertEqual(len({row[4] for row in rows}),2)
        for row in rows:self.assertRegex(row[4],r'^[0-9a-f]{64}$')
        self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(),(SCHEMA_VERSION,))
        fresh=sqlite3.connect(':memory:')
        self.addCleanup(fresh.close)
        initialise_database(fresh)
        for pragma in ('table_info','foreign_key_list','index_list'):
            self.assertEqual(db.execute('PRAGMA '+pragma+'(device_edit_reservations)').fetchall(),
                             fresh.execute('PRAGMA '+pragma+'(device_edit_reservations)').fetchall())
        self.assertEqual(db.execute("SELECT sql FROM sqlite_schema WHERE name='device_edit_reservations'").fetchone(),
                         fresh.execute("SELECT sql FROM sqlite_schema WHERE name='device_edit_reservations'").fetchone())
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

    def test_reservation_hash_constraint_and_startup_check_full_stored_value(self):
        malformed=(None,'a'*63,'a'*65,'A'*64,'g'*64,'ａ'*64,b'a'*64,'a'*63+' ',123,
                   'a'*64+'\x00','a'*64+'\x00z','a'*32+'\x00'+'b'*31)
        for encoding in ('UTF-8','UTF-16le'):
            with self.subTest(encoding=encoding):
                db=sqlite3.connect(':memory:')
                self.addCleanup(db.close)
                db.execute("PRAGMA encoding='"+encoding+"'")
                db.execute('PRAGMA foreign_keys=ON')
                initialise_database(db)
                db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES('a','A',?,0)", ('{"id":"a","name":"A"}',))
                db.execute("INSERT INTO accounts(id,username,password_hash) VALUES(5,'fictional','unused')")
                db.execute("INSERT INTO device_edit_reservations VALUES('a',5,300,2,?)",('a'*64,))
                db.commit()
                facts=db.execute('SELECT * FROM device_edit_reservations').fetchall()
                for value in malformed:
                    with self.assertRaises(sqlite3.IntegrityError):
                        db.execute("UPDATE device_edit_reservations SET reservation_hash=? WHERE device_id='a'",(value,))
                    db.rollback()
                initialise_database(db)
                self.assertEqual(db.execute('SELECT * FROM device_edit_reservations').fetchall(),facts)
                # Deliberately bypass CHECK only in this disposable database.
                # Startup must independently refuse the complete malformed stored value.
                for value in ('a'*64+'\x00','a'*64+'\x00z','A'*64,b'a'*64):
                    db.execute('PRAGMA ignore_check_constraints=ON')
                    db.execute("UPDATE device_edit_reservations SET reservation_hash=? WHERE device_id='a'",(value,))
                    db.commit()
                    db.execute('PRAGMA ignore_check_constraints=OFF')
                    before=list(db.iterdump())
                    rows=db.execute('SELECT * FROM device_edit_reservations').fetchall()
                    with self.assertRaisesRegex(RuntimeError,'reservation identity is invalid'):
                        initialise_database(db)
                    self.assertEqual(list(db.iterdump()),before)
                    self.assertEqual(db.execute('SELECT * FROM device_edit_reservations').fetchall(),rows)
                db.execute("UPDATE device_edit_reservations SET reservation_hash=? WHERE device_id='a'",('a'*64,))
                db.commit()
                initialise_database(db)
                self.assertEqual(db.execute('SELECT * FROM device_edit_reservations').fetchall(),facts)

    def test_reservation_schema38_refuses_both_earlier_draft_layouts(self):
        # Exact previous unreleased five-column constraint and the abandoned
        # Connected Infrastructure draft's four-column reservation shape.
        old_five_columns="""CREATE TABLE device_edit_reservations (
            device_id TEXT PRIMARY KEY REFERENCES inventory_devices(id) ON DELETE CASCADE,
            account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL,
            base_revision INTEGER NOT NULL DEFAULT 0,
            reservation_hash TEXT NOT NULL UNIQUE CHECK(
                typeof(reservation_hash)='text' AND length(reservation_hash)=64
                AND reservation_hash NOT GLOB '*[^0-9a-f]*')
        )"""
        for five_columns in (False,True):
            for populated in (False,True):
                with self.subTest(five_columns=five_columns,populated=populated):
                    db=sqlite3.connect(':memory:')
                    self.addCleanup(db.close)
                    db.execute('PRAGMA foreign_keys=ON')
                    with patch.object(schema,'SCHEMA_VERSION',37):
                        initialise_database(db)
                    db.execute('INSERT INTO schema_migrations(version) VALUES(38)')
                    if five_columns:
                        db.execute('DROP TABLE device_edit_reservations')
                        db.execute(old_five_columns)
                    if populated:
                        db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES('a','A',?,0)",('{"id":"a","name":"A"}',))
                        db.execute("INSERT INTO accounts(id,username,password_hash) VALUES(5,'fictional','unused')")
                        if five_columns:
                            db.execute("INSERT INTO device_edit_reservations VALUES('a',5,300,2,?)",('a'*64,))
                        else:
                            db.execute("INSERT INTO device_edit_reservations VALUES('a',5,300,2)")
                    db.commit()
                    before=list(db.iterdump())
                    with self.assertRaisesRegex(RuntimeError,'reservation storage'):
                        initialise_database(db)
                    self.assertEqual(list(db.iterdump()),before)
                    self.assertEqual(db.execute('PRAGMA foreign_keys').fetchone(),(1,))
                    self.assertFalse(db.in_transaction)
        initialise_database(self.connection)
        self.connection.execute('INSERT INTO schema_migrations(version) VALUES(?)', (SCHEMA_VERSION + 1,))
        self.connection.commit()
        before=list(self.connection.iterdump())
        with self.assertRaisesRegex(RuntimeError,'newer'):
            initialise_database(self.connection)
        self.assertEqual(list(self.connection.iterdump()),before)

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
