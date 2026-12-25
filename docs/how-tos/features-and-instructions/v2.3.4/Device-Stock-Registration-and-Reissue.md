# Register Computers From Stock And Reissue Devices

## What Registration And Reissue Do

Check whether the computer already has a Device record. A serial number can help you tell two identical laptops apart.

**No Device record yet?** [Register one checked, unregistered computer from stock](#register-one-brand-new-device) using the **Brand New** button marked **Get From Stock**. Keep that permanent record when the computer comes back, through preparation and when it goes to someone else.

Use [**Reissue Existing Device**](#reissue-an-existing-ready-device) when that permanent record already exists and the actual machine is held, checked and ready to leave stock. Registration identifies the machine. Reissue records its physical issue and new assignment. Keeping these actions separate prevents duplicate Devices and incorrect stock balances.

## Choose The Right Route

| Route | What It Records |
| --- | --- |
| **Devices → Add Device** directly | A managed Device. It does not receive stock or declare physical possession. IT Assets is not required |
| **IT Assets → Receive Stock** | A delivery, its original date, optional purchasing Supplier and shared specifications. It does not create managed Devices |
| The **Brand New** button marked **Get From Stock**, then **Save Device** | One new permanent Device record from one checked, unregistered computer-stock unit. It remains physically held, unassigned and Ready To Issue |
| **Reissue Existing Device** | An actual issue of an already registered, held Ready Device to eligible Staff or a Department. Its identity and earlier assignments remain |
| **Return Equipment**, then preparation | A genuine physical return and applicable checks before the same Device becomes ready again |
| **Reassign Device** | A direct handover between holders, following its own checks and associated-equipment safeguards; see [assignments](Device-Assignments-and-My-Equipment.md) |

An imported, retired, unassigned or directly created Device is not automatically physically held stock. Device operational **Status**, stock readiness and assignment describe different facts. These stock actions do not automatically change Status, IP addresses, rack placement, Location or technical configuration. Do not change an operational status merely to try to make a machine appear in stock.

## Before You Start

For stock registration or reissue, an administrator enables **Devices** and **IT Assets** independently in **Settings & Data → Optional Features**. The technician needs effective **Devices Edit** and **IT Assets Edit**, a current authorised session and any required MFA. Read Only is insufficient. IT Assets Edit does not grant Staff directory, account or permission-management access.

Normal direct Add Device uses its existing Devices permissions and works with IT Assets disabled. A Device can have no IP address. Add a managed address or rack placement only when needed and authorised, using the independent IPAM and Network Racks permissions. A stock source adds no IPAM or rack requirement. See [Optional Features](Optional-Features-and-Link-To-IPAM.md) and [roles and access](Roles-Section-Permissions-and-MFA.md).

Have the actual equipment available when checking identities and recording a physical issue or return. For registration, confirm that the stock item represents the correct common specification. For reissue, identify the intended active Staff Member or eligible Department and resolve outstanding Associated Equipment first.

## Receive And Check New Computers

1. Open **IT → IT Assets → Receive Stock**. Choose **New Stock Entry**, or receive more into a matching existing item.
2. Select **Workstation PC**, **Laptop** or **Server**, and **Quantity-Based Stock**. The registration route uses quantity-based computer stock; individually tracked accessories follow their own issue workflow.
3. Record Manufacturer, Model / Description and any known common Processor, Memory Size/Unit, Storage Capacity/Unit and Storage Type. Use separate stock entries for different recorded configurations.
4. Enter Quantity Received, Date Received and optional purchasing Supplier. Manufacturer and Supplier are separate facts.
5. Confirm the receipt and condition checks for equipment actually checked. Enter **Checked & Ready To Issue**, review the Receipt Summary and choose **Record Receipt**.
6. If checks remain outstanding, the equipment stays held but unavailable to register. Complete the receipt-readiness procedure in **Stock Inventory** once those checks are done.

See the [full stock-intake guide](IT-Assets-Stock-Intake.md) for partial checks, subsequent deliveries and readiness reductions. Each receipt preserves its own date, Supplier, checks and responsible account.

## Register One Brand-New Device

![Add New Device with Ready Unregistered Computer Stock selected, Workstation PC prefilled and Location still to choose.](../v2.3.2/screenshots/register-ready-stock-device-desktop-light.png)

*Selecting a stock source does not save a Device or move stock. Before saving this example, confirm that the physical Device Type is Workstation PC.*

1. Open **IT → Devices → Add Device**. On the **General** tab, choose the **Brand New** button marked **Get From Stock**.
2. Under **Ready Unregistered Computer Stock**, select the correct batch. The list shows its actual unregistered Ready quantity. It excludes already registered Devices, awaiting equipment, issued stock and written-off stock.
3. Verify the prefilled physical Device Type, Manufacturer and Model. In **Hardware**, check the prefilled processor, memory and recorded storage capacity, unit and drive type. The stock receipt calls the drive information Storage Type; the Device editor uses its storage controls.
4. Enter an individual, unique **Device Name**. If you know the genuine **Serial Number**, enter it; otherwise leave it blank. Distinct Devices can have blank serials. Do not use a dummy serial or another machine's serial.
5. Select the real **Location** on **General** and complete applicable ordinary Device fields. Shared stock does not supply an individual hostname, serial, networking, location, rack placement or recipient. An IP address remains optional. Check the [placement choices](Devices.md#device-types-and-placement-defaults). For a physical Laptop or Tablet, choose Cellular on Hardware only when confirmed. This does not assign an address.
6. Review all relevant Device tabs and select **Save Device**.
7. After success, check the Device record and **IT Assets → Stock Inventory**. One unregistered Ready unit has become one registered Ready Device; overall Physically Held is unchanged. The Device is still unassigned.

You can also go to **IT Assets → Stock Inventory → View / Update** for a compatible Ready computer item, then select the **Brand New** button marked **Get From Stock**. It opens the same Add Device form and rechecks availability.

The application rejects a duplicate Device Name or a supplied serial already used by another Device. If the batch's Device Type is unavailable in the existing editor catalogue, an inline message asks for a compatible source or restoration of that type; it does not create an alternative Device type automatically.

### Saving, Cancelling And Failed Registration

Selecting stock and editing the form do not change stock or create a Device. **Cancel** leaves the saved inventory and balances unchanged after any unsaved-change confirmation. **Use Direct Device Add** deliberately removes the selected stock source; saving through that route creates an ordinary Device without a stock registration. Review any prefilled fields you retain.

A successful registration saves the Device, its link to stock, the stock history entry and any authorised managed address change together. A failed save leaves none of those partly applied. Stock availability and access are checked again at saving time. Another technician may use the available unit after you opened the form.

If the stock batch changed or became unavailable, read the inline message beside the stock control, reload **Get From Stock**, select an available batch and review the individual fields again. If access was removed, restore the relevant feature/permission through an administrator and reopen the workflow. A selected registration never silently becomes direct Device creation.

If a connection interruption leaves the outcome uncertain, look for the Device and its movement before opening a new registration. Do not create another permanent Device to bypass a stale selection or unknown save result.

The linked historical draft selects one Ready laptop from the two-unit receipt. The inventory below shows the result after registration. Saving keeps one permanent AST-LAP-014 identity without assigning it. [Original worked-example illustration](../v2.2/screenshots/batch-7c/register-ast-lap-014.png).

![Stock Inventory showing two held laptops and AST-LAP-014 listed separately under Registered Devices In Stock History.](../v2.3.3/screenshots/journey-registered-laptop-two-held.png)

*The two laptops and two mice make four Ready units. AST-LAP-014 is one of the two laptops, so its registration leaves the total at four.*

## Worked Example: Receive, Register, Issue, Return And Reissue

All names and equipment in this example are fictional. Aster Services receives ten identical desktops, checks all ten and records them Ready To Issue. Technician Sam registers **AST-PC-014** from that stock, then issues it to Staff Member Priya Shah using Reissue Existing Device.

| Classification | After Receipt | After Registering AST-PC-014 | After Issuing It | After Its Return | After Preparation | After Reissuing It |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Unregistered Ready | 10 | 9 | 9 | 9 | 9 | 9 |
| Registered Ready And Held | 0 | 1 | 0 | 0 | 1 | 0 |
| Registered Awaiting Preparation | 0 | 0 | 0 | 1 | 0 | 0 |
| Total Physically Held | 10 | 10 | 9 | 10 | 10 | 9 |
| Currently Issued | 0 | 0 | 1 | 0 | 0 | 1 |

Registration changes identification and classification, so ten held stays ten. Physical issue reduces held stock. A later actual return restores the same machine as Awaiting Preparation, rather than adding it back to anonymous new stock. Preparation changes readiness without changing held quantity. Reissuing **AST-PC-014** to another eligible holder preserves its original Device ID, serial, configuration, receipt source and previous assignment history.

The stock-item total includes its registered unit. Do not count both the item total and its individual Device row as separate equipment. Receiving another genuinely new delivery is a separate receipt; neither registration nor return is a new purchase.

## Reissue An Existing Ready Device

1. Confirm that the actual Device is physically held, unassigned and recorded as **Ready To Issue** after the applicable checks. An unassigned record alone is insufficient.
2. Open **IT → IT Assets → Reissue Existing Device**. You can also start from an eligible registered Device's Stock Inventory details or **Device Details → Assigned To → Reissue Existing Device**.
3. Select **Ready Registered Device**. Each available choice shows its recorded name and public Device Type, for example **Reception PC · Workstation PC**. Choices exclude awaiting equipment, assigned/issued equipment, written-off or virtual Devices, and Devices with outstanding Associated Equipment.
4. In **Assign To**, choose **Staff Member** or **Department**.
5. Use **Find A Recipient** and select the intended Staff Member, or use **Find A Department** and tick the applicable Departments for an eligible shared Device. Left Company Staff and archived Departments cannot receive a new assignment. The restricted search provides eligible names and identities without granting the full directory.
6. Verify **Date Issued** and enter **Issue Note (Optional)** where useful, for example “Prepared desktop issued for reception cover”.
7. Check the selected machine and recipient, then choose **Reissue Existing Device** when the equipment is actually issued.
8. Check the current holder in the Device, Staff or Department equipment view. A linked employee can see permitted personal or Department-shared equipment through [My Equipment](Device-Assignments-and-My-Equipment.md).

A successful operation records a new permanent dated assignment and its matching stock issue. Ready To Issue and Physically Held each reduce by one. The original Device and all earlier assignments remain. **Cancel** abandons the unsaved form and makes no assignment or physical movement. Changed eligibility, revoked access, a stale record or an edit reservation can reject the save without applying either half.

For an eligible Workstation PC, Laptop or Printer, select **Department** to search and tick the new Department list. If several Departments receive the Device, the stock issue records its custody as the recipient. Before reissuing the Device, follow [Associated Equipment](Associated-Equipment.md) to record the return or write-off of any outstanding accessories. A missing accessory must follow its approved return/write-off handling; recording it as physically returned when it is missing would make stock inaccurate.

A qualifying first issue of a Device registered from stock also records its **Original In Service Date** when the qualifying history is available. This happens even if Equipment Lifecycle is switched off. See [Record First Service From Stock](Equipment-Lifecycle.md#record-first-service-from-stock) for the date rules and what happens on later reissues.

Return to the two-laptop delivery. The two Ready mice also count towards the four units held. The desktop exercise above uses different stock.

![Reissue Existing Device showing AST-LAP-014, Alex Morgan and the proposed issue date of 5 November 2026.](../v2.3.3/screenshots/journey-reissue-alex.png)

*Check the existing Device and intended recipient before saving. This draft is for the first issue to Alex.*

![AST-LAP-014 Assigned To showing Alex Morgan as the current holder and the separate movement history.](screenshots/laptop-alex-assignment.png)

*Sam registered AST-LAP-014 on 4 November and issued it to Alex on 5 November. Assignment History shows who holds it. Equipment Movement History also shows registration.*

![Reissue Existing Device with no Ready registered Devices while AST-LAP-014 awaits preparation.](screenshots/laptop-awaiting-reissue.png)

*After Alex’s return on 12 November, three of four units are Ready. The only registered laptop is Awaiting Preparation, so the chooser is empty.*

## Return And Prepare The Same Device

Record an actual return using **Return Equipment**, keeping the original Device identity. If an eligible previously deployed physical Device has no outstanding recorded assignment, use its authorised **Device Details → Assigned To → Return Equipment** action and explicit physical-return confirmation. That route does not invent an earlier issue or holder and enters Awaiting Preparation.

To prepare a returned registered Device:

1. Open **IT Assets → Stock Inventory**.
2. Under **Registered Devices In Stock History**, locate the correct Device and choose **View / Update**.
3. In **Prepare Returned Equipment**, verify the actual machine, **Quantity Newly Checked & Ready** and **Date Checked**. A registered Device represents one physical unit.
4. Complete the displayed working and applicable data-preparation confirmations only after performing the checks.
5. Add **Preparation Note (Optional)** if useful, then choose **Mark Ready To Issue**.
6. Verify Ready To Issue before starting reissue. This save prepares the Device; it does not give it to a recipient.

| Equipment | Required Preparation Confirmation |
| --- | --- |
| Workstation PC, Laptop, physical Server | Checked Working and Data Wiped / Reset |
| Printer | Cleaned And Checked Working; stored documents, credentials and user data cleared where applicable. A factory reset is not mandatory for every printer |
| Monitor, Keyboard, Mouse, Docking Station | Cleaned And Checked Working |
| Other physical equipment | Checks that the equipment works and is in suitable condition, and any preparation needed, including clearing data |

Preparation preserves Physically Held and the original return. If checks are outstanding, leave the machine Awaiting Preparation. If damaged beyond reuse, use the appropriate **Write Off** procedure rather than marking it ready. **Cancel** leaves the saved preparation state unchanged. Full return, partial-return and damaged-equipment procedures are in [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md).

![Travel 14 readiness form rejecting two Ready units because the maximum is one.](screenshots/laptop-readiness-limit.png)

*After Alex’s return, only the unregistered laptop can count towards this readiness entry. The rejected value of two changes nothing. Prepare the registered laptop separately before issuing it to Sarah.*

![AST-LAP-014 Assigned To showing Sarah Lewis as the current holder and Alex Morgan’s closed assignment.](screenshots/sarah-custody.png)

*Alex returned AST-LAP-014 on 12 November. After preparation, Sam issued it to Sarah on 13 November. Alex’s assignment stays in history.*

## Supplier And Lifecycle Data Are Separate

A stock registration takes common technical specifications from its source, not an employee, IP address, saved lifecycle dates or a new purchasing decision. The source receipt retains its original Supplier information. A link to a Supplier record on the Device is separately recorded through the [Device Supplier field](Equipment-Supplier-Integration.md#record-a-supplier-on-one-device); do not assume registration copied that association. **Add Device** has no Lifecycle date fields: save the physical Device, then use Edit Device → Hardware for known Purchase Date and warranty information. Only a qualifying first stock issue automatically records first service.

Reissue is not a way to reactivate genuinely written-off equipment. A written-off Device retains its identity/history and is excluded. An operationally Retired Device and a written-off unit are distinct facts; review the physical and operational records with IT before any further use.

## Optional Hardware Details

The common **Storage Type**, storage capacity and unit on a stock receipt describe the recorded specification of the batch. When registering a computer, review those values in the Device's **Hardware** tab. On ordinary Workstation PCs and Laptops, the storage controls are **Drive Type**, **Storage Capacity** and **Unit**. Leave unknown details unrecorded.

On a physical Server, or in Advanced Storage Configuration on a supported Workstation PC or Laptop, choose **Record Boot Storage** if needed and select the actual **Configuration Method**. To add a ZFS pool on a Server or Workstation PC, choose ZFS under **New Storage Configuration**, then **Add Storage**. Use **Add VDEV** to record its groups of drives. Laptop advanced storage supports Boot Storage only. Follow [Record Boot And Additional Storage](Devices.md#record-boot-and-additional-storage) for the exact options, applicable drive-count and layout rules, and pool selection and removal safeguards.

Previously recorded RAID, drive-count and capacity information is kept with its original meaning. Existing values are not converted simply by opening the editor or saving an unrelated change. Review the saved Device after editing storage. These controls document inventory; they do not manage disks, operating systems or real ZFS resources.

UPS/PDU Manufacturer suggestions include Ubiquiti and the other approved manufacturers.
They are suggestions, with no added model lists. Existing user-managed entries,
hidden suggestions, custom values and historical Device records remain intact.

## Troubleshooting And Recovery

| Problem | What To Do |
| --- | --- |
| **Stock Could Not Be Loaded** appears in IT Assets | Choose **Reload Stock** below the message, wait for the selected tab and check the saved equipment before continuing. See [Recover From A Failed Load](IT-Assets-Dashboard.md#recover-from-a-failed-load). |
| No suitable stock appears | Check the exact batch, quantity tracking, supported computer type and unregistered Ready balance. Physically Held includes equipment unavailable to register |
| No Device appears for reissue | Confirm actual recorded possession, readiness, no active assignment/write-off and resolved Associated Equipment. Device Status alone is insufficient |
| Duplicate name or serial is rejected | Check the existing permanent record first. Correct the individual value; do not create a second record for the same machine |
| Another technician changed stock or the Device | Reload and review the latest state. Respect an active edit reservation and do not bypass it by registering a duplicate |
| The recipient is absent | Check for active Staff or a non-archived Department. Ask an authorised directory editor to correct the underlying record if necessary |
| Stock access disappears while editing | Ask an administrator to check both feature switches and both effective Edit rights, then reopen the intended workflow |
| Returned equipment cannot be made ready in the quantity form | Use its registered Device preparation controls and complete the required checks |
| Optional storage details are invalid | Check positive counts/capacities, layout minimums, unique Pool Names and an existing selected Boot Pool |
| An earlier saved movement is wrong | Investigate [Movement History and Correct Movement](IT-Assets-Correct-Movement.md); do not invent an offsetting delivery or duplicate Device |

Use factual equipment notes and avoid passwords, recovery information or unrelated personal details. Stock rights do not expose unrestricted Staff records; linked employees see only their permitted equipment relationships. The server rechecks permissions, recipient eligibility and balances when saving, including after an account's access changes.

## Related Guidance

Continue with [stock intake](IT-Assets-Stock-Intake.md), [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md), [assignments and My Equipment](Device-Assignments-and-My-Equipment.md), [Associated Equipment and handovers](Associated-Equipment.md), [corrections](IT-Assets-Correct-Movement.md) and [IT Assets reporting](IT-Assets-Dashboard.md).

[Connected Example: A Laptop From Supplier And Stock To Its Final Write-Off](Connected-Equipment-Journey.md).
