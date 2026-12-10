"""First-administrator creation and confirmed authenticator enrolment.

The setup HTTP routes call these helpers. Existing-account authentication,
sessions and permissions remain separate; there is no public registration."""
import hashlib
import hmac
import secrets

from backend.mfa import new_secret, verify_code
from backend.audit_events import record_actor_event, record_credential_observation
from backend.role_policy import assign_staff_member
from backend.staff_identity import link_account_staff

RESERVED_ACCOUNT_NAMES = frozenset((
    "root", "admin", "administrator", "sudo", "system", "sysadmin", "superuser",
    "support", "security", "caffoot", "caffoot-admin", "caffoot-system",
))
RESERVED_ACCOUNT_NAME_MESSAGE = "This name is reserved. Please choose another."
ITERATIONS = 600_000


class ReservedAccountName(ValueError):
    """Reject a reserved name when creating or explicitly renaming an account identity."""


def validate_account_name(name):
    """Check exact names only; existing sign-in and ordinary personal names are unaffected."""
    if name.strip().lower() in RESERVED_ACCOUNT_NAMES:
        raise ReservedAccountName(RESERVED_ACCOUNT_NAME_MESSAGE)


def hash_password(password):
    if not isinstance(password, str) or not password:
        raise ValueError("Password is required")
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return "pbkdf2_sha256$%d$%s$%s" % (ITERATIONS, salt.hex(), digest.hex())


def verify_password(password, encoded):
    if not isinstance(password, str) or not isinstance(encoded, str):
        return False
    try:
        method, count, salt, expected = encoded.split("$")
        if method != "pbkdf2_sha256" or int(count) != ITERATIONS:
            return False
        salt_bytes = bytes.fromhex(salt)
        expected_bytes = bytes.fromhex(expected)
        if len(salt_bytes) != 16 or len(expected_bytes) != 32:
            return False
    except (ValueError, TypeError):
        return False
    candidate = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt_bytes, ITERATIONS
    )
    return hmac.compare_digest(candidate, expected_bytes)


def bootstrap_first_admin(connection, username, password):
    """Create only the first administrator; enrolment remains mandatory."""
    if not isinstance(username, str) or not username.strip():
        raise ValueError("Username is required")
    if not isinstance(password, str) or not password:
        raise ValueError("Password is required")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if connection.execute("SELECT 1 FROM accounts LIMIT 1").fetchone():
            raise ValueError("Initial administrator already exists")
        validate_account_name(username)
        secret = new_secret()
        cursor = connection.execute(
            "INSERT INTO accounts(username,password_hash,is_admin,mfa_secret) "
            "VALUES(?,?,1,?)",
            (username.strip(), hash_password(password), secret),
        )
        assign_staff_member(connection, cursor.lastrowid)
        link_account_staff(connection, cursor.lastrowid)
        record_actor_event(connection, None, kind='Account', action='Created', label=username.strip(),
                           reason='First administrator created', fields=['Account'],
                           subject=('Account', cursor.lastrowid, username.strip()), operation_actor='Initial setup')
        connection.commit()
        return cursor.lastrowid, secret
    except BaseException:
        connection.rollback()
        raise


def confirm_admin_mfa(connection, account_id, code, *, timestamp=None):
    """Activate first-admin MFA only after an authenticator code verifies."""
    rejected_proof = False
    connection.execute("BEGIN IMMEDIATE")
    try:
        row = connection.execute(
            "SELECT mfa_secret,mfa_confirmed,is_admin,active FROM accounts WHERE id=?",
            (account_id,),
        ).fetchone()
        if row is None or not row[2] or not row[3]:
            raise ValueError("Administrator not found")
        if row[1]:
            raise ValueError("MFA is already enrolled")
        if not verify_code(row[0], code, timestamp=timestamp):
            rejected_proof = True
            raise ValueError("Invalid authenticator code")
        connection.execute(
            "UPDATE accounts SET mfa_confirmed=1 WHERE id=?", (account_id,)
        )
        username = connection.execute('SELECT username FROM accounts WHERE id=?', (account_id,)).fetchone()[0]
        record_actor_event(connection, None, kind='Security', action='Updated', label=username,
                           reason='Administrator setup MFA confirmed', fields=['Multi-factor authentication'],
                           subject=('Account', account_id, username), operation_actor='Setup operation')
        connection.commit()
    except BaseException:
        connection.rollback()
        if rejected_proof:
            record_credential_observation(connection, 'setup_mfa_failed', subject_id=account_id, now=timestamp)
        raise
