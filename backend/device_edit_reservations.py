"""One current Device edit grant, owned by its exact opening and session."""

import hashlib
import hmac
import re
import secrets
import time

from .permissions import can_access, feature_enabled
from .sessions import session_account

RESERVATION_SECONDS = 300
RESERVATION_VERSION = 1
RESERVATION_KEY = secrets.token_bytes(32)
# SQLite's text length and pattern checks stop at an embedded NUL.
# Use the same complete-value rule at insertion and on every startup.
RESERVATION_HASH_VALID_SQL = """typeof(reservation_hash)='text'
        AND length(reservation_hash)=64
        AND reservation_hash NOT GLOB '*[^0-9a-f]*'
        AND instr(reservation_hash,char(0))=0"""
RESERVATION_TABLE_SQL = f"""CREATE TABLE device_edit_reservations_new (
    device_id TEXT PRIMARY KEY REFERENCES inventory_devices(id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    base_revision INTEGER NOT NULL DEFAULT 0,
    reservation_hash TEXT NOT NULL UNIQUE CHECK(({RESERVATION_HASH_VALID_SQL}) IS TRUE)
)"""


class StaleDeviceReservation(ValueError):
    """A previously opened edit no longer owns the current grant."""

    def __init__(self):
        super().__init__("This Device edit is no longer current. Reopen the Device and check its saved details.")


def valid_reservation_id(value):
    return isinstance(value, str) and re.fullmatch(r"[0-9a-f]{64}", value) is not None


def reservation_verifier(session_token, reservation_id):
    if not valid_reservation_id(reservation_id):
        raise ValueError("Invalid Device edit reservation identity. Reload and reopen the Device.")
    if not valid_reservation_id(session_token):
        raise PermissionError("Session no longer valid")
    # The process key is never stored; a restored or restarted server requires a fresh grant.
    return hmac.new(RESERVATION_KEY, ("device-edit-v1:" + session_token + ":" + reservation_id).encode("ascii"),
                    hashlib.sha256).hexdigest()


def require_reservation_access(connection, account_id, session_token, section):
    if section not in ("Devices", "IPAM", "Racks"):
        raise ValueError("Invalid inventory section")
    if (session_account(connection, session_token) != account_id
            or not can_access(connection, account_id, section, edit=True)
            or not feature_enabled(connection, "Devices")):
        raise PermissionError("Section edit permission or session is no longer valid")


def start_device_reservation(connection, account_id, session_token, device_id, section="Devices"):
    if not isinstance(device_id, str) or not device_id:
        raise ValueError("Device identifier required")
    connection.execute("BEGIN IMMEDIATE")
    try:
        require_reservation_access(connection, account_id, session_token, section)
        now = int(time.time())
        connection.execute("DELETE FROM device_edit_reservations WHERE expires_at<=?", (now,))
        device = connection.execute("SELECT revision FROM inventory_devices WHERE id=?", (device_id,)).fetchone()
        if device is None:
            raise ValueError("Device not found")
        existing = connection.execute(
            "SELECT r.account_id,a.username,r.base_revision FROM device_edit_reservations r "
            "JOIN accounts a ON a.id=r.account_id WHERE r.device_id=?", (device_id,)
        ).fetchone()
        if existing and existing[0] != account_id:
            raise ValueError("Device is being edited by " + existing[1])
        revision = existing[2] if existing else device[0]
        identity = secrets.token_hex(32)
        verifier = reservation_verifier(session_token, identity)
        expires = now + RESERVATION_SECONDS
        connection.execute(
            "INSERT INTO device_edit_reservations(device_id,account_id,expires_at,base_revision,reservation_hash) "
            "VALUES(?,?,?,?,?) ON CONFLICT(device_id) DO UPDATE SET "
            "expires_at=excluded.expires_at,reservation_hash=excluded.reservation_hash",
            (device_id, account_id, expires, revision, verifier))
        connection.commit()
        return {"status": "reserved", "expiresAt": expires, "revision": revision, "reservationId": identity}
    except BaseException:
        connection.rollback()
        raise


def current_device_reservation(connection, account_id, device_id, session_token, reservation_id, now):
    verifier = reservation_verifier(session_token, reservation_id)
    row = connection.execute(
        "SELECT account_id,expires_at,base_revision,reservation_hash "
        "FROM device_edit_reservations WHERE device_id=?", (device_id,)).fetchone()
    if not row or row[0] != account_id or row[1] <= now or not hmac.compare_digest(row[3], verifier):
        return None
    return row


