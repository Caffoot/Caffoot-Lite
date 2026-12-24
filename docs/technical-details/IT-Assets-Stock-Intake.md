# IT Assets Stock Intake

Receipt and readiness use [stock_intake.py](../../backend/stock_intake.py), the permanent [stock journal](IT-Assets-Foundation.md) and the existing interface module [stock-intake.js](../../interface/stock-intake.js). These operations record what was received and what is ready to issue. They do not create a managed Device record. Everyday procedures are in the [user guide](../how-tos/features-and-instructions/v2.3.4/IT-Assets-Stock-Intake.md).

## Protected Operations

| Route | Access And Result |
| --- | --- |
| `GET /api/it-assets/stock` | IT Assets Read; catalogue, genuine balances, receipts and readiness history |
| `GET /api/it-assets/stock/{id}` | IT Assets Read; item, permitted units, history and current version |
| `POST /api/it-assets/receive` | IT Assets Edit; new item or existing `stockItemId` with matching `configurationKey` |
| `POST /api/it-assets/readiness` | IT Assets Edit; versioned readiness/minimum change |

`Handler.handle_stock_request` in [server.py](../../backend/server.py) performs route dispatch, a 64 KiB body limit and duplicate-key JSON rejection. Session/MFA, same-Origin, cross-site and CSRF protections apply. Read operations use a consistent transaction; writers take `BEGIN IMMEDIATE` and `stock_write_access` rechecks the live session and editing rights after acquiring the lock. The feature gate applies to administrators too.

`stock_operation` validates the exact payload fields and an `operationId` of 16–80 ASCII letters, digits or hyphens. Actor- and operation-scoped stored digests allow identical retries and reject reuse with changed data. Item versions include journal/configuration history and minimum-level audit changes. A stale form must reload.

## Receipt And Readiness

`receive_stock` validates positive whole quantity, receipt date, checks, optional Supplier text and either new specifications or the selected configuration. The date must be a string containing a real calendar date in canonical ISO YYYY-MM-DD format. Invalid or non-canonical values return `Enter a valid Date Received` before the receipt can publish its item, movement or audit facts. Ordinary receipt dates retain their existing business rules. Individually tracked receipts contain exactly one unit with optional serial/tag. All quantities and accumulated totals stay within JavaScript's safe integer range.

The receipt first publishes Awaiting Checks entries. Explicit readiness can append a separate transfer into Ready in the same transaction; Ready cannot exceed the receipt and requires both receipt checks. Original receipt specifications and identifiers are snapshots. Failure rolls back item/unit creation, movements and audit together.

`update_stock_readiness` validates item/version, desired Ready total, checks, reason and nullable `minimumStockLevel`. Individual requests name distinct `readyUnitIds` matching the total. Reversing readiness needs a reason. Device-linked units and returned units awaiting preparation cannot be made Ready by bypassing their dedicated workflow. Changing only the minimum records who made the change; it does not record a stock movement.

## Interface Journey And Projections

IT Assets navigation opens the stock module, which retrieves the protected projection and renders stock cards, tabular inventory, receipt history and forms. Receive Stock builds the payload only on submission; cancellation does not persist it. Success reloads server data. Rejection retains the form and displays the server explanation. `showStockFormFeedback` associates a rejected Date Received message with the visible UK date control, places it inside that field’s wrapper and focuses the control; correcting the field removes its server error. Pending guards and retained operation references prevent duplicate submissions/retries becoming extra receipts.

The module receives the application's existing rights, modal, notification and navigation callbacks through configuration. It clears cached stock when access is denied. Both themes use shared component styles plus [stock.css](../../interface/styles/stock.css).

`project_stock_details` retains complete item totals for authorised stock readers but omits linked Device identities and their individual readiness history without independent Devices Read. [Registration](Device-Stock-Registration-and-Reissue.md), [circulation](IT-Assets-Issue-Return-and-Write-Off.md), [correction](IT-Assets-Correct-Movement.md) and [reporting](IT-Assets-Dashboard.md) are distinct supported operations; intake is not the full stock workflow.

## Static Test References

The consolidated backend and browser scenarios are [test_stock.py](../../tests/stock/test_stock.py) and [stock-tests.cjs](../../tests/stock/stock-tests.cjs). They contain positive and rejected receipt/readiness paths. Their source does not prove execution, external delivery, native-browser acceptance or equivalence to all earlier individual tests. Definition-specific lexical references are recorded separately in [Function Index](Function-Index.md).
