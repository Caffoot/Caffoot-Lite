# Function And Code Reference

> **v2.3.0 is unreleased.** The [#521 live JSON validation update](#shared-live-json-field-validation) describes the development branch only; v2.2.2 remains published. The [Function Index](Function-Index.md) identifies its source checkpoints and coverage limits.

This guide connects user actions, browser components, API operations and SQLite writers. Its earlier source baseline is recorded below. The [Function Index](Function-Index.md) lists individual definitions, source locations, recorded callers and callback ownership. Follow its links for signatures and implementation details.

## Source And Analysis Boundary

The published [v2.2.1 release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1) is the baseline. [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) merged at [`f5696f0`](https://github.com/Caffoot/Caffoot-Lite/commit/f5696f08896ab2d972bfb370adb1ef2b2898074a) and adds the Lifecycle Dashboard and Department corrections, the Service Desk attachment download correction, and the owner-approved security maintenance to development source. See [Development Status](../development-guide/Development-Status.md) for verification and outstanding checks.

The saved static analysis identifies 3,677 definitions in 100 runtime files. The 306 entries without resolved direct callers or registration are not proof of unused code. Static references do not establish runtime coverage or successful execution.

## Entry Points And Ownership

| Source | Responsibility and connections |
| --- | --- |
| [server.py](../../backend/server.py) | `main` validates deployment settings, initialises SQLite/time zone rules, prepares TLS and serves `Handler`; GET/POST dispatch delegates to the domain handlers below |
| [inventory.html](../../inventory.html), [setup.html](../../setup.html) | Authenticated shell and public sign-in/first-run document |
| [loader.js](../../interface/loader.js) | Loads templates, catalogue, styles and feature scripts; protects expired-session navigation |
| [application.js](../../interface/application.js) | Main inventory state, navigation, delegated action handling, shared modal/notification components and configured domain bridges |
| [request_auth.py](../../backend/request_auth.py), [http_security.py](../../backend/http_security.py) | Live session/CSRF/Origin checks, cookies and request security; domain permissions are additional |
| [permissions.py](../../backend/permissions.py), [role_policy.py](../../backend/role_policy.py) | Shared effective role/override, account, MFA and feature decisions |
| [schema.py](../../backend/schema.py) | Owns numbered migrations through schema 32 in one upgrade transaction; domain schema modules define and validate their objects |
| [inventory.py](../../backend/inventory.py), [inventory_projection.py](../../backend/inventory_projection.py) | Reconstruct source-shaped inventory, preserve protected rows during replacement, project only authorised collections/metadata |
| [audit_events.py](../../backend/audit_events.py), [history_permissions.py](../../backend/history_permissions.py) | Attribute bounded human-readable changes and filter visible history without rewriting stored facts |

[Architecture](Architecture.md), [Frontend And Backend](Frontend-and-Backend.md), [Database](Database.md) and [Modular Interface](Modular-Interface.md) describe these responsibilities in more detail. [Dependencies](Dependencies.md) distinguishes first-party runtime code from generated, third-party, deployment and maintenance components.

## Shared Request And Save Sequence

A normal browser write follows this sequence:

1. A template or rendered form supplies stable IDs, names, selectors and action hooks. A direct/delegated listener validates the draft and protects pending/cancel/discard behaviour.
2. The owning browser bridge sends an explicit JSON request with the session cookie and `X-CSRF-Token`. `postInventory` is the main inventory helper; feature modules have local request helpers with distinct error, cancellation and unread-header behaviour.
3. `Handler` checks the route, cross-site/Origin policy, content type, length, JSON shape and authentication. Limits and duplicate-key hooks differ by route; there is no universal claim that every JSON route uses the same decoder.
4. The domain writer takes its required SQLite lock and rechecks effective rights and, where its contract requires it, the live session. It validates saved revisions, reservation ownership, recipients and dependencies against storage, not a browser preview.
5. Canonical rows, linked records and attributed history commit together. Rejection rolls the transaction back. Stock operation digests and signed role proofs are distinct from ordinary record revisions.
6. The handler returns a bounded response. The browser reloads/projections or applies the returned revision, renders permitted values and reports success. A failed request preserves the relevant form and displays its explanation.

A permission check in a button handler is not server authorisation. A low-level transaction helper may deliberately rely on its caller's lock/session check and must not add a nested commit. Source assignments may affect only a local variable or draft; they are not automatically database writes.

### Shared Live JSON Field Validation

At [v2.3.0 source checkpoint `0df8f83`](https://github.com/Caffoot/Caffoot-Lite/commit/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8), [`http_security.unique_request_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/http_security.py#L13-L20) handles the duplicate-key check used by three existing live request hooks. It rejects a repeated key in the same JSON object, including nested objects, rather than keeping one submitted value. The named wrappers, route selection in `server.py` and existing validation messages are unchanged:

| Existing hook | Duplicate-field validation message |
| --- | --- |
| [`staff_directory.unique_directory_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/staff_directory.py#L46-L48) | `Duplicate directory field` |
| [`feature_settings.unique_feature_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/feature_settings.py#L11-L13) | `Duplicate feature setting field` |
| [`ipam_linking.unique_link_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/ipam_linking.py#L17-L19) | `Duplicate Link to IPAM field` |

These are the existing validation messages, not a promise that every route returns them verbatim in its HTTP response. Other request decoders are unchanged. The legacy v1.3.3 export importer still uses [`inventory._unique_object`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/inventory.py#L49-L56) when inspecting the uploaded file and raises `ImportRejected("Duplicate JSON key")`. Its file-validation and review contract is separate from live request JSON checks. See [Inventory Behaviour And v1.3.3 Migration](Inventory-and-Migration.md#supported-one-way-import).

The corresponding browser helper has moved into the loader without changing how it escapes HTML. See [Modular Interface](Modular-Interface.md#module-loading-and-shared-callbacks).

## Sign In, MFA And Account Recovery

`setup.html` and [sign-in.js](../../interface/sign-in.js) read `/api/setup/status` and display setup, normal login, required password change, MFA enrolment or recovery controls. `bootstrap_first_admin` in [accounts.py](../../backend/accounts.py) permits only the first account, shares password hashing and Staff identity creation, and requires MFA confirmation before administrator access. Normal `/api/login` uses [authentication.py](../../backend/authentication.py), [login_throttle.py](../../backend/login_throttle.py), [mfa.py](../../backend/mfa.py) and [sessions.py](../../backend/sessions.py). Password verification and the effective role policy decide whether a session, required enrolment or limited temporary-password-change proof is appropriate.

Limited proofs do not grant workspace access. Required MFA enrolment uses `/api/login/mfa/start` and `/confirm`, separately from first-administrator setup. Successful login stores a hashed random session token with a twelve-hour lifetime; responses expose the current policy and CSRF token, not the stored password hash/MFA secret. The loader redirects only after `/api/session` confirms 401, so a legitimate 403 does not become an automatic sign-out.

<a id="unreleased-v221-sign-in-throttling-feedback"></a>

### v2.2.1 Sign-In Throttling Feedback

`LoginThrottle.remaining_seconds` reads rolling failure times under its existing lock. `sign_in_throttle_feedback` rounds the wait up to minutes for neutral structured feedback, retaining HTTP 401 and existing audit/notification behaviour. Sign In displays that heading/message in its existing alert. See [Authentication And Permissions](Authentication-and-Permissions.md) for the exact limiter and MFA boundaries.

[account_email.py](../../backend/account_email.py) issues account/address/purpose-bound eight-digit proofs with fifteen-minute expiry and a durable five-failure budget across resends. [profiles.py](../../backend/profiles.py) shares linked personal-detail writes with the directory; an actual email change resets verification and outstanding proofs. Recovery preserves required MFA and revokes sessions rather than creating one. Public request responses do not reveal account eligibility. `recover_sole_administrator` in [recover_admin.py](../../backend/recover_admin.py) is a host-local emergency operation with no HTTP route.

## My Account, Users And Roles

**Merged maintenance, not part of the published v2.2.1 image:** signed-in voluntary MFA uses `begin_mfa_enrolment` and `complete_mfa_enrolment` in [account_security.py](../../backend/account_security.py), with the live session and current credential or pending secret checked under the write lock. Confirmation commits the audit event and revocations together. Signed-in password changes invalidate outstanding email proofs in the same transaction. Clean Start rechecks the live session, administrator status and section access before deletion. The HTTPS listener uses `CaffootHttpsServer` in [tls.py](../../backend/tls.py), retaining the existing certificate identity and TLS minimum while handling bounded handshakes in workers. The application interface and database schema are unchanged by these security corrections.

My Account uses the account templates and `nextRenderAccount`/`hydrateAccount`. Personal detail submission goes through `/api/account/profile` to `save_profile`; photograph routes validate content and bounded dimensions before SQLite blob storage. Password/MFA/email actions use their separate protected routes and services. Own-account access does not require inventory rights.

<a id="unreleased-v221-account-dialogue"></a>

### v2.2.1 Account Dialogue

`userProfileChanged` compares the personal draft with its original baseline. `requestUserWorkspaceClose` confirms discard; `saveUserWorkspace` validates and saves before closing. `updateUserWorkspace` retains the original profile revision and unsaved values across independent account/security actions. `closeUserWorkspace` is the internal unconditional close, not a substitute for the reviewed close request.

Administrator Users views read `/api/users`; the server supplies role catalogue, memberships, overrides and account details. `renderRoleCatalogue`, `renderRoleMemberships` and `accountMfaLabel` display those decisions rather than calculating authoritative grants. `previewRoleAction`, `requestRoleChange` and `renderRoleImpact` call `/api/users/roles/preview` and `/confirm` in [roles.py](../../backend/roles.py). Preview rolls back a savepoint and returns a short-lived signed proof bound to actor/session/action/state. Confirmation rechecks under the write lock before applying membership, grants, overrides or enabled state with audit and required revocation. The old permission route returns 410 and directs clients to preview/confirmation.

`evaluate_role_policy` is shared by authentication, sessions, access responses and recovery. Highest enabled-role grant is combined with individual deny/read/edit overrides; the protected Staff Member role is grant-free. Additional enabled role membership can require MFA even with no section grant. `can_access` adds organisation feature gates, including for administrators. See [Role Permissions](Role-Permissions.md) for proof expiry, last-administrator safeguards and notification queue semantics.

## Staff Members And Departments

[staff-directory.js](../../interface/staff-directory.js) renders and binds directory lists, forms and details inside the existing shell. `/api/staff-members` and `/api/departments` reach [staff_directory.py](../../backend/staff_directory.py). Lists perform bounded literal search/pagination under Read rights; saves validate exact fields and recheck Edit/session under an immediate transaction. Staff edits carry `_staff_revision`; a stale form receives `stale_staff_edit`, retains its values and offers an explicit refresh.

Combined Staff/login creation calls `create_user_in_transaction` and `link_account_staff` without committing inside the outer directory save. Shared first name, surname and email use [staff_identity.py](../../backend/staff_identity.py) and the profile writer; conflict resolution and linked email changes have independent administrator safeguards. Directory identity is not a username or a security role. [staff_employment.py](../../backend/staff_employment.py) disables the linked login and revokes sessions/proofs on Left Company; reactivation does not silently enable login.

Department details paginate Staff membership only with Staff Read, and retrieve equipment through the independent Device/stock projections. Personal equipment is not Department-held equipment. Archived membership can be retained, but new assignment to archived Departments is refused. Current and historical relationships protect deletion; `canDelete` is a display hint, not authorisation. In the maintenance changes merged through #531, both Manage Department entry points retrieve the current server record before opening the dialogue; the server-side delete guard remains unchanged. See [Directory APIs](Staff-Directory-APIs.md) and [Directory Data Model](Staff-Directory-Foundation.md).

## Devices, Hardware, Software And Locations

The Devices templates provide Overview, Inventory, Details and the five-tab Add/Edit form. `renderDevicesHTML`, `getVisibleDevices`, `openDeviceDetailView`, `openDeviceModal` and the existing submit listener share authorised inventory state. Filters, sorting, catalogue suggestions and draft type/platform changes are browser calculations until an explicit save.

`refreshCentralInventory` fetches `/api/inventory/state` and merges server values with fresh defaults, so deleted settings do not remain sticky. Its request counter prevents an older response replacing newer state. `saveDevice` chooses direct creation, reserved editing or explicit stock registration. `/api/devices/edit/start` obtains a five-minute actor reservation and base revision; `/edit/save` reaches `save_reserved_device` in [device_saves.py](../../backend/device_saves.py). The writer rechecks rights, revision/reservation and complete live integrity; linked guest updates, IP allocations, rack values, revision and audit share the save transaction. Delete uses the corresponding reservation and refuses protected dependencies. In the v2.2.2 candidate, [`delete_reserved_device`](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/backend/device_saves.py#L433) checks every current guest inside the same write transaction. [`_validate_deleted_host_guests`](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/backend/device_saves.py#L383) requires a complete decision set, validates destinations and outcome, and preserves host/platform history. Invalid or incomplete decisions leave all records unchanged. This is deletion-only validation, not a new endpoint, schema change or import rule. See [Development Status](../development-guide/Development-Status.md#v222-candidate) for verification.

`prepare_device_rack_fields` retains omitted protected placement/Location when Racks is disabled and rejects forged changes. `prepare_device_address` and the live validator distinguish basic from managed addresses. `_validate_device_identity_change` protects physical/type identity using all assignment/stock history even when those features are hidden. Separate managed catalogue changes retain their own reviewed rename/delete contract.

`getDeviceSoftwareContext`, `getDeviceSoftwareSuggestions` and `getDeviceSoftwareCatalogueEntries` distinguish new platform/type suggestions from saved historical flags. `preserveLegacyDeviceSoftwareFlags` retains their original storage locations. Existing custom values are not a licence to remove data or introduce a backend whitelist. [device_storage.py](../../backend/device_storage.py) validates changed optional storage/boot/pool descriptions separately from independent legacy RAID/capacity fields. [settings_saves.py](../../backend/settings_saves.py) and [device_catalogue.py](../../backend/device_catalogue.py) validate catalogue saves and reviewed affected Devices.

## IPAM And Explicit Device Linking

IPAM templates and `renderIpamHTML` display authorised subnets, blocks, VLANs and allocations. Subnet generation/review (`openMultipleSubnets`, `generateSubnetBatchPreview`, `getSubnetBatchIssues`, `renderSubnetBatchPreview`) is browser-only until `/api/ipam/subnets/save`. `change_ipam_subnet_and_vlan_records` in [collection_saves.py](../../backend/collection_saves.py) applies linked records atomically, limits newly created networks to fifty, and validates hierarchy, names, gateway and dependent CIDR constraints.

Allocation save/delete and bulk routes use [ipam_saves.py](../../backend/ipam_saves.py). Device-owned allocations cannot be treated as independent entries. Reviewed subnet deletion compares the exact dependent Device/IP list under the lock and respects reservations before detaching/removing records. `calculateSubnetCapacity` and `updateSubnetCapacityGuidance` explain planning capacity without automatically changing prefixes or persisting a plan.

A Device can have no address or an explicitly basic IPv4 address without IPAM. Enabling IPAM does not silently convert basic addresses. `openDeviceIpamLink` uses `/api/devices/ipam/link` and [ipam_linking.py](../../backend/ipam_linking.py) to compare Device revision/address, existing subnet and both Edit rights, then remove the basic marker and update allocation/revision/audit together. [ipam_reconciliation.py](../../backend/ipam_reconciliation.py) and [ipam_repair.py](../../backend/ipam_repair.py) do not infer allocations for basic addresses. See [Optional Features](Optional-Features.md) for preserved hidden relationships.

The older detached import validator and live basic-address validator have intentionally different contracts. `parse_hierarchy_cidr` supports wider hierarchy prefixes than the usable managed-host check; similar IP parsing names do not establish interchangeable validation.

## Racks, Accessories, Shelves And Printing

Rack templates, `renderRackHubV13` and `renderRacksHTML` display saved layouts. Drag/placement and form handlers use the existing Rack bridge and inventory APIs. [rack_validation.py](../../backend/rack_validation.py) checks collision/dependency rules; [shelf_associations.py](../../backend/shelf_associations.py) validates a stable shelf link without allocating its U range twice. Normal collection saves go through `change_inventory_record`.

In draft #536, the [shared keyboard handler](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4544-L4565) gives the accessory removal confirmation priority for Tab and Shift+Tab. It reuses the existing modal handling rather than changing Rack placement or removal rules. The candidate’s [Rack stylesheet](../../interface/styles/racks.css) wraps only the Rack header at 360 px or less; elevation geometry, movement and collision validation are unchanged.

`openRackShelfRemovalReview` gathers explicit reassignment/retirement choices. `/api/inventory/rack-shelves/remove` calls `remove_linked_rack_shelf`, which compares the saved shelf and exact linked Device set, revisions and reservations and commits all chosen Device changes, shelf removal and audit together. This cross-section operation requires both Devices and Racks Edit.

`readRackDimension`/`formatRackDimension` accept valid modern/legacy recorded dimensions; missing values are Not Recorded, not invented defaults. `printRackElevation` generates a browser print document. `printRackElevationInFrame` is only the explicit `rack-print=same-tab` trial. Printing/CSV creation does not persist inventory. See [Modular Interface](Modular-Interface.md) for print-frame lifecycle and native acceptance limits.

## Device Custody, Shared Departments And My Equipment

[equipment.js](../../interface/equipment.js) provides `showAssignmentDialog`/`saveAssignment`, Staff/Department equipment loaders and My Equipment. The `/api/equipment/` handler delegates to [device_assignments.py](../../backend/device_assignments.py), [shared_devices.py](../../backend/shared_devices.py), [device_handovers.py](../../backend/device_handovers.py) and [equipment_associations.py](../../backend/equipment_associations.py).

Initial allocation validates all chosen physical Desktop/Laptop/Printer records, revisions, recipient eligibility and reservations before writing any custody. Prior assignment or published stock history blocks this path. Shared Departments are current/historical links within one physical custody period, not duplicated units. Managing Department links requires the exact assignment/revision, retains historical labels and advances the Device revision. Direct handover ends and starts custody atomically after explicit preparation; it does not invent physical receipt/Ready stock.

My Equipment derives the signed-in account's active Staff link and current Department on the server. It returns only its documented restricted Device/stock fields, including serial number, operating system and installed software for its Devices; it does not grant general inventory access. Associated equipment links an exact original stock issue to custody, with both sections' gates and outstanding checks across all historical custody. See [Device Assignments](Device-Assignments.md), [Associated Equipment](Associated-Equipment.md) and [Direct Handover](Direct-Handover-Decision.md).

## IT Assets And Registration

[stock-intake.js](../../interface/stock-intake.js) renders stock tabs, receipts, readiness, issue confirmation, return/preparation, write-off, corrections and reports using configured shared components. `/api/it-assets/` reads/writes dispatch through `Handler.handle_stock_request`. The writer map is an indirect call site; its values remain live entry points even if a lexical call graph cannot resolve `writer(...)` to one definition.

[stock_intake.py](../../backend/stock_intake.py) validates configuration, quantities, operation digest/replay, receipt and readiness. [stock_circulation.py](../../backend/stock_circulation.py) provides transaction-aware issue, original issue/outstanding projections, return, preparation and write-off. Entries precede the closing immutable header; their audit and custody changes are atomic. [stock_corrections.py](../../backend/stock_corrections.py) previews without writes and replays the proposed quantity at the original publication position, checking every later movement before append-only correction. [stock_reporting.py](../../backend/stock_reporting.py) reports effective quantities without counting compensation twice. Complete aggregates do not grant Device identity access.

[device_stock.py](../../backend/device_stock.py) reuses `create_device_in_transaction` for registration, converting one unregistered Ready quantity into one canonical Ready unit. `reissue_stock_device` requires real held Ready balance, recipient eligibility, both Edit rights and no unresolved accessories. These operations are distinct from initial allocation and direct handover. The detailed payloads, replay boundaries and state calculations belong in [Data Model](IT-Assets-Foundation.md), [Intake](IT-Assets-Stock-Intake.md), [Circulation](IT-Assets-Issue-Return-and-Write-Off.md), [Correction](IT-Assets-Correct-Movement.md), [Reporting](IT-Assets-Dashboard.md) and [Registration/Reissue](Device-Stock-Registration-and-Reissue.md).

## Suppliers, Purchasing And Equipment Attribution

[suppliers.js](../../interface/suppliers.js) renders company/contact/location/category/notes views, Supplier Issues and Purchasing summaries. `/api/suppliers` reads use `supplier_access` and a snapshot; writes call `save_supplier_operation` in [suppliers.py](../../backend/suppliers.py). Its operation dispatch rechecks the live session, Suppliers Edit and supplied revision under `BEGIN IMMEDIATE`. Child-record IDs are checked against their company, contacts use either company-wide or explicit same-company locations, and new choices cannot assign archived categories/locations/contacts. Company name keys are case-folded; websites accept bounded HTTP/HTTPS without embedded credentials.

A Supplier with supply history uses administrator Disable/Re-enable with confirmation of affected sections; it cannot be deleted or archived as an unused company. Notes/Issues also retain deletion safeguards. Correcting an Issue Update preserves its original creator/date and records before/after audit. Purchasing reports read actual company and Issue rows; their filters do not write those records.

[equipment_suppliers.py](../../backend/equipment_suppliers.py) separates original receipt Supplier text from an explicit current association. Restricted Supplier choices require equipment Edit and the Suppliers feature, without granting directory access. Device bulk attribution additionally requires an administrator and exact revisions/no reservation; receipt attribution checks association revision and visibility. `read_supplied_equipment` requires Supplier Read plus each equipment section's independent Read and avoids counting a stock-derived Device twice as original supply. Changing an association never silently rewrites a receipt's immutable purchasing text.

## Equipment Lifecycle

[lifecycle.js](../../interface/lifecycle.js) supplies existing Dashboard filters, Device dates and Settings controls. The central inventory projection includes authorised physical-Device lifecycle values from [equipment_lifecycle.py](../../backend/equipment_lifecycle.py). `project_device_lifecycle` uses Original In Service Date, falling back to Purchase Date, adds configured calendar years with leap-day clamping, then applies an explicit replacement override. Warnings compare against one UTC date. Virtual Devices are excluded.

`write_device_lifecycle` runs inside the reserved Device save with Devices Edit and the enabled Lifecycle feature. Purchase/first-service dates cannot be future; manual replacement override additionally requires an administrator. `save_lifecycle_settings` rechecks session/administrator and feature, exact settings/type revision, warning-day bounds and nullable lifespans under the writer lock, then records audit. `capture_first_service_from_stock` can record a blank first-service date only for a known registration followed by its first physical issue, without earlier issue/return/custody. It does not guess historical dates for ordinary Devices. Dashboard search/filter/reset only redraws the browser projection; the development reset scheduling difference remains unverified.

## Service Desk And Employee Conversations

At the `b20a323` candidate, `confirmTicketDeparture` checks relevant changed fields and `saveAndCloseTicket` submits an ordinary IT update only. Employee replies retain explicit submission. A confirmed write is handled separately from refreshing ticket details; an access or revision failure requires a current authorised view. Shared `rememberForm`, `formHasChanges` and `leaveDraftForms` protect affected forms; the stock leave path checks the active workflow, including a nested return/correction. These guards are not database transactions or new permissions.

Service Desk templates plus [service-desk.js](../../interface/service-desk.js) provide IT queue, My Tickets, Department Tickets, equipment-linked lists, details, reply and classification/lifecycle actions. `Handler.handle_service_desk_request` keeps reads in a snapshot and locks/rechecks writes. [service_desk_access.py](../../backend/service_desk_access.py) supplies the same live audience filter to counts, list/search, equipment choices, details, history, message/attachment access and writes. IT requires Service Desk rights plus the relevant equipment Read/feature. Employees require their actual current active Staff/custody relationship.

[service_desk.py](../../backend/service_desk.py) records canonical equipment and the exact assignment/original issue at creation. Internal updates default to employee-invisible. Message edits preserve prior text privately; status, assignee, priority, category and closure/reopen events retain attribution. Classification/lifecycle requests can compare `expectedUpdatedAt`; independent replies append rather than overwrite. Closure includes a real resolution note and measured attempt; reopening preserves ticket identity and closure history.

[service_desk_attachments.py](../../backend/service_desk_attachments.py) checks filename, base64, decoded size and supported file structure. The per-file limit is 10,000,000 bytes and retained ticket total is 100,000,000; retained quota is checked inside the write lock. Attachments are SQLite blobs attached to messages and inherit their audience. Downloads are protected forced downloads; removed IDs remain expired within the ticket. Validation is bounded format checking, not an antivirus guarantee.

[service_desk_reads.py](../../backend/service_desk_reads.py) issues five-minute session/account/scope/ticket-bound HMAC proofs for the exact displayed original/reply snapshot. Acknowledgement inserts durable message/original-request receipts after live authorisation; background loads do not mark read and newer replies stay unread. Full return ends stock-issue conversation access even if a later correction raises outstanding quantity. New shared-accessory tickets retain their exact explicit association marker; older unverified associations do not retroactively acquire an audience.

[service_desk_calendar.py](../../backend/service_desk_calendar.py) preserves effective-dated working hours, exclusions and actual IANA rules. Closure measures eligible elapsed time across calendar/offset changes and excludes On Hold intervals; unknown intervals remain unmeasured. [service_desk_reporting.py](../../backend/service_desk_reporting.py) groups actual events by installation-local date and stores per-account reporting preference. Notification delivery rechecks the current audience outside the committed transaction through [service_desk_email.py](../../backend/service_desk_email.py). See [Service Desk](Service-Desk-Foundation.md) for privacy, receipt, mail and reset details.

## Settings, Branding, Audit And Clean Start

Settings templates retain data guidance, SMTP, Email Templates, maintenance, Optional Features and Service Desk settings. [feature_settings.py](../../backend/feature_settings.py) changes only the named feature choice plus audit; it does not grant rights or erase records. [smtp_settings.py](../../backend/smtp_settings.py) stores protected delivery configuration beside the database, masks secret readback and performs configured SMTP/TLS delivery. Its configuration and email-proof key need inclusion in whole-volume backups.

[email-templates.js](../../interface/email-templates.js) uses the administrator template routes, which reach [email_templates.py](../../backend/email_templates.py). Draft, publication, restored editor defaults and shared branding are distinct actions with revisions. Preview/test rendering uses fictional values. Only published wording affects live eligible mail. [email_rendering.py](../../backend/email_rendering.py) rebuilds a small allowed markup set, checks HTTPS links and substitutes approved variables once as literal text; protected security details remain outside editable wording. [email_logo.py](../../backend/email_logo.py) validates bounded PNG/JPEG branding. Queue admission is not confirmed delivery.

Dashboard and Audit Trail render only permitted collections/history, with CSV exports generated in the browser. `visible_change_history` filters copies, retaining essential administrator security events separately from feature-dependent inventory facts. Browser filters/downloads do not delete stored history.

`/api/inventory/reset` requires an administrator, explicit confirmation and all three inventory feature/Edit gates. [reset_inventory.py](../../backend/reset_inventory.py) clears operational inventory, directory/equipment, stock, Supplier, Lifecycle and ticket data together, temporarily handles the named deletion guards and checks foreign keys before commit. Linked Staff identities/eligibility, accounts/security/roles, feature choices, calendars/report preferences, mail settings and central audit are retained according to the reset's explicit table list. Its new event contains no ticket contents. [Database](Database.md) is the authority for the retained/reset table split.

## Legacy Import And Persistence

Migration templates and browser review call `/api/import/preview`, conditional Access Point choices, cancel and explicit confirm. `ImportDrafts` retains original bytes privately for fifteen minutes and binds them to the session; confirmation rebuilds instead of trusting a browser candidate. [import_review.py](../../backend/import_review.py), normalisation, Access Point, legacy mounting, subnet/IPAM and rack checks run detached before replacement. The live [import_service.py](../../backend/import_service.py) rechecks full inventory access and durable Device dependencies under the write lock before [inventory.py](../../backend/inventory.py) stages replacement.

Identical protected Devices retain their rows/revisions; changed or missing protected Devices reject the whole candidate even when the related feature is off. Import is not an account/security/history restore. Whole-volume backup/restore is an external stopped-installation operation, not an application JSON export API. See [Inventory And Migration](Inventory-and-Migration.md).

## Existing Reuse And Distinctions To Preserve

Already shared responsibilities include effective role policy; actor/audit projection; transaction-aware account, Device and stock-issue bodies; restricted recipient resolution; canonical shared custody; shelf validation; configured modal/notification callbacks; the UK date control; published email rendering; and domain request boundaries. Reuse should follow these existing owners rather than introduce a second store or framework.

HTML escaping is independently implemented in application, Equipment, Staff, Stock and Lifecycle; Supplier already delegates to the application callback. Duplicate-object JSON hooks in Staff, Feature Settings and explicit IPAM linking follow the same pair-to-dictionary algorithm with different error wording. Identical shell CSS occurs in shared and section styles, but cascade/media context and approved design provenance must be reviewed before removal. These observations are not permission to refactor.

Other similarities are necessary distinctions: import/live validation, basic/managed addresses, date-only/local/UTC/installation time zone calculations, domain request cancellation/error contracts, physical stock versus custody, preview versus committed write, receipt Supplier text versus explicit association, and generic modal closure versus domain discard/focus handling.

<a id="static-test-comparison"></a>

## Current Test References

The [testing standard](../standards/Testing-and-Maintenance.md) explains feature-based verification. The draft retains the existing application tests and restores distinct [role confirmation concurrency](../../tests/users-and-permissions/test_users_and_permissions.py), [stock writer concurrency](../../tests/stock/test_stock.py), [database migration safeguards](../../tests/release/test_schema.py) and [original-ticket HTTP acknowledgement safeguards](../../tests/service-desk/test_service_desk.py). These restored checks passed in [Backend #960](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194786510). The [saved source comparison](https://github.com/Caffoot/Caffoot-Lite/blob/5adabce99e6d652196dce88ee2ed963f7dc2a99e/docs/technical-details/Function-and-Code-Reference.md#static-test-comparison) records the earlier analysis and its limitations; static assertion counts are not coverage measurements.

The native-browser subset does not exercise the Lifecycle Dashboard Clear Filters journey. That journey passed in [Browser #860](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194847145) before the Departments failure; the Department correction and Devices passed in [Browser #861](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47200506203), and Import and Recovery passed in [Browser #862](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47201766611). All 14 Chromium feature groups subsequently passed across the retained runs before the security maintenance. [Backend #966](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47290656609) passed 111 checks in the six affected groups, with two Docker/recovery skips. [Browser #870](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47291928592) passed the five affected Chromium groups and retained native Settings checks; [Docker #825](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47291957062) passed the real lifecycle check. Complete-volume recovery and the customer Edge attachment confirmation remain outstanding for release verification. Browser fixtures block external font/CDN requests, so their layout checks do not establish delivery of those resources. See [Development Status](../development-guide/Development-Status.md) and PR [#531](https://github.com/Caffoot/Caffoot-Lite/pull/531) for current verification evidence.
