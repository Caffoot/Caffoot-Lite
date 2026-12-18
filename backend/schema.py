"""SQLite tables and numbered upgrades for the shared Caffoot Lite application.

Inventory JSON retains optional and historical fields. Account, profile and
email-challenge tables support the authenticated server without changing
the published inventory import format."""
import sqlite3
from backend.role_policy import evaluate_role_policy
from backend.stock_schema import migrate_it_asset_stock, validate_it_asset_stock
from backend.assignment_closure import migrate_assignment_closure, validate_assignment_closure
from backend.equipment_associations import migrate_equipment_associations, validate_equipment_associations
from backend.handover_schema import migrate_device_handovers, validate_device_handovers

from backend.supplier_schema import migrate_suppliers
from backend.supplier_issue_schema import migrate_supplier_issues

from backend.equipment_supplier_schema import migrate_equipment_suppliers

from backend.equipment_lifecycle_schema import migrate_equipment_lifecycle

from backend.service_desk_schema import (migrate_service_desk, migrate_service_desk_reporting,
                                         migrate_ticket_software, migrate_message_reads,
                                         validate_message_reads, migrate_ticket_reads, validate_ticket_reads)

from backend.email_templates import migrate_email_templates

from backend.staff_employment import reconcile_employment_logins

from backend.shared_device_schema import migrate_shared_devices, validate_relationships

SCHEMA_VERSION = 39

DDL = """
CREATE TABLE IF NOT EXISTS inventory_devices (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    record_json TEXT NOT NULL CHECK(json_valid(record_json)),
    revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
    ordinal INTEGER NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS inventory_subnets (
    id TEXT PRIMARY KEY,
    record_json TEXT NOT NULL CHECK(json_valid(record_json)),
    ordinal INTEGER NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS inventory_vlans (
    id TEXT PRIMARY KEY,
    record_json TEXT NOT NULL CHECK(json_valid(record_json)),
    ordinal INTEGER NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS inventory_racks (
    id TEXT PRIMARY KEY,
    record_json TEXT NOT NULL CHECK(json_valid(record_json)),
    ordinal INTEGER NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS inventory_rack_accessories (
    id TEXT PRIMARY KEY,
    rack_id TEXT NOT NULL,
    record_json TEXT NOT NULL CHECK(json_valid(record_json)),
    ordinal INTEGER NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_rack_accessories_rack
    ON inventory_rack_accessories(rack_id);
CREATE TABLE IF NOT EXISTS inventory_ip_allocations (
    ip TEXT PRIMARY KEY,
    record_json TEXT NOT NULL CHECK(json_valid(record_json))
);
CREATE TABLE IF NOT EXISTS inventory_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL CHECK(json_valid(value_json))
);
CREATE TABLE IF NOT EXISTS inventory_change_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_json TEXT NOT NULL CHECK(json_valid(record_json))
);
"""

def initialise_database(connection: sqlite3.Connection) -> None:
    """Apply schema changes in one transaction; fail closed on newer versions."""
    # SQLite's table-rebuild procedure requires changing FK enforcement before
    # beginning the transaction. The writer lock and final FK check cover both
    # rebuilt tables and their unchanged dependants.
    has_migrations = connection.execute(
        "SELECT 1 FROM sqlite_schema WHERE name='schema_migrations' AND type='table'"
    ).fetchone()
    rebuild = SCHEMA_VERSION >= 29 and (not has_migrations or not connection.execute(
        'SELECT 1 FROM schema_migrations WHERE version=29'
    ).fetchone())
    rebuild = rebuild or (SCHEMA_VERSION >= 35 and (not has_migrations or not connection.execute(
        'SELECT 1 FROM schema_migrations WHERE version=35'
    ).fetchone()))
    rebuild = rebuild or (SCHEMA_VERSION >= 39 and (not has_migrations or not connection.execute(
        'SELECT 1 FROM schema_migrations WHERE version=39'
    ).fetchone()))
    restore_foreign_keys = rebuild and connection.execute('PRAGMA foreign_keys').fetchone()[0]
    if restore_foreign_keys:
        connection.execute('PRAGMA foreign_keys=OFF')
    try:
        _initialise_database(connection)
    finally:
        if restore_foreign_keys:
            connection.execute('PRAGMA foreign_keys=ON')


