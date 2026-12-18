"""Verify explicit physical port VLAN membership in the inventory database."""
import json
import sqlite3
import time
import unittest
from unittest.mock import patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.advanced_inventory_storage import read_advanced_inventory
from backend import schema
from backend.collection_saves import (
    StaleIpamReview, change_inventory_record, change_ipam_subnet_and_vlan_records,
)
from backend.device_saves import create_device, save_reserved_device
from backend.inventory import ImportRejected, require_legacy_replacement_compatible
from backend.mfa import code_at, new_secret
from backend.network_connectivity import (
    create_network_connectivity_tables, create_wall_sockets,
    guard_device_network_endpoints, resolve_network_endpoint,
)
from backend.permissions import create_user
from backend.reset_inventory import reset_inventory
from backend.schema import initialise_database
from backend.sessions import login_session
from backend.vlan_memberships import (
    NOT_A_MEMBER, NOT_RECORDED, SELECTED, create_vlan_membership_tables,
    has_vlan_membership_data, has_vlan_membership_storage, read_vlan_memberships,
    require_vlan_unreferenced,
    save_vlan_membership, stage_vlan_membership, validate_vlan_membership_storage,
)
from enabled_inventory import enable_inventory_features


def choices(untagged=NOT_RECORDED, untagged_id=None, tagged=NOT_RECORDED, tagged_ids=()):
    return dict(untaggedState=untagged, untaggedVlanId=untagged_id,
                taggedState=tagged, taggedVlanIds=list(tagged_ids))


class VlanMembershipTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.execute("PRAGMA foreign_keys=ON")
        initialise_database(self.db)
        enable_inventory_features(self.db)
        self.owner, secret = bootstrap_first_admin(self.db, "owner", "Fictional password")
        self.secret = secret
        confirm_admin_mfa(self.db, self.owner, code_at(secret, time.time()))
        # Exercise the actual Connected Infrastructure table definitions even
        # when running independently of the release migration.
        if not has_vlan_membership_storage(self.db):
            with self.db:
                self.db.execute("BEGIN IMMEDIATE")
                create_network_connectivity_tables(self.db)
                create_vlan_membership_tables(self.db)

        self.device = dict(id="switch", name="Fictional Switch", type="Switch",
                           mountType="On A Desk", location="Office", primaryIp="")
        self.group_id = "new-00000000000000000000000000000001"
        create_device(self.db, self.owner, self.device, networking={
            "details": {"portGroups": [dict(id=self.group_id, portType="RJ45", count=4, firstPortNumber=1)]},
            "reviews": {},
        })
        rack = dict(id="rack", name="Fictional Rack", heightU=12, location="Office")
        change_inventory_record(self.db, self.owner, "racks", rack["id"], rack)
        panel = dict(id="panel", rackId="rack", name="Fictional Patch Panel", type="patch",
                     startU=1, heightU=1, face="front", portCount=24)
        change_inventory_record(self.db, self.owner, "rackAccessories", panel["id"], panel)
        for number in (17, 42, 55):
            vlan = dict(id=f"vlan-{number}", vlanId=number, name=f"Fictional VLAN {number}", parentId=None)
            change_inventory_record(self.db, self.owner, "vlans", vlan["id"], vlan, expected_record=None)
        self.group_id = read_advanced_inventory(self.db, "devices")[self.device["id"]]["portGroups"][0]["id"]
        self.device_endpoint = self.endpoint(dict(kind="group", deviceId="switch", groupId=self.group_id, position=1))
        self.patch_endpoint = self.endpoint(dict(kind="patch", accessoryId="panel", position=1))

    def endpoint(self, descriptor):
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            return resolve_network_endpoint(self.db, self.owner, descriptor)

    def account(self, name, **sections):
        actor = create_user(self.db, self.owner, name, "Fictional account password")
        with self.db:
            self.db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",
                            (new_secret(), actor))
            self.db.executemany("INSERT INTO account_permission_overrides VALUES (?,?,?)",
                                ((actor, section, level) for section, level in sections.items()))
        return actor

    def saved(self, account=None):
        return read_vlan_memberships(self.db, self.owner if account is None else account)

    def record(self, port, proposal, expected=None, *, account=None):
        save_vlan_membership(self.db, self.owner if account is None else account, port, proposal,
                             expected=choices() if expected is None else expected)

    def assert_unchanged(self, error, operation, *args, **kwargs):
        before = list(self.db.iterdump())
        with self.assertRaises(error):
            operation(*args, **kwargs)
        self.assertEqual(list(self.db.iterdump()), before)

    def test_explicit_membership_states_and_stable_references(self):
        self.assertEqual(self.saved(), {})
        self.assertFalse(has_vlan_membership_data(self.db))
        self.record(self.device_endpoint, choices(SELECTED, "vlan-17", SELECTED, ["vlan-55", "vlan-42"]))
        recorded = choices(SELECTED, "vlan-17", SELECTED, ["vlan-42", "vlan-55"])
        self.assertEqual(self.saved(), {self.device_endpoint: recorded})
        self.assertTrue(has_vlan_membership_data(self.db))
        for identity in ("vlan-17", "vlan-42", "vlan-55"):
            with self.assertRaisesRegex(ValueError, "Resolve existing memberships"):
                require_vlan_unreferenced(self.db, identity)
            before = list(self.db.iterdump())
            with self.assertRaises(sqlite3.IntegrityError):
                with self.db:
                    self.db.execute("DELETE FROM inventory_vlans WHERE id=?", (identity,))
            self.assertEqual(list(self.db.iterdump()), before)
        original = dict(id="vlan-17", vlanId=17, name="Fictional VLAN 17", parentId=None)
        change_inventory_record(self.db, self.owner, "vlans", original["id"], dict(original, name="Renamed VLAN"),
                                expected_record=original)
        self.assertEqual(self.saved()[self.device_endpoint], recorded)
        explicit_none = choices(NOT_A_MEMBER, None, NOT_A_MEMBER)
        self.record(self.device_endpoint, explicit_none, recorded)
        self.assertEqual(self.saved()[self.device_endpoint], explicit_none)
        require_vlan_unreferenced(self.db, "vlan-17")
        self.record(self.device_endpoint, choices(), explicit_none)
        self.assertEqual(self.saved(), {})
        self.assertFalse(has_vlan_membership_data(self.db))
        validate_vlan_membership_storage(self.db)

    def test_write_denies_invalid_or_stale_record_without_changing_audit(self):
        fields = [
            choices("wrong"), choices(SELECTED), choices(NOT_A_MEMBER, "vlan-17"),
            choices(tagged=SELECTED), choices(tagged=NOT_A_MEMBER, tagged_ids=["vlan-17"]),
            choices(tagged=SELECTED, tagged_ids=["vlan-17", "vlan-17"]),
            choices(SELECTED, "vlan-17", SELECTED, ["vlan-17"]),
            choices(SELECTED, "missing"), choices(tagged=SELECTED, tagged_ids=["missing"]),
        ]
        for proposal in fields:
            with self.subTest(proposal=proposal):
                self.assert_unchanged(ValueError, self.record, self.device_endpoint, proposal)
        initial = choices(SELECTED, "vlan-17")
        self.record(self.device_endpoint, initial)
        self.assert_unchanged(StaleIpamReview, self.record, self.device_endpoint, choices())
        before = list(self.db.iterdump())
        self.record(self.device_endpoint, initial, initial)
        self.assertEqual(list(self.db.iterdump()), before)
        event = self.db.execute("SELECT record_json FROM inventory_change_history ORDER BY id DESC LIMIT 1").fetchone()
        change = json.loads(event[0])["changes"][0]
        self.assertEqual(change["connectedSections"], ["Devices", "IPAM"])
        self.assertEqual(change["recordSubject"]["id"], self.device["id"])
        self.assertNotIn("vlan-17", event[0])

    def test_existing_grants_control_projection_and_stage_rechecks(self):
        recorded = choices(SELECTED, "vlan-42")
        device_editor = self.account("device-editor", Devices="edit", IPAM="read")
        rack_editor = self.account("rack-editor", Racks="edit", IPAM="read")
        ipam_editor = self.account("ipam-editor", IPAM="edit")
        self.record(self.device_endpoint, recorded, account=device_editor)
        self.record(self.patch_endpoint, recorded, account=rack_editor)
        self.assertEqual(self.saved(device_editor), {self.device_endpoint: recorded})
        self.assertEqual(self.saved(rack_editor), {self.patch_endpoint: recorded})
        self.assertEqual(self.saved(ipam_editor), {})
        self.assert_unchanged(PermissionError, self.record, self.patch_endpoint, choices(), recorded,
                              account=device_editor)
        self.assert_unchanged(PermissionError, self.record, self.device_endpoint, choices(), recorded,
                              account=ipam_editor)
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            self.db.execute("UPDATE account_permission_overrides SET level='deny' WHERE account_id=? AND section='IPAM'",
                            (device_editor,))
            with self.assertRaises(PermissionError):
                stage_vlan_membership(self.db, device_editor, self.device_endpoint, choices(), expected=recorded)
        self.assertEqual(self.saved(device_editor), {})
        self.assertEqual(self.saved()[self.device_endpoint], recorded)

    def test_passive_wall_socket_and_referenced_port_guard(self):
        socket = create_wall_sockets(self.db, self.owner, location="Office", kind="network", references=["A12"])[0]
        socket_endpoint = self.endpoint(dict(kind="socket", socketId=socket["id"]))
        self.assert_unchanged(PermissionError, self.record, socket_endpoint, choices(SELECTED, "vlan-17"))
        self.record(self.device_endpoint, choices(SELECTED, "vlan-17"))
        active_without_groups = {"portGroups": []}
        with self.assertRaisesRegex(ValueError, "Resolve documented endpoint"):
            with self.db:
                self.db.execute("BEGIN IMMEDIATE")
                guard_device_network_endpoints(self.db, self.device["id"], self.device, active_without_groups)
        self.assertIn(self.device_endpoint, self.saved())

    def test_audit_failure_rolls_back_membership_rows_together(self):
        with self.db:
            self.db.execute("""
                CREATE TEMP TRIGGER fail_membership_audit BEFORE INSERT ON inventory_change_history
                BEGIN SELECT raise(ABORT, 'Fictional audit failure'); END
            """)
        self.assert_unchanged(sqlite3.IntegrityError, self.record, self.device_endpoint,
                              choices(SELECTED, "vlan-17", SELECTED, ["vlan-42"]))
        self.assertEqual(self.saved(), {})
        validate_vlan_membership_storage(self.db)


    def test_both_vlan_delete_paths_and_legacy_import_protect_port_membership(self):
        self.record(self.device_endpoint, choices(SELECTED, "vlan-17"))
        source_json = self.db.execute("SELECT record_json FROM inventory_vlans WHERE id='vlan-17'").fetchone()[0]
        previous = json.loads(source_json)
        with self.assertRaisesRegex(ValueError, "Resolve existing memberships"):
            change_inventory_record(self.db, self.owner, "vlans", "vlan-17", None,
                                    expected_record=previous)
        with self.assertRaisesRegex(ValueError, "Resolve existing memberships"):
            change_ipam_subnet_and_vlan_records(self.db, self.owner, [
                dict(collection="vlans", id="vlan-17", record=None, expected=previous),
            ], expected_vlans=[])
        with self.assertRaisesRegex(ImportRejected, "Connected Infrastructure"):
            require_legacy_replacement_compatible(self.db)
        self.assertEqual(self.saved()[self.device_endpoint], choices(SELECTED, "vlan-17"))
        self.assertEqual(self.db.execute("SELECT record_json FROM inventory_vlans WHERE id='vlan-17'").fetchone(),
                         (source_json,))

    def test_device_save_uses_proposed_group_count_and_preserves_used_port(self):
        endpoint = self.endpoint(dict(kind="group", deviceId="switch", groupId=self.group_id, position=4))
        self.record(endpoint, choices(SELECTED, "vlan-17"))
        revision, raw = self.db.execute(
            "SELECT revision,record_json FROM inventory_devices WHERE id='switch'").fetchone()
        with self.db:
            self.db.execute("INSERT INTO device_edit_reservations VALUES (?,?,?,?)",
                            ("switch", self.owner, int(time.time()) + 300, revision))
        active = read_advanced_inventory(self.db, "devices")["switch"]
        proposal = dict(active["portGroups"][0], count=3)
        with self.assertRaisesRegex(ValueError, "Resolve documented endpoint"):
            save_reserved_device(self.db, self.owner, "switch", revision, json.loads(raw),
                                 networking=dict(details=dict(portGroups=[proposal]), reviews={}))
        self.assertEqual(read_advanced_inventory(self.db, "devices")["switch"], active)
        self.assertEqual(self.saved()[endpoint], choices(SELECTED, "vlan-17"))
        self.record(endpoint, choices(), expected=choices(SELECTED, "vlan-17"))
        save_reserved_device(self.db, self.owner, "switch", revision, json.loads(raw),
                             networking=dict(details=dict(portGroups=[proposal]), reviews={}))
        self.assertEqual(read_advanced_inventory(self.db, "devices")["switch"]["portGroups"][0]["count"], 3)
        self.assertIsNone(self.db.execute("SELECT id FROM connected_network_endpoints WHERE id=?",
                                          (endpoint,)).fetchone())

    def test_clean_start_removes_port_memberships_before_endpoints_and_vlans(self):
        self.record(self.device_endpoint, choices(SELECTED, "vlan-17", SELECTED, ["vlan-42"]))
        token = login_session(self.db, "owner", "Fictional password", mfa_code=code_at(self.secret, time.time()))
        self.assertIsInstance(token, str)
        history = self.db.execute("SELECT record_json FROM inventory_change_history ORDER BY rowid").fetchall()
        reset_inventory(self.db, self.owner, session_token=token)
        self.assertEqual(self.saved(), {})
        for table in ("connected_network_endpoints", "connected_vlan_memberships",
                      "connected_vlan_tagged_memberships", "inventory_vlans"):
            self.assertEqual(self.db.execute(f"SELECT count(*) FROM {table}").fetchone(), (0,), table)
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])
        self.assertEqual(self.db.execute("SELECT record_json FROM inventory_change_history ORDER BY rowid").fetchall()
                         [:len(history)], history)


