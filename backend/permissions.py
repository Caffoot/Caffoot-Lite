"""Account permissions and administrative safeguards used by the HTTP server.

Callers must establish an active administrator and the required authenticator
protection before passing the actor identity to administrative operations."""
from backend.accounts import hash_password, validate_account_name
from backend.audit_events import record_actor_event
from backend.profiles import validate_profile_details
from backend.role_policy import assign_staff_member, evaluate_role_policy, LEVELS, SERVICE_DESK_SECTION
from backend.sessions import password_change_state_available, revoke_password_change_proof, session_account
from backend.staff_employment import require_active_staff_login
from backend.staff_identity import link_account_staff, read_linked_staff


def _admin(connection, actor_id):
    row = connection.execute(
        "SELECT is_admin,active,mfa_confirmed FROM accounts WHERE id=?",
        (actor_id,),
    ).fetchone()
    if row != (1, 1, 1):
        raise PermissionError("Verified active administrator required")


def _target(connection, target_id):
    row = connection.execute(
        "SELECT is_admin,active FROM accounts WHERE id=?", (target_id,)
    ).fetchone()
    if row is None:
        raise ValueError("Account not found")
    return row


def create_user(connection, actor_id, username, password, profile=None):
    if not isinstance(username, str) or not username.strip():
        raise ValueError("Username is required")
    # Validate before beginning a transaction, so an invalid optional field
    # never creates part of an account or accidentally verifies an email.
    details = validate_profile_details(profile) if profile is not None else None
    connection.execute("BEGIN IMMEDIATE")
    try:
        account_id = create_user_in_transaction(connection, actor_id, username, password, details)
        connection.commit()
        return account_id
    except BaseException:
        connection.rollback()
        raise


def create_user_in_transaction(connection, actor_id, username, password, profile=None, *, staff_id=None):
    """Reuse the account writer within a combined Staff and login save.

    Only a verified administrator may create a login. The caller owns the
    transaction, so this writer never commits part of a combined operation.
    """
    if not connection.in_transaction:
        raise RuntimeError("Account creation requires an active transaction")
    _admin(connection, actor_id)
    if not isinstance(username, str) or not username.strip():
        raise ValueError("Username is required")
    validate_account_name(username)
    details = validate_profile_details(profile) if profile is not None else None
    if details is not None:
        validate_account_name(details["displayName"])
    cursor = connection.execute(
        "INSERT INTO accounts(username,password_hash) VALUES(?,?)",
        (username.strip(), hash_password(password)))
    account_id = cursor.lastrowid
    assign_staff_member(connection, account_id)
    if details is not None:
        connection.execute(
            "INSERT INTO account_profiles(account_id,first_name,last_name,"
            "display_name,email,email_verified) VALUES(?,?,?,?,?,0)",
            (account_id, details["firstName"], details["lastName"],
             details["displayName"], details["email"]))
    link_account_staff(connection, account_id, details, staff_id=staff_id)
    record_actor_event(
        connection, actor_id, kind="Account", action="Created",
        label=username.strip(), reason="Account created",
        subject=("Account", account_id, username.strip()),
        fields=["Account"] + (["Personal details"] if details is not None else []))
    return account_id


def set_permission(connection, actor_id, target_id, section, level, *, session_token=None, proof=None):
    """Require the same reviewed confirmation for older internal callers too."""
    if session_token is None or proof is None:
        raise PermissionError("Role preview and confirmation required")
    from backend.roles import confirm_role_change

    return confirm_role_change(connection, actor_id, session_token,
                               {"type": "override.set", "userId": target_id,
                                "section": section, "level": level}, proof)


def can_access(connection, account_id, section, *, edit=False):
    return feature_enabled(connection, section) and evaluate_role_policy(
        connection, account_id).allows(section, edit=edit)


