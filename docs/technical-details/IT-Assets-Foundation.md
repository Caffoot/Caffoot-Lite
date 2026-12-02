# IT Assets Foundation

> **Historical foundation checkpoint.** Batch 3.6 merged via PR #387 at
> `774dee3ecaaf1d50ba94dbf55891aa4b79b853c5`, schema 16. The foundation introduced empty
> stock tables and a default-off switch; it did not create stock for existing Devices.
> [Stock intake](IT-Assets-Stock-Intake.md) and [circulation](IT-Assets-Issue-Return-and-Write-Off.md)
> subsequently extended it. Published v2.2 uses schema 32 and includes receipt, issue, return,
> write-off, registration, handover, corrections and stock reporting.

The sections below describe the Batch 3.6 foundation checkpoint and its safeguards.
Statements about absent screens or writers refer to that checkpoint. The linked
Batch 3.7 guide describes receipt, inventory and readiness operations; the Batch 3.8 guide describes the additional workflows at their original review checkpoint. See [Development Status](../development-guide/Development-Status.md) for current acceptance and the [v2.2 stock guides](../how-tos/features-and-instructions/v2.2/README.md) for current procedures.

## Schema 16

[The initializer](../../backend/schema.py) applies the upgrade in its existing
`BEGIN IMMEDIATE` transaction. [Stock definitions](../../backend/stock_schema.py)
are executed one complete statement at a time, including triggers; no separate
commit is made within the upgrade.

The existing five feature choices are copied unchanged into a replacement
`organisation_features` table. `it_assets` is inserted as disabled on both fresh
installations and upgrades. Suppliers and Equipment Lifecycle remain constrained
to disabled. Earlier fresh-install and upgrade defaults remain unchanged.

The upgrade rejects unexpected stock objects, an unfinished replacement feature
table, unexpected feature definitions/dependencies, invalid choices and broken
foreign-key relationships. It does not adopt pre-existing stock tables. The
migration marker is written last. Failure rolls back the feature replacement,
all stock definitions and the marker together.

On restart, an existing Schema 16 is checked against the expected definitions
without reseeding choices or rewriting data. Missing or unexpected guards require
review. An application with an older schema version rejects the newer database;
there is no destructive downgrade procedure.

## Tables And Identity

| Table | Purpose |
| --- | --- |
| `it_asset_stock_items` | Catalogue identity, tracking mode, equipment type, Manufacturer, Model, shared computer specifications and optional Minimum Stock Level |
| `it_asset_stock_units` | Individually identified equipment, or a unique stock link to an existing canonical Device |
| `it_asset_stock_movements` | Permanent dated facts, actor snapshots, receipt Supplier and correction relationships |
| `it_asset_stock_entries` | Whole-unit transfers between states, recipients, original issues and canonical Device assignments |

All four tables start empty. Existing Devices, imports, direct Device creation
and unassignment never create stock units, receipts or balances.

Quantity entries reference a quantity-tracked item. Individual entries reference
one unit and always have quantity one. Optional serial numbers are not identity
keys: two units without serial numbers remain distinct. Device-linked units read
the canonical Device's identifiers instead of copying them. A Device can have
only one stock-unit link, which cannot be rebound or deleted.

Tracking mode is locked once movement or linked Device assignment history exists.
Changing an unused item to quantity tracking is also refused while it has
non-Device individual units. Device Type remains protected once units or entries
exist; correcting catalogue specifications does not change a canonical Device's
identity or record.

## Shared Computer Specifications

Manufacturer and Model are separate text fields. `shared_spec_json` permits:

| Key | Stored value |
| --- | --- |
| `processor` | Optional nonblank text |
| `memory` and `memoryUnit` | Positive finite number paired with MB, GB or TB |
| `storage` and `storageUnit` | Positive finite number paired with GB, TB or PB |
| `storageMedium` | Optional nonblank stock-only text, separate from capacity |

Computer fields apply to Desktop, Laptop and physical Server items. Other
equipment retains an empty shared-computer object and uses appropriate name,
category, Manufacturer and Model fields. Duplicate/unknown keys and incomplete
capacity/unit pairs are rejected.

No serial number, hostname, IP address, location or recipient is shared.
No Device Add/Edit control is added. Future compatible prefill must use the
existing Device field conventions; storage-medium and Server boot/ZFS interface
integration remain separate work.

## Permanent History And Quantity Corrections

