"""Prove additive account-owned storage, migration rollback and repeat safety."""
import json
import sqlite3
import unittest
from unittest.mock import patch
from backend import schema
from backend.schema import initialise_database


class Schema37Tests(unittest.TestCase):
    def test_upgrade_repeat_and_account_cascade_preserve_inventory(self):
        db=sqlite3.connect(':memory:');self.addCleanup(db.close)
        with patch.object(schema,'SCHEMA_VERSION',36):initialise_database(db)
        raw='{"id":"old","name":"Original","typeDetails":{"historical":"Keep"}}'
        db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES('old','Original',?,0)",(raw,))
        db.execute("INSERT INTO accounts(id,username,password_hash) VALUES(99,'reader','unused')");db.commit()
        before={name:db.execute(f'SELECT * FROM "{name}"').fetchall() for (name,) in db.execute("SELECT name FROM sqlite_schema WHERE type='table'") if name!='schema_migrations'}
        with patch.object(schema, "SCHEMA_VERSION", 37):
            initialise_database(db)
        for name,rows in before.items():self.assertEqual(db.execute(f'SELECT * FROM "{name}"').fetchall(),rows,name)
        db.execute('PRAGMA foreign_keys=ON')
        db.execute("INSERT INTO device_inventory_view_preferences VALUES(99,0,NULL,'[]')")
        db.execute("INSERT INTO device_duplication_operations VALUES(99,'operation','digest','[]',0)");db.commit()
        with patch.object(schema, "SCHEMA_VERSION", 37):
            initialise_database(db)
        self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(),(37,))
        self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(),[])
        db.execute('DELETE FROM accounts WHERE id=99');db.commit()
        for table in ('device_inventory_view_preferences','device_duplication_operations'):
            self.assertEqual(db.execute(f'SELECT * FROM {table}').fetchall(),[])
        self.assertEqual(db.execute("SELECT record_json FROM inventory_devices WHERE id='old'").fetchone(),(raw,))

    def test_migration_failure_rolls_back_new_tables(self):
        db=sqlite3.connect(':memory:');self.addCleanup(db.close)
        with patch.object(schema,'SCHEMA_VERSION',36):initialise_database(db)
        from backend.device_preferences_schema import migrate_device_preferences
        def failed(connection):
            migrate_device_preferences(connection)
            raise RuntimeError('Injected migration failure')
        with patch('backend.device_preferences_schema.migrate_device_preferences',failed):
            with patch.object(schema, "SCHEMA_VERSION", 37):
                with self.assertRaisesRegex(RuntimeError,'Injected'):initialise_database(db)
        self.assertEqual(db.execute('SELECT max(version) FROM schema_migrations').fetchone(),(36,))
        self.assertEqual(db.execute("SELECT name FROM sqlite_schema WHERE name IN ('device_inventory_view_preferences','device_duplication_operations') AND type='table'").fetchall(),[])
        with patch.object(schema, "SCHEMA_VERSION", 37):
            initialise_database(db)
