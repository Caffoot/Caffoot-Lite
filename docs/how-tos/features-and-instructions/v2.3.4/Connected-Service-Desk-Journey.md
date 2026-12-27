# Report A Laptop Problem And Follow Your Ticket

<a id="a-connected-service-desk-example-aster-services"></a>

<a id="a-connected-service-desk-example--aster-services"></a>

Alex wakes the laptop and the screen flickers. By the time Sam from IT comes over, it’s stopped.

To report a problem like this, find your laptop in **My Equipment** and select **Report A Problem**. Once you send the report, you can use the ticket number to read IT’s reply and tell them whether the fix worked.

[Report the problem](#find-your-laptop) · [Pick up the ticket in IT](#pick-up-the-ticket-in-it) · [Reply to IT](#reply-to-it) · [Reopen the ticket](#if-the-problem-comes-back)

In this example, Alex Morgan works in Accounts at the fictional Aster Services. Sam Taylor issued laptop **AST-LAP-014** to Alex in the [Connected Equipment Journey](Connected-Equipment-Journey.md). Here Alex keeps the laptop and mouse through 24 December 2026. The November return, reissue and write-off in the equipment guide are a different outcome. Use your own equipment and ticket number as you follow along.

If you need help with something unrelated to equipment, [raise a General IT Request](Service-Desk-Tickets.md#raise-a-general-it-request).

<a id="prepare-access-and-protect-the-conversation"></a>

<a id="1-identify-the-equipment"></a>

## Find Your Laptop

You’ll need an enabled account linked to your active Staff Member record. IT must have enabled **Devices** and assigned the laptop to you. You don’t need general access to Devices, the staff directory or Service Desk.

1. Sign in and complete any required multi-factor authentication (MFA).
2. Open **Workspace → My Equipment** in the sidebar or go to **My Account → Overview → Open My Equipment**.
3. Look under **Assigned To Me**. Alex finds **AST-LAP-014**. If two laptops look alike, use **Search Equipment** or open **Details** to check which is yours.

**Can’t find it?** Check **Shared With My Department** for shared equipment. If the laptop is missing, stop and ask IT to check your account link and the assignment. Don’t choose someone else’s laptop. You can only see the equipment details your assignment allows. [See what appears in My Equipment](Device-Assignments-and-My-Equipment.md#my-equipment).

<a id="2-open-report-a-problem"></a>

## Start A Ticket And Check Who Can See It

![My Equipment lists AST-LAP-014 and an optical mouse under Assigned To Me. Each row has its own Report A Problem button.](../v2.3.3/screenshots/journey-alex-my-equipment-current.png)

*Both rows have a **Report A Problem** button. Alex uses the one beside **AST-LAP-014**.*

1. On the laptop’s row, select **Report A Problem**.
2. In **Create Ticket**, check that **Ticket Type** is **Equipment-Linked Ticket** and **Device / Asset** shows the right laptop. Alex checks the name, type and model below the selection. If the preview is unavailable, check the equipment name. Starting from **My Tickets → Create Ticket** opens the same form, but you choose the equipment yourself.

**Using shared equipment?** Read **Department Ticket — Confidentiality Warning** before you type or attach anything. You’ll see it for a shared Device or an accessory that’s still on loan and explicitly linked to that Device. Authorised staff in every Department sharing that Device can see the report, employee-visible replies and permitted files. This includes Departments added later to the same assignment. All these Departments have equal access. There’s no private primary Department.

Keep passwords, MFA codes, recovery codes, personal records and sensitive screenshots out of tickets and files. IT staff should put private technical observations in a separate internal note.

If the laptop becomes unavailable, ask IT to check the assignment before opening the form again.

**Changed your mind?** To leave without creating a ticket, select **Cancel**, use the close button at the top or press **Escape**. If asked, choose **Keep Editing** to return to the draft or **Discard Changes** to leave.

[See the form and the shared equipment warning](Service-Desk-Tickets.md#raise-a-support-request).

<a id="3-submit-a-support-request"></a>

## Tell IT What Happened

Sam needs to know when the flicker starts and how long it lasts. Alex can describe both without guessing what’s broken.

1. Choose a **Ticket Category**. It starts blank. Alex chooses **Hardware / Physical Damage**. If no category fits, choose **Other / Not Listed**. [Reporting a software problem?](#if-the-problem-is-with-an-application)
2. Enter a **Subject** of up to 120 characters. Alex writes *AST-LAP-014 display flickers after waking*.
3. In **Description**, use up to 3,000 characters. Alex writes *After waking the laptop, the display flickers for about a minute. It started this morning and happens on battery and mains power.*
4. Alex skips **Attachment (Optional)**. If a file helps, attach a genuine PNG, JPEG, PDF, TXT, DOCX or XLSX file. The limit is 10 MB per file and 100 MB for all files kept on the ticket. Use only a harmless sample if you’re following the example.
5. Select **Create Ticket**. You can do this outside **Working Hours**. Keep the number in the confirmation. Alex gets **SD-0048**.

![Create Ticket with AST-LAP-014 selected, Hardware / Physical Damage chosen and Alex’s description of the flicker filled in.](screenshots/report-laptop-flicker-mobile-dark.png)

*The laptop is already selected. Alex tells Sam the screen flickers on both battery and mains power.*

The ticket starts **Open**, with **Medium** priority and **Unassigned** under **Assigned To**. Alex finds it in **My Tickets**. Shared equipment tickets appear in **Department Tickets**, even when you raised them yourself. Each tab starts with **Open** selected. Choose **Clear Filters** to see all statuses, then enter the number in **Search Tickets**.

**Did it save?** The ticket and its original attachment save together. If the form rejects the request, correct the highlighted field or replace or remove the rejected file. If you lose the connection, [check your tickets](Service-Desk-Tickets.md#find-and-review-your-tickets) before submitting again.

Waiting for IT? [See how to read and answer a reply](#reply-to-it).

<a id="5-open-and-assign-the-ticket"></a>

## Pick Up The Ticket In IT

Sam can pick up the ticket even if [the email alert](#who-gets-an-email) never arrives. To work on this laptop ticket, Sam needs MFA enrolment, **Service Desk Edit** and at least **Devices Read**. **Devices** must be enabled. Check your effective permissions, as a job title, Department or the **IT Staff** role name alone won’t give you access.

1. Sign in with MFA and open **IT → Service Desk → Ticket Queue**.
2. In the IT queue, **Created By** shows the account that opened the ticket. Sam checks **Requester** on **Overview** if someone called on Alex’s behalf. **Clear Filters** restores the default **Open** list. For other statuses, choose **Status → All Tickets**. Enter the number in **Search Tickets**.
3. Select **SD-0048** or **Open Details**. Check the problem and laptop on **Overview**.
4. Select **Assign Ticket**. To take the ticket yourself, choose your own account in **Assign To** and confirm with **Assign Ticket**. **Cancel** leaves the assignment unchanged.

![Assign Ticket for SD-0048 with sam.taylor selected in Assign To and the ticket still Open.](screenshots/sam-assign-ticket.png)

*Sam selects **sam.taylor**. The ticket stays **Open** until Sam confirms with **Assign Ticket**.*

The ticket now shows **In Progress** with Sam under **Assigned To**. If the action fails or someone has changed the ticket, check the latest details and your permissions before trying again. [Check technician access](Service-Desk-Administration.md).

<a id="6-record-the-support-update"></a>

## Ask Alex To Check The Screen

Sam checks the external display connection. Only Alex has seen the flicker so far.

1. Open **Updates**. Under **Add Ticket Update**, type your message in **Update**. Sam writes *I checked the external display connection. Next time you wake the laptop, does the built-in screen still flicker with the external display cable disconnected?*
2. Tick **Make Update Visible To Employee** so Alex can read it. Any files you attach have the same visibility as the message.
3. Select the orange **Save & Close Window** button. Find the ticket under **In Progress** and check the saved message in **Updates**.

![Sam’s question on SD-0048 with Make Update Visible To Employee ticked and Save & Close Window available.](screenshots/sam-share-ticket-update.png)

*With the box ticked, Alex can read the question. **Save & Close Window** saves the message and leaves the ticket **In Progress**.*

**Need to make a private note?** Write it separately and leave **Make Update Visible To Employee** unticked. This is the default. An internal note doesn’t email Alex or count as an unread reply for Alex. It can count as unread for other authorised technicians.

[Check who can read an update or download a file](Service-Desk-Tickets.md#add-a-note-share-an-update-or-manage-files).

<a id="7-read-the-reply-and-respond"></a>

## Reply To IT

Alex spots a number beside **My Tickets**. The sidebar and tab numbers count tickets with unread replies across all pages and filters. The number beside **SD-0048** counts unread replies on that ticket.

1. Open **My Tickets**. If the list still shows only **Open** tickets, select **Clear Filters**. Sam has already moved this one to **In Progress**.
2. Select the ticket number, then **Updates**. Reading **Overview** or **History** leaves the replies unread.
3. In **Reply To IT**, Alex writes *The built-in screen still flickers after waking with the external cable disconnected.* Select **Send Reply**.

![Alex’s Updates tab for SD-0048 shows Sam’s question above the answer in Reply To IT and the Send Reply button.](screenshots/alex-reply-to-it.png)

*Alex can read Sam’s question while writing the answer. **Send Reply** keeps both messages on the same ticket.*

Only the replies that load successfully in **Updates** are marked as read for you. Your own replies don’t count. Sam and other readers keep their own counts. If the conversation fails to load, nothing is marked as read. If the badge doesn’t clear or a new reply arrives, open **Updates** again.

If the ticket has closed and you still need help, [reopen it](#if-the-problem-comes-back) before replying or adding a file. [More about unread replies](Service-Desk-Tickets.md#recognise-and-read-new-replies).

<a id="8-resolve-with-a-visible-note"></a>

## Close The Ticket And Explain The Fix

Sam finds a faulty display cable and replaces it. Alex wakes the laptop three times. The screen stays steady.

1. Open the ticket. If it’s **On Hold**, select **Resume Ticket** and confirm. The ticket returns to its previous status, **Open** or **In Progress**.
2. Select **Close Ticket**. The employee can read the **Resolution Note**, so describe only the work you actually did and what you checked.
3. Sam enters *Replaced the faulty display cable and checked three wake cycles with Alex. No flicker returned.* You can’t leave the note blank.
4. Confirm with **Close Ticket**. To leave the ticket open, select **Cancel** instead.

![Close Ticket for SD-0048 with a Resolution Note about replacing the cable and testing the screen three times.](screenshots/sam-close-ticket.png)

*Sam tells Alex which part was replaced and how they checked the fix. Alex can read the note once Sam selects **Close Ticket**.*

The status changes to **Closed**. The ticket keeps the note with this repair, even if the problem comes back.

<a id="9-reopen-if-the-problem-returns"></a>

## If The Problem Comes Back

While Alex still has access, the same ticket lets Sam see what’s already been tried.

1. In **My Tickets**, choose **Ticket Status → Closed** and open **SD-0048**.
2. Check the number before you go any further. In the employee view, there’s no confirmation step. To leave the ticket closed, select **Close Window**.
3. Select **Reopen Ticket**. Check that the status is **Open** and Sam is still assigned. The previous note and **History** are still there.
4. Open **Updates**, describe what’s happened in **Reply To IT** and select **Send Reply**. Sam can find the ticket in the shared queue again.

If you’re reopening it from the IT queue, select **Reopen Ticket** and confirm, or select **Cancel** to leave it closed. [See the technician actions](Service-Desk-Tickets.md#assign-pause-resolve-or-reopen-a-ticket).

**When the laptop changes hands**, Alex loses employee access to the old conversation. The next holder can’t read Alex’s ticket, and Alex can’t read the new holder’s tickets. Authorised IT staff keep the history. [Check how a handover affects access](Service-Desk-Administration.md#what-happens-to-service-desk-tickets-when-equipment-changes-hands).

## If The Problem Is With An Application

Alex didn’t need to name any software for a flickering screen. If you choose **Software / Applications** for an eligible Laptop or Workstation PC, **Affected Software (Optional)** lets you choose an application recorded on that Device. Choose **Other / Not Listed** if yours is missing, or leave the field blank.

<a id="4-understand-the-it-notification"></a>

## Who Gets An Email?

A missing email or failed delivery doesn’t remove a saved ticket. Check the ticket in Caffoot Lite. An email link still requires you to sign in with the right access.

| What Happens | Who Can Receive The Email |
| --- | --- |
| Alex creates the ticket | The single IT support mailbox can receive **Ticket Created** with the number, initial **Open** status and a link to the IT ticket. The subject, description and attached files stay out of this alert. Tickets created by IT don’t trigger it. |
| Sam takes the ticket | There’s no email when you assign a ticket to yourself. |
| Sam shares an update or closes the ticket | Alex can receive **Ticket Update** with the message or **Ticket Closed** with the resolution note. |
| Alex replies or reopens the ticket | Sam can receive **Employee Reply** as the current technician and **Ticket Reopened** if still assigned and eligible. |

For the first alert, an administrator must [set up outgoing email (SMTP)](Email-Templates-and-Company-Branding.md#configure-outgoing-email-smtp) and enter the **IT Support Email Address**. If SMTP is unavailable or the address is blank, use the queue.

For emails sent to individual accounts, the recipient needs a verified email address saved on the account and current access to the ticket. A successful SMTP test only means the mail server accepted that test for sending. It doesn’t verify Alex’s address or show whether Alex can recover the account. [Check notification rules and recipients](Service-Desk-Administration.md#check-which-service-desk-emails-are-sent).

<a id="10-review-reporting-and-recorded-history"></a>

## How One Ticket Can Have Two Closures

In **Service Desk Activity**, Sam chooses a **Reporting Period**. The report covers tickets Sam can see and uses the installation’s time zone. **Current Workload** always shows what’s outstanding now.

Suppose Alex reports the fault, Sam closes the ticket and Alex reopens it. Sam closes it a second time and Alex reopens it again. Here’s how that one ticket counts if it all happens in the same period.

| Tickets Created | Closure Events | Tickets Reopened | Current Status |
| --- | --- | --- | --- |
| 1 | 2 | 2 | Open |

### Who Gets Credit For The Work?

Under **Technician Activity**, the figures follow the people who did the work. Each attempt runs from creation or reopening to closure. Reopening keeps the earlier measurements.

- **Work Started** counts the first new IT update in each attempt, whether internal or shared. Sam’s question counts once. Assignment, the move to **In Progress**, reopening and further updates in the same attempt don’t count.
- **Tickets Closed** credits whoever closes the ticket. After the first repair, Sam has one start and one closure.
- If you close a new or reopened ticket before anyone adds an IT update, the required visible resolution note counts for both totals. There’s no need to write a separate update.

[See more reporting examples](Service-Desk-Tickets.md#what-the-figures-count).

### What Does The Time Mean?

**Average Resolution Time** uses working time for attempts closed during the period. It excludes time on hold, time outside working hours and excluded dates.

- A dash with no closures means there’s nothing to average.
- **0h 0m** can be a genuine result when no working time elapsed.
- A dash with an explanation means at least one measurement is incomplete, for example because the time zone history is missing. The closure still counts.

If the installation’s time zone (`TZ`) is missing or invalid, period reports and working-time calculations are unavailable. You can still use tickets and **Current Workload**. Ask your administrator to check the time zone. [Check how working time is measured](Service-Desk-Administration.md#understand-working-time-measurements).

## Check The Ticket History

**History** shows the changes you have permission to see, who made them and when. Open **Updates** to read the conversation. The separate **Audit Trail** covers specific administrative and inventory changes. It doesn’t record every action or copy every ticket conversation. A JSON audit export can’t restore an installation.

[Check what the Audit Trail records](Audit-Trail.md#check-recording-coverage) · [Browse the user guides](README.md)
