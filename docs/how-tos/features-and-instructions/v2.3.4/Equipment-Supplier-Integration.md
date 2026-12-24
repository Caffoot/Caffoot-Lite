# Equipment Supplier Integration

A purchasing Supplier is the company that provided equipment. A Manufacturer identifies who made it. For example, a laptop manufactured by Dell might be purchased from Northlight Technology Ltd. Record Dell under Manufacturer and Northlight Technology Ltd under Supplier.

[Add a Supplier to one Device](#record-a-supplier-on-one-device) · [Record a purchase on receipt](#record-a-supplier-when-equipment-arrives) · [Check what a Supplier provided](#review-what-a-supplier-provided)

## Enable Suppliers And Check Access

1. An administrator signs in using an authenticator and opens **Settings & Data → Optional Features**.
2. In **Additional Features**, enable **Suppliers**. Enable **Devices** or **IT Assets** as appropriate for the workflows your organisation uses.
3. In **Staff → Permissions → Manage Roles**, check reusable grants; use **Staff Members → Staff Details → Manage Permissions → Permissions** for individual overrides. The switches and effective permissions apply independently. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).
4. Ask the colleague to open the relevant equipment workflow. Devices Edit allows the chooser on the Device form, and IT Assets Edit allows it on the receiving form. The chooser gives authorised equipment editors available company names even if they have no Supplier Directory access. Suppliers Edit is needed to add a company.

Devices Read lets a colleague see the recorded Supplier name on Device Details while Suppliers is enabled. To open the full company record from Device Details they also need Suppliers Read. IT Assets receipt history keeps the originally recorded Supplier text available to authorised IT Assets readers.

## Record A Supplier On One Device

1. Open **IT → Devices → Device Inventory**. Select **Add Device**, or open a Device and select **Edit Device**.
2. In the opening **Device Identity** card, find **Supplier (Optional)**. Enter part of a company name. Select an available result with the pointer, or use the arrow keys and press **Enter** to confirm the highlighted company.
3. If the company is unlisted, type its name and leave the field without selecting a result. Caffoot Lite saves that text with the Device. A typed name that exactly matches a company is also text until you explicitly select the result.
4. Complete the other Device fields as normal. Select **Save Device** to save. Open Device Details to check the recorded name. If you have Suppliers Read and the Device has a confirmed company association, **View Supplier** opens that company.
5. Choose **Cancel** when adding a Device or **Back To Details** when editing. You can also use the close button or press **Escape**. If the choice list is open, the first Escape closes the list. When asked about unsaved changes, select **Keep Editing** to return to the form or **Discard Changes** to drop the draft.

**Example.** Create Meeting Room Laptop, set its Manufacturer to Dell and select Northlight Technology Ltd as Supplier. If you duplicate the laptop to record another unit, check the blank Supplier field and record its own purchase information if known.

Manufacturer and Model remain on the Hardware tab.

If an existing company is unavailable for new selections, the saved Device can still show its linked name. Leave the field alone to retain it. To correct it, select another available company, enter the correct text or clear the field, then save. When Suppliers is switched off, the field and associated display are hidden. Saving an unrelated Device edit retains the existing Supplier data, which becomes visible again when the feature is re-enabled.

![Add Device showing Location and the minimal Northlight Supplier suggestion for a Device editor without Supplier directory access.](../v2.3.2/screenshots/device-supplier-chooser-without-directory-access-desktop-light.png)

*This Devices/IT Assets editor has no Suppliers Read. It can choose the minimal company identity; typing alone is not a link to the Supplier record. The Device draft is discarded.*

## Add A Company From An Equipment Form