Future protected writers must take the write lock, recheck the live actor,
effective rights, MFA and feature state, and publish all changes atomically.
There is no stock writer API in this batch.

For ordinary movement records, insert entries first and their movement header
last. Allocate the next movement ID while holding the write lock. The deferred
foreign key prevents orphan entries committing; the header validates and closes
the entry set. Closed entries and movements cannot be updated, deleted, replaced
or extended.

The states are `awaiting_checks`, `awaiting_preparation`, `ready`, `issued`
and `written_off`. Held totals include the first three only. Future registration
transfers one unregistered quantity into one registered Device unit without
changing the total physically held. No registration workflow is implemented.

A future quantity correction uses `kind='corrected'` and points through
`corrects_entry_id` to the original entry. Its previous quantity must match
the latest effective quantity; its corrected quantity, reason, actor and dates
are retained. A compensating entry changes the balance without rewriting the
original. Corrections conflicting with subsequent recorded movements are rejected.
Several corrections belonging to one future operation must share one transaction.

Receipt Supplier is optional free text on the original receipt, separate from
Manufacturer and independent of the Stage 4 Supplier directory. It cannot be
silently replaced. The model does not guess delivery provenance for interchangeable
quantity units.

Historical actor IDs and labels are snapshots without an account foreign key,
so removing an account cannot erase attribution.

## Specification Corrections

The owner's amendment is supported within the same four tables. A reserved
`specification_corrected` header is a metadata audit record, separate from
quantity-based Correct Movement. It must contain **no stock entries or quantities**.

The header references its item and stores a mandatory reason, actor and dates,
plus exact `specification_before_json` and `specification_after_json` objects.
Each object contains Manufacturer, Model and shared specifications. The before
object must match the current values. A no-op or stale correction is rejected.

An insertion trigger applies the new values and records
`specification_movement_id` on the item in the same statement. Existing history
requires this matching, advancing journal reference for specification changes.
Reusing an old correction or directly editing historical specifications fails.
Invalid replacement specifications roll back both the header and item update.

Original journal values remain immutable. Later corrections preserve a chain of
before/after values. Existing Device records and stock quantities are unaffected.
Unused items without history may still have ordinary specification edits.

These database guards do not authenticate a person executing SQL. A future
authorised correction writer must use existing IT Assets Edit, session/MFA and
feature checks. This batch supplies no correction API, button, screen or extension
to the user-facing Correct Movement workflow.

## Minimum Stock Level

`minimum_stock_level` is nullable and permitted only for quantity tracking.
A configured value must be a whole number from zero to 9,007,199,254,740,991.
`NULL` means no threshold; zero is a configured threshold.

The approved future rule is **Ready To Issue quantity < Minimum Stock Level**.
Equality is not Low Stock. No dashboard, warning, threshold editor or calculation
endpoint is introduced here.

## Feature And Permission Integration

Settings & Data → Optional Features reuses the existing card template and styles.
IT Assets appears after Suppliers and Equipment Lifecycle in Additional Features.
At the Batch 3.6 checkpoint its description said stock screens and actions were unavailable. Batch 3.7 updates that description to the implemented receipt/readiness functionality, retaining the card, switches and disable confirmation.

The existing secured feature API accepts `it_assets`. Administrator/MFA/session,
Origin, CSRF, disable confirmation, cancellation, atomic audit and no-op rules are
unchanged. A switch grants no section rights and changes no MFA requirement.

`can_access` combines the flag with existing IT Assets Read/Edit roles and
overrides. Missing/off flags deny access, including for administrators. Staff
Members and Departments remain core; Devices remain independent. No new role or
stock navigation was introduced by the foundation. Batch 3.7 adds independently protected stock navigation and APIs; it does not add stock to the existing inventory projections.

## Historical Checks And Later Work

<a id="checks-and-remaining-work"></a>

The [implementation evidence](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/it-assets-foundation/Report.md)
records focused tests, genuine screenshots and limits.

At the foundation checkpoint, Device return/write-off closure, receiving/readiness,
corrections, associated equipment, registration, reporting, Suppliers and Service Desk
were later work. They are included in published v2.2. The migration and journal
safeguards above retain their original scope; they are not instructions to repeat
completed development. See the [v2.2 release acceptance record](../historical/development-handovers/v2.2.md)
for subsequent import, upgrade and recovery evidence and its limitations. Use the
[current recovery guide](../how-tos/features-and-instructions/v2.2/Legacy-Import-and-Docker-Upgrade.md) for installation procedures.
