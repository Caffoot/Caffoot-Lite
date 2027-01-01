# Staff Members And Departments Foundation

A staff directory record is separate from a person’s login, security roles and record of equipment they hold.

The [Staff APIs](Staff-Directory-APIs.md) provide account and directory operations using the existing records. Staff Members and Departments are core; IT Assets remains independently optional. See the [v2.3.4 Staff guide](../how-tos/features-and-instructions/v2.3.4/Staff-Members.md) for procedures.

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
Current account creation and combined Staff/login creation reuse the transaction-aware writers described in [Staff APIs](Staff-Directory-APIs.md). `assign_staff_member` assigns the protected security
role, not a Staff directory record.

## Login Separation

The existing account-delete operation still deletes the login under its existing
administrator and last-administrator safeguards. The optional foreign key uses
`ON DELETE SET NULL`: removing that login retains the Staff identity and profile,
as [already required](https://github.com/Caffoot/Caffoot-Lite/issues/232#issuecomment-6771823411).
Disabling a login leaves the Staff member’s employment status unchanged. **Mark As Left Company** sets the Staff record’s `active` flag to false and disables the linked login. **Reactivate** sets the flag to true. An administrator must enable the login separately.

The initial profile copy was a one-time schema-14 migration. The current application shares the linked first name, surname and email through the [linked personal details contract](Staff-Directory-APIs.md#linked-personal-details).

## Permissions

The existing section model now recognises `Staff Members`, `Departments` and
`IT Assets`. The schema-14 directory migration adds no role, membership, grant or override. Ordinary users
start with No Access; the protected Staff Member security role remains grant-free.
Highest enabled-role grant, explicit overrides, Inherit, independent administrator
access, MFA and session revocation all use the existing services.

Staff Members and Departments are core: their availability is not an optional
feature choice, but account rights and MFA still apply. IT Assets has its own optional-feature switch. A configured section grant allows effective access only when that switch is enabled, including for administrators. The schema-14 migration itself added no IT Assets feature row or interface; these were added later in v2.2.

Live legacy inventory import requires an Administrator and effective Edit on **Devices, IPAM and Racks**, including all three feature gates, with explicit confirmation of the reviewed replacement. The shared full-inventory permission predicate checks the three sections; the HTTP route separately checks Administrator status. The import does not require Staff Members,
Departments or IT Assets, and those grants cannot substitute for inventory rights.
The inventory history filter also retains its original three-section boundary,
so default-off IT Assets cannot hide existing administrator audit details. Directory
permissions alone do not expose inventory or account-security history.

## Static Test References

Current scenarios are in [Staff](../../tests/staff/test_staff.py), [Departments](../../tests/departments/test_departments.py), [Users and Permissions](../../tests/users-and-permissions/test_users_and_permissions.py) and [Schema](../../tests/release/test_schema.py). Source inspection does not establish execution or equivalence to all earlier migration, rollback and concurrent-upgrade tests. See [Function And Code Reference](Function-and-Code-Reference.md) for the test comparison boundary.
