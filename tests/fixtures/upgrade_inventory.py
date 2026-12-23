"""Fictional installation data shared by the two private rehearsal images.

The caller runs this file inside a disposable container. No real installation
or external mail service is used, and private values are never printed.
"""
import hashlib
from contextlib import closing
import json
import sqlite3
import time
from pathlib import Path

PASSWORD = "Fictional-Restore-Password-2026!"
SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"


def connect():
    connection = sqlite3.connect("/data/caffoot.sqlite3")
    connection.execute("PRAGMA foreign_keys=ON")
    return connection


def seed_installation():
    """Populate a fresh installation using the preceding release's own writers."""
    from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
    from backend.account_email import issue_email_proof
    from backend.feature_settings import FEATURES, read_onboarding_settings, save_onboarding_settings
    from backend.inventory import stage_inventory
    from backend.mfa import code_at
    from backend.permissions import create_user
    from backend.roles import preview_role_change, confirm_role_change
    from backend.sessions import login_session, logout_session
    from backend.smtp_settings import save_settings

    with closing(connect()) as db:
        assert db.execute("SELECT max(version) FROM schema_migrations").fetchone() == (RECOVERY_SCHEMA,)
        owner, secret = bootstrap_first_admin(db, "restore-owner", PASSWORD)
        confirm_admin_mfa(db, owner, code_at(secret, time.time()))
        # Set the known fictional authenticator before creating the test session.
        with db:
            db.execute("UPDATE accounts SET mfa_secret=? WHERE id=?", (SECRET, owner))
        token = login_session(db, "restore-owner", PASSWORD, mfa_code=code_at(SECRET, time.time()))
        assert token
        onboarding = read_onboarding_settings(db, owner)
        assert onboarding["complete"] is False
        assert all(value is False for value in onboarding["features"].values())
        completed = save_onboarding_settings(db, owner, token, {
            "expectedFeatures": onboarding["features"],
            "features": {name: True for name in FEATURES},
        })
        assert completed["complete"] is True and all(completed["features"].values())
        for name, grant, state, active in (
            ("reader-unenrolled", "read", "absent", 1),
            ("reader-pending", "read", "pending", 1),
            ("reader-enrolled", "read", "confirmed", 1),
            ("editor", "edit", "confirmed", 1),
            ("disabled", "read", "confirmed", 0),
            ("staff", None, "absent", 1),
            ("staff-voluntary", None, "confirmed", 1),
        ):
            account = create_user(db, owner, name, PASSWORD, {
                "firstName": "Fictional", "lastName": name,
                "displayName": name, "email": name + "@example.test",
            })
            with db:
                db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=? WHERE id=?",
                           (None if state == "absent" else SECRET, int(state == "confirmed"), account))
                db.execute("UPDATE account_profiles SET email_verified=? WHERE account_id=?",
                           (int(name != "reader-pending"), account))
            if grant:
                for section in ("Devices", "IPAM", "Racks"):
                    action = dict(type="override.set", userId=account, section=section, level=grant)
                    preview = preview_role_change(db, owner, token, action)
                    result = confirm_role_change(db, owner, token, action, preview["proof"])
                    assert result["status"] == "updated"
            with db:
                db.execute("UPDATE accounts SET active=? WHERE id=?", (active, account))
            assert db.execute("SELECT count(*) FROM staff_members WHERE account_id=?", (account,)).fetchone() == (1,)
        stage_inventory(db, {
            "devices": [{"id": "restore-device", "name": "Fictional Desktop",
                         "type": "Desktop", "mountType": "On A Desk",
                         "notes": "Preserve this fictional note", "primaryIp": "192.0.2.10"}],
            "subnets": [{"id": "restore-network", "name": "Fictional Network", "cidr": "192.0.2.0/24"}],
            "vlans": [{"id": "restore-vlan", "name": "Fictional VLAN", "vlanId": 10}],
            "racks": [{"id": "restore-rack", "name": "Fictional Rack", "height": 42}],
            "rackAccessories": [],
            "ipAllocations": {"192.0.2.10": {"deviceId": "restore-device", "status": "Assigned"}},
        })
        assert issue_email_proof(db, 2, "verify")
        for name in ("reader-unenrolled", "reader-pending", "disabled"):
            assert login_session(db, name, PASSWORD,
                                 mfa_code=code_at(SECRET, time.time())) is None
        for name, mfa in (("reader-enrolled", True), ("editor", True),
                          ("staff", False), ("staff-voluntary", True)):
            session = login_session(db, name, PASSWORD,
                                    mfa_code=code_at(SECRET, time.time()) if mfa else None)
            assert session
            logout_session(db, session)
        logout_session(db, token)
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []
        assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    save_settings(DATA / "smtp-settings.json", {
        "host": "127.0.0.1", "port": 1, "security": "starttls",
        "authenticate": True, "username": "fictional@example.test",
        "password": "Fictional-SMTP-Secret", "fromName": "Fictional Restore",
        "fromEmail": "fictional@example.test", "insecureConfirmed": False,
    })


def database_snapshot():
    """Compare complete ordered rows, including binary profile values."""
    # Closing the last connection removes temporary SQLite WAL bookkeeping,
    # so the file comparison describes the stopped installation itself.
    with closing(connect()) as db:
        assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        tables = [row[0] for row in db.execute(
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
        return {table: [[{"bytes": value.hex()} if isinstance(value, bytes) else value
                         for value in row] for row in db.execute(
                             'SELECT * FROM "' + table + '" ORDER BY rowid')]
                for table in tables}


def file_manifest():
    """Record file contents and ownership without exposing private material."""
    result = {}
    for path in sorted(Path("/data").rglob("*")):
        info = path.stat()
        result[str(path.relative_to("/data"))] = {
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None,
            "mode": info.st_mode & 0o777, "uid": info.st_uid, "gid": info.st_gid,
        }
    return result
