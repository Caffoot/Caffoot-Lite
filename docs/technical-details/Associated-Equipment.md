# Associated Equipment

## Purpose And Ownership

An association explicitly links an accessory's original stock issue to a Device's
physical custody period. It does not copy equipment, quantities or recipients,
and matching holder names do not create an association automatically.
[`equipment_associations.py`](../../backend/equipment_associations.py) owns the
read/write operations; [`shared_device_schema.py`](../../backend/shared_device_schema.py)
extends their guards for shared Department custody. The
[database guide](Database.md) describes the retained schema and triggers.

`interface/equipment.js` loads the Associated Equipment tab through
`loadAssociatedEquipment`. Add Equipment reuses Stock's issue controls through
configured callbacks; it does not introduce another stock writer. See
[Device Assignments](Device-Assignments.md) for the underlying custody and
[Direct Handover](Direct-Handover-Decision.md) for reassignment.

## Data And Migration

`device_equipment_associations` references a canonical `device_assignments` row
and a unique original `it_asset_stock_entries` issue. It retains association time,
actor snapshot and unique operation key/hash. Original quantity, outstanding
balance, recipient, business date and specification remain in the stock ledger.
One original issue can be linked to at most one Device custody period.

The migration creates empty explicit links. Startup validates the table, index,
guards and foreign-key integrity rather than adopting incompatible storage.
Schema-29 shared custody permits association with an eligible current Department
relationship, or with the shared custody recipient when issuing new accessories.
It does not create another physical Device or multiply its stock quantity.

Ordinary updates/deletes cannot rewrite association history. Partial returns
reduce the original issue's outstanding quantity; complete returns and write-offs
retain the link. An accessory return does not itself make the accessory Ready.

## Read API And Privacy

`GET /api/equipment/associations?deviceId=<id>` runs through
`Handler.handle_equipment_request` with authenticated, non-cacheable responses
and a consistent read transaction. Exactly one `deviceId` is required.
`read_equipment_associations` checks both Devices Read and IT Assets Read before
looking up the Device or its history. Effective feature/MFA rules apply.

`current` contains outstanding issues linked to open custody; `history` retains
all explicit links, including unresolved accessories on earlier closed periods.
The response includes the original issue details and recorded movements from the
stock ledger. Editors also receive `canAdd`, a versioned holder context and
eligible unlinked `existingIssues`; readers do not receive editing choices.
Private request hashes, Device notes, credentials and unrelated contacts are not
included. Employee My Equipment is a separate restricted projection.

## Atomic Write API

| POST Route | Required Selection Beyond Common Fields | Resulting Operation |
| --- | --- | --- |
| `/api/equipment/issue-and-associate` | `stockItemId`, `version`, `quantity`, `issuedOn`, `note`; optional selected `stockUnitIds` where applicable | Issues Ready stock and links every original issue line in the same transaction. |
| `/api/equipment/associations` | `issueEntryId`, `version` | Links an existing outstanding accessory issue without moving stock. |

Common fields are `operationId`, `deviceId`, `deviceRevision` and
`deviceAssignmentId`. Unknown fields and POST query parameters are rejected.
The HTTP boundary checks JSON/size, session, configured origin and CSRF proof.
`add_associated_equipment` acquires `BEGIN IMMEDIATE`, rechecks session and Devices
Edit plus IT Assets Edit, and checks the operation replay before a new mutation.

A new save requires the current Device revision/open assignment and no active
Device edit reservation. The recipient is derived from custody, rather than
accepted from the request. Staff must be active. Department choices derive from
current custody and eligible non-archived Departments. New shared-custody issues
use `custody_stock_recipient`; the association callback runs before publishing
that movement so the final guarded facts become visible together.

An existing issue must have the submitted version, positive outstanding quantity,
no canonical Device assignment/shared-custody recipient of its own, a matching
Staff or eligible Department holder and no earlier association. An issue for a registered Device cannot be linked as an accessory issue. The new-issue route delegates
stock validation to `issue_stock_in_transaction`, which does not commit the outer
operation. All issue entries, links, movement publication and association audit
commit together or roll back together.

The result contains `deviceId`, `deviceAssignmentId`, `associationIds`,
`issueEntryIds` and `movementId`; the latter is null when linking an existing
issue. Identical completed retries return their original result without another
movement/link/event. A different payload or route conflicts. Current session and
permission checks still apply. A replay confirms the earlier save, rather than
asserting that its equipment is still outstanding.

Invalid input returns 400, denied access 403, a missing original issue 404 and
stale/conflicting selections 409. Successful writes return 200 with `no-store`.

## Outstanding Accessories And Reassignment

<a id="earlier-c-and-partial-d-checkpoints"></a>

`has_outstanding_associated_equipment` checks every former/current custody period
for the Device. Reissue and direct handover cannot rely only on the tab's current
rows: an unresolved historical accessory also blocks them. Actual physical return
of the workstation remains available before accessories are resolved.

Missing or broken issued quantities use the existing Write Off operation with a
positive whole quantity no greater than the outstanding amount, and an attributed
reason/date. This does not invent a physical return or held/Ready increase.
Accessories never follow a reassigned workstation automatically.

## Direct Handover

<a id="direct-handover-checkpoint-d"></a>

`device_handovers.reassign_device` checks preparation, current custody, recipient,
revision-derived version, reservations and all outstanding accessories under its
write lock. A Device-only handover creates no stock movement. Recorded stock custody
also requires IT Assets Edit and transfers the same issued unit through a guarded
outgoing/incoming pair, with no receipt or held/Ready increase. See the
[complete sequence and request contract](Direct-Handover-Decision.md).

## Existing Checks

[Device backend tests](../../tests/devices/test_devices.py) include registration,
reissue and explicit accessory association; the
[Stock browser journey](../../tests/stock/stock-tests.cjs) and
[Device browser journey](../../tests/devices/devices-tests.cjs) cover selected
integrated forms. Static references do not establish passing results or complete
migration, rollback, concurrency or browser coverage. The
[code reference](Function-and-Code-Reference.md) records the test comparison and
its limits.