class ConnectedInfrastructureMigrationTests(unittest.TestCase):
    def test_37_to_38_is_additive_and_rolls_back_a_partial_schema(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("PRAGMA foreign_keys=ON")
        with patch.object(schema, "SCHEMA_VERSION", 37):
            initialise_database(db)
        with db:
            db.execute("INSERT INTO inventory_vlans(id,record_json,ordinal) VALUES(?,?,?)",
                       ("historical", '{"id":"historical","vlanId":22,"name":"Historical"}', 0))
        before = db.execute("SELECT * FROM inventory_vlans").fetchall()
        def fail(connection):
            create_vlan_membership_tables(connection)
            raise RuntimeError("Fictional migration interruption")
        with patch("backend.vlan_memberships.create_vlan_membership_tables", fail):
            with self.assertRaisesRegex(RuntimeError, "Fictional migration interruption"):
                initialise_database(db)
        self.assertEqual(db.execute("SELECT max(version) FROM schema_migrations").fetchone(), (37,))
        self.assertEqual(db.execute("SELECT name FROM sqlite_schema WHERE name LIKE 'connected_%'").fetchall(), [])
        self.assertIsNone(db.execute("SELECT name FROM sqlite_schema WHERE name='inventory_dependencies'").fetchone())
        with patch.object(schema, "SCHEMA_VERSION", 38):
            initialise_database(db)
            initialise_database(db)
        self.assertEqual(db.execute("SELECT max(version) FROM schema_migrations").fetchone(), (38,))
        self.assertEqual(db.execute("SELECT * FROM inventory_vlans").fetchall(), before)
        self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])
