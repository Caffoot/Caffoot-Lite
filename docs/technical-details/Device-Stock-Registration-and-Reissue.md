# Device Stock Registration And Reissue

> **Current release: v2.2.1.** The database remains at schema 32. Other schema numbers below describe earlier changes to the database. See [Development Status](../development-guide/Development-Status.md) for current work and the [v2.2.1 user guides](../how-tos/features-and-instructions/v2.2.1/README.md) for everyday procedures.


## Preflight And Approved Approach

The published v2.2 implementation preserves the transaction, validation and interface contracts below. Earlier branch planning and verification counts remain in [Git history](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-guide/Device-Stock-Registration-and-Reissue.md).
The [Ubiquiti amendment](https://github.com/Caffoot/Caffoot-Lite/issues/352#issuecomment-6909396062)
applies to both UPS and PDU suggestions.

| Existing Entry Point | Transaction, Validation And Controls To Preserve |
| --- | --- |
| `backend/server.py` Device create/edit routes | Existing session, MFA, Origin and CSRF authentication; direct creation needs Devices Edit only, with independent IPAM/Racks checks where applicable |
| `backend/device_saves.py:create_device` | Owns `BEGIN IMMEDIATE`, commit and rollback; prepares rack/address fields, checks Device ID, validates normalised/live inventory and rack conflicts, inserts canonical Device, IPAM allocation and attributed audit |
| `backend/device_saves.py:save_reserved_device` | Requires original revision and unexpired actor-owned reservation; rechecks effective permissions, restricts section-specific writes and preserves related guests |
| `backend/stock_intake.py` | `stock_write_access` checks live session and IT Assets Edit; `stock_item` derives actual quantity and unit balances from closed journal entries; version/digest and operation replay protect stale/repeated writes |
| `backend/stock_schema.py` | Existing `registered` header closes exactly two entries: one quantity Ready out and one linked Device unit Ready in, on the same item; identity/source permanence, deferred references, non-negative balances and immutable history remain intact |
| `backend/device_assignments.py:assign_devices` | Owns immediate transaction; initial allocation rejects any assignment or stock history. Keep this rule. Restricted recipient lookup returns eligible names/IDs only |
| `backend/assignment_closure.py` | Schema 17 permits only one-way audited closure against a matching new return/write-off. Original assignments and unique current-holder constraint remain intact |
| `backend/stock_circulation.py` | Existing physical return/preparation establishes genuine held/Ready states. Reuse recipient, Device edit-reservation, movement, snapshot and audit helpers; never infer possession from operational Status |
| `interface/application.js` | `openDeviceModal`, `captureDeviceFormDraft`, `captureDeviceDetailFieldValues`, existing submit handler and central `saveDevice` bridge own approved Add/Edit validation, five tabs, rack/IPAM controls and draft preservation |
| `interface/stock-intake.js` | Existing stock cards/forms, inventory detail actions, registered Device views, recipient picker and movement history supply source selection and reissue patterns |
| `interface/equipment.js`, `interface/screens/device-details.html` | Existing Assigned To tab, Staff/Department relationships and employee-safe My Equipment use canonical assignments; no second assignment store |

## Implemented Technical Boundaries

<a id="planned-technical-boundaries"></a>

The Device creation transaction body is shared through a helper that
requires an active transaction and never commits. Direct creation retains its
public transaction-owning wrapper. Stock registration calls the helper under its
own immediate transaction, then links one stock unit and appends one registered
movement plus audit. Failure rolls back Device, IPAM, stock and audit together.
Compatible selection is quantity-tracked Desktop, Laptop or physical Server with
positive **unregistered Ready** balance. Shared prefill excludes name, serial,
network, location, rack and assignment. Save revalidates compatibility and balance.

Reissue is a separate session-verified operation requiring Devices Edit and IT
Assets Edit. It checks actual unit Ready/held balance, canonical physical identity,
current assignment, revision/history version and edit reservations under the write
lock, inserts a new permanent assignment and matching issue movement atomically.
It preserves Device configuration and operational Status. Identical operation
retries return their saved result; changed/stale requests fail without mutation.

Hardware additions use optional `typeDetails` data in the existing JSON Device
record, without a migration or another database. Storage Type is separate from
capacity/unit. Physical Server Boot Storage and pool/VDEV records are optional;
an existing boot pool is referenced once. Legacy RAID Type, drive count and
Storage Size/Unit remain independently entered historical fields: no automatic
calculation, overwrite or reinterpretation. The preview's unresolved relationship
does not require a new relationship to deliver these independent documentation
fields. Any need to alter that boundary must return to the owner.

## Interface Authority

The current accepted v2.1 editor and Details layout, shared styles and navigation
remain authoritative. The pinned source is
`c26db4a56bbc30f95b56201e81a7a76d13c6037b:future-design/approved/devices-details-forms-batch-04.html`,
indexed in [Approved HTML Integration](https://github.com/Caffoot/Caffoot-Lite/blob/e1e474b4f971abf940ba6a016680c77a9c04a1a6/docs/development-guide/Approved-HTML-Integration.md).
The functional equipment journey and Server storage previews are read from
[the preserved functional previews](https://github.com/Caffoot/Caffoot-Lite/tree/159424b56bb770ea6ab260764c4e9357d9c8667c/future-design/stage-3-previews/).
They supply behaviour only; no demo shell, example data or replacement style is
to be copied. New controls must use existing local patterns, Title Case,
keyboard access, responsive layout and both themes.

## Checkpoints And Verification

Use the [testing guide](../standards/Testing-and-Maintenance.md) for proportionate checks of registration, reissue, permissions, stock and hardware. Accepted release limits are recorded in [Development Status](../development-guide/Development-Status.md); historical batch results do not approve a future change.

## Registration Backend Checkpoint

The normal Device creation body now has a transaction-requiring, non-committing
helper; direct creation keeps its transaction-owning wrapper. Protected
`GET /api/it-assets/device-sources` and `POST /api/it-assets/register-device` reuse
stock request parsing, effective permissions, session/MFA, Origin and CSRF checks.
Registration rechecks the source/version/Ready balance and unique canonical name,
ID and optional supplied serial under the lock. The existing journal publishes
the matching two-entry transfer. Identical actor-scoped retries return the saved
result; changed requests cannot reuse a reference. Schema 16/17 are unchanged.

## Existing Add Device Integration Checkpoint

Brand New — Get From Stock is an optional control inside the existing General
card of Add Device. It loads only the protected compatible-source projection and
prefills common fields. The existing five-tab editor and save validation remain.
A matching authorised Stock Item Details action opens that same editor. Source
selection, cancellation and editing fields do not write anything. A stale-source
failure remains inline beside the stock control. Direct creation remains available.

## Separate Reissue Checkpoint

The protected `reissue-devices` read and `reissue-device` write require both
independent Edit rights. Eligibility comes from the genuine Ready unit journal,
never operational Status or absence of assignment alone. A new assignment and
immutable issue movement commit together, with operation replay, revision/history
version, live recipient, session and Device edit-reservation checks. Initial
allocation and Schema 17 closure guards are unchanged. Device configuration is
not written. Staff/Department and employee views reuse the canonical relationship.

The existing IT Assets tabs, registered Device actions and Device Assigned To
area open Reissue Existing Device using established stock form and restricted
recipient picker patterns. Read-only or single-section editors receive no choices.

## Optional Hardware Checkpoint

Storage Type lives in `typeDetails.storageType` for physical Desktop, Laptop and
Server; blank and historic/custom media remain selectable. Physical Servers have
optional `bootStorage` and `zfsPools` with pool/VDEV identities. Ordinary boot drives
need no ZFS record. A boot pool stores only its source and existing pool reference,
without a second drive description. Newly changed details validate positive
capacities/counts, unique named pools, constituent VDEVs and the accepted layout
minimums. Unchanged historic details remain valid. Legacy RAID choices, Storage
Size/Unit and drive count are independent and never recalculated.

The existing Hardware tab receives these optional controls and Device Details
shows the recorded descriptions using its existing rows. UPS/PDU additions are
empty-model manufacturer suggestions only, including Ubiquiti in both lists;
existing custom catalogue and seed-preference mechanisms remain authoritative.
No data migration, stock schema, permission or Device Status change is needed.

## Documentation And Final Source Checkpoint

The [user guide](../how-tos/features-and-instructions/v2.2/Device-Stock-Registration-and-Reissue.md)
explains both entry points, direct Add versus receipt/registration/reissue,
preparation, independent permissions, optional hardware and the ten-computer
example. Previous version instructions and screenshots remain intact.

Final review clears cached stock after access refresh and hides stock controls
when the independent Edit rights disappear. A selected registration cannot fall
back to direct creation if access is lost. Additional tests cover both independent
registration grants and Laptop/physical Server registration without IPAM/Racks.
Historical source/capture results remain in the [original report](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-handovers/evidence/device-stock-registration/Report.md).

A final compatibility check also covers a stock batch whose Device Type has been
removed from the current editor catalogue. Selection now reports the incompatibility
inline, with no Device/stock mutation or browser error. The complete real-browser
registration/reissue flow passed with that additional check. This is a validation
message within the existing control, not another registration form or route.
