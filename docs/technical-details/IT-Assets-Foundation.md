# IT Assets Data Model

IT Assets records physical stock separately from the canonical Device inventory. Importing, creating or assigning a Device does not record it as physically held stock. See [Database](Database.md) for the complete schema and migration mechanism, [Stock Intake](IT-Assets-Stock-Intake.md) for receipts and [Circulation](IT-Assets-Issue-Return-and-Write-Off.md) for subsequent movements.

## Tables And Identity

[stock_schema.py](../../backend/stock_schema.py) defines the four journal tables and their integrity guards.

| Table | Responsibility |
| --- | --- |
| `it_asset_stock_items` | Catalogue identity, quantity/individual tracking, category, Manufacturer, Model, shared specifications and optional minimum |
| `it_asset_stock_units` | Permanent individual identity; optionally links exactly one canonical Device |
| `it_asset_stock_movements` | Published movement header: kind, business date, actor snapshot, receipt Supplier, operation result and correction references |
| `it_asset_stock_entries` | Whole-unit transfers between states, with original issue, recipient, specification and custody references |

An individual entry always has quantity one. Optional serial numbers and tags are descriptive values, not identity keys. A Device-linked unit reads identifiers from the canonical Device. Its identity cannot be rebound or deleted. Quantity stock remains interchangeable: the application does not invent a particular receipt Supplier for a subsequently returned quantity.

Tracking mode becomes fixed when movements or linked custody exist. Non-Device individual units also prevent changing an unused item to quantity tracking. Category is protected once units or entries exist. Updating stock specifications does not rewrite Device identity or configuration.

<a id="shared-computer-specifications"></a>

## Computer Specifications (Optional)

The [receipt form](../../interface/stock-intake.js) uses this heading for values common to every computer in the stock item. The [receipt example](../how-tos/features-and-instructions/v2.3.4/IT-Assets-Stock-Intake.md#record-the-first-receipt) shows where to enter them.

`stock_specifications` in [stock_intake.py](../../backend/stock_intake.py) accepts optional `processor`, paired positive `memory`/`memoryUnit` (MB, GB, TB), paired positive `storage`/`storageUnit` (GB, TB, PB), and stock-only `storageMedium`. These fields apply to Desktop, Laptop and physical Server stock. Other categories require an empty shared-specification object. Unknown/duplicate keys and incomplete pairs are rejected.

Manufacturer and Model remain separate. Names, serial numbers, hostnames, addresses, locations and recipients are not shared batch specifications. [Device registration](Device-Stock-Registration-and-Reissue.md) maps `storageMedium` to the Device editor's `storageType` and reuses normal Device validation.

## Permanent History And Quantity Corrections

Writers take an immediate transaction, recheck live access and insert entries before their closing movement header. Deferred foreign keys prevent unfinished publication from committing. The header checks the entry set; closed entries and movements cannot be changed, removed, replaced or extended. SQL guards protect integrity, while session and permission checks belong to the application writer.

States are `awaiting_checks`, `awaiting_preparation`, `ready`, `issued` and `written_off`. Physically Held is the sum of the first three. Registration transfers one unregistered Ready quantity into one linked Ready Device unit without changing the physical total. Direct handover transfers custody while remaining Issued.

[Correct Movement](IT-Assets-Correct-Movement.md) appends a compensating entry and a `corrected` header referencing the original entry. The previous quantity must equal its latest effective quantity. Replay checks every later publication, not just the final balance. Original facts and actor/recipient snapshots remain intact. Actor attribution does not depend on an account foreign key, so account removal cannot erase it.

## Specification Corrections

The database also supports `specification_corrected` metadata headers with no stock entries or quantities. Exact before/after objects, item identity, reason, actor and dates form an advancing correction chain. A trigger checks that the before object matches and applies the new specifications atomically. Stale/no-op changes and direct historical rewrites are refused. Unused items can have ordinary specification edits.

This storage contract has no general specification-correction screen or HTTP writer. It must not be confused with the implemented quantity-correction API.

## Minimum Stock Level

Only quantity-tracked items may have a nullable whole-number minimum from zero to 9,007,199,254,740,991. Null means unconfigured; zero is configured. [Reporting](IT-Assets-Dashboard.md) warns only when complete Ready To Issue stock is strictly below the configured minimum. Equality does not warn.

## Feature And Permission Integration

IT Assets is independently default-off on fresh installations. `can_access` combines its enabled feature with effective IT Assets Read/Edit, including for administrators. Enabling it grants no rights and changes no MFA policy. Staff Members and Departments remain core; Devices has its own gate and rights. Catalogue aggregates can be complete while individual Device identities remain hidden.

Schema migration and restart validation reject unexpected definitions, missing guards and broken references instead of silently adopting them. Existing feature choices are preserved through the numbered migrations; Suppliers and Equipment Lifecycle are available current features, not permanently disabled placeholders. Older code rejects a newer schema rather than attempting a destructive downgrade.

## Source And Static Test References

See [Function Index](Function-Index.md) for individual definitions and callers, `tests/stock/test_stock.py` for current consolidated stock scenarios and `tests/release/test_schema.py` for retained migration scenarios. Source inspection establishes their assertions, not a passing result or exhaustive guard coverage.
