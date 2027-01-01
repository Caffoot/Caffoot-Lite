# IT Assets: Receive Stock And Stock Inventory

## What Stock Intake Records

Use **Receive Stock** when equipment actually arrives in your organisation's possession. A receipt records what arrived, how many units arrived, when they arrived, the purchasing Supplier if known, and the checks completed. **Stock Inventory** then shows what is physically held, what is ready to issue and what still needs attention.

[Record the first delivery](#record-the-first-receipt) · [Receive more of the same item](#receive-more-of-an-existing-item) · [Finish the checks later](#complete-receipt-checks-later) · [Correct a mistake](#check-history-and-resolve-mistakes)

Receiving ten computers does not create ten managed Devices or assign them to employees. A stock item describes equipment with the same common specification; a Device is the permanent record for one managed machine. To create that individual record from computer stock, use [Register A Device From Stock](Device-Stock-Registration-and-Reissue.md). To give equipment to someone, use [Issue Equipment or Reissue Existing Device](IT-Assets-Issue-Return-and-Write-Off.md).

> To choose a Supplier or correct a saved receipt’s Supplier link, see [Equipment Supplier Integration](Equipment-Supplier-Integration.md#record-a-supplier-when-equipment-arrives).

## Date Format For Receipts

Enter **Date Received** using UK **DD/MM/YYYY** (for example, **18/11/2026**) or choose the date with the calendar button. Caffoot Lite does not swap the day and month. Use the actual delivery date, not the date of a later readiness check. See [UK Date Entry And Calendar Controls](README.md#uk-date-entry-and-calendar-controls) for keyboard instructions.

## Before You Start

You need an account with effective **IT Assets Edit** permission to receive stock or change readiness. **IT Assets Read** allows viewing permitted stock and history. These rights do not grant Devices, Staff Members, Departments, account administration or permission management access. Role assignments, individual overrides, MFA and current sign-in requirements still apply.

An administrator enables the feature as follows:

1. Open **Settings & Data → Optional Features**.
2. Under **Additional Features**, find **IT Assets**. It starts disabled.
3. Turn on **Enable Feature** and wait for the saved confirmation. The switch saves the change immediately; there is no separate Save button.
4. Grant the relevant role or individual the required IT Assets permission through **Staff → Permissions → Manage Roles**, or **Staff Members → Staff Details → Manage Permissions** for an individual override, following the [roles and access guide](Roles-Section-Permissions-and-MFA.md).
5. Open **IT → IT Assets**. Use **Overview** to see stock reports, or choose **Receive Stock**, **Stock Inventory** or **Receipt History** for the steps below.

Enabling the feature makes it available to authorised accounts; it does not give every account access. Devices, IPAM and Network Racks have independent switches and permissions. Ordinary stock receipts do not require those sections. Creating or reissuing a managed Device requires the additional access explained in the [registration guide](Device-Stock-Registration-and-Reissue.md).

If **Stock Could Not Be Loaded** appears beneath the tabs instead of the receipt form or inventory, choose **Reload Stock** below the message and wait for the selected tab to load. Follow [Recover From A Failed Load](IT-Assets-Dashboard.md#recover-from-a-failed-load) if the error remains. Do not enter another receipt to recover missing figures.

Disabling IT Assets hides its functions and blocks stock access while retaining saved equipment, balances, permissions and history. Cancelling the disable confirmation keeps it enabled. Re-enabling restores permitted access to the existing records; do not re-enter old receipts to make them appear again.

## Decide How To Describe And Track The Equipment

Choose the tracking method before recording the first receipt. Category alone does not decide it: monitors, for example, may be tracked individually or by quantity. Once movements exist, do not expect to switch methods or convert existing history.

| Field Or Choice | How To Use It |
| --- | --- |
| **Equipment Type** | Choose **Workstation PC**, **Laptop**, **Server**, **Monitor**, **Keyboard**, **Mouse**, **Docking Station** or **Other / Not Listed**, as appropriate |
| **Quantity-Based Stock** | Keep one stock item and quantities for interchangeable units with the same recorded specification. This is also the source used to register new Workstation PC, Laptop and Physical Server Devices |
| **Individually Tracked** | Keep a distinct identity for each physical unit. Receive one unit at a time, with its own optional Serial Number and Asset Tag |
| **Manufacturer (Optional)** | The maker of the equipment. Leave it blank if unknown |
| **Model / Description** | Identify the model or describe the equipment clearly enough for another technician to select the right item |
| **Computer Specifications (Optional)** | For Workstation PC, Laptop and Server stock, record common Processor, Memory Size and Unit, Storage Capacity and Unit, and Storage Type where known |
| **Supplier (Optional)** | The purchasing or delivery source for this particular receipt. It is separate from Manufacturer and can remain free text without the Suppliers directory. With Suppliers enabled, explicitly select an available company to link to the Supplier record; exact typed text alone does not link it |

Use separate stock items for materially different recorded specifications. Five fictional Aster desktop computers with 8 GB memory and five with 16 GB memory need separate entries. Different delivery dates or Suppliers alone do not require duplicate items: record another receipt against the matching existing item.

Shared fields must describe every unit represented by the item. Do not put an employee name, unique computer name, serial number, IP address or rack position into a shared specification. Unknown optional values can remain blank. When entering a capacity, use a positive number with its correct unit; do not enter zero as a substitute for unknown.

![New Stock Entry with Individually Tracked selected for one optical mouse.](screenshots/individual-stock-intake.png)

*Record the serial number and asset tag against this unit. This example illustrates individual tracking.*

![The receipt and condition checks completed for one mouse.](screenshots/individual-stock-ready.png)

*Check that one unit is ready to issue before recording the receipt.*

## Receive Or Register A Workstation PC

With **IT Assets Edit**, open **IT → IT Assets → Receive Stock**. For a **New Stock Entry**, choose **Workstation PC** under **Equipment Type** for the built-in computer category previously shown as **Desktop**. To add another delivery to an existing matching item, use **Receive More Of An Existing Item** rather than creating another item because the label changed. The stock category, quantities and receipt history are unchanged by the new label.

To register one eligible, unregistered **Ready** computer, you need both Devices and IT Assets enabled, with **Devices Edit** and **IT Assets Edit**. Follow [Register One Brand New Device](Device-Stock-Registration-and-Reissue.md#register-one-brand-new-device) to use **Get From Stock**.

- Check the Device Type and prefilled details against the computer. In **Hardware**, check [Boot And Additional Storage](Devices.md#record-boot-and-additional-storage) if you know the drives fitted.
- On **General**, check **Location**. For a new **Workstation PC**, **Placement** starts at **Unknown**. If you know where the computer sits, choose its actual placement, such as **On A Desk**.
- If you choose **On A Shelf** and select a rack, choose an existing shelf in it. Only the shelf takes up rack units.

Receiving stock or choosing a batch does not set the individual computer’s placement. Check the details before saving the Device.

**Workstation PC (Manually Added)** in the Device editor is a separate user-created type, not a second built-in stock category. See [Device Types And Placement Defaults](Devices.md#device-types-and-placement-defaults) for the distinction.

## Record The First Receipt

Have the actual equipment, delivery information and any completed checks available before submitting the form.

1. Open **IT → IT Assets → Receive Stock**.
2. Select **New Stock Entry**.
3. Choose **Equipment Type** and **Tracking Method**. Enter **Model / Description** and, if known, **Manufacturer (Optional)**.
4. For **Quantity-Based Stock**, enter the whole **Quantity Received**. For **Individually Tracked**, the quantity is fixed at one. Enter a real **Serial Number (Optional)** and **Asset Tag (Optional)** if available. Each unit keeps a separate internal identity even when both are blank.
5. Check **Date Received** and enter the optional Supplier and **Receipt Notes (Optional)**. Use the actual delivery date; do not replace it with the date of a later readiness check.
6. Under **Receipt & Condition Checks**, confirm **Received Quantity And Items Checked** and **Condition Checked And Working** only for checks actually completed.
7. With both checks confirmed, enter the number genuinely **Checked & Ready To Issue**. This can be zero, part of the delivery or the full delivery, but cannot exceed Quantity Received. If checks are outstanding, leave the ready quantity at zero. Genuinely brand-new computers do not require a data wipe as a receipt check.
8. For computer stock, scroll to **Computer Specifications (Optional)** and enter any known common specifications. Pair **Memory Size** with **Memory Unit** and **Storage Capacity** with **Storage Unit**. On narrow screens, each unit is directly below its own value.
9. Review **Receipt Summary**: **New Physical Stock**, **Ready To Issue** and **Awaiting Checks** must describe the actual delivery. These are proposed figures until saved.
10. Choose **Record Receipt**. On success, the application reports that the stock receipt was recorded and opens **Receipt History**. Check the new entry before recording another delivery.

If a submitted date is rejected, **Date Received** is outlined in red and the message appears immediately below it. Focus moves to the date. The other receipt details stay in your draft. Correct the date, check the receipt summary and choose **Record Receipt** again. The rejected receipt has not changed stock or its history. If several entries need attention, start with the first highlighted field. Each field has its own message below the control. A message about both receipt checks stays visible until you submit the receipt again. A failure affecting the whole receipt appears as a form message.

![Separate messages below Model / Description and Quantity Received on a Mouse receipt.](screenshots/receipt-field-errors.png)

*Enter the model or description and the quantity received. Correcting one field leaves the other message visible.*

A successful receipt adds every received unit to Physically Held. Only explicitly confirmed units become Ready To Issue; the remainder stays Awaiting Checks. Saving retains the original delivery information and responsible account. It does not create a Device, allocate networking, assign a recipient or change another Device's operational Status.

**Cancel** abandons the unsaved form and returns to Stock Inventory after any unsaved-change confirmation. The same protection applies when leaving a changed receipt for another stock view or section. It cannot reverse a saved receipt. A receipt is saved as one complete operation or not at all. If the outcome is uncertain after a connection interruption, inspect Receipt History before starting a new receipt for the same delivery.

![Receive Stock with a new Workstation PC entry and its receipt summary](screenshots/stock-form.png)

*Choose the tracking method before entering receipt details. Check the summary before saving.*

![Two laptops checked and ready to issue above Computer Specifications (Optional).](screenshots/laptop-receipt-checks.png)

*Record only specifications that apply to all the computers in this stock item. Complete the checks before marking units ready.*

### Check The Receipt Fields

- Select an **Equipment Type** and **Tracking Method** for new stock. Enter **Model / Description**. It and **Manufacturer** each allow up to 120 characters.
- **Processor**, **Supplier**, **Serial Number** and **Asset Tag** each allow 200 characters. **Receipt Notes** allows 2,000.
- Leave unknown memory and storage sizes blank. Otherwise enter a positive value and its unit.
- Enter a whole **Quantity Received** of at least one. **Minimum Stock Level** can be zero. Both have an upper limit of 9,007,199,254,740,991. The application also checks the resulting stock balance when you save.
- Enter a valid **Date Received** for a delivery that has taken place. The form can accept future dates, so check the date before saving.
- Check the two condition choices and the ready quantity. Only count units as ready when both checks are complete.

## Receive More Of An Existing Item

1. Open **Receive Stock → Receive More Of An Existing Item**.
2. Select **Existing Stock Item**. Read its displayed specification and confirm it matches the equipment that arrived.
3. Enter this delivery's Quantity Received, Date Received, optional Supplier and Receipt Notes. For an individually tracked item, record the new unit separately with its actual identifiers.
4. Confirm the checks completed for this delivery and its Checked & Ready To Issue quantity.
5. Review Receipt Summary and choose **Record Receipt**.
6. In Receipt History, verify that this is a separate delivery with its own date, quantity, Supplier and account.

If Date Received is rejected, correct it in the existing-item draft and choose **Record Receipt** again. The failed receipt adds no stock.

The existing item's common specifications remain unchanged. Earlier receipts, registered Devices and assignments keep their own identity and history. An identical **New Stock Entry** is rejected with a message directing you to **Receive More Of An Existing Item**. A genuinely different specification needs a new item instead.

![Receive Stock with the option to add to an existing item.](screenshots/receive-existing-stock.png)

*Check the existing item before adding the new receipt.*

## Understand Stock Inventory

Open **Stock Inventory** to compare recorded balances. **View / Update** opens an item's details for an editor; read-only users see **View Details**. The stock-item name also opens details. Use **Close Details** when finished. For a registered Device, **View / Update** requires both IT Assets Edit and Devices Edit; otherwise use **View Details** if you can see the Device.

| Column Or State | Meaning |
| --- | --- |
| **Physically Held** | Equipment recorded as on hand: Ready plus equipment Awaiting Checks or Awaiting Preparation |
| **Ready** | The item's Ready To Issue total: equipment explicitly checked and available for an authorised issue |
| **Awaiting Checks** | Received equipment still waiting for receipt/condition checks |
| **Awaiting Preparation** | Returned equipment waiting for the applicable cleaning, working and data-preparation checks |
| **Currently Issued** | Outstanding equipment with its recorded recipient; it is outside held stock |
| **Written Off** | Equipment removed from usable stock while its history remains; it is outside held and ready stock |

**Registered Devices In Stock History** shows individual managed machines and their genuine stock states. A Device registered from an item is already included in that item's totals. The Device row explains the same unit; do not add it to the item's count again. Existing, imported, unassigned or directly created Devices do not become held stock merely because they exist in the Devices inventory.

### Find A Stock Item And Recognise An Empty View

Stock Inventory has no separate text-search or category-filter toolbar. In **Overview**, choose an **Equipment Category**, then select an available summary card to open the filtered stock list. Read **Dashboard selection**, then choose **Clear Dashboard Filters** to remove that selection. A Stock Inventory table showing **No Stock Received** has no rows in its current view; check any dashboard selection, permissions and the registered-Device table before concluding that no equipment is held. The existing-item chooser can show **No Stock Items Recorded**; do not enter a second receipt to recover a hidden or failed-to-load record.

You cannot edit shared specifications or change how this stock is tracked from this screen. Correct a supported movement quantity through its specialised workflow and a Supplier association through Receipt History; ask your administrator to review other mistakes and give them the receipt reference.

In this quantity-based example, look for **Northlight Optical Mouse**. Six mice are physically held. Four are ready and two still need checks. The individually tracked mouse shown on the receipt form is a separate example.

![Stock Inventory with the held, ready and awaiting balances for an optical mouse.](screenshots/stock-quantity-balances.png)

*Compare the item’s ready quantity with the physical total before issuing equipment.*

![An empty Stock Inventory with zero balances and No Stock Received.](screenshots/stock-inventory-list.png)

*In this separate view there are no stock rows. Check your filters and access before recording another delivery.*

## Complete Receipt Checks Later

The readiness form is for receipt checks on stock that has not yet passed them. Returned equipment uses **Prepare Returned Equipment**, described in the [return and preparation guide](IT-Assets-Issue-Return-and-Write-Off.md).

1. Open **Stock Inventory** and choose **View / Update** for the correct item.
2. Check the current held, ready and awaiting quantities, including any separately identified registered Devices.
3. For quantity stock, enter **New Ready To Issue Total** as the resulting total, including equipment already ready. For individually tracked equipment, select the actual units under **Confirmed Ready**. The total follows those selections. If there is no serial number or asset tag, [match the receipt reference](#check-history-and-resolve-mistakes) before ticking **Ready**.
4. When increasing readiness, confirm **Quantity And Correct Items Verified** and **Condition Checked And Working** for the additional units checked.
5. Add **Reason / Note** where useful. Read the proposed after-saving summary.
6. Choose **Save Readiness Change**, then verify the new total. If the form asks for both checks, confirm them and select **Save Readiness Change** again to recheck the whole entry.

In a separate readiness exercise, Aster Services receives ten identical keyboards and checks four on arrival. Stock shows ten held, four ready and six awaiting checks. After checking three more, enter **7**, not **3**, as New Ready To Issue Total. Held stays ten; ready becomes seven and awaiting checks becomes three. The later checks have their own record showing who saved them. The original receipt is kept.

The quantity form cannot change the registered Ready portion of a computer item's balance. Use the relevant individual Device workflow for registered machines. It also cannot bypass preparation requirements for returned units. A rejected change leaves the saved readiness intact. **Cancel**, changing stock tabs or leaving the changed form may prompt you to **Keep Editing** or **Discard Changes**. Neither choice saves a readiness change; use **Save Readiness Change** to do that.

## Move Ready Stock Back For Rechecking

If equipment previously marked ready needs checking again:

1. Open its **View / Update** details.
2. Reduce New Ready To Issue Total, or clear the relevant individual Ready selections.
3. Enter a meaningful **Reason / Note**, for example “Two keyboards require further key testing”. A reduction requires a reason.
4. Check the summary and select **Save Readiness Change**.

The held total does not change. For individually tracked equipment, the saved return history of each selected unit determines whether it moves to Awaiting Checks or Awaiting Preparation. For quantity-based stock, any recorded return for that stock item sends the reduced Ready quantity to Awaiting Preparation. If that stock item has never had a recorded return, the quantity moves to Awaiting Checks. This records a dated readiness change, not a delivery, physical return or Write Off. If equipment has actually been issued or permanently disposed of, use the corresponding movement workflow instead.

![Stock Inventory showing preparation of returned equipment.](screenshots/prepare-returned-stock.png)

*Complete the checks that apply to this equipment before making it available again.*

![Update Ready To Issue Quantity above Prepare Returned Equipment.](screenshots/stock-readiness-feedback.png)

*Check whether you are updating the ready total or preparing returned equipment.*

## Set A Minimum Stock Level

Minimums apply separately to **Quantity-Based Stock** items.

1. Open the item through **Stock Inventory → View / Update**.
2. Enter a whole, non-negative **Minimum Stock Level (Optional)**. Leave it blank for no threshold. Zero is a configured minimum.
3. Leave readiness unchanged if only changing the threshold, then choose **Save Readiness Change**.
4. Compare the item's Ready total with its minimum. **Low Stock** appears only when Ready To Issue is strictly below the minimum. Equality does not trigger it.
5. Use **Overview → Items Below Minimum** to inspect affected items; see the [dashboard guide](IT-Assets-Dashboard.md).

For a minimum of five, five ready is sufficient and four ready produces a warning. Ten physically held with only four ready still produces that warning: awaiting equipment is not available. Changing only the minimum records who changed it, without recording a stock movement. There is no compulsory global minimum, automatic purchase or email alert.

The current readiness hint states that Low Stock compares Ready To Issue with this item's configured minimum.

## Check History And Resolve Mistakes

**Receipt History → Stock Receipts** retains each delivery's date, quantity, Supplier, common specifications, checks and account. Expand **Receipt Checks** for its check confirmations, Receipt Notes, recorded time and individual identifiers where applicable. **Readiness Changes** lists later changes separately, including quantities, checks and reasons.

Each individually tracked unit has its own receipt. If both markings are missing, look for a reference such as **Receipt (Movement 12)**. Find **Movement 12** in **Movement History** and check the **Received** entry against the receipt notes, delivery paperwork and equipment. Two deliveries on the same day can have different movement references. The reference identifies the receipt. If you cannot establish which physical item it belongs to, leave the selection unchanged and check with the person who received it.

Use [Movement History and Correct Movement](IT-Assets-Correct-Movement.md) to investigate or correct an eligible mistaken movement. Corrections preserve the original entry and require their own explanation and validation. Do not record a fictitious receipt, return or issue merely to force a displayed balance. Manufacturer, Model and shared specifications are read-only in the readiness form; it is not a general catalogue editor.

| Problem | What To Check |
| --- | --- |
| IT Assets is missing | Ask an administrator to check its independent feature switch and your effective Read/Edit rights |
| Ready quantity is unavailable | Both receipt checks must be confirmed, and the ready count must be a whole number within the delivery quantity |
| No computer stock appears in Get From Stock | Only compatible quantity-based computer stock with an unregistered Ready balance is eligible |
| Readiness cannot be increased | Check whether the equipment is returned, already registered, issued or written off; returned equipment needs preparation |
| Stock changed before saving | Reload the item, review the latest balances and repeat only the intended change |
| An earlier receipt appears wrong | Check its original facts in history, then use the eligible correction workflow rather than entering another delivery |
| A read-only account cannot record a receipt | Read access intentionally permits viewing; request the appropriate authorised Edit grant |

Keep notes factual and relevant to equipment handling. Supplier names, serials, asset tags and staff-related movement information may be sensitive; avoid passwords or unrelated personal information. The server checks permission and stock state again when saving, so an open form does not preserve rights that have since been removed.

![Receipt History in IT Assets.](screenshots/stock-receipt-history.png)

*Use the delivery details to identify the receipt you need.*

## Related Guidance

Continue with [Device registration and reissue](Device-Stock-Registration-and-Reissue.md), [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md), [Associated Equipment](Associated-Equipment.md), [dashboard reporting](IT-Assets-Dashboard.md), [Optional Features](Optional-Features-and-Link-To-IPAM.md) and [roles and MFA](Roles-Section-Permissions-and-MFA.md).

[Connected Example: A Laptop From Supplier And Stock To Its Final Write-Off](Connected-Equipment-Journey.md).
