# IT Assets Dashboard And Stock Reporting

When stock figures look different, check whether you’re comparing the quantity held now with movements over a period. **IT Assets → Overview** reports both. The application-wide Dashboard is separate.

The Overview tab introduced in v2.2 under [issue #396](https://github.com/Caffoot/Caffoot-Lite/issues/396) uses the shared application layout, stock cards, controls, tables and light and dark themes. The existing stock writers remain in place.

`GET /api/it-assets/report?days=30` (or `90`, with an optional recorded `category`) uses the existing authenticated stock request boundary. Reads run within its consistent database transaction. Unknown, repeated or invalid filters are rejected. IT Assets Read and its enabled feature are required, including for administrators. Existing session, MFA and account checks apply.

`backend/stock_reporting.py:read_stock_report` uses balances from the journal and the shared stock records.

- **Current stock** counts registered units once and includes standalone returned Devices and older outstanding assignments.
- **Written Off and movements** use saved business dates. The 30-day period includes today and the previous 29 days. The 90-day period includes today and the previous 89 days.
- **Corrections** replace the original quantities in the report. The report does not count the compensating entries again.
- **Direct handovers** change custody without adding a physical issue to the movement chart.

The API returns counts as decimal text so JavaScript preserves large totals.

Low Stock applies only to quantity-based items with an explicitly configured minimum, and only when their complete Ready To Issue total is strictly below that minimum. Equality, absent minimums and individual tracking do not warn. Existing View / Update remains the minimum/readiness editor.

## Aggregate And Detail Permissions

In [issue #396](https://github.com/Caffoot/Caffoot-Lite/issues/396), Steve approved showing complete organisation-wide stock totals and Low Stock warnings for individual items to IT Assets readers who do not have Devices Read. It does not permit individual Device records, registered-unit identifiers or a separate Device-only stock breakdown. The reporting response omits classification for those viewers and keeps aggregate cards informational; stock warnings can open authorised catalogue details. Recent Activity uses the permission-filtered movement projection. The existing stock detail projection now omits hidden registered units and their individual readiness history; complete item totals remain accurate.

With Devices Read and its enabled feature, the dashboard provides the three-way classification and navigation to authorised stock, assignment and movement views. Read-only viewers receive no mutation controls. Existing stock forms and write permissions remain authoritative.

## IT Staff Default Compatibility

Schema 20 adds IT Assets Edit to the built-in IT Staff role. Before changing the grant, it captures existing configured policies, including inactive accounts and those awaiting MFA. Where the new inherited grant would change a non-administrator's level, an individual No Access/Read override preserves the prior level; existing overrides are retained. It verifies section access and configured non-administrator permissions before committing. Administrator safeguards remain unchanged. The numbered migration and persisted overrides provide the upgrade record; reinitialisation does not repeat it. No ordinary new account is automatically assigned IT Staff. Fresh databases receive the new built-in default with IT Assets still independently disabled until configured.

## Source And Static Test References

See [stock_reporting.py](../../backend/stock_reporting.py), [stock-intake.js](../../interface/stock-intake.js), [test_stock.py](../../tests/stock/test_stock.py) and [stock-tests.cjs](../../tests/stock/stock-tests.cjs). Their source describes implementation and test assertions; it does not establish a current test result. [Function Index](Function-Index.md) links individual definitions and reference locations.
