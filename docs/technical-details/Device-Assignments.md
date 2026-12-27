# Device Assignments

## Custody And Identity

[`device_assignments.py`](../../backend/device_assignments.py) records who first
receives equipment and returns only the information each account is allowed to
see. One `device_assignments` row represents one period of physical custody. A
partial unique index permits one open period per Device. A period belongs to one Staff Member or to one or more equal Departments;
[`shared_devices.py`](../../backend/shared_devices.py) retains the Department
relationships and their attributed addition/removal history. No Device copy or
second JSON assignment list is created.

The API stores **Workstation PC** as `Desktop`. Use the stored value when checking assignment requests.

Initial allocation records an eligible existing Device's holder; it does not
assert a stock receipt or Ready state. It accepts only active physical Desktop,
Laptop or Printer records without an earlier assignment or saved stock history.
Virtual machines, inactive/retired records, stale revisions and active edit
reservations are rejected. `assign_devices` rechecks the live session and Devices
Edit after acquiring its write lock and validates every selected Device before
committing any custody or audit event. A request contains 1–100 distinct Devices.

Original recipient/actor snapshots remain in history; current labels follow saved
Staff/Department names. Ordinary deletion and import protect durable Device and
recipient references. Clean Start is a separate operation that clears operational
dependencies together. Archiving a Department, marking Staff Left Company or
removing a login does not erase equipment history.

## Protecting Device Type And Identity

`device_saves._validate_device_identity_change` checks all recorded assignments
and stock-unit links, even with IT Assets disabled. Ordinary reserved edits cannot
replace the Device's type or physical/virtual identity when those relationships
exist. Related guest edits use the same check. Rejection leaves the transaction
unchanged and uses a fixed explanation without hidden relationship details.
Other permitted fields retain their own validation. The managed Device Type
catalogue has a separate rename/delete operation and must not be confused with
changing one Device's identity.

## API

Responses use the authenticated Equipment handler and `no-store`. Modifying
requests require configured origin, session-bound CSRF proof and current session;
the domain writer rechecks the relevant rights under its write lock.

| Endpoint | Responsibility And Access |
| --- | --- |
| `GET /api/equipment/recipients` | Devices Edit; bounded eligible Staff/Department names and IDs, not contact/account details. |
| `GET /api/equipment/available-devices` | Devices Edit; eligible canonical IDs, names, types and revisions. Pagination counts eligible matches after dependency checks. |
| `GET /api/equipment/assignments` | Exactly one of `deviceId`, `staffId`, `departmentId`. A Device subject requires Devices Read; Staff/Department equipment projections can expose independently authorised IT Asset facts without Device details. |
| `POST /api/equipment/assignments` | Devices Edit; `recipientKind`, either `recipientId` or `departmentIds`, and `devices: [{id, revision}]`. |
| `POST /api/equipment/manage-departments` | Devices Edit; exact `deviceId`, `assignmentId`, `revision`, `departmentIds`. Changes current eligible Department custody, records added/removed relationships and advances Device revision. |
| `POST /api/equipment/reassign` | Checked direct handover with its own version/preparation contract; recorded stock additionally requires IT Assets Edit. |
| `GET /api/my-equipment` | The signed-in account's current active Staff link and Department; no client-selected identity or general inventory grant. |

`read_assignments` returns current custody and history, plus editing context only
where permitted. Stock closures and movement details require the corresponding
IT Assets rights; Device-linked facts stay hidden without Devices access.
Reissue eligibility also checks unresolved accessories across historical custody.

`manage_departments` requires an eligible physical Desktop/Laptop/Printer already
in Department custody, the current revision/assignment and no edit reservation.
It keeps at least one Department, permits retained archived links but rejects new
archived selections, and records additions before removals under one transaction.
It changes relationships within the existing period, rather than creating another
physical issue.

## My Equipment

`my_equipment` derives its subject from the authenticated account's active Staff
record. Device fields are limited to identity/name/type, manufacturer/model,
assignment date, equipment kind, serial number, operating-system label and the
employee software catalogue projection. They omit IP/rack configuration, private
notes, other holders, history and administration controls. IT Assets supplies safe
outstanding accessory quantities using original specifications. Each feature
independently gates its equipment; with both off the two result arrays are empty.
Current membership changes apply on the next request without moving equipment.

[`interface/equipment.js`](../../interface/equipment.js) provides
`loadDeviceEquipment`, `showAssignmentDialog`/`saveAssignment`,
`renderMyEquipment`/`loadMyEquipment` and the shared Department picker. The host
application configures CSRF, permissions, dialogue, notification and navigation
callbacks. Staff/Department screens reuse the equipment module rather than
keeping separate custody records.

## Connected Journeys And Existing Checks

[Stock circulation](IT-Assets-Issue-Return-and-Write-Off.md),
[registration/reissue](Device-Stock-Registration-and-Reissue.md),
[associated accessories](Associated-Equipment.md),
[direct handover](Direct-Handover-Decision.md) and
[Service Desk](Service-Desk-Foundation.md) all refer to canonical Device custody.
They retain independent access and transaction boundaries.

[Device backend tests](../../tests/devices/test_devices.py),
[Department tests](../../tests/departments/test_departments.py) and the
[Device browser journey](../../tests/devices/devices-tests.cjs) contain selected
custody/privacy checks. This source map does not establish passing results or
complete coverage. The [code reference](Function-and-Code-Reference.md) compares
retained checks with published-main tests.
