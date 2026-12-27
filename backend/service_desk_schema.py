"""Store Service Desk tickets against the existing equipment and its history."""
from backend.stock_schema import stock_schema_statements

DEFAULT_TICKET_CATEGORIES = (
    'Access Permissions / Folder Access',
    'Email / Sending & Receiving Issues',
    'Hardware / Physical Damage',
    'Internet Issues / Website Problems',
    'LAN / Shared Drive Issues',
    'Maintenance / Upgrades',
    'Password / Access',
    'Peripherals / Accessories',
    'Printing / Printer Configuration',
    'Software / Applications',
    'User Account / Login',
    'Other / Not Listed',
)

SOFTWARE_TICKET_CATEGORY_ID = DEFAULT_TICKET_CATEGORIES.index('Software / Applications') + 1
OTHER_TICKET_CATEGORY_ID = len(DEFAULT_TICKET_CATEGORIES)

SERVICE_DESK_SCHEMA = """
CREATE TABLE service_desk_categories (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name))>0),
    hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1))
);
CREATE TABLE service_desk_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT REFERENCES inventory_devices(id) ON DELETE RESTRICT,
    stock_unit_id TEXT REFERENCES it_asset_stock_units(id) ON DELETE RESTRICT,
    stock_item_id TEXT REFERENCES it_asset_stock_items(id) ON DELETE RESTRICT,
    device_assignment_id INTEGER REFERENCES device_assignments(id) ON DELETE RESTRICT,
    stock_issue_id INTEGER REFERENCES it_asset_stock_entries(id) ON DELETE RESTRICT,
    stock_movement_at_creation INTEGER REFERENCES it_asset_stock_movements(id) ON DELETE RESTRICT,
    created_by INTEGER NOT NULL,
    created_by_label TEXT NOT NULL,
    employee_id TEXT REFERENCES staff_members(id) ON DELETE RESTRICT,
    employee_label TEXT,
    technician_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
    category_id INTEGER NOT NULL REFERENCES service_desk_categories(id) ON DELETE RESTRICT,
    category_label TEXT NOT NULL,
    subject TEXT NOT NULL CHECK(length(trim(subject))>0),
    description TEXT NOT NULL CHECK(length(trim(description))>0),
    status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open','In Progress','On Hold','Closed')),
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High')),
    status_before_hold TEXT CHECK(status_before_hold IN ('Open','In Progress')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK((device_id IS NOT NULL)+(stock_unit_id IS NOT NULL)+(stock_item_id IS NOT NULL)=1),
    CHECK(device_assignment_id IS NULL OR device_id IS NOT NULL),
    CHECK(stock_issue_id IS NULL OR device_id IS NULL),
    CHECK((stock_issue_id IS NULL)=(stock_movement_at_creation IS NULL)),
    CHECK((status='On Hold')=(status_before_hold IS NOT NULL))
);
CREATE INDEX service_desk_tickets_device ON service_desk_tickets(device_id);
CREATE INDEX service_desk_tickets_unit ON service_desk_tickets(stock_unit_id);
CREATE INDEX service_desk_tickets_item ON service_desk_tickets(stock_item_id);
CREATE TABLE service_desk_events (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES service_desk_tickets(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('Created','Status Changed','Assignment Changed',
        'Priority Changed','Category Changed','Message Added','Message Edited','Closed','Reopened')),
    actor_id INTEGER NOT NULL,
    actor_label TEXT NOT NULL,
    happened_at TEXT NOT NULL,
    employee_visible INTEGER NOT NULL CHECK(employee_visible IN (0,1)),
    details TEXT NOT NULL CHECK(json_valid(details) AND json_type(details)='object'),
    private_details TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(private_details) AND json_type(private_details)='object'),
    UNIQUE(ticket_id,id)
);
CREATE TABLE service_desk_messages (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES service_desk_tickets(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('Reply','IT Update','Resolution Note')),
    employee_visible INTEGER NOT NULL CHECK(employee_visible IN (0,1)),
    actor_id INTEGER NOT NULL,
    actor_label TEXT NOT NULL,
    created_at TEXT NOT NULL,
    edited_at TEXT,
    body TEXT NOT NULL CHECK(length(trim(body))>0),
    CHECK(kind='IT Update' OR employee_visible=1),
    UNIQUE(ticket_id,id)
);
CREATE TABLE service_desk_attachments (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER NOT NULL,
    message_id INTEGER NOT NULL,
    filename TEXT NOT NULL CHECK(length(trim(filename))>0),
    contents BLOB NOT NULL CHECK(typeof(contents)='blob' AND length(contents) BETWEEN 1 AND 10000000),
    FOREIGN KEY(ticket_id,message_id) REFERENCES service_desk_messages(ticket_id,id) ON DELETE CASCADE
);
CREATE INDEX service_desk_attachments_message ON service_desk_attachments(ticket_id,message_id);
CREATE TABLE service_desk_closures (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES service_desk_tickets(id) ON DELETE CASCADE,
    closed_event_id INTEGER NOT NULL UNIQUE,
    resolution_message_id INTEGER NOT NULL UNIQUE,
    reopened_event_id INTEGER UNIQUE,
    resolution_working_seconds INTEGER CHECK(resolution_working_seconds>=0),
    FOREIGN KEY(ticket_id,closed_event_id) REFERENCES service_desk_events(ticket_id,id) ON DELETE CASCADE,
    FOREIGN KEY(ticket_id,resolution_message_id) REFERENCES service_desk_messages(ticket_id,id) ON DELETE CASCADE,
    FOREIGN KEY(ticket_id,reopened_event_id) REFERENCES service_desk_events(ticket_id,id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX service_desk_current_closure ON service_desk_closures(ticket_id)
    WHERE reopened_event_id IS NULL;
CREATE TRIGGER service_desk_ticket_equipment_insert BEFORE INSERT ON service_desk_tickets BEGIN
    SELECT RAISE(ABORT,'Ticket equipment must use its canonical record')
    WHERE EXISTS(SELECT 1 FROM it_asset_stock_units WHERE id=NEW.stock_unit_id AND device_id IS NOT NULL)
       OR EXISTS(SELECT 1 FROM it_asset_stock_items WHERE id=NEW.stock_item_id AND tracking_mode!='quantity');
    SELECT RAISE(ABORT,'Ticket assignment must match its Device')
    WHERE NEW.device_assignment_id IS NOT NULL AND NOT EXISTS(
        SELECT 1 FROM device_assignments WHERE id=NEW.device_assignment_id AND device_id=NEW.device_id);
    SELECT RAISE(ABORT,'Ticket issue must match its IT Asset')
    WHERE NEW.stock_issue_id IS NOT NULL AND NOT EXISTS(
        SELECT 1 FROM it_asset_stock_entries e JOIN it_asset_stock_movements m ON m.id=e.movement_id
        WHERE e.id=NEW.stock_issue_id AND e.to_state='issued' AND m.kind='issued'
          AND (e.stock_item_id=NEW.stock_item_id OR e.stock_unit_id=NEW.stock_unit_id)
          AND e.device_assignment_id IS NULL AND e.movement_id<=NEW.stock_movement_at_creation);
END;
CREATE TRIGGER service_desk_ticket_identity_update
BEFORE UPDATE OF id,device_id,stock_unit_id,stock_item_id,device_assignment_id,stock_issue_id,
    stock_movement_at_creation,created_by,created_by_label,employee_id,employee_label,created_at
ON service_desk_tickets BEGIN
    SELECT RAISE(ABORT,'Ticket identity and original assignment must be retained');
END;
"""


