"""Private unread item counts and exact, session-bound conversation acknowledgements."""
import hashlib
import hmac
import json
import secrets
import time

from backend.service_desk_access import ticket_scope_filter

# Separate from the session/CSRF proof: a client cannot mint a conversation
# acknowledgement even if it possesses its own session token. Restarting the
# server invalidates outstanding proofs, not the durable read receipts.
_PROOF_KEY = secrets.token_bytes(32)
_PROOF_SECONDS = 300

_ELIGIBLE = """
    message.actor_id<>? AND (? OR message.employee_visible=1)
    AND message.kind IN ('Reply','IT Update','Resolution Note')
    AND NOT EXISTS (
        SELECT 1 FROM service_desk_events event
        WHERE event.ticket_id=message.ticket_id AND event.kind='Created'
          AND json_extract(event.details,'$.attachmentMessageId')=message.id
    )
"""
_UNREAD = _ELIGIBLE + """
    AND NOT EXISTS (
        SELECT 1 FROM service_desk_message_reads receipt
        WHERE receipt.account_id=? AND receipt.message_id=message.id
    )
"""
UNREAD_COUNT = f"""(CASE WHEN ? AND ticket.created_by<>? AND NOT EXISTS (
    SELECT 1 FROM service_desk_ticket_reads receipt
    WHERE receipt.account_id=? AND receipt.ticket_id=ticket.id
) THEN 1 ELSE 0 END + (SELECT count(*) FROM service_desk_messages message
    WHERE message.ticket_id=ticket.id AND {_UNREAD}))"""


def unread_parameters(actor_id, scope):
    return scope == 'it', actor_id, actor_id, actor_id, scope == 'it', actor_id


def read_unread_counts(connection, actor_id, scope):
    """Count distinct accessible tickets, independently of list filters/pages."""
    def counts_for(audience):
        allowed, values = ticket_scope_filter(connection, actor_id, audience)
        return {str(identity): count for identity, count in connection.execute(f"""
            SELECT ticket.id, {UNREAD_COUNT} FROM service_desk_tickets ticket
            WHERE {allowed}
        """, (*unread_parameters(actor_id, audience), *values)) if count}

    if scope == 'it':
        tickets = counts_for('it')
        return {'it': len(tickets), 'tickets': {'it': tickets}}
    if scope not in ('personal', 'department'):
        raise ValueError('Invalid ticket scope.')
    personal = counts_for('personal')
    department = counts_for('department')
    return {
        'personal': len(personal), 'department': len(department),
        'combined': len(personal.keys() | department.keys()),
        'tickets': {'personal': personal, 'department': department},
    }


def _eligible_ids(connection, actor_id, scope, ticket_id, maximum):
    return [row[0] for row in connection.execute(f"""
        SELECT message.id FROM service_desk_messages message
        WHERE message.ticket_id=? AND message.id<=? AND {_ELIGIBLE}
        ORDER BY message.id
    """, (ticket_id, maximum, actor_id, scope == 'it'))]


def original_ticket_request(connection, ticket_id, *, other_than=None):
    """Read the separately stored submission; callers already checked ticket access."""
    row = connection.execute("""
        SELECT description,created_by_label,created_at FROM service_desk_tickets
        WHERE id=? AND (? IS NULL OR created_by<>?)
    """, (ticket_id, other_than, other_than)).fetchone()
    return dict(body=row[0], author=row[1], createdAt=row[2]) if row else None


def _signature(session, actor_id, scope, ticket_id, expires, maximum, identities, original):
    data = json.dumps([session, actor_id, scope, ticket_id, expires, maximum, identities, original],
                      separators=(',', ':')).encode('utf-8')
    return hmac.new(_PROOF_KEY, data, hashlib.sha256).hexdigest()


def conversation_read_proof(connection, actor_id, scope, ticket_id, session, messages, *, original_request=None):
    """Called only in the authorised read transaction that returned these rows."""
    if not session:
        return None
    original = original_ticket_request(connection, ticket_id, other_than=actor_id) if scope == 'it' else None
    if original is not None and original != original_request:
        return None
    maximum = max((message['id'] for message in messages), default=0)
    returned = {message['id'] for message in messages}
    identities = _eligible_ids(connection, actor_id, scope, ticket_id, maximum)
    if (not identities and original is None) or not set(identities).issubset(returned):
        return None
    expires = int(time.time()) + _PROOF_SECONDS
    return f'{expires}.{maximum}.' + _signature(
        session, actor_id, scope, ticket_id, expires, maximum, identities, original)


def acknowledge_conversation(connection, actor_id, scope, ticket_id, session, payload):
    """Caller must hold BEGIN IMMEDIATE and have rechecked session/ticket access.

    The upper bound is only a query limit: the signature also authenticates
    every eligible identity in the exact returned snapshot. A changed set
    cannot be acknowledged. Newer messages remain unread.
    """
    if not connection.in_transaction:
        raise RuntimeError('Read acknowledgement requires an active transaction')
    if not session or set(payload) != {'proof'} or not isinstance(payload['proof'], str):
        raise ValueError('Invalid conversation acknowledgement.')
    parts = payload['proof'].split('.')
    if (len(parts) != 3 or any(not part.isascii() or not part.isdecimal() or len(part)>19
                               for part in parts[:2]) or len(parts[2]) != 64
            or any(character not in '0123456789abcdef' for character in parts[2])):
        raise ValueError('Invalid conversation acknowledgement.')
    expires, maximum = map(int, parts[:2])
    now = time.time()
    if not now < expires <= now + _PROOF_SECONDS or not 0 <= maximum <= 2**63-1:
        raise PermissionError('Conversation acknowledgement expired or invalid.')
    identities = _eligible_ids(connection, actor_id, scope, ticket_id, maximum)
    original = original_ticket_request(connection, ticket_id, other_than=actor_id) if scope == 'it' else None
    expected = _signature(session, actor_id, scope, ticket_id, expires, maximum, identities, original)
    if not hmac.compare_digest(parts[2], expected):
        raise PermissionError('Conversation acknowledgement no longer valid.')
    connection.executemany("""
        INSERT INTO service_desk_message_reads(account_id,message_id) VALUES(?,?)
        ON CONFLICT(account_id,message_id) DO NOTHING
    """, ((actor_id, identity) for identity in identities))
    if original is not None:
        connection.execute("""
            INSERT INTO service_desk_ticket_reads(account_id,ticket_id) VALUES(?,?)
            ON CONFLICT(account_id,ticket_id) DO NOTHING
        """, (actor_id, ticket_id))
    return {'unreadCount': connection.execute(f"""
        SELECT {UNREAD_COUNT} FROM service_desk_tickets ticket WHERE ticket.id=?
    """, (*unread_parameters(actor_id, scope), ticket_id)).fetchone()[0]}
