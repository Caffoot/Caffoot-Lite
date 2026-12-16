"""Store each account’s saved inventory views and duplication receipts without changing inventory records."""


def migrate_device_preferences(connection):
    connection.execute('''CREATE TABLE device_duplication_operations (
        account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        operation_id TEXT NOT NULL,
        request_digest TEXT NOT NULL,
        result_ids TEXT NOT NULL CHECK(json_valid(result_ids) AND json_type(result_ids)='array'),
        created_at INTEGER NOT NULL,
        PRIMARY KEY(account_id, operation_id)
    )''')
    connection.execute('''CREATE TABLE device_inventory_view_preferences (
        account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision>=0),
        selected_view_id TEXT,
        views_json TEXT NOT NULL CHECK(json_valid(views_json) AND json_type(views_json)='array')
    )''')


def validate_device_preferences_storage(connection):
    for table in ('device_duplication_operations', 'device_inventory_view_preferences'):
        if connection.execute(f'''SELECT 1 FROM {table} p LEFT JOIN accounts a ON a.id=p.account_id
                                 WHERE a.id IS NULL LIMIT 1''').fetchone():
            raise RuntimeError('Device preferences contain an unavailable account')
