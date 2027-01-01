# Shared Roles And Account Permissions

[Check section access](#section-permissions) · [Check MFA requirements](#access-and-mfa) · [Trace an administrator’s role change](#administrator-role-operations) · [Review rollback requirements](#backup-and-rollback)

## Section Permissions

<a id="current-development--section-permissions"></a>

The eight permission sections are
Devices, IPAM, Racks, Staff Members, Departments, IT Assets, Suppliers and Service
Desk, defined in [`role_policy.py`](../../backend/role_policy.py). Section access,
organisation feature choices and employee equipment access are separate decisions.
Hiding a control in the browser does not enforce permissions. The server checks each request independently.

`permissions.can_access` combines `feature_enabled` with
`evaluate_role_policy(...).allows(...)`. Missing or unknown feature choices deny
access. Staff Members, Departments and Service Desk do not have optional feature
switches in `feature_enabled`; their account/employee access rules still apply.
Devices, IPAM, Racks, IT Assets and Suppliers have independent choices. Equipment
Lifecycle is an optional feature projected through authorised Device operations.
See [Optional Features](Optional-Features.md) and
[Service Desk](Service-Desk-Foundation.md).

In v2.3.2, general request access for technicians uses the existing Service Desk Read/Edit permission without an equipment feature or grant. IT on-behalf creation requires Edit. The personal audience follows [the saved Staff/account pair](Service-Desk-Foundation.md#general-it-requests-and-requester-identity); Department membership alone grants no access.

## Account Naming And Access — v2.3.1

[Reserved account names](Authentication-and-Permissions.md#reserved-account-names--v231) govern new usernames and explicit display-name changes. They do not grant or remove any role, permission or administrator status. Existing reserved usernames remain usable, and an unchanged legacy reserved display name does not prevent unrelated profile or Staff edits. Account creation still requires the same verified administrator; there is no new account-renaming operation or schema change.

## Configurable Built-In Roles — Schema 12

Staff Member is the protected baseline, assigned by first-administrator setup and
ordinary account creation. It has no inventory grants and cannot be renamed,
disabled, deleted or unassigned through role administration. IT Staff is a second
protected identity whose grants, enabled state and memberships can be configured.
Its name/key cannot change and it cannot be deleted. Administrator is an
independent account flag, rather than another row in the role catalogue.

### Current IT Staff Defaults — Schema 20

The default IT Staff grants are Edit for Devices, IPAM, Racks and IT Assets.
Fresh installations leave this role unassigned; new ordinary accounts receive
Staff Member only. Existing installations can retain different effective levels
through migration-created individual overrides. Changing a role later does not
remove those overrides. Choosing Inherit deliberately removes an override.
A role grant cannot enable an organisation feature.

## Database Upgrade

The current [database guide](Database.md#connections-transactions-and-migrations)
explains the migration transaction and schema-29 rebuild exception. The role
migrations remain relevant to supported upgrades:

- Migration 11 adds roles, grants, memberships and overrides, maps original
  `account_permissions` rows to overrides, assigns Staff Member and revokes old
  sessions. It compares account rows, grants, membership and effective permissions
  before recording the migration.
- Migration 12 introduces configurable IT Staff. Existing active accounts receive
  it, with missing overrides added as needed to preserve their earlier section
  levels. Affected sessions and email proofs are revoked. Disabled accounts gain
  no new membership. Identity collisions abort rather than convert a custom role.
- Migration 20 adds the IT Assets default while preserving existing ordinary
  accounts' configured and effective access, including disabled or unenrolled
  accounts.

The old `account_permissions` table remains compatibility storage and supplies no
current access. Numbered migrations run once; later startup validation does not
reassign roles or discard newly issued sessions merely because an old migration
exists. A newer unsupported schema is rejected.

## Access And MFA

`evaluate_role_policy` takes the highest Read/Edit grant from enabled additional
roles, then applies each deliberate account override. Missing means Inherit;
`deny` removes access; `read` or `edit` sets that exact level. Disabled roles
contribute neither grants nor mandatory MFA. Unknown sections contribute no
access. `AccountRolePolicy.allows` also rejects inactive accounts and access
pending required MFA; an enrolled administrator can access recognised sections,
subject to the separate feature gate.

Any enabled additional role, effective wider permission or Administrator status
makes MFA mandatory, even if an additional role has no grants. Voluntary
confirmed enrolment also keeps MFA required. Removing grants does not remove an
authenticator. Authentication, live sessions, recovery and section access share
this evaluator. Configuration may grant future access before enrolment, but that
does not permit use of the section before the MFA check succeeds.

Cross-section writers retain their own rules. Device properties require Devices
Edit; managed address changes require IPAM Edit; placement requires Racks Edit.
Stock registration/association and custody operations check the relevant combined
rights. Live legacy import and Clean Start require an Administrator and enabled Devices, IPAM and Racks with Edit access to each. The underlying full-inventory import permission predicate checks those three sections; the HTTP import route separately checks Administrator status. Import requires reviewed replacement confirmation; Clean Start requires deliberate reset confirmation. Employee
views use current authorised Staff/custody relationships rather than general
inventory grants. See [Authentication](Authentication-and-Permissions.md) and the
[code reference](Function-and-Code-Reference.md).

## Existing-Account MFA Operations

`account_security.py` uses the same password verifier, role policy, TOTP verifier
and transaction boundaries as normal sign-in. A valid password for mandatory but
unconfirmed MFA produces `status: mfa enrolment required` from `/api/login`, with
no application session or cookie.

| POST Route | JSON Fields | Result |
| --- | --- | --- |
| `/api/login/mfa/start` | `username`, `password` | Pending `mfaSecret` and `mfaUri`, reusing an existing pending secret. |
| `/api/login/mfa/confirm` | `username`, `password`, `mfa_code` | Confirms enrolment, records history, revokes sessions/email proofs and requires fresh sign-in. |
| `/api/account/mfa/remove` | `password`, `code` | Removes eligible voluntary enrolment, revokes sessions/email proofs and expires the current cookie. |

Pre-login routes require the configured origin, bounded JSON and the existing
peer/normalised-username throttle. They recheck password, active state, current
mandatory policy and pending enrolment under `BEGIN IMMEDIATE`. Successful start
or enrolment-required responses do not clear earlier code failures.

Removal additionally requires the authenticated session and its CSRF proof,
current password and authenticator code. Under the write lock it rejects
mandatory-MFA accounts, including administrators and enabled additional-role
holders. It changes no grants. The TOTP verifier accepts adjacent thirty-second
steps for clock drift; it does not store consumed-code replay state.

## Administrator Role Operations

[`roles.py`](../../backend/roles.py) owns the shared preview/confirmation service.
`POST /api/users/roles/preview` accepts exactly `{"action": action}`;
`POST /api/users/roles/confirm` accepts exactly `{"action": action, "proof": proof}`.
Both require bounded JSON, configured origin, a live MFA-confirmed administrator
session and its CSRF header. `GET /api/users` supplies role catalogue and
per-account `accessDetails` from the same policy.

| Action Type | Additional Fields |
| --- | --- |
| `role.create` | `roleKey`, `name`, `grants` |
| `role.update` | `roleId`, `name`, `enabled`, `grants` |
| `role.delete` | `roleId` |
| `membership.assign`, `membership.remove` | `roleId`, `userId` |
| `override.set` | `userId`, `section`, `level` |

`grants` is the complete proposed section-to-read/edit mapping. Keys are stable,
1–80 lowercase letters/digits/underscores, beginning with a letter. Names are
1–80 printable characters without surrounding spaces. Unknown fields, sections,
invalid identities, protected-baseline changes and unchanged proposals are
rejected. New roles are unassigned. Overrides accept `null`, `deny`, `read` or
`edit`. Independent administrator appointment uses its separate account operation.

Preview simulates `_apply_values` inside a savepoint, calculates before/after
roles, effective levels, MFA and session consequences, then rolls back. Its
five-minute confirmation proof binds the exact action, actor, session and current
dependencies through a server-only in-memory signing key. Private dependency
values contribute to a digest; passwords, authenticator secrets and session
identifiers are not returned as preview data. Restarting the process invalidates
pending proofs.

Confirmation rechecks the actor under the write lock, computes a fresh preview
and checks signature, expiry, action/state and prior use. Stale, forged, expired,
replayed or mismatched proofs cause no write and return a replacement preview
through HTTP 409. An unavailable action returns `available: false` and no proof.
A successful operation commits values, attributed history and required revocation
together. The non-secret confirmation identifier remains in history to prevent
reuse even after a visible change is reversed.

Membership changes always revoke the affected account's sessions/email proofs.
Other role/override changes do so when effective rights or MFA requirements
change; relevant changes also revoke limited password-change proofs. A rename or
a grant masked by an override does not itself require sign-out. Existing enrolled
MFA remains intact. Notification work begins after commit and cannot undo the
saved access decision. Queue admission, coalescing and failure feedback are not
proof of mail delivery.

The retired direct `POST /api/users/permission` returns HTTP 410. The retained
Python `permissions.set_permission` adapter requires a live session and matching
preview proof and delegates to `confirm_role_change`.

## Users And My Account Interface

Staff → Permissions provides Overview and Manage Roles. Staff Details → Manage
Permissions opens Personal Details, Roles, Permissions and Account Controls for
an authorised administrator. Membership/override changes open the shared preview
instead of saving immediately. Cancel retains the saved value; stale confirmation
replaces the consequences and requires another explicit confirmation.

My Account shows assigned roles, including disabled assignments, with
Administrator status displayed separately. Its profile/photo, appearance,
password and eligible MFA controls concern the signed-in account.

### Staff-Only My Account Entry

Authenticated `/account` serves the existing interface without requiring inventory
grants. `/inventory` requires an administrator or effective Read access to one
of Devices, IPAM, Racks, Staff Members, Departments, IT Assets, Suppliers or Service Desk.
Packaged authenticated templates contain code and presentation, while data APIs
retain their own permission checks. The browser loads account/session data and
only the inventory/directory data allowed by its current access. Service Desk
employee access and My Equipment follow their separate current-relationship
checks; a Staff Member role alone does not reveal other people's records.

The server computes `mfa_removal_eligible`; the browser uses it to show the form,
and the backend independently verifies eligibility again before changing MFA.
See the [frontend guide](Frontend-and-Backend.md) for callback configuration and
session-expiry handling.

## Backup And Rollback

Use the [v2.3.4 complete-installation recovery instructions](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#restore-a-complete-installation)
or [Recover Administrator Access](../how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md#recover-administrator-access)
if only the administrator sign-in needs recovery. Backups must retain SQLite and
its supporting SMTP, proof-key and TLS files with the matching application image.
Rollback requires the complete pre-upgrade directory and matching earlier image.
An earlier application must not open an upgraded database. Inventory JSON cannot
restore accounts or their security settings.

## Existing Checks

[Authentication tests](../../tests/authentication/test_authentication.py) inspect
credentials, request proofs, sessions, enrolment and recovery;
[Users And Permissions tests](../../tests/users-and-permissions/test_users_and_permissions.py)
cover inheritance, override choices, preview rollback/tampering/expiry, account
safeguards and profiles. Their
[browser journey](../../tests/users-and-permissions/users-and-permissions-tests.cjs)
and [sign-in journey](../../tests/authentication/authentication-tests.cjs) use the
actual forms for selected paths. Direct SQL fixture changes establish starting
states and do not verify the operation that would normally create those states.
Source inspection alone establishes no passing result, concurrent execution
result or complete browser coverage.