def has_service_desk_storage(connection):
    """Check for the ticket table when opening an earlier database schema."""
    return connection.execute(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='service_desk_tickets'"
    ).fetchone() is not None


def migrate_service_desk(connection):
    """Create the ticket tables within the existing versioned transaction."""
    # Old versions ignored unknown sections. A stray grant must never start
    # giving access to private conversations simply because of an upgrade.
    for table in ('role_grants', 'account_permission_overrides'):
        if connection.execute(f"SELECT 1 FROM {table} WHERE section='Service Desk'").fetchone():
            raise RuntimeError('Unexpected pre-existing Service Desk grants')
    for statement in stock_schema_statements(SERVICE_DESK_SCHEMA):
        connection.execute(statement)
    connection.executemany(
        'INSERT INTO service_desk_categories(id,name) VALUES(?,?)',
        enumerate(DEFAULT_TICKET_CATEGORIES, start=1),
    )


def migrate_ticket_software(connection):
    """Keep the software label as it was when the request was raised."""
    connection.execute('ALTER TABLE service_desk_tickets ADD COLUMN affected_software TEXT')


def migrate_service_desk_reporting(connection):
    """Retain applied calendars and completed measurements in existing data."""
    connection.execute("""
        CREATE TABLE service_desk_calendars (
            id INTEGER PRIMARY KEY,
            effective_at TEXT NOT NULL,
            working_hours TEXT NOT NULL CHECK(json_type(working_hours)='array'),
            excluded_dates TEXT NOT NULL CHECK(json_type(excluded_dates)='object'),
            timezone_name TEXT,
            timezone_rules BLOB,
            saved_by INTEGER,
            CHECK((timezone_name IS NULL)=(timezone_rules IS NULL))
        )
    """)
    connection.execute("""
        CREATE TRIGGER service_desk_closure_measurement_immutable
        BEFORE UPDATE OF resolution_working_seconds ON service_desk_closures
        WHEN NEW.resolution_working_seconds IS NOT OLD.resolution_working_seconds
        BEGIN
            SELECT RAISE(ABORT,'Completed ticket measurements cannot be changed');
        END
    """)
    connection.execute("""
        CREATE INDEX service_desk_events_reporting ON service_desk_events(happened_at,kind)
    """)

    connection.execute("""
        CREATE TABLE service_desk_report_preferences (
            account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
            period TEXT NOT NULL,
            start_date TEXT,
            end_date TEXT
        )
    """)



