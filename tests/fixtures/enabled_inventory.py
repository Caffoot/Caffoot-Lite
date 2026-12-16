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
