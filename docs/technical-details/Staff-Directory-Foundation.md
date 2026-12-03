# Staff Members And Departments Foundation

> **Current release: v2.2.1.** The database remains at schema 32. Other schema numbers below describe earlier changes to the database. See [Development Status](../development-guide/Development-Status.md) for current work and the [v2.2.1 user guides](../how-tos/features-and-instructions/v2.2.1/README.md) for everyday procedures.

Schema 14 introduced Staff Members and Departments. The [Staff APIs](Staff-Directory-APIs.md) add account and directory operations without rerunning that migration. Staff Members and Departments are core; IT Assets remains independently optional. See the [Staff guide](../how-tos/features-and-instructions/v2.2/Staff-Members.md) for current procedures.

## Records And Upgrade

`departments` is flat: an independent text ID, a case-insensitive unique non-blank
name and an archive flag. `staff_members` has its own text ID, first name, surname,
email, optional Department, job title, telephone, Location and Active flag.
IDs default to random 128-bit hexadecimal values; names and login IDs are not
Staff identities. Multiple Staff records can have no login. A non-null `account_id`
must refer to an existing account and can belong to only one Staff record.
Department references prevent deletion of a Department still containing Staff.
[Device assignments](Device-Assignments.md) and stock relationships also protect referenced Staff and Departments from deletion.

`initialise_database` runs `migrate_staff_directory` under its existing
`BEGIN IMMEDIATE` transaction. The migration creates exactly one linked record
for each account lacking a valid link, including disabled accounts and admins.
It copies only saved `account_profiles.first_name`, `last_name` and `email`.
Missing values stay blank, and Department stays null. Display names, usernames,
photos and email-verification flags are not mapped to directory fields. Job title,
telephone and Location stay blank because account profiles do not contain them.
Staff Active defaults independently to Active; the login's disabled state is retained.

Existing valid Staff records and links are kept verbatim, including deliberately
blank Staff details. Existing tables must match the expected schema; incompatible
tables, invalid links or previously unknown grants for the three new sections stop
the upgrade for review. The migration never guesses, merges identities or activates
an unexpected grant. The transaction rolls back tables, rows and version marker
together on failure. Retry and concurrent startup cannot create duplicate links.
After version 14 is recorded, startup does not repeat the backfill.

The upgrade writes no original account, profile, security, session, role, grant,
override, inventory or history rows. It creates no logins or equipment assignments.
The foundation left account creation unchanged; published v2.2 also includes combined Staff/login creation and links for new accounts through the [Staff APIs](Staff-Directory-APIs.md). `assign_staff_member` assigns the protected security
role, not a Staff directory record.

## Login Separation

The existing account-delete operation still deletes the login under its existing
administrator and last-administrator safeguards. The optional foreign key uses
`ON DELETE SET NULL`: removing that login retains the Staff identity and profile,
as [already required](https://github.com/Caffoot/Caffoot-Lite/issues/232#issuecomment-6771823411).
Disabling a login does not mark Staff Inactive. The initial profile copy is a one-time schema-14 migration. Published v2.2 also shares linked first name, surname and email through the [linked-personal-details contract](Staff-Directory-APIs.md#linked-personal-details). Marking Staff Left Company disables the linked login; reactivation leaves it disabled until explicitly enabled by an administrator.

## Permissions

The existing section model now recognises `Staff Members`, `Departments` and
`IT Assets`. No role, membership, grant or override is added. Ordinary users
start with No Access; the protected Staff Member security role remains grant-free.
Highest enabled-role grant, explicit overrides, Inherit, independent administrator
access, MFA and session revocation all use the existing services.

Staff Members and Departments are core: their availability is not an optional
feature choice, but account rights and MFA still apply. IT Assets has its own optional-feature switch. A configured section grant allows effective access only when that switch is enabled, including for administrators. The schema-14 migration itself added no IT Assets feature row or interface; these were added later in v2.2.

Full legacy inventory import still requires effective Edit on **Devices, IPAM and
Racks**, including all three feature gates. It does not require Staff Members,
Departments or IT Assets, and those grants cannot substitute for inventory rights.
The inventory history filter also retains its original three-section boundary,
so default-off IT Assets cannot hide existing administrator audit details. Directory
permissions alone do not expose inventory or account-security history.

## Verification

The [original Staff migration tests](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/tests/test_staff_directory_migration.py)
covered field mapping, data/security preservation, rollback and concurrent upgrades.
Final evidence is recorded in the archived
[handover](../historical/development-handovers/v2.2.md) and Batch 3.1 PR.
The [original permission tests](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/tests/test_staff_section_permissions.py)
preserve the earlier directory permission verification scope.
Current checks are in [Staff](../../tests/staff/test_staff.py), [Departments](../../tests/departments/test_departments.py)
and [Users and Permissions](../../tests/users-and-permissions/test_users_and_permissions.py).
