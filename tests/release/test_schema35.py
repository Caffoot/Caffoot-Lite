"""Schema 35 preserves old tickets and installs both features in one transaction."""
import sqlite3
import unittest
from unittest.mock import patch
from backend import schema


class Schema35Tests(unittest.TestCase):
    def database(self, version=34):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('PRAGMA foreign_keys=ON')
        with patch.object(schema, 'SCHEMA_VERSION', version):
            schema.initialise_database(db)
        return db

    def test_old_empty_and_populated_installations_preserve_choices(self):
        for populated in (False, True):
            with self.subTest(populated=populated):
                db = self.database()
                db.execute("UPDATE organisation_features SET enabled=1 WHERE feature IN ('suppliers','ipam')")
                if populated:
                    db.execute("INSERT INTO inventory_devices VALUES('old','Saved Device','{}',0,0)")
                db.commit()
                choices = db.execute('SELECT * FROM organisation_features').fetchall()
                schema.initialise_database(db)
                self.assertEqual(db.execute('SELECT * FROM organisation_onboarding').fetchall(), [(1, 1)])
                self.assertEqual(db.execute('SELECT * FROM organisation_features').fetchall(), choices)
                if populated:
                    self.assertEqual(db.execute('SELECT * FROM inventory_devices').fetchall(), [('old','Saved Device','{}',0,0)])

    def test_hidden_general_question_and_category_ids_are_retained(self):
        db = self.database()
        db.execute("INSERT INTO service_desk_categories VALUES(41,'general question',1)")
        db.commit()
        categories = db.execute('SELECT * FROM service_desk_categories').fetchall()
        schema.initialise_database(db)
        self.assertEqual(db.execute('SELECT * FROM service_desk_categories').fetchall(), categories)

    def test_rebuild_keeps_sequence_and_every_dependent_row(self):
        db = self.database()
        db.execute("INSERT INTO inventory_devices VALUES('old','Saved Device','{}',0,0)")
        db.execute("INSERT INTO accounts(id,username,password_hash) VALUES(1,'reader','hash')")
        db.execute("""INSERT INTO service_desk_tickets(id,device_id,created_by,created_by_label,
            category_id,category_label,subject,description,created_at,updated_at,affected_software)
            VALUES(7,'old',1,'Creator',10,'Software / Applications','Subject','Original','2026-12-01','2026-12-01','Editor')""")
        db.execute("""INSERT INTO service_desk_messages VALUES(11,7,'Resolution Note',1,1,'Creator','2026-12-01',NULL,'Resolved')""")
        db.execute("""INSERT INTO service_desk_events VALUES(21,7,'Closed',1,'Creator','2026-12-01',1,'{}','{}')""")
        db.execute("INSERT INTO service_desk_closures VALUES(1,7,21,11,NULL,60)")
        db.execute("INSERT INTO service_desk_attachments VALUES(1,7,11,'saved.txt',X'6162')")
        db.execute('INSERT INTO service_desk_ticket_reads VALUES(1,7)')
        db.execute('INSERT INTO service_desk_message_reads VALUES(1,11)')
        db.execute("UPDATE sqlite_sequence SET seq=93 WHERE name='service_desk_tickets'")
        db.commit()
        tables = ('service_desk_tickets','service_desk_messages','service_desk_events','service_desk_closures',
                  'service_desk_attachments','service_desk_ticket_reads','service_desk_message_reads')
        before = {name: db.execute(f'SELECT * FROM {name}').fetchall() for name in tables}
        schema.initialise_database(db)
        for name, rows in before.items():
            self.assertEqual(db.execute(f'SELECT * FROM {name}').fetchall(),
                             [(*row, 'equipment', None) for row in rows] if name == 'service_desk_tickets' else rows)
        self.assertEqual(db.execute("SELECT seq FROM sqlite_sequence WHERE name='service_desk_tickets'").fetchone(), (93,))
        self.assertEqual(db.execute('PRAGMA foreign_keys').fetchone(), (1,))
        self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
        self.assertEqual(db.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
        for field, value in (('ticket_kind', "'general'"), ('requester_account_id','1'), ('employee_id','NULL')):
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute(f'UPDATE service_desk_tickets SET {field}={value} WHERE id=7')
        db.rollback()
        schema.initialise_database(db)

    def test_migration_failure_rolls_back_complete_batch_and_restores_foreign_keys(self):
        db = self.database()
        before = list(db.iterdump())
        with patch('backend.service_desk_schema.migrate_general_requests', side_effect=RuntimeError('Fictional failure')):
            with self.assertRaises(RuntimeError):
                schema.initialise_database(db)
        self.assertEqual(list(db.iterdump()), before)
        self.assertEqual(db.execute('PRAGMA foreign_keys').fetchone(), (1,))

    def test_missing_onboarding_or_identity_guard_fails_closed(self):
        for sql in ('DELETE FROM organisation_onboarding', 'DROP TRIGGER service_desk_ticket_identity_update'):
            db = self.database(35)
            db.execute(sql)
            db.commit()
            with self.assertRaises(RuntimeError):
                schema.initialise_database(db)
