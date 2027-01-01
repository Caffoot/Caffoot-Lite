# Direct Device Handover

## Purpose

A direct handover changes the holder of an assigned physical Device after
explicit preparation. It does not claim that the Device returned to a storeroom
or became held stock. The implementation is
[`device_handovers.reassign_device`](../../backend/device_handovers.py), reached
through the existing Equipment HTTP handler and Reassign Device controls.

## Approved Placement And Sequence

| Step | Current Interaction And Effect |
| --- | --- |
| Resolve accessories | Associated Equipment uses Return Equipment for real returns or Write Off for missing/broken issued quantities. Each completed action remains a permanent fact. |
| Open reassignment | Reassign Device in Device Details → Assigned To reuses the reissue form, fixed to the selected canonical Device. The old holder remains until save succeeds. |
| Choose recipient | Choose an eligible Staff Member or the applicable Departments, enter a date and add an optional note. An eligible Workstation PC (stored as `Desktop`), Laptop or Printer can have several Departments as equal holders. |
| Confirm preparation | Applicable working/data-preparation checks start unchecked. Confirm Ready And Reassign supplies explicit preparation confirmation and saves. |
| Save | The server checks current authority, version, reservation, custody, recipient and accessories, then commits history and any stock custody transfer together. Failure retains the old holder. |

Earlier completed accessory returns/write-offs remain true if the later Device
save fails. Accessories are not transferred automatically. Genuine physical
return → preparation → reissue remains a separate available journey.

## Implemented Technical Contract

`POST /api/equipment/reassign` requires `operationId`, `deviceId`, `version`,
`recipientKind`, `handedOverOn`, `checks`, `readyConfirmed` and `note`, plus either
`recipientId` or `departmentIds` as required by `shared_devices.device_recipient`.
Department lists require `recipientKind: department` and cannot also supply a
single recipient ID. Unknown fields and query parameters are rejected.
`read_assignments` supplies `handoverContext` only where eligible; it includes
preparation and version information without hidden stock details.

The HTTP boundary checks session, origin, CSRF proof, bounded JSON and permitted
route. Within `BEGIN IMMEDIATE`, the writer checks the live session, Devices Edit
and feature, reservation, current physical custody and opaque version. Published
stock provenance additionally requires IT Assets Edit. All associated outstanding
issues, including earlier custody periods, must be resolved.

The new recipient must be eligible and different from the current Staff/Department
selection. The outgoing Staff Member may be inactive. The handover date cannot
precede the custody's issue date or lie in the future. Explicit Ready confirmation
and every applicable preparation check are required. Shared Department selection
is limited to eligible physical Desktop, Laptop and Printer records.

The attributed Device audit retains old/new assignment IDs, recipient selection,
dates, checks, confirmation and note. The old assignment's one-way closure
references that immutable audit and its successor. If the Device has no stock
history, no stock entry is created. Otherwise, the existing ledger discharges the
original issue and issues the same unit to the successor custody, preserving an
issued balance of one. The movement projection presents Reassigned, Issued →
Issued. Device properties, IPAM and rack placement do not change through this
operation.

All assignment, audit and stock facts commit together. Identical completed retries
return the original result; conflicting operation values or stale versions are
rejected. Ordinary return/write-off guards remain separate. Their database
relationships are documented in [Database](Database.md); explicit accessory links
are documented in [Associated Equipment](Associated-Equipment.md).

## Existing Checks

The [Device tests](../../tests/devices/test_devices.py) cover a selected shared
custody/handover journey, and [Stock tests](../../tests/stock/test_stock.py) cover
related movement rules. Their source is not proof of concurrent execution,
rollback injection, browser acceptance or passing results. See the
[code reference](Function-and-Code-Reference.md) for the static test comparison.
