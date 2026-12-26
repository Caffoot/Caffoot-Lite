# Device Assignments And My Equipment

**Checking your own equipment?** Open [My Equipment](#my-equipment) to see what you hold personally and what you share with your Department. This view shows only the equipment your linked account can access.

**Giving someone a Device?** [Choose the right task](#choose-the-correct-workflow) before changing the record. For an initial assignment, you can start from [Staff Details](#assign-from-staff-details) or [Device Details](#assign-from-device-details).

An assignment tells you who holds a Device during one period of physical custody. The holder can be one Staff Member or one or more Departments. Staff Details, Department Details and Device Details all show the same saved assignment.

The Device remains the authoritative inventory record throughout issue, return and reassignment. Do not create a second Device to change its holder or make it visible to a person.

## Choose The Correct Workflow

| Situation | Use This Route |
| --- | --- |
| An eligible existing Device has never been assigned or recorded in equipment stock | **Assign Equipment** from Staff Details or **Assign Device** from Device Details → Assigned To. This records its initial holder. |
| Departments change while the existing Device stays in the same physical custody | **Manage Departments** from Device Details → Assigned To. |
| Brand-new computer stock needs its first Device identity | [Brand New / Stock Registration](Device-Stock-Registration-and-Reissue.md). Registration preserves physical stock; actual issue reduces held stock. |
| A registered Device is genuinely held and prepared for another holder | [Reissue Existing Device](Device-Stock-Registration-and-Reissue.md). |
| A currently assigned Device goes directly to a different holder | **Reassign Device**, after resolving associated equipment and completing preparation. See [Associated Equipment](Associated-Equipment.md#reassign-a-workstation-directly). |
| Equipment physically comes back or needs writing off | [Return Equipment / Write Off](IT-Assets-Issue-Return-and-Write-Off.md), reflecting its actual condition and custody. |

Initial allocation is not a stock receipt and does not mark a Device Ready. These records answer different questions:

- **Device Status**, such as Active or Retired, describes its operational record. Changing status does not receive equipment into stock.
- **Physical stock** records equipment genuinely held through stock workflows. Unassigned does not mean physically held by IT.
- **Readiness** records whether held equipment has passed its applicable checks and can be issued. A returned Device can be held while Awaiting Preparation.
- **Assignment** records current and previous holders, dates and responsible accounts. A Staff/Department status change does not automatically close an assignment.

Virtual machines do not have an **Assigned To** tab in Device Details because they cannot be physically allocated. Other applicable Device Details tabs remain available according to the existing permissions and feature settings. Physical Devices retain the Assigned To tab, including any saved assignment history.

![App-VM-01 Device Details Overview showing applicable tabs without Assigned To.](../v2.2/screenshots/milestone-01-sidebar-device-staff-corrections/virtual-device-light.png)

*A virtual machine is not physically assigned. The Device Type is now displayed as Virtual Machine.*

![TEST-070-DESKTOP Assigned To tab showing Alex Morgan, the issue date and retained physical assignment history.](../v2.2/screenshots/stage-6-7-approved/physical-device-assigned-light.png)

*TEST-070-DESKTOP is assigned to Alex Morgan; the same Device retains its physical assignment history.*

## Before An Initial Assignment

You need **Devices Edit**, with Devices enabled. Starting from Staff Details also requires Staff Members Read. Device Details provides a restricted recipient picker without requiring broad Staff Members or Departments access.

Only **Workstation PC**, **Laptop** and **Printer** qualify for initial allocation. A Device must:

- be physical and have **Active** status;
- have no earlier Device assignment and no recorded equipment-stock history;
- still match the saved version selected in the form; and
- have no active editing reservation when saved.

Choose an **Active** Staff Member or one or more non-archived Departments. A person's login is optional and does not determine equipment eligibility. Other Device types, virtual machines and previously assigned or stock-recorded Devices cannot use this route to bypass stock, preparation or history safeguards.

See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md) and [Optional Features](Optional-Features-and-Link-To-IPAM.md) for access controls.

![AST-LAP-015 Assigned To with Unassigned status and Assign Device action.](../v2.2/screenshots/batch-7d/unused-device-unassigned.png)

*AST-LAP-015 is an independent Device with no current holder or physical stock receipt. Initial allocation is available only while it remains eligible.*

## Assign From Staff Details

This route allocates one or several eligible existing Devices to one person together.

1. Open **Staff → Staff Members**, find the correct active person and choose **View Details**.
2. Under **Assigned Equipment**, choose **Assign Equipment**.
3. Use **Find Existing Devices** to search Device names. Tick intended Devices under **Devices** and review **Devices Selected**.
4. Check every selection belongs with this person. Selection is retained while searching another name; deselect anything added accidentally. Up to 100 Devices can be submitted together.
5. Choose **Confirm Assignment**.
6. Review **Assigned Equipment** and **Assignment History** in Staff Details. Open a Device's **Assigned To** tab to see the same holder and history.

The server validates all selected Devices before saving any assignment. If one changed, is being edited or became ineligible, the entire selection is rejected; no subset is allocated. Refresh the saved information and review all selections before retrying.

**Cancel** closes the form without allocation after any discard confirmation. **Keep Editing** retains the selection; **Discard Changes** abandons it without allocating any Device. Ticking a Device alone saves nothing. Successful initial allocation records the current date and responsible account; this form does not offer a backdated issue-date field.

### Example: Allocate Two Existing Devices

This example is fictional. **Alex Morgan** needs existing laptop **AC-LAP-07** and printer **AC-PRN-02**, neither having assignment or equipment-stock history. IT selects both and confirms. Both appear against Alex, and each original Device records Alex as its holder. No duplicate inventory or stock receipt is created.

If another technician starts editing AC-PRN-02 before confirmation, the whole allocation is rejected. AC-LAP-07 is not silently assigned alone. IT waits for the edit to finish, refreshes choices and reviews the selection again.

## Assign From Device Details

Use this route to assign one eligible Device to a person or to Departments that share it.

1. Open the existing Device Details view and select **Assigned To**.
2. Check **Current Assignment**. Choose **Assign Device** when initial allocation is available.
3. Set **Assign To** to **Staff Member** or **Department**.
4. For a Staff Member, search **Find A Recipient** and choose one person under **Recipient**. For Departments, use **Find A Department** and tick each applicable name. Your selections stay checked while you search for another name.
5. Choose **Confirm Assignment**.
6. Check the current holder, Issue Date and **Assignment History** on the same tab.

The recipient picker reveals only eligible recipient names and identifiers needed for the action. It does not grant access to directory contacts, login details or roles. If someone is missing, ask an authorised directory user to check status rather than selecting another person's record.

Departments share one custody period. Each selected Department has equal access to the Device under its existing membership and permissions. [Departments And Shared Equipment](Departments-and-Shared-Equipment.md)

![Assign Equipment dialogue selecting Department custody and Accounts for AST-PRN-01.](../v2.2/screenshots/batch-7d/assign-printer-department.png)

*This unsaved assignment selects Accounts for one shared physical printer. Membership affects access, rather than creating another physical issue.*

![Assign Device recipient selection with a changed or reserved Device rejection.](../v2.2/screenshots/batch-7d/initial-allocation-rejected.png)

*A real edit reservation invalidates this initial allocation. The complete selection is rejected; Alex does not receive a partially saved assignment.*

## Change The Departments Sharing A Device

1. With **Devices Edit** and Devices enabled, open an assigned Workstation PC, Laptop or Printer and choose **Assigned To → Manage Departments**.
2. Confirm the current selections. Search **Find A Department** and tick each Department you need to add. Clear any Department you need to remove. An archived Department already assigned can stay selected or be removed.
3. Keep at least one Department selected. If the Device is physically returning or changing custodian, follow [Physical Return, Reissue And Direct Handover](#physical-return-reissue-and-direct-handover).
4. Review the list and choose **Save Changes**. For example, add Sales to the Main Office Printer currently used by Accounts while it stays in the same room and custody. Both groups can find the original printer, and existing Department tickets for its current custody period become available to eligible Sales members.
5. Check **Current Assignment** and **Assignment History**. The history shows who added or removed each Department and when. Stock quantities and physical issue history stay as recorded.

Choose **Cancel** to leave. If the selection changed, choose **Keep Editing** to return or **Discard Changes** to keep the saved Departments. If a change is rejected because the Device or its assignment changed, reopen **Manage Departments** and check the current selections before saving again. New assignments to archived Departments are unavailable until reactivation. [Ticket confidentiality and access](Service-Desk-Tickets.md#shared-device-ticket-confidentiality)

![Manage Departments for a Device shared by Accounts, Sales and HR](../../../development-handovers/evidence/stage-6-4/screenshots/manage-departments-desktop-light.png)

*Search and tick the Departments sharing the Device, then choose **Save Changes**. The current form describes the custody period for the selected Departments.*

## Read Current Assignments And History

In Device Details → **Assigned To**, **Current Assignment** shows the present holder or **Unassigned**. **Unassigned** means nobody is recorded as the current holder. It does not tell you whether IT has the equipment or whether it is ready to issue.

**Assignment History** preserves the original Staff Member/Department label, Issue Date, Return / End Date and responsible account. Returns, write-offs and direct handovers close the relevant relationship without erasing it. Current labels follow recipient renames; historical labels retain names recorded at the time.

Device Details → **Assigned To → Assignment History** keeps **Physical Assignment History** and any **Department Assignment History** in their existing tables. When authorised equipment movements exist, a separate **Equipment Movement History** table shows **Date**, **Movement**, **Device / Equipment**, **Quantity** and **Recorded By**, in that order. Each row retains the original date, movement, historical equipment name, quantity and responsible account. A historical name may differ from the Device's current heading. Existing source order is retained; this view does not introduce sorting or filtering. No extra movement table appears when there are no authorised movement records.

On a narrow screen, scroll the movement table horizontally. Keyboard users can focus the named table region and use the arrow keys to reach overflow. Viewing requires the existing independent Devices and IT Assets access for their respective information; Read access does not add assignment or stock-editing actions. Hidden movements are not proof that equipment has no history. The Staff Details history keeps its existing presentation.

![Device Assigned To tab showing a separate five-column Equipment Movement History table with a former Device name on the registration row.](../../../development-handovers/evidence/history-racks-poe/after-history-device-light-1440.png)

*The current heading is Fictional History Laptop. Its older registration row still shows History Laptop, the name recorded at the time.*

![Unassigned printer with no Device assignment history and separate Equipment Prepared and Equipment Returned entries.](screenshots/returned-printer.png)

*Fictional Returned Printer is Unassigned. No Device assignment is recorded. Equipment Movement History shows separate entries for Equipment Returned and Equipment Prepared on 9 December.*

Staff Details shows a person's current equipment and corresponding history. Department Details → Equipment shows each Device shared with that Department, plus any outstanding IT Assets issued to it. Staff personal assignments remain in Staff Details. With independent IT Assets access, genuine stock movements appear alongside the original relationships. Hidden stock information must not be interpreted as an absence of stock history.

Devices with assignment history are protected against ordinary deletion and inventory replacements that would remove those relationships. The administrator’s separate Clean Start operation clears those records and their history along with the rest of the operational data. [Clean Start](Service-Desk-Administration.md#clear-operational-data-with-clean-start)

Follow AST-LAP-014 through the November return and reissue. Compare the editor and reader views while Sarah holds it, then check the history after retirement.

![AST-LAP-014 Assigned To showing Alex Morgan as the current holder and the separate movement history.](screenshots/laptop-alex-assignment.png)

*Sam registered AST-LAP-014 on 4 November and issued it to Alex on 5 November. Assignment History shows who holds it. Equipment Movement History also shows registration.*

![AST-LAP-014 Assigned To showing Sarah Lewis as the current holder and Alex Morgan’s closed assignment.](screenshots/sarah-custody.png)

*Alex returned AST-LAP-014 on 12 November. After preparation, Sam issued it to Sarah on 13 November. Alex’s assignment stays in history.*

![Read-only AST-LAP-014 Assigned To with current Sarah and ended Alex custody and dated movement history.](screenshots/sarah-read-only.png)

*With Devices Read and IT Assets Read, you can see the same assignments on 13 November. You cannot reassign, return, write off or edit the laptop.*

![Retired and Unassigned AST-LAP-014 showing Sarah and Alex’s closed assignments and a separate write-off entry.](screenshots/retired-history.png)

*Both assignments have ended. The 26 November write-off stays in Equipment Movement History after the separate change to Retired.*

## Physical Return, Reissue And Direct Handover

### A Device Physically Comes Back

1. Check what was actually handed back. Do not record missing equipment as physically returned.
2. Open **Device Details → Assigned To → Return Equipment**, where offered, with **Devices Edit** and **IT Assets Edit**, both features enabled.
3. Follow [Return Equipment](IT-Assets-Issue-Return-and-Write-Off.md) for physical receipt, applicable checks, readiness and damaged/write-off disposition.
4. Check the closed original assignment and retained Device identity/history. A returned Device may await preparation; it is not automatically deployable.
5. Use [Reissue Existing Device](Device-Stock-Registration-and-Reissue.md) only when the registered Device is genuinely held, unassigned and Ready To Issue, with outstanding associated equipment resolved.

Return Equipment also supports eligible previously deployed physical Devices that currently have neither an assignment nor stock history, with explicit confirmation of actual receipt. Follow the stock guide; do not invent an initial holder or a separate Place In Stock action.

### The Device Goes Directly To Another Holder

1. Open **Associated Equipment** and resolve every outstanding explicitly linked accessory through actual return/disposition or an appropriate Write Off. Accessories do not transfer automatically.
2. Open **Assigned To → Reassign Device** when eligible.
3. Choose **Recipient Type**. For a single holder, use **Find A Recipient** to choose the new Staff Member or Department. The current holder is omitted from that list. For an eligible shared Device, search and tick the new Department selection under **Departments**. You can retain a Department as part of a changed shared selection, for example by selecting Finance and Facilities when Finance currently holds the Device.
4. Enter **Date Reassigned** and any **Reassignment Note (Optional)**. The date cannot precede the original issue or be in the future.
5. Complete the displayed **Preparation Checks** for that Device type. Computers require **Checked Working** and **Data Wiped / Reset**; other equipment uses its applicable working, condition and data-clearing checks.
6. Choose **Confirm Ready And Reassign** only after completing those checks.
7. Review the new current holder and closed previous assignment.

The old holder stays recorded until the complete save succeeds. Cancellation or rejection leaves that holder unchanged. Successful handover retains identity and saves checks, dates, actors and old/new relationships together. It creates no storeroom receipt, held-stock increase or fictional Ready stock.

If the Device or current holder changes while the form is open, reopen **Reassign Device** from the refreshed **Assigned To** tab. Check current custody before choosing the new recipient. The server rejects an unchanged selection.

On a narrow screen, scroll inside **Reassign Device** to reach the preparation checks and the **Cancel** and **Confirm Ready And Reassign** buttons.

![Reassign Device in desktop light mode. The form shows the fictional laptop, the selected new Staff holder and the preparation checks.](../v2.2/screenshots/stage-6-6-batch-1/direct-handover-devices-only-desktop-light.png)

*Check the new holder and complete the preparation checks before you confirm the handover.*

Devices-only handover needs Devices Edit. A Device with recorded stock history also requires IT Assets enabled and IT Assets Edit. Use [Associated Equipment And Direct Handover](Associated-Equipment.md#reassign-a-workstation-directly) for the full missing-accessory scenario and recovery guidance. [Correct Movement](IT-Assets-Correct-Movement.md) handles eligible stock-recording mistakes separately. A new holder can raise a separate ticket after a valid assignment. [Ticket privacy after handover](Service-Desk-Administration.md#what-happens-to-service-desk-tickets-when-equipment-changes-hands)

![Device Details showing current custody, an ended assignment and Movement History after direct handover.](../v2.3.3/screenshots/device-current-custody-and-movement-history.png)

*In the 21 December handover example, Fictional History Laptop passes from Morgan Reed to Ellis River without a stock return. The earlier assignment remains visible.*

## My Equipment

My Equipment is for a person signing in with a login linked to an active Staff Member. It does not require or grant general inventory or directory rights.

1. Sign in using your own linked login.
2. Open **My Account → Overview**, then select **Open My Equipment** in the **My Equipment** card. The same destination is available from **Workspace → My Equipment** in the sidebar. If the card is missing, ask your administrator to check that your login is linked to an active Staff Member and that Devices or IT Assets is enabled.
3. Read **Assigned To Me** for Devices and outstanding IT Assets assigned directly to you.
4. Read **Shared With My Department** for equipment assigned to your current Department. Viewing it does not make you the personal holder.
5. Report an incorrect item or quantity to an authorised IT user, using its name and the relevant facts. This personal screen has no Issue, Return, Reassign or Write Off controls.
6. To ask IT for help with listed equipment, select **Report A Problem** on the item. Confirm the preselected **Device / Asset**. On a Department Device or its associated accessory, read the confidentiality warning before completing **Subject**, **Description** or adding a file. Complete **Ticket Category** and the required fields. Add a permitted file if helpful. Select **Create Ticket** to save, or **Cancel** to return to My Equipment. Follow the saved reference in **My Tickets** for personal equipment or **Department Tickets** for shared equipment. [Full ticket instructions](Service-Desk-Tickets.md#raise-an-equipment-linked-ticket)

**My Tickets** is separate from **My Equipment**. A linked Staff user can raise a [General IT Request](Service-Desk-Tickets.md#raise-a-general-it-request) without equipment or an equipment feature.

### Find Equipment And Open Details

![My Account Overview showing Open My Equipment, an empty Email Address field and an amber Not Verified badge.](../v2.3.3/screenshots/my-equipment-shortcut-amber-desktop-light.png)

*The Open My Equipment shortcut takes you to the personal and Department equipment lists. It does not grant additional access.*

1. In **Search Equipment**, enter part of a name, type, manufacturer, model or operating system. Use **Equipment Type** or **Equipment Kind** to narrow both tables. **Clear Filters** restores the full list your account can see.
2. On a narrow screen, **Details** and, where available, **Report A Problem** appear beside or below the equipment name. Scroll each table horizontally to view the other equipment information, including **Assigned Date**.
3. Select **Details** for an item. Device details can include the serial number and operating system. For a Laptop or Workstation PC, **Recorded Installed Software** lists eligible application names recorded on that Device. You see the ordinary operating system recorded for the Device. Software can appear under its current local name even after archiving. Entries without an identifiable name are omitted. Check with IT if the list differs from what is installed today. An IT Asset shows its outstanding quantity where applicable.
4. Choose **Close** or press Escape to return to the table. **Report A Problem** opens the existing ticket form with the equipment selected. If the assignment changed before you opened Details, the dialogue may say the equipment is no longer available. Reopen My Equipment to refresh the list.

![My Equipment with the Studio Laptop in Assigned to Me and a printer and its associated cable in Shared with My Department.](../../../development-handovers/evidence/stage-6-6-batch-2/screenshots/my-equipment-desktop-light.png)

*The Assigned To Me and Shared With My Department lists show current custody. The cable quantity is the outstanding quantity. These equipment examples preserve the original scenario. Current brief labels include Assigned To Me and Shared With My Department.*

The employee Details view excludes network configuration, licence keys, credentials, private notes, stock totals and former holders.

If the recorded software list is long, scroll inside **Details** to reach the actions. Escape closes the details and returns keyboard focus to the equipment row's **Details** button.

The server checks the active Staff link and current custody on every request. Without a current Department there is no Department-shared list. A Left Company or unlinked Staff record gives no self-service equipment visibility. Left Company also disables its linked login and revokes sessions/proofs; reactivation leaves login enabling as a separate administrator decision. Authorised IT staff can still resolve outstanding assignments. A current Department member can see equipment still shared with their archived Department until an authorised change ends that relationship.

Devices and IT Assets obey independent feature switches. Disabling one hides its equipment and blocks its protected actions while preserving saved relationships. Ordinary baseline Staff access therefore exposes personal/shared equipment without opening the organisation's inventory pages.

### Visibility, Empty Results And Permission Changes

**No Matching Equipment** means the filters excluded the records already available to you: select **Clear Filters**. **No Equipment Available** means no current records were returned for that personal or Department section. Missing manufacturer/model/serial fields show **Not Recorded**; a Laptop or Workstation PC with no eligible recorded software shows **No installed software is recorded for this Device.** These are recorded inventory facts, not live detection results.

If **Equipment could not be loaded. Please try again.** appears below the search controls, choose **Try Again** beside that message. The personal and shared equipment sections return after a successful read, and you can resume searching. If the message remains, check your connection or ask IT to review access.

Details reloads authorised equipment before displaying it. A failed read or changed assignment or Department membership can produce **Equipment details could not be loaded or are no longer available. Close and reopen Details to try again.** If the equipment is still unavailable, check your current My Equipment list and ask IT to review access. A row in an older page does not give you continued access. Caffoot Lite cannot take back information someone has already seen or captured.

Removing general Devices/IT Assets Read does not, by itself, remove an active linked person's personal My Equipment access. It removes the corresponding general inventory permission; self-service still follows current custody, membership, feature switches and valid sign-in. Role/permission changes can revoke sessions, requiring a fresh sign-in. Disabling the account ends its sessions and blocks all authenticated access. Disabling Devices hides Device records and Device-linked accessories; independently issued IT Assets remain subject to IT Assets being enabled. Disabling IT Assets hides its issues while enabled Devices can remain visible.

Only the permitted Device name/type, manufacturer/model, serial number, recorded operating system, assignment date and eligible Laptop or Workstation PC software names are returned for self-service. IT Asset rows expose their permitted description, issue date and outstanding quantity. IP/MAC addresses, network settings, licence keys, credentials, private notes, Supplier/purchase details, lifecycle records, stock totals and former-holder history are not supplied by this view. The list shows software recorded from the catalogue. It omits entries that no longer match the catalogue and anything recorded as **Other / Not Listed**.

### Example: A Partial Return And Department Move

For this return exercise, **Priya Shah** in Accounts holds a laptop and two quantity-tracked adapters personally. In the shared printer example in the Departments guide, Accounts holds the adapters. Accounts holds a shared printer. Assigned To Me shows Priya's laptop and **Quantity: 2** adapters; Shared With My Department shows the printer.

IT records one adapter's actual return. Priya's next My Equipment request shows one outstanding adapter, rather than the original two. If Priya moves to Sales, the Accounts printer disappears from the shared list. The remaining adapter and laptop stay personally assigned to Priya, and the printer remains assigned to Accounts. Nothing is duplicated or physically returned by the membership change.

Marking Priya **Left Company** disables her linked login, revokes its sessions/proofs and removes self-service equipment visibility while retaining outstanding assignments for authorised IT staff. **Reactivate** alone does not enable the login. IT records actual return, write-off or handover separately. [Linked account security](Roles-Section-Permissions-and-MFA.md#employment-status-and-linked-login-security)

The following historical examples show the equipment each person can see. In the membership example Priya starts with no personal equipment. The adapter return above is a separate exercise.

![Employee-safe equipment Details with recorded hardware fields and Close and Report A Problem.](../v2.2/screenshots/batch-7e/employee-safe-device-details.png)

*Employee Details offers a safe recorded-equipment summary. It does not grant access to network identities, Supplier purchase information, private IT notes or protected historical records. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

![Priya’s My Equipment before changing Accounts membership, showing the shared AST-PRN-01 printer.](../v2.2/screenshots/batch-7e/priya-membership-before.png)

*Priya’s current Accounts membership grants the shared Accounts printer. This preserved view precedes her membership change and moves no physical equipment. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

![Priya’s My Equipment after moving to Sales, with personal AST-LAP-016 and no Accounts shared printer.](../v2.2/screenshots/batch-7e/priya-membership-after.png)

*Priya is now in Sales. The unchanged Accounts printer is absent; AST-LAP-016 is a separately recorded personal first issue. Membership did not move the Accounts printer or confer an IT role. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

![Employee-safe AST-LAP-016 Details with Windows 11 Pro and recorded Google Chrome, without private IT fields.](../v2.2/screenshots/batch-7e/employee-recorded-software.png)

*Priya’s permitted Details shows recorded Windows and Google Chrome names for her current AST-LAP-016. Private IT notes are excluded. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

![Earlier Equipment Details showing an unavailable equipment message after Priya lost Accounts membership.](../v2.2/screenshots/batch-7e/r2-equipment-details-denied.png)

*After Priya moves from Accounts to Sales, the Accounts printer is no longer available to her. Opening Details from an older list checks current access and displays the unavailable message; refresh the list to see current equipment.*

![Sarah’s My Equipment showing current AST-LAP-015 and its outstanding associated keyboards.](../v2.2/screenshots/batch-7e/sarah-current-equipment.png)

*Sarah’s current list contains independent AST-LAP-015 and its explicit keyboard issue. Sarah has no current issue of AST-LAP-014. Other holders’ IT history stays private. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

![Employee-safe USB Keyboards Details showing outstanding quantity two and safe equipment fields.](../v2.2/screenshots/batch-7e/employee-safe-asset-quantity.png)

*The employee asset summary shows only Sarah’s outstanding quantity and safe identity fields, not full stock totals, Supplier details or movement history. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

In this earlier handover exercise Alex has a Northlight laptop and Office Mouse. Resolve the mouse before handing the laptop to Accounts. Here the laptop goes to the Department instead of returning to stock for Sarah.

![Alex’s My Equipment with personal laptop and mouse and shared Accounts printer.](../v2.2/screenshots/batch-7c/alex-before-handover.png)

*Alex sees the personally assigned AST-LAP-014 and outstanding mouse, plus the Accounts printer shared through current membership. This is the preserved pre-handover state. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

![Alex’s refreshed My Equipment list with AST-LAP-014 shared with Accounts after the real personal-to-Department handover.](../v2.2/screenshots/batch-7e/r1-alex-department-equipment.png)

*In this alternative handover example, AST-LAP-014 moves from Alex to Accounts. Alex remains an Accounts member, so the refreshed list shows it under Shared With My Department rather than Assigned To Me. The illustrated equipment view is historical. Current controls and brief labels use the capitalisation shown in the steps above.*

## Troubleshooting And Recovery

| Problem | What To Check Or Do |
| --- | --- |
| Assign Device is absent | Check Devices Edit, the feature switch, physical type, Active status and history. Use the appropriate stock/reissue route for previously recorded equipment. |
| The Device is missing from Find Existing Devices | Search its name more specifically. Infrastructure, virtual, previously assigned and stock-recorded Devices are excluded from initial allocation. |
| Confirmation reports a changed/edited Device | No selected assignment was saved. Refresh choices after the other edit finishes and review the whole selection. |
| A recipient is missing | Check Active Staff/non-archived Department status. Equipment eligibility and login availability are separate. |
| Reassign Device or Reissue Existing Device is unavailable | Review required rights, actual custody/readiness and unresolved Associated Equipment, including earlier holders' history. |
| My Equipment is empty | Check that the login is linked to an active Staff Member, then check current assignments and feature switches. A Staff record alone creates no assignment. |
| Shared equipment changes after a transfer | It follows current Department membership. Verify membership rather than creating duplicate personal assignments to restore former visibility. |
| A request loses its response | Reopen current assignment and history to establish the saved state before repeating an action. |

When you submit a change, Caffoot Lite checks that you are still signed in and have permission, that the selected recipient is eligible and that the saved equipment details still allow the change. Leaving a form open does not reserve permission to save it later.

## Related Guides

- [Staff Members](Staff-Members.md)
- [Departments And Shared Equipment](Departments-and-Shared-Equipment.md)
- [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md)
- [Associated Equipment](Associated-Equipment.md)
- [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md)
- [Correct Movement](IT-Assets-Correct-Movement.md)

[← Guide Index](README.md)

[Connected Equipment Example: Supplier, Stock, Assignment And Later Use](Connected-Equipment-Journey.md).
