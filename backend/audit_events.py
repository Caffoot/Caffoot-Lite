"""Actor attribution and bounded credential observations, without sensitive data.

Store the authenticated account name at the time of the event so history
remains attributable if a user account is subsequently renamed or deleted.
All writers still own their existing transaction and permission boundaries.
"""

from datetime import datetime, timezone
import json
import logging
import sqlite3
import time

# Only simple, approved inventory identifiers and placement properties may be
# retained as before/after values. Notes, passwords, credentials, arbitrary
# extension properties and nested objects are deliberately never copied.
_DEVICE_DIFFERENCE_FIELDS = frozenset((
    "name", "type", "status", "location", "manufacturer", "model",
    "assetTag", "serialNumber", "mountType", "rackId", "rackUStart",
    "rackUEnd", "rackUHeight", "face", "pduMountingOrientation", "rackSide", "rackShelfAccessoryId", "virtualHostId",
    "virtualPlatform", "primaryIp", "ipReserved", "dhcpAssigned", "dhcpSubnetId", "dhcpReservation",
))
# Restrict new IPAM/Rack before-and-after snapshots to structural identifiers.
# Exclude notes, descriptions, passwords, private data and arbitrary extensions.
_INVENTORY_DIFFERENCE_FIELDS = {
    "ipAllocations": frozenset(("status", "deviceId", "reservedForDeviceId", "staticInDhcpPoolConfirmed")),
    "subnets": frozenset(("name", "kind", "cidr", "parentId", "gateway", "gatewayState", "networkGroupId", "vlan", "purpose")),
    "networkGroups": frozenset(("name",)),
    "vlans": frozenset(("name", "vlanId", "parentId")),
    "racks": frozenset(("name", "heightU", "location")),
    "rackAccessories": frozenset(("name", "type", "rackId", "face", "startU", "heightU", "side")),
}


_UNSAFE = object()


def _safe_audit_value(value):
    if value is None or isinstance(value, bool):
        return value
    if type(value) is int and -1000000000 < value < 1000000000:
        return value
    if isinstance(value, str) and len(value) <= 160 and all(
        ord(character) >= 32 and ord(character) != 127 for character in value
    ):
        return value
    return _UNSAFE


def safe_device_differences(before, after):
    """Bounded, non-sensitive before/after data for updated device fields."""
    if not isinstance(before, dict) or not isinstance(after, dict):
        return {}
    older, newer = {}, {}
    for name in sorted(_DEVICE_DIFFERENCE_FIELDS):
        prior = before.get(name)
        current = after.get(name)
        if prior == current:
            continue
        safe_prior, safe_current = _safe_audit_value(prior), _safe_audit_value(current)
        if safe_prior is _UNSAFE or safe_current is _UNSAFE:
            continue
        older[name], newer[name] = safe_prior, safe_current
    # Record only the named OS fields, never the surrounding details or licence data.
    previous_details = before.get("typeDetails") if isinstance(before.get("typeDetails"), dict) else {}
    current_details = after.get("typeDetails") if isinstance(after.get("typeDetails"), dict) else {}
    for key, label in (("softwarePlatform", "Operating System"),
                       ("softwareVersion", "OS / Platform Version")):
        prior, current = previous_details.get(key), current_details.get(key)
        if prior == current:
            continue
        safe_prior, safe_current = _safe_audit_value(prior), _safe_audit_value(current)
        if safe_prior is not _UNSAFE and safe_current is not _UNSAFE:
            older[label], newer[label] = safe_prior, safe_current
    return {"before": older, "after": newer} if older else {}