def require_device_reservation(connection, account_id, device_id, session_token, reservation_id, revision, saved_revision):
    row = current_device_reservation(connection, account_id, device_id, session_token, reservation_id, int(time.time()))
    if row is None or saved_revision is None:
        raise StaleDeviceReservation()
    if row[2] != revision or saved_revision != revision:
        raise ValueError("Device has changed since editing began")
    return row[3]


def consume_device_reservation(connection, account_id, device_id, verifier):
    if connection.execute(
            "DELETE FROM device_edit_reservations WHERE device_id=? AND account_id=? AND reservation_hash=?",
            (device_id, account_id, verifier)).rowcount != 1:
        raise StaleDeviceReservation()


def cancel_device_reservation(connection, account_id, session_token, device_id, reservation_id, section="Devices"):
    if not isinstance(device_id, str) or not device_id:
        raise ValueError("Device identifier required")
    connection.execute("BEGIN IMMEDIATE")
    try:
        require_reservation_access(connection, account_id, session_token, section)
        row = current_device_reservation(connection, account_id, device_id, session_token,
                                         reservation_id, int(time.time()))
        if row:
            consume_device_reservation(connection, account_id, device_id, row[3])
        connection.commit()
        return {"status": "released" if row else "not_current"}
    except BaseException:
        connection.rollback()
        raise


def active_device_reservation(connection, device_id, now):
    return connection.execute(
        "SELECT 1 FROM device_edit_reservations WHERE device_id=? AND expires_at>?",
        (device_id, now)).fetchone() is not None


def migrate_device_edit_reservations(connection):
    """Copy the old lock facts exactly; no old browser has an issued proof."""
    legacy = connection.execute("PRAGMA table_info(device_edit_reservations)").fetchall()
    foreign_keys = {(row[2], row[3], row[4], row[6]) for row in
                    connection.execute("PRAGMA foreign_key_list(device_edit_reservations)")}
    if (legacy != [(0, 'device_id', 'TEXT', 0, None, 1), (1, 'account_id', 'INTEGER', 1, None, 0),
                   (2, 'expires_at', 'INTEGER', 1, None, 0), (3, 'base_revision', 'INTEGER', 1, '0', 0)]
            or foreign_keys != {('inventory_devices', 'device_id', 'id', 'CASCADE'),
                                ('accounts', 'account_id', 'id', 'CASCADE')}):
        raise RuntimeError("Unexpected Device edit reservation schema")
    rows = connection.execute(
        "SELECT device_id,account_id,expires_at,base_revision FROM device_edit_reservations ORDER BY device_id").fetchall()
    connection.execute(RESERVATION_TABLE_SQL)
    connection.executemany(
        "INSERT INTO device_edit_reservations_new VALUES(?,?,?,?,?)",
        [(*row, secrets.token_hex(32)) for row in rows])
    copied = connection.execute(
        "SELECT device_id,account_id,expires_at,base_revision FROM device_edit_reservations_new ORDER BY device_id").fetchall()
    if copied != rows:
        raise RuntimeError("Device edit reservation migration changed existing lock facts")
    connection.execute("DROP TABLE device_edit_reservations")
    connection.execute("ALTER TABLE device_edit_reservations_new RENAME TO device_edit_reservations")
    if connection.execute("PRAGMA foreign_key_check").fetchone():
        raise RuntimeError("Device edit reservation migration found invalid relationships")


def validate_device_edit_reservation_storage(connection):
    """Fail closed if a marker exists without its required constrained table."""
    row = connection.execute(
        "SELECT sql FROM sqlite_schema WHERE type='table' AND name='device_edit_reservations'").fetchone()
    def normalise(sql):
        return "".join(sql.lower().replace('"', '').split())
    if not row or normalise(row[0]) != normalise(RESERVATION_TABLE_SQL.replace("device_edit_reservations_new", "device_edit_reservations")):
        raise RuntimeError("Device edit reservation storage is unavailable or invalid")
    if connection.execute("PRAGMA foreign_key_check(device_edit_reservations)").fetchone():
        raise RuntimeError("Device edit reservation relationships are invalid")
    if connection.execute(
            f"SELECT 1 FROM device_edit_reservations WHERE ({RESERVATION_HASH_VALID_SQL}) IS NOT TRUE LIMIT 1").fetchone():
        raise RuntimeError("Device edit reservation identity is invalid")
