# Staff Members

A new colleague can receive equipment before they have a login. [Look for their Staff record](#find-a-staff-member) first. If you cannot find one after checking the filters, [add the person](#add-a-person-without-a-login).

Use **Staff Members** to keep contact details, Department and Staff status up to date and to review assigned equipment. An administrator can [link a login](#create-and-link-an-optional-caffoot-login) and manage individual permissions. If someone leaves, [review their equipment and access](#mark-as-left-company-or-reactivate).

| Record | Purpose |
| --- | --- |
| Staff Member Directory Record | The person’s details, optional Department and assigned equipment. |
| Caffoot Login | The account used to sign in, with a fixed sign-in username, password, MFA and access settings. |
| Staff Member Role | The baseline security role assigned to ordinary logins. It does not grant access to the Staff directory or general inventory. |

Linked records share first name, surname and email after any saved differences have been resolved. Staff status, Department and equipment belong to the Staff record. Sign-in status and security belong to the account. Department membership grants no application permissions.

## Before You Start

- **Staff Members Read** permits directory viewing. **Staff Members Edit** permits adding people and managing employment details. It permits employment status changes for people without linked logins. Changing linked Staff status also requires administrator authority.
- Staff Members and Departments are core sections, subject to permissions. They do not depend on the optional IT Assets switch and need not be populated to use Devices or IPAM.
- Creating a login, reviewing individual permissions or resolving linked profile differences requires an active administrator who has enrolled in MFA. Creating or resolving a difference from the Staff form also requires Staff Members Edit. A directory editor can change shared names and unlinked contact emails. To change a linked email address, ask an administrator or have the account holder change it in My Account.
- Devices and IT Assets have independent rights and switches. Read access shows the corresponding equipment on Staff Details; Edit permits its authorised actions. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).

Collect known work details before starting. Do not enter passwords, recovery codes or other secrets in directory fields.

## Find A Staff Member

![Staff Members showing View Details and Edit on a phone in dark mode.](screenshots/staff-directory-actions-mobile-dark.png)

*Use View Details to check the person. Edit is available to people with permission to change Staff records.*

1. Expand **Staff** in the sidebar and choose **Staff Members**.
2. Enter part of the person’s name or Department in **Find A Staff Member**. Administrators can also enter part of the linked sign-in username.
3. Use **Staff Status** to choose **All Statuses**, **Active** or **Left Company**. Clear the search and check All Statuses if a person seems missing.
4. Scroll the table sideways on a narrow screen to reach **View Details** and **Edit**. Choose **View Details** beside the correct person. If names are similar, check their Department and, if you are an administrator, their username.
5. Read **Personal Details**, **Organisation** and, where authorised, **Caffoot Login**. Equipment panels require independent equipment access.
6. Choose **Back To Staff Members** to return to the list.

**No matching Staff Members.** means nobody matches your search and status filter. Clear the search and choose **All Statuses** before adding another record.

If the directory could not be loaded, select **Retry** beneath that message. The Staff Members list returns when the read succeeds. If the message appears again, check your connection or access and retry rather than adding a duplicate Staff record.

**No Department**, **No Email Recorded** and **Name Not Recorded** describe missing details. Administrators see linked usernames and **Linked Login** or **No Login** beside the Staff status. Account status, authenticator enrolment and assigned roles appear in the administrator’s Caffoot Login card.

![Staff Members list with a fictional profile illustration beside Morgan Reed and an R initial beside Riley Shaw.](../v2.3.1/screenshots/5fa28db-presentation/473-staff-directory-light-1440.png)

*The directory keeps the name visible whether it displays a profile photograph or an initial.*

![Staff Members directory with employment status and View Details, without login badges or Edit.](screenshots/staff-directory-reader.png)

*In the later offboarding example, Alex has left the company. A directory reader can see employment status but cannot see linked usernames or login badges.*

An active Staff Member with a linked active login can show their current profile photograph in the directory. Otherwise the row shows an initial and the recorded name. For former Staff Members, the initial remains even if a photograph had previously been uploaded.

## Add A Person Without A Login

1. Open **Staff → Staff Members → + Add Staff Member**.
2. Enter **First Name** and **Surname**. Both are required for a new person.
3. Complete any known optional fields described below.
4. Check **Staff Status**. **Active** permits eligible new equipment assignments; **Left Company** retains a person and their existing relationships without permitting new assignments.
5. Leave **Create Caffoot Login** switched off when no login is needed. The form explains: “Only create a login if this person needs to sign in.” A non-administrator cannot enable account creation here.
6. Choose **Save Staff Member**. A successful save opens Staff Details and reports that the Staff Member was saved.
7. Check the saved name, Department and status. Choose **Edit Staff Member** if a correction is needed.

| Field | What To Enter Or Expect |
| --- | --- |
| First Name / Surname | The person's known name. Do not invent names from a username. |
| Email Address | Optional valid contact address. When a login is created, the saved account address starts unverified. |
| Department | One optional active Department, or **No Department**. Departments have no hierarchy. |
| Job Title | Optional description such as Service Coordinator. It grants no security role. |
| Telephone Number | Optional work contact number. |
| Location | Optional directory location. It does not move assigned Devices or change their Location field. |
| Staff Status | Active or Left Company. Left Company disables a linked login; reactivation leaves it disabled. |

Names allow up to 100 characters each; Job Title 120, Telephone Number 100, Location 200 and Email Address 254. Enter ordinary text on one line; do not paste tabs or line breaks. If you enter an email address, use a valid address such as `alex.morgan@example.org`; `alex@` is invalid. Existing migrated blank names may remain blank until the true name is known.

**Cancel** or **Back To Staff Members** leaves without saving. If you have changed the form, choose **Keep Editing** or **Discard Changes** before leaving. If validation rejects a save, correct the identified fields and try again. Each independent field error remains until its value is corrected or checked again. Record-wide problems appear once for the form. A failed save does not leave a partial Staff record.

For a fictional example, create **Alex Morgan**, select **Accounts**, enter `alex.morgan@example.org`, leave Create Caffoot Login off and save. Alex can now receive eligible equipment but has no credentials and cannot open My Equipment. Department membership has granted no application access.

![Add Staff Member with Jordan Rivers, Service Coordinator, Training Office and Create Caffoot Login off.](../v2.3.2/screenshots/staff-add-personal-details-desktop-light.png)

*This draft is for Jordan Rivers at the Training Office. Leave Create Caffoot Login off to save only the Staff record. The next example starts after that save.*

## Create And Link An Optional Caffoot Login

This form links the login to the Staff record, including any existing equipment assignments. The usual account security rules still apply.

1. As an authorised administrator with Staff Members Edit, start **+ Add Staff Member**, or open an existing unlinked person's **Staff Details → Create Login**.
2. Review the Staff details and confirm **Staff Status: Active**. Creating or linking a login for Left Company Staff is rejected. For an existing person, confirm this is the record holding their equipment.
3. Enable **Create Caffoot Login** if the Create Login action has not already enabled it.
4. Enter a unique, [permitted **Username**](Roles-Section-Permissions-and-MFA.md#reserved-account-names), an **Initial Password** and the same value in **Confirm Initial Password**. Follow the existing [password rules](Roles-Section-Permissions-and-MFA.md).
5. Review the **Staff Member** default-role explanation. New logins start with the baseline role and have no general inventory access.
6. Choose **Save Staff Member**. Caffoot Lite saves the Staff details, the account and their link together. If it rejects the save, it does not create a partial record or login.
7. Check the linked account on Staff Details. Select **Manage Permissions** whenever you need to review or change individual access. Give the person their initial credentials securely and direct them to the [account and MFA instructions](Roles-Section-Permissions-and-MFA.md).

If **This username is already in use. Please choose another username.** appears beneath **Username**, enter a different username. For example, `Alex.Morgan` conflicts with `alex.morgan`. The form keeps the other Staff details you entered and clears both password fields. Re-enter the two passwords and select **Save Staff Member** again. The existing account keeps its credentials and the rejected save creates no Staff record or login.

If the form is redrawn while you keep editing, its password fields are cleared for security. Your other permitted entries and relevant validation feedback remain. Re-enter both password fields before saving a login; do not copy a password into another Staff field to preserve it.

On the **Caffoot Login** card, check **Username**, **Account Status**, **Authenticator** and **Assigned Roles**. Select **Manage Permissions** below **Assigned Roles**.

- **Personal Details** shows the read-only **Sign-In Username**.
- **Roles** and **Permissions** let you [review the account’s access](Roles-Section-Permissions-and-MFA.md#review-an-account).
- **Account Controls** brings together employment status, login status and security controls.

Switching tabs keeps your personal edits. The header, tabs and footer stay visible as the contents scroll. From any tab, choose **Save Personal Details & Close Window** if you made changes or **Close Window** if you didn’t.

If you use **Close** or Escape with unsaved personal details, choose **Keep Editing** or **Discard Changes**. Anything you already saved under roles, permissions or account controls stays in effect. See [Personal Details](Personal-Details.md) for the full procedure.

Users with an active linked Staff record can raise [General IT Requests](Service-Desk-Tickets.md#raise-a-general-it-request) in **My Tickets**, even with equipment features off. Current equipment assignment governs equipment-linked tickets in **My Tickets** and **Department Tickets**. Wider IT Service Desk or inventory access requires the relevant section permissions.

The Staff form offers no general merge or relink control for existing accounts. If an account is already linked to a different record, refer the discrepancy to an administrator; do not create a duplicate login or rewrite names to disguise the conflict.

![Edit Staff Member for Jordan Rivers with Create Caffoot Login on, jordan.rivers username and the two empty password fields side by side.](../v2.3.2/screenshots/staff-create-login-desktop-light.png)

*The existing Jordan record has an unsaved optional login draft. The two initial password fields are empty and the default role is Staff Member.*

### Existing Accounts And Migrated Details

The earlier Staff upgrade links accounts that lacked a Staff record, copying available first name, surname and email. In the unified workflow, start-up fills any missing first name or surname from the corresponding saved value. It can also copy a saved account email into an empty Staff contact field. The original links, IDs, history, equipment and account security are preserved.

A Staff email with a blank account email still needs an administrator’s decision before it can become an account address. Two different nonblank values also need a decision. A record with both names blank can stay **Name Not Recorded** until the correct details are known.

### Correct A Reserved Login Name

A new Username must follow the [reserved account name rules](Roles-Section-Permissions-and-MFA.md#reserved-account-names), including when creating a login for an existing Staff Member. If **This name is reserved. Please choose another.** appears beside Username, no part of that save is committed. Your Staff details remain in the form, focus returns to Username and both password fields are cleared. Choose an allowed name such as `morgan.support`, re-enter the password and confirmation, then save again. Use the existing cancellation controls to leave without saving. Existing linked reserved usernames and display names do not prevent ordinary Staff edits.

![Add Staff Member draft for Morgan Reed with the reserved username error and empty initial password fields.](../v2.3.3/screenshots/staff-reserved-username.png)

*In this separate Morgan Reed draft the username is reserved. Choose another username and re-enter both password fields. The Staff details remain in the form.*

## Edit Staff And Shared Personal Details

1. Choose **Edit** in the directory or **Edit Staff Member** on Staff Details.
2. Change the intended fields. For a linked record, a new first name or surname updates both records. For example, changing fictional Alex Morgan’s surname to Rivers updates the Staff name and their personal details in My Account.
3. Change an unlinked contact email with Staff Members Edit. For a linked account email, sign in as an authorised administrator or ask the account owner to change it in **My Account → Overview → Personal Details**. The account owner must verify a changed email to use it for password recovery.
4. Choose **Save Staff Member** and check the saved Staff Details. **Cancel**, **Back To Staff Members** or navigating to another section asks what to do with changed entries. **Keep Editing** retains them; **Discard Changes** leaves the last saved record in place.

Changing Department, job title or location does not change account permissions or move equipment. **Left Company** disables a linked login, ends existing sessions and cancels outstanding codes and temporary-password changes. **Reactivate** leaves the login disabled. Account owners can edit shared names and email in **My Account → Overview → Personal Details → Save Personal Details**. Account display name and photo belong to My Account. The sign-in username stays fixed.

![Edit Staff Member for Jordan Rivers with Service Coordinator, Training Office and Active selected.](../v2.3.2/screenshots/staff-edit-personal-details-desktop-light.png)

*Jordan’s job title and location are on file. The optional login draft shown earlier was left unsaved.*

### Resolve A Difference Between Staff And Account Details

1. As an authorised administrator, locate the person in **Staff Members** and choose **Edit**.
2. For each **Resolve Difference** field, compare the saved **Staff** and **Account** values. Check the intended value with the person if it is unclear.
3. Choose **Keep Staff Value** or **Keep Account Value** to use that saved value on both records. For a field you are not resolving, leave **Leave Both Values Unchanged** selected. You can still save unrelated edits.
4. Select **Save Staff Member** and confirm the selections. Dismissing the confirmation preserves the form for review. Saving resolves the selected fields and opens Staff Details.
5. If the account email changed, ask its owner to verify the saved address in My Account. Previous verification and outstanding verification or recovery codes are cleared. Choosing the existing account address preserves its verification status and outstanding codes.

For example, the Staff record for fictional Taylor Cole might still show Taylor while the account shows Tay. After confirming the preferred name, choose **Keep Account Value** for First Name. Leave an unrelated email difference unresolved until Taylor confirms the address. If My Account asks the user to contact an administrator about a field, they can still save other personal details by leaving that field at its saved account value.

![Edit Staff Member showing Staff Taylor versus Account Tay, different saved emails and separate Resolve Difference selectors set to Leave Both Values Unchanged.](../v2.3.2/screenshots/staff-resolve-differences-desktop-light.png)

*Taylor/Tay and the two fictional email addresses are saved differences. Both resolution selectors still say Leave Both Values Unchanged.*

The native save confirmation asks **“Save the selected personal details to both the Staff record and Caffoot account?”** If you choose the Staff email to replace the account email, it adds **“The account email must be verified before it can be used for password recovery.”** Read the complete message before confirming.

### Recover From A Stale Edit

1. Read the message when the Staff Member was changed elsewhere. Your entries and any selected resolutions stay in the form.
2. Note any non-sensitive edits you still need. Choose **Refresh Current Details** and confirm to replace your unsaved entries, including any login fields, with the current saved values. Cancel the confirmation to keep editing.
3. Review the new values and Department choices, reapply the necessary changes and select any resolutions again before saving.

An existing archived Department membership can be retained during an edit. An archived Department is unavailable for a new membership.

Refresh Current Details asks **“Refresh this Staff Member? This will replace your unsaved details, including any login fields, with the current saved values.”** Cancel keeps your current form entries.

<a id="mark-inactive-or-reactivate"></a>
## Mark As Left Company Or Reactivate

Use **Left Company** when someone has left, rather than to record a temporary absence. Staff Members Edit permits employment details management and status changes for people without linked logins. A linked person's employment status requires both Staff Members Edit and administrator authority. A directory editor can still save permitted employment details, but the linked status control is unavailable.

1. Open **Staff Details**, confirm the person and review **Assigned Equipment** and **Assignment History** with the necessary equipment access.
2. Choose **Mark As Left Company**, or, for a linked login, open **Manage Permissions → Account Controls** and use the same action under **Employment Status**.
3. Read the confirmation. Confirming sets **Left Company**, disables any linked login and revokes its existing sessions and outstanding email verification, recovery and temporary-password change proofs together. Cancelling makes no change. The server rejects unauthorised or stale changes without saving part of the operation.
4. Check the **Left Company** status. A linked login shows **Disabled**. Existing assignments, equipment custody, tickets and historical records are retained; no physical return or stock increase is invented. New equipment assignments to this person are rejected. On Staff Details, Assigned Equipment explains that the staff member has left the company, outstanding assignments are retained and new assignments are unavailable.
5. Record the equipment actually returned through the existing [return/write-off](IT-Assets-Issue-Return-and-Write-Off.md) or [handover](Associated-Equipment.md#reassign-a-workstation-directly) workflow. Authorised IT retains the relevant history.

To restore employment eligibility, select **Reactivate** and confirm. Reactivation preserves history and leaves the login disabled. An administrator must then explicitly choose **Enable Login** in **Manage Permissions → Account Controls** if sign-in is appropriate. The server prevents enabling a login or creating a new linked login while the Staff Member remains Left Company. Add/Edit Staff uses the same server policy; changing that form does not bypass it. Staff records have no permanent-delete action.

If **Mark As Left Company** or **Reactivate** is rejected because the record changed elsewhere, choose **Refresh Current Details** beside the status error in Staff Details or Account Controls. Review the saved status and decide whether to use the status action again. Refreshing reads the current details; it does not repeat the rejected change. This is separate from refreshing an edit form, which asks before replacing your unsaved entries.

You cannot mark your own signed-in administrator account as Left Company, and the last active administrator cannot be disabled. If Caffoot Lite blocks the change, keep the records intact and ask the person responsible for your installation to review administrator access. Do not bypass the safeguard.

Here Alex leaves with AC-LAP-07 still assigned. Mark As Left Company disables Alex's linked login and ends its sessions, while the laptop remains outstanding. IT records its return only when the laptop comes back. The same rule applies to each item if someone leaves with several outstanding issues. If Alex returns to the company, Reactivate restores assignment eligibility; the administrator reviews access before explicitly enabling the login.

During an upgrade, Caffoot Lite disables enabled logins linked to Staff who have left or were marked inactive, ends their sessions and cancels outstanding codes and temporary-password changes. If that would leave no active administrator, startup stops and reverses those changes. Verify your own isolated upgrade and matching-image recovery before changing production. The recorded recovery tests cover local AMD64 source builds, not Raspberry Pi, Portainer or ARM64 recovery. See [upgrade safeguards](Legacy-Import-and-Docker-Upgrade.md#left-company-linked-login-reconciliation).

![Alex Morgan marked Left Company with a disabled login and AC-LAP-07 still assigned.](screenshots/staff-left-company.png)

*Alex’s linked login is disabled. Roles, MFA enrolment and history stay on record. AC-LAP-07 remains assigned pending its return.*

From Alex’s Staff Details, the browser-native confirmation reads **“Mark As Left Company Alex Morgan? Any linked login will be disabled and active sessions ended. Equipment, tickets and history are retained.”** The Add/Edit Staff form instead asks **“Mark As Left Company? Any linked login will be disabled and active sessions ended. Equipment, tickets and history are retained.”** Read the actual wording and choose Cancel if the change is unintended.

## Work With Equipment

In **Add Staff Member** or **Edit Staff Member**, the **Equipment And Ticket Access** guidance follows the selected Staff Status. For Active, it explains that equipment can be assigned to eligible Staff and that ticket access depends on the linked account and its permissions. For Left Company, it explains that existing assignments remain for tracking and return, and new assignments are unavailable. Changing the selection updates the guidance immediately; it does not change saved status, equipment custody or login access until the existing Save and confirmation workflow succeeds. Use **Return Equipment** to record actual physical returns. Cancel leaves the saved record unchanged.

The [Edit Staff Member example](#edit-staff-and-shared-personal-details) shows the guidance for **Active**.

![Edit Staff Member for Jordan Rivers with Left Company selected and guidance about retained equipment and unavailable new assignments.](../v2.3.2/screenshots/staff-left-company-guidance-desktop-light.png)

*Jordan’s status is set to **Left Company** in the form. Check the guidance about outstanding equipment before saving.*

![Separate Staff Details example showing Alex Morgan with no linked login, Left Company status and Reception-PC still assigned.](../v2.2/screenshots/milestone-01-native-followups/staff-details-left-company.png)

*This earlier example also uses the name Alex Morgan. Here there is no linked login and Reception-PC remains assigned. Leaving the company does not record a return.*

**Assigned Equipment** shows Devices and outstanding IT Assets assigned directly to the person, according to your access. For an IT Asset, the **Equipment** column shows the issued name and, when recorded, its original issue category on a second line. **Tracking** still shows **IT Asset · Quantity: N**. A missing category is not inferred. **Assignment History** retains the original relationships and responsible accounts.

![Staff Details for fictional Morgan Reed showing a Keyboard category on the second line of the Equipment cell and IT Asset quantity two in Tracking.](../v2.3.1/screenshots/5fa28db-presentation/502-staff-equipment-light-1440.png)

*Assigned Equipment shows the category recorded on issue; the quantity stays in Tracking. **No Device assignment history.** means that no Device assignment is recorded here. Stock issue entries can still appear below it.*

With Devices Edit, **Assign Equipment** records an eligible initial Device allocation to an active person. With IT Assets Edit, **Issue Equipment** opens stock issue for them. **Return Equipment** beside outstanding stock remains available for Staff who have left. Device returns require both relevant equipment permissions. Follow [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md) and the linked stock guides for the full checks.

A linked person opens **My Equipment** for limited personal/shared information without gaining general inventory rights. If someone changes Department, they see the new Department’s shared equipment the next time they open **My Equipment**. Their personally assigned equipment and the Department’s Device assignments stay where they are.

## Troubleshooting

| Problem | Check Or Recovery |
| --- | --- |
| Staff Members is absent | Ask an administrator to check Staff Members access. The baseline role or a directory record alone is insufficient. |
| Manage Permissions is unavailable | Sign in as an active administrator with MFA, and check that the Staff Member has a linked login. |
| Create Login is unavailable | Check administrator authority, Staff Members Edit and whether the record already has a login. |
| The initial password is rejected | Follow the password rules, match both entries and check that the username is unused. Retry on the same Staff record. |
| A Department is missing | Check whether it is archived; do not create a duplicate Department. |
| Equipment is absent | Check independent Devices/IT Assets permissions and switches, then the actual holder. A restricted panel does not prove no equipment exists. |
| A leaver can still sign in | Check the saved employment and login statuses with an administrator. Left Company disables a linked login; a rejected change leaves both records unchanged. |
| The connection fails during save | Reopen the record to establish what was saved before retrying. A missing success message does not prove failure. |

## Related Guides

- [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md)
- [Departments And Shared Equipment](Departments-and-Shared-Equipment.md)
- [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md)
- [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md)

[← Guide Index](README.md)

[Connected Equipment Example: Supplier, Stock, Assignment And Later Use](Connected-Equipment-Journey.md).
