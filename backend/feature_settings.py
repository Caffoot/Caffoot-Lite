"""Durable organisation-wide feature choices, separate from inventory settings."""
from backend.audit_events import record_actor_event
from backend.http_security import unique_request_fields
from backend.permissions import _admin
from backend.sessions import session_account

FEATURES = ('devices', 'ipam', 'racks', 'suppliers', 'equipment_lifecycle', 'it_assets')
AVAILABLE_FEATURES = frozenset(('devices', 'ipam', 'racks', 'it_assets', 'suppliers', 'equipment_lifecycle'))


def unique_feature_fields(pairs):
    """Reject repeated JSON fields instead of silently choosing one value."""
    return unique_request_fields(pairs, "Duplicate feature setting field")


def read_feature_settings(connection, account_id):
    """Return saved choices only to an active, MFA-enrolled administrator."""
    _admin(connection, account_id)
    return {feature: bool(enabled) for feature, enabled in connection.execute(
        "SELECT feature,enabled FROM organisation_features ORDER BY feature"
    )}


def save_feature_setting(connection, account_id, session_token, payload):
    """Save one confirmed choice and its audit event together.

    Recheck the session and administrator after obtaining the write lock, so a
    waiting request cannot use access that was revoked by another administrator.
    """
    connection.execute("BEGIN IMMEDIATE")
    try:
        if session_account(connection, session_token) != account_id:
            raise PermissionError("Verified administrator session required")
        _admin(connection, account_id)
        if (not isinstance(payload, dict)
                or set(payload) not in ({'feature', 'enabled'},
                                       {'feature', 'enabled', 'confirmDisable'})
                or not isinstance(payload['feature'], str)
                or payload['feature'] not in FEATURES
                or type(payload['enabled']) is not bool
                or ('confirmDisable' in payload and type(payload['confirmDisable']) is not bool)):
            raise ValueError("Invalid feature setting")
        feature, enabled = payload['feature'], payload['enabled']
        if feature not in AVAILABLE_FEATURES:
            raise ValueError("This feature is unavailable until Stage 4")
        if not enabled and payload.get('confirmDisable') is not True:
            raise ValueError("Disabling a feature requires confirmation")
        row = connection.execute(
            "SELECT enabled FROM organisation_features WHERE feature=?", (feature,)
        ).fetchone()
        if row is None:
            raise ValueError("Feature settings are incomplete")
        if bool(row[0]) != enabled:
            connection.execute(
                "UPDATE organisation_features SET enabled=? WHERE feature=?",
                (int(enabled), feature),
            )
            record_actor_event(
                connection, account_id, kind="Settings", action="Updated",
                label=feature, reason="Optional feature setting changed",
                subject=("Settings", "feature:" + feature, {
                    "devices": "Devices", "ipam": "IPAM", "racks": "Racks",
                    "suppliers": "Suppliers", "equipment_lifecycle": "Equipment Lifecycle",
                    "it_assets": "IT Assets",
                }[feature]),
                fields=["Enabled"], before={"enabled": bool(row[0])},
                after={"enabled": enabled},
            )
        result = read_feature_settings(connection, account_id)
        connection.commit()
        return result
    except BaseException:
        connection.rollback()
        raise


def validate_onboarding_state(connection):
    """Require the one durable organisation state rather than guessing freshness."""
    if connection.execute('SELECT id,complete FROM organisation_onboarding').fetchall() not in (
            [(1, 0)], [(1, 1)]):
        raise RuntimeError('Invalid organisation onboarding state')


def read_onboarding_settings(connection, account_id):
    """Expose the first-run state only to an active MFA-enrolled administrator."""
    features = read_feature_settings(connection, account_id)
    validate_onboarding_state(connection)
    return {'complete': bool(connection.execute(
        'SELECT complete FROM organisation_onboarding WHERE id=1').fetchone()[0]), 'features': features}


def save_onboarding_settings(connection, account_id, session_token, payload):
    """Save all six choices, audit and completion once under the same writer lock."""
    connection.execute('BEGIN IMMEDIATE')
    try:
        if session_account(connection, session_token) != account_id:
            raise PermissionError('Verified administrator session required')
        current = read_onboarding_settings(connection, account_id)
        if (not isinstance(payload, dict) or set(payload) != {'expectedFeatures', 'features'}
                or any(not isinstance(payload[key], dict) or set(payload[key]) != set(FEATURES)
                       or any(type(value) is not bool for value in payload[key].values())
                       for key in ('expectedFeatures', 'features'))):
            raise ValueError('Send all six expected and proposed feature choices as booleans')
        if current['complete'] or payload['expectedFeatures'] != current['features']:
            raise FileExistsError('Feature choices have changed or onboarding is complete. Reload the saved choices.')
        labels = dict(zip(FEATURES, ('Devices', 'IPAM', 'Racks', 'Suppliers', 'Equipment Lifecycle', 'IT Assets')))
        for feature in FEATURES:
            enabled = payload['features'][feature]
            if enabled != current['features'][feature]:
                connection.execute('UPDATE organisation_features SET enabled=? WHERE feature=?', (int(enabled), feature))
                record_actor_event(connection, account_id, kind='Settings', action='Updated', label=feature,
                    reason='Optional feature setting changed', subject=('Settings', 'feature:' + feature, labels[feature]),
                    fields=['Enabled'], before={'enabled': current['features'][feature]}, after={'enabled': enabled})
        connection.execute('UPDATE organisation_onboarding SET complete=1 WHERE id=1')
        record_actor_event(connection, account_id, kind='Settings', action='Updated', label='First-Run Onboarding',
            reason='First-run feature selection completed', subject=('Settings', 'onboarding', 'First-Run Onboarding'),
            fields=['Complete'], before={'complete': False}, after={'complete': True})
        result = read_onboarding_settings(connection, account_id)
        connection.commit()
        return result
    except BaseException:
        connection.rollback()
        raise
