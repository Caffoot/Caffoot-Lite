# IT Assets Dashboard And Stock Reporting

IT Assets reporting in v2.2 was introduced under [issue #396](https://github.com/Caffoot/Caffoot-Lite/issues/396). It extends IT Assets with an Overview tab using the existing application shell, stock cards, controls, tables and light/dark conventions. The separate application-wide Dashboard and stock writers are retained.

`GET /api/it-assets/report?days=30` (or `90`, with an optional recorded `category`) uses the existing authenticated stock request boundary. Reads run within its consistent database transaction. Unknown, repeated or invalid filters are rejected. IT Assets Read and its enabled feature are required, including for administrators. Existing session, MFA and account checks apply.

`backend/stock_reporting.py:read_stock_report` reuses journal-derived item balances and canonical stock projections. It counts registered units once, includes standalone returned Devices and older outstanding assignments, and preserves the difference between current possession and historical movements. Written Off and movement buckets use persisted business dates, inclusive of today and the preceding 29/89 days. Effective corrected quantities replace original quantities in these reports; compensation records are not counted again. Direct handovers change custody without adding physical issues to the movement chart. Counts are returned as decimal text to preserve large totals in JavaScript.

Low Stock applies only to quantity-based items with an explicitly configured minimum, and only when their complete Ready To Issue total is strictly below that minimum. Equality, absent minimums and individual tracking do not warn. Existing View / Update remains the minimum/readiness editor.

## Aggregate And Detail Permissions

In [issue #396](https://github.com/Caffoot/Caffoot-Lite/issues/396), Steve approved showing complete organisation-wide stock totals and Low Stock warnings for individual items to IT Assets readers who do not have Devices Read. It does not permit individual Device records, registered-unit identifiers or a separate Device-only stock breakdown. The reporting response omits classification for those viewers and keeps aggregate cards informational; stock warnings can open authorised catalogue details. Recent Activity uses the permission-filtered movement projection. The existing stock detail projection now omits hidden registered units and their individual readiness history; complete item totals remain accurate.

With Devices Read and its enabled feature, the dashboard provides the three-way classification and navigation to authorised stock, assignment and movement views. Read-only viewers receive no mutation controls. Existing stock forms and write permissions remain authoritative.

## IT Staff Default Compatibility

Schema 20 adds IT Assets Edit to the built-in IT Staff role. Before changing the grant, it captures existing configured policies, including inactive accounts and those awaiting MFA. Where the new inherited grant would change a non-administrator's level, an individual No Access/Read override preserves the prior level; existing overrides are retained. It verifies section access and configured non-administrator permissions before committing. Administrator safeguards remain unchanged. The numbered migration and persisted overrides provide the upgrade record; reinitialisation does not repeat it. No ordinary new account is automatically assigned IT Staff. Fresh databases receive the new built-in default with IT Assets still independently disabled until configured.

## Source And Static Test References

See [stock_reporting.py](../../backend/stock_reporting.py), [stock-intake.js](../../interface/stock-intake.js), [test_stock.py](../../tests/stock/test_stock.py) and [stock-tests.cjs](../../tests/stock/stock-tests.cjs). Their source describes implementation and test assertions; it does not establish a current test result. [Function Index](Function-Index.md) links individual definitions and reference locations.
