# Equipment Lifecycle

Is a laptop still under warranty? [Check its dates](#review-or-update-a-device) before arranging a repair. To plan replacements across your equipment, [open the IT Dashboard](#use-the-it-dashboard).

**Equipment Lifecycle** uses existing physical Device records. The dates stay with each Device through moves, returns and reissues. A date or warning does not change the Device status, rack placement or IP allocations. Use the usual controls for those changes.

## Who Can Use Equipment Lifecycle

- An **Administrator** with the required MFA verification can turn on **Equipment Lifecycle** and save **Lifecycle Settings**. Equipment Lifecycle starts switched off.
- With both **Devices** and **Equipment Lifecycle** enabled, **Devices Read** allows you to see dates on Device Details and use **IT → Lifecycle** on the IT Dashboard. Effective access includes any individual account overrides.
- With **Devices Edit**, you can enter or correct **Purchase Date**, **Original In Service Date** and **Warranty Expiry**. The **Planned Replacement Date** override and **Use Calculated Date** also require Administrator access.
- Ordinary stock issue requires **IT Assets Edit**. Registering or reissuing a Device, or issuing stock and associating it with a Device, also requires **Devices Edit**. The automatic first-service record for a Device uses those permissions even when Equipment Lifecycle is switched off. Ordinary staff can use their permitted [My Equipment](Device-Assignments-and-My-Equipment.md) view.

Use an existing physical Device. Standalone quantity/individually tracked IT Asset accessories do not have these per-Device lifecycle date fields. Virtual Machines have no equipment dates or lifespan settings. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md) for help locating your effective permissions.

## UK Date Format

