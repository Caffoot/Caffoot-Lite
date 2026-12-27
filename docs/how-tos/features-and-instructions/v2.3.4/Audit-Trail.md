# Read The Audit Trail

Use **Audit Trail** to find out who changed a record, what they changed and when. If a Device has since been renamed, the event still shows its name at the time of the change.

[Find an event](#find-an-event) · [Follow one record’s history](#follow-history-by-record) · [Check what gets recorded](#check-recording-coverage)

You can search, open details and read a timeline without changing any event. The view is read-only.

## Before You Start

Sign in and complete multi-factor authentication (MFA) if asked. To open **Audit Trail** from the sidebar, you need Read access to at least one enabled section: **Devices**, **IPAM** or **Network Racks**. Access to IT Assets, Suppliers, Staff or employee tickets alone does not give you this menu item.

Once you open the Audit Trail, what you can see still depends on your section permissions. For example, a stock movement linked to a Device can be hidden if you cannot read that Device. If you cannot find an event, ask your administrator to check access rather than assuming it did not happen. Administrators with all infrastructure features off still retain essential administration and security history, but do not see the Audit Trail screen.

## Find An Event

1. Open **All Activity**. The list shows authorised saved changes, newest first. It shows who or what performed each action, what it affected and when it happened. **When (UTC)** shows the day, month and year followed by the 24-hour time in UTC, including seconds. For example, **27/12/2026 13:39:55** means 27 December 2026 at 13:39:55 UTC. **Recorded Events**, **Inventory Activity**, **Accounts & Security** and **Recorded Users** summarise the visible history. **Recorded Users** counts the identified accounts that performed recorded actions. It does not count anonymous or system activity or accounts that were only affected by an action. These are account names actually recorded in the visible history.
2. Enter a name, original reference, actor or event wording in **Search actor, record or event**.
3. Select **Area**, **Action** or **Performed By** to narrow the results. The Area choices reflect visible saved history. Staff Member and Department changes appear under Staff; role changes under Users. The Service Desk area covers the existing Clean Start ticket-data summary if visible to you, not ticket conversations.
4. Select **Clear Filters** to return to the unfiltered list. If no events match, revise or clear the filters.

For example, a Staff Member named Casey Reed may later be renamed Casey Morgan. The older saved event remains Casey Reed if that name was captured, while the subsequent event displays Casey Morgan. Searching for the original name can still find the earlier recorded change.

![All Activity showing the date and UTC time beside each event.](screenshots/audit-all-activity.png)

*Match the time and account to the change you want to check, then open View Details.*

## Understand The Affected Record

Select **View Details** beside an event. The dialogue retains the original actor, UTC time, result, reason and available field changes, and shows:

- **Displayed Record:** the recorded name, meaningful reference or record type shown in the list. Sign-in events use **Target Account** when the event records a target lookup. Only values captured in the event and available to your account are shown.

- **Recorded field changes:** understandable field labels and genuinely different recorded values. A missing value is **Not Recorded**; an explicit null or empty value is identified separately, unless the event's known meaning establishes **Not Assigned**. If a before-and-after pair is not available, the saved field names describe the event without claiming an exact difference. **No paired before-and-after values are available for this event** means the values are not available in your view; they may not have been recorded or may be withheld by your permissions.
- **Technical Details:** expand to inspect the **Internal Record ID**, **Record Name Source**, **Original Recorded Label**, readable field labels and recorded values (including unchanged context). Structured information is presented as labelled rows, including individual list entries. Missing values, empty groups and empty lists are identified explicitly. The original machine-readable data is available through the existing authorised JSON export, not displayed as code in the dialogue. This is collapsed initially. It contains only information already available to your account. A recorded ID alone does not prove continuity across replacement or reset.

Compare **When (UTC)** with the dates in **Recorded Field Changes**. A Purchase Date of **29/02/2024** means the equipment was bought on 29 February 2024. Someone may have entered that date later. Recorded times in field values keep their original precision and time zone. References, notes and the authorised JSON export keep their original text.

### Rack Accessory Changes

To find an accessory move, choose **Racks** under **Area** and **Updated** under **Action**. The event is headed **Rack Accessory Moved** only when the saved placement shows a move. A rename without a recorded move appears as **Rack Accessory Updated**. Open **View Details** to compare the recorded positions or side rails.

The record uses its saved name where available, otherwise its recorded type and position. **Historical name not recorded** means there was no usable name. You can still search by the original reference and see it in **Technical Details** where authorised. The Audit Trail does not look up today's accessory or rack name for an older event.

Removing a rack shelf records the shelf and former placement where available. **Remove From Shelf** for a single Device is a separate Device event. An accessory rename, later move or deletion does not change earlier entries.

### Other Recorded Changes

Older Staff, stock and inventory events can show a record type and **Historical name not recorded** rather than an internal identifier. Long Staff names may end in an ellipsis in new events; the directory entry itself is unchanged. Older Department names can appear where the original event recorded them, including after deletion. IP addresses, network ranges, VLAN numbers and receipt numbers remain useful search references.

Equipment allocation and stock movement can have a short summary without a before-and-after comparison. This does not imply that an earlier value was recorded. The saved field values remain in **Technical Details** where your access allows. Known Settings names and IPAM subnet counts are presented in plain English without changing the original export. The Dashboard activity summary uses the same recorded names. In Device field changes, familiar Device Type, placement and side rail names are shown; **Technical Details** retains the original recorded values.

### Supplier Association Changes

For equipment Supplier association events, the **Supplier** row combines the recorded reference and name where supported. A Device with no linked Supplier and an explicitly empty recorded Supplier name is **Not Assigned**. A recorded free-text name is shown as entered. A receipt's Supplier association concerns its linked Supplier, not the original receipt text.

New association events record the linked company's name at the time of that change, if available. The previous company's name describes the company at the time of this change, not necessarily its name when first assigned. Subsequent renaming or disabling does not rewrite an earlier event. Older events with only a numeric reference show **Historical name not recorded (Supplier reference …)**, not today's company name. A name unavailable to your account is shown as **Historical name not available**. Technical Details retains the original references and permitted recorded values. No new Supplier name is disclosed to accounts without Suppliers access; other existing permission and redaction rules remain unchanged.

For example, a Device is linked to fictional supplier Northlight Ltd. The new event records that name. If the company later becomes Northlight Services, the first event still displays Northlight Ltd; a subsequent association change may record Northlight Services as the previous company at that later event. Older ID-only events cannot be reconstructed from the current directory.

Expand **Technical Details** to inspect recorded references and permitted values in readable rows.

Unavailable values are not disclosed by expanding **Technical Details**.

## Read Role, Individual Permission And Department Changes

In **All Activity**, find the account or role and select **View Details**. The existing **Field**, **Previous Value** and **New Value** columns show the recorded differences:

- **Role Membership** means a role was assigned to or removed from the account. **Role Grant** describes a change to the role's configured Read or Edit permission; it does not mean that every account's effective access necessarily changed.
- **Individual Override** describes the account's own choice for that section. **Inherit From Roles** removes the individual choice; **Denied** explicitly blocks access. **Effective Access** is the resulting recorded access. An Edit override can change effective Read access to Edit; an override can also change while effective access stays the same. Only differing recorded values are shown.
- **Inherited Access**, **Inherited Role Grants**, section availability and effective read/edit flags appear when those recorded values differ. The recorded role name is used only if that side of the saved event identifies exactly one matching role. Otherwise the role reference is shown. Unchanged role or account context and original role references remain in **Technical Details**.

For example, fictional technician Morgan inherits Read access to Devices. An administrator confirms an individual Edit override. The event shows the override changing from **Inherit From Roles** to **Edit**, and effective access changing from **Read** to **Edit**. It does not list the unchanged role as newly assigned. The event describes the saved decision at that time, not a live permission check.

If a permission change you just confirmed is not visible, clear the filters and reload before looking for the event again.

For **Device Departments changed**, the comparison shows **Department Added** and **Department Removed**. **Not Assigned** describes the opposite side of that recorded addition or removal. New changes retain each affected Department's name at the time of the change. When a recorded name is available, the ordinary comparison shows only that name; its internal reference remains available in **Technical Details**. If Fictional Operations is removed and Fictional Facilities is added, the event keeps those names even if a Department is renamed later.

Older Department events may contain references without names. **Historical name not recorded (Department reference …)** identifies this limit explicitly; today's directory name is never substituted. Missing values remain **Not Recorded**. Unsupported historical structures are labelled as having an unsupported format, rather than being interpreted as a permission decision. Expand **Technical Details** to inspect the original permitted recorded values, then select **Close** or press Escape. These actions do not save or change anything.

If your access does not permit the original values, the existing **No paired before-and-after values are available for this event.** explanation applies. Technical Details does not reveal restricted data. Ask an authorised administrator to review the event if necessary; do not change database history to supply a name or reconstruct a permission decision. Search, filters, UTC timestamps, attribution and JSON export retain their existing behaviour.

## Follow History By Record

1. Open **Asset History**.
2. Enter a saved name or permanent record reference in **Find A Record**. Earlier recorded names can match the history.
3. Select the record in the list. The timeline shows its saved changes and the name attached to each event; **View Event Details** opens the same detail dialogue.
4. When the history can be reliably linked to the same record, the group uses the latest recorded name. Different people with the same name are not grouped together. When the link cannot be verified, the change is shown separately with **Identity not verified** and **No verified link to other events**. Reused inventory or movement identifiers, imported inventory and Clean Start are reasons to avoid treating an identical identifier as proof of the same historical record.

![Asset History showing an excluded Service Desk date of 05/06/2027 and the change recorded on 27/12/2026.](screenshots/audit-asset-history.png)

*On 27 December 2026 the administrator excluded 5 June 2027 from the Service Desk calendar.*

Each event shows its heading, actor, time in UTC and recorded label. Use **View Event Details** to inspect the saved entry. On a wide screen the button sits to the right; on a narrow screen it appears below the event text. Search, event counts and historical grouping are unchanged.

## Optional Feature Names

For optional-feature setting changes, the affected record displays **IT Assets**, **Equipment Lifecycle** or **Suppliers** for the saved identifiers `it_assets`, `equipment_lifecycle` and `suppliers`. A friendly name recorded with the event takes precedence. When a name is supplied only by this display mapping, **Record Name Source** in Technical Details explains that it is a friendly name for the recorded identifier.

Open **View Details**, then expand **Technical Details** to inspect **Original Recorded Label**, any recorded Internal Record ID and the original before/after values. Searching still matches the original identifier. Unknown identifiers and unrelated events retain their existing presentation. The display does not rewrite historical records or change JSON export.

## Check Recording Coverage

1. In **Audit Trail**, select the **Recording Coverage** tab. Read its retention and permission explanation. History has no automatic expiry and the Audit Trail offers no delete/purge control.
2. Use the following recording limits. **User And Permission Changes** and **Sign-In & MFA** are labelled **Recorded**. New events record the actor and outcome where known. Older records retain the information originally recorded.

   | Recorded Area | Scope And Limits |
   | --- | --- |
   | Inventory | Saved Device, IPAM, Rack/accessory and catalogue changes; supported imports, Clean Start and integrity repairs. Older events can lack actors or complete before/after values; large changes may retain a summary rather than every individual field. |
   | People And Access | Staff and Department changes, account creation and status changes, role and permission changes, and changes to employment and sign-in accounts. Access to private administration events is restricted. |
   | Equipment And Suppliers | Changes to equipment assignments and Department relationships, stock movements and corrections, Suppliers and equipment lifecycle records, subject to feature and equipment permissions. Some older records cannot be reliably linked to the same item throughout its history. |
   | Settings And Security | Changes to calendars and categories, email template drafts, publication and restoration of defaults, company branding, and outgoing email (SMTP) settings and tests. Also recorded are first-administrator creation, confirmed setup/recovery MFA, completed sign-ins, rejected and blocked credential checks (subject to the limits below), password changes, MFA enrolment and removal, and account recovery. Passwords, authenticator secrets and verification/recovery codes are not recorded as event contents. |

3. Use **All Activity → View Details** to inspect what the individual event actually retained. A saved label or summary does not establish that every action was recorded. Completed sign-ins are recorded only when a full session is issued. Password-only MFA challenges, pending enrolment and temporary-password proofs are not completed sign-ins. Page views, session lookups, logout, general validation errors and JSON exports are not added as access events; this is not comprehensive request logging.
4. For a ticket's conversation, use its authorised **Overview**, **Updates** and **History** in the Service Desk. Ticket messages, internal notes, attachments, assignment/status changes and resolution attempts have their own ticket records. They are not copied wholesale into application Audit Trail. Central calendar/template administration and the retained Clean Start summary are separate recorded events.

![The Recording Coverage tab in Audit Trail.](screenshots/audit-recording-coverage.png)

*Check which events are recorded before treating a missing entry as evidence.*

### Credential Recording And Privacy Limits

The Audit Trail records a rejected credential check from someone who is not signed in as **Failed**, or **Blocked** if rate limits prevented the attempt. It records up to **100 individual entries per fixed UTC 15-minute period** across both groups, plus at most one notice that further attempts were not recorded. The periods start at 00, 15, 30 and 45 minutes past each hour in UTC. Once the limit is reached, further public failures in that period are not individually retained; the marker does not say how many were omitted. The limit survives a restart and does not restrict completed sign-ins or successful security changes. Existing sign-in throttling and email-code attempt limits still operate independently.

Public failures show **Unauthenticated**. For a failed normal sign-in, check **Target Account** in Activity Details. Only authorised administrators can see these targets in history and exports.

- A saved username identifies the account that matched at the time of the lookup. The password may have been wrong, the account disabled or the MFA code incorrect after a correct password. The name tells you which account was targeted. It cannot tell you who entered the credentials and does not count the target as the person who acted.
- **Unknown account** means the lookup found no match. Older events keep their original wording. A missing historical lookup is never relabelled **Unknown account**.
- Blocked attempts and other credential observations do not use this field. Other events identify an affected account only when it was established independently.

These new observations exclude raw submitted usernames, peer addresses, passwords, MFA values, session tokens and email codes. Rejected signed-in password or MFA proofs and rejected email proofs for a valid challenge use fixed security descriptions. Expired or replayed proofs, wrong-origin or CSRF requests and general validation errors do not count as credential failures.

To review these events, select **Security** under **Area** in **All Activity** and open **View Details**. Compare **Performed By**, **Result** and, for rejected normal sign-ins with a lookup result, **Target Account**.

![Activity Details with a Security event marked Blocked.](screenshots/blocked-sign-in-event.png)

*Check the result and the affected record. A blocked attempt does not identify who entered the credentials.*

![A Security event with the result Not Recorded.](screenshots/unknown-security-event.png)

*Leave the outcome unknown if the historical record does not establish it.*

![Activity Details showing a successful sign-in by the fictional account alex.](screenshots/audit-sign-in-details.png)

*Compare the account, UTC time and result when investigating access.*

First-administrator creation shows **Initial setup**, setup MFA confirmation shows **Setup operation**, and host recovery shows **Local host operator**. These and **Unauthenticated** and **Application upgrade** remain available in the actor filter but are not counted as people when they describe an operation rather than an identified account. An absent historical action or result is **Not Recorded**; it is never assumed to have succeeded. Existing historical records are not rewritten.

A database failure may prevent an observation being stored. Credential rejection and the existing throttle and notification decisions still apply; successful session issuance and its audit event commit together. Use a complete installation backup for recovery. These records do not replace monitoring or establish that every failed request was retained.

## Export And Recording Coverage

1. Review the scope above, then select **Export History (JSON)**. The download is a JSON file that other tools can read. It includes the history loaded for your account, not only the rows that match your current search or filters.
2. Store it in an approved restricted location and share it only with authorised recipients. It can contain historical names, equipment references and, for authorised administrators, recorded sign-in targets.
3. Keep a separate complete installation backup for recovery.

The JSON retains original recorded fields, labels and only the references and details your account may access. It does not reveal redacted fields. Do not use it as an inventory restore file.

If you cannot find a change, clear filters, check the date in UTC and verify permissions with your administrator. If an original name or reference is missing, preserve the event as recorded. Do not edit database rows to repair an audit label. The existing retention and permission rules remain unchanged. Service Desk conversation text and authentication secrets are not added by this feature.

Related: [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md), [Staff Members](Staff-Members.md), [Legacy Import And Docker Upgrade](Legacy-Import-and-Docker-Upgrade.md).

[Follow The Connected Aster Services Support Request](Connected-Service-Desk-Journey.md) · [Guide Index](README.md)
