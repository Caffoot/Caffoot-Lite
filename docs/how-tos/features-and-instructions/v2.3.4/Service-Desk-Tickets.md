# Service Desk Tickets

## Start With A Task

- **Request help:** [Raise a General IT Request](#raise-a-general-it-request), [report a problem with equipment](#raise-an-equipment-linked-ticket) or [reply to IT](#reply-to-it-or-reopen-a-ticket).
- **Respond as IT:** [Find a ticket in the IT queue](#find-tickets-in-the-it-queue), then [assign, pause, resolve or reopen it](#assign-pause-resolve-or-reopen-a-ticket).
- **Not sure who can see a ticket?** Check [ticket visibility](#who-can-see-a-ticket) before including private information.

For an illustrated example, [follow one laptop ticket from the first report to the fix](Connected-Service-Desk-Journey.md). Your ticket number and the categories your team uses may differ.

## Raise A General IT Request

1. Open **My Tickets** from **My Account** or the sidebar and select **Create Ticket**. You need an active login linked to your Staff record, not assigned equipment.
2. Choose **General IT Request** as the **Ticket Type**. The form selects it automatically if no eligible equipment is available. Choose a **Ticket Category** such as **General Question** (if available), enter a **Subject** and **Description**, then attach any useful files. There is no equipment or affected-software field.
3. Select **Create Ticket** and keep the ticket number. The request appears in **My Tickets**, even when Devices and IT Assets are off. It does not appear in **Department Tickets** or on equipment records. Use the same reply and reopening controls as for permitted equipment tickets.

For example, Morgan asks how to set up workshop email without choosing a laptop. Morgan and authorised Service Desk staff can see the request. Department membership does not give colleagues access. IT-only notes stay private.

IT staff with **Service Desk Edit** can also open **IT Service Desk → Create Ticket**, choose **General IT Request** and select an active Staff member as **Requester**. The ticket records the requester separately from the IT user who created it. If the Staff member has no active linked login at creation, the request stays IT-only; adding a login later does not expose it.

These fictional installations number their tickets independently. Several examples start at SD-0001. Check the requester, equipment and subject with the number. For one continuous case, follow Alex’s SD-0048 in the linked support guide.

![Create Ticket in My Tickets showing General IT Request, subject, description and an optional attachment without equipment fields.](../v2.3.2/screenshots/general-it-requests/personal-request-desktop-light.png)

*Use General IT Request for questions or help that do not need an equipment record.*

## Check Which Equipment Is Assigned To You

A service ticket records a problem or a piece of support work on an existing Device or IT Asset. A laptop might be assigned directly to you, while a shared printer might be assigned to your Department.

1. Sign in with the account linked to your active Staff Member record. Complete any multi-factor authentication (MFA) that your account requires. An enabled Devices or IT Assets feature is needed for the corresponding equipment. [Access and feature checks](Service-Desk-Administration.md#verify-employee-access)
2. Open **My Equipment**. Check **Assigned To Me** for your own equipment and **Shared With My Department** for equipment held by your current Department.
3. Check that the item in the list is the one you use. If it is missing, ask IT to check its assignment, your Staff account link and your Department membership. IT can arrange a genuine assignment if appropriate.
4. Choose **Report A Problem** on the equipment row, or open **My Tickets → Create Ticket** and select the equipment there. Both open the same form. If you started in **My Equipment**, check the preselected item.

For examples of directly assigned and shared equipment, see [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md) and [Departments And Shared Equipment](Departments-and-Shared-Equipment.md).

If you open **Create Ticket** without an equipment link and no equipment is available, the form defaults to **General IT Request**. Ask IT to check your assignment if you need a ticket linked to a specific item. A failed load is reported separately.

If you open **Report A Problem** for equipment that is no longer available, the form does not choose a replacement. Select another authorised **Device / Asset** before using **Create Ticket**, change **Ticket Type** to **General IT Request** if the request does not need equipment, or select **Cancel**.

<a id="raise-a-support-request"></a>

## Raise An Equipment-Linked Ticket

1. Select the affected **Device / Asset**. The choices identify equipment assigned to you and equipment shared with your current Department. If you have several issues of the same IT Asset, check the issue shown in the picker. Ask IT to check your assignment if the correct equipment is missing.
2. Select one **Ticket Category**. It starts empty. Choose **Other / Not Listed** if the list has no suitable category. **LAN / Shared Drive Issues**, **Email / Sending & Receiving Issues** and **Other / Not Listed** are at the end.
3. If you choose **Software / Applications** for a Laptop or Workstation PC, **Affected Software (Optional)** appears. Select an application recorded on that Device, choose **Other / Not Listed** for an unlisted application, or leave it blank. If you see **Previously Recorded Software (Name Not Recorded)**, the original software name is unavailable. Choose it only if it applies, or choose **Other / Not Listed**, and describe the application if you know its name. Only recorded applications appear alongside the fallback option. An archived title can still appear if recorded, and you may see its current local name. Later catalogue changes leave the original ticket history intact.
4. If a **Confidentiality Warning** headed **Department Ticket** appears, read it before entering details or selecting files. Enter a **Subject** of up to 120 characters, such as *Teams calls drop after waking*. In **Description**, use up to 3,000 characters to explain what you expected, what actually happened and which steps bring the problem back.
5. Use **Attachment (Optional)** if a file will help IT. The form accepts PNG, JPG/JPEG, PDF, TXT, DOCX or XLSX. Each file can be up to **10 MB**, with **100 MB retained across the ticket**. Eligible current Department members can read the original report and download permitted attachments for the Device’s current custody period.
6. Select **Create Ticket**. The confirmation gives you a ticket number such as `SD-0006`. The ticket starts **Open**, **Medium** priority and **Unassigned**. Look in **My Tickets** for personal equipment or **Department Tickets** for shared equipment. **Cancel**, the header close button or Escape leaves the form without creating a ticket. If you have changed the form, choose **Keep Editing** to retain it or **Discard Changes** to leave without saving.

If the form reports problems, correct each highlighted or named field and submit again. If the file is rejected, use the correct file format or remove it. If a Device, assignment or software choice changed while you had the form open, reopen the form to load its current choices. A definitive rejection leaves the ticket and its attachment unsaved. If the connection drops before you get a result, check the ticket list or history before trying again.

Keep the reference shown after you submit. A new personal or Department request can alert the configured IT mailbox. The confirmation means the request was saved. You can look it up in Caffoot Lite whether or not an email arrived.

![Create Ticket with Equipment-Linked Ticket, Workshop Laptop and Other / Not Listed under Affected Software.](../v2.3.2/screenshots/employee-equipment-ticket-with-software-desktop-light.png)

*Choose a recorded application, or choose Other / Not Listed and describe the application in the request.*

![Create Ticket opened from My Equipment with Equipment-Linked Ticket and the fictional Reception PC already selected.](../v2.3.2/screenshots/employee-equipment-ticket-from-my-equipment-desktop-light.png)

*Report A Problem preselects the equipment. Nothing is saved until you select Create Ticket.*

![My Tickets showing reference SD-0001 linked to the fictional Reception PC, marked Open, Medium and Unassigned.](../v2.3.2/screenshots/employee-saved-equipment-ticket-desktop-light.png)

*Alex Reader’s personal Reception-PC request starts Open, Medium and Unassigned. My Tickets follows Alex’s current access.*

![Create Ticket warns that the original equipment is no longer available and asks for another Device or IT Asset. Create Ticket is unavailable while no replacement is selected.](../v2.3.2/screenshots/employee-stale-equipment-ticket-replacement-desktop-light.png)

*If **Report A Problem** points to equipment you can no longer access, no ticket is created for it. If another eligible item is available, select it only if it is the item you actually need help with. If the assignment changed after you opened a draft, submission rechecks access and rejects an ineligible item.*

[Full historical capture: equipment assignment changed after the ticket form opened.](../v2.2/screenshots/batch-7e/changed-equipment-ticket-rejected.png)

## Shared Device Ticket Confidentiality

The warning appears when you select a Department-assigned Device or an accessory explicitly associated with its current custody. It applies even when only one Department uses the equipment. It also appears when **My Equipment → Report A Problem** preselects either item and updates when you change the selection.

Keep confidential, personal and sensitive information out of the subject, description, replies and files. For example, report *the Main Office Printer jams after page one* without attaching a print job that contains personnel records. If Accounts shares that printer with Sales later in the same custody period, eligible Sales members can open the earlier ticket, employee-visible replies and permitted files. If Sales is removed, its access ends on the next request. Re-adding Sales during that custody period restores access.

The Device’s current Departments can read new associated accessory tickets raised by eligible employees or by IT. For example, Sales can follow a new ticket about the USB cable associated with the printer once its Department is added to the same custody period. An earlier accessory ticket may be available only to authorised IT if its original audience cannot be verified. Ask IT to look up the original ticket number if you need help with it.

A physical return, reassignment, write-off or reissue ends the previous employee audience. Fully returning an accessory issue also ends employee access to its tickets. Authorised IT can still review the previous ticket. Internal IT notes and their attachments remain in the technician workspace. [Assignment and ticket privacy](Service-Desk-Administration.md#what-happens-to-service-desk-tickets-when-equipment-changes-hands)

![Fictional shared Device selected in Create Ticket, with the Department Ticket confidentiality warning above Subject and Description.](../v2.3.2/screenshots/department-ticket-confidentiality-warning.png)

*Read the warning before writing. It applies to all authorised Departments assigned to the Device during its current custody, not just the Department named beside the equipment.*

## Find And Review Your Tickets

1. Open **My Tickets** in the sidebar. If **My Equipment** is available, **My Tickets** appears beneath it. The **My Tickets** tab shows your eligible General IT Requests and tickets for your current personal equipment assignments. Switch to **Department Tickets** for equipment shared with your current Department. A shared-equipment ticket stays in the Department tab, including when you raised it yourself.
2. Each tab starts with **Open** selected. Choose **Open**, **In Progress** or **On Hold** in **Current Tickets** to change the status filter. The cards show totals for the selected tab even when a search or equipment filter narrows the list. Choose **Closed** or **All Tickets** from **Ticket Status** for other views.
3. In **Search Tickets**, enter a ticket number, subject, requester or equipment name. Choose an item under **Device / Asset** to narrow the list. **Clear Filters** clears both fields, shows **All Tickets** and resets **Sort By** to **Updated · Newest**.
4. Use **Sort By** to choose the newest or oldest update first, or the highest ticket number first. Use **Previous** and **Next** when there are multiple pages. If the table is wider than your screen, scroll it sideways to reach **Actions**.
5. Select a ticket number or **Open**. **Overview** shows the reported problem, equipment, requester, status, category, priority and technician. It also shows the affected software if recorded, the reason for an On Hold ticket and the resolution note for a Closed ticket. **Updates** shows the conversation and permitted files. **History** shows the people and dates behind the employee-visible changes. Select **Close Window** to return to the list.

![Employee Department Tickets showing Shared With My Department and Created By beneath the requester’s name in the Requester column.](../v2.3.3/screenshots/department-tickets-with-creator.png)

*Morgan Reed’s Purchasing desktop request concerns a shared Reception-PC. The ticket starts Open and Unassigned. Created By identifies who recorded it.*

In a ticket list or **Overview**, **Created By** is the person who opened the ticket. **Requester** is separate and may name someone else. A photograph, when available, belongs to the person beside it. Names remain visible; initials are used when no eligible photograph is available.

## Recognise And Read New Replies

The orange numbers help you find replies you have not yet read. They belong to your signed-in account, not to the computer or Department.

1. Look beside **My Tickets** in the sidebar. The number is the total of distinct tickets with unread replies across your permitted personal and Department tickets, not the total number of messages. A ticket counted in both scopes contributes only once. The numbers beside the **My Tickets** and **Department Tickets** tabs are the unread-ticket totals for those individual views.
2. Select the appropriate tab. A number beside a ticket number, such as **SD-0007** with **2**, means that ticket contains two eligible unread replies. The sidebar and tab totals include all statuses and pages, even if the current search or filter hides the ticket. If a badge shows a ticket you cannot find, use **Clear Filters**, check both tabs and move through the pages.
3. Select the ticket number or **Open**. The window opens on **Overview** as before. Its **Updates** tab shows the number of unread replies. Reading Overview or History does not clear the badge, including when Overview displays a resolution note.
4. Select **Updates**. Once the conversation is successfully loaded and displayed, the application records the eligible replies in that loaded conversation as read for your account. The relevant numbers update automatically. A number disappears when the count reaches zero. If a new reply arrives after the loaded snapshot, it remains unread until you load Updates again. A failed conversation load does not mark replies read. If the application reports that it could not mark replies as read, reopen Updates to try again.
5. Select **Close Window** when you have finished. Opening and closing a ticket without reading Updates does not mark it read. You do not need to save a ticket or have technician editing permission just to read an authorised conversation.

The badges refresh on returning to the application, moving between workspaces, relevant successful ticket actions and read acknowledgements, and every 30 seconds while the application is visible. They do not automatically reload your open conversation. Your read receipts persist when you sign out, change browser or sign in on another device.

For example, Casey and Jordan are both current members of a Department with a shared printer. IT sends two visible replies on its ticket. Each account has its own two unread replies. When Casey reads Updates, Casey's count clears; Jordan's remains two until Jordan reads the conversation. A reply you write yourself is not unread for you. Original ticket creation, original attachments, status-only changes and edits to existing replies are not new unread replies. Internal IT notes never contribute to employee counts.

If your Department membership or equipment custody changes, the same existing access rules determine which tickets and replies can appear. An unread badge cannot provide access to an earlier holder's conversation. See [Who Can See A Ticket?](#who-can-see-a-ticket) and [Unread Reply Administration](Service-Desk-Administration.md#understand-unread-indicators).

![Department Tickets showing unread badges on My Tickets, the Department Tickets tab and the ticket itself.](../v2.3.3/screenshots/department-tickets-unread-current.png)

*The sidebar and tab count tickets with unread replies. The badge by the ticket tells you how many replies on that ticket are unread.*

![Morgan Reed’s Overview for SD-0001 on Reception-PC, with Hardware / Physical Damage selected and one unread reply on Updates.](screenshots/display-fault-employee.png)

*Morgan reported a flickering display on the shared Purchasing desktop. Opening Overview leaves the technician’s reply unread. The badge stays on Updates.*

![Employee Updates showing a technician’s question and the Reply To IT field.](../v2.3.3/screenshots/employee-updates-it-question.png)

*Opening Updates marks this employee’s successfully loaded replies as read. Other eligible accounts keep their own unread state.*

![Department Tickets with All Tickets selected, a named technician, an unread badge and Created By beneath the requester’s name in the Requester column.](../v2.3.3/screenshots/department-ticket-assigned-unread.png)

*Compare this assigned request with the Open example. All Tickets includes In Progress requests. This viewer still has an unread update. Created By still identifies who opened it.*

A later IT reply gives Morgan a new unread badge even after Morgan has read Updates. Counts follow current eligible tickets and each account’s read receipts.

## Reply To IT Or Reopen A Ticket

Before sending a reply, check who can read it. Everyone with access to the ticket can see employee replies. On a Department ticket, other authorised current members can also download the attachments.

**If the problem has come back**, check the number of the **Closed** ticket first. In the employee view, **Reopen Ticket** in the details footer acts immediately. There is no second confirmation. Reopen it before replying or adding a file.

An employee who still has access through the personal or Department assignment can reopen the ticket, even if a colleague or IT created it. The ticket returns to **Open** with the same number and technician. You keep the replies, resolution notes and closure history.

1. Open **Ticket Details → Updates**, or choose **Reply To IT** from **Overview** or **History** on an active ticket.
2. Enter your reply under **Reply To IT**. Write up to 3,000 characters. For example, *The printer still leaves a grey mark after replacing the toner*. Add a permitted file using **Attachment (Optional)** if it helps. Select **Send Reply** to add the message to the conversation.
3. Choose an attachment’s filename in **Updates** to download it. A link can stop working if the file is removed, you leave the Department or the equipment changes hands.

Switching between the ticket tabs keeps your unsent reply and selected attachment while you still have access. **Close Window**, the header close button or Escape does not send a reply. If the draft changed, choose **Keep Editing** to return or **Discard Changes** to leave without sending. An unchanged or fully reverted draft needs no discard confirmation.

If **Send Reply** is rejected because the ticket has since closed, review its current details and reopen it before retrying. If a file is rejected, choose a valid file or send the reply without it.

![Employee Updates showing the sent reply, a fictional text attachment and Reply To IT.](../v2.3.3/screenshots/employee-ticket-updates-current.png)

*In this separate attachment example, Morgan has sent a reply with display-note.txt. Eligible Department members can see both. Reply To IT remains available while the ticket is active.*

![Employee Updates showing a technician’s question and the Reply To IT field.](../v2.3.3/screenshots/employee-updates-it-question.png)

*In the earlier example about unread replies, the technician asks about the external display. Use Reply To IT to answer.*

![Closed ticket Updates showing a rejected reply in red and Reopen Ticket in place of the reply form.](../v2.3.3/screenshots/employee-closed-ticket-stale-reply.png)

*In a separate exercise, Morgan asked IT to check the display and cable. The technician replaced the cable and closed the ticket while Morgan was writing a reply. The reply was rejected. Choose Reopen Ticket if the problem continues.*

![Reopened ticket History showing its earlier assignment, update and closure, followed by the reopen.](../v2.3.3/screenshots/employee-reopened-ticket-retained-history.png)

*Reopening preserves the earlier events and the assigned technician. It does not create another ticket.*

## Follow Service Desk Emails

1. Check that the email address in **My Account** is correct and verified. Use the account linked to your active Staff record. [Account email and security](Roles-Section-Permissions-and-MFA.md)
2. When IT adds an update marked visible, puts a ticket **On Hold** or **Closes** it, you may receive an email with the permitted update, hold reason or resolution. For shared equipment, the email goes separately to each eligible current Department member. Your colleague’s address stays private.
3. Select **Open Ticket in Caffoot Lite**. Sign in and complete any required authenticator step. The link opens the permitted ticket view. Use **Updates** to see the conversation and download any file you can access there.
4. If the link no longer opens the ticket, check you signed in with the right account. You can also go to **My Tickets**, choose the personal or Department tab and use **Clear Filters** to find the reference. If your Department or the equipment assignment has changed, ask IT to review the original ticket.
5. When you reply, Caffoot Lite can alert the current technician. If the ticket is unassigned, your reply is saved for the shared IT queue. Reopening can alert the retained technician. To check whether an action was recorded, look at the conversation or history.

![A Department ticket opened from an email link after the employee signs in.](../../../development-handovers/evidence/service-desk-notifications/department-email-link.png)

*The email link here opens a different Department request about a Reception Printer. Access depends on current membership and equipment access.*

## Who Can See A Ticket?

| Equipment Assignment | Employee Ticket Visibility |
| --- | --- |
| General IT Request | The original requester can see it using the same active account linked to the original Staff record. Authorised IT staff can see it in the IT queue. It is not shared with the Department. |
| Assigned directly to you | You can see eligible employee-visible tickets from your current personal assignment in **My Tickets**. |
| Assigned to your current Department | Current members of that Department with an active linked Staff record, a valid sign-in and required MFA can see eligible employee-visible content for the current assignment in **Department Tickets**. Email verification is not required to read an authorised ticket. A ticket you raise for shared equipment appears in the Department view. |
| Unassigned or assigned to someone else | An authorised IT technician can handle the ticket within their equipment permissions. |

A new Department member can see eligible conversations from the same ongoing Department assignment. If you leave that Department, access through its membership ends, including access to tickets you raised there. IT keeps the ticket history. Internal notes, internal hold explanations and attachments to internal messages are restricted to authorised technicians.

For example, if Alex's loan laptop is handed to Reception, the ticket Alex raised while holding it stays with IT. Reception can see eligible tickets raised under its own assignment. If Priya joins Reception while its shared printer stays with Reception, she can see eligible conversations for the printer's current assignment. [Equipment handover examples](Service-Desk-Administration.md#what-happens-to-service-desk-tickets-when-equipment-changes-hands)

## How A Ticket Moves Through Support

A ticket begins **Open**, with **Medium** priority and **Unassigned** technician. The equipment assignment identifies who uses the equipment. The technician assignment identifies who is handling the ticket.

| Status | What It Means |
| --- | --- |
| **Open** | The issue is available for IT to review. A reopened ticket returns to this status and keeps its earlier history. |
| **In Progress** | A technician has been assigned to handle the issue. |
| **On Hold** | IT has recorded why work is paused. The employee-visible reason may help you understand what is needed. |
| **Closed** | IT has recorded a resolution note. Each closure is kept with its own date and technician. |

## When Equipment Or A Ticket Is Missing

If no equipment qualifies, you can still create a General IT Request. For a specific equipment problem, ask IT to check your existing assignment rather than picking an unrelated record.

- **The equipment is missing from My Equipment.** Ask IT to check the genuine equipment assignment and confirm which Staff Member and Department are linked to your account. A disabled equipment feature can temporarily hide its records.
- **A colleague can see a shared ticket that you cannot.** Ask IT to check your current Department membership and the equipment's assignment. The ticket may belong to a previous equipment assignment.
- **An attachment is unavailable.** A download follows the visibility of its message and your current access to the ticket. Ask IT to check the conversation if you still need the file. If you can see the file but cannot download it, tell IT which browser you use and whether you connect directly to Caffoot Lite.
- **A ticket is in Caffoot Lite but email is missing.** Check your verified address and junk folder. Keep using the ticket to track replies and status. Ask IT to check delivery if you expected an employee-visible update, hold or closure email.
- **The equipment was returned or moved.** Earlier conversations stay available to authorised IT. A new problem under an eligible new assignment can have its own ticket.
- **A ticket you expect is missing from the list.** Check both tabs and select **Clear Filters** to show all statuses. If the ticket is still missing, ask IT to check its requester or equipment assignment.
- **Affected Software is missing or an application is unavailable.** The field appears for the Software / Applications category on a Laptop or Workstation PC. Your administrator may have renamed that category. It uses the Device’s recorded applications. If the list could not be loaded, **Affected Software** remains unavailable. Clear and reselect the category or equipment to try the lookup again. After a successful load, choose the recorded application or **Other / Not Listed**. If the optional field is still unavailable, describe the application in the ticket instead.

## Find Tickets In The IT Queue

Sign in with **Service Desk Read** or **Edit**. General IT Requests do not require an equipment grant. To see an equipment-linked ticket, you also need Read access to its enabled equipment section (**Devices** or **IT Assets**). Ask an administrator to check your effective access if the page or expected tickets are missing. [Access and permissions](Service-Desk-Administration.md#give-a-technician-access)

1. Expand **IT** in the sidebar and select **Service Desk**. **Ticket Queue** initially shows **Open** tickets.
2. Select **Open**, **In Progress** or **On Hold** under **Current Workload** to select that status, clear the Assignment filter and jump to the matching part of the Ticket Queue. The cards show totals for your authorised scope, even while a search narrows the table.
   In light mode, the orange border identifies the selected status. Tab adds a navy outline to the control that currently has keyboard focus.
3. Enter a ticket number such as `SD-0001`, subject, requester or equipment name in **Search Tickets**. Use **Status**, **Priority**, **Assignment** or **Assigned Technician** for a more specific view. **All Tickets** includes Closed tickets. **Assigned To Me** uses your signed-in account.
4. Use **Sort By** to order the results by newest update, oldest update or descending ticket number. Use **Previous** and **Next** when the results span more than one page. On a narrow screen, scroll the table horizontally to reach all eight columns.
5. Select a ticket number or **Open Details**. **Clear Filters** restores the default Open queue and newest-first sort.

The IT **Current Workload** and **Ticket Queue** refresh automatically every 30 seconds while the page is visible, and when returning to the browser tab if it is safe to refresh. Your selected filters, sort order and reporting period are retained. Automatic refresh is deferred while using a queue filter, entering custom reporting dates or editing a form, or while a ticket window is open. Keeping keyboard focus on the Reporting Period dropdown alone does not suspend automatic workload and queue updates; the selection and historical report remain unchanged. It pauses in a hidden tab and stops when you leave Service Desk.

If a temporary refresh failure occurs, the last successful results remain visible and the queue shows **Automatic refresh failed. Retrying…**. These results may be out of date until the next successful refresh. If access is withdrawn or the session ends, inaccessible results are cleared or the application returns you to sign-in. The automatic queue refresh does not reload historical reporting or the employee ticket lists.

![The IT Ticket Queue shows search and filters and a fictional open ticket with Created By beneath the requester.](../v2.3.3/screenshots/service-desk-queue.png)

*Filter the queue, check the requester and who created the ticket, then select Open Details.*

<a id="read-unread-replies-in-the-it-queue"></a>

## Recognise New Requests In IT Service Desk

Authorised technicians use **IT → Service Desk** with effective **Service Desk Read**. Equipment-linked tickets also require Read access to the corresponding enabled Devices or IT Assets area. General IT Requests do not require either equipment feature. An active account and any required MFA are still necessary; receiving a badge does not grant access to a ticket.

1. Look beside **Service Desk** in the sidebar. Its number is the total of distinct accessible tickets with unread items, across all statuses, pages and filters. Each original submission counts once for another authorised IT account. Your own submission does not create an unread item for you, and original attachments do not add extra items.
2. In **Ticket Queue**, find the ticket number. Its number counts the unread original request plus eligible replies by other accounts. The accessible label says **unread item** or **unread items**. For example, a new ticket with two original files still starts at **1**. If a reply the technician can see arrives before they read the request, the count rises to **2**.
3. Select the ticket number or **Open Details**. **Overview** and **History** leave unread items unchanged. If a sidebar total includes a ticket hidden by the current status or search, use **Clear Filters**, review **All Tickets** and check other pages.
4. Select **Updates**. The conversation begins with **Original Request**, identifying the recorded author, creation time and description, followed by replies, notes and permitted files. Once that conversation successfully loads and displays, its original request and eligible displayed replies are marked as read for your account. This also works when the ticket has no replies. You do not need editing permission to acknowledge a conversation you can read.
5. Select **Close Window** when finished. Reading does not send a reply, change ticket status or acknowledge another account's unread items. To add an update, use the existing **Add Ticket Update** form and review its employee-visibility choice separately.

![Service Desk Ticket Queue showing two new fictional tickets with one unread original request each and Created By beneath the requester’s name in the Requester column.](../v2.3.3/screenshots/it-queue-unread-original-requests-current.png)

*In this two-request queue, each new request adds one unread item. An attachment does not count as another reply.*

![IT Ticket Updates for Reception-PC showing the original request, a staff-visible update with a text file, and a separate internal IT note.](../v2.3.3/screenshots/it-ticket-updates-original-visible-file-internal-note.png)

*In this separate example, the technician shares display-check.txt with the employee. Only IT can see the note about trying another cable.*

For example, Alex raises a laptop ticket. Sam and Dave can both read that equipment's tickets. Each sees one unread item. When Sam reads Updates, Sam's original-request indicator clears; Dave's remains until Dave reads it. If Dave raises a separate ticket, it creates an original-request unread item for Sam, but none for Dave. Internal IT notes are eligible only in authorised IT views; employee indicators retain their existing reply-only behaviour described in [Recognise And Read New Replies](#recognise-and-read-new-replies).

Tickets already present also contribute an original-request unread item for eligible IT accounts until acknowledged. Previously saved message receipts remain intact. Original submissions are counted separately from reply messages; no extra reply is created. Status-only changes and edits do not create new unread items. A reply arriving after a loaded conversation snapshot stays unread until you load Updates again.

If you see **Unable to mark items as read**, check your connection and reopen **Updates**. Nothing is marked as read if the conversation fails to load, the original request is unavailable or the window changes before the conversation appears.

Badges update when you return, move between screens, complete relevant ticket actions or mark items as read. They also refresh every 30 seconds while the application is visible. This background check does not read conversations. Your own read status survives signing out and restarting.

Each request checks current permissions, equipment features and custody. Ask an administrator to check your access if necessary. Do not widen access just to clear a badge.

For an IT Asset ticket, the ticket heading combines its name and recorded category when both are available. **Equipment & Requester** in the IT view and **Linked Equipment** in the employee view show **Equipment Type** separately. If the category is missing, the heading uses the name alone and the separate field shows **Not Recorded**. If the linked equipment name is unavailable, **Device / Asset** shows **Not Recorded**. Use the ticket reference when asking the Service Desk to check the link.

![Ticket for Board showing Keyboard as the Equipment Type and Peripherals / Accessories as the Ticket Category.](screenshots/ticket-keyboard.png)

*For this separate keyboard request, Board is the asset name, Keyboard is the Equipment Type and Peripherals / Accessories is the Ticket Category.*

In **Updates**, the original request shows its creator and each reply or note shows its own author. Current profile photographs appear only in ticket views you can already access. A former Staff Member is shown by name and initials. This does not make internal IT notes or attachments visible to employees.

![Service Desk Updates showing the morgan.reed original request and a separate reply from the fictional IT owner, with the recorded author beside each.](screenshots/ticket-authors.png)

*Each conversation entry identifies its own author. A photograph never replaces the name.*

## Read Service Desk Activity

With **Service Desk Read** or **Edit**, open **IT → Service Desk**. The reports include General IT Requests even if you have no equipment access. Equipment-linked figures include only tickets for equipment you can read in enabled sections. For example, if you can read Devices but not IT Assets, you see General IT Requests and eligible Device tickets.

1. Use **Current Workload** for live **Open**, **In Progress** and **On Hold** totals. Select a card to filter the **Ticket Queue**. Changing the reporting period leaves these workload totals at their current live values.
2. Under **Service Desk Activity**, choose **Today**, **Last 7 Days**, **Last 30 Days**, **This Month**, **This Year** or **Custom Date Range** in **Reporting Period**. The first visit uses **This Month**. The app remembers each technician’s selection and last valid custom dates, including both visible **From** and **To** values after signing out and back in. The rolling periods include today and the preceding 6 or 29 calendar days.
3. For **Custom Date Range**, enter both **From** and **To**. Both dates are included, and **To** must be on or after **From**. The figures update when both dates are valid. Reporting dates follow the installation time zone. If Caffoot Lite cannot confirm a reporting-period change, reload the report and check its saved period before trying again.
4. Read **Tickets Created**, **Closure Events**, **Tickets Reopened** and **Average Resolution Time**. Then read **Technician Activity** for **Work Started** and **Tickets Closed** in the same period.

![Service Desk showing Current Workload, a Custom Date Range, activity totals and Technician Activity.](../../../development-handovers/evidence/milestone-01-service-desk-corrections/restored-populated-dates.png)

*In this separate report for 27 November 2026, Alex Morgan is a technician. Four tickets were created, two closures recorded and one ticket reopened. The average resolution time is one hour. Current Workload remains live.*

### What The Figures Count

- **Tickets Created** counts each ticket on its creation date. **Closure Events** counts each resolution attempt that actually closed during the period. **Tickets Reopened** counts each actual reopening on its own reopening date. For example, if one ticket is created, closed, reopened, closed and reopened again within a period, the figures are **1 ticket created**, **2 closure events** and **2 reopenings**. The ticket retains one number.
- **Work Started** records the actual technician who wrote the first new IT support update in the attempt, whether internal or employee-visible. A closure with its required visible resolution note can be the first genuine action. Assignment, an automatic move to In Progress, a priority or category change, a hold or resume, and reopening by itself add no Work Started count. After reopening, the next genuine action can begin that attempt’s work.
- **Tickets Closed** records the actual technician who closed the attempt. For example, Alex assigns a ticket to Sam, Sam writes the first support update, and Dave closes it. Alex has **0 / 0**, Sam **1 / 0**, and Dave **0 / 1** for **Work Started / Tickets Closed**. If Sam closes a fresh attempt with a resolution note and no earlier support update, Sam records **1 / 1** for that attempt.
- **Average Resolution Time** uses the eligible working time of attempts whose closures fall within the period. With no closures, it shows a dash while counts continue to show their values, including **0**. A genuine zero working-time measurement appears as **0h 0m**. If a closure lacks a complete measurement, the average shows a dash with an explanation. The closure still counts.
- When the installation time zone is missing or invalid, period reports show an unavailable message. Ticket operations and **Current Workload** continue. Ask your administrator to [configure the installation time zone](Service-Desk-Time-Zone.md). After correction, activity counts are available again. Time spent in attempts with unknown time zone history remains unmeasured. [Working-time examples](Service-Desk-Administration.md#understand-working-time-measurements)

## Create An Equipment Ticket

You need **Service Desk Edit** and access to the Device or IT Asset you want to select. For example, if the Reception printer leaves streaks, use the existing **Printer-015** record.

1. Open **IT → Service Desk → Create Ticket**.
2. Choose **Equipment-Linked Ticket** as the **Ticket Type** and select a **Ticket Category**. The category starts empty. Use **Other / Not Listed** if no listed category applies.
3. Select the real **Device / Asset** below. For stock with several current issues, select the correct recipient and issue. For a Device registered from stock, use its Device record.
4. Enter a **Subject** such as *Reception printer leaves streaks*. In **Description**, record what happened and how to reproduce it. The subject can contain up to 200 characters and the description up to 16,000.
5. Optionally add supporting files using **Attachments (Optional)**. The original request and its files follow the equipment’s verified assignment. Check the files for information that the authorised employee audience should not see.
6. Select **Create Ticket**. A successful ticket appears in the Open queue with **Medium** priority and an **Unassigned** technician. **Cancel**, the header close button or Escape leaves the form without creating a ticket. If the form changed, confirm whether to keep editing or discard it.

For either IT ticket type, correct each invalid field beside its message. Keyboard focus goes to Ticket Category if it is the first invalid visible field, before the equipment or requester further down the form. If the equipment disappears or the category is unavailable, reopen the form and select a current option. Ask IT to correct an equipment assignment rather than choosing a different item. If the server rejects a file, change the selection and submit again. The form saves the ticket and its files together.

![Create Ticket with Equipment-Linked Ticket and the empty Ticket Category side by side, followed by Reception-PC, Subject, Description and Attachments.](../v2.3.2/screenshots/it-create-equipment-linked-ticket-desktop-light.png)

*This unsaved form has Reception-PC selected. For the printer example, select Printer-015 instead. Choose the category before saving.*

If no authorised equipment is available, **Create Ticket** defaults to **General IT Request**. To report a problem against equipment, check the real record and your equipment access before reopening the form. A failed load is shown separately.

## Review And Correct Ticket Details

The ticket number and subject form the primary heading. **Device / Asset** appears prominently beneath it using the linked equipment’s existing display name. Requester, status and priority follow in smaller text. This header stays visible across **Overview**, **Updates** and **History**, with long equipment names wrapping in both themes and on narrow screens. The **Equipment & Requester** panel remains in Overview.

1. Open a ticket. **Overview** shows its status, category, priority, technician, linked equipment, requester and original problem.
2. With **Service Desk Edit**, choose the pencil **Edit** button to the right of **Ticket Category** or **Priority** in **Ticket Information**. The saved value appears below its heading. Select an available category or **Low**, **Medium** or **High**.
3. Choose **Save** to record the correction in **History**. **Cancel** leaves the saved classification in place. Changing a software ticket to a category where its software selection does not apply clears the current **Affected Software** field. The original category and software label remain in the attributed history.
4. Open **Updates** for the conversation and **History** for attributed changes. If you have a valid ordinary IT update in progress, **Save & Close Window** saves it before closing. With no pending update, **Close Window** closes the window. The header close button or Escape asks whether to keep or discard changed entries. None of these actions changes the ticket status.

If a colleague changes the ticket while a technician action is open, the application reloads the current details and shows a conflict message. Review the latest status or classification before trying again.

![Technician Overview for SD-0001 showing Hardware / Physical Damage, creator morgan, requester Morgan Reed and two unread items.](screenshots/display-fault-technician.png)

*This is the technician’s view of Morgan’s display fault from the unread reply example. Created By shows the account morgan. The requester is Morgan Reed. The two unread items are Morgan’s original request and reply.*

![Ticket History for Reception-PC showing attributed ticket events and a recorded attachment removal.](../v2.3.3/screenshots/it-ticket-history-lifecycle-and-file-removal.png)

*In this separate example, History shows who removed display-inspection.txt and who closed the ticket. The earlier update remains.*

## Assign, Pause, Resolve Or Reopen A Ticket

An authorised technician can update or close tickets handled by a colleague. Actions retain the account that performed them.

On desktop, **Close Ticket** appears at the left of the footer when completion is available. The other available actions sit at the right, followed by **Close Window** or **Save & Close Window** when a valid update is pending. On a narrow screen, the buttons can wrap. To resolve the ticket, choose **Close Ticket** and submit its Resolution Note.

| Action | Steps And Result |
| --- | --- |
| **Assign Ticket** | Open an Open ticket, select **Assign Ticket**, choose yourself or another eligible technician in **Assign To**, and confirm. The status moves to **In Progress**. |
| **Reassign Ticket** | Select **Reassign Ticket**, choose a different technician in **Reassign To**, select a **Reason For Reassignment**, and optionally add an explanation. Confirm to save it. The reason and explanation stay within IT. Assigning a reopened Open ticket moves it to **In Progress**. |
| **Place On Hold** | Choose **Place On Hold** on an Open or In Progress ticket. In **Reason For On Hold**, select **Waiting for User**, **Waiting for Supplier**, **Waiting for Parts** or **Other**. The reason is employee-visible. If you add an explanation, select **Make Explanation Visible To Employee** only if the authorised audience should see it. Confirm **Place On Hold**. |
| **Resume Ticket** | Open an On Hold ticket and choose **Resume Ticket**. Check the status shown in the confirmation. Confirm to restore the exact previous status, **Open** or **In Progress**. Resume first if you intend to close the ticket. |
| **Close Ticket** | Select **Close Ticket** and enter a meaningful **Resolution Note**, for example *Reconnected the mapped drive and verified it after sign-in*. Confirm **Close Ticket**. The note is employee-visible and the closure is recorded as a separate resolution attempt. |
| **Reopen Ticket** | Open the Closed ticket, choose **Reopen Ticket**, and confirm. It returns to **Open** with the same ticket number, previous technician and all earlier closure attempts. |

Select **Cancel** to return to details before submitting. If you cannot assign the ticket, check what the form shows.

- **An error and Cancel** mean the technician list failed to load. No assignment was made. Choose **Cancel**, then open **Assign Ticket** or **Reassign Ticket** to try the lookup again.
- **No other authorised technician is available.** The list loaded, but there is no eligible alternative. You cannot confirm a change. Ask an administrator to check the technician’s active account, MFA and equipment access.
- **A missing reason or resolution note** means you need to complete the required field.

## Add A Note, Share An Update Or Manage Files

1. Open **Ticket Details → Updates**. The conversation shows the author and time of each update. **Employee Visible** and **Internal · IT Only** identify who can read it.
2. Under **Add Ticket Update**, enter a message. Leave the visibility box clear for an internal note such as a technician’s troubleshooting observations. Select **Make Update Visible To Employee** deliberately for a response such as *We have ordered the replacement part*.
3. Add optional files, then select the orange **Save & Close Window** button to save the ordinary IT update and close. Files inherit the update’s visibility. With no changes, **Close Window** just closes the window. If a changed draft is incomplete, complete the required details before closing. On a Closed ticket, use **Add Internal Note** and leave the update internal. Reopen the ticket separately if you need to share a new update with employees.
4. To correct a note you wrote, choose **Edit**, revise the text and choose **Save Correction**. History retains the previous text for authorised IT. Resolution Notes remain with their original closure attempts.
5. Select a file name to download the attachment. With Edit access, choose **Remove** next to a file, then **Remove Attachment**. The file is no longer available to download from that ticket. **History** shows who removed it. **Cancel** leaves it attached.

Changing ticket tabs keeps the update, visibility choice and selected files while your access allows it. The header close button or Escape offers **Keep Editing** or **Discard Changes** for a changed draft. Neither **Close Window** nor **Save & Close Window** confirms a separate ticket action such as reassignment, resolution or attachment removal.

If a save is rejected, read the message beside the affected field and correct that entry. When a problem affects the whole ticket or the connection, one message appears for the window. Your draft is retained while you still have access. A permission change can remove the edit controls. If the connection drops or the latest view fails to load, reopen the ticket and check whether the update was already saved before submitting it again.

Files must be genuine PNG, JPEG, PDF, TXT, DOCX or XLSX. Each file may be up to **10 MB**, with **100 MB retained across the ticket**. If a file is rejected, check its actual format and size. If the total is full, remove a file you are authorised to remove, or send the update without attachments. If a download fails, the file may have been removed or your access may have changed.

![Ticket Details on the Updates tab, with an internal draft in Add Ticket Update and Save & Close Window available.](../v2.3.2/screenshots/ticket-update-save-and-close-desktop-light.png)

*For this separate virtual machine request, Save & Close Window saves the draft and closes the window. The ticket stays open.*

[Historical v2.2.2 Ticket Updates screenshot](../v2.2.2/screenshots/service-desk-ticket-updates.png) (previous Close Window label; not current instructions).

Historical capture provenance: supplied and approved by Steve, 4 December 2026; [v2.2.2 `b20a323`](https://github.com/Caffoot/Caffoot-Lite/commit/b20a323984372f98e732a8ef1a2895dfc246adc5), private ARM64 Raspberry Pi, native macOS Safari, desktop light theme. Original PNG: 2047 × 1086; SHA-256 `2b202a6fa672fe50a62a59374305452db1beb97285562216e0a9f301c1a069e1`.

## Find A Ticket From Equipment

- In **IT → Devices → Device Inventory**, open the Device and select the **Tickets** tab. Select a linked ticket to open its details. Closing the ticket returns you to the same page of the Device’s **Tickets** tab.
- In **IT → IT Assets → Stock Inventory**, open the stock item and find **Linked Tickets** in **Stock Item Details**. Individually tracked stock can show tickets for its non-Device units. For equipment registered as a Device, use the Device’s own details.
- The Device **Tickets** tab and stock item **Linked Tickets** section require Service Desk Read as well as access to the equipment. If the list is empty, check the equipment record before asking an administrator to review access. If the message says Linked tickets could not be loaded, choose **Retry**. A failed load is not evidence that no tickets exist; unavailable or unauthorised tickets remain hidden.

![Printer-015 Device Details with the Tickets tab selected and ticket-reference buttons and Open status badges.](../../../development-handovers/evidence/it-service-desk/device-linked-tickets-desktop-light.png)

*Open a linked ticket from the Device’s Tickets tab; closing it returns to the equipment view.*

The [administrator guide](Service-Desk-Administration.md) covers access, historical privacy and retention.

[Follow The Connected Aster Services Support Request](Connected-Service-Desk-Journey.md) · [Guide Index](README.md)

<a id="general-it-request-screenshot-source"></a>
