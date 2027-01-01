# Authentication, MFA And Permissions

[Trace a sign-in](#account-and-sign-in-path) · [Check roles and overrides](#roles-and-permissions) · [Check session behaviour after an upgrade](#application-release-changes--v230) · [Trace an email code](#email-proofs-and-optional-delivery)

> v2.3.4 uses [schema 41 for connected infrastructure](Database.md#dedicated-management-connections--schema-41). See the [database schema history](Database.md), [Batch 1 networking and virtual drives](Function-and-Code-Reference.md#batch-1-advanced-networking-and-virtual-drives) and [development status and remaining checks](../development-guide/Development-Status.md).

The schema number identifies the structure of the database. The dated v2.2.1 records below describe earlier behaviour and verification, not the current release.

## Connected Infrastructure

Topology follows IT workspace access. The state response checks Read for both ends of each link. Devices owns wall sockets and dependencies. Rack accessories need Racks. A connection change requires Edit on each affected section. Port membership needs Devices Edit and IPAM Read. IPAM Edit controls definitions and also requires Devices Edit to remove affected port assignments. Deletion rechecks references and active reservations under the write lock.

## In Simple Terms

The first person deploying Caffoot Lite chooses an administrator username and password, then enrols an authenticator app before gaining access. That administrator can create users and decide which inventory sections they can view or edit. There is **no public sign-up**. Any wider Read or Edit access requires MFA, including preserved legacy Read grants. Account administration uses Staff Details → Manage Permissions, while reusable roles are under Staff → Permissions. See [Shared Roles And Account Permissions](Role-Permissions.md).

MFA (multi-factor authentication) adds an authenticator code to the password check. The authenticator uses TOTP, a time-based one-time password. A host or phone clock that is out of sync can invalidate a current code; changing the display time zone does not synchronise the clock. See the [host and phone time checks](../how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected) before considering credential recovery. HTTPS encrypts the browser connection using TLS (Transport Layer Security). An origin is the exact scheme, hostname and port of the browser address; cross-site request forgery (CSRF) checks help stop another website from submitting changes through a signed-in browser.

## Account And Sign-In Path

- [`accounts.py`](../../backend/accounts.py): `bootstrap_first_admin` only works before an account exists; `confirm_admin_mfa` verifies the first authenticator code. Password hashes use PBKDF2-HMAC-SHA256 with a per-password salt and the current source-defined work factor.
- [`mfa.py`](../../backend/mfa.py): new TOTP secret, authenticator provisioning URI, code generation and verification.
- [`authentication.py`](../../backend/authentication.py): validates account credentials and any required authenticator code; reports mandatory enrolment only after valid password proof.
- [`request_auth.py`](../../backend/request_auth.py): `login` applies login throttling; `authenticated_account` and `authorised_mutation` establish the session and mutation boundary.
- [`sessions.py`](../../backend/sessions.py): issues random opaque session tokens, stores **only their hashes** in SQLite and checks expiry/account eligibility. Current `SESSION_SECONDS` is **12 hours**.
- [`http_security.py`](../../backend/http_security.py): a host-only `caffoot_session` cookie with `Secure`, `HttpOnly` and `SameSite=Strict`; same-origin/CSRF checks for modifications.
- [`account_security.py`](../../backend/account_security.py): password-verified pre-login enrolment and eligible voluntary MFA removal, with transactional policy checks, audit and session revocation.
- [`server.py`](../../backend/server.py): the actual HTTPS routes, response handling and session checks. It does **not** accept arbitrary forwarded headers as the trusted external origin.

The configured `CAFFOOT_WEB_ADDRESS` defines the permitted HTTPS origin; altering a frontend control cannot change backend access rights.

<a id="unreleased-v221-sign-in-feedback"></a>

### v2.2.1 Sign-In Feedback

`LoginThrottle.remaining_seconds` reads counted failures under the existing lock, using monotonic time and the expiry that brings the total below five. `allowed` uses the same calculation. `request_auth.sign_in_throttle_feedback` rounds positive seconds up to whole minutes and supplies `code: login_throttled`, `retry_after_minutes` and the approved human-readable `error`. HTTP 401 remains unchanged. Normal `/api/login` and required enrolment `/api/login/mfa/start` and `/api/login/mfa/confirm` use this feedback on the threshold-reaching failure and blocked retries. Non-throttled errors and MFA challenge responses retain their existing contracts.

Blocked retries add no failure timestamps; normal successful sign-in and enrolment confirmation retain their existing clearing. Password-only challenges and enrolment starts do not clear failed proofs. Peer/normalised username scope and account-existence privacy remain unchanged. The v2.2.1 feedback change did not change setup or recovery. For v2.3.1 recording on setup and enrolment routes, see [Authentication Audit Observations](#authentication-audit-observations--v231); the existing notification decisions remain in force. The browser renders the approved heading and server message as text in the existing alert and theme styles, without a timer. See the [user instructions](../how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md).

## Reserved Account Names — v2.3.1

The [user-facing rules and complete list](../how-tos/features-and-instructions/v2.3.1/Roles-Section-Permissions-and-MFA.md#reserved-account-names) apply to new usernames, including the first administrator, and new or changed explicit display names. `accounts.validate_account_name` compares the trimmed lower-case value against the 12 exact names; it does not expand substrings, punctuation or internal spaces.

`bootstrap_first_admin` checks after confirming that setup is available under its existing write transaction. `permissions.create_user_in_transaction` checks the username and optional initial profile display name after administrator authorisation, covering direct account creation and both combined Staff/login and login-only saves. `profiles.save_profile` checks a changed, already-trimmed display name against the saved value after authorisation and revision validation, before any shared Staff/profile writes. Rejection rolls back the existing transaction, including proposed audit events. Startup reconciliation and unrelated Staff edits do not acquire a naming restriction.

`interface/account-names.js` supplies one browser rule to setup creation mode, Staff login creation, My Account and administrator Personal Details. The server remains authoritative. Staff naming rejection returns HTTP 400 with `reserved_name`, using the existing username correction feedback, draft retention and password clearing. Sign-in, setup resume, MFA, recovery, fixed usernames, roles, permissions and historical audit records retain their existing behaviour. Existing reserved display names may remain unchanged; a changed value cannot become reserved. There is no schema migration.

## Authentication Audit Observations — v2.3.1

The existing history table remains at schema 32. `audit_events.record_actor_event` serves successful account, permission and security changes. Its explicit operation actors distinguish first setup and local host recovery from a signed-in account. A completed `sessions.login_session` records **Security / Signed in / Succeeded** in the same transaction as session creation. Challenges and temporary proofs do not produce that success.

`audit_events.record_credential_observation` records fixed rejected-proof and blocked-operation descriptions after the credential transaction ends. Independently verified account IDs may supply a subject; public failures have no claimed actor ID. Failed normal sign-ins alone may separately retain the canonical account ID and event-time stored username from the account lookup, even when the password fails. That lookup does not verify the actor or subject. An explicit no-match is retained as a null target; older events without lookup metadata stay absent. Blocked and unrelated observations do not get this metadata. Under `BEGIN IMMEDIATE`, committed history enforces a shared 100-observation public budget per fixed UTC 15-minute period plus one suppression marker, including recognised legacy blocked observations. There is no new table, peer-address storage or raw credential/error payload. A fixed diagnostic reports SQLite recording failure without changing the rejected proof, throttle or notification decision.

For failed normal sign-ins, `verify_active_password` supplies a canonical account lookup snapshot to `login_session` without changing proof verification. The separate `targetAccount` metadata records the stored username and ID, including incorrect-password and disabled-account cases; explicit null means the lookup found no match. It never supplies an actor ID or changes other credential-event policies. Older absent metadata stays absent. `sign_in_target_metadata` limits the shape retained by the writer and administrator-only restricted projection. The browser uses the existing Activity Details row for Target account, and retains the original presentation when no lookup result was recorded.

`account_email.record_blocked_sign_in` retains its existing per-peer/identity coalescing and normal-login notification decision. Required-MFA and setup routes use that blocked convention without new email notifications. Durable email-code attempt accounting remains independent; only failures against a valid current challenge are observed. The unused-by-live-password-route `change_own_password` helper remains unchanged; the live route retains its existing successful event.

`history_permissions.visible_change_history` recognises the fixed observation catalogue and legacy blocked reason for verified-administrator restricted history, preserving safe outcomes, reasons and compatible subjects while withholding unrelated values. Existing authorised administrator views and JSON exports may include the explicitly permitted sign-in target; ordinary Read/Edit grants never expose it. The raw submitted username is not copied into the audit event. Ordinary account access and Audit Trail navigation are unchanged. `roles._security_snapshot` excludes recognised observations from historical security-change sequencing while retaining current sessions and actual account/permission changes as preview dependencies. See the [user-facing coverage and privacy limits](../how-tos/features-and-instructions/v2.3.1/Audit-Trail.md#credential-recording-and-privacy-limits).

## Roles And Permissions

Schema 12 adds the protected, configurable IT Staff role. Existing active
accounts receive it with exact section-access preservation through ordinary
overrides; disabled accounts do not. Sessions and email proofs of newly assigned
accounts are revoked. Enabled IT Staff requires MFA even with three No Access
overrides. The existing mandatory-enrolment flow handles unenrolled users without
granting a session beforehand. New ordinary users remain Staff-only. See the
[migration and built-in safeguards](Role-Permissions.md#configurable-built-in-roles--schema-12).

The shared source of truth for role decisions is [`role_policy.py`](../../backend/role_policy.py), called by [`permissions.py`](../../backend/permissions.py), authentication, sessions, recovery and the Users response.

| Account state | Effective inventory access |
| --- | --- |
| First administrator, after MFA | Administrator access to the approved inventory and Users/Settings areas |
| New ordinary account | Staff Member, with **no inventory sections** until granted |
| Ordinary account with `read` for a section | May view that section **only with enrolled MFA** |
| Ordinary account with `edit` for a section | May view and edit that section **only with enrolled MFA** |
| Administrator, wider reader/editor or enabled additional role without completed MFA | Cannot obtain an ordinary session or exercise inventory access until MFA requirements are met |
| Inactive account | No inventory access |

Section grants cover Devices, IPAM, Racks, Staff Members, Departments, IT Assets, Suppliers and Service Desk. The backend checks the operation and any related changes separately.

- **Devices Edit** allows ordinary Device changes, including adding a Device without an address or editing an eligible basic address. A basic address stays on the Device without an IPAM allocation. Enabling IPAM does not link it.
- **IPAM Edit** is also required to change a managed address or its reservation in the Device editor. Linking a basic address to IPAM requires both Edit grants. An IPAM editor using the IPAM route can change only permitted address fields.
- **Racks Edit** is also required to change rack placement, rack units or rack mounting in the Device editor. An editor working through Racks can change placement only.

The form protects fields outside the user’s access. The [Device save checks](../../backend/device_saves.py) enforce the limits independently. See [Optional Features And Link To IPAM](../how-tos/features-and-instructions/v2.3.4/Optional-Features-and-Link-To-IPAM.md) for the address choices.

Only administrators can manage other users. The code prevents administrators from deleting, disabling or demoting themselves and protects the last active administrator. `permissions.set_administrator` requires the recipient's enrolled MFA and verified saved email and rejects promotion with a pending mandatory password change. Account activation separately calls `require_active_staff_login` to prevent enabling the login of someone marked Left Company. Confirmed role/override changes may configure Read or Edit before enrolment; the shared policy blocks its use until MFA is complete. Session rows are cleared after relevant security-sensitive account changes.

Administrator role lifecycle, membership and individual override requests now use [`roles.py`](../../backend/roles.py). A server-computed before/after preview is required; confirmation repeats authorisation and checks dependencies under the SQLite write lock before atomically applying values, audit and affected revocation. Membership assignment/removal always revokes that account's sessions; other role/override changes revoke only where effective rights or MFA requirements change. Staff Member and separate Administrator safeguards remain protected. Notification work happens after commit and cannot undo access changes. See the [endpoint and security contract](Role-Permissions.md#administrator-role-operations). The old direct-permission HTTP write is retired.

## Onboarding And General Request Access — v2.3.2

First-run feature selection uses an active administrator session with confirmed MFA, origin and session-bound CSRF checks. The Settings writer revalidates the session and administrator role in the transaction; neither dashboard visibility nor browser controls grant access. See [Optional Features](Optional-Features.md#first-run-onboarding--v232).

Personal **My Tickets** authorisation is independent of equipment navigation. General request access follows the original account and its current active Staff link, not Department membership or ownership of a new login. Equipment-linked access and **My Equipment** retain their own gates. See [general requester identity](Service-Desk-Foundation.md#general-it-requests-and-requester-identity).

## My Account, Users And Settings

[Server Health](Function-and-Code-Reference.md#server-health) rechecks the current session, active administrator status and confirmed MFA on every read. A failed check returns 401 or 403 before collection. The public `/health` response contains only the database availability status.

Individual account controls are in Staff Details → Manage Permissions; shared
role controls are under Staff → Permissions. Settings and other-account
administration require an active, MFA-confirmed administrator. My Account holds
the signed-in person's profile, photo, security, appearance and Help/About
controls. Sign-in, live sessions and MFA operations reuse the shared policy.
See the [route contract](Role-Permissions.md#existing-account-mfa-operations) and
[v2.3.4 account, permissions and MFA procedures](../how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md).

### Browser Sign-In And Temporary Passwords

[`sign-in.js`](../../interface/sign-in.js) owns a form state machine: first-run
welcome, administrator creation, initial enrolment/resume, ordinary credentials,
authenticator challenge, required enrolment, temporary-password change and setup
completion. Its form-submit callback selects the matching endpoint. Pending
password proof is held in browser memory for the MFA step; Back and `pagehide`
handlers clear pending credentials, codes, displayed keys and password-change
proofs. Appearance preferences use localStorage; passwords and inventory do not
become durable browser records through this flow.

`sessions.login_session` verifies credentials and creates a session within one
write transaction. For a non-administrator with `must_change_password`, it instead
issues a five-minute, hashed proof bound to current credentials and policy, then
raises `PasswordChangeRequired`. `/api/login/change-password` calls
`complete_password_change`, which checks that proof/state, matching new passwords
and a password different from the temporary one. It changes the hash, clears the
mandatory-change flag, revokes existing proofs/sessions and records the change
atomically. It does not sign the user in. The browser clears the proof and asks
for a fresh sign-in.

<a id="application-release-changes--v230-candidate"></a>

### Application Release Changes — v2.3.0

When an installation moves to a different application release, users sign in again and complete MFA where required. Restarting or recreating the same release does not itself end valid sessions.

The server checks its packaged release identifier before accepting requests.
`activate_application_release` in [sessions.py](../../backend/sessions.py) uses
SQLite's application-owned `user_version` header (not a numbered schema migration).
A missing marker or a different release invalidates all saved sessions and records
the new identifier in one write transaction. Normal expiry, account and MFA checks still apply.
Inventory imports and Clean Start do not change this database header. Passwords,
MFA enrolments, permissions, recovery proofs and inventory are not rewritten.
The existing session-ended sign-in journey handles rejected browser sessions.

A rollback must use the exact matching image and the complete stopped pre-upgrade
backup, not a newer database with an older image. Restoring a historical snapshot
can also restore its old session rows. For **any rollback**, revoke all sessions on
the restored, stopped copy before starting it; this is essential for v2.2.2 and
earlier, which do not implement this release check. Keep the original archive
unchanged. Confirm the restored copy's mount, matching image and database path;
using the matching image's Python/SQLite runtime, open the restored database in
read-write-existing mode, execute `DELETE FROM account_sessions` in a transaction,
commit and confirm the count is zero. Never apply this operation to production or
the original archive during a test rehearsal. Verify normal password and required
MFA sign-in after starting the restored copy. The accepted ARM64 rehearsal covered
a restored v2.2.1 copy upgraded to v2.3.0; additional manual revocation on the older
restored database and off-host verification were not completed. Follow the
[recovery limits for your installation](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits). See the [v2.3.0 evidence and limits](../how-tos/features-and-instructions/v2.3.0/Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits) for the earlier rehearsal.

### Email Proofs And Optional Delivery

`issue_email_proof` creates an eight-digit code and opaque challenge for `verify`
or `recover`. `_digest` binds the code to the challenge, account, purpose and saved
email using the installation's private key. SQLite stores the digest, not the
plain code. `confirm_email_proof` checks current account/email/policy and expiry
under a write lock. Failed guesses consume a durable account/purpose budget across
resends; replacing a challenge does not reset that budget. Recovery changes the
password and revokes sessions/proofs while retaining MFA and requiring its proof
when policy demands it.

`queue_mail_task` shares a two-worker executor and a bounded capacity of sixteen.
`queue_email` renders configured account wording with the existing plain-text
fallback. Queue admission is not delivery confirmation. Security notices use
active verified recipients and coalesce repeated messages; failures cannot roll
back the already saved account operation. SMTP file settings and transport are
owned by [`smtp_settings.py`](../../backend/smtp_settings.py).

The local-host-only [`recover_admin.py`](../../backend/recover_admin.py) is a
separate recovery command. It has no HTTP endpoint and requires the exact sole
active administrator identity and the matching schema build. Its transaction
retains identity/data, replaces credentials, revokes sessions/reservations/email
proofs and requires fresh authenticator enrolment. Follow [Recover Administrator Access](../how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md#recover-administrator-access)
for v2.3.4, or the guide for the installed release. The [original v2.1 recovery instructions](../development-guide/Account-Recovery.md)
are retained for historical reference. This source description is not a verified recovery rehearsal.

## Administrator Audit History

In v2.2, an active, authenticated administrator with confirmed MFA can
read essential **Account, Role and Security** events through both
`GET /api/inventory/state` and `GET /api/inventory/history`, including when all
optional inventory features are off. Settings and Users remain available under
the existing [approved essential-access contract](https://github.com/Caffoot/Caffoot-Lite/issues/238#issuecomment-6821230015).

When Devices, IPAM and Racks are readable, administrators receive the complete
existing representation for events containing no IT Assets changes, even when
IT Assets is disabled. Events containing IT Assets changes retain their complete
representation only when that section is also readable. Other events use the
restricted projection: approved summary fields for visible inventory changes and
essential administrator events, excluding hidden/unknown categories, extra
historical properties, before/after details, free-form reasons and unattributable
omitted counts. Existing IT Assets/Device association redaction still applies. Ordinary
users' inventory Read or Edit permissions never grant Account, Role or Security
history access. Stored events and their order remain unchanged.

## Boundaries For Future Maintenance

Never take an account ID, role or permission from a request body as proof of authority. Do not depend on hiding a button for security. Route modifications must require the existing session, trusted origin and CSRF proof before writing. Do not add public registration, extra roles, alternate authentication or recovery mechanisms unless explicitly approved.

Profiles/photos are protected by session ownership checks. Verification requires the current password; recovery requires a saved verified email, retained MFA and a single-use expiring challenge. SMTP administration remains administrator-only and public responses remain neutral. Security events remain protected Audit Trail data. For the guided flow, see [Recover Your Password From Sign-In](../how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in).

### Related Reading

[Frontend and API](Frontend-and-Backend.md) · [Database](Database.md) · [Tests](../standards/Testing-and-Maintenance.md)
