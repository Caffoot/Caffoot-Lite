"""Store current network, address and virtual drive details separately from legacy records."""
import json

# The row keys match the existing inventory identities. A missing row means
# there are no current advanced details, even if a legacy record used the same field names.
ADVANCED_INVENTORY_TABLES = {
    'devices': ('inventory_batch1_devices', 'inventory_devices', 'id'),
    'subnets': ('inventory_batch1_subnets', 'inventory_subnets', 'id'),
    'ipAllocations': ('inventory_batch1_allocations', 'inventory_ip_allocations', 'ip'),
}


def create_advanced_inventory_tables(connection):
    for table, parent, key in ADVANCED_INVENTORY_TABLES.values():
        connection.execute(f'''
            CREATE TABLE {table} (
                identity TEXT PRIMARY KEY NOT NULL REFERENCES {parent}({key}) ON DELETE CASCADE,
                details TEXT NOT NULL CHECK(json_valid(details) AND json_type(details)='object')
            )
        ''')


def validate_advanced_inventory_storage(connection):
    for table, parent, key in ADVANCED_INVENTORY_TABLES.values():
        if connection.execute(f'''
            SELECT 1 FROM {table} AS active
            LEFT JOIN {parent} AS base ON base.{key}=active.identity
            WHERE base.{key} IS NULL LIMIT 1
        ''').fetchone():
            raise RuntimeError('Advanced inventory details refer to a missing inventory record')


def has_advanced_inventory_schema(connection):
    return connection.execute('SELECT 1 FROM schema_migrations WHERE version=36').fetchone() is not None


def read_advanced_inventory(connection, collection):
    table, _, _ = ADVANCED_INVENTORY_TABLES[collection]
    return {identity: json.loads(details)
            for identity, details in connection.execute(f'SELECT identity, details FROM {table}')}


def write_advanced_inventory(connection, collection, identity, details):
    if not connection.in_transaction:
        raise RuntimeError('Advanced inventory changes require an inventory transaction')
    table, _, _ = ADVANCED_INVENTORY_TABLES[collection]
    if not details:
        connection.execute(f'DELETE FROM {table} WHERE identity=?', (identity,))
        return
    connection.execute(f'''
        INSERT INTO {table}(identity, details) VALUES(?,?)
        ON CONFLICT(identity) DO UPDATE SET details=excluded.details
    ''', (identity, json.dumps(details, ensure_ascii=False, allow_nan=False)))


class InventorySnapshot(dict):
    """Keep newer details separate so the original inventory fields stay the same."""

    def __init__(self, connection):
        super().__init__()
        self.batch1 = ({key: read_advanced_inventory(connection, key) for key in ADVANCED_INVENTORY_TABLES}
                       if has_advanced_inventory_schema(connection) else {})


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
                             ('networkInterfaces', 'primaryAddressId', 'portGroups', 'wanConnections', 'portInventory'))
    old = previous.get('typeDetails')
    new = record.get('typeDetails')
    old = old if isinstance(old, dict) else {}
    if isinstance(new, dict) or 'virtualDrives' in old:
        if not isinstance(new, dict) and 'typeDetails' in record:
            raise ValueError('Historical Virtual Drives data would be lost')
        record['typeDetails'] = preserve_fields(dict(new or {}), old, ('virtualDrives',))
    return record