def migrate_message_reads(connection):
    """Add private per-account message receipts without altering any existing messages."""
    connection.execute("""
        CREATE TABLE service_desk_message_reads (
            account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
            message_id INTEGER NOT NULL REFERENCES service_desk_messages(id) ON DELETE CASCADE,
            PRIMARY KEY(account_id,message_id)
        ) WITHOUT ROWID
    """)
    connection.execute("""
        CREATE INDEX service_desk_message_reads_message ON service_desk_message_reads(message_id)
    """)


def validate_message_reads(connection):
    """Fail closed if the schema marker exists without the required relationships."""
    columns = connection.execute("PRAGMA table_info(service_desk_message_reads)").fetchall()
    if [(row[1], row[2], row[3], row[5]) for row in columns] != [
            ('account_id', 'INTEGER', 1, 1), ('message_id', 'INTEGER', 1, 2)]:
        raise RuntimeError('Invalid Service Desk read receipt schema')
    references = connection.execute("PRAGMA foreign_key_list(service_desk_message_reads)").fetchall()
    if {(row[2], row[3], row[4], row[6]) for row in references} != {
            ('accounts', 'account_id', 'id', 'CASCADE'),
            ('service_desk_messages', 'message_id', 'id', 'CASCADE')} or len(references) != 2:
        raise RuntimeError('Invalid Service Desk read receipt relationships')
    index = connection.execute("PRAGMA index_info(service_desk_message_reads_message)").fetchall()
    if [row[2] for row in index] != ['message_id'] or not any(
            row[1] == 'service_desk_message_reads_message' and row[4] == 0
            for row in connection.execute("PRAGMA index_list(service_desk_message_reads)")):
        raise RuntimeError('Missing Service Desk read receipt index')
    if connection.execute("PRAGMA foreign_key_check(service_desk_message_reads)").fetchone():
        raise RuntimeError('Invalid Service Desk read receipt data')



def migrate_ticket_reads(connection):
    """Add original-request receipts without initialising or changing read state."""
    connection.execute("""
        CREATE TABLE service_desk_ticket_reads (
            account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
            ticket_id INTEGER NOT NULL REFERENCES service_desk_tickets(id) ON DELETE CASCADE,
            PRIMARY KEY(account_id,ticket_id)
        ) WITHOUT ROWID
    """)
    connection.execute("""
        CREATE INDEX service_desk_ticket_reads_ticket ON service_desk_ticket_reads(ticket_id)
    """)


def validate_ticket_reads(connection):
    """Reject a marker with missing, incompatible or invalid receipt storage."""
    columns = connection.execute("PRAGMA table_info(service_desk_ticket_reads)").fetchall()
    if [(row[1], row[2], row[3], row[5]) for row in columns] != [
            ('account_id', 'INTEGER', 1, 1), ('ticket_id', 'INTEGER', 1, 2)]:
        raise RuntimeError('Invalid Service Desk original-request receipt schema')
    references = connection.execute("PRAGMA foreign_key_list(service_desk_ticket_reads)").fetchall()
    if {(row[2], row[3], row[4], row[6]) for row in references} != {
            ('accounts', 'account_id', 'id', 'CASCADE'),
            ('service_desk_tickets', 'ticket_id', 'id', 'CASCADE')} or len(references) != 2:
        raise RuntimeError('Invalid Service Desk original-request receipt relationships')
    index = connection.execute("PRAGMA index_info(service_desk_ticket_reads_ticket)").fetchall()
    if [row[2] for row in index] != ['ticket_id'] or not any(
            row[1] == 'service_desk_ticket_reads_ticket' and row[4] == 0
            for row in connection.execute("PRAGMA index_list(service_desk_ticket_reads)")):
        raise RuntimeError('Missing Service Desk original-request receipt index')
    if connection.execute("PRAGMA foreign_key_check(service_desk_ticket_reads)").fetchone():
        raise RuntimeError('Invalid Service Desk original-request receipt data')



