"""Authenticated request checks shared by the live HTTP handlers.

Identity comes from a verified session cookie, not a caller-supplied account
identifier. Modifying requests also require the expected origin and proof."""
import hashlib
import hmac
import math

from backend.http_security import (
    check_csrf, read_session_cookie, require_same_origin,
)
from backend.login_throttle import LoginThrottle
from backend.sessions import (
    login_session, logout_session, session_account,
)

THROTTLE = LoginThrottle()


def sign_in_throttle_feedback(peer, username):
    """Return neutral feedback with a server-rounded wait, only while blocked."""
    remaining = THROTTLE.remaining_seconds(peer, username)
    if remaining == 0:
        return None
    minutes = math.ceil(remaining / 60)
    unit = "minute" if minutes == 1 else "minutes"
    return {"error": f"Too many unsuccessful sign-in attempts. Please try again in {minutes} {unit}.",
            "code": "login_throttled", "retry_after_minutes": minutes}


def login(connection, peer, username, password, *, mfa_code=None, now=None):
    """Throttle invalid proofs; report valid-password setup without a session."""
    if not isinstance(username, str) or not username.strip():
        return None
    if not THROTTLE.allowed(peer, username):
        return None
    token = login_session(
        connection, username, password, mfa_code=mfa_code, now=now,
        report_enrolment=True, report_mfa_challenge=True, report_password_change=True,
    )
    if token is None:
        THROTTLE.failed(peer, username)
    else:
        THROTTLE.succeeded(peer, username)
    return token


def csrf_for_session(token):
    """Derive a per-session request proof without persisting another secret.

    A client can obtain this proof only from an authenticated same-origin
    response. Never expose it in a URL or log.
    """
    if not isinstance(token, str) or len(token) != 64:
        return None
    try:
        raw = bytes.fromhex(token)
    except ValueError:
        return None
    return hmac.new(raw, b"caffoot-next-csrf-v1", hashlib.sha256).hexdigest()


def authenticated_account(connection, cookie_header, *, now=None):
    token = read_session_cookie(cookie_header)
    if token is None:
        return None
    return session_account(connection, token, now=now)


def authorised_mutation(connection, cookie_header, origin, allowed_origin,
                        csrf_header, *, now=None):
    """Require active session, matching origin and session-bound CSRF proof."""
    token = read_session_cookie(cookie_header)
    if token is None or not require_same_origin(origin, allowed_origin):
        return None
    if not check_csrf(csrf_for_session(token), csrf_header):
        return None
    return session_account(connection, token, now=now)


def logout(connection, cookie_header, origin, allowed_origin, csrf_header,
           *, now=None):
    """Revoke only a session whose owner supplied the correct CSRF proof."""
    account_id = authorised_mutation(
        connection, cookie_header, origin, allowed_origin, csrf_header, now=now
    )
    if account_id is None:
        return False
    logout_session(connection, read_session_cookie(cookie_header))
    return True


def authorised_inventory_import(connection, cookie_header, origin,
                                allowed_origin, csrf_header, *, now=None):
    """Require a verified session and edit access to every inventory section.

    Returns the authenticated account ID or None. This does not approve an
    import, validate its contents, or write to the database.
    """
    from backend.permissions import can_replace_inventory

    account_id = authorised_mutation(
        connection, cookie_header, origin, allowed_origin, csrf_header, now=now
    )
    if account_id is None or not can_replace_inventory(connection, account_id):
        return None
    return account_id
