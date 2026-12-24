# Administer The Service Desk

Start with the people who need help and the technicians who reply. [Check employee access](#verify-employee-access), [give a technician access](#give-a-technician-access) and [check what the technician can do](#verify-a-technicians-access). You can follow [one illustrated ticket](Connected-Service-Desk-Journey.md) from both sides.

- **Email alerts** — [configure the IT support mailbox](#configure-the-it-support-mailbox) or [trace a missing email](#troubleshoot-missing-ticket-email).
- **Requests** — [set up Ticket Categories](#manage-ticket-categories) and [check who can see tickets after a handover](#what-happens-to-service-desk-tickets-when-equipment-changes-hands).
- **Reports** — check [Working Hours](#configure-working-hours) and [Excluded Dates](#add-or-remove-an-excluded-date) before you [interpret working times](#understand-working-time-measurements).

## Verify Employee Access

1. In **Staff → Staff Members**, open the employee’s record. Check that it is active and linked to the correct enabled sign-in account. If the employee needs shared equipment, check their **Department**. Keep the existing sign-in and MFA requirements. [Staff Members](Staff-Members.md)
2. Verify the real equipment’s current assignment. Assign a personal Device to the employee, or shared equipment to the Department, through the existing equipment workflow where appropriate. Check that **Devices** or **IT Assets** is enabled for that equipment. [Device Assignments](Device-Assignments-and-My-Equipment.md) · [Optional Features](Optional-Features-and-Link-To-IPAM.md)
3. Ask the employee to sign in as themselves and open **My Equipment**. Confirm the item appears under **Assigned To Me** or **Shared With My Department**. Choose **Report A Problem** and check that **Create Ticket** opens with the equipment selected. Choose **Cancel** to leave the records as they were.
4. In **My Tickets**, check the appropriate tab and use **Clear Filters** to include Closed tickets. If you are testing a Department assignment, have a current member check an eligible ticket raised by a colleague or by IT. Compare the result with your authorised technician view. The employee can read shared updates and permitted files for that assignment. Internal notes and their files are visible in the authorised IT view.
5. For a returning problem on an eligible Closed ticket, the current assigned employee or any current member of the assigned Department can use **Reopen Ticket**. Confirm that it returns to **Open** and keeps its number, technician and closure history. **Reply To IT** and uploads become available after the reopen. Assigning, closing, changing priority and correcting categories require technician access.

Employees do not need general access to inventory, the staff directory or the Service Desk to use these personal views. An active linked Staff record lets the employee open **My Tickets**, even with Devices and IT Assets off. Current assignment determines equipment ticket access; General IT Requests follow the requester rules below. If the equipment picker is empty, correct a genuine assignment through the existing workflow where appropriate. [Employee instructions](Service-Desk-Tickets.md#raise-a-support-request)

![Employee Department Tickets showing Shared With My Department and Created By beneath the requester’s name in the Requester column.](../v2.3.3/screenshots/department-tickets-with-creator.png)

*Department Tickets shows the current shared requests for the selected Department. Created By identifies who recorded the ticket.*

### General IT Requests And Requester Privacy

Test with two fictional Staff accounts. One raises a [General IT Request](Service-Desk-Tickets.md#raise-a-general-it-request), and an authorised Service Desk editor raises another on that person's behalf. The same requester should see both in **My Tickets**, never in **Department Tickets**. The colleague should not see either request. Check requester and creator separately in the IT view.

A personal request stays with the original Staff record and the account linked when it was raised. Unlinking or deactivating either removes personal access. Restoring the same active pair restores access; a replacement login does not inherit it. A request created for Staff without an active linked login remains IT-only. Only that requester can read employee-visible updates and their attachments outside IT. Notes, history and attachments marked for IT stay private to authorised IT staff.

Access to the general queue depends on **Service Desk Read** or **Edit**, even when equipment features are off. Creating a request for another Staff Member requires **Edit**. Equipment-linked tickets also require the corresponding feature, equipment permission and current custody.

![IT Service Desk Create Ticket showing General IT Request and Ticket Category above the Requester selector.](../v2.3.2/screenshots/general-it-requests/on-behalf-desktop-light.png)

*Choose the Ticket Type and Ticket Category, then select the Staff requester. The application records the signed-in IT user separately as the creator.*

## Give A Technician Access

Sign in as an administrator using your authenticator. Check that the prospective technician has an enabled account and the required access to the equipment they support. Devices and IT Assets have independent feature switches and permissions.

1. Open **Staff → Permissions → Manage Roles**. Select **Manage** beside the role you want to change. To grant access to just one authorised person, open **Staff Details → Manage Permissions → Permissions** and review their **Inherited**, **Override** and **Effective** section levels instead.
2. Find **Service Desk**. Choose **Read** for someone who may review the technician queue or **Edit** for someone who may record technician actions. Review their effective **Devices** and **IT Assets** access as well. Equipment-linked tickets are also subject to their equipment section's enabled state and effective Read permission.
3. Review the proposed changes and the accounts affected. The IT Staff role was assigned automatically during an earlier upgrade, so check the actual list before granting access to the whole role. Use an individual grant if the role has members who should have employee access only.
4. Confirm the change when the preview is correct or cancel it to keep the current permissions. Review any individual **No Access** override if an expected inherited permission is missing. The application applies its existing account, MFA and session rules to the change.

Ordinary Staff use their active Staff account link for eligible personal requests and tickets for equipment they can access. They need no Service Desk, general inventory or Staff Directory grant for that access. The separate Service Desk permission governs the wider technician queue. [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md) · [Optional Features](Optional-Features-and-Link-To-IPAM.md)

![Manage Permissions for fictional Morgan Reed, with the Permissions tab showing section overrides and effective access, including Service Desk.](../v2.3.2/screenshots/manage-permissions-section-permissions-desktop-light.png)

*Use the Permissions tab to review the inherited, override and effective Service Desk level alongside equipment access.*

## Verify A Technician’s Access

1. Ask the technician to sign in with their own account and open **IT → Service Desk**. They should see **Current Workload** and **Ticket Queue**, including eligible general requests even with no equipment grant. The queue begins with Open tickets.
2. With **Read**, check that the technician can open **Overview**, **Updates** and **History** and download an authorised attachment. **Create Ticket** and the edit and technician action controls require **Edit**.
3. With **Edit**, open a ticket for the equipment section they support. Confirm they appear as an eligible technician in **Assign Ticket** for that section, unless they are already the assignee. A technician who can support Device tickets may have different permissions for IT Asset tickets.
4. To remove the grant, review their role and individual override, preview and confirm the change. To revoke account access, use the established account controls. Refresh any open screen and confirm that a saved ticket URL or download link now follows the new permissions.

When troubleshooting, check the effective role and individual override, account status, MFA, the equipment feature switch and the equipment section’s Read access. The Devices and IT Assets switches affect equipment tickets, not the general queue.

<a id="understand-unread-reply-indicators"></a>

## Understand Unread Indicators

IT Service Desk counts one original-request item for each other authorised account entitled to access the ticket. It also counts existing eligible replies by other accounts. The creator is excluded from their own original-request count; initial attachments do not duplicate it. Existing private tickets are eligible too. Per-ticket accessible labels say **unread items**; the sidebar still counts distinct tickets. Employee **My Tickets** and **Department Tickets** retain reply-only indicators and their existing access rules.

Read status is saved separately for each account, original ticket and reply message, and survives restart. An authorised reader can acknowledge their own state without editing rights. **Overview**, **History** and background requests do not acknowledge anything. Select **Updates** and wait for the original request and conversation to display successfully; a failed or incomplete load retains unread state. A later reply outside that loaded snapshot remains unread. Internal IT notes and their files remain restricted to authorised IT, and Department/shared-custody restrictions remain unchanged.

For a practical check, use fictional accounts Sam and Dave with the appropriate Service Desk and equipment Read permissions. Have a different authorised account raise a ticket. Verify that Sam and Dave each see one item, that reading Updates clears only Sam's indicator, and that a later eligible reply creates its own unread item. Check the creator sees no indicator for their own submission. Use the account's actual permissions and current equipment access when interpreting results; do not reset receipts or edit ticket records to clear a badge.

If badges seem wrong, clear filters and review all ticket statuses and pages. Check equipment access, account status, required MFA and feature switches. If **Updates** reports that items could not be marked read, reopen that tab after resolving connectivity or access problems. Existing message receipts are preserved when original-request receipts are introduced. Clean Start clears both types with their tickets; deleting an account removes that account's receipts and does not mark other accounts read. There is no general notification reset control.

See [New Requests In IT Service Desk](Service-Desk-Tickets.md#recognise-new-requests-in-it-service-desk) and [Employee New Replies](Service-Desk-Tickets.md#recognise-and-read-new-replies).

## Configure The IT Support Mailbox

The **Ticket Created** email alerts IT when an employee raises a General IT Request or reports a problem with a Device or IT Asset assigned to them or their Department. It contains the ticket reference, its initial **Open** status and a link to the authorised IT ticket view. The description, attachments and request subject stay inside Caffoot Lite.

1. Sign in as an administrator with your authenticator. Open **Settings & Data → Email Settings**. If the settings could not be loaded, select **Retry Loading Email Settings** before editing.
2. Under **Outgoing Email Settings**, enter the **Server Address**, **Port**, **Connection Security**, SMTP authentication details and **Sender Identity** supplied by your mail administrator. Keep credentials private. If you are editing an existing installation and the SMTP username stays the same, leave **Password** blank to keep the saved password. Select the TLS option your provider requires. [Outgoing email fields and security](Email-Templates-and-Company-Branding.md#configure-outgoing-email-smtp)
3. Under **Service Desk Email Notifications**, enter one mailbox in **IT Support Email Address**. For example, use `it-support@example.invalid` for a shared mailbox, or enter the address of the administrator who checks new requests. Give the people who monitor a shared mailbox their own authorised Caffoot Lite accounts. Enter the address alone, without a display name or a list of mailboxes.
4. Select **Save Email Settings**. If the address is rejected, correct it and save again. **Discard Changes** reloads the last saved settings. To stop **Ticket Created** mail, clear the address and save. The other approved events use their own eligible recipients.
5. Under **Send A Test Email**, enter your IT mailbox in **Recipient Email Address** and select **Send Test Email**. Check the mailbox and its junk folder. A successful connection test means your mail server accepted the test for sending. It can still take time to reach the mailbox. Wait at least 30 seconds between tests.
6. Use the [Ticket Created template instructions](Email-Templates-and-Company-Branding.md#edit-and-publish-ticket-created) to review or publish the wording. In a test installation with a mailbox you control, have a Staff Member create one ticket for a personal item and one for a shared Department item. Check the references in the IT mailbox and open each link with an authorised technician account. Creating a ticket from **IT → Service Desk** creates a queue entry without that alert.

![Email Settings with an example IT Support Email Address beneath Sender Identity.](../../../development-handovers/evidence/service-desk-notifications/email-settings-desktop-light.png)

*The mailbox field uses the existing outgoing email configuration and Save Email Settings button. This earlier figure uses Service Desk Notifications; the current heading is Service Desk Email Notifications and its capability status reads Configuration Of SMTP Is Required.*

## Check Which Service Desk Emails Are Sent

The table identifies the intended recipient and content of each eligible email, not a guarantee that the mail is queued, accepted or delivered.

| Event | Intended Recipient And Content |
| --- | --- |
| Staff Member creates a General IT Request or a personal or Department equipment ticket | The configured IT support mailbox: reference, initial Open status and secure IT link. |
| A technician assigns or reassigns to a colleague | The receiving technician: reference, equipment and secure link. Self-assignment and the move to In Progress generate no separate email. |
| An employee adds a reply | The currently assigned technician: reply and secure link. For an unassigned ticket, the reply stays in the shared IT queue. |
| IT adds an employee-visible update | The currently authorised employee audience: update and secure link. An internal note or edit of an existing message generates no email. |
| IT places a ticket On Hold | The currently authorised employee audience: selected reason and any deliberately employee-visible explanation. Resume generates no email. |
| IT closes a ticket | The currently authorised employee audience: required resolution note and secure link. |
| An employee or technician reopens a ticket | The retained technician: reopening alert, if still eligible. The ticket returns to Open and remains in the shared queue even if that technician is unavailable. |

Before expecting an employee or technician to receive an email, check that they have an active account, a verified email address and access to the ticket now. An employee also needs an active linked Staff record. They can still read an authorised ticket in Caffoot Lite without verifying their email address.

- **Equipment tickets** follow the current assignment. For shared equipment, eligible current Department members may receive individual emails. Previous assignments or former membership give no access.
- **General IT Requests** follow the original requester account and Staff link.

Caffoot Lite sends only one copy per address for each event. The email links to the ticket. To read it, sign in and complete any required MFA. Files stay inside the protected ticket.

## Troubleshoot Missing Ticket Email

1. Find the ticket in **IT → Service Desk → Ticket Queue**. Use **All Tickets** and search for the reference. A ticket or action can be saved even when the mailbox is blank, SMTP is unavailable or the email queue is full. Use the queue to review tickets even if you normally rely on mail alerts.
2. Match the action to the table above. Check the saved **IT Support Email Address** for a new Staff Member ticket. For a technician alert, check who was assigned at the time of the action and whether the technician still has ticket access. A later reassignment can make a queued reply or reopening alert obsolete. For an employee update, check that the message was deliberately marked visible and that the recipient still has access through the current equipment assignment or the original requester account and Staff link, as applicable.
3. For account-based recipients, ask them to check and verify their address in **My Account**. Check their Staff record link, active account, Department membership, equipment assignment and effective permissions as applicable. [Employee access checks](#verify-employee-access)
4. Send an SMTP test and check the destination’s junk folder, filtering and delivery records. If the preview looks right but a live message uses older wording, check the template’s **Published** state. **Saved Draft Ready** means the current draft still needs publishing.
5. A successful ticket action confirms the change was saved, not that an email arrived. Caffoot Lite sends email separately, with a limited waiting list. It does not confirm delivery for individual tickets or automatically resend failed alerts. After correcting an email problem, check the affected tickets in the queue. Use a new authorised test ticket or action to verify future delivery.

## Configure Working Hours

Set the hours your IT team normally works. These hours measure eligible time spent resolving a ticket; they do not stop staff raising tickets outside those hours.

**Before You Start:** Sign in as an administrator with your authenticator. The settings apply to the whole installation. Set a valid [installation time zone](Service-Desk-Time-Zone.md) so the calendar follows your team's local time. New installations use Monday to Friday 09:00–17:00, Saturday and Sunday closed, with no excluded dates.

1. Open **Settings & Data → Service Desk → Working Hours**.
2. Under **Weekly Support Schedule**, tick **Open** for each day your team works. Untick it for closed days.
3. For every open day, enter a **Start Time** and a later **End Time** on the same day. Each day has one continuous working period. For example, set Wednesday to 08:30–16:30 and leave the other days unchanged.
4. Check **Weekly Schedule Preview** and the installation time zone. Choose **Save Working Hours**. Each invalid day shows its own message. Correcting the times or closing that day clears its message, without clearing messages for other invalid days.
5. Reopen the settings and check the saved schedule. Administrators can use **Audit Trail** to check who saved it and when.

**Cancel** discards your unsaved hours and restores the last loaded schedule. It does not fetch newer settings.

**If another administrator changes the calendar:** Your older Working Hours save is refused. Note the changes you intended to make. Leave the Service Desk settings; if prompted, choose **Keep Editing** while you still need to note unsaved entries, or **Discard Changes** when ready to reload. Reopen **Settings & Data → Service Desk → Working Hours**, review the newly loaded schedule, then enter your intended changes if they are still appropriate and choose **Save Working Hours**.

![Settings & Data showing the Weekly Support Schedule and Weekly Schedule Preview on the Working Hours tab.](../v2.3.3/screenshots/service-desk-working-hours-desktop-light.png)

*Open or close each day independently, then preview the schedule before saving.*

Staff can submit tickets on closed days, during excluded dates and outside opening hours. For how changes affect measured resolution time, see [Understand Working-Time Measurements](#understand-working-time-measurements).

## Add Or Remove An Excluded Date

Exclude holidays, training days or one-off closures from working-time calculations. Each exclusion covers the whole local date. For a week-long closure, add each date separately.

**Add A Date**

1. Open **Settings & Data → Service Desk → Excluded Dates**.
2. In **Add Excluded Date**, choose the **Excluded Date** and enter a short **Reason**, for example *Christmas shutdown*.
3. Choose **Add Excluded Date**. Check that the date and reason appear in **Registered Excluded Dates**. Each date can appear only once.

**Remove A Date**

1. Find the date in **Registered Excluded Dates** and choose **Remove** on its row.
2. Review the date and reason in **Remove Excluded Date**. Choose **Remove Date** to confirm, or **Cancel** to leave it unchanged.
3. Check that the date is no longer listed. If it has been replaced or the calendar has otherwise changed since you reviewed it, follow [Review Changes Made Elsewhere](#review-changes-made-elsewhere) before trying again.

![An excluded Christmas shutdown date listed with its reason and Remove action.](../v2.3.3/screenshots/service-desk-excluded-dates-desktop-light.png)

*Registered dates appear in chronological order. The reason helps you identify which closure you are reviewing.*

## Manage Ticket Categories

Give employees and technicians useful choices when reporting a problem. You can retire a choice without losing the classification of earlier tickets. Category names must be unique, ignoring case, including hidden categories.

1. Open **Settings & Data → Service Desk → Ticket Categories**.
2. To add a choice, enter a **Category Name** in **Add Ticket Category**, for example *Remote Access Support*, then choose **Add Category**.
3. To rename a choice, find it under **Existing Ticket Categories**. Choose **Rename**, edit **Category Name** and choose **Save Category**. Choose **Cancel** or Escape to leave the editor. If the name has changed, confirm whether to keep editing or discard it.
4. To withdraw a choice, select **Hide**. Review its name and current status, then confirm **Hide Category**. To bring it back, choose **Restore** and confirm **Restore Category**. **Cancel** keeps the existing status.
5. Check the status in **Existing Ticket Categories**, then open **Create Ticket** to check the active choices. They appear alphabetically. **Other / Not Listed** is always last and cannot be renamed or hidden.

If a category has changed since you chose Hide or Restore, review the current details before confirming again.

![The Ticket Categories settings page with alphabetical entries and Rename and Hide actions.](../v2.3.2/screenshots/service-desk-ticket-categories-desktop-light.png)

*The shared list is used by employees and IT. Earlier tickets retain their original recorded category labels. Follow the current time-zone warning if shown: recreate the container to apply a changed setting, rather than simply restarting it.*

Renaming preserves the category's identity. Hiding limits new choices but does not change old tickets. Only an authorised technician can correct a submitted ticket's category. If a correction makes **Affected Software** inapplicable, the previous selection remains in **History** and the active field is cleared. [Correct ticket details](Service-Desk-Tickets.md#review-and-correct-ticket-details)

## Review Changes Made Elsewhere

If another administrator changes the calendar after you review an excluded date, or changes the name or visibility of a category before you confirm Hide or Restore, your older confirmation is refused. The message appears in the confirmation window. Caffoot Lite has not performed the requested action.

1. Choose **Refresh Current Details** in the confirmation window. This closes the old confirmation and displays the current lists. Any unrelated unsaved Working Hours, date or category entries stay in their forms.
2. Find the date or category again. Check its latest reason, name or status. If the intended change is still appropriate, open a new confirmation and choose the relevant action.
3. If a refresh fails, keep the original window open and try **Refresh Current Details** again, or choose **Cancel**. A refresh never removes, hides or restores a record automatically.

![Remove Excluded Date showing the reviewed date and reason, a changed-calendar message and Refresh Current Details.](screenshots/service-desk-excluded-date-conflict-desktop-light.png)

*The old date removal is refused. Refresh the list and review the replacement before deciding whether to remove it.*

![Hide Category showing the reviewed category and active status, conflict feedback and Refresh Current Details.](screenshots/service-desk-category-conflict-desktop-light.png)

*If the category has changed, the older confirmation is disabled. Refresh and review the current category before taking another action.*

If the successful date or category refresh loaded a newer schedule while you had unsaved Working Hours, your older schedule still needs a fresh review before saving. Note your intended edits, open **Working Hours** and choose **Cancel** to discard the older draft and restore the newly loaded schedule. Review it before entering and saving your intended hours again. If a Working Hours save is refused without a successful refresh, [reopen the settings as described above](#configure-working-hours).

## Understand Working-Time Measurements

Each resolution attempt runs from ticket creation or reopening to the following closure. Time counts inside open working hours in the installation time zone. Excluded dates and portions of **On Hold** intervals that overlap working hours are deducted. Closing stores the attempt’s measurement. Reopening starts a fresh attempt under the same ticket number.

- **A change during a ticket.** A ticket opens at 10:00 while hours are 09:00–17:00. At 13:00 an administrator saves 08:00–18:00. It closes at 18:00, with no hold or exclusion. The original hours contribute 3 hours before 13:00. The new hours contribute 5 hours after 13:00. The measured total is **8 hours**. Adding or removing an excluded date while a ticket is open also applies only from the time you save the change.
- **A ticket goes On Hold.** A ticket opens at 10:00, is on hold from 11:00 to 14:00, and closes at 16:00 on a 09:00–17:00 working day. The counted parts are 10:00–11:00 and 14:00–16:00, for **3 hours**.
- **The clocks change.** Using `Europe/London` as a UK example, Sunday hours of 01:00–03:00 count **1 elapsed hour** during the March clock change and **3** during the October clock change. A Sunday window of 01:30–02:30 counts **30 minutes** in March and **90 minutes** in October. Spring skips nonexistent local time. Autumn counts each real occurrence of the repeated local time.
- **The time zone is corrected.** The app records the actual time it applies the new deployment setting at startup. Valid earlier periods and existing completed measurements are retained. If an attempt spans time without a known valid zone, its complete duration is unavailable. The administrator sees a time zone warning while the zone is missing or invalid. [Restore reporting](Service-Desk-Time-Zone.md)

For reporting periods, how work is credited and examples of the reports, see [Read Service Desk Activity](Service-Desk-Tickets.md#read-service-desk-activity).

## Handle Ticket Files And History

1. Tell technicians to check the audience before attaching files. Files on the original report follow the verified equipment assignment. The **Updates** composer starts internal, and files inherit each update’s visibility.
2. Select a filename in **Ticket Details → Updates** to download it. The server rechecks the signed-in account, equipment access, ticket scope and parent message on every request. A saved link does not grant access.
3. With Service Desk Edit, choose **Remove** beside an attachment and confirm **Remove Attachment**. The file is removed from the ticket’s retained quota. The attributed removal appears in the ticket’s **History**, under the visibility of the parent message. A file already downloaded or captured in a backup can still exist in that copy.
4. Use the organisation’s rules for offline handling and backups. Ticket attachments are stored in the SQLite database. Back up the complete installation, including its saved data. Caffoot Lite checks file contents and sizes and serves them as downloads. Caffoot Lite does not scan attachments for malware. Follow your organisation’s file-security procedures.

Up to 10 MB is allowed per file and 100 MB retained per ticket. If two technicians upload at the same time and their combined files would exceed the limit, only the first update that fits is saved. The rejected technician can retry after reducing the selection or after an authorised removal. [Technician instructions](Service-Desk-Tickets.md#add-a-note-share-an-update-or-manage-files)

![Ticket History for Reception-PC showing attributed ticket events and a recorded attachment removal.](../v2.3.3/screenshots/it-ticket-history-lifecycle-and-file-removal.png)

*History records who changed the ticket and removed an attachment. Removing a file does not erase the earlier ticket activity.*

## What Happens To Service Desk Tickets When Equipment Changes Hands

Caffoot Lite records the equipment and its assignment when a ticket is raised. The original Device or IT Asset keeps the same record as it changes hands. Authorised IT can still review the ticket, its replies, attachments and attributed history under the equipment's section permissions.

After a physical transfer, **My Tickets** shows eligible tickets from each employee’s current personal assignment. **Department Tickets** uses live Staff membership and the Departments assigned to the Device’s current physical custody period. All current Department relationships are equal: there is no primary or owning Department with extra historical rights. Adding/removing Departments during continuing custody is not a physical stock movement. IT-created and employee-created Device tickets and new associated accessory tickets follow the same rule. An associated accessory ticket also requires the original accessory issue to remain in custody. The ticket number and all original records remain in **IT → Service Desk** for technicians with access.

| Change | Worked Example |
| --- | --- |
| Person to Department | Alex returns a scanner which is then assigned to Reception. Alex's earlier personal ticket goes out of employee views. Reception members can see employee-visible tickets raised for the scanner under Reception's assignment. |
| Department to Department | Payroll's printer moves to Finance. Payroll's earlier printer conversations become IT-only. Finance can see eligible conversations raised for its own assignment. |
| Department to Person | Operations' shared laptop is issued to Priya. The earlier Operations tickets become IT-only. Priya can see eligible tickets from her new personal assignment. |
| Departments sharing the Device change within one custody period | Accounts and Sales share an office printer. IT adds Finance in **Manage Departments**. Eligible Finance members can see employee-visible conversations and permitted files from earlier in this custody period. Removing Finance revokes that access on the next request. Re-adding Finance restores current-period access. |
| Department membership changes while the assignment continues | Asha joins Finance while its printer is still assigned to Finance. She can see employee-visible tickets from that same assignment. A colleague who leaves Finance loses the access they had through its membership. |

The employee **Create Ticket** warning applies to every Department-assigned Device and its explicitly associated outstanding accessories. Check the warning text and tell employees to keep confidential, personal and sensitive information out of shared Device requests. Existing email events recheck membership, custody, account eligibility and verified addresses at dispatch. Sharing changes send no historical notifications. Internal notes and the attachments to them stay within IT. If a previously returned Device goes back to the same person or Department, tickets from that earlier equipment assignment stay with IT. A quantity-stock correction that restores the outstanding balance after a full return follows the same privacy boundary. The earlier ticket stays with IT and an eligible current holder may raise a new one. [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md) · [Correct Movement](IT-Assets-Correct-Movement.md)

### Review A Historical Accessory Ticket

1. With **Service Desk Read**, **IT Assets Read** and IT Assets enabled, open **IT → Service Desk**. Look up the original ticket number and check its issue, updates and history.
2. If the issue is associated with a Device and the ticket predates the confidentiality warning or the association, employee access requires a verifiable original audience. Where that audience cannot be established, the ticket and permitted files are available only to authorised IT.
3. Check current equipment in **Device Details → Associated Equipment**. If the problem continues, an eligible employee can use **My Equipment → Report A Problem**, read the warning and raise a new request. The new ticket’s employee audience follows the Device’s current Departments.
4. Check removals with a test employee account. Opening, replying, downloading and queued notification delivery all recheck the ticket’s audience. Adding a Department restores access to eligible current-period tickets created with the new rule.

[Historical Access On Upgrade](Legacy-Import-and-Docker-Upgrade.md#historical-associated-equipment-tickets)

![Priya’s My Equipment before changing Accounts membership, showing the shared AST-PRN-01 printer.](../v2.2/screenshots/batch-7e/priya-membership-before.png)

*Priya’s current Accounts membership grants the shared Accounts printer. This preserved view precedes her membership change and moves no physical equipment. These equipment examples preserve the original scenario. Current brief labels include Assigned To Me and Shared With My Department.*

![Priya’s My Equipment after moving to Sales, with personal AST-LAP-016 and no Accounts shared printer.](../v2.2/screenshots/batch-7e/priya-membership-after.png)

*Priya is now in Sales. The unchanged Accounts printer is absent; AST-LAP-016 is a separately recorded personal first issue. Membership did not move the Accounts printer or confer an IT role. These equipment examples preserve the original scenario. Current brief labels include Assigned To Me and Shared With My Department.*

![Employee ticket window showing the former personal ticket is not available, without its historical content.](../v2.2/screenshots/batch-7e/former-personal-ticket-unavailable.png)

*Alex’s old AST-LAP-014 ticket is unavailable after that custody ended. An old reference does not grant employee access to retained IT history or the next holder’s records.*

![IT-only AST-LAP-014 Associated Equipment showing no current association and retained historical Office Mouse issue and return.](../v2.2/screenshots/batch-7e/it-only-former-accessory-history.png)

*Sam’s authorised IT view retains the former mouse association after AST-LAP-014 custody ends. The current association is empty; the old mouse belongs to historical IT records, not Sarah’s or Alex’s employee equipment access.*

![Alex’s refreshed My Equipment list with AST-LAP-014 shared with Accounts after the real personal-to-Department handover.](../v2.2/screenshots/batch-7e/r1-alex-department-equipment.png)

*In this alternative handover example, AST-LAP-014 moves from Alex to Accounts. Alex remains an Accounts member, so the refreshed list shows it under Shared With My Department rather than Assigned To Me. These equipment examples preserve the original scenario. Current brief labels include Assigned To Me and Shared With My Department.*

After the personal-to-Accounts handover, Alex can see the shared AST-LAP-014 but cannot open its earlier personal-custody ticket SD-0001. Authorised IT retains access to the historical ticket.

## Check Affected Software And Category Corrections

1. On a Laptop or Workstation PC, check the recorded installed applications in the Device’s existing details if an employee expects to see an application. **Affected Software (Optional)** appears in employee **Create Ticket** after they select **Software / Applications** and an eligible Device.
2. In **IT → Service Desk**, open the submitted ticket and check **Affected Software** in **Overview**. The label records what the employee selected at the time of submission. Employees can leave it blank or choose **Other / Not Listed**.
3. If the ticket needs a different category, a technician with **Service Desk Edit** uses **Edit** next to **Ticket Category**, selects the applicable category and chooses **Save**. **Cancel** leaves the saved category and software selection in place. An incompatible category clears the current software field. **History** retains the former category and affected software together with the correcting account and time.

Changing a ticket’s category does not edit the Device’s installed application records. [Technician classification steps](Service-Desk-Tickets.md#review-and-correct-ticket-details)

## Keep Ticket-Linked Equipment During Deletion Or Import

1. Use the existing Devices workflow for ordinary Device deletion. A Device with retained tickets has a protected history. If Caffoot Lite rejects the deletion, keep the Device record and use the appropriate retirement or equipment workflow where applicable.
2. Before confirming a supported legacy inventory import, check that it includes the current records for all ticket-linked Devices. A compatible import keeps each matching Device in place, including its identity and ticket history.
3. If the import would remove a ticket-linked Device or replace it with a different record, the confirmation is rejected. Review the source and retain the required original records before attempting another import. The rejected import leaves the saved inventory and tickets intact.

Use the normal legacy export review and confirmation steps. A supported inventory import operates on inventory records. Recovery of the complete Service Desk installation requires the [complete stopped-volume backup and matching image](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation), including SQLite ticket and attachment data, private files and saved configuration. Local AMD64 fictional-data recovery preserved ticket histories, attachment bytes and independent account read receipts; this does not verify your installation or native Pi/Portainer/ARM64 recovery. Check the [version and recovery limits](Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits) and verify your own isolated restoration.

## Clear Operational Data With Clean Start

Clean Start returns Caffoot Lite to an empty operational starting point. Before using it on an installation you need to keep, make and verify a [complete stopped installation backup](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation). A database-only copy can omit the TLS identity and other private files needed for recovery. Use a disposable installation for practice.

1. Sign in as an administrator using MFA. The existing requirement for enabled **Devices**, **IPAM** and **Racks** with Edit access still applies.
2. Open **Settings & Data → System Maintenance**. In **Danger Zone**, select **Review Clear System**.
3. Read the confirmation and the backup guidance. Choose **Cancel** to leave the data in place.
4. Choose **OK** only when you intend to remove the installation's operational records. After a successful reset, review the empty inventory and the reset entry in central **Change History**.

| Area | What Clean Start Clears |
| --- | --- |
| Devices, Racks and IPAM | Devices, rack contents, subnets, VLANs and IP allocations. |
| IT Assets and equipment custody | Stock, stock units, movements and corrections, assignments, returns, handovers and equipment associations. |
| Staff and Departments | Departments, membership, operational Staff details and directory entries without a login. Linked Staff identities and their existing eligibility are retained for sign-in accounts. Their names and email are restored from the retained account profile. |
| Suppliers, Purchasing and lifecycle | Suppliers, locations, contacts, notes, issues and updates, equipment and receipt associations, and per-Device lifecycle records. |
| Service Desk | Tickets in every status, replies, internal notes, stored attachments, status and assignment events, and all closure and reopening attempts. |

The reset restores the standard inventory options, category lists and lifecycle defaults. The default Service Desk categories include **General Question** for General IT Requests. User accounts, roles, permission overrides, sign-in safeguards, Optional Features choices and central **Change History** are retained. The central reset entry records the action without copying ticket contents.

Service Desk original-request and message read receipts are cleared with their tickets. Central Audit Trail records are retained; there is no ordinary ticket-delete or automatic ticket-expiry control in this baseline.

The reset is one database operation, including ticket attachments. An error rolls back the entire operation. Equipment assignments and returns are part of the reset. Ordinary deletion and legacy inventory import continue to protect referenced equipment. [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md)

![System Maintenance shows Review Clear System with an explanation that the operation clears operational records and restores default catalogues.](../v2.3.3/screenshots/settings-system-maintenance-desktop-light.png)

*System Maintenance shows the reset scope before you open the confirmation.*

## Check Access When Something Looks Wrong

| Symptom | What To Check |
| --- | --- |
| Technician has Service Desk permission but cannot see an equipment ticket | Confirm the account is active, the required MFA is enrolled, and the equipment section is enabled with effective Read access. |
| Staff Member cannot see a personal or shared ticket | Verify their linked Staff record, current Department, current equipment assignment and the equipment feature. Inspect the ticket under technician access before assuming it was removed. |
| A ticket appears in IT history only after an equipment move | The ticket may belong to an ended assignment. Current assignment access starts with eligible tickets for that assignment. |
| Clean Start is rejected | Review the confirmation and administrator permissions first. If the reset reports a database error, the operational records are still available. |

For employee-facing explanations, see [Service Desk Tickets](Service-Desk-Tickets.md).

[Follow The Connected Aster Services Support Request](Connected-Service-Desk-Journey.md) · [Guide Index](README.md)

<a id="general-it-request-screenshot-source"></a>