def general_ticket_schema():
    """Extend the original equipment constraints with a separate general kind."""
    table = next(sql for sql in stock_schema_statements(SERVICE_DESK_SCHEMA)
                 if sql.startswith('CREATE TABLE service_desk_tickets '))
    table = table.replace('CREATE TABLE service_desk_tickets', 'CREATE TABLE "service_desk_tickets"', 1)
    table = table.replace('    CHECK((device_id IS NOT NULL)+(stock_unit_id IS NOT NULL)+(stock_item_id IS NOT NULL)=1),', """
    affected_software TEXT,
    ticket_kind TEXT NOT NULL DEFAULT 'equipment' CHECK(ticket_kind IN ('equipment','general')),
    requester_account_id INTEGER CHECK(requester_account_id IS NULL OR
        (typeof(requester_account_id)='integer' AND requester_account_id>0)),
    CHECK((ticket_kind='equipment' AND requester_account_id IS NULL
           AND (device_id IS NOT NULL)+(stock_unit_id IS NOT NULL)+(stock_item_id IS NOT NULL)=1)
       OR (ticket_kind='general' AND employee_id IS NOT NULL
           AND device_id IS NULL AND stock_unit_id IS NULL AND stock_item_id IS NULL
           AND device_assignment_id IS NULL AND stock_issue_id IS NULL
           AND stock_movement_at_creation IS NULL AND affected_software IS NULL)),""")
    return table


def general_ticket_identity_guard():
    """Retain requester snapshots as well as the original equipment identity."""
    guard = next(sql for sql in stock_schema_statements(SERVICE_DESK_SCHEMA)
                 if sql.startswith('CREATE TRIGGER service_desk_ticket_identity_update'))
    return guard.replace('BEFORE UPDATE OF id,', 'BEFORE UPDATE OF ticket_kind,requester_account_id,id,')


def migrate_general_requests(connection):
    """Copy tickets unchanged while rebuilding the table and preserving its links."""
    from backend.shared_device_schema import replace_table
    if not connection.in_transaction or connection.execute('PRAGMA foreign_keys').fetchone()[0]:
        raise RuntimeError('Schema 35 requires the locked SQLite table rebuild transaction')
    if connection.execute('PRAGMA foreign_key_check').fetchone():
        raise RuntimeError('Existing ticket relationships failed verification')
    objects = [sql for name, sql in connection.execute(
        "SELECT name,sql FROM sqlite_schema WHERE tbl_name='service_desk_tickets' "
        "AND type IN ('index','trigger') AND sql IS NOT NULL ORDER BY name")
        if name != 'service_desk_ticket_identity_update']
    objects.append(general_ticket_identity_guard())
    settings = connection.execute('PRAGMA legacy_alter_table').fetchone()[0]
    connection.execute('PRAGMA legacy_alter_table=ON')
    try:
        replace_table(connection, 'service_desk_tickets', general_ticket_schema(), objects)
    finally:
        connection.execute(f'PRAGMA legacy_alter_table={settings}')
    if not connection.execute("SELECT 1 FROM service_desk_categories WHERE name=? COLLATE NOCASE",
                              ('General Question',)).fetchone():
        connection.execute("INSERT INTO service_desk_categories(name) VALUES('General Question')")
    if connection.execute('PRAGMA foreign_key_check').fetchone() or connection.execute(
            'PRAGMA integrity_check').fetchall() != [('ok',)]:
        raise RuntimeError('Ticket upgrade failed integrity verification')


def validate_general_requests(connection):
    """Reject missing kind constraints or immutable identity protection at startup."""
    from backend.stock_schema import normalise_schema_statement
    for name, expected in (('service_desk_tickets', general_ticket_schema()),
                           ('service_desk_ticket_identity_update', general_ticket_identity_guard())):
        row = connection.execute('SELECT sql FROM sqlite_schema WHERE name=?', (name,)).fetchone()
        if row is None or normalise_schema_statement(row[0]) != normalise_schema_statement(expected):
            raise RuntimeError('Invalid general request schema')
    if connection.execute('PRAGMA foreign_key_check(service_desk_tickets)').fetchone():
        raise RuntimeError('Invalid general request relationships')
