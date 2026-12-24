# IT Assets: Issue, Return And Write Off

[stock_circulation.py](../../backend/stock_circulation.py) implements physical circulation over the immutable [stock journal](IT-Assets-Foundation.md). [stock-intake.js](../../interface/stock-intake.js) supplies the forms, confirmation, summaries and history. All mutations use the stock request boundary, live session/MFA, Origin/CSRF, IT Assets Edit, feature gating and an immediate transaction. Device operations additionally require Devices Edit and respect edit reservations. See the [user instructions](../how-tos/features-and-instructions/v2.3.4/IT-Assets-Issue-Return-and-Write-Off.md) for procedures.

## Issue Equipment

`GET /api/it-assets/recipients` reuses the restricted eligible Staff/Department lookup; it exposes names and IDs, not directory/contact access. `GET /api/it-assets/issues` returns permitted genuine original issues and their outstanding quantities.

`POST /api/it-assets/issue` calls `issue_stock`. Its transaction body, `issue_stock_in_transaction`, is also reused by [associated equipment](Associated-Equipment.md) and does not commit its caller's transaction. A request includes item/version, positive quantity, recipient, issue date and note; individual stock also names each distinct Ready unit. Unregistered Ready balance is authoritative. Awaiting, issued, written-off and Device-linked units cannot be issued through this route. [Device reissue](Device-Stock-Registration-and-Reissue.md) has its own writer.

Entries snapshot the original specifications, recipient and unit identity. Their IDs anchor later partial returns. The closing movement and attributed audit commit together. Actor-scoped operation digests allow identical retries and reject changed requests reusing the reference.

`showStockIssueConfirmation` displays the selected equipment, quantity and actual recipient before `submitStockCirculation` writes. Back To Edit preserves the form and reviewed version. The pending guard prevents simultaneous submission. Editing the payload obtains a fresh operation reference; a lost-response retry retains the original. Rejection preserves entries and reports the server explanation. The existing guarded date conversion in `stock_circulation.py` retains its field-specific messages and action-specific date limits. For direct handover, `showStockFormFeedback` also maps Date Reassigned feedback to its visible date control, preserving the recipient, checks and note until a successful save.

## Return Equipment

`POST /api/it-assets/return` calls `return_stock` and accepts exactly one of `issueEntryId`, `deviceAssignmentId` or `deviceId`.

| Source | Required Facts And Outcome |
| --- | --- |
| Original stock issue | Current version, genuine outstanding quantity and return date no earlier than issue; partial and mixed-condition returns are supported |
| Existing Device assignment | Canonical physical identity, current assignment/version, both independent Edit rights and no conflicting reservation; closes custody with matching stock/audit facts |
| Unassigned physical Device without published stock history | Explicit Boolean `physicalReturnConfirmed: true`, both Edit rights, no current assignment, current version, quantity one, Ready/Written Off zero; records only an actual return into Awaiting Preparation |

Inactive/archived original holders may return their outstanding equipment. The original recipient does not need to qualify for a new issue in order to return outstanding equipment. Return cannot exceed the original outstanding quantity or invent an issue, holder, receipt or second physical unit.

Returned units first enter `awaiting_preparation`. Explicit Ready and damaged dispositions append preparation/write-off facts in the same transaction. Remaining Awaiting quantity is Returned minus Ready minus Written Off. Damaged quantity requires its reason; checks are not inferred from a previous event. Device JSON, operational Status, IP addresses, Rack and Location remain unchanged.

The unassigned Device entry point comes from Device Details and preselects that Device in the existing form. It forces a fresh eligibility read and disables incompatible dispositions. The declaration beside Record Return states the physical-possession confirmation. Opening or cancelling the form sends no confirmation and writes nothing.

## Preparation

`POST /api/it-assets/preparation` calls `prepare_stock`. It moves selected genuine returned quantities/units from Awaiting Preparation to Ready, preserving the physical total and original return. Date, version and type-specific confirmations are checked. Receipt readiness cannot bypass this workflow.

| Category | Required Preparation Before Ready |
| --- | --- |
| Desktop, Laptop, physical Server | Checked Working and Data Wiped / Reset |
| Printer | Cleaned And Checked Working and applicable stored data/credentials cleared |
| Monitor, Keyboard, Mouse, Docking Station | Cleaned And Checked Working; no data-wipe requirement |
| Other categories | Working/condition checks and applicable preparation, including data clearing where needed |

`preparation_requirements` and `preparation_checks` determine the labels and validate `checks.cleanedWorking`/`checks.dataPreparationConfirmed`. The journal records the exact confirmations with actor and dates.

## Write Off

`POST /api/it-assets/write-off` calls `write_off_stock`. It selects exactly one held stock item, original outstanding issue, or canonical physical Device, with version, quantity, recorded state, business date and mandatory reason. Individual identities always have quantity one. Quantity-based outstanding issues may also be written off against their original issue reference.

The writer validates the actual selected balance and cannot process an identity twice or make stock negative. An issued item goes directly to Written Off; no return or Ready period is invented. Device custody closes only with its matching journal and audit. A previously unrecorded physical Device receives a permanent identity link and write-off fact, without a fabricated receipt or held balance. Accessories are not automatically written off.

## Guarded Custody Closure

[assignment_closure.py](../../backend/assignment_closure.py) guards the one-way transition from current to closed custody. Original Device, recipient, assignment date and attribution remain immutable. A matching new stock entry, closing movement reference and attributed audit must accompany the closure; deferred references prevent partial publication. Closed rows cannot reopen or be deleted. Later schema changes support [shared Departments](Device-Assignments.md) without creating several physical units.

Any published stock history blocks ordinary initial allocation, including while IT Assets is disabled. [Reissue](Device-Stock-Registration-and-Reissue.md) and [direct handover](Direct-Handover-Decision.md) preserve their distinct physical/custody meanings.

## Equipment Views And History

`stock_movement_history` projects real receipt, issue, return, preparation, write-off, correction and handover facts. It excludes private request digests and Device-derived facts without independent Devices Read. Direct handover is shown as reassignment, not a physical receipt/return. Original and effective corrected quantities remain distinct.

Staff/Department equipment areas combine independently permitted Devices and stock issues. Department equipment does not include each member's personally assigned equipment. [My Equipment](Device-Assignments.md) resolves the signed-in account's actual active Staff link and returns its restricted personal/shared projection; it does not grant general stock or directory access. Feature-off hides data without deleting it.

[Correct Movement](IT-Assets-Correct-Movement.md) can open from an eligible original issue in Return Equipment. The return draft and unsaved baseline survive cancellation and theme redraw. After a correction, a successful fresh stock read is required before returning. Quantities remain for review; an ineligible issue is cleared rather than silently replaced.

## Static Test References

See [test_stock.py](../../tests/stock/test_stock.py), [stock-tests.cjs](../../tests/stock/stock-tests.cjs), [test_devices.py](../../tests/devices/test_devices.py) and [devices-tests.cjs](../../tests/devices/devices-tests.cjs). They are source references, not current execution results or proof that consolidation preserved every former safeguard. [Function Index](Function-Index.md) lists the individual definitions, calls and lexical test references.