1. With Suppliers Edit, choose **+ Add Supplier** alongside the Supplier field in Device Identity or Receipt Details.
2. Enter the company name and any available company details, Main Office address, categories and contacts in the full Add Supplier form. Follow [Add And Correct A Supplier](Supplier-Management.md#add-and-correct-a-supplier) for help with its fields.
3. Select **Add Supplier**. The equipment form returns with all its entries and the newly saved company selected. Finish and save the equipment form to record the association.
4. Choose **Cancel**, close or press **Escape** to abandon company creation. If prompted, choose **Keep Editing** or **Discard Changes**. Discard returns you to the equipment form with its previous input intact. If company creation already succeeded, discarding the equipment form leaves that company in the directory.

If **+ Add Supplier** is missing but company choices are available, ask a colleague with effective Suppliers Edit to create the company, then reopen or refocus the chooser. Check for a duplicate company name if the creation form rejects the save.

## Record A Supplier When Equipment Arrives

1. Open **IT → IT Assets → Receive Stock**. Choose **New Stock Entry** or **Receive More Of An Existing Item** and enter the equipment details. See [IT Assets Stock Intake](IT-Assets-Stock-Intake.md).
2. In **Receipt Details**, enter **Quantity Received** and **Date Received**. In **Supplier (Optional)**, between the date and **Receipt Notes (Optional)**, choose an available company to confirm the association. You can leave the field blank or enter an unlisted name as text.
3. Complete the existing receipt checks and review **Receipt Summary**. Select **Record Receipt**. Open **Receipt History** to review the saved delivery.
4. Choose **Cancel**, then **Discard Changes** if prompted, to leave without recording the receipt or changing stock.

**Example.** Receive 50 USB keyboards from Northlight Technology Ltd. If Dockland Equipment Ltd later delivers 25 identical keyboards, use **Receive More Of An Existing Item** and choose Dockland for the second receipt. Each supplier belongs to its own delivery. Both receipts can add to the same pooled stock item.

![Desktop light stock receiving form showing Dockland Equipment Ltd selected between Date Received and Receipt Notes](../../../development-handovers/evidence/stage-4-batch-43/images/receipt-details-light-1440.png)

*Receipt Details for a second delivery of the same stock item. The receipt checks, summary and Record Receipt action remain in the receiving form. The combined stock total is now labelled Awaiting Checks Or Preparation; individual stock states are separate.*

With Suppliers switched off, **Supplier (Optional)** still accepts text on the receiving form. Existing confirmed associations and original receipt facts are retained. If a chosen company becomes unavailable before saving, review the error and select another available company or record text. **Issue Equipment** and **Get From Stock** continue to use their existing stock workflows without a Supplier selection. No receipt is inferred for the unit being issued or registered.

![Receipt History showing the receipt of two Northlight Aster Travel 14 laptops, its date, recorded actor, Supplier and readiness changes.](../v2.2/screenshots/batch-7c/receipt-history.png)

*The original two-laptop receipt is saved with its checks, date, Sam and Supplier. Later associations and readiness history are separate records. The combined stock total is now labelled Awaiting Checks Or Preparation; individual stock states are separate.*

## Assign A Supplier To Existing Devices

An administrator needs Devices Edit with Devices and Suppliers enabled. An ordinary Devices editor can correct one Device in its own form.

1. Open **IT → Devices → Device Inventory**. Use **Search & Filter Devices** to find the records you want to change.
2. Select the checkboxes beside the Devices and choose **Assign Supplier** next to **Sort By**. Check the number of selected Devices.
3. Search for an available Supplier and select the matching company. Read the replacement warning if a selected Device already has Supplier information.
4. Select **Confirm Assignment** to apply the same Supplier to the selected Devices. Open Device Details to check a result. This action preserves their other fields and records who made the changes.
5. Select **Cancel** or close the dialogue to leave the saved Devices unchanged. If any selected Device was removed, changed or is reserved for editing, the assignment is rejected for the entire selection. Refresh Device Inventory, wait for the other edit to finish if needed, and select the records again.

![Device Inventory showing two selected rows and Assign Supplier beside the sort control.](../v2.3.3/screenshots/device-inventory-bulk-assign-supplier.png)

*Select the Devices, then choose Assign Supplier to review the assignment before saving.*

**Example.** You find a purchase order listing three independently purchased laptops from Northlight Technology Ltd. Search for the three Device Names, select the matching records and confirm the same Supplier. If you change the search before choosing **Assign Supplier**, check the selection again.

![Assign Supplier confirmation for two selected Devices with Northlight explicitly selected.](../v2.2/screenshots/batch-7c/bulk-device-supplier.png)

*The administrator is confirming links on two original Devices. This proposal does not change custody, stock or configuration.*

![Assign Supplier dialog showing selected Device missing, changed or reserved rejection.](../v2.2/screenshots/batch-7c/bulk-device-supplier-rejected.png)

*A real edit reservation on one selected Device rejects the entire proposed Supplier assignment. Neither Device receives a partial link.*

## Link, Correct Or Remove A Historical Receipt Association

You need IT Assets Edit while IT Assets and Suppliers are enabled. Use the original delivery record and any supporting delivery note to verify the Supplier.

1. Open **IT → IT Assets → Receipt History**. Find the delivery under **Stock Receipts** by its date, equipment and quantity. The **Supplier** column shows the name recorded when equipment arrived. Beneath it, check the current **Linked Supplier** or **No Supplier Association** label.
2. To link a single receipt, choose **Link Supplier**. For a confirmed link that needs correction, choose **Change Supplier**. Select the correct company and choose **Confirm Assignment**.
3. To update several deliveries, select the rows under **Stock Receipts** and choose **Assign Supplier** next to the heading. Review the count and any replacement warning, select the company and choose **Confirm Assignment**.
4. To remove a mistaken link, choose **Remove Supplier Association** on that receipt and select **Confirm Removal**. The original receipt text, date, quantity and stock movements remain in history. The supplier's record retains the historical protection and the correction is recorded in the Audit Trail.
5. Select **Cancel** or close the dialogue to abandon the correction. If a receipt changes between selection and confirmation, no selected receipt is updated. Refresh Receipt History and review the current links before trying again.

*On a narrow screen, scroll the table sideways to reach all receipt columns and actions.*

**Example.** A receipt was recorded with the free-text name “Northlight”. The invoice confirms the company was Northlight Technology Ltd. Use **Link Supplier** on that receipt. If a later check shows the invoice belonged to a different delivery, choose **Change Supplier** or **Remove Supplier Association** as appropriate. The original recorded “Northlight” remains visible in the Supplier column.

Only individual deliveries can be corrected here. A row in Stock Inventory can represent several deliveries, each with a different Supplier. Supplier assignment does not change any Physically Held, Ready To Issue or issued quantities.

![Remove Supplier Association confirmation retaining the original two-laptop receipt.](../v2.2/screenshots/batch-7c/receipt-supplier-removal.png)

*Removing this one current association retains the original Northlight receipt text and delivery facts. It is not deletion or a stock adjustment.*

![Receipt History showing two received laptops, the original Northlight name, No Supplier Association and Link Supplier.](../v2.3.2/screenshots/receipt-after-supplier-unlink.png)

*The current link is removed while Northlight remains the original receipt Supplier text. The receipt quantity, checks and date are unchanged.*

![Assign Supplier confirmation for two selected receipts with Northlight selected.](../v2.2/screenshots/batch-7c/receipt-multiple-assignment.png)

*Two receipt associations are proposed together for restoration to Northlight. Each original Supplier string and physical delivery stays recorded.*

## Review What A Supplier Provided

You need **Suppliers Read**. You also need **Devices Read** or **IT Assets Read** for each enabled section whose records you want to inspect.

1. Open **Purchasing → Suppliers**, find the company and select its name or **View**.
2. In **Overview → At A Glance**, read **Supplier Equipment**. This is a quantity of physical units. A confirmed receipt contributes its original quantity. Each explicitly linked independent Device contributes one. A Device registered from stock adds no further units.
3. Select **Supplier Equipment** or open the **Supplied Equipment** tab. The list shows equipment name, source, type, identifier, original quantity, receipt date, status and available actions. **Visible Records** counts all the source records you may read for the company.
4. Use **Equipment Type** to narrow the displayed rows. Choose **All Equipment Types** to clear the filter. The filter leaves the Overview quantity and Visible Records count as they were.
5. Choose **View Device** to open the existing Device Details, or **View Receipt** to go to the original row under **IT Assets → Receipt History → Stock Receipts**. Use the browser Back control to return to the Supplier equipment list. Make corrections in the permitted Device or Receipt History workflow.

**Example.** A confirmed receipt for 50 USB keyboards and one independently added Device from the same company show **51 Supplier Equipment** and **2 Visible Records**. If the company supplies 10 laptops in one receipt and four are later registered as Devices, that delivery still represents 10 supplied units. An explicitly linked Device from stock can be listed separately, with a dash in **Original Quantity**. A dash in **Receipt Date** indicates a Device row.

![Desktop light Supplied Equipment table showing a Laptop and a receipt for 50 keyboards, with an Equipment Type filter and View actions](../../../development-handovers/evidence/stage-4-batch-43/images/supplied-equipment-light-1440.png)

*The two visible records contribute 51 units. On a narrow screen, scroll sideways within the table to reach View Device or View Receipt. Tab and Shift+Tab bring the focused action into view.*

A delivery keeps its original quantity after issue, return, preparation or write-off. The list shows an explicitly linked Device even when it is retired. Linking or correcting a receipt changes the company that gets credit for that original quantity. Removing the link removes the receipt from the current Supplier list and total while preserving its history.

If **Supplied Equipment** and **Supplier Equipment** are both absent, check whether you can read at least one enabled equipment section. A Supplier reader with only Devices Read sees only Device rows and their permitted quantities. A Supplier reader with only IT Assets Read sees only permitted receipt rows. If a company or equipment record becomes unavailable, reopen its current list and check your permissions and feature switches.

### Interpret Totals And Separate Associations

**Supplier Equipment** measures original associated supply, not current held, Ready or outstanding stock. A quantity correction changes effective stock calculations; this Supplier view still uses the quantity originally entered on the receipt. For example, a recorded receipt originally containing 20 later corrected to ten contributes 20 to this historical Supplier metric while effective stock is ten. Review Movement History for effective balances rather than using this metric as a stocktake or financial total.

Registration does not automatically copy a receipt's Supplier association onto its new Device. Record a Device association explicitly if appropriate. A stock-derived Device explicitly linked later is listed without another quantity contribution; its original supply belongs to its receipt. Being able to choose a company on an equipment form does not give you access to its contacts, notes or Issues. A reader lacking Devices access may have Device-related source rows withheld, so permitted source totals can differ between users.

**No Supplied Equipment Recorded** means no readable associated source rows for this Supplier; **No Equipment Matches This Type** means its current type filter has no rows. Clear All Equipment Types and check the independent feature/read permissions before inferring that a Supplier has never supplied equipment. Existing original receipt text remains even when Suppliers is off; Supplier selection control and associated displays are hidden and records retained.

![Northlight Supplied Equipment with original fifty-keyboard receipt, independent Device and stock-derived Device, without double counting.](../v2.2/screenshots/batch-7c/supplier-original-fifty-one.png)

*For this association demonstration, Northlight is linked to the original fifty-keyboard receipt, independent AST-LAP-015 and stock-derived AST-LAP-014. The original-supply metric is 51: the stock-derived Device adds no extra receipt quantity.*

![Northlight Supplier Overview for a Suppliers-only reader, without Supplied Equipment or equipment metric.](../v2.2/screenshots/batch-7c/supplier-reader-protected-equipment.png)

*Suppliers Read alone does not reveal Device or stock equipment rows. Their independent Read rights are required.*

## Manage Supplier Availability And Retention

1. With an administrator account and Suppliers enabled, open the company under **Purchasing → Suppliers**. Review its status and the explanation beside the available actions.
2. For a company with confirmed supply history, choose **Disable**. Review the affected sections in the confirmation. The warning can include a section whose feature is currently off. Confirm or choose **Cancel** to leave the company available.
3. To make the company selectable again, open the same company and choose **Re-enable**. Review the latest warning before confirming. If the impact changes while the dialogue is open, reopen the company and review it again.
4. Use the **Audit Trail** to check the recorded changes if your account has the required access. A correction or removal leaves the earlier relationship in the retained audit record. A company with confirmed supply history remains protected from deletion.

For company, location and contact lifecycle actions, see [Supplier Management](Supplier-Management.md). Keep the complete application data volume when following your organisation's SQLite backup process. The published v1.3.3 JSON import is an inventory migration path. Use [Installation](Installation.md) for a new instance and [Legacy Import, Upgrade And Recovery](Legacy-Import-and-Docker-Upgrade.md) for an existing installation. Verify your own isolated upgrade and matching-image recovery before changing production.

## Troubleshoot Access And Confirmations

| What You See | What To Check |
| --- | --- |
| The field accepts typing but an exact company match stays as text | Select the company from the list to confirm the link. If the company is archived or disabled, leave the saved link in place or choose an available company for the correction. |
| The chooser shows results, but **+ Add Supplier** is missing | Company creation requires Suppliers Edit independently of Devices Edit or IT Assets Edit. |
| **Assign Supplier** is missing or disabled | Check the relevant feature switches and effective edit rights. Device bulk assignment additionally requires a verified administrator. When the action is visible, select one or more rows to enable it. |
| A confirmation says a selected record changed | Close the dialogue, refresh the current inventory or Receipt History, and review the newly saved record before selecting again. |
| The Supplier Equipment total differs between two authorised accounts | Compare effective Devices Read and IT Assets Read and the switches. Each total uses only the source records the signed-in account can read. |

[Connected Example: A Laptop From Supplier And Stock To Its Final Write-Off](Connected-Equipment-Journey.md).