def safe_inventory_differences(before, after, collection, *, network_groups=()):
    """Safe structural before/after details for approved IPAM and Rack changes.

    Omit fields with unsafe, complex or excessively long values.  A record's
    private notes and arbitrary extra properties are never captured, even for
    full administrators.
    """
    allowed = _INVENTORY_DIFFERENCE_FIELDS.get(collection)
    if allowed is None:
        return {}
    older, newer = {}, {}
    if collection == "rackAccessories":
        # Keep event-time placement even where only one side exists.
        for key in sorted(allowed):
            candidates = [(values, _safe_audit_value(side[key]))
                          for side, values in ((before, older), (after, newer))
                          if isinstance(side, dict) and key in side]
            if all(value is not _UNSAFE for _, value in candidates):
                for values, value in candidates:
                    values[key] = value
        return {key: values for key, values in (("before", older), ("after", newer)) if values}
    if not isinstance(before, dict) or not isinstance(after, dict):
        return {}
    for key in sorted(allowed):
        old_value, new_value = before.get(key), after.get(key)
        if old_value == new_value:
            continue
        previous = _safe_audit_value(old_value)
        current = _safe_audit_value(new_value)
        if previous is _UNSAFE or current is _UNSAFE:
            continue
        older[key] = previous
        newer[key] = current
    if collection == 'subnets' and 'networkGroupId' in older:
        names = {group['id']: group['name'] for group in network_groups}
        for values in (older, newer):
            identity = values['networkGroupId']
            values['Network Group'] = names.get(identity, 'Recorded group reference: ' + str(identity)) if identity else 'Ungrouped'
            del values['networkGroupId']
    if collection == 'subnets' and before.get('dhcpPool') != after.get('dhcpPool'):
        def pool_label(subnet):
            pool = subnet.get('dhcpPool')
            return 'Disabled' if not pool else 'All eligible addresses' if pool.get('mode') == 'all' else str(pool.get('from')) + ' to ' + str(pool.get('to'))
        older['DHCP Pool'], newer['DHCP Pool'] = pool_label(before), pool_label(after)
    return {"before": older, "after": newer} if older else {}


def attribute_event(connection, account_id, event):
    row = connection.execute(
        "SELECT username FROM accounts WHERE id=? AND active=1",
        (account_id,),
    ).fetchone()
    if row is None:
        raise PermissionError("Active account required for audited change")
    return {
        **event,
        "actor": row[0],
        "actorId": account_id,
        "outcome": "Succeeded",
    }


def audit_subject(kind, identity, name):
    """Capture only a caller's explicit, bounded event-time subject fields.

    Identity is not proof that a record survived deletion, import or reset.
    The original audit label remains unchanged.
    """
    if not isinstance(kind, str) or kind not in (
            'Staff Member', 'Department', 'Device', 'Account', 'Role', 'Settings',
            'Subnet', 'Network Group', 'VLAN', 'Rack', 'Rack Accessory', 'IPAM', 'Stock Item',
            'Stock Unit', 'Stock Movement', 'Supplier', 'Supplier Location',
            'Supplier Contact', 'Supplier Note', 'Supplier Issue', 'Supplier Category', 'Supplier Issue Category', 'Supplier Issue Update'):
        return {}
    if type(identity) is int and 0 < identity <= 2**63-1:
        identity = str(identity)
    if (not isinstance(identity, str) or not identity.strip() or
            _safe_audit_value(identity) is _UNSAFE):
        return {}
    subject = {'kind': kind, 'id': identity}
    if isinstance(name, str) and name.strip() and _safe_audit_value(name) is not _UNSAFE:
        subject['name'] = name
    return {'recordSubject': subject}


