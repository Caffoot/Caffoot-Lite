# Staff Members And Departments Backend APIs

[Check a request](#http-contract) · [Trace linked fields](#linked-personal-details) · [Investigate a stale Staff edit](#preventing-stale-staff-edits) · [Check a Department revision](#department-reviewed-revisions)

These APIs support Staff Members and Departments in Caffoot Lite v2.3.4, including linked profiles and employment safeguards. Use the [Staff guide](../how-tos/features-and-instructions/v2.3.4/Staff-Members.md) for interface procedures and the [v2.2 release acceptance record](../historical/development-handovers/v2.2.md) for verification limits.

## HTTP Contract

All routes require a verified live session. GET checks the section's effective
Read permission; POST checks Edit, same origin and the existing session CSRF proof.
MFA, inheritance, overrides and default-deny use the existing policy. Cross-site
requests are rejected. Mutations recheck the live session and rights after acquiring
the database write lock. Read responses use one database snapshot.

| Route | GET | POST |
| --- | --- | --- |
| `/api/staff-members` | List/search Staff | Create Staff, optionally with login |
| `/api/staff-members/{id}` | View Staff | Edit supplied Staff fields/status |
| `/api/staff-members/{id}/login` | Unavailable | Administrator creates login for unlinked Staff |
| `/api/departments` | List/search Departments | Create Department |
| `/api/departments/{id}` | View Department | Rename, archive or reactivate with reviewed revision |
| `/api/departments/{id}/delete` | Unavailable | Delete only if never associated; body `{"revision":"…"}` |

Lists accept `query` (up to 100 characters), `limit` (1–100, default 100) and
`offset` (0–1000000, default 0). Staff search matches a literal substring of the
person’s name or associated Department name, including archived Departments.
An active, MFA-confirmed administrator can also search by linked sign-in username.
Other directory readers search the directory fields only. The Staff route requires
Staff Members Read. Department search matches its own names. The server escapes SQL
wildcards before searching. Lists return `staffMembers` or `departments`; record operations
return `staffMember` or `department`. No permanent Staff deletion exists.

Staff fields are `firstName`, `lastName`, `email`, `departmentId`, `jobTitle`,
`telephone`, `location`, `active`. Manual creation requires non-blank First Name
and Surname. Migrated blank names remain editable. Department is nullable; omitted
fields retain their saved values on edit. Optional `login` contains exactly
`username` and `password`. The login-only route accepts that same two-field object.
Any login creation requires a verified administrator in addition to Staff Edit.
No login is created when `login` is omitted. Clients cannot set account IDs, roles,
MFA, administrator status or arbitrary fields through these APIs.

Text is trimmed, rejects control characters and has these character limits:
names 100 each, email 254, job title 120, telephone 100, Location 200 and Department
name 120. Email uses the existing optional account-profile email validator.
Booleans must be real JSON booleans. Unknown and duplicate JSON keys are rejected.
Department creation accepts only `name` and `archived`. Existing-record updates accept these fields and require the reviewed `revision`; deletion accepts only that revision.

Missing records return 404 after permission checks. Invalid values return 400,
unsupported content types 415, denied writes 403 and unauthenticated reads 401.
Duplicate Staff identities, already-linked Staff and unsafe Department associations return a generic 409 without database or account details. Duplicate Department names and stale Department edits have specific conflict codes. Saved replies return 200.

Staff responses include directory fields, the stable Staff ID and a saved `revision`.
Verified administrators also receive nullable `accountId` and linked `username`
where available. A Staff record response can also include `profileConflicts` for
those administrators. Each key is an affected field and the value contains the
saved `staff` and `account` strings. Bulk list responses omit those values.
Other Staff readers and equipment-recipient routes receive directory data only.
Staff responses contain no MFA, verification, recovery or role state. Account
controls continue to use the administrator-only account and role endpoints.

## Linked Personal Details

Issue [#452](https://github.com/Caffoot/Caffoot-Lite/issues/452) shares first name,
surname and email across linked records. Start-up reconciles safe blanks on schema
29 in one transaction. A missing name can be filled from either record. A saved
account email can fill a blank Staff email. An administrator must decide what to do if the Staff email is set but the account email is blank, or if both addresses are set and differ.
This also applies when restarting on a restored database.

For an edit from Staff, send the normal `revision` and include `resolveProfile`
only for the differences explicitly selected by the administrator. Supported keys
are `firstName`, `lastName` and `email`, with `staff` or `account` choosing the
corresponding saved value. Remaining differences are preserved, including during
unrelated edits. Staff Editors can change linked names that are in agreement.
Linked email and conflict resolution require the verified administrator check in
the Staff route. Use My Account to change the address as its account owner.

`GET /api/account/profile` and profiles in `GET /api/users` expose a profile
`revision`. The application sends it with the four established profile fields
in `POST /api/account/profile` or inside `profile` in `POST /api/users/profile`.
For a stale profile revision, the server returns 409 with `stale_profile_edit`.
Only shared personal details and login link changes on the Staff side affect
the account profile revision. Staff status and other directory-only edits
still affect the Staff revision.
Clients sending the original four-field payload retain the original API shape.
The latest saved values and conflict rules still apply to those requests. A user
attempting to change a conflicting field is directed to an administrator and
can save other fields by submitting the saved account value for that field.

The save holds the same writer lock across both records and attributed audit
metadata. Emails written to the account use the existing verification and recovery
path. An actual address change resets verification, deletes outstanding proofs in
the same transaction and uses the existing security notice behaviour. Keeping the
account address retains its verification and proofs. Account status, roles, MFA,
passwords, Staff status, Department and equipment relationships have their own
controls. Audit metadata records the actor and fields without copying their values.


## Preventing Stale Staff Edits

Every Staff list, detail and successful save response includes `revision`, a string
of 64 lower-case hexadecimal characters. Keep the revision with the values originally
opened for editing and send it in `POST /api/staff-members/{id}`, including
**Mark As Left Company**, **Reactivate** and combined Staff and login saves. Omitted profile fields still
retain their saved values. Creation does not accept a revision; the administrator-only
`/{id}/login` route retains its existing two-field contract and duplicate-link checks.

After `BEGIN IMMEDIATE` and the existing session/permission rechecks, the server
compares the submitted revision against the saved record before writing Staff, login
or audit data. A missing or malformed revision returns 400. A stale revision returns
409 with `code: "stale_staff_edit"` and: “This Staff Member was changed elsewhere.
Refresh the current details before editing again.” A rejected save changes no tables
and produces no successful audit event.

The revision hashes the Staff ID, the eight editable directory fields and the
latest Staff audit event for that record. This catches linked name and email
updates, link changes, Department and status changes, including values changed
back since a form was opened. It uses no
new column or schema migration. Linked-account identifiers and security data are
excluded; unrelated Staff records, account security and Department renaming do not
invalidate a Staff form. The revision is a comparison value, never an access grant.

A conflict leaves the existing form and its permitted entries available for correction.
A normal form redraw preserves non-sensitive draft values and relevant validation
feedback, but clears both password fields rather than copying secrets into reconstructed
markup. Re-enter both passwords before explicitly saving a login.
**Refresh Current Details** asks before replacing unsaved entries, then loads
the current saved Staff values and Department choices. Cancelling or a failed refresh
keeps the current form intact. Cancelling returns keyboard focus to the refresh action; after a successful refresh, focus moves to the refreshed form if the user is still editing there. Quick status conflicts offer the same refresh route on Staff
Details. Original layouts, controls and button placements are retained; the refresh
button appears only with conflict feedback.

## Department Reviewed Revisions

For [#652](https://github.com/Caffoot/Caffoot-Lite/issues/652#issuecomment-8025315653), existing Department rename, archive, reactivate and delete requests require the 64-character lowercase hexadecimal `revision` returned by the reviewed Department read. Creation and successful non-deletion saves return the saved revision. The deletion response remains `{"id":"…","deleted":true}`. Creation must not supply a revision. Older request bodies without a revision, including an empty delete body, now return HTTP 400 rather than applying an unreviewed change.

The server compares the reviewed revision with the saved Department ID, name, archived flag and latest audit event for that Department inside the existing write transaction, after session and Edit checks. Changes back to previously saved values still invalidate an older revision; unrelated Department or Staff changes do not. A revision grants no access. A mismatch returns HTTP 409 with `code: "stale_department_edit"`; no row or successful audit event is written. Deletion independently checks all current and historical associations under the same lock. No routes, role rights or schema 38 tables change.

The editor uses the values originally displayed, not a refreshed directory cache, for each request and confirmation. The conflict appears within Manage Department with **Refresh Current Details**. The form keeps unsaved text; explicitly confirming refresh replaces it with the current saved values, status and deletion eligibility. Cancelling or a failed refresh leaves the previous form intact. Successful refresh focuses Department Name. The user must review and explicitly save or confirm the intended action again; no request is automatically replayed.

## Directory Presentation Projections

The following permission-scoped outputs support the directory forms:

- `GET /api/staff-members/department-choices`: requires **Staff Members Read**.
  Returns `{ "departments": [{ "id", "name", "archived" }] }` for linked
  Departments (including archived current memberships). Users with **Staff Members
  Edit** additionally see active Departments eligible for new membership. It
  never returns general unlinked archived Departments, Staff records or other
  Departments management information, and cannot be used for mutation.
- `GET /api/departments` and `GET /api/departments/{id}` additionally include
  two separate values:
  - `revision` is a comparison value derived from the saved Department ID, name, archived status and latest audit event for that Department. It is required on existing-record changes and grants no authorisation.
  - `canDelete` is a display hint based on current and historical Staff, Device assignment and Stock associations. It is not authorisation; deletion independently rechecks those associations under the write lock.
- `GET /api/session` retains `can_enter_inventory` with its original meaning,
  and adds `can_enter_workspace` plus the current user's effective
  `directory_permissions` for Staff Members and Departments. The signed-in
  Staff-only user can enter the normal shell but **cannot** fetch inventory
  state or any Devices/IPAM/Racks data without their independent rights.
- The signed-in Staff Member form uses the existing POST directory endpoints.
  Optional account creation still requires a verified administrator; Staff
  editing employment status and login status uses the linked-login safeguards described below. The approved two-column
  layout uses the Cancel / Save Staff Member controls Steve accepted.

## Transaction And Lifecycle Rules

`permissions.create_user_in_transaction` is the shared account writer. Existing
`create_user` owns its original transaction; combined directory saves call the
writer within their own transaction. Both use the same username/password validation,
password hashing, optional profile storage, protected Staff Member baseline role,
account audit and unique Staff linking. There is no nested commit. The combined
form supplies the three compatible personal fields; account Display Name stays
blank, with no extra form requirement or invented value.

`staff_identity.link_account_staff` creates one independent identity for Users and
initial administrator setup, or links the explicitly selected unlinked Staff record.
It requires an existing transaction and never commits. A failed role, profile,
link or audit write rolls back the account and Staff changes together. Unique links
and the write lock prevent duplicate accounts for one Staff record under concurrency.
Existing account APIs and responses retain their contracts.

The Staff record stores employment in `active`. The interface shows **Active** for true and **Left Company** for false. The linked account has its own login status.

**Mark As Left Company** disables the linked login and revokes sessions, email proofs and temporary-password change proofs in the same transaction. Equipment and historical records remain. Reactivating Staff leaves the login disabled until an administrator explicitly enables it. A change that would disable the last active administrator is rejected. Startup reconciles older Staff records marked **Left Company** with enabled logins under the same safeguards. See [the employment service](../../backend/staff_employment.py) and [upgrade guidance](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#left-company-linked-login-reconciliation). Account deletion retains Staff through the accepted nullable
link. Archived Departments retain current membership; unchanged archived membership
can be retained during ordinary profile edits, but new membership is refused.
Reactivation permits new membership again.

Department deletion checks current Staff references and historical Staff Department
IDs recorded in the existing audit history, including the former Department when
membership is removed. Such Departments must be archived instead. Device assignments and stock relationships also protect referenced Departments. The application retrieves the latest `canDelete` value using the existing Department GET before displaying Manage Department from either entry point. A duplicate Department name returns HTTP 409 with `code: "duplicate_department_name"`; the editor associates the message with **Department Name**. Unsafe association conflicts retain their generic response. The delete request still checks current and historical relationships on the server. See [Device Assignments](Device-Assignments.md); extending a relationship must preserve its current and historical deletion safeguards.

## Static Test References

See [Staff backend tests](../../tests/staff/test_staff.py), [Staff browser tests](../../tests/staff/staff-tests.cjs), [Department tests](../../tests/departments/test_departments.py) and [Users and Permissions tests](../../tests/users-and-permissions/test_users_and_permissions.py). Earlier individual service/HTTP tests remain at the published main revision. Their source assertions and consolidated scenarios should be compared before inferring equivalence; no execution result is implied.

## Department Details

<a id="department-details--batch-35-review-branch"></a>

The four-tab screen reuses the existing contracts; no endpoint, schema, permission or
feature is added. Department Read allows its own record only. Staff membership is
filtered from fully paginated Staff responses, requiring Staff Members Read. Equipment
comes from `GET /api/equipment/assignments?departmentId=…` and its independently
permitted Device and stock projections. Each feature and section is checked separately.
Personal Staff assignments are excluded; shared Department Device relationships use
the current links within one physical custody period. See [Device Assignments](Device-Assignments.md).

The existing Audit Trail response may provide Department changes to authorised viewers.
Its established filtering is preserved: many limited accounts receive no Department events.
The screen filters returned events by the exact Department ID and combines them with
its canonical assignment history, without manufacturing lifecycle dates or new events.
Empty/restricted states describe availability, not an absence of historical changes.
The accepted source of truth remains the application's existing server-side policy.
