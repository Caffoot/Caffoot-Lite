"""Check dependency transactions with existing Device storage and grants."""

import json
import sqlite3
import time
import unittest
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.device_saves import create_device
from backend.inventory import ImportRejected, require_legacy_replacement_compatible
from backend.history_permissions import visible_change_history
from backend.infrastructure_dependencies import (
    change_dependency, dependency_trace,
    project_dependencies, require_device_dependencies_resolved,
    validate_dependency_storage,
)
from backend.mfa import code_at, new_secret
from backend.permissions import create_user
from backend.reset_inventory import reset_inventory
from backend.schema import initialise_database
from backend.sessions import login_session
from enabled_inventory import enable_inventory_features


class InfrastructureDependencyTests(unittest.TestCase):
    def setUp(self):
        self.database = sqlite3.connect(":memory:")
        self.addCleanup(self.database.close)
        self.database.execute("PRAGMA foreign_keys = ON")
        initialise_database(self.database)
        enable_inventory_features(self.database)
        self.owner, secret = bootstrap_first_admin(self.database, "owner", "Fictional password")
        confirm_admin_mfa(self.database, self.owner, code_at(secret, time.time()))
        self.secret = secret
        validate_dependency_storage(self.database)
        self.make_device("host", "Server - Physical", typeDetails={
            "serverService_Hypervisor": True, "hypervisorProduct": "KVM"})
        self.make_device("switch", "Switch")
        self.make_device("nas", "NAS")
        self.make_device("laptop", "Laptop", mountType="Not Applicable")
        self.make_device("vm", "Server - Virtual", mountType="Not Applicable", isVirtual=True,
                         virtualHostId="host", virtualPlatform="KVM", status="Powered On")

    def make_device(self, identity, kind, **fields):
        record = dict(id=identity, name=identity, type=kind, location="Office", mountType="Desktop")
        record.update(fields)
        create_device(self.database, self.owner, record)
        return record

    def record(self, source, target, **fields):
        return dict(sourceDeviceId=source, targetDeviceId=target, **fields)

    def add(self, source, target, **fields):
        return change_dependency(self.database, self.owner, None, self.record(source, target, **fields), expected=None)

    def test_additive_migration_preserves_device_json(self):
        old = sqlite3.connect(":memory:")
        self.addCleanup(old.close)
        old.execute("PRAGMA foreign_keys = ON")
        with patch("backend.schema.SCHEMA_VERSION", 37):
            initialise_database(old)
            enable_inventory_features(old)
            owner, secret = bootstrap_first_admin(old, "oldowner", "Fictional password")
            confirm_admin_mfa(old, owner, code_at(secret, time.time()))
            create_device(old, owner, dict(id="old", name="Old Switch", type="Switch",
                                           location="Office", mountType="Desktop"))
        before = old.execute("SELECT * FROM inventory_devices").fetchall()
        initialise_database(old)
        self.assertEqual(old.execute("SELECT MAX(version) FROM schema_migrations").fetchone(), (38,))
        self.assertEqual(old.execute("SELECT * FROM inventory_devices").fetchall(), before)
        self.assertEqual(project_dependencies(old, owner), [])
        self.assertEqual(old.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_direction_cycles_mutual_edges_and_derived_vm(self):
        links = [
            self.add("host", "switch"),
            self.add("switch", "host", dependencyType="Network Infrastructure"),
            self.add("switch", "nas", dependencyType="Storage"),
            self.add("nas", "host", notes="Legacy storage route"),
        ]
        projected = project_dependencies(self.database, self.owner)
        self.assertEqual([row for row in projected if row["derived"]], [{
            "id": "vm-host:vm", "sourceDeviceId": "vm", "targetDeviceId": "host",
            "dependencyType": None, "notes": "", "derived": True, "vmHosting": True,
        }])
        self.assertEqual({row["id"] for row in dependency_trace(projected, "host")},
                         {row["id"] for row in links})
        self.assertEqual({row["id"] for row in dependency_trace(projected, "host", reverse=True)},
                         {row["id"] for row in links} | {"vm-host:vm"})
        self.assertEqual(self.database.execute("SELECT count(*) FROM inventory_dependencies").fetchone(), (4,))
        with self.assertRaisesRegex(ValueError, "hosting dependency"):
            self.add("vm", "host")
        self.add("vm", "host", dependencyType="Storage")
        self.assertEqual(self.database.execute("SELECT count(*) FROM inventory_dependencies").fetchone(), (5,))

    def test_validation_stale_edit_and_reference_integrity(self):
        saved = self.add("host", "nas", notes="Private notes")
        with self.assertRaisesRegex(ImportRejected, "cannot remove documented dependencies"):
            require_legacy_replacement_compatible(self.database)
        before = list(self.database.iterdump())
        for source, target, fields, failure in [
            ("host", "host", {}, "itself"),
            ("host", "laptop", {}, "eligible"),
            ("host", "nosuch", {}, "eligible"),
            ("host", "nas", {"notes": " Private notes "}, "already recorded"),
            ("host", "nas", {"dependencyType": "Other "}, "valid Dependency Type"),
        ]:
            with self.subTest(target=target, fields=fields), self.assertRaisesRegex(ValueError, failure):
                self.add(source, target, **fields)
        with self.assertRaisesRegex(ValueError, "changed"):
            change_dependency(self.database, self.owner, saved["id"], None, expected=dict(saved, notes="stale"))
        with self.assertRaisesRegex(ValueError, "documented dependencies"):
            require_device_dependencies_resolved(self.database, {"id": "nas"})
        with self.assertRaisesRegex(ValueError, "documented dependencies"):
            require_device_dependencies_resolved(self.database, {"id": "nas"}, {"id": "nas", "type": "Laptop"})
        require_device_dependencies_resolved(self.database, {"id": "nas"}, {"id": "nas", "type": "Router"})
        self.assertEqual(list(self.database.iterdump()), before)
        with self.assertRaises(sqlite3.IntegrityError):
            self.database.execute("DELETE FROM inventory_devices WHERE id = 'nas'")
        self.database.rollback()
        changed = change_dependency(self.database, self.owner, saved["id"],
                                    dict(saved, dependencyType="Storage"), expected=saved)
        self.assertEqual(changed["id"], saved["id"])
        self.assertEqual(changed["dependencyType"], "Storage")
        self.assertEqual(changed["notes"], "Private notes")
        change_dependency(self.database, self.owner, saved["id"], None, expected=changed)
        require_device_dependencies_resolved(self.database, {"id": "nas"})
        events = [json.loads(raw) for (raw,) in self.database.execute(
            "SELECT record_json FROM inventory_change_history")]
        self.assertNotIn("Private notes", json.dumps(events))
        dependency_events = [event for event in events if any(
            "Infrastructure Dependency" in change["fields"] for change in event["changes"])]
        self.assertEqual([event["changes"][0]["action"] for event in dependency_events],
                         ["Created", "Updated", "Deleted"])
        self.assertEqual(dependency_events[-1]["changes"][0]["recordSubject"]["id"], "host")
        self.assertEqual(dependency_events[-1]["changes"][0]["before"]["Depends On"], "nas")

    def test_clean_start_clears_links_and_retains_accounts_and_audit(self):
        self.add("host", "switch", notes="Never retained in audit")
        token = login_session(self.database, "owner", "Fictional password",
                              mfa_code=code_at(self.secret, time.time()))
        reset_inventory(self.database, self.owner, session_token=token)
        self.assertEqual(self.database.execute("SELECT count(*) FROM inventory_dependencies").fetchone(), (0,))
        self.assertEqual(self.database.execute("SELECT count(*) FROM inventory_devices").fetchone(), (0,))
        self.assertIsNotNone(self.database.execute("SELECT id FROM accounts WHERE id=?", (self.owner,)).fetchone())
        self.assertEqual(self.database.execute("PRAGMA foreign_key_check").fetchall(), [])
        events = [json.loads(raw) for (raw,) in self.database.execute("SELECT record_json FROM inventory_change_history")]
        self.assertTrue(any(event.get("operationalReset") for event in events))
        self.assertTrue(any("Infrastructure Dependency" in change["fields"]
                            for event in events for change in event["changes"]))
        self.assertNotIn("Never retained in audit", json.dumps(events))

    def test_permission_filter_and_feature_disable(self):
        saved = self.add("host", "switch", notes="Not in history")
        reader = create_user(self.database, self.owner, "reader", "Fictional password")
        self.database.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?", (new_secret(), reader))
        self.database.execute("INSERT INTO account_permission_overrides VALUES (?,'Devices','read')", (reader,))
        self.database.commit()
        self.assertTrue(any(row["id"] == saved["id"] for row in project_dependencies(self.database, reader)))
        with self.assertRaises(PermissionError):
            change_dependency(self.database, reader, saved["id"], None, expected=saved)
        self.database.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=? AND section='Devices'",
                              (reader,))
        self.database.commit()
        self.assertEqual(project_dependencies(self.database, reader), [])
        self.assertFalse(any(change["fields"] == ["Infrastructure Dependency"]
                             for event in visible_change_history(self.database, reader) for change in event["changes"]))
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
        self.database.commit()
        self.assertEqual(project_dependencies(self.database, self.owner), [])
        with self.assertRaises(PermissionError):
            change_dependency(self.database, self.owner, saved["id"], None, expected=saved)
        self.assertEqual(self.database.execute("SELECT count(*) FROM inventory_dependencies").fetchone(), (1,))
