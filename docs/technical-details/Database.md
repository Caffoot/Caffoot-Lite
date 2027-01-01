# SQLite Database

> **v2.3.4 uses schema 41 for dedicated management connections, v2.3.3 uses schema 38; v2.3.2 uses schema 37; v2.3.1 uses schema 32.** See [Development Status](../development-guide/Development-Status.md) for evidence and remaining limitations.

[Find current tables and their responsibilities](#current-tables-and-responsibilities) · [Understand schema 41](#dedicated-management-connections--schema-41) · [Understand schema 40](#connected-infrastructure--schema-40) · [Understand schema 39](#numbered-device-ports--schema-39) · [See what a backup must include](#supporting-files-and-backup-boundary)

## In Simple Terms

SQLite stores the application's shared data in one file, normally
`/data/caffoot.sqlite3`. A database transaction groups changes so that they are
accepted together or rolled back together. The database survives container
replacement only when the installation retains its persistent `/data` mount.

The published [v2.2.2 release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.2) uses schema 32, as did [v2.2.1](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1). [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531), merged at [`f5696f0`](https://github.com/Caffoot/Caffoot-Lite/commit/f5696f08896ab2d972bfb370adb1ef2b2898074a), changes backend behaviour but does not change the schema. A matching schema number does not establish image compatibility, a successful upgrade or recovery.

## Network Organisation And Gateway Compatibility — v2.3.2

Steve approved the [consolidated IPAM implementation](https://github.com/Caffoot/Caffoot-Lite/issues/576#issuecomment-7597243879). Migration 33 adds only `inventory_network_groups` with stable text `id`, JSON `record_json` and unique `ordinal`. It starts empty, runs within the existing upgrade transaction and does not rewrite subnet, Device, allocation, VLAN or history rows. Startup refuses a pre-existing inventory setting named `networkGroups` rather than replacing ambiguous legacy data. Repeated startup checks the new table without regrouping any records.

A group has a trimmed nonblank name (maximum 120 characters, unique by Unicode case folding) and optional description (maximum 500). An addressable subnet may reference one real group through optional `networkGroupId`; omission means ungrouped. Containers, reserved ranges and loopbacks cannot have memberships. Existing `parentId` still means CIDR containment and determines the VLAN domain independently.

New addressable subnets require `gatewayState`: `configured`, `none` or `unknown`. Configured requires a usable gateway in the subnet’s address family (IPv4 or IPv6); the other states omit `gateway`. Existing records without the state retain their stored bytes: a valid gateway reads as configured and an older permitted blank VPN gateway reads as unknown. Invalid legacy data still fails integrity checks. Saving an explicit edit can record the state; rendering and migration do not bulk-convert it.

Group mutations compare the expected group and complete member snapshots inside `BEGIN IMMEDIATE`, recheck IPAM Edit and commit storage and audit together. Deletion removes the group reference from each member, preserving all subnet identities, parent links, VLANs, Devices and allocations. Subnet mutation paths validate group references through live integrity checks. Both subnet save routes compare effective DHCP bounds and the actual excluded gateway, and require reviewed address types if eligibility changes. Releasing a prior gateway's implicit protection requires explicit confirmation tied to the expected subnet. Existing owners and real claims are retained, with conflicting new gateways rejected.

Reconstruction and IPAM/state projections include the collection only for IPAM readers. Device-only accounts do not receive group records or IPAM audit events. Clean Start clears groups and records their removal while preserving existing history. The v1.3.3 importer keeps its original supported format: it rejects new-format group/state fields. Replacement preview discloses affected groups; server-held snapshots are rechecked under the write lock, and confirmed replacement removes the reviewed groups atomically with appended removal events. Matching-image stopped-volume backup/recovery remains the recovery route; schema 33 is not compatible with a schema-32 image.

## Dedicated Management Connections — Schema 41

[Migration 41](../../backend/schema.py) ends earlier sessions and records a compatibility marker inside the upgrade transaction. The schema 40 tables and existing connections remain intact. The previous reader expects numeric network slots. Stop older processes before upgrading. Sign in again and reload open browsers. Never share the database between versions or lower the marker. Roll back with the complete stopped pre-upgrade backup and its matching image.

For an eligible Device, [the point resolver](../../backend/connection_points.py) accepts exactly `{"device":"d1","kind":"network","socket":"management"}`. The unique point uses the literal text slot `management` and an empty label. One network cable may use it. It has no numbered ordinal, interface binding, PoE feed or VLAN membership. Wall references remain independent. Startup checks the reserved slot and its link. Existing links stay readable if an administrator later hides the model. Resolve the connection before changing the chassis identity or network count.

## Connected Infrastructure — Schema 40

[Migration 40](../../backend/infrastructure_schema.py) adds eight tables in the existing upgrade transaction. It preserves the Device port ordinals introduced at schema 39. It creates no cables, port memberships, feeds or dependencies from quantities, addresses or capabilities.

| Tables | Ownership and constraints |
| --- | --- |
| `socket_locations`, `connection_points` | A point belongs to exactly one Device, rack accessory or named Location. The owner's connector kind and slot identify it. Slots use the saved ordinal, interface identity or explicit reference. Each new wall supply without a socket reference has a separate internal slot. Its public reference stays blank. A Location rename retains its socket IDs. |
| `physical_links` | One cable or feed references two points. A single cable can also supply PoE. Save checks enforce endpoint capacity and detect circular power paths. An unlabelled wall supply uses its own link identity for display, even if older schema 40 entries share one blank point. A named socket can supply only one input. |
| `equipment_dependencies` | Directed Device and provider pair with category and notes. Existing VM host IDs stay on Devices. |
| `vlan_definitions`, `subnet_vlans` | Definition markers distinguish reviewed IPAM entries from unresolved legacy ownership. Each subnet can reference one IPAM identity. Migration requires one unambiguous match in the same scope. |
| `port_memberships`, `port_tags` | A point has an optional native VLAN and unique additional tags. Explicit absence is distinct from an unknown value. Removing a main VLAN clears the whole membership in the same transaction. |

Use a complete stopped-volume backup before upgrading. An image predating this migration refuses schema 40. Roll back by restoring the matching older image and its complete pre-upgrade backup together. A legacy JSON file cannot represent the new relationships.

## Numbered Device Ports — Schema 39

This compatibility marker prevents schema 38 writers from removing numbered ports. It leaves existing records and quantity-only groups alone. A Device has no map until its first authorised save with numbered connectors. The optional version 1 `portInventory` lives in the active details of `inventory_batch1_devices`. A historical inventory property with that name remains separate. Startup and saves reject unsupported versions.

[Numbered ports](../../backend/port_inventory.py) use the Device ID, namespace and a permanent ordinal. Network, power output and power input each allocate compact runs and retire removed ordinals. Reinstating a display number allocates a fresh ordinal. The saved baseline, its evidence and per-field differences resolve a connector once. A missing field inherits its baseline value. An explicit null records an unknown. Resetting a field or entering its baseline value removes that difference. Removing the last difference drops the override entry and preserves the allocated ordinal. Existing hardware quantities remain authoritative. Only explicit group membership and physical interface choices create mappings. An incompatible new binding is rejected. **Use Port Specification** applies only to an existing link on the same ordinal and medium. Resolution records the previous interface values, actor and time.

The reserved Device save owns these changes. IPAM can change authorised addresses only. Racks cannot change connector specifications. Duplication translates eligible group membership to fresh IDs and leaves bindings and history behind. Existing whole-volume backup and matching-image rollback requirements apply. An older image must use its complete pre-upgrade backup.

## Device Edit Reservation Ownership — Schema 38

Schema 38 rebuilds only the child `device_edit_reservations` table, preserving the Device ID, account ID, expiry and base revision of each existing reservation and both deletion cascades. A unique, non-null `reservation_hash` identifies the current acquisition. Both the table constraint and startup validation check the complete stored value: exactly 64 lowercase hexadecimal characters, stored as text, with no embedded NUL character. Existing rows receive unissued verifiers; old browsers cannot use them, but their expiry and other-account exclusion are retained. The existing numbered transaction compares the original four-column projection, validates the constraints and foreign keys and records the migration only after successful checks. Repeated initialisation validates the exact table definition and values; it does not reset reservations or extend their expiry. The supported upgrade is from the published schema 37. Both previous unreleased schema-38 layouts (the earlier five-column reservation table and abandoned Connected Infrastructure draft) are incompatible and are refused without changing the stored data or migration markers. A schema number alone does not identify the database layout. Use the exact matching image and backup provenance; do not relabel or downgrade a database.

[Device edit reservation helpers](../../backend/device_edit_reservations.py) issue an opaque random identity bound to the authenticated session and running server process. Only the verifier is stored; the raw identity and process key are not saved in inventory, browser storage, backups or audit history. A new acquisition for the same account replaces the previous identity, retaining a live row's original base revision and giving the new acquisition five minutes. Another account cannot acquire a live reservation. Save, delete and cancel verify the current identity; a stale attempt cannot use or release its successor. Independent guest, subnet and shelf reviews reject affected live reservations, including the same account, without changing saved records.

The saved expiry still applies after a restart or restoration, but the prior browser's identity cannot be used on the restarted service. Reopen the editor deliberately and review the saved record. Do not launch an older schema-37 application against the upgraded database. Preserve the matching pre-upgrade image and complete backup for rollback. Local schema and disposable restoration tests are not a final matching-image recovery or release acceptance.

## Device Duplication And Personal Inventory Views — Schema 37

Schema 37 adds two account-owned tables without rewriting migrations 1–36 or existing inventory records. `device_duplication_operations` stores an account/operation identifier, request digest, created Device identifiers and creation time. A successful receipt is inserted in the same transaction as every new Device, child, allocation and audit event. Retries revalidate current session and conditional permissions before reconciling a completed operation, even if its source has since changed or been deleted. Receipt identifiers do not grant access to records. No automatic receipt cleanup is added.

`device_inventory_view_preferences` stores one row per account after its first explicit preference change, with a non-negative revision, nullable selected view identifier and a JSON list of personal saved filters. Both tables reference account identity with deletion cascades; deleting and recreating a username does not transfer preferences or receipts. Neither table is added to the legacy inventory import/export format. The final recovery fixture seeds both tables for two different accounts through supported save paths. Its local SQLite backup check verifies exact rows, restored selected filters and exact receipt replay without new Devices or audit records. The matching-image stopped-volume driver repeats those functional checks after restore, restart and recreation; fixture preparation is not a recovery pass. The existing account/security lifecycle and recovery safeguards remain in force. Migration failure rolls back both tables and its version marker; repeat initialisation preserves existing rows.

## Advanced Networking And Virtual Drives — Schema 36

Schema 36 adds `inventory_batch1_devices`, `inventory_batch1_subnets` and `inventory_batch1_allocations`. Their identities reference existing Device, subnet and IP allocation rows. Active interface, port group, WAN, virtual drive, network-service and honeypot details are stored separately from the old records. An absent active row means no active Batch 1 details. Migration and legacy import never infer activation from historical JSON. Historical values can coexist with active fields of the same name.

Domain saves validate relationships and write active details within the inventory transaction. Hardware-only Port Groups reuse the existing Device side record without adding a Network Interfaces key or changing the simple Primary IP or DHCP path. Saving named interfaces continues to validate group references alongside addresses. A VM’s `typeDetails.vmNicCount` bounds explicitly numbered adapter assignments; it neither creates interface rows nor limits historical named interfaces without an adapter number. Deletion safeguards protect linked records; storage integrity checks also detect orphaned rows. See [Inventory and Migration](Inventory-and-Migration.md) for the recovery boundary.

A Device can record extra addresses without naming an interface. The existing Device side record stores these addresses in one row whose interface name is null; the row is not a physical or virtual adapter. It cannot store interface hardware, link-local or WAN upstream addresses. A WAN connection must refer to a named interface on a Router or Firewall. Addresses moved between interfaces on the same Device retain their address IDs. Moving a managed address still requires IPAM Edit. An explicitly assigned VM adapter uses an optional `adapterNumber` in the existing networking JSON; it does not change schema 37. Historical interfaces without that field retain their IDs, names, MACs and address relationships. Numbering is never inferred from names or created from the count alone. Restore a matching pre-update backup when rolling back to an earlier application image; do not write new record shapes through an older image.

## First-Run Onboarding And General IT Requests — Schema 35

Schema 34 adds the optional Mobile Working location once without rewriting existing equipment. Schema 35 adds the checked singleton `organisation_onboarding`. Freshness is decided before database creation: fresh installations start pending with six optional features off, while existing databases start complete and keep their choices. Completion and feature changes are saved in one transaction.

The migration rebuilds `service_desk_tickets` with immutable `ticket_kind` and `requester_account_id`. Existing tickets migrate as equipment tickets without changing IDs, attribution, categories, dependent messages/attachments/closures/read receipts or the AUTOINCREMENT high-water mark. Equipment still requires exactly one canonical equipment reference; general requests require a Staff requester and prohibit equipment, custody and affected-software references. The historical account snapshot does not add a live-account foreign key. The rebuild retains the established foreign-key-safe transaction, post-copy foreign-key/integrity checks and rollback on failure. The **General Question** category is added only if no case-insensitive match exists; existing IDs and custom or hidden matches remain unchanged.

See [Service Desk](Service-Desk-Foundation.md#general-it-requests-and-requester-identity) for access rules and [upgrade and recovery](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#rehearse-an-upgrade-from-v233) for the matching-image boundary.

## Current Tables And Responsibilities

[`schema.py`](../../backend/schema.py) coordinates numbered migrations. Several
domain modules define their own tables within that same migration transaction.
The following map includes supporting security and reporting storage as well as
inventory records. JSON means structured text representing an object or list;
BLOB means stored bytes, such as an image or attachment.

| Tables | Identity, Contents And Relationships | Defining Source |
| --- | --- | --- |
| `schema_migrations` | Primary key `version`; `applied_at` records each applied migration. | [schema.py](../../backend/schema.py) |
| `inventory_devices` | Text `id`, case-insensitive unique `name`, JSON `record_json`, non-negative `revision` and unique list position `ordinal`. | [schema.py](../../backend/schema.py) |
| `inventory_subnets`, `inventory_network_groups`, `inventory_vlans`, `inventory_racks` | Text `id`, JSON `record_json` and unique `ordinal`. | [schema.py](../../backend/schema.py) |
| `inventory_rack_accessories` | Text `id`, `rack_id`, JSON record and unique `ordinal`; rack lookup index. For a vertical PDU accessory, the JSON may include `pduOutletCount`; an absent or null value means not recorded. `rack_id` is not a SQL foreign key: application validation protects its relationships. | [schema.py](../../backend/schema.py) |
| `inventory_ip_allocations` | IP address primary key and JSON allocation record. | [schema.py](../../backend/schema.py) |
| `inventory_settings` | Setting `key` and JSON `value_json`; includes managed lists and compatible optional inventory fields. | [schema.py](../../backend/schema.py) |
| `inventory_change_history` | Increasing numeric `id` and JSON event record; shared infrastructure, account and domain audit history. | [schema.py](../../backend/schema.py) |
| `accounts` | Increasing `id`, case-insensitive unique username, password hash, administrator/active flags, MFA secret/confirmation and `must_change_password`. | [schema.py](../../backend/schema.py) |
| `account_permissions` | Original account/section primary key and read/edit level. Retained compatibility storage; current access is evaluated from roles and overrides. | [schema.py](../../backend/schema.py) |
| `roles`, `role_grants` | Stable role identity/key/name, enabled/built-in flags; one read/edit grant per role/section. Triggers protect role keys and built-in identities. Staff Member cannot receive inventory grants. | [schema.py](../../backend/schema.py) |
| `account_roles`, `account_permission_overrides` | Account/role membership and account/section deny/read/edit choices. Account deletion cascades these rows. | [schema.py](../../backend/schema.py) |
| `account_sessions` | Hashed token primary key, account, expiry and creation time; account deletion cascades. | [schema.py](../../backend/schema.py) |
| `account_password_change_proofs` | One proof per account, unique token hash, bound account state and expiry; grants password change rather than an application session. | [schema.py](../../backend/schema.py) |
| `device_edit_reservations` | One reservation per Device, account owner, expiry, base revision and constrained acquisition verifier. Device/account deletion cascades. | [schema.py](../../backend/schema.py), [device_edit_reservations.py](../../backend/device_edit_reservations.py) |
| `account_profiles` | Account primary key, personal fields, verified-email flag and bounded PNG/JPEG/WebP photo bytes. | [schema.py](../../backend/schema.py) |
| `account_email_proofs`, `account_email_attempts` | Hashed verify/recover proofs with account, email, expiry, opaque challenge and attempts; separate durable failed-attempt timestamps. | [schema.py](../../backend/schema.py) |
| `organisation_features` | One Boolean choice for each of Devices, IPAM, Racks, IT Assets, Suppliers and Equipment Lifecycle. | [stock_schema.py](../../backend/stock_schema.py), [equipment_lifecycle_schema.py](../../backend/equipment_lifecycle_schema.py) |
| `departments` | Independent text identity, case-insensitive unique non-empty name and archived flag. | [schema.py](../../backend/schema.py) |
| `staff_members` | Independent text identity, personal/employment fields, optional Department and optional unique account link. Deleting an account clears the link rather than deleting the person. | [schema.py](../../backend/schema.py) |
| `device_assignments` | One physical Device custody period, dated recipient/actor snapshots, optional Staff/Department, end time, closure movement, handover audit and successor references. A partial unique index permits only one open period per Device. | [schema.py](../../backend/schema.py), [assignment_closure.py](../../backend/assignment_closure.py), [handover_schema.py](../../backend/handover_schema.py), [shared_device_schema.py](../../backend/shared_device_schema.py) |
| `device_assignment_departments` | Equal Department relationships within one custody period, with attributed addition/removal history and at most one open relationship per Department/period. | [shared_device_schema.py](../../backend/shared_device_schema.py) |
| `it_asset_stock_items` | Permanent stock catalogue identity, individual/quantity tracking, optional Device type, specifications and optional quantity-stock minimum. | [stock_schema.py](../../backend/stock_schema.py) |
| `it_asset_stock_units` | Permanent individual identity, source item and optional unique canonical Device link. A Device-linked unit uses the Device's identifiers. | [stock_schema.py](../../backend/stock_schema.py) |
| `it_asset_stock_movements` | Permanent operation key, kind, business date, recording time, actor, reason, checks, correction and specification references. | [stock_schema.py](../../backend/stock_schema.py) |
| `it_asset_stock_entries` | Movement/item-or-unit, whole quantity, from/to state, original issue, assignment, custody recipient and snapshot. Deferred references allow the complete guarded operation to commit together. | [stock_schema.py](../../backend/stock_schema.py), [shared_device_schema.py](../../backend/shared_device_schema.py) |
| `device_equipment_associations` | Explicit unique accessory issue/Device-assignment link, unique operation key/hash and attributed date. Matching holders alone do not create links. | [equipment_associations.py](../../backend/equipment_associations.py) |
| `suppliers`, `supplier_locations`, `supplier_contacts` | Company identity/status/revision; company-owned locations and contacts, including retained history flags. One main office per company; contact communication lists use JSON arrays. | [supplier_schema.py](../../backend/supplier_schema.py), [supplier_issue_schema.py](../../backend/supplier_issue_schema.py) |
| `supplier_contact_locations` | Composite company/contact/location references prevent linking a contact to another company's location. | [supplier_schema.py](../../backend/supplier_schema.py) |
| `supplier_categories`, `supplier_category_assignments` | Named category catalogue and company/category links. | [supplier_schema.py](../../backend/supplier_schema.py) |
| `supplier_notes` | Company/contact note text with original and editing attribution; company-scoped contact reference. | [supplier_schema.py](../../backend/supplier_schema.py) |
| `supplier_supply_history` | Retained company/Devices-or-IT-Assets relationship; update/delete triggers protect the fact that supply occurred. | [supplier_schema.py](../../backend/supplier_schema.py) |
| `supplier_issue_categories`, `supplier_issues` | Separate Issue category catalogue; company, subject/description, category, status, original actor and timestamps. | [supplier_issue_schema.py](../../backend/supplier_issue_schema.py) |
| `supplier_issue_contacts`, `supplier_issue_updates` | Company-scoped Issue/contact links and retained attributed updates. | [supplier_issue_schema.py](../../backend/supplier_issue_schema.py) |
| `device_suppliers`, `receipt_suppliers` | Explicit canonical company links outside original Device/receipt facts. Device links may instead retain non-empty free text; receipt links carry a revision. Triggers retain supply history. | [equipment_supplier_schema.py](../../backend/equipment_supplier_schema.py) |
| `equipment_lifecycle_settings`, `equipment_lifecycle_types`, `device_lifecycle` | Singleton warning periods/revision; lifespan catalogue; optional per-Device purchase, original service, warranty and replacement-override dates. | [equipment_lifecycle_schema.py](../../backend/equipment_lifecycle_schema.py) |
| `service_desk_categories`, `service_desk_tickets` | Category catalogue and ticket identity. An equipment ticket references exactly one canonical Device, individual unit or quantity item and retains its original custody or issue context. A General IT Request has no equipment reference and retains its original Staff and eligible requester account identity. Includes status/hold state, priority, actors, technician, timestamps and optional affected-software label. | [service_desk_schema.py](../../backend/service_desk_schema.py) |
| `service_desk_events`, `service_desk_messages` | Attributed ticket events and Reply/IT Update/Resolution Note messages; employee visibility is explicit. Public/private event detail objects are separate. | [service_desk_schema.py](../../backend/service_desk_schema.py) |
| `service_desk_attachments` | Filename and bounded bytes tied to the same ticket/message through a composite foreign key. | [service_desk_schema.py](../../backend/service_desk_schema.py) |
| `service_desk_closures` | Original close event, resolution message, optional reopen event and retained working-time measurement. A partial unique index permits one current closure. | [service_desk_schema.py](../../backend/service_desk_schema.py) |
| `service_desk_calendars`, `service_desk_report_preferences` | Effective working-hours/excluded-date calendars with stored time-zone rules; per-account report period and dates. | [service_desk_schema.py](../../backend/service_desk_schema.py) |
| `service_desk_message_reads`, `service_desk_ticket_reads` | Private account/message and account/ticket composite primary keys, cascading references and lookup indexes. Both tables use `WITHOUT ROWID`. | [service_desk_schema.py](../../backend/service_desk_schema.py) |
| `email_templates`, `email_branding` | Versioned template drafts/publications and singleton company branding, including logo bytes and dimensions. | [email_templates.py](../../backend/email_templates.py) |

The tables contain identity and relationship constraints, JSON-validity checks,
unique indexes and triggers. Some additional rules are deliberately checked in
Python: subnet hierarchy, IPAM consistency, host/guest relationships, rack
occupancy, current permissions and stale revisions. A missing SQL foreign key
does not make the corresponding application check optional.

## Connections, Transactions And Migrations

`server.connect` opens the configured file with a ten-second connection timeout,
`PRAGMA foreign_keys=ON` and `PRAGMA busy_timeout=10000`. Read handlers may begin a
transaction to obtain a consistent view. Write services generally acquire
`BEGIN IMMEDIATE`, recheck authority and state under that lock, then commit or
roll back. Helpers whose names end in `_in_transaction` participate in their
caller's operation; they must not commit an incomplete outer operation.

`schema.initialise_database` delegates to `_initialise_database`. The latter
starts a write transaction, rejects a migration version newer than the supported schema (41), applies
missing numbered changes and validates retained domain safeguards. It commits
only when all required work succeeds and rolls back on any `BaseException`.
From v2.3.0, the server separately uses SQLite's application-owned
`PRAGMA user_version` to record its release (major × 1,000,000 + minor × 1,000 + patch).
It revokes saved sessions and changes that header in one write transaction on a
release change. Updating the release marker does not itself change the database
schema or inventory. See [Authentication and
Permissions](Authentication-and-Permissions.md#application-release-changes--v230-candidate)
for the rollback procedure.

Existing schema markers are not proof that every table, index and trigger is
correct: stock, assignment, association, handover, shared-custody and read-receipt
validators inspect their actual definitions and relationships.

The table rebuilds in migrations 29 and 35 are special cases. The outer initialiser
temporarily disables foreign-key enforcement before starting the transaction when
either rebuild is required, and restores it afterwards. `replace_table` copies original
columns, compares both directions with `EXCEPT`, preserves the AUTOINCREMENT
high-water mark and recreates dependent objects. Relationship validation remains
part of the upgrade. Ordinary request connections enable foreign keys.

| Migration Numbers | Continuing Compatibility Responsibility |
| --- | --- |
| 1–7 | Migration markers, infrastructure collections, accounts, original grants, sessions and Device reservations/revisions. |
| 8–10 | Profiles/photos and email proofs. Migration 10 invalidates old proof formats before adding challenges and attempt tracking. |
| 11–12 | Shared roles and configurable built-ins. Existing effective access is compared before/after; compatibility overrides preserve earlier grants and affected sessions/proofs are revoked. |
| 13–15 | Organisation features, independent Staff/Departments and Device custody. Existing accounts receive Staff links; existing inventory does not imply stock or custody. |
| 16–19 | Empty stock journal, guarded closure, explicit accessory associations and checked direct handover. |
| 20 | IT Staff's IT Assets default, with individual compatibility choices preserving existing account access. |
| 21–24 | Suppliers/Issues, explicit supply links and lifecycle settings/dates; prior feature choices are retained. |
| 25–28 | Service Desk, software labels, reporting calendars/preferences and email wording/branding. |
| 29 | Equal Department relationships and compatible assignment/stock guard rebuilds. |
| 30 | Temporary-password flag and limited password-change proofs. |
| 31–32 | Message and original-request receipts; startup reconciles inactive Staff with linked logins. |

`staff_employment.reconcile_employment_logins` disables linked logins for inactive
Staff and revokes their sessions/proofs. An unsafe last-administrator outcome
aborts the transaction. `server.initialise_database` also calls
`profiles.reconcile_saved_staff_profiles` after migration. These are application
startup responsibilities, not evidence that a particular deployed upgrade has
been exercised.

## Inventory Reconstruction And Replacement

[`inventory.reconstruct_inventory`](../../backend/inventory.py) returns the six
ordered infrastructure collections, IP allocations and saved top-level settings.
It does not make a second database. Domain records, accounts and security state
remain in their own tables.

`stage_inventory` owns a complete replacement transaction and accepts an optional
`pre_write_check`. `_write_detached` writes already reviewed inventory.
`retain_protected_devices` consults durable custody, stock, association, Supplier,
lifecycle and ticket relationships even when the relevant feature is switched
off. A protected Device must occur once with identical saved values. Such rows
retain identity and revision while their list positions may change. Changed or
missing protected Devices reject the complete replacement. Import does not
replace accounts, permissions, profiles or security records. See
[Inventory And Migration](Inventory-and-Migration.md).

## Permanent Stock And Custody History

Stock quantities are derived from movement entries, rather than an editable
balance field. An entry is prepared against a new movement identity and the
movement is published after its complete entries exist. Triggers check whole
quantities, canonical Device references, recipients, original issues, valid state
transitions and non-negative balances. Corrections append a compensating entry
and replay the effective history to reject conflicts with later movements.
Specification corrections are separately attributed and do not move stock.

Assignment closure is one-way and requires its matching movement/audit evidence.
Direct handover has its own guarded successor assignment and preparation audit;
registered stock custody transfers through a matching pair of entries. A Device
outside stock does not gain a receipt or held-stock balance merely because it
changes holder. Shared Department links retain their own attributed history
without creating additional physical Devices. See
[Stock Circulation](IT-Assets-Issue-Return-and-Write-Off.md),
[Correct Movement](IT-Assets-Correct-Movement.md) and
[Associated Equipment](Associated-Equipment.md).

## Clean Start

[`reset_inventory.py`](../../backend/reset_inventory.py) requires an Administrator, enabled Devices, IPAM and Racks with Edit access to each, and deliberate reset confirmation. It rechecks administrator access and the applicable grants under its write lock. It
clears operational dependencies in order, restores catalogue defaults and
retains accounts and central Change History. Linked Staff identities remain,
with directory fields rebuilt from account profiles; unlinked Staff and
Departments are cleared. Ticket dependants and read receipts cascade from ticket
deletion. Clean Start restores **General Question** at category ID 13 without changing the original default category IDs. Service Desk calendars/report preferences, organisation feature choices
and account/email configuration are outside its operational deletion list.

The operation temporarily removes only its explicitly named operational deletion
guards, defers foreign-key checking for the cyclic ledger, restores those guards
before commit, checks remaining relationships and appends an attributed reset
event. An exception rolls back the complete operation. These permissions and
transaction boundaries distinguish Clean Start from ordinary record deletion or
legacy inventory import.

## Supporting Files And Backup Boundary

The database stores photos, ticket attachments and email-branding logos as binary data. Private
SMTP settings are in `smtp-settings.json` beside the database; the email-proof
key is `account-email-secret.key`. TLS certificate/key material is normally in
`/data/tls`. A complete installation backup must preserve the persistent directory
and its supporting files, using the installation's external stopped-volume or
container backup process. An inventory JSON export cannot restore accounts,
tickets, photos, stock history or these private files.

See the [v2.3.4 installation instructions](../how-tos/features-and-instructions/v2.3.4/Installation.md) and the
[complete-installation backup procedure](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation).
Do not delete persistent storage to reset certificates or repair a database.

## Existing Checks

The consolidated [schema tests](../../tests/release/test_schema.py),
[stock tests](../../tests/stock/test_stock.py),
[Device tests](../../tests/devices/test_devices.py),
[authentication tests](../../tests/authentication/test_authentication.py) and
[Service Desk tests](../../tests/service-desk/test_service_desk.py) inspect or
exercise different parts of these contracts when run. The opt-in
[volume-recovery tests](../../tests/release/test_volume_recovery.py) and
[Compose lifecycle tests](../../tests/release/test_compose_lifecycle.py) have
separate deployment prerequisites. Their source is not a passing result or proof
of current production recovery. See the [testing standard](../standards/Testing-and-Maintenance.md).

[Architecture](Architecture.md) · [Code Reference](Function-and-Code-Reference.md)
