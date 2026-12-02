# Shared Roles And Account Permissions

## Section Permissions

<a id="current-development--section-permissions"></a>

**Database versions:** v2.2.1 and v2.2 use schema 32. See [Development Status](../development-guide/Development-Status.md) for the current release and the [v2.2 release record](../historical/development-handovers/v2.2.md) for earlier testing and its limitations. The core Staff Members/Departments and optional equipment sections retain independent access. IT Staff defaults to Devices, IPAM, Racks and IT Assets Edit, with existing account access preserved through overrides. Service Desk has its own technician permission; employee access follows current equipment custody and Department membership. The queue, employee views, calendar/reporting, templates and notifications are integrated. [Service Desk foundation](Service-Desk-Foundation.md) · [User permissions guide](../how-tos/features-and-instructions/v2.2/Roles-Section-Permissions-and-MFA.md).

The inventory importer remains dependent on Devices/IPAM/Racks Edit; it does not import Staff or stock. Default-deny and MFA remain in force. Earlier deferred tests and later acceptance are recorded in the [v2.2 handover](../historical/development-handovers/v2.2.md).

### Historical Stage 1 Checkpoint

The original Stage 1 implementation and acceptance are retained in [Git history](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-guide/Role-Permissions.md#historical-stage-1-checkpoint). Follow the current permission contract above.

## Configurable Built-In Roles — Schema 12

At schema 12, IT Staff was introduced as a protected built-in identity, enabled with Devices,
IPAM and Network Racks **Edit**. Administrators can review/confirm grant changes,
disable/re-enable it and assign/remove memberships through the existing controls.
Its key and name cannot change and it cannot be deleted. Administrator remains
an independent account flag. Staff Member retains all of its stricter protections.

Schema 12 permits multiple configurable built-in identities using the existing
role columns and services. Only IT Staff is introduced; no future departmental
roles or permissions are created. Both database triggers and role administration
protect built-in identity. Custom roles retain their existing rename/delete rules.

The accepted schema-10→11 migration below remains unchanged. A subsequent
schema-11→12 migration rebuilds the roles CHECK constraint while preserving IDs,
grants and memberships, with foreign keys enabled throughout the same transaction.
All existing active accounts, including administrators and Staff-only accounts,
receive IT Staff. Disabled accounts receive no new membership. Existing section
levels remain exact: existing individual choices stay intact, and only missing
overrides needed to preserve an earlier Read or No Access result are added.
Earlier Edit outcomes and independent Administrator access need no extra choices.
Existing custom roles, disabled roles, account security fields, inventory and
history are preserved. Repeated startup does not repeat assignment or revoke
new sessions. A failed migration rolls everything back. A pre-existing custom
role using the IT Staff key/name causes a safe failure rather than conversion,
renaming or deletion of that role; resolve such a collision before upgrading.

Every newly assigned active account's sessions and email proofs are invalidated,
following the existing membership-change rule. IT Staff imposes mandatory MFA
even when all three effective section levels remain No Access. Unenrolled users
must use the existing password-verified enrolment and then sign in afresh; no
session, automatic enrolment or MFA exception is introduced. Disabled accounts'
security state is unchanged. Fresh installations create IT Staff unassigned;
first-admin and new ordinary-account creation continue to assign Staff Member only.

Preserved overrides remain authoritative after future role edits. Selecting
**Inherit** intentionally removes an override and resumes role-derived access.
See the [v2.2 role and override examples](../how-tos/features-and-instructions/v2.2/Roles-Section-Permissions-and-MFA.md).

### Current IT Staff Defaults — Schema 20

The later [owner-approved IT Assets default](https://github.com/Caffoot/Caffoot-Lite/issues/396)
extends IT Staff to Devices, IPAM, Racks and IT Assets **Edit**. Staff Members and
Departments remain separate grants. Administrators can configure the role through
the implemented Manage Roles controls; its protected identity and the independent
Administrator status are unchanged.

`migrate_it_staff_stock_default` adds IT Assets Edit while retaining every existing
ordinary account's earlier configured IT Assets level through the established
individual overrides where needed. It preserves existing overrides and verifies
that configured permissions and effective section access have not changed,
including for disabled accounts and accounts awaiting MFA. The numbered migration
runs once. Fresh IT Staff remains enabled and unassigned, and new ordinary accounts
continue to receive Staff Member only. The independent IT Assets feature switch
still defaults off; a role grant cannot enable it.

## Database Upgrade

This section records the retained schema-10→11 stage. Schema 12 then applies
the additional migration above before the application starts.

Schema 11 adds `roles`, `role_grants`, `account_roles` and `account_permission_overrides`. Every existing account, including disabled accounts and independent administrators, receives the protected, enabled **Staff Member** role. First-administrator setup and ordinary account creation assign it within the account transaction. This role grants no Devices, IPAM or Racks access and does not create or infer a People link.

Existing Read and Edit rows become matching individual overrides. A previously missing row remains missing: it means **Inherit**, allowing a later authorised role to supply access. Because Staff Member has no inventory grants and no other memberships are added, this cannot initially widen access. Deliberate `deny` overrides are supported separately.

The upgrade runs within the existing single `BEGIN IMMEDIATE` transaction. Before recording version 11, it checks identities and account security fields, exact grant mapping, complete Staff Member membership, absence of additional grants, foreign keys and removal of **all** old sessions. Failure rolls back the complete upgrade, including session removal. Repeated startup does not repeat migration or revoke newly issued sessions. Unsupported newer schemas fail closed.

The old `account_permissions` table is retained for historical inspection. Runtime access checks, sign-in, session resolution, email recovery and the Users response now use `role_policy.py:evaluate_role_policy`. Permission changes write only `account_permission_overrides`. Deleting an account still allows its historical rows to be removed by the existing foreign-key relationship; they never supply access.

## Access And MFA

The shared policy takes the highest Read/Edit grant across enabled additional roles, then applies any individual override. A deliberate No Access (`deny`) blocks inherited access; Read or Edit sets that exact level. Disabled roles contribute neither grants nor an MFA requirement. Unknown sections are ignored until registered by the server, and newly registered sections start without ordinary-user access. Staff Member cannot hold inventory grants or be renamed, disabled or deleted; role keys cannot change.

Protected Administrator remains a separate account flag. It retains its existing inventory access after MFA, including where an individual section override would restrict an ordinary user. Disabled accounts and unknown sections are denied. Existing checks for related Devices, IPAM and Racks actions, edit reservations, imports and last-administrator protection remain in force.

MFA is required by any enabled additional role (even one with no grants), any effective wider Read **or** Edit grant, or independent Administrator status. Once enrolled voluntarily, an account must continue supplying authenticator codes even if its permissions are removed. Configured permissions are available to administrator account inspection while access remains blocked pending enrolment. Sign-in, live sessions, recovery and section access all use the same policy.

The approved role, membership and override controls are integrated into **Staff Details → Manage Permissions** for individual accounts and **Staff → Permissions → Manage Roles** for shared definitions. The required-enrolment and eligible-removal flows are integrated into sign-in and My Account. The former direct `POST /api/users/permission` is retired with HTTP 410. The retained Python `set_permission` adapter also requires a live session and the matching preview proof: permission changes use the preview and confirmation protocol below. Independent administrator promotion still requires confirmed MFA; role grants and individual Read/Edit may be configured before enrolment, with access blocked by the shared policy until enrolment completes. Integration does not establish production deployment or release acceptance; see [Development Status](../development-guide/Development-Status.md).

## Existing-Account MFA Operations

`evaluate_role_policy` distinguishes a requirement imposed by current access (`mfa_mandatory`) from `requires_mfa`, which also retains voluntary enrolment. Normal login, live session resolution, section access and verified-email recovery continue to share this policy. Session creation verifies credentials and inserts the session within one write transaction.

After a valid active-account password, `POST /api/login` returns `{"status": "mfa enrolment required"}` for mandatory-but-unconfirmed MFA. It sets no cookie and creates no session. This response neither adds a failed attempt nor clears earlier code failures. Invalid credentials, inactive accounts and throttled requests retain generic failure responses.

| POST route | Exact JSON fields | Successful result |
| --- | --- | --- |
| `/api/login/mfa/start` | `username`, `password` | `mfaSecret` and `mfaUri`; reuses the pending secret |
| `/api/login/mfa/confirm` | `username`, `password`, `mfa_code` | `status: mfa enrolled`; no session or cookie |
| `/api/account/mfa/remove` | `password`, `code` | `status: mfa removed`; expires the current cookie |

Both pre-login operations independently check the password, active state, current mandatory policy and unconfirmed state under `BEGIN IMMEDIATE`. They accept only the configured Origin, JSON and at most 4 KiB, and share the existing peer/account login throttle. Successful start or setup-required responses do not reset failed confirmations. Confirmation requires the current pending secret's six-digit code. It atomically confirms MFA, records a sanitised attributable audit event and revokes all account sessions and outstanding email proofs. A fresh username/password/authenticator sign-in is required. Neither route exposes first-administrator setup or authenticated account operations to ordinary unauthenticated callers.

Removal requires a live authenticated session, its CSRF proof, the configured Origin, current password and current six-digit code. Within one transaction it checks the session again and rejects inactive accounts, independent administrators, any enabled additional role (including zero-grant/read-only roles), and any effective wider Read/Edit. It clears the secret and confirmation, records the audit event and revokes all own sessions/email proofs atomically. It changes no roles or grants. Verified-account/administrator security notices use the established delivery rules. A later role or wider grant requires enrolment again; disabling or removing a role never removes an authenticator automatically.

First-administrator setup, existing voluntary enrolment and promotion's already-confirmed-MFA requirement remain in place. The existing TOTP verifier accepts adjacent time steps for clock drift; it does **not** provide one-time replay prevention.

## Backup And Rollback

Use only disposable, fictional databases for development checks. Before a future authorised deployment, take a consistent private backup of the **entire `/data` directory**, including SQLite, SMTP configuration, the email-proof secret and TLS/private files, and retain the exact application image matching that backup. Rehearse restoration on an isolated copy. A v1.3.3 JSON inventory export cannot restore accounts or these private files.

For a v2.1-to-v2.2 upgrade, rollback requires restoring the entire pre-upgrade v2.1 directory and matching image together. Never run the v2.1 application against a database upgraded for v2.2 (schema 11 or later). See [Database](Database.md), [Account Recovery](../development-guide/Account-Recovery.md) and the [current complete-installation recovery guide](../how-tos/features-and-instructions/v2.2/Legacy-Import-and-Docker-Upgrade.md).

The [isolated upgrade and restore rehearsal](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-guide/Upgrade-And-Restore-Rehearsal.md)
describes the two-image check, exact comparison method and owner preflight.
Its fictional data cannot establish that another installation has a usable backup.

## Administrator Role Operations

[Batch 03](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-6790155451) introduced administrator-only `POST /api/users/roles/preview` and `POST /api/users/roles/confirm`. Both require the configured Origin, JSON (at most 4 KiB), a live MFA-confirmed administrator session and its CSRF header. `GET /api/users` retains existing fields and supplies the role catalogue and per-account `accessDetails` used by the implemented interface.

Preview accepts exactly `{"action": action}`. Confirmation accepts exactly `{"action": action, "proof": proof}`. The action fields are:

| Type | Additional required fields |
| --- | --- |
| `role.create` | `roleKey`, `name`, `grants` |
| `role.update` | `roleId`, `name`, `enabled`, `grants` |
| `role.delete` | `roleId` |
| `membership.assign`, `membership.remove` | `roleId`, `userId` |
| `override.set` | `userId`, `section`, `level` |

`grants` maps registered sections to `read` or `edit`; omitted sections have no grant. `role.update` supplies the complete proposed definition, allowing rename, grant editing and enable/disable together. Keys remain stable through rename. Custom keys use 1–80 lowercase letters, digits or underscores, starting with a letter. Names use 1–80 printable characters with no surrounding spaces. New roles are unassigned. Overrides use `null` for Inherit, `deny` for No Access, `read` or `edit`. Unknown fields, sections, identifiers, baseline changes and unchanged proposals are rejected. Administrator status remains an independent operation with its existing safeguards.

Preview returns the exact action, affected account list/count, each account's before/after enabled roles and grants, highest inheritance, explicit choice, effective rights, retained permissions, MFA requirement/pending status, unexpired stored session count and revocation consequences. It contains no passwords, authenticator secrets, email addresses or session identifiers. A five-minute proof signed with a server-only in-memory key and the session binds the session, actor, exact action and current dependencies. Temporary preview writes are rolled back. A server restart invalidates pending previews and requires a fresh confirmation; it creates no persistent approval store. Role definitions are also shown before/after, including unassigned roles.

Confirmation repeats authorisation under `BEGIN IMMEDIATE`, recomputes consequences and verifies the proof. Stale, forged, expired, replayed or mismatched confirmation returns HTTP 409 with a new `preview`, without saving anything. If the target/action is no longer valid, the refreshed preview has `available: false` and `proof: null`; refresh the account/role list. History retains a non-secret confirmation reference to prevent reuse, including after a change is reversed.

Successful confirmation atomically saves the change, attributable history and affected session/email-proof revocation. Membership assignment/removal always revokes the target's sessions. Other role/override changes revoke sessions only where effective rights or MFA requirements change. A rename or a grant hidden by an override does not force a sign-out. Unrelated accounts retain sessions. Existing enrolled MFA is never erased by role changes. Role deletion preserves its definition in history.

After commit, `notifications` reports SMTP configuration, active verified-account eligibility, distinct recipient count, queue admissions, coalesced notices and unsuccessful queue admissions. The implemented confirmation feedback displays these results with existing Settings → Email/SMTP/address-verification guidance. Eligible administrator recipients share the existing generic notice. Missing SMTP, ineligible recipients, queue failure and mail exceptions cannot undo access changes. Queue admission never establishes delivery; no delivery log or retry service is added.


## Users And My Account Interface

My Account shows all of the signed-in account's assigned roles, including Staff
Member and disabled assignments labelled **Disabled**. Administrator status is
shown separately. The session response supplies only the account's own role
names and enabled flags for this display; existing access and MFA rules apply.

Rack editing, placement, movement and removal controls require Racks Edit.
Readers retain the existing rack/accessory presentation without those controls;
vertical accessories and empty U positions remain visible as read-only content.
Devices permissions still determine which mounted device records are supplied.
No rack-display projection or change to inventory API permissions is introduced.

**Staff → Permissions** has two tabs: **Overview** and **Manage Roles**. Overview retains its four account totals, two charts and access guide, with a Staff Members shortcut. Create and find linked logins through **Staff → Staff Members**; the old User List and Add User navigation actions lead there. The combined Staff form includes Initial Password and Confirm Initial Password. New ordinary accounts receive Staff Member without general section grants.

**Manage Roles** maintains reusable role definitions. Create and Manage forms use the real catalogue, stable generated custom keys and current grants. Staff Member is protected. Role rename, grants, enable/disable and delete all require preview and explicit confirmation. New roles start enabled and unassigned; the status control is available after creation.

**Staff Details → Manage Permissions** opens the account dialogue with **Personal Details**, **Roles**, **Permissions** and **Account Controls** tabs. It retains editable personal details, account enable/disable, independent Administrator status and deletion, with employment and security safeguards. Additional-role checkboxes each review one membership change. The Permissions tab shows server-provided inherited and effective levels, with Inherit/No Access/Read/Edit override choices. An ordinary change opens a preview instead of immediately writing. Cancelling preserves the saved value. The preview shows before/after roles, each section's inheritance/override/effective access, retained permissions, MFA states and affected sessions. A stale or expired confirmation saves nothing, replaces the displayed consequences and requires another explicit confirmation. Unavailable targets cannot be confirmed. Notification feedback distinguishes SMTP configuration, eligible verified recipients, queue admission, coalescing and unsuccessful queue admission; it never establishes delivery.

Mandatory existing-account enrolment reuses the sign-in QR/manual-key and six-digit-code presentation, with the ordinary `/api/login/mfa/start` and `/confirm` endpoints. It creates no application session and clears the displayed key/code after completion. A fresh password and authenticator sign-in is required. First-administrator setup remains separate.

### Staff-Only My Account Entry

The [specific owner approval](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-6794069354) permits authenticated `/account` to serve the approved My Account interface. Sign-in sends an ordinary account without any permitted section to this personal workspace. `/inventory` permits an authenticated Administrator or an account with effective Read access to at least one of Devices, IPAM, Racks, Staff Members, Departments, IT Assets or Suppliers, including applicable feature gates. Staff Members or Departments access therefore permits the relevant directory workspace without Devices, IPAM or Racks access; IT Assets-only access permits its stock workspace; Suppliers-only access permits Purchasing. The application chooses an available destination and hides or refuses unavailable sections, while every protected server endpoint retains its own permission checks.

Startup loads the signed-in account's profile/session and static packaged interface resources. It loads inventory state only with infrastructure inventory access, and directory records only with the corresponding Staff Members or Departments rights. Personal-only accounts retain My Account and eligible My Equipment without general inventory or directory access. Static templates/code contain no saved inventory or other accounts' information and require authentication, except existing public sign-in resources.

The session's `mfa_removal_eligible` flag is computed by the shared server policy. Only eligible enrolled users see Remove MFA inside the existing My Account Security tab. Its form requires the current password and six-digit code. The backend independently rechecks current eligibility under the existing transaction, revokes all sessions on success and requires a fresh sign-in. Removing or disabling a role does not automatically remove MFA. Own profile, photo, appearance, password and voluntary MFA controls remain available.

Record verification for new work in its agreed issue and pull request, with an active handover only when one exists. The [v2.2 release acceptance record](../historical/development-handovers/v2.2.md) retains completed milestone results and their limits. Interface captures are review evidence, not product-owner acceptance or permission to deploy.