def _initialise_database(connection):
    connection.execute("BEGIN IMMEDIATE")
    try:
        # Read the database before creating any tables. An existing installation
        # can have no inventory records and must still keep its upgrade defaults.
        existing_database = connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        ).fetchone() is not None
        connection.execute("""
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
        versions = {row[0] for row in connection.execute(
            "SELECT version FROM schema_migrations"
        )}
        if versions and max(versions) > SCHEMA_VERSION:
            raise RuntimeError("Database schema is newer than this application")
        if 1 not in versions:
            connection.execute(
                "INSERT INTO schema_migrations (version) VALUES (1)"
            )
        if 2 not in versions:
            for statement in DDL.split(";"):
                if statement.strip():
                    connection.execute(statement)
            connection.execute(
                "INSERT INTO schema_migrations (version) VALUES (2)"
            )
        if 3 not in versions:
            connection.execute("""
                CREATE TABLE accounts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
                    password_hash TEXT NOT NULL,
                    is_admin INTEGER NOT NULL DEFAULT 0 CHECK(is_admin IN (0,1)),
                    mfa_secret TEXT,
                    mfa_confirmed INTEGER NOT NULL DEFAULT 0
                        CHECK(mfa_confirmed IN (0,1)),
                    active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
                    CHECK(mfa_confirmed = 0 OR mfa_secret IS NOT NULL)
                )
            """)
            connection.execute(
                "INSERT INTO schema_migrations (version) VALUES (3)"
            )
        if 4 not in versions:
            connection.execute("""
                CREATE TABLE account_permissions (
                    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    section TEXT NOT NULL CHECK(section IN ('Devices','IPAM','Racks')),
                    level TEXT NOT NULL CHECK(level IN ('read','edit')),
                    PRIMARY KEY(account_id, section)
                )
            """)
            connection.execute(
                "INSERT INTO schema_migrations (version) VALUES (4)"
            )
        if 5 not in versions:
            connection.execute("""
                CREATE TABLE account_sessions (
                    token_hash TEXT PRIMARY KEY,
                    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    expires_at INTEGER NOT NULL,
                    created_at INTEGER NOT NULL
                )
            """)
            connection.execute(
                "CREATE INDEX account_sessions_expiry ON account_sessions(expires_at)"
            )
            connection.execute(
                "INSERT INTO schema_migrations (version) VALUES (5)"
            )
        if 6 not in versions:
            connection.execute("""
                CREATE TABLE device_edit_reservations (
                    device_id TEXT PRIMARY KEY REFERENCES inventory_devices(id) ON DELETE CASCADE,
                    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    expires_at INTEGER NOT NULL
                )
            """)
            connection.execute("INSERT INTO schema_migrations (version) VALUES (6)")
        if 7 not in versions:
            connection.execute(
                "ALTER TABLE device_edit_reservations ADD COLUMN base_revision INTEGER NOT NULL DEFAULT 0"
            )
            connection.execute("INSERT INTO schema_migrations (version) VALUES (7)")
        if 8 not in versions:
            connection.execute("""
                CREATE TABLE account_profiles (
                    account_id INTEGER PRIMARY KEY
                        REFERENCES accounts(id) ON DELETE CASCADE,
                    first_name TEXT NOT NULL DEFAULT '',
                    last_name TEXT NOT NULL DEFAULT '',
                    display_name TEXT NOT NULL DEFAULT '',
                    email TEXT NOT NULL DEFAULT '',
                    email_verified INTEGER NOT NULL DEFAULT 0
                        CHECK(email_verified IN (0,1)),
                    photo_mime TEXT,
                    photo_data BLOB,
                    CHECK((photo_mime IS NULL AND photo_data IS NULL) OR
                          (photo_mime IN ('image/png','image/jpeg','image/webp')
                           AND photo_data IS NOT NULL
                           AND length(photo_data) <= 5242880))
                )
            """)
            connection.execute("INSERT INTO schema_migrations (version) VALUES (8)")
        if 9 not in versions:
            connection.execute("""
                CREATE TABLE account_email_proofs (
                    token_hash TEXT PRIMARY KEY,
                    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    purpose TEXT NOT NULL CHECK(purpose IN ('verify','recover')),
                    email TEXT NOT NULL,
                    expires_at INTEGER NOT NULL,
                    UNIQUE(account_id,purpose)
                )
            """)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(9)")
        if 10 not in versions:
            # Old long-format proofs cannot be used with the new short-code challenge flow.
            connection.execute("DELETE FROM account_email_proofs")
            connection.execute("ALTER TABLE account_email_proofs ADD COLUMN challenge_id TEXT")
            connection.execute("ALTER TABLE account_email_proofs ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0)")
            connection.execute("CREATE UNIQUE INDEX account_email_challenge ON account_email_proofs(challenge_id)")
            connection.execute("""
                CREATE TABLE account_email_attempts (
                    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    purpose TEXT NOT NULL CHECK(purpose IN ('verify','recover')),
                    attempted_at INTEGER NOT NULL
                )
            """)
            connection.execute("CREATE INDEX account_email_attempt_window ON account_email_attempts(account_id,purpose,attempted_at)")
            connection.execute("INSERT INTO schema_migrations(version) VALUES(10)")
        if 11 not in versions:
            migrate_role_permissions(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(11)")
        if SCHEMA_VERSION >= 12 and 12 not in versions:
            migrate_configurable_builtin_roles(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(12)")
        if SCHEMA_VERSION >= 13 and 13 not in versions:
            connection.execute("""
                CREATE TABLE organisation_features (
                    feature TEXT PRIMARY KEY CHECK(feature IN
                        ('devices','ipam','racks','suppliers','equipment_lifecycle')),
                    enabled INTEGER NOT NULL CHECK(typeof(enabled)='integer' AND enabled IN (0,1)),
                    CHECK(feature IN ('devices','ipam','racks') OR enabled=0)
                )
            """)
            connection.executemany(
                "INSERT INTO organisation_features(feature,enabled) VALUES(?,?)",
                [(feature, int(existing_database and feature in ('devices','ipam','racks')))
                 for feature in ('devices','ipam','racks','suppliers','equipment_lifecycle')],
            )
            connection.execute("INSERT INTO schema_migrations(version) VALUES(13)")
        if SCHEMA_VERSION >= 14 and 14 not in versions:
            migrate_staff_directory(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(14)")
        if SCHEMA_VERSION >= 15 and 15 not in versions:
            migrate_device_assignments(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(15)")
        if SCHEMA_VERSION >= 16:
            if 16 not in versions:
                migrate_it_asset_stock(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(16)")
            else:
                validate_it_asset_stock(connection)
        if SCHEMA_VERSION >= 17:
            if 17 not in versions:
                migrate_assignment_closure(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(17)")
            else:
                validate_assignment_closure(connection)
        if SCHEMA_VERSION >= 18:
            if 18 not in versions:
                migrate_equipment_associations(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(18)")
            else:
                validate_equipment_associations(connection)
        if SCHEMA_VERSION >= 19:
            if 19 not in versions:
                migrate_device_handovers(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(19)")
            else:
                validate_device_handovers(connection)
        if SCHEMA_VERSION >= 20 and 20 not in versions:
            migrate_it_staff_stock_default(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(20)")
        if SCHEMA_VERSION >= 21 and 21 not in versions:
            migrate_suppliers(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(21)")
        if SCHEMA_VERSION >= 22 and 22 not in versions:
            migrate_supplier_issues(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(22)")
        if SCHEMA_VERSION >= 23 and 23 not in versions:
            migrate_equipment_suppliers(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(23)")
        if SCHEMA_VERSION >= 24 and 24 not in versions:
            migrate_equipment_lifecycle(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(24)")
        if SCHEMA_VERSION >= 25 and 25 not in versions:
            migrate_service_desk(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(25)")
        if SCHEMA_VERSION >= 26 and 26 not in versions:
            migrate_ticket_software(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(26)")
        if SCHEMA_VERSION >= 27 and 27 not in versions:
            migrate_service_desk_reporting(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(27)")
        if SCHEMA_VERSION >= 28 and 28 not in versions:
            migrate_email_templates(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(28)")
        if SCHEMA_VERSION >= 29:
            if 29 not in versions:
                migrate_shared_devices(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(29)")
            else:
                validate_relationships(connection)
        if SCHEMA_VERSION >= 30 and 30 not in versions:
            connection.execute("ALTER TABLE accounts ADD COLUMN must_change_password INTEGER "
                               "NOT NULL DEFAULT 0 CHECK(must_change_password IN (0,1))")
            connection.execute("""
                CREATE TABLE account_password_change_proofs (
                    account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
                    token_hash TEXT NOT NULL UNIQUE,
                    account_state TEXT NOT NULL,
                    expires_at INTEGER NOT NULL
                )
            """)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(30)")
        elif SCHEMA_VERSION >= 30:
            connection.execute("SELECT must_change_password FROM accounts LIMIT 0")
            connection.execute("SELECT token_hash,account_state,expires_at FROM account_password_change_proofs LIMIT 0")
        if SCHEMA_VERSION >= 31:
            if 31 not in versions:
                migrate_message_reads(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(31)")
            validate_message_reads(connection)
        if SCHEMA_VERSION >= 32:
            if 32 not in versions:
                migrate_ticket_reads(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(32)")
            validate_ticket_reads(connection)
        if SCHEMA_VERSION >= 31:
            reconcile_employment_logins(connection)
        if SCHEMA_VERSION >= 33 and 33 not in versions:
            if connection.execute("SELECT 1 FROM inventory_settings WHERE key='networkGroups'").fetchone():
                raise RuntimeError('Network Groups storage conflicts with an existing inventory setting. No upgrade changes were saved.')
            connection.execute("""CREATE TABLE inventory_network_groups (
                id TEXT PRIMARY KEY,
                record_json TEXT NOT NULL CHECK(json_valid(record_json)),
                ordinal INTEGER NOT NULL UNIQUE
            )""")
            connection.execute("INSERT INTO schema_migrations(version) VALUES(33)")
        if SCHEMA_VERSION >= 33:
            connection.execute("SELECT id,record_json,ordinal FROM inventory_network_groups LIMIT 0")
        if SCHEMA_VERSION >= 34 and 34 not in versions:
            from backend.inventory import seed_mobile_working_location
            seed_mobile_working_location(connection)
            connection.execute("INSERT INTO schema_migrations(version) VALUES(34)")
        if SCHEMA_VERSION >= 35:
            from backend.service_desk_schema import migrate_general_requests, validate_general_requests
            from backend.feature_settings import validate_onboarding_state
            if 35 not in versions:
                connection.execute("""CREATE TABLE organisation_onboarding (
                    id INTEGER PRIMARY KEY CHECK(id=1),
                    complete INTEGER NOT NULL CHECK(typeof(complete)='integer' AND complete IN (0,1))
                )""")
                connection.execute('INSERT INTO organisation_onboarding VALUES(1,?)', (int(existing_database),))
                if not existing_database:
                    connection.execute('UPDATE organisation_features SET enabled=0')
                migrate_general_requests(connection)
                connection.execute("INSERT INTO schema_migrations(version) VALUES(35)")
            validate_onboarding_state(connection)
            validate_general_requests(connection)
        if SCHEMA_VERSION >= 36:
            from backend.advanced_inventory_storage import create_advanced_inventory_tables, validate_advanced_inventory_storage
            if 36 not in versions:
                create_advanced_inventory_tables(connection)
                connection.execute('INSERT INTO schema_migrations(version) VALUES(36)')
            validate_advanced_inventory_storage(connection)
        if SCHEMA_VERSION >= 37:
            from backend.device_preferences_schema import migrate_device_preferences, validate_device_preferences_storage
            if 37 not in versions:
                migrate_device_preferences(connection)
                connection.execute('INSERT INTO schema_migrations(version) VALUES(37)')
            validate_device_preferences_storage(connection)
        if SCHEMA_VERSION >= 38:
            from backend.infrastructure_dependencies import create_dependency_tables, validate_dependency_storage
            from backend.network_connectivity import (
                create_network_connectivity_tables, network_poe_edges, validate_network_connectivity_storage,
            )
            from backend.power_connections import create_power_connection_storage, validate_power_connection_storage
            from backend.vlan_memberships import create_vlan_membership_tables, validate_vlan_membership_storage
            from backend.subnet_vlan_associations import initialise_subnet_vlan_associations
            if 38 not in versions:
                from backend.connected_device_types import validate_unclaimed_connected_device_keys
                validate_unclaimed_connected_device_keys(connection)
                create_dependency_tables(connection)
                create_network_connectivity_tables(connection)
                create_power_connection_storage(connection)
                create_vlan_membership_tables(connection)
                connection.execute('INSERT INTO schema_migrations(version) VALUES(38)')
            initialise_subnet_vlan_associations(connection)
            validate_dependency_storage(connection)
            validate_network_connectivity_storage(connection)
            validate_vlan_membership_storage(connection)
            try:
                validate_power_connection_storage(connection, network_poe_edges(connection))
            except ValueError as error:
                raise sqlite3.DatabaseError('Invalid Connected Infrastructure power storage') from error
        if SCHEMA_VERSION >= 39:
            from backend.network_connectivity import migrate_physical_port_slots, validate_physical_port_storage
            if 39 not in versions:
                migrate_physical_port_slots(connection)
                connection.execute('INSERT INTO schema_migrations(version) VALUES(39)')
                connection.execute('PRAGMA user_version=39')
            validate_physical_port_storage(connection)
            from backend.connected_device_types import activate_specialist_device_types
            activate_specialist_device_types(connection)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise


def migrate_staff_directory(connection):
    """Add independent Staff identities and copy available account details once.

    The database upgrade owns the transaction, including every new table and
    link. Unexpected tables or links stop the upgrade without merging people.
    Removing a login clears only its link, retaining the Staff directory record.
    """
    # Previously unknown grants must not become active just because the
    # application now recognises these section names.
    for table in ("role_grants", "account_permission_overrides"):
        if connection.execute(
            f"SELECT 1 FROM {table} WHERE section IN (?,?,?) LIMIT 1",
            ("Staff Members", "Departments", "IT Assets"),
        ).fetchone():
            raise RuntimeError("Staff upgrade found pre-existing new-section grants; review required")
    statements = {
        "departments": """
            CREATE TABLE departments (
                id TEXT NOT NULL PRIMARY KEY DEFAULT (lower(hex(randomblob(16))))
                    CHECK(length(trim(id))>0),
                name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name))>0),
                archived INTEGER NOT NULL DEFAULT 0
                    CHECK(typeof(archived)='integer' AND archived IN (0,1))
            )
        """,
        "staff_members": """
            CREATE TABLE staff_members (
                id TEXT NOT NULL PRIMARY KEY DEFAULT (lower(hex(randomblob(16))))
                    CHECK(length(trim(id))>0),
                first_name TEXT NOT NULL DEFAULT '',
                last_name TEXT NOT NULL DEFAULT '',
                email TEXT NOT NULL DEFAULT '',
                department_id TEXT REFERENCES departments(id) ON DELETE RESTRICT,
                job_title TEXT NOT NULL DEFAULT '',
                telephone TEXT NOT NULL DEFAULT '',
                location TEXT NOT NULL DEFAULT '',
                active INTEGER NOT NULL DEFAULT 1
                    CHECK(typeof(active)='integer' AND active IN (0,1)),
                account_id INTEGER UNIQUE REFERENCES accounts(id) ON DELETE SET NULL
            )
        """,
    }
    for name, statement in statements.items():
        existing = connection.execute(
            "SELECT sql FROM sqlite_master WHERE name=?", (name,)
        ).fetchone()
        if existing is None:
            connection.execute(statement)
        elif " ".join(existing[0].split()) != " ".join(statement.split()):
            raise RuntimeError("Staff upgrade found an incompatible table: " + name)
    if connection.execute("PRAGMA foreign_key_check").fetchone():
        raise RuntimeError("Staff upgrade found invalid relationships; review required")
    connection.execute("""
        INSERT INTO staff_members(account_id,first_name,last_name,email)
        SELECT a.id,COALESCE(p.first_name,''),COALESCE(p.last_name,''),COALESCE(p.email,'')
        FROM accounts a LEFT JOIN account_profiles p ON p.account_id=a.id
        WHERE NOT EXISTS (SELECT 1 FROM staff_members s WHERE s.account_id=a.id)
    """)
    if connection.execute("""
        SELECT a.id FROM accounts a LEFT JOIN staff_members s ON s.account_id=a.id
        GROUP BY a.id HAVING count(s.id)!=1
    """).fetchone() or connection.execute("PRAGMA foreign_key_check").fetchone():
        raise RuntimeError("Staff upgrade did not preserve valid unique account links")


def migrate_role_permissions(connection):
    """Keep existing access and account details while introducing shared roles.

    The caller owns the upgrade transaction. A failed check therefore restores
    the old tables and sessions as well as removing the incomplete upgrade.
    """
    accounts_before = connection.execute("SELECT * FROM accounts ORDER BY id").fetchall()
    grants_before = connection.execute(
        "SELECT account_id,section,level FROM account_permissions ORDER BY account_id,section"
    ).fetchall()
    connection.execute("""
        CREATE TABLE roles (
            id INTEGER PRIMARY KEY,
            role_key TEXT NOT NULL UNIQUE
                CHECK(length(role_key)>0 AND role_key GLOB '[a-z]*'
                      AND role_key NOT GLOB '*[^a-z0-9_]*'),
            name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name))>0),
            enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
            is_builtin INTEGER NOT NULL DEFAULT 0 CHECK(is_builtin IN (0,1)),
            CHECK((role_key='staff_member' AND name='Staff Member' COLLATE BINARY
                   AND enabled=1 AND is_builtin=1)
                  OR (role_key!='staff_member' AND is_builtin=0))
        )
    """)
    connection.execute("""
        CREATE TRIGGER immutable_role_key BEFORE UPDATE OF role_key ON roles
        WHEN NEW.role_key != OLD.role_key
        BEGIN SELECT RAISE(ABORT, 'Role keys cannot change'); END
    """)
    connection.execute("""
        CREATE TRIGGER protect_staff_member_update BEFORE UPDATE ON roles
        WHEN OLD.role_key='staff_member'
        BEGIN SELECT RAISE(ABORT, 'Staff Member cannot change'); END
    """)
    connection.execute("""
        CREATE TRIGGER protect_staff_member_delete BEFORE DELETE ON roles
        WHEN OLD.role_key='staff_member'
        BEGIN SELECT RAISE(ABORT, 'Staff Member cannot be deleted'); END
    """)
    connection.execute("""
        CREATE TABLE role_grants (
            role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
            section TEXT NOT NULL CHECK(length(trim(section))>0),
            level TEXT NOT NULL CHECK(level IN ('read','edit')),
            PRIMARY KEY(role_id,section)
        )
    """)
    for operation in ("INSERT", "UPDATE"):
        connection.execute(f"""
            CREATE TRIGGER protect_staff_grants_{operation.lower()}
            BEFORE {operation} ON role_grants
            WHEN NEW.role_id=(SELECT id FROM roles WHERE role_key='staff_member')
            BEGIN SELECT RAISE(ABORT, 'Staff Member has no inventory grants'); END
        """)
    connection.execute("""
        CREATE TABLE account_roles (
            account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
            role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
            PRIMARY KEY(account_id,role_id)
        )
    """)
    connection.execute("CREATE INDEX account_roles_role_id ON account_roles(role_id)")
    connection.execute("""
        CREATE TABLE account_permission_overrides (
            account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
            section TEXT NOT NULL CHECK(length(trim(section))>0),
            level TEXT NOT NULL CHECK(level IN ('deny','read','edit')),
            PRIMARY KEY(account_id,section)
        )
    """)
    connection.execute(
        "INSERT INTO roles(role_key,name,enabled,is_builtin) VALUES('staff_member','Staff Member',1,1)"
    )
    connection.execute(
        "INSERT INTO account_roles(account_id,role_id) "
        "SELECT a.id,r.id FROM accounts a CROSS JOIN roles r WHERE r.role_key='staff_member'"
    )
    connection.execute(
        "INSERT INTO account_permission_overrides(account_id,section,level) "
        "SELECT account_id,section,level FROM account_permissions"
    )
    connection.execute("DELETE FROM account_sessions")
    verify_role_migration(connection, accounts_before, grants_before)


def verify_role_migration(connection, accounts_before, grants_before):
    """Refuse an upgrade that loses identities, grants or the safe baseline."""
    accounts_after = connection.execute("SELECT * FROM accounts ORDER BY id").fetchall()
    grants_after = connection.execute(
        "SELECT account_id,section,level FROM account_permission_overrides ORDER BY account_id,section"
    ).fetchall()
    memberships = connection.execute(
        "SELECT a.account_id FROM account_roles a JOIN roles r ON r.id=a.role_id "
        "WHERE r.role_key='staff_member' ORDER BY a.account_id"
    ).fetchall()
    if (accounts_before != accounts_after or grants_before != grants_after
            or memberships != [(row[0],) for row in accounts_before]
            or connection.execute("SELECT count(*) FROM account_roles").fetchone()[0] != len(accounts_before)
            or connection.execute("SELECT count(*) FROM roles").fetchone()[0] != 1
            or connection.execute("SELECT 1 FROM role_grants").fetchone()
            or connection.execute("SELECT 1 FROM account_sessions").fetchone()
            or connection.execute("PRAGMA foreign_key_check").fetchone()):
        raise RuntimeError("Role migration did not preserve accounts and permissions")
    expected_permissions = {}
    for account_id, section, level in grants_before:
        expected_permissions.setdefault(account_id, {})[section] = level
    for account in accounts_before:
        if evaluate_role_policy(connection, account[0]).permissions != expected_permissions.get(account[0], {}):
            raise RuntimeError("Role migration changed configured section access")


def migrate_configurable_builtin_roles(connection):
    """Add configurable built-ins without widening existing section access.

    The caller's transaction also covers rebuilding the role constraint and
    restoring its dependent rows. Active accounts gain IT Staff, but retain
    earlier section levels through the existing individual override choices.
    """
    accounts = connection.execute("SELECT * FROM accounts ORDER BY id").fetchall()
    previous = {row[0]: evaluate_role_policy(connection, row[0]) for row in accounts}
    roles = connection.execute("SELECT * FROM roles ORDER BY id").fetchall()
    grants = connection.execute("SELECT * FROM role_grants ORDER BY role_id,section").fetchall()
    memberships = connection.execute("SELECT * FROM account_roles ORDER BY account_id,role_id").fetchall()
    overrides = connection.execute("SELECT * FROM account_permission_overrides ORDER BY account_id,section").fetchall()
    triggers = connection.execute(
        "SELECT sql FROM sqlite_master WHERE type='trigger' AND tbl_name='roles' ORDER BY name"
    ).fetchall()
    # Clear saved dependent rows explicitly before rebuilding their parent.
    # This also works for isolated callers that have not enabled foreign keys.
    # Normal application connections keep foreign keys enabled throughout.
    connection.execute("DELETE FROM role_grants")
    connection.execute("DELETE FROM account_roles")
    connection.execute("DROP TABLE roles")
    connection.execute("""
        CREATE TABLE roles (
            id INTEGER PRIMARY KEY,
            role_key TEXT NOT NULL UNIQUE
                CHECK(length(role_key)>0 AND role_key GLOB '[a-z]*'
                      AND role_key NOT GLOB '*[^a-z0-9_]*'),
            name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name))>0),
            enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
            is_builtin INTEGER NOT NULL DEFAULT 0 CHECK(is_builtin IN (0,1)),
            CHECK(role_key!='staff_member' OR
                  (name='Staff Member' COLLATE BINARY AND enabled=1 AND is_builtin=1))
        )
    """)
    connection.executemany("INSERT INTO roles VALUES(?,?,?,?,?)", roles)
    for (statement,) in triggers:
        connection.execute(statement)
    connection.executemany("INSERT INTO role_grants VALUES(?,?,?)", grants)
    connection.executemany("INSERT INTO account_roles VALUES(?,?)", memberships)
    connection.execute("""
        CREATE TRIGGER protect_builtin_identity BEFORE UPDATE ON roles
        WHEN NEW.is_builtin!=OLD.is_builtin
             OR (OLD.is_builtin=1 AND NEW.name!=OLD.name COLLATE BINARY)
        BEGIN SELECT RAISE(ABORT, 'Built-in role identity cannot change'); END
    """)
    connection.execute("""
        CREATE TRIGGER protect_builtin_delete BEFORE DELETE ON roles
        WHEN OLD.is_builtin=1
        BEGIN SELECT RAISE(ABORT, 'Built-in roles cannot be deleted'); END
    """)
    role_id = connection.execute(
        "INSERT INTO roles(role_key,name,is_builtin) VALUES('it_staff','IT Staff',1)"
    ).lastrowid
    sections = ("Devices", "IPAM", "Racks")
    connection.executemany("INSERT INTO role_grants VALUES(?,?,'edit')",
                           [(role_id, section) for section in sections])
    expected_overrides = {(account, section): level for account, section, level in overrides}
    active = [account for account, policy in previous.items() if policy.active]
    for account in active:
        policy = previous[account]
        connection.execute("INSERT INTO account_roles VALUES(?,?)", (account, role_id))
        for section in sections:
            level = "edit" if policy.is_admin else policy.permissions.get(section)
            if level != "edit" and (account, section) not in expected_overrides:
                connection.execute("INSERT INTO account_permission_overrides VALUES(?,?,?)",
                                   (account, section, level or "deny"))
                expected_overrides[account, section] = level or "deny"
        # Membership changes follow the established sign-out/proof-revocation rule.
        connection.execute("DELETE FROM account_sessions WHERE account_id=?", (account,))
        connection.execute("DELETE FROM account_email_proofs WHERE account_id=?", (account,))
    if (connection.execute("SELECT * FROM accounts ORDER BY id").fetchall() != accounts
            or connection.execute("SELECT * FROM roles WHERE id!=? ORDER BY id", (role_id,)).fetchall() != roles
            or connection.execute("SELECT * FROM role_grants WHERE role_id!=? ORDER BY role_id,section", (role_id,)).fetchall() != grants
            or connection.execute("SELECT * FROM account_roles WHERE role_id!=? ORDER BY account_id,role_id", (role_id,)).fetchall() != memberships
            or dict(((account, section), level) for account, section, level in connection.execute(
                "SELECT * FROM account_permission_overrides")) != expected_overrides
            or connection.execute("SELECT account_id FROM account_roles WHERE role_id=? ORDER BY account_id", (role_id,)).fetchall() != [(account,) for account in active]
            or dict(connection.execute("SELECT section,level FROM role_grants WHERE role_id=?", (role_id,))) != dict.fromkeys(sections, "edit")
            or connection.execute("PRAGMA foreign_key_check").fetchone()):
        raise RuntimeError("Built-in role upgrade did not preserve existing data")
    for account, policy in previous.items():
        after = evaluate_role_policy(connection, account)
        if policy.active and (not after.mfa_mandatory
                or connection.execute("SELECT 1 FROM account_sessions WHERE account_id=?", (account,)).fetchone()
                or connection.execute("SELECT 1 FROM account_email_proofs WHERE account_id=?", (account,)).fetchone()):
            raise RuntimeError("Built-in role upgrade did not invalidate account sessions and proofs")
        for section in sections:
            before_level = "edit" if policy.is_admin else policy.permissions.get(section)
            after_level = "edit" if after.is_admin else after.permissions.get(section)
            if before_level != after_level:
                raise RuntimeError("Built-in role upgrade changed section access")


def migrate_it_staff_stock_default(connection):
    """Add the new role default without granting historical accounts more access.

    Preserve configured levels even for disabled accounts and accounts awaiting
    MFA. The numbered migration records when this compatibility change ran.
    Individual choices already present are never replaced.
    """
    from backend.role_policy import SECTIONS
    accounts = [row[0] for row in connection.execute('SELECT id FROM accounts')]
    previous = {account: evaluate_role_policy(connection, account) for account in accounts}
    role = connection.execute("SELECT id FROM roles WHERE role_key='it_staff' AND is_builtin=1").fetchone()
    if role is None:
        raise RuntimeError('Built-in IT Staff role is missing')
    connection.execute("INSERT OR REPLACE INTO role_grants VALUES(?,'IT Assets','edit')", (role[0],))
    for account, policy in previous.items():
        current = evaluate_role_policy(connection, account)
        before = policy.permissions.get('IT Assets')
        if not policy.is_admin and current.permissions.get('IT Assets') != before:
            connection.execute("INSERT INTO account_permission_overrides VALUES(?,'IT Assets',?)",
                               (account, before or 'deny'))
        after = evaluate_role_policy(connection, account)
        if any(policy.allows(section, edit=edit) != after.allows(section, edit=edit)
               for section in SECTIONS for edit in (False, True)):
            raise RuntimeError('IT Staff default upgrade changed existing access')
        if not policy.is_admin and policy.permissions != after.permissions:
            raise RuntimeError('IT Staff default upgrade changed configured access')


def migrate_device_assignments(connection):
    """Retain each allocation against its original Device and recipient identity.

    Nothing is inferred from existing inventory. In particular, an unassigned
    Device is not evidence that it has been received or prepared as stock.
    """
    connection.execute("""
        CREATE TABLE device_assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_id TEXT NOT NULL REFERENCES inventory_devices(id) ON DELETE RESTRICT,
            staff_id TEXT REFERENCES staff_members(id) ON DELETE RESTRICT,
            department_id TEXT REFERENCES departments(id) ON DELETE RESTRICT,
            recipient_label TEXT NOT NULL,
            assigned_at TEXT NOT NULL,
            actor_id INTEGER NOT NULL,
            actor_label TEXT NOT NULL,
            ended_at TEXT,
            CHECK((staff_id IS NOT NULL) != (department_id IS NOT NULL)),
            CHECK(ended_at IS NULL OR ended_at >= assigned_at)
        )
    """)
    connection.execute("CREATE UNIQUE INDEX device_assignment_current ON device_assignments(device_id) WHERE ended_at IS NULL")
    connection.execute("CREATE INDEX device_assignment_staff ON device_assignments(staff_id,id)")
    connection.execute("CREATE INDEX device_assignment_department ON device_assignments(department_id,id)")
    # Initial allocations cannot be rewritten or removed. Later return workflows
    # must explicitly migrate these guards alongside their audited operation.
    for operation in ('UPDATE', 'DELETE'):
        connection.execute(f"""CREATE TRIGGER retain_device_assignment_{operation.lower()}
            BEFORE {operation} ON device_assignments BEGIN
            SELECT RAISE(ABORT,'Assignment history must be retained'); END""")