def record_actor_event(connection, actor_id, *, kind, action, label,
                       reason, fields=(), before=None, after=None, confirmation_id=None,
                       subject=None, operation_actor=None, observation=None):
    """Append one sanitised, attributable security/account event.

    Call only inside an already-authorised mutation transaction. Passing
    safe, explicit field/value details is the caller's responsibility.
    Never pass passwords, MFA values, tokens or secret-bearing objects.
    """
    change = {
        "kind": str(kind), "action": str(action),
        "label": str(label), "fields": list(fields),
    }
    if subject is not None:
        change.update(audit_subject(*subject))
    if before is not None:
        change["before"] = before
    if after is not None:
        change["after"] = after
    event = {
        "at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "reason": str(reason), "changes": [change], "omitted": 0,
    }
    if confirmation_id is not None:
        # This public reference prevents a confirmed action being used twice.
        # It contains no session or confirmation secret.
        event["confirmationId"] = confirmation_id
    if observation is not None:
        if observation != 'sign_in':
            raise ValueError('Unknown authentication observation')
        event['authenticationObservation'] = observation
    if operation_actor is not None:
        if actor_id is not None or operation_actor not in ('Initial setup', 'Setup operation', 'Local host operator'):
            raise ValueError('Invalid operation actor')
        event.update(actor=operation_actor, outcome='Succeeded')
    else:
        event = attribute_event(connection, actor_id, event)
    connection.execute(
        "INSERT INTO inventory_change_history(record_json) VALUES(?)",
        (json.dumps(event, ensure_ascii=False),),
    )


# Fixed operation descriptions never copy a supplied username, credential or error.
AUTHENTICATION_OBSERVATIONS = {
    'sign_in': ('Signed in', 'Succeeded', 'Sign-in completed'),
    'sign_in_failed': ('Failed', 'Failed', 'Sign-in credentials rejected'),
    'required_mfa_failed': ('Failed', 'Failed', 'Required MFA credential proof rejected'),
    'setup_password_failed': ('Failed', 'Failed', 'Administrator setup password proof rejected'),
    'setup_mfa_failed': ('Failed', 'Failed', 'Administrator setup authenticator proof rejected'),
    'password_change_failed': ('Failed', 'Failed', 'Account password change credential proof rejected'),
    'mfa_start_failed': ('Failed', 'Failed', 'MFA enrolment password proof rejected'),
    'mfa_confirm_failed': ('Failed', 'Failed', 'MFA enrolment authenticator proof rejected'),
    'mfa_remove_failed': ('Failed', 'Failed', 'MFA removal credential proof rejected'),
    'email_verify_failed': ('Failed', 'Failed', 'Email verification credential proof rejected'),
    'email_recovery_failed': ('Failed', 'Failed', 'Email recovery credential proof rejected'),
    'sign_in_blocked': ('Blocked', 'Blocked', 'Repeated sign-in failures; temporary login throttle applied'),
    'required_mfa_blocked': ('Blocked', 'Blocked', 'Required MFA credential attempts temporarily blocked'),
    'setup_blocked': ('Blocked', 'Blocked', 'Administrator setup credential attempts temporarily blocked'),
    'suppressed': ('Blocked', 'Blocked', 'Public credential audit limit reached; further observations suppressed for this UTC 15-minute period'),
}
PUBLIC_CREDENTIAL_AUDIT_LIMIT = 100
PUBLIC_CREDENTIAL_AUDIT_PERIOD = 15 * 60


def is_authentication_observation(event):
    """Recognise only the fixed observational catalogue, never actual security changes."""
    if not isinstance(event, dict):
        return False
    code = event.get('authenticationObservation')
    if not isinstance(code, str) or code not in AUTHENTICATION_OBSERVATIONS:
        return False
    action, outcome, reason = AUTHENTICATION_OBSERVATIONS[code]
    changes = event.get('changes')
    return (event.get('reason') == reason and event.get('outcome') == outcome
            and isinstance(changes, list) and len(changes) == 1
            and isinstance(changes[0], dict) and changes[0].get('kind') == 'Security'
            and changes[0].get('action') == action and changes[0].get('fields') == []
            and 'before' not in changes[0] and 'after' not in changes[0])


_UNRECORDED_SIGN_IN_TARGET = object()


def sign_in_target_metadata(target):
    """Keep only a canonical lookup snapshot or an explicitly recorded missing account.

    Absence of this metadata in older events never means a lookup found no account.
    The target does not identify or authenticate the person making the attempt.
    """
    if target is None:
        return {'targetAccount': None}
    if not isinstance(target, dict) or set(target) != {'id', 'username'}:
        return {}
    identity, username = target['id'], target['username']
    if type(identity) is int:
        identity = str(identity)
    if (not isinstance(identity, str) or len(identity) > 19 or not identity.isascii() or not identity.isdecimal()
            or not 0 < int(identity) <= 2**63-1 or str(int(identity)) != identity
            or not isinstance(username, str) or not username.strip() or len(username) > 256):
        return {}
    return {'targetAccount': {'id': identity, 'username': username}}


