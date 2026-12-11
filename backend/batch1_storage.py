"""Trusted storage for active Batch 1 fields, separate from legacy record JSON."""
import json

# The row keys match the existing inventory identities. A missing row means
# there is no active Batch 1 data, irrespective of the historical JSON shape.
BATCH_TABLES = {
    'devices': ('inventory_batch1_devices', 'inventory_devices', 'id'),
    'subnets': ('inventory_batch1_subnets', 'inventory_subnets', 'id'),
    'ipAllocations': ('inventory_batch1_allocations', 'inventory_ip_allocations', 'ip'),
}


def migrate_batch1(connection):
    for table, parent, key in BATCH_TABLES.values():
        connection.execute(f'''
            CREATE TABLE {table} (
                identity TEXT PRIMARY KEY NOT NULL REFERENCES {parent}({key}) ON DELETE CASCADE,
                details TEXT NOT NULL CHECK(json_valid(details) AND json_type(details)='object')
            )
        ''')


def validate_batch1_storage(connection):
    for table, parent, key in BATCH_TABLES.values():
        if connection.execute(f'''
            SELECT 1 FROM {table} AS active
            LEFT JOIN {parent} AS base ON base.{key}=active.identity
            WHERE base.{key} IS NULL LIMIT 1
        ''').fetchone():
            raise RuntimeError('Batch 1 inventory contains an orphaned record')


def batch1_installed(connection):
    return connection.execute('SELECT 1 FROM schema_migrations WHERE version=36').fetchone() is not None


def read_batch1(connection, collection):
    table, _, _ = BATCH_TABLES[collection]
    return {identity: json.loads(details)
            for identity, details in connection.execute(f'SELECT identity, details FROM {table}')}


def write_batch1(connection, collection, identity, details):
    if not connection.in_transaction:
        raise RuntimeError('Batch 1 changes require an inventory transaction')
    table, _, _ = BATCH_TABLES[collection]
    if not details:
        connection.execute(f'DELETE FROM {table} WHERE identity=?', (identity,))
        return
    connection.execute(f'''
        INSERT INTO {table}(identity, details) VALUES(?,?)
        ON CONFLICT(identity) DO UPDATE SET details=excluded.details
    ''', (identity, json.dumps(details, ensure_ascii=False, allow_nan=False)))


class InventorySnapshot(dict):
    """Source-shaped inventory with active storage outside the legacy key space."""

    def __init__(self, connection):
        super().__init__()
        self.batch1 = ({key: read_batch1(connection, key) for key in BATCH_TABLES}
                       if batch1_installed(connection) else {})


def active_records(state, collection):
    return getattr(state, 'batch1', {}).get(collection, {})


def preserve_fields(record, previous, keys):
    """Ordinary saves cannot create, overwrite or drop historical collisions."""
    for key in keys:
        if key in record and (key not in previous or record[key] != previous[key]
                              or type(record[key]) is not type(previous[key])):
            raise ValueError('Historical inventory fields cannot be changed by this editor')
        if key in previous:
            record[key] = previous[key]
    return record


def preserve_device_collisions(record, previous):
    record = preserve_fields(dict(record), previous,
                             ('networkInterfaces', 'primaryAddressId', 'portGroups', 'wanConnections'))
    old = previous.get('typeDetails')
    new = record.get('typeDetails')
    old = old if isinstance(old, dict) else {}
    if isinstance(new, dict) or 'virtualDrives' in old:
        if not isinstance(new, dict) and 'typeDetails' in record:
            raise ValueError('Historical Virtual Drives data would be lost')
        record['typeDetails'] = preserve_fields(dict(new or {}), old, ('virtualDrives',))
    return record
