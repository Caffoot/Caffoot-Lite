# IT Assets Overview And Low Stock Warnings

You need a laptop for a new starter. One is in stock. Is it ready to issue? Open **IT Assets → Overview** to check how many you hold, how many are ready and how many still need checks.

[Choose a category and period](#choose-a-category-and-reporting-period) · [Check the movements behind a chart](#use-charts-and-open-the-underlying-records) · [Set a Low Stock warning for quantity-based items](#configure-an-optional-minimum-stock-level)

Opening the dashboard leaves stock unchanged. Follow its links to receive, issue, prepare or write off equipment. If the figures do not load, [recover the dashboard](#recover-from-a-failed-load) before treating a missing figure as zero.

![IT Assets Overview with Last 90 Days selected, 45 units held, eight issued and one item below minimum.](screenshots/stock-ninety-days.png)

*After Sarah returns the damaged laptop, IT has one other laptop and two mice Ready. On 24 December, IT receives 50 USB keyboards and issues all eight checked units. That leaves 45 held, including 42 keyboards awaiting checks.*

## Before You Start

- An administrator must enable **IT Assets** under **Settings & Data → Optional Features → Additional Features**.
- Effective **IT Assets Read** is required to view the Overview. **IT Assets Edit** is required for the stock-changing actions reached from it.
- **Devices Read** and the independently enabled **Devices** feature are needed for identifiable Device details and the separate held-stock classification. Stock-changing Device work additionally requires the relevant Edit permissions.
- Receipts, returns and preparation must have been recorded through their appropriate workflows. A Device being unassigned, imported or Retired does not by itself make it held or Ready stock.

The switch and permissions are separate. The built-in **IT Staff** role defaults to IT Assets Edit as well as Devices/IPAM/Racks Edit, but an individual's effective access can differ because of role configuration, explicit overrides or feature switches. Existing access is preserved on upgrade; ordinary new accounts do not automatically gain IT Staff membership or inventory administration. See [Roles And Permissions](Roles-Section-Permissions-and-MFA.md).

## Open And Read The Overview

1. Choose **IT → IT Assets**. **Overview** is the first/default tab. From another stock tab, choose **Overview** to return.
2. Once the stock figures appear (see [Recover From A Failed Load](#recover-from-a-failed-load) if they do not), start with **Physically Held**, **Ready To Issue**, **Awaiting Checks Or Preparation** and **Currently Issued**. These are current-state figures for the selected equipment category.
3. Check **Items Below Minimum** for quantity-based items whose Ready balance is below their own optional threshold.
4. Review **Equipment Distribution**, **Stock Readiness** and, if permitted, **Held Stock Classification** to understand the same stock figures in context.
5. Read **Attention Required**, **Stock Movements** and **Recent Activity** for outstanding checks, Low Stock details and dated activity.

| Figure | How To Interpret It |
| --- | --- |
| **Physically Held** | Ready equipment plus equipment Awaiting Checks or Awaiting Preparation. Issued and written-off quantities are excluded. |
| **Ready To Issue** | Held equipment which has passed its applicable checks and is available for issue. It is part of Physically Held, not an extra quantity. |
| **Awaiting Checks Or Preparation** | Held equipment unavailable for issue until the relevant receipt or return-preparation checks are completed. |
| **Currently Issued** | Equipment still outstanding with its current Staff Member or Department recipient. |
| **Written Off** | Effective write-off quantities within the selected reporting period, not all historical write-offs or current physical stock. |
| **Stock Categories** | Categories represented in the current stock records for the selection. It counts categories, not units. |
| **Items Below Minimum** | The number of qualifying quantity-based stock items, not the number of missing units or a procurement quantity. |

If the cards show 25 Physically Held, 15 Ready and ten Awaiting Checks Or Preparation, there are 25 held units altogether. Adding the Ready and awaiting figures explains the held figure; adding all three would count the same equipment twice.

## Choose A Category And Reporting Period

1. Set **Equipment Category** to the category you want to inspect, or keep **All Categories**.
2. Set **Reporting Period** to **Last 30 Days** or **Last 90 Days**. The date range appears alongside the controls.
3. Review the refreshed selection. The category applies to the stock and activity selection. The period applies to **Stock Movements**, **Recent Activity** and the **Written Off** card.
4. Keep the distinction between current balances and activity over time: changing the period does not turn Physically Held, Ready or Currently Issued into historical snapshots.

The reporting window includes today and the preceding 29 or 89 UTC calendar dates. It uses recorded business dates, rather than the time you opened the page. Movement reports use corrected quantities but keep each movement on its original recorded date. A correction entered today for a receipt from two months ago affects the reporting interval containing that receipt's date. Direct Device reassignment is shown in its custody history; it does not invent a new physical stock receipt or appear as a fresh stock issue in the movement totals.

For example, fictional Harbour View Library currently holds 18 keyboards. A write-off 45 days ago appears in **Last 90 Days** but not **Last 30 Days**. Switching between those periods does not change the current 18 held keyboards. A filter with no qualifying activity can show an empty movement table while current stock remains positive.

## Use Charts And Open The Underlying Records

**Equipment Distribution** compares Physically Held and Currently Issued by category. **Stock Readiness** shows how Ready and awaiting equipment make up Physically Held. Each chart has a corresponding expandable **Data Table** containing exact values; use these tables if the chart colours or shapes are difficult to read. Keyboard users can focus the table summary and open it with Enter or Space.

With the required Devices access:

1. Choose a current-state card or category row to open the corresponding filtered stock or current-assignment view. Check the **Dashboard selection** description for the category and the selected stock state before acting on the results.
2. Choose **View Stock** under an awaiting-checks attention item to inspect the equipment needing work.
3. Choose **View Movement History** under **Stock Movements**, or the **Written Off** card, to inspect permitted history for the selected period.
4. In **Recent Activity**, choose **View Movement** for the exact entry.
5. Read the selection explanation above the destination table. Choose **Clear Dashboard Filters** to return that table to its full existing view. The Overview's own category/period selectors remain separate controls.

**Held Stock Classification**, when permitted, distinguishes **Unregistered Quantity Stock**, **Registered Canonical Devices** and **Individually Tracked IT Assets**. These categories describe how your held equipment is recorded, not extra stock. If you register one of ten desktops, it moves into the registered category but **Physically Held** stays at ten. If you then issue it, **Physically Held** drops to nine. A stock item total can already include its registered units, so do not add the separate Device rows to that total.

![Held Stock Classification, Attention Required and the Stock Movements chart for the last 90 days.](screenshots/stock-movements.png)

*After the eight keyboards leave stock, no keyboards are Ready. The warning still counts one item. Choose View Movement History to check the entries behind the chart.*

![Recent Activity showing six entries with View Movement actions.](screenshots/stock-recent-activity.png)

*The 24 December receipt and issue follow Sarah’s November issue, return and write-off. Choose View Movement beside a row to inspect the entry.*

### Empty Selections And Saving

**No stock categories recorded.**, **No equipment is physically held.** and **No Data For This Selection** describe different parts of the report. **No items below minimum or awaiting checks in this selection.** means no attention rows for that selection; it does not certify that every physical item has been inspected. Use All Categories and both permitted reporting periods when investigating missing activity. The category/period selectors refresh reporting; there is no reporting Save or Cancel and they make no stock changes. A failed load is not a zero-stock result.

![IT Assets Overview before the first receipt, with zero balances and empty charts.](screenshots/stock-empty-overview.png)

*This separate installation has no stock yet. Check the category and reporting period before investigating a missing delivery.*

![Empty attention list, movement report and Recent Activity before the first receipt.](screenshots/stock-empty-activity.png)

*Check Movement History before entering a delivery again.*

## Configure An Optional Minimum Stock Level

The warning compares each quantity-based stock item's own **Ready To Issue** total with its own optional **Minimum Stock Level**. It does not compare the organisation total or Physically Held against one global threshold.

1. With **IT Assets Edit**, open **IT Assets → Stock Inventory**.
2. Find the quantity-based item and choose **View / Update**.
3. In **Update Ready To Issue Quantity**, locate **Minimum Stock Level (Optional)**.
4. Enter a non-negative whole number, or leave the field blank to have no minimum. Keep the readiness quantity unchanged if you are only setting the minimum; a threshold does not make equipment Ready.
5. Choose **Save Readiness Change**.
6. Return to **Overview** and check **Items Below Minimum** and **Attention Required** for the relevant category. Stock Inventory also marks a qualifying item **Low Stock**.

A blank minimum means no warning. Zero is a configured minimum; a valid non-negative Ready balance cannot fall below zero. Individually tracked stock items do not have this quantity-threshold warning.

| Item Setting And Balance | Result |
| --- | --- |
| Minimum 10; Ready 8 | **Low Stock**; this item contributes one to **Items Below Minimum**. |
| Minimum 10; Ready 10 | No warning: equality is sufficient. |
| No minimum; Ready 0 | No Low Stock warning. |
| Minimum 10; Physically Held 16; Ready 8 | **Low Stock**: unchecked or unprepared held equipment cannot satisfy the Ready threshold. |

A warning offers **View / Update** for an editor or **View Details** for a read-only viewer. Use the existing receipt or preparation workflow for the actual stock situation. The warning does not place an order, reserve stock, send equipment to a recipient or automatically confirm checks.

In this dashboard example, Manufacturer shows **Not Recorded** for the USB keyboards received on 24 December. The Aster keyboards issued to Training Operations on 21 December belong to a separate example.

![USB Keyboard details with 50 held, eight ready and a minimum stock level of ten.](screenshots/keyboard-minimum.png)

*Before the issue, eight of the 50 USB keyboards are Ready. Eight is below the minimum of ten, so the item already qualifies for Low Stock.*

![USB Keyboard read-only details with 50 held and eight Ready, followed by the separate written-off AST-LAP-014 row.](screenshots/keyboard-read-only.png)

*The reader sees the same 50 keyboards and eight Ready before issue. The separate laptop row shows one written off. It contributes nothing to the keyboard balance.*

![Stock Inventory filtered to the low-stock keyboard and showing Clear Dashboard Filters.](screenshots/keyboard-filter.png)

*The low-stock filter shows only the keyboards. Before issue the totals above include one laptop and two mice, giving 53 held and 11 Ready. Choose Clear Dashboard Filters to restore the list.*

## Permissions, Complete Totals And Privacy

IT Assets-only viewers receive complete organisation-wide stock totals and correct Low Stock calculations, including registered equipment. Removing Devices Read must not make a genuinely low item appear sufficient or make held stock disappear from an aggregate.

You can see those totals without seeing individual Device names or histories, a count of Devices alone, or the three-part **Held Stock Classification** breakdown. For IT Assets-only viewers, aggregate cards/category displays are informational, while authorised stock-item warnings can still open their stock details. The separate individual Device list is permission-filtered and need not account for every unit included in the complete aggregate.

Read-only access offers no stock-changing controls. Changing a feature switch or permission does not erase records; subsequent requests apply the current access rules. **My Equipment** remains a separate safe personal/shared view, not access to organisation-wide stock reporting.

![IT Assets Read without Devices Read showing all 45 held units and eight issued over the same selection.](screenshots/stock-restricted-totals.png)

*After the issue, the IT Assets reader sees the same 45 held, three Ready and eight issued as the editor. All 42 remaining keyboards need checks.*

![Restricted Held Stock Classification, a Low Stock warning with View Details and the Stock Movements chart.](screenshots/stock-restricted-classification.png)

*The reader can open the keyboard warning but cannot see Held Stock Classification. The 90-day chart includes the same stock movements.*

![Recent Activity showing six entries available to an IT Assets-only viewer.](screenshots/stock-restricted-activity.png)

*This reader can inspect the keyboard and mouse movements. The Device movements stay private. The overall balances and chart still include them.*

## Recover From A Failed Load

If stock or its report cannot be read when you first open IT Assets, **Stock Could Not Be Loaded** appears beneath the Stock tabs instead of the figures or forms. It does not mean you have no equipment. The application waits for you to retry; changing tabs or returning to IT Assets does not start another read while this initial error remains.

1. Read the message. Check your connection and, if access is mentioned, your sign-in and IT Assets permissions.
2. Choose **Reload Stock**, immediately below the message.
3. Wait for the selected tab's figures or form to appear. If the read fails again, the message and **Reload Stock** remain available. Retry when the problem has been resolved.

![IT Assets Overview showing Stock Could Not Be Loaded and Reload Stock beneath the tabs, with no stock figures displayed.](screenshots/stock-initial-load-recovery-desktop-light.png)

*When the stock records cannot be loaded, choose Reload Stock beneath the message to try again. No stock movement is recorded by reloading.*

<!-- Screenshot provenance: application revision aa1f29198999c01f59e96dc4f7daed2b9189eb2e, isolated fictional inventory, Chromium 151.0.7922.34, 1440 × 950 desktop Light Mode, 24 December 2026. A controlled interruption of the initial Stock read produced the actual error and recovery control. -->

A successfully loaded empty selection has ordinary zero figures or an empty-record message. A failed initial read has neither. If an already loaded view cannot refresh, the previous figures may remain visible. Choose **Reload Stock** beneath the error and wait for the current selected tab to refresh before relying on those figures. If the read fails again, you can retry from the same control. If you have just attempted to save a receipt or movement, check its history before submitting it again. Reloading reads data; it does not record or repeat a stock movement.

## Troubleshooting

| What Seems Wrong | What To Check |
| --- | --- |
| Held stock is higher than Ready | The difference is equipment Awaiting Checks Or Preparation. Inspect the backlog and complete only work actually done. |
| A large held balance still shows **Low Stock** | The warning uses this item's Ready total, not all held equipment or another item's availability. |
| No warning appears at the exact minimum | Equality is not Low Stock. Warnings require Ready to be strictly below the configured minimum. |
| **Items Below Minimum** is a small number despite a larger shortage | The indicator counts qualifying items, not units needed. Read each warning's Ready and Minimum figures. |
| Written Off changes when the period changes | It is an activity measure within that period. Current held/Ready/issued cards are snapshots. |
| Recent Activity does not list every movement | It shows up to six recent authorised entries within the selected period and category. Use **Movement History** for the fuller permitted record. |
| Device rows or classification are absent | Check enabled Devices and Devices Read. Complete aggregate stock totals remain available through IT Assets Read. |
| A filtered table omits expected records | Read its dashboard-selection explanation and choose **Clear Dashboard Filters**; also check the Overview category selection. |
| Stock fails to load | Follow [Recover From A Failed Load](#recover-from-a-failed-load). Check your session and effective permissions if needed. |

## Related Guides

[Receive Stock And Stock Inventory](IT-Assets-Stock-Intake.md) · [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md) · [Device Registration And Reissue](Device-Stock-Registration-and-Reissue.md) · [Correct Stock Movement](IT-Assets-Correct-Movement.md).

[← Guide Index](README.md)

[Connected Example: A Laptop From Supplier And Stock To Its Final Write-Off](Connected-Equipment-Journey.md).