def feature_enabled(connection, section):
    """Unknown or missing organisation choices deny access, including for admins."""
    if section in ("Staff Members", "Departments", SERVICE_DESK_SECTION):
        return True
    feature = {"Devices": "devices", "IPAM": "ipam", "Racks": "racks",
               "IT Assets": "it_assets", "Suppliers": "suppliers",
               "Equipment Lifecycle": "equipment_lifecycle"}.get(section)
    if feature is None:
        return False
    return connection.execute(
        "SELECT enabled FROM organisation_features WHERE feature=?", (feature,)
    ).fetchone() == (1,)


def set_account_active(connection, actor_id, target_id, active):
    if not isinstance(active, bool):
        raise ValueError("Invalid account status")
    connection.execute("BEGIN IMMEDIATE")
    try:
        _admin(connection, actor_id)
        _target(connection, target_id)
        if active:
            require_active_staff_login(connection, target_id)
        if actor_id == target_id:
            raise ValueError("Administrators cannot disable themselves")
        target_admin, target_active = _target(connection, target_id)
        target_name = connection.execute(
            "SELECT username FROM accounts WHERE id=?", (target_id,)
        ).fetchone()[0]
        if not active and target_admin and connection.execute(
            "SELECT count(*) FROM accounts WHERE is_admin=1 AND active=1"
        ).fetchone()[0] <= 1:
            raise ValueError("Cannot disable the last active administrator")
        connection.execute(
            "UPDATE accounts SET active=? WHERE id=?", (int(active), target_id)
        )
        connection.execute(
            "DELETE FROM account_sessions WHERE account_id=?", (target_id,)
        )
        revoke_password_change_proof(connection, target_id)
        if not active:
            connection.execute("DELETE FROM account_email_proofs WHERE account_id=?", (target_id,))
        if bool(target_active) != active:
            record_actor_event(
                connection, actor_id, kind="Account", action="Updated",
                label=target_name, reason="Account status changed",
                subject=("Account", target_id, target_name),
                fields=["Account status"],
                before={"Account status": "Active" if target_active else "Disabled"},
                after={"Account status": "Active" if active else "Disabled"},
            )
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def delete_user(connection, actor_id, target_id):
    connection.execute("BEGIN IMMEDIATE")
    try:
        _admin(connection, actor_id)
        _target(connection, target_id)
        target_name = connection.execute(
            "SELECT username FROM accounts WHERE id=?", (target_id,)
        ).fetchone()[0]
        if actor_id == target_id:
            raise ValueError("Administrators cannot delete themselves")
        target_admin, target_active = _target(connection, target_id)
        if target_admin and target_active and connection.execute(
            "SELECT count(*) FROM accounts WHERE is_admin=1 AND active=1"
        ).fetchone()[0] <= 1:
            raise ValueError("Cannot delete the last active administrator")
        staff = read_linked_staff(connection, target_id)
        connection.execute("DELETE FROM account_permission_overrides WHERE account_id=?", (target_id,))
        connection.execute("DELETE FROM account_roles WHERE account_id=?", (target_id,))
        connection.execute("DELETE FROM accounts WHERE id=?", (target_id,))
        record_actor_event(
            connection, actor_id, kind="Account", action="Deleted",
            label=target_name, reason="Account deleted", fields=["Account"],
            subject=("Account", target_id, target_name),
        )
        if staff:
            record_actor_event(connection, actor_id, kind="Staff Member", action="Updated",
                               label=staff['id'], reason="Caffoot login removed", fields=["Caffoot Login"],
                               subject=("Staff Member", staff["id"], " ".join(filter(None, (staff["firstName"], staff["lastName"])))))
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def set_administrator(connection, actor_id, target_id, is_admin, *, session_token=None):
    """Manage administrator status without self-demotion or last-admin removal."""
    if not isinstance(is_admin, bool):
        raise ValueError("Invalid administrator status")
    connection.execute("BEGIN IMMEDIATE")
    try:
        if session_token is not None and session_account(connection, session_token) != actor_id:
            raise PermissionError("Verified session required")
        _admin(connection, actor_id)
        target_admin, target_active = _target(connection, target_id)
        target_name = connection.execute(
            "SELECT username FROM accounts WHERE id=?", (target_id,)
        ).fetchone()[0]
        if not is_admin and actor_id == target_id:
            raise ValueError("Administrators cannot demote themselves")
        if is_admin and not target_admin and password_change_state_available(connection) and connection.execute(
            "SELECT must_change_password FROM accounts WHERE id=?", (target_id,)
        ).fetchone()[0]:
            raise ValueError("The user must change their temporary password before becoming an administrator.")
        if is_admin and not evaluate_role_policy(connection, target_id).mfa_enrolled:
            raise ValueError("MFA enrolment required for administrators")
        if is_admin and not target_admin and not connection.execute(
            "SELECT 1 FROM account_profiles WHERE account_id=? AND email_verified=1 AND trim(email)<>''",
            (target_id,),
        ).fetchone():
            raise ValueError("The user must verify their email address in My Account before becoming an administrator.")
        if target_admin and target_active and not is_admin and connection.execute(
            "SELECT count(*) FROM accounts WHERE is_admin=1 AND active=1"
        ).fetchone()[0] <= 1:
            raise ValueError("Cannot demote the last active administrator")
        connection.execute(
            "UPDATE accounts SET is_admin=? WHERE id=?", (int(is_admin), target_id)
        )
        connection.execute(
            "DELETE FROM account_sessions WHERE account_id=?", (target_id,)
        )
        if bool(target_admin) != is_admin:
            record_actor_event(
                connection, actor_id, kind="Account", action="Updated",
                label=target_name, reason="Administrator role changed",
                subject=("Account", target_id, target_name),
                fields=["Administrator role"],
                before={"Administrator role": "Administrator" if target_admin else "User"},
                after={"Administrator role": "Administrator" if is_admin else "User"},
            )
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def reset_user_password(connection, actor_id, session_token, target_id, password, confirmation):
    """Replace an ordinary account's password and revoke all affected proofs together."""
    connection.execute("BEGIN IMMEDIATE")
    try:
        if session_account(connection, session_token) != actor_id:
            raise PermissionError("Verified session required")
        _admin(connection, actor_id)
        target_admin, target_active = _target(connection, target_id)
        if actor_id == target_id or target_admin:
            raise PermissionError("Administrator passwords cannot be reset here")
        if password != confirmation:
            raise ValueError("Passwords do not match.")
        replacement = hash_password(password)
        username = connection.execute("SELECT username FROM accounts WHERE id=?", (target_id,)).fetchone()[0]
        connection.execute("UPDATE accounts SET password_hash=?,must_change_password=1 WHERE id=?",
                           (replacement, target_id))
        connection.execute("DELETE FROM account_sessions WHERE account_id=?", (target_id,))
        connection.execute("DELETE FROM account_email_proofs WHERE account_id=?", (target_id,))
        connection.execute("DELETE FROM account_password_change_proofs WHERE account_id=?", (target_id,))
        record_actor_event(connection, actor_id, kind="Security", action="Updated", label=username,
                           reason="Administrator reset a password", fields=["Password", "Mandatory password change"],
                           subject=("Account", target_id, username),
                           after={"Account ID": target_id, "Mandatory password change": True})
        connection.commit()
        return bool(target_active)
    except BaseException:
        connection.rollback()
        raise


def can_replace_inventory(connection, account_id):
    """Full v1.3.3 import replaces Devices, IPAM and Racks together.

    Reuse established section permissions; never allow a partial-section
    editor to replace inventory belonging to other sections.
    Authentication and CSRF checks remain the responsibility of the request
    boundary. No import route or persistence is enabled by this predicate.
    """
    return all(can_access(connection, account_id, section, edit=True)
               for section in ("Devices", "IPAM", "Racks"))
