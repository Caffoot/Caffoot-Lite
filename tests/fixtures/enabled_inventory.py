"""Explicit enabled-feature baseline for existing inventory regression fixtures."""

import json


def enable_inventory_features(connection):
    """Model an existing installation; production fresh-install defaults stay off."""
    if connection.execute("SELECT 1 FROM sqlite_schema WHERE name='organisation_onboarding'").fetchone():
        connection.execute('UPDATE organisation_onboarding SET complete=1')
    connection.execute("UPDATE organisation_features SET enabled=1 WHERE feature IN ('devices','ipam','racks')")
    row = connection.execute("SELECT value_json FROM inventory_settings WHERE key='deviceLocations'").fetchone()
    names = json.loads(row[0]) if row else ['Unknown']
    if 'Office' not in names:
        connection.execute(
            "INSERT INTO inventory_settings(key,value_json) VALUES('deviceLocations',?) "
            "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
            (json.dumps([*names, 'Office']),),
        )
    connection.commit()


class DeviceReservationFixtures:
    """Create explicit test grants; direct domain calls still verify a real session and proof."""

    def __init__(self, connection, sessions=None):
        self.connection = connection
        self.sessions = dict(sessions or {})
        self.identities = {}
        for account_id, in connection.execute("SELECT id FROM accounts"):
            self.session(account_id)

    def session(self, account_id):
        import hashlib
        import secrets
        import time
        if account_id not in self.sessions:
            token = secrets.token_hex(32)
            self.connection.execute("INSERT INTO account_sessions VALUES(?,?,?,?)",
                                    (hashlib.sha256(token.encode("ascii")).hexdigest(), account_id,
                                     int(time.time()) + 3600, int(time.time())))
            self.connection.commit()
            self.sessions[account_id] = token
        return self.sessions[account_id]

    def reserve(self, device_id, account_id, expiry=None, base_revision=None):
        import secrets
        import time
        from backend.device_edit_reservations import reservation_verifier, start_device_reservation
        from backend.permissions import can_access
        session = self.session(account_id)
        revision, = self.connection.execute("SELECT revision FROM inventory_devices WHERE id=?", (device_id,)).fetchone()
        # Existing fixture calls intentionally replace the previous setup row.
        # Real interleaving tests use the public acquisition operation directly.
        self.connection.execute("DELETE FROM device_edit_reservations WHERE device_id=?", (device_id,))
        self.connection.commit()
        section = next((section for section in ("Devices", "Racks", "IPAM")
                        if can_access(self.connection, account_id, section, edit=True)), None)
        if section and expiry is None and base_revision is None:
            identity = start_device_reservation(self.connection, account_id, session, device_id, section)["reservationId"]
        else:
            # Deliberately seed invalid, expired, revision-mismatched or restricted-owner cases.
            identity = secrets.token_hex(32)
            self.connection.execute(
                "INSERT INTO device_edit_reservations(device_id,account_id,expires_at,base_revision,reservation_hash) VALUES(?,?,?,?,?)",
                (device_id, account_id, int(time.time()) + 300 if expiry is None else expiry,
                 revision if base_revision is None else base_revision, reservation_verifier(session, identity)))
            self.connection.commit()
        self.identities[account_id, device_id] = identity
        return revision

    def save(self, connection, account_id, device_id, revision, record, *args, **kwargs):
        from backend.device_saves import save_reserved_device
        return save_reserved_device(connection, account_id, device_id, revision, record, *args,
                                    session_token=self.sessions.get(account_id, "0" * 64),
                                    reservation_id=self.identities.get((account_id, device_id), "0" * 64), **kwargs)

    def delete(self, connection, account_id, device_id, revision, *args, **kwargs):
        from backend.device_saves import delete_reserved_device
        return delete_reserved_device(connection, account_id, device_id, revision, *args,
                                      session_token=self.sessions.get(account_id, "0" * 64),
                                      reservation_id=self.identities.get((account_id, device_id), "0" * 64), **kwargs)