Enter dates as **DD/MM/YYYY**, such as **15/03/2023** for 15 March 2023. The calendar button uses the same UK order. Enter a complete valid day, month and four-digit year; 29 February is accepted only in leap years. **Purchase Date** and **Original In Service Date** cannot be in the future. For keyboard and calendar navigation, see [UK Date Entry And Calendar Controls](README.md#uk-date-entry-and-calendar-controls).

## Understand The Four Dates

| Field | What To Enter Or Expect |
| --- | --- |
| **Purchase Date** | The date your organisation bought the equipment, if known. |
| **Original In Service Date** | The date this physical asset first entered service. Enter known historical dates or dates for infrastructure commissioned outside the stock issue workflow. Correct an incorrect entry when you have evidence. |
| **Warranty Expiry** | The confirmed expiry date. You can record an expired warranty. Caffoot Lite offers a date 12 calendar months after Purchase Date when Warranty Expiry is blank. Select **Use Suggestion** to accept it. |
| **Planned Replacement Date** | The service date plus the Device Type's lifespan. If the service date is blank, Caffoot Lite uses Purchase Date plus that lifespan. The calculated date is blank when both starting dates are missing or the lifespan is blank. An administrator can set a fixed override, including a date already passed. |

All four dates are optional. Enter a valid calendar date. Purchase Date and Original In Service Date must be the current date or earlier, using the application's UTC calendar date. For second-hand equipment the service date may precede Purchase Date. If a warranty suggestion or replacement calculation starts on 29 February and the result year is not a leap year, the result is 28 February.

**Example.** Your organisation buys a second-hand desktop on 15 March 2024. A commissioning record confirms it first entered service on 29 February 2024. Enter both dates. With the three-year Workstation PC lifespan, the calculated replacement date is 28 February 2027.

## Review Or Update A Device

1. Open **IT → Devices → Device Inventory** and open the relevant Device Details. You can also open the Device from a Lifecycle Dashboard result.
2. Select **Hardware**. In **Hardware & Lifecycle**, find **Equipment Lifecycle**. Review the four dates and the **Calculated** or **Manual Override** label. A blank date is shown as **Not Recorded**.
3. Choose **Edit Device**, select **Hardware**, and enter the dates you know. To record a warranty from supporting paperwork, type its expiry directly. To use the proposed 12-month date, review it and choose **Use Suggestion**. Changing Purchase Date leaves a recorded warranty in place.
4. Choose **Save Device**. If the application rejects a date, check the message and correct it before trying again. Use **Back To Details** or close the editor to leave without saving. If prompted, **Keep Editing** retains the draft or **Discard Changes** returns to the last saved values.

**Example.** A supplier confirms that a laptop bought on 6 October 2026 has three years of cover. Enter the confirmed 6 October 2029 Warranty Expiry instead of accepting the 12-month suggestion. For a commissioned router with an unknown purchase date, enter the known Original In Service Date and leave Purchase Date blank.

### Set Or Remove A Manual Replacement Override

1. As an Administrator with **Devices Edit**, open **Edit Device → Hardware → Equipment Lifecycle**.
2. Enter the fixed **Planned Replacement Date**. Check the **Manual Replacement Override** indicator, then choose **Save Device**. Later changes to the date used in the calculation or to the Device Type's lifespan leave this fixed date in place.
3. To return to normal calculation, reopen the same section and select **Use Calculated Date**. Review the proposed date or **Not Recorded**, then select **Save Device**. Cancelling and discarding the draft keeps the previous saved override.

**Example.** A router covered by a contract will be replaced on 30 June 2030. Save that date as an override. If the contract plan changes, select **Use Calculated Date** and save to put the router back on the type lifespan schedule.

![Workshop Laptop Hardware editor scrolled to Equipment Lifecycle, with purchase, first-service and warranty dates and an unsaved Manual Replacement Override.](../v2.3.2/screenshots/device-lifecycle-manual-replacement-override-desktop-light.png)

*This separate Workshop Laptop draft overrides the replacement date to 05/11/2030. Choose **Use Calculated Date** to preview the calculated replacement date again, or leave without saving to discard the example. The current explanation describes the replacement date as entered rather than calculated.*

## Record First Service From Stock

1. Follow [Receive Stock And Stock Inventory](IT-Assets-Stock-Intake.md) to record the delivery and carry out the applicable checks. Receiving, checking, preparing or registering held equipment leaves the service date blank.
2. Follow [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md) to register an eligible unit and issue the registered Device from Ready stock. Use the actual **Date Issued**.
3. For automatic capture, the Device must have a stock-registration record, no previous stock issue or return and no earlier Device assignment, with Original In Service Date still blank. On that qualifying first physical issue, Caffoot Lite saves the date, holder assignment and stock movement together. A Date Issued in the future is rejected when the transaction would capture a first-service date. Correct the date and submit again once the physical issue occurs.
4. For a return, later issue or direct handover of the same equipment, keep using the same Device record. Its previously recorded dates are retained. A legacy Device returned from deployment is not treated as a newly commissioned stock registration. A deliberately cleared service date is not repopulated by a later reissue with prior history. For infrastructure or older equipment whose first use was never recorded, enter a known date in Edit Device. Leave it blank if you cannot verify it.

**Example.** IT receives a batch of desktops on Monday, registers one as Ready on Tuesday and physically issues it on Wednesday. Its first-service date is Wednesday. If Equipment Lifecycle is off on Wednesday, the date is still recorded. An authorised user can see it after the feature is enabled again.

Choose **Duplicate → Single Device** to open a new Device record with independent dates. The new Device starts without the source's dates, replacement override or history. The Add Device and Single Device duplication forms have no lifecycle date fields. Use Edit Device after creating the physical record.

For example, AST-LAP-014 retains its original first-service date of 05/11/2026 after reissue. With a three-year Laptop lifespan, its replacement falls in 2029 rather than restarting at Sarah’s issue. The fictional purchase date is 03/11/2026 and warranty date is 15/12/2026.

![Reissue Existing Device rejecting 24/12/2026 as a future first-service date for AST-LAP-016. Morgan Reed is selected.](../v2.3.3/screenshots/stock-first-service-future-rejected-lifecycle-off.png)

*This draft for Morgan was entered before 24 December 2026. That issue date was still in the future, so AST-LAP-016 stayed in stock. First-service checks apply with Equipment Lifecycle off.*

In the separate membership example, after a valid first issue of AST-LAP-016 to Priya on 27/11/2026 while Lifecycle is off, re-enable Lifecycle and check that **Original In Service Date** is 27/11/2026.

## Use The IT Dashboard

1. Open **IT** and select the **Lifecycle** tab on the Dashboard.
2. Review the four attention indicators. Select one to filter **Equipment Requiring Attention**, or use **Attention** to pick a condition. A Device may count under one warranty and one replacement indicator.
3. Narrow the list using **Search Devices** by name, type or status, or choose a **Device Type**. Use **Clear Filters** to return to all current warnings.
4. Select the Device name to open its existing **Device Details** on **Hardware**.
5. To review historical dates, return **Attention** to **All Conditions**, then select **Include Retired Devices**. Retired rows with lifecycle dates are marked **Retired · Historical Dates**. They are excluded from all four counters.

| Date Compared With Today | Warranty | Planned Replacement |
| --- | --- | --- |
| Date is in the past | **Warranty Expired** | **Replacement Overdue** |
| Today through the configured period, including the last day | **Warranty Expiring Soon** | **Replacement Due Soon** |
| Later than the period or date is blank | No warning | No warning |

With a 90-day warranty warning, a warranty expiring in exactly 90 days appears under **Warranty Expiring Soon**. One expiring in 91 days appears when it reaches the threshold. A zero-day replacement period shows replacements due today and still shows overdue dates. An old expired warranty can continue to appear for an in-use Device. Review the record and confirm its warranty before deciding what action to take.

![Lifecycle Dashboard with two warranties expiring soon, one expired and two retired Devices listed for reference.](screenshots/lifecycle-retired.png)

*With **Include Retired Devices** selected on 24 December 2026, the active warranties ending today and on day 90 count as expiring soon. Yesterday’s counts as expired. Day 91 falls outside the warning period. The retired AST-LAP-014 and Former Reception PC appear for reference and add nothing to the counters.*

## Enable And Configure Equipment Lifecycle

1. Sign in as an Administrator and verify MFA. Open **Settings & Data → Optional Features**.
2. Under **Additional Features**, find **Equipment Lifecycle**. Enable it and wait for **Optional feature setting saved**.
3. Select **Lifecycle Settings**. In **Warning Periods**, enter **Warranty Expiry (Days)** and **Planned Replacement (Days)** independently. Both start at **90** and accept whole numbers from **0** to **3,650**.
4. In **Expected Equipment Lifespan**, enter a whole number from **1** to **100** years, or leave the input blank. Custom Device Types and **Unknown** start blank.
5. Choose **Save Settings**. For invalid warning periods or lifespans, correct each highlighted field and save again. The form keeps your other entries and the previous settings stay saved until a valid save succeeds. If another administrator changed the settings or the Device Type Manager changed while the form was open, reopen **Lifecycle Settings** and reapply the intended edits. Select **Cancel** or **Back To Optional Features** to abandon the form, then confirm the discard if asked.

| Default Lifespan | Device Types |
| --- | --- |
| 3 years | Workstation PC, Laptop |
| 4 years | Tablet |
| 5 years | Server, Firewall, NAS, Printer, Scanner, Access Point, UPS |
| 7 years | Switch, Layer 3 Switch, Router, Wireless LAN Controller, PDU |
| Blank | IP Camera, IP Phone, Unknown, manually added types and the twelve physical types listed below |

**Example.** Set Warranty Expiry to 30 days and Planned Replacement to 90 days. Clear the custom Test Equipment lifespan if the team plans those replacements individually. Existing manual dates remain available for those Devices.

To turn off Lifecycle, return to the card, switch it off and confirm. The Lifecycle Settings entry, Equipment Lifecycle date controls and Dashboard tab are hidden until re-enabled. Settings and dates are retained. Authorised stock transactions continue to capture eligible first-service dates.

![Lifecycle Settings with separate warranty and replacement warnings set to 90 days.](screenshots/lifecycle-warnings.png)

*Set each warning period independently. Each Device type's lifespan is measured in years.*

Access Control Controller, Drive Array, Environmental Sensor, IP Intercom, Media Converter, Modem, NVR, PoE Injector, Print Server, Tape Drive, VoIP Gateway and Wireless Bridge each start with a blank lifespan. For example, **NVR (Manually Added)** can retain three years while **NVR** has no lifespan set.

![Lifecycle Settings showing separate lifespans for NVR and NVR (Manually Added).](screenshots/type-lifespans-1440-light.png)

*Leave a lifespan blank if the number of years is unknown. Choose Save Settings to apply changes or Cancel to leave them unchanged.*

## Archive Or Restore A Device Type

You need **Devices Edit** and the Devices feature. Open **IT → Devices → Device Types → Manage Device Types**.

1. Find the type, for example **Legacy Server**, and select **Archive**. The row displays **Archived** and the type is unavailable for new Device selections.
2. Review an existing Device of that type. Its recorded type and calculated replacement date remain in place. The administrator can still see the configured lifespan in Lifecycle Settings.
3. Select **Unarchive** in the same manager to make that same type available again. For a manually added type, **Rename** updates its name and retains its lifespan.
4. To remove a manually added type permanently, use the separate **Delete** action and review its confirmation. It changes affected Devices to **Unknown**. Use **Archive** when the objective is to stop new use and keep the type on existing Devices.

Built-in types keep their existing names, including any earlier rename. You cannot rename or delete them. **Unknown** and **Virtual Machine** cannot be archived. Virtual Machines have no physical lifespan.

**Example.** Five Devices use the custom **Legacy Server** type with a seven-year lifespan. Archiving the type keeps all five on that lifespan. When the team needs the type for new Devices again, **Unarchive** restores its availability and the seven-year setting.

### Existing Custom Server Types

The standard Device Type for a physical server is **Server**. If an administrator created a separate type called **Server** in an older installation, it appears as **Server (Manually Added)** so you can tell the two apart. Only the name you see changes. Devices, lifespan settings, history, stock links and filters still use the same saved type. You can still use **Archive**, **Unarchive**, **Rename** or **Delete** on that type.

Creating a new custom type called **Server**, or renaming a different type to **Server**, is blocked because that name is reserved for the standard physical Server type. Administrators do not need to rename or reclassify any existing Devices to apply this distinction. On the Add/Edit Device form, **Server** and **Server (Manually Added)** are separate choices when both existing type identities are available; selecting either retains its corresponding saved identity.

## Missing Dates, Rejections And Effects On Equipment

Clearing an optional Purchase Date, Original In Service Date or Warranty Expiry is supported through Edit Device and normal Save. To clear a fixed replacement override, an administrator uses **Use Calculated Date** and saves. A blank baseline or lifespan gives no calculated replacement; a calculation beyond the supported four-digit calendar range also gives no date. A missing warranty or replacement date produces no warning for that date. An empty warning list does not mean all dates are recorded or that the equipment is safe.

For example, **29/02/2024** is valid, **29/02/2023** is rejected, and tomorrow is invalid for Purchase Date/Original In Service Date under UTC today. Warranty Expiry and an administrator's manual Planned Replacement Date can be in the past or future; there is no additional mandatory purchase/service/warranty chronological ordering. A lifespan of zero, a fractional year, 101 years or negative warning days is rejected. Blank lifespan is allowed; zero warning days means due today plus already overdue/expired items. **No Devices match the current selection.** can result from filters, missing dates or no warnings; Clear Filters restores the default warning selection, not every Device without dates.

A warning never performs retirement, write-off, purchase, renewal, data wiping, equipment movement, email or scheduled reminder. Review the underlying facts and follow the separate authorised [physical return/write-off](IT-Assets-Issue-Return-and-Write-Off.md) and [Device status](Devices.md) procedures. Feature disable retains saved dates/settings and hides controls, apart from the automatic recording of the first-service date during an otherwise eligible stock issue.

## Audit, Backup And Troubleshooting

The existing **Audit Trail** records successful changes to lifecycle dates and settings, including the affected Device or setting, previous and new values, actor and time. Lifecycle settings audit details require Administrator access. Device history follows the existing Audit Trail and Devices permissions. Rejected saves or discarded drafts do not create successful change records.

Lifecycle dates and settings are part of the full application database. Keep the persistent data volume using the [backup and restore guidance](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation). Legacy inventory JSON import has no lifecycle date fields to restore and does not infer a service date for old equipment.

| What You See | What To Check |
| --- | --- |
| No Lifecycle tab or Device dates | Check that Devices and Equipment Lifecycle are enabled, that you have Devices Read, and that the Device is physical. |
| Can't enter a replacement override | Ask an Administrator with Devices Edit to make the change. |
| The expected calculated date is blank | Record a known service or purchase date and ask the administrator to check the Device Type lifespan. |
| The warranty suggestion is absent | Check that Purchase Date is filled and the Warranty Expiry field is blank. |
| First-service date is blank after reissue | Check whether the original issue was documented. Correct a verifiable historical date through Edit Device. |
| A warning total is higher than the number of rows | One Device can qualify for both a warranty and a replacement warning. The totals also cover all eligible Devices, including those outside your current search or filter. |
| An archived type is missing on a new Device | Select a currently available type or ask a Devices editor to unarchive the correct one. |

Related procedures include [Optional Features](Optional-Features-and-Link-To-IPAM.md), [Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md), [Associated Equipment And Direct Handovers](Associated-Equipment.md) and [Equipment Supplier Integration](Equipment-Supplier-Integration.md).

[Connected Example: A Laptop From Supplier And Stock To Its Final Write-Off](Connected-Equipment-Journey.md).
