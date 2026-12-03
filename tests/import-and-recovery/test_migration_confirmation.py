"""Check that inventory migration requires explicit review and confirmation and protects existing data."""
import copy
import json
import sqlite3
import unittest

from backend.import_commit import (
    RestoreCancelled, prepare_restore_confirmation, restore_reviewed_export_offline,
)
from backend.inventory import reconstruct_inventory, stage_inventory
from backend.schema import initialise_database
from test_published_access_point_handoff import published_backup


def migration_export(identifier, version="1.3.3"):
    return json.dumps({
        "caffootBackup": {
            "format": "caffoot-inventory", "schemaVersion": 1,
            "app": "Caffoot Lite", "appVersion": version,
            "exportedAt": "2026-10-29T12:00:00Z",
        },
        "devices": [{"id": identifier, "name": identifier,
                     "type": "Router", "mountType": "Desktop",
                     "location": "Unknown"}],
        "racks": [], "subnets": [], "vlans": [], "ipAllocations": {},
    }).encode()


class MigrationBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        initialise_database(self.db)
        stage_inventory(self.db, {
            "devices": [{"id": "old", "name": "Old"}],
            "racks": [], "subnets": [], "vlans": [], "ipAllocations": {},
        })
        self.before = reconstruct_inventory(self.db)
        self.db.execute("CREATE TABLE user_accounts(id TEXT PRIMARY KEY)")
        self.db.execute("INSERT INTO user_accounts VALUES ('admin')")
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_cancel_and_invalid_version_do_not_write(self):
        with self.assertRaises(RestoreCancelled):
            restore_reviewed_export_offline(self.db, migration_export("new"))
        with self.assertRaisesRegex(ValueError, "v1.3.3 export"):
            restore_reviewed_export_offline(
                self.db, migration_export("new", "1.3.2"), final_confirmed=True,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_successful_import_preserves_accounts(self):
        restore_reviewed_export_offline(
            self.db, migration_export("new"), final_confirmed=True,
        )
        self.assertEqual(reconstruct_inventory(self.db)["devices"][0]["id"], "new")
        self.assertEqual(self.db.execute("SELECT id FROM user_accounts").fetchall(),
                         [("admin",)])

    def test_failed_write_rolls_back_inventory(self):
        self.db.execute("""
            CREATE TRIGGER fail_new BEFORE INSERT ON inventory_devices
            WHEN NEW.id='new'
            BEGIN SELECT RAISE(ABORT,'failed write'); END
        """)
        with self.assertRaises(sqlite3.IntegrityError):
            restore_reviewed_export_offline(
                self.db, migration_export("new"), final_confirmed=True,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)


class MigrationConfirmationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        initialise_database(self.db)
        self.baseline = {
            "devices": [{"id": "existing", "name": "Existing"}],
            "racks": [], "subnets": [], "vlans": [], "ipAllocations": {},
        }
        stage_inventory(self.db, self.baseline)
        self.before = reconstruct_inventory(self.db)

    def tearDown(self):
        self.db.close()

    def test_mounting_review_never_approves_or_writes(self):
        source = published_backup()
        original = copy.deepcopy(source)
        raw = json.dumps(source).encode()
        review = prepare_restore_confirmation(raw)
        self.assertTrue(review["requiresAccessPointMountReview"])
        self.assertNotIn("candidate", review)
        self.assertFalse(review["approved"])
        self.assertFalse(review["persistenceAllowed"])
        self.assertEqual(source, original)
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_confirmation_without_mount_choice_is_cancelled(self):
        raw = json.dumps(published_backup()).encode()
        with self.assertRaises(RestoreCancelled):
            restore_reviewed_export_offline(self.db, raw, final_confirmed=True)
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_choice_without_final_confirmation_is_cancelled(self):
        raw = json.dumps(published_backup()).encode()
        with self.assertRaises(RestoreCancelled):
            restore_reviewed_export_offline(
                self.db, raw,
                access_point_choices=["Ceiling Mounted"],
                final_confirmed=False,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_invalid_mounting_choice_cannot_write(self):
        raw = json.dumps(published_backup()).encode()
        with self.assertRaises(ValueError):
            restore_reviewed_export_offline(
                self.db, raw, access_point_choices=["Rack Mounted"],
                final_confirmed=True,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_invalid_export_cannot_write_even_when_confirmed(self):
        source = published_backup()
        source["caffootBackup"]["appVersion"] = "1.3.2"
        with self.assertRaises(ValueError):
            restore_reviewed_export_offline(
                self.db, json.dumps(source).encode(), final_confirmed=True,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)


def published_legacy_export():
    return json.dumps({
        "caffootBackup": {
            "format": "caffoot-inventory", "schemaVersion": 1,
            "app": "Caffoot Lite", "appVersion": "1.3.3",
            "exportedAt": "2026-10-29T12:00:00Z",
        },
        "devices": [{
            "id": "legacy-laptop", "name": "Laptop", "type": "Laptop",
            "mountType": "Rack Mounted", "location": "Racked",
            "notes": "preserve existing note",
        }],
        "racks": [], "subnets": [], "vlans": [], "ipAllocations": {},
    }).encode()


class LegacyMountingReviewTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        initialise_database(self.db)
        stage_inventory(self.db, {
            "devices": [{"id": "existing", "name": "Existing"}],
            "racks": [], "subnets": [], "vlans": [], "ipAllocations": {},
        })
        self.before = reconstruct_inventory(self.db)
        self.raw = published_legacy_export()

    def tearDown(self):
        self.db.close()

    def test_preview_requires_existing_legacy_review_without_writing(self):
        review = prepare_restore_confirmation(self.raw)
        self.assertTrue(review["requiresLegacyMountReview"])
        self.assertFalse(review["approved"])
        self.assertFalse(review["persistenceAllowed"])
        self.assertEqual(review["candidate"]["devices"][0]["notes"],
                         "preserve existing note")
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_final_confirmation_alone_cannot_skip_legacy_review(self):
        with self.assertRaisesRegex(RestoreCancelled, "Legacy mounting review"):
            restore_reviewed_export_offline(
                self.db, self.raw, final_confirmed=True,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_legacy_review_approval_without_final_confirmation_cannot_write(self):
        with self.assertRaises(RestoreCancelled):
            restore_reviewed_export_offline(
                self.db, self.raw,
                legacy_mount_approved=True, final_confirmed=False,
            )
        self.assertEqual(reconstruct_inventory(self.db), self.before)

    def test_approved_and_confirmed_migration_preserves_historical_fields(self):
        restore_reviewed_export_offline(
            self.db, self.raw,
            legacy_mount_approved=True, final_confirmed=True,
        )
        device = reconstruct_inventory(self.db)["devices"][0]
        self.assertEqual(device["id"], "legacy-laptop")
        self.assertEqual(device["mountType"], "Desktop")
        self.assertEqual(device["location"], "Unknown")
        self.assertEqual(device["notes"], "preserve existing note")


if __name__ == "__main__":
    unittest.main()
