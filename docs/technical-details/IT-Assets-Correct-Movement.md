# IT Assets: Correct Stock Movement

Correct Movement preserves quantity and permanent-history safeguards in Caffoot Lite v2.3.3. Use the [current user guide](../how-tos/features-and-instructions/v2.3.3/IT-Assets-Correct-Movement.md) for procedures and the [v2.2 release acceptance record](../historical/development-handovers/v2.2.md) for the earlier verification limits. The implementation is in [stock_corrections.py](../../backend/stock_corrections.py).

## Presentation And Shared Controls

Movement History in [stock-intake.js](../../interface/stock-intake.js) opens the existing correction form with shared stock cards, Staff form proportions, inputs, tables and scoped [stock.css](../../interface/styles/stock.css). Permission filtering offers it only with IT Assets Edit; Device-linked operations require their independent rights. Theme redraws preserve the draft and original unsaved baseline.

## Correct An Original Issue From Return Equipment

The [16 November decision](https://github.com/Caffoot/Caffoot-Lite/issues/352#issuecomment-6913521817)
adds **Correct Movement** beside the selected original issue in Return Equipment.
The action uses the existing correction context, form, preview and save routes.
It is offered only for a recorded stock issue which the server marks correctable;
unassigned physical returns and legacy assignments without an issue entry have no
original stock quantity to correct. Device-linked permissions remain independent.

The browser retains the actual Return Equipment form, including its initial
unsaved-change snapshot, while correction is open and during theme redraws.
Cancel and Escape restore it; leaving both forms protects each set of unsaved
changes. Failed context requests, blocked previews and rejected saves retain
entered information. Successful correction reloads the server stock projection
before a return can be submitted. A failed reload blocks both return submission
and correction reopening until **Reload Stock** succeeds.

The selected original issue remains selected when eligible, with its latest
outstanding quantity and server version. Entered quantities are preserved for
review rather than silently reduced. If the original issue becomes ineligible,
the selection is cleared with an explanation; another eligible issue must be
explicitly selected. The existing atomic return writer still checks its version,
outstanding quantity and applicable checks on every submission.

Published v2.2 also includes the final Issue Equipment confirmation required by the same decision from Steve. It shows equipment identity, quantity and recipient, with **Back To Edit** before saving. See the [issue instructions](../how-tos/features-and-instructions/v2.2/IT-Assets-Issue-Return-and-Write-Off.md#issue-equipment).

## Permanent Journal Contract

The v2.2.2 release used schema 32. Caffoot Lite v2.3.3 retains this journal
contract remains unchanged under [schema 38](Database.md#device-edit-reservation-ownership--schema-38). The existing
`it_asset_stock_movements` and `it_asset_stock_entries` tables retain their
reserved `corrected`, `corrects_entry_id`, `previous_quantity` and
`corrected_quantity` contract and all immutable-history triggers.

One correction targets one original closed entry in a Received, Issued, Returned
or Written Off movement. A multi-entry movement is displayed and selected by
both movement and entry reference; its entries are never silently combined.
Repeated corrections always link the original entry. Previous Quantity is the
latest effective quantity; Original Quantity remains the immutable recorded fact.
Quantities must be positive whole numbers within JavaScript's safe integer range,
matching the reviewed functional preview. A fixed individual unit cannot change
from one to another quantity or become anonymous stock. No correction creates or
removes a canonical Device, individual unit, receipt, return or assignment.

The original entry's exact specification snapshot, stock subject, recipient,
original issue reference and assignment reference are copied to the single
compensating entry. An increase repeats its direction; a decrease reverses it.
The original movement's date, actor and purchasing Supplier remain untouched.
The correction header records its own authenticated actor, date, reason and
before/after quantities. Its audit and compensating entry commit together.

## Protected API

| Route | Contract |
| --- | --- |
| `GET /api/it-assets/corrections/<entryId>` | Edit-only correction context, original/effective quantities, original actor/date/Supplier/recipient, current balances, version and attributed correction history |
| `POST /api/it-assets/corrections/preview` | Exact fields `entryId`, `version`, `correctedQuantity`, `reason`; returns `allowed`, explanatory `message`, `before`, `after` and version; performs no writes |
| `POST /api/it-assets/corrections` | Same fields plus `operationId`; revalidates under `BEGIN IMMEDIATE`, appends the correction and returns its reference and calculated balances |

All routes use existing session/MFA, feature and effective permission checks.
POST also uses the existing same-Origin, cross-site rejection, CSRF, strict JSON
and request size protections. Read-only users retain permitted Movement History,
including original/effective values and corrections, without a correction form
or write access. Disabled IT Assets and No Access deny every correction route.
Device-linked entries and original issues explicitly associated with a Device
require independently enabled Devices and Devices Edit, including on retries.
Device edit reservations are respected. Stock-only quantity corrections remain
available without Devices access.

Identical actor-scoped operation retries return the original result. Reuse with
a changed payload fails with 409. The version deliberately covers the complete
stock publication head, Device revisions, canonical assignments and explicit
associations: intervening changes require reload and a fresh preview, including
concurrent corrections. A retry still rechecks current rights before returning.

## Replay And Assignment Safeguards

Preview reads one SQLite snapshot and rolls it back without inserting pending
entries, audit, operation identifiers or temporary stock. Save repeats the same
calculation inside its write transaction; preview success alone is insufficient.

Replay uses the latest effective quantity of each original entry, applies the
proposed quantity at the original publication position, and preserves every
later entry. Publication order is authoritative even for backdated event dates.
All entries within a movement are checked together, including the two canonical
custody entries of a direct handover. Readiness, preparation, registration,
partial returns, original issue balances, write-offs and unit identity counts
must remain valid at every step, not only at the final total.

An ended Device assignment cannot gain outstanding associated accessories through
correction of its original issue or return. Existing accessory resolution and
handover records remain intact. The database independently checks compensating
entry shape, stale previous quantities, original issue references, live balances
and chronological replay when the correction header is published.

The preview shows Physically Held, Ready To Issue, Awaiting Checks (including
preparation), Awaiting Preparation separately, Currently Issued, Written Off and
the original issue's outstanding balance where applicable. Catalogue totals
include its registered held Devices exactly once. Current stock and assignment
views continue to sum real journal entries; history exposes original and effective
quantities separately and correction records show previous → corrected values.

## Static Test References

Current consolidated scenarios are in [test_stock.py](../../tests/stock/test_stock.py) and [stock-tests.cjs](../../tests/stock/stock-tests.cjs). Earlier individual tests remain at the published main revision. Source inspection does not establish a passing result or complete equivalence after consolidation. See [Function And Code Reference](Function-and-Code-Reference.md) for the static comparison boundary.