def record_credential_observation(connection, code, *, subject_id=None, actor_id=None, now=None,
                                  sign_in_target=_UNRECORDED_SIGN_IN_TARGET):
    """Append a rejected proof after rollback, with a durable shared public budget.

    Subjects require independently verified account IDs; failed sign-in targets
    are canonical snapshots from the ordinary account lookup. Public failures
    never claim a signed-in actor. Database errors leave authentication, throttling
    and notification decisions unchanged; only a fixed diagnostic is emitted.
    """
    if code not in AUTHENTICATION_OBSERVATIONS or code in ('sign_in', 'suppressed'):
        raise ValueError('Unknown credential observation')
    now = time.time() if now is None else now
    public = actor_id is None
    try:
        if connection.in_transaction:
            raise RuntimeError('Record rejected credentials only after the credential transaction ends')
        connection.execute('BEGIN IMMEDIATE')
        if public:
            period = int(now // PUBLIC_CREDENTIAL_AUDIT_PERIOD) * PUBLIC_CREDENTIAL_AUDIT_PERIOD
            bounds = [datetime.fromtimestamp(value, timezone.utc).isoformat(timespec='microseconds').replace('+00:00', 'Z')
                      for value in (period, period + PUBLIC_CREDENTIAL_AUDIT_PERIOD)]
            count, suppressed = connection.execute("""
                SELECT count(*),coalesce(max(json_extract(record_json,'$.authenticationObservation')='suppressed'),0)
                FROM inventory_change_history
                WHERE (json_type(record_json,'$.publicCredentialObservation')='true'
                    OR (json_extract(record_json,'$.actor')='Unauthenticated'
                        AND json_extract(record_json,'$.outcome')='Blocked'
                        AND json_extract(record_json,'$.reason')='Repeated sign-in failures; temporary login throttle applied'))
                  AND json_extract(record_json,'$.at')>=? AND json_extract(record_json,'$.at')<?
            """, bounds).fetchone()
            if count >= PUBLIC_CREDENTIAL_AUDIT_LIMIT:
                if suppressed:
                    connection.commit()
                    return False
                code, subject_id = 'suppressed', None
        action, outcome, reason = AUTHENTICATION_OBSERVATIONS[code]
        event = dict(at=datetime.fromtimestamp(now, timezone.utc).isoformat(timespec='microseconds').replace('+00:00', 'Z'),
                     actor='Unauthenticated', outcome=outcome, reason=reason, omitted=0,
                     authenticationObservation=code)
        if public:
            event['publicCredentialObservation'] = True
        elif type(actor_id) is int:
            actor = connection.execute('SELECT username FROM accounts WHERE id=?', (actor_id,)).fetchone()
            if actor:
                event.update(actor=actor[0], actorId=actor_id)
        change = dict(kind='Security', action=action, label='Sign In' if public else 'Account Security', fields=[])
        if type(subject_id) is int:
            subject = connection.execute('SELECT username FROM accounts WHERE id=?', (subject_id,)).fetchone()
            if subject:
                change.update(audit_subject('Account', subject_id, subject[0]))
        if code == 'sign_in_failed' and sign_in_target is not _UNRECORDED_SIGN_IN_TARGET:
            change.update(sign_in_target_metadata(sign_in_target))
        event['changes'] = [change]
        connection.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                           (json.dumps(event, ensure_ascii=False),))
        connection.commit()
        return True
    except sqlite3.Error:
        try:
            connection.rollback()
        except sqlite3.Error:
            pass
        logging.getLogger(__name__).warning('Credential audit observation could not be stored')
        return False
