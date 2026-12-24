# Roles, Section Permissions And MFA

[← Guide Index](README.md)

Caffoot Lite links a person’s sign-in account to their Staff directory record. The account controls sign-in and access. The Staff record holds their Department, Staff status and equipment relationships. A receptionist may need only their own equipment list; a technician may edit Devices; an administrator manages accounts and organisation settings. Roles let an administrator reuse a set of permissions, while individual overrides provide deliberate exceptions for one person.

MFA means **multi-factor authentication**: signing in with a password and a changing six-digit code from an authenticator app. Wider Read access as well as Edit access requires MFA. An enabled additional role also requires MFA even when it grants no section access.

## Start With A Task

- **For your own account:** [Verify your email address](#prepare-verified-email-recovery), [check a save after refreshing](#reload-my-account-safely), [change your password](#change-your-password-safely) or [recover it from sign-in](#recover-your-password-from-sign-in).
- **For someone else’s account:** [Create a sign-in account](#create-a-sign-in-account), [review it](#review-an-account) or [change a section permission](#set-an-individual-section-override).
- **For a team:** [Set up reusable roles](#create-and-maintain-roles). Check [the access decisions](#understand-the-three-access-decisions) before granting wider access.

## Before You Start

To manage an individual account, sign in as an active **Administrator** with MFA enrolled and open **Staff → Staff Members**. Use **Staff → Permissions → Manage Roles** for reusable roles. Staff Members Edit and Departments Edit alone do not grant account administration.

For your own settings, open **My Account**. You do not need general inventory permission to update your own profile, change your password, manage eligible MFA settings or use [My Equipment](Device-Assignments-and-My-Equipment.md). Keep your username, password and authenticator available before changing security settings.

There is no public registration. An administrator creates a login, either here or through the authorised [Staff Members](Staff-Members.md) workflow. A Staff record can exist without a login. **Mark As Left Company** disables the linked login and revokes sessions and outstanding verification, recovery and temporary-password change proofs in the same save. **Reactivate** restores Staff eligibility but leaves that login disabled until an administrator separately selects **Enable Login**. Disabling a login alone does not return equipment or change employment status. See [employment changes](#employment-status-and-linked-login-security).

## Understand The Three Access Decisions

A section is available only when the account is active, its MFA requirements are satisfied, the account has the relevant permission and any organisation feature switch is enabled.

| Decision | What It Controls | Where To Review It |
| --- | --- | --- |
| Account status | Whether a person can sign in | **Staff → Staff Members → Staff Details → Manage Permissions** |
| Roles and individual permissions | Which sections the account may read or edit | **Manage Roles** and the account's **Assigned Roles** and section permission controls |
| Optional Features | Whether the organisation uses an optional section | Administrator **Settings & Data → Optional Features** |

Enabling a feature does not grant permissions. Granting a permission does not enable a feature. An Administrator has account and system administration authority and configured access to all sections, but cannot use a disabled optional section simply by being an administrator.

### Sections And Permission Levels

| Section Permission | Meaning |
| --- | --- |
| **No Access** | No general access to that section |
| **Read** | View permitted records and information; no authority to change that section |
| **Edit** | View and change permitted records, subject to the workflow's other permissions and safeguards |

There are eight section controls. Check the one that covers the task.

- **Devices**, **IPAM**, **Racks**, **IT Assets** and **Suppliers** each have an independent organisation switch. **Racks** controls access to **Network Racks** in the menu.
- **Staff Members**, **Departments** and **Service Desk** are core functions with their own permissions. Service Desk permissions control the IT workspace. An employee’s right to see a ticket is checked separately.

**Equipment Lifecycle** is the sixth optional feature. It uses the relevant equipment permissions and has no separate section grant. See [Optional Features](Optional-Features-and-Link-To-IPAM.md) and [Service Desk administration](Service-Desk-Administration.md).

Forms can involve several sections. Devices Edit does not authorise changing protected IPAM links or rack placement; those actions need the applicable IPAM or Racks authority. IT Assets Edit permits stock operations, while registering or changing an individual Device record also needs Devices Edit and the Devices feature. See [Optional Features And Link To IPAM](Optional-Features-and-Link-To-IPAM.md) and [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md) for the exact workflows.

A limited recipient search in an authorised equipment action lets the operator select eligible Staff Members or Departments. It does not grant access to the general directory, private contact details, other accounts or permission settings. Department membership gives no general section permission. IT Assets Read can show accurate organisation-wide stock totals without Devices Read, while Device identities and Device-only breakdowns remain protected; see [IT Assets Dashboard](IT-Assets-Dashboard.md).

## Roles, Inheritance And Individual Overrides

Every account receives the protected **Staff Member** baseline. This role grants no general section access and cannot be renamed, disabled, deleted or removed from an account. Its name is separate from the **Staff Members** directory section.

**IT Staff** is an additional built-in role. Its identity and name are protected, but an administrator can change its section grants, disable or re-enable it, and assign or remove its memberships. It does not make someone an Administrator. Its default grants are **Devices Edit**, **IPAM Edit**, **Racks Edit** and **IT Assets Edit**. Staff Members and Departments access must be granted separately where needed. Always inspect the current definition: an administrator may already have changed its defaults.

Administrators can also create custom roles. A person can hold several roles at once. For each section, the highest grant from their enabled roles becomes the **Inherited** level: Edit takes precedence over Read. A role's No Access setting supplies no grant; it does not cancel a grant from another enabled role.

An individual override then determines the account's **Effective** level:

| Individual Choice | Result For An Ordinary Account |
| --- | --- |
| **Inherit** | Use the highest grant from enabled roles; with no grant, the result is No Access |
| **No Access** | Deny that section despite inherited Read or Edit |
| **Read** | Set that section to Read, even when a role grants Edit |
| **Edit** | Set that section to Edit, even when roles provide less access |

Overrides continue to apply when a role changes. Choose **Inherit** deliberately to remove an exception. Disabling a role retains its definition and memberships but stops its grants contributing; other enabled roles and overrides may still provide access. Administrator status is independent, and its section controls are not individually configured in the account editor.

### Worked Example: Two Technicians With Different Responsibilities

The fictional accounts `tim.example` and `dave.example` both belong to IT Staff. Tim has no individual overrides and inherits the role's current grants. Dave has **Devices Read** and **Racks Read** overrides, with IPAM set to **Inherit**. With the default infrastructure grants, Dave can read Devices and Racks and edit IPAM. His explicit Read choices remain even if IT Staff is later changed.

If Dave becomes responsible for rack maintenance, select **Inherit** for Racks, review the change and confirm it. He then follows the role's current Racks grant. Choosing **Edit** would instead create a fixed individual exception. Review IT Assets separately; neither Dave's name nor his Department establishes permission to issue stock.

### What An Existing Account May Show After Upgrade

An earlier role migration assigned IT Staff to enabled pre-existing accounts, including enabled administrators and accounts that previously had no infrastructure access. Individual overrides preserved their exact earlier Devices, IPAM and Racks levels. Disabled accounts did not receive that membership. The added enabled role made MFA mandatory, even where all effective infrastructure rights stayed No Access.

The later schema-20 change adds the IT Assets Edit role default while preserving existing accounts' earlier effective IT Assets access. An account can therefore show IT Staff membership and still have an IT Assets **No Access** or **Read** override. This is deliberate access preservation. Do not clear it as an assumed fault.

Fresh installations create IT Staff enabled but unassigned. Newly created ordinary accounts receive Staff Member only. Use the isolated [upgrade guidance](Legacy-Import-and-Docker-Upgrade.md) when reviewing an existing installation.

## Create A Sign-In Account

1. Open **Staff → Staff Members → + Add Staff Member** and enter the person’s name and any known contact details. To give an existing Staff Member a login, open their **Staff Details** and choose **Create Login**.
2. Enable **Create Caffoot Login** if the switch is off. Enter a unique, [permitted **Username**](#reserved-account-names), such as the fictional `alex.example`.
3. Enter **Initial Password** and repeat it in **Confirm Initial Password**. Use a long, unique password.
4. Select **Save Staff Member**. Staff Details opens after the Staff record and login are saved together. The account starts with **Staff Member** and no general section grants.
5. Select **Manage Permissions** to review the new account. Give the person their username and initial password through a secure channel. Ask them to change the password in My Account and complete any required authenticator enrolment.

**Cancel** leaves without saving. If prompted, choose **Keep Editing** or **Discard Changes**. If the username is in use or the passwords do not match, correct the issue in the Staff form. Check whether the person already has a login before creating one. See the full [Staff and login creation procedure](Staff-Members.md#create-and-link-an-optional-caffoot-login).

Access to General IT Requests is separate from equipment permissions. An active linked Staff account can use **My Tickets** without equipment features. The IT queue uses **Service Desk Read** or **Edit**; creating on behalf of Staff requires **Edit**. See [Service Desk administration](Service-Desk-Administration.md#general-it-requests-and-requester-privacy).

## Reserved Account Names

New sign-in usernames and new or changed **Display Name** values cannot be an exact match for any of these names: `root`, `admin`, `administrator`, `sudo`, `system`, `sysadmin`, `superuser`, `support`, `security`, `caffoot`, `caffoot-admin` or `caffoot-system`.

Capital letters and surrounding spaces do not make a reserved name available: `ADMIN` and ` admin ` are rejected too. Longer names such as `alex.admin` or `Admin Support Team` are allowed. Punctuation and spaces within a name are not removed. Display Name remains optional, and this rule does not restrict ordinary First Name or Surname fields.

The rule also applies when creating the first administrator; there is no exception for a new `admin` account. Choose a personal username such as `aster.admin`. This naming safeguard does not grant or remove administrator status or other permissions.

If you see **This name is reserved. Please choose another.**, enter a different username or display name and submit again. In the Staff login form, focus returns to Username; your other details remain and both password fields are cleared. Re-enter the initial password and confirmation before saving. In Personal Details, correct Display Name and select **Save Personal Details & Close Window** again; in My Account, correct it and select **Save Personal Details**. Rejection saves none of the submitted Staff, account or profile changes.

Existing accounts with reserved usernames keep their usernames and can still sign in, finish interrupted authenticator setup and use the usual recovery procedures. Usernames remain read-only after creation. An existing reserved display name may stay unchanged while you edit other fields; changing its capitalisation or replacing it with another reserved name is rejected. You may replace it with an allowed name or clear it. Existing Audit Trail history is retained.

## Review An Account

1. Open **Staff → Staff Members** and enter the username in **Find A Staff Member**.
2. Select **View Details** and check **Caffoot Login** for the username, account status, authenticator state and assigned roles.
3. Select **Manage Permissions** below **Assigned Roles**. The dialogue is wider on desktop and adapts to smaller screens. Its heading, account badges, **Close**, tabs and footer stay visible; only the selected tab content scrolls.
4. Choose a tab using the mouse or keyboard. Arrow keys, Home and End move between tabs; Tab reaches the selected tab's controls. On narrow screens, tabs wrap onto another row when needed so every tab remains visible.
5. Select **Save Personal Details & Close Window** from any tab to save changed Personal Details and close after success. **Close** or Escape offers **Keep Editing** or **Discard Changes** when those details changed. Role, permission and account operations still save independently.

| Tab | What To Review Or Change |
| --- | --- |
| Personal Details | The **Sign-In Username** is read-only. You can edit **First Name**, **Surname**, **Display Name** and **Email Address**. The verification status appears below **Email Address**. **Save Personal Details & Close Window** saves changed details before closing; the button reads **Close Window** when details are unchanged. |
| Roles | Assigned Roles and the existing individual role-change previews and confirmations. |
| Permissions | Inherited, Override and Effective section levels. Individual changes still require the existing review and confirmation. |
| Account Controls | Employment Status, Enable Login/Disable Login, administrator eligibility, Reset Password and Delete User, with their existing restrictions. |

Switching tabs retains personal details you have typed. Immediate account changes and role confirmations also retain an unsaved personal-details draft. If another user changes those saved personal details, the original revision is retained so a stale save is rejected; reopen the dialogue and review the newer values. Close/Escape asks whether to keep editing or discard changed Personal Details. Save Personal Details & Close Window saves only those details; already saved or confirmed role, permission and account changes remain effective.

Check **Feature Disabled** beside a section: configured rights remain subject to its organisation switch. **MFA Required · Setup Pending** means the person must enrol before normal sign-in. Your own administrator account retains its protected controls; use **My Account** for your own personal and security settings.

Role editor validation identifies the affected name, status or grants when the existing server response identifies those fields. Correct the highlighted entry before requesting the review again. Record-wide conflicts remain separate from field errors; a rejected preview saves nothing.

### Save Personal Details

1. Check the read-only username, then edit **First Name**, **Surname**, **Display Name** or **Email Address**. First name, surname and email are shared with the linked Staff Member; display name belongs to the account.
2. Switch tabs if needed; your personal draft stays in the dialogue. Select **Save Personal Details & Close Window** from any tab if details have changed; otherwise select **Close Window**. Independent role/account controls keep their existing behaviour.
3. On validation or save failure, the dialogue stays open and Personal Details becomes visible for correction. A stale revision is rejected; reopen and review the latest values before editing again. A confirmed save followed by refresh failure is reported as saved: reload rather than submit again.
4. **Close** or Escape offers **Keep Editing** or **Discard Changes** for changed details. Keep Editing retains the draft; Discard Changes loses only unsaved personal details. Already confirmed account changes remain effective. Drafts do not survive a reload or ended session.
5. Changing the email address removes its verification and cancels outstanding verification or recovery codes. Ask the person to verify the new address in **My Account** before using password recovery. My Account retains its own **Save Personal Details** control.

See [Personal Details](Personal-Details.md) for field limits, examples, cancellation, error handling and screenshots.

![Manage Permissions showing Staff Member selected, IT Staff unchecked and Close Window.](../v2.3.2/screenshots/manage-permissions-roles-desktop-light.png)

*Morgan’s saved membership: protected Staff Member selected, IT Staff unchecked. This is not a subsequent membership change.*

![The Permissions tab showing inherited and effective permissions for a fictional Staff Member, with Close Window.](../v2.3.2/screenshots/manage-permissions-section-permissions-desktop-light.png)

*Morgan’s inherited and effective No Access example, including the separate Suppliers and Service Desk grants. This is not a later access-change result.*

## Assign Or Remove An Additional Role

1. Open the correct account through **Staff Details → Manage Permissions**.
2. In the **Roles** tab, under **Assigned Roles**, select the role's checkbox to propose adding it, or clear it to propose removing it. Each checkbox change is reviewed separately.
3. In **Review Access Change**, inspect the before/after roles, section inheritance, overrides, effective levels and MFA status.
4. Check **Affected Accounts** and **Sessions To End**. Assigning or removing a membership ends that account's sessions, even when its effective rights would stay the same.
5. Select **Confirm Change** to save, or **Cancel** to leave the saved membership unchanged.
6. After success, review the refreshed account. If MFA enrolment is pending, the current tabbed dialogue shows its warning in **Roles**. Review effective levels in the separate **Permissions** tab. Tell the person to sign in again and complete enrolment.

Staff Member cannot be removed. An additional role may be assigned before MFA enrolment, but cannot be used to bypass enrolment. Removing a role does not automatically remove an enrolled authenticator or erase individual overrides.

![Review Access Change showing one affected fictional account and before-and-after role and section access.](../v2.3.2/screenshots/role-membership-impact-desktop-light.png)

*This preview shows the effect of proposing the IT Staff role for Morgan’s account. Scroll to review the full effects and reach Cancel or Confirm Change. This example was cancelled.*

## Set An Individual Section Override

1. Open **Staff Details → Manage Permissions → Permissions** for the ordinary account.
2. Find the section and read its **Inherited** and **Effective** summaries.
3. Choose **Inherit**, **No Access**, **Read** or **Edit** from that section's selector.
4. Review the consequences in **Review Access Change**, including MFA and session effects. Changing the selector proposes a change; it is not the final save.
5. Select **Confirm Change** to apply it, or **Cancel** to keep the original choice.
6. Recheck the refreshed effective level and organisation feature switch if access remains unavailable.

An Edit override may increase access above the roles, so it needs the same care as granting a role. A Read override can intentionally limit inherited Edit. Other sections keep their own permissions; changing Devices does not grant Staff Members, IPAM or IT Assets rights.

![Review Access Change for a proposed Racks permission change affecting one account and one session.](../v2.3.3/screenshots/access-change-review-current.png)

*Review the before-and-after access and the number of sessions affected. This fictional change was cancelled.*

## Create And Maintain Roles

### Create A Custom Role

1. Open **Staff → Permissions → Manage Roles** and select **+ Create Role**.
2. Enter a unique **Role Name** of 1–80 printable characters, for example the fictional **Equipment Auditors**. If the name is already in use, choose a different **Role Name**. The message appears beside the field before you can review or confirm the change.
3. Choose the required section grants. For an audit-only example, select **Read** for IT Assets and leave unrelated sections at **No Access**.
4. Select **Review Changes**, then inspect the role definition and consequences in **Review Access Change**.
5. Select **Confirm Change** to create it, or **Cancel** to save nothing.
6. Assign it to the intended accounts separately. A new role starts enabled and unassigned; creating it alone grants no account access. Every assigned enabled additional role requires MFA.

![Manage Roles directory showing protected Staff Member with no section grants, and enabled IT Staff with Devices, IPAM, Racks and IT Assets Edit.](../v2.2/screenshots/batch-7b/roles-directory.png)

*Manage Roles shows the protected Staff Member baseline and the enabled IT Staff definition.*

![Create Role dialogue with Equipment Auditors, Enabled selected, IT Assets Read and all other section grants set to No Access.](../v2.2/screenshots/batch-7b/role-configuration.png)

*Equipment Auditors is an unsaved role draft with IT Assets Read. Review Changes is still required; this role has not been created.*

### Change, Disable Or Delete A Role

1. In **Manage Roles**, select **Manage** beside the correct role.
2. Edit its grants or, for a custom role, its name. Clear **Enabled** to disable it, or select it to re-enable it.
3. Select **Review Changes** and examine every affected account, including retained overrides. A shared role change may affect many people.
4. Select **Confirm Change** to save or **Cancel** to keep the current role. Reopen it to check the resulting definition.
5. To delete a custom role, select **Delete Role** in its editor and review the impact before **Confirm Change**. Its membership and grants stop contributing; other roles and overrides may preserve access. Its historical definition remains recorded.

IT Staff cannot be renamed or deleted, and Staff Member is fully protected. Disabling a role is reversible and retains memberships and grants; re-enabling makes those grants contribute again. Renaming a custom role preserves its identity and memberships.

### When A Preview Changes Or Expires

The server checks the proposal again at confirmation. Another administrator's changes or an expired preview can make it outdated. The application then reports that **nothing was saved** and displays refreshed consequences. Read them before confirming again. If the target is no longer available, close the preview and refresh the list.

Successful permission changes are saved with their attributed history and required session changes. Membership changes always end the target's sessions; other role or override changes end sessions when effective rights or MFA requirements change. A rename or a grant masked by an override does not necessarily end sessions. The preview describes the actual consequences.

Notification feedback is separate from saving access. **Notices Queued** means accepted for outgoing processing, not delivered. **Coalesced** notices have been combined; **Not Queued** means the notice was not added to the send queue. Missing SMTP configuration or an unverified email does not reverse a saved permission change. Investigate through administrator email settings and private delivery records; do not repeat an access change merely to request another notification.

## Enable, Disable Or Delete A Login

Account controls are separate from role previews. Check the account identity before selecting them: **Disable Login**, **Enable Login**, **Make Administrator** and **Remove Administrator** apply their own operation directly when selected. **Save Personal Details & Close Window** saves any changed Personal Details before closing; it does not reapply or undo these earlier actions.

1. Open **Staff → Staff Members → Staff Details → Manage Permissions → Account Controls** for the person.
2. An active account has a green status panel. In **Account Controls**, select **Disable Login** to end its sessions and prevent sign-in while retaining the account.
3. A disabled account has a red status panel. Select **Enable Login** to restore login eligibility after the Staff Member is Active, then review the current roles, permissions and MFA requirements.
4. To appoint an Administrator, review the eligibility checks and select **Make Administrator** once the account qualifies. See [Make An Existing User An Administrator](#make-an-existing-user-an-administrator).
5. To remove independent Administrator status, select **Remove Administrator**. Remaining ordinary access comes from the account's roles and overrides. The account must sign in again after Administrator status changes.
6. To remove the account permanently, select **Delete User** and read its confirmation. Confirm only if deletion is intended; cancelling keeps the account. Prefer disabling when the requirement is simply to prevent sign-in while retaining the login.

You cannot disable, demote or delete your own signed-in administrator account, and the last active administrator is protected. Deleting a login does not delete its Staff directory identity or return its equipment; review those separately in the [Staff lifecycle](Staff-Members.md). These controls do not provide an administrator bypass for a forgotten password or authenticator.

![Account Controls for a fictional Staff Member, showing Disable Login, Make Administrator requirements, Reset Password, Delete User and Close Window.](../v2.3.2/screenshots/account-controls-administrator-eligibility-desktop-light.png)

*Morgan’s initial Active employment/login controls; promotion unavailable. This is not Alex’s later eligibility or offboarding result.*

![Account Controls for Alex Morgan: login Disabled, employment Active and Enable Login available.](../v2.3.2/screenshots/account-disabled-login.png)

*Disabling Alex’s login leaves employment Active. This is not an offboarding result.*

In this example, **Delete User** opens the browser confirmation **Delete alex.morgan?**. Choose **Cancel** to keep the account.

## Employment Status And Linked Login Security

Employment has two choices: **Active** and **Left Company**. Left Company records a leaver rather than a temporary absence.

1. Check the person in **Staff → Staff Members → View Details**. Review outstanding equipment using the necessary equipment permissions.
2. With **Staff Members Edit** and administrator authority for a linked person, select **Mark As Left Company**, or use **Manage Permissions → Account Controls → Employment Status**. Read and confirm the warning; **Cancel** saves nothing. The Add/Edit Staff form applies the same policy.
3. Verify **Left Company** and linked account **Disabled**. The save ends existing sessions and revokes email verification/recovery and temporary-password change proofs. Account credentials, enrolled MFA, roles and retained records are not erased. Existing equipment remains outstanding; no return, stock movement or ticket deletion is created.
4. If the employee returns, select **Reactivate** and confirm. Then review account access and separately choose **Enable Login** in Account Controls if authorised. Enabling or linking a login while Staff remain Left Company is rejected with **Reactivate the Staff Member before enabling their login** for the enable operation.

For example, Alex Morgan leaves with laptop **AC-LAP-07** still recorded against them. Offboarding blocks Alex's login while IT resolves the actual equipment. On Alex's return, Reactivate permits new assignments but does not restore login access. An administrator deliberately enables it after reviewing Alex's current roles. Self-offboarding and disabling the remaining active administrator are rejected, with both Staff and account changes rolled back. [Full Staff procedure](Staff-Members.md#mark-as-left-company-or-reactivate)

The [matching saved Staff illustration](Staff-Members.md#mark-as-left-company-or-reactivate) shows Alex’s Left Company status, Disabled login and retained AC-LAP-07 assignment. Morgan’s reused initial controls are not that result.

## Make An Existing User An Administrator

Use an existing administrator session protected by MFA. The proposed administrator must have confirmed their authenticator, verified the email address saved in **My Account** and completed any required temporary password change. Saving an email address alone does not verify it.

1. Open **Staff → Staff Members → Staff Details → Manage Permissions** for the intended account. Confirm the **Sign-In Username**, for example `alex.morgan`.
2. Under **Account Controls → Make Administrator**, review **Authenticator** and **Email Address**. If Alex sees **Not Enrolled** or **Not Verified**, ask them to [complete MFA enrolment](#required-enrolment-at-sign-in) or [verify their email](#prepare-verified-email-recovery). If Alex still uses a temporary password, ask them to [change it](#after-an-administrator-gives-you-a-temporary-password).
3. Reopen **Manage Permissions** after the person completes the checks. With **Enrolled** and **Verified** displayed and the password change complete, select **Make Administrator**. The choice takes effect immediately and ends that person’s existing sessions. They must sign in again with their authenticator.
4. Confirm that the account now shows **Administrator · All Sections**. Enabled features determine which sections they can use. **Save Personal Details & Close Window** saves any changed Personal Details before closing.

If **Make Administrator** stays disabled, check the guidance beside it. If an email address was just changed, the user must verify the new address. The server checks eligibility again when it receives the promotion request.

On a fresh installation, the first administrator can finish setup before outgoing email is configured. They must still enrol their authenticator. After configuring outgoing email, they can verify their address in **My Account → Overview → Personal Details**. Existing administrators keep their access if an address is missing or loses verification. The warning below their email settings explains how to restore eligibility for password recovery. Outgoing email remains optional for everyday operation, and the protected [host-only first-administrator recovery procedure](#recover-administrator-access) remains available to the system operator when its conditions are met.

![Account Controls for Alex Morgan: Authenticator Enrolled, Email Address Verified and Make Administrator available.](../v2.3.2/screenshots/account-eligible-administrator.png)

*Alex meets the requirements. No promotion has been applied.*

![Your Administrator Account: a self-protection warning and unavailable Disable Login, Remove Administrator, Reset Password and Delete User actions.](../v2.3.2/screenshots/account-protected-sole-administrator.png)

*The signed-in account cannot disable, demote, reset or delete itself here. Use My Account to manage your own security settings.*

## Reset A Staff Member’s Password

Use an assisted reset when a non-administrator needs a temporary password. You need a signed-in administrator account with confirmed MFA. Staff directory editing access alone cannot reset passwords. You can reset Staff Members, IT Staff and users with custom roles, including a disabled user. An administrator changes their own password in **My Account** or uses [account recovery](#recover-your-password-from-sign-in).

1. Open **Staff → Staff Members**. Find the person by name or sign-in username, for example **Alex Morgan** (`alex.morgan`). Choose **View Details → Manage Permissions** and check the **Sign-In Username**.
2. Under **Account Controls**, select **Reset Password**. Enter a long, unique **Temporary Password** and repeat it exactly in **Confirm Temporary Password**. Use a password manager or another approved secure method to generate it.
3. Review the warning, then select **Reset Password** in the dialogue to confirm. **Cancel**, **Close** and Escape discard the temporary entries. If the passwords differ, an error appears beside **Confirm Temporary Password** and focus moves there. Repeat the password exactly, then try again. If the reset reports a failure, refresh the account and verify its current state before trying again.
4. Wait for the confirmation beneath the reset control. The target’s existing sessions and recovery codes have ended. Their roles, Staff link, authenticator and verified email stay in place. A disabled account stays disabled and must be enabled separately before the person can sign in.
5. Give Alex the temporary password using a secure channel outside Caffoot Lite. The person must still complete their own authenticator checks and choose a new password. Confirm that they can complete a fresh sign-in without asking them to disclose their new password.

Caffoot Lite records the administrator, affected account and change in the audit trail. Passwords and authenticator values stay out of the audit record.

![Reset Password with empty temporary password fields, Before Continuing and both actions.](../v2.3.3/screenshots/staff-reset-password-current.png)

*Read Before Continuing before entering a temporary password. No password has been reset.*

## Set Up And Use MFA

### Required Enrolment At Sign-In

1. On the existing sign-in page, enter **Username** and **Password**, then select **Sign In**.
2. If your roles or access require enrolment, the page displays **Secure Your Account**. Scan the QR code with a trusted authenticator app, or enter the displayed setup key manually.
3. Keep the key and QR code private: either can let someone reproduce your codes. Do not include them in screenshots, support email or public issues.
4. Enter the app's current six-digit code and select **Confirm MFA Setup**.
5. After confirmation, sign in again using your password and a current authenticator code. Enrolment itself does not create a normal application session.

### Sign In After Enrolment

1. Enter your **Username** and **Password**, then select **Sign In**. The authenticator field appears after Caffoot Lite verifies the password for an active account that requires a code. A Staff Member such as Jamie Taylor, with no authenticator or MFA requirement, can enter the workspace with their password.
2. On **Verify Your Identity**, enter the current six-digit **Authenticator Code** from your app. Select **Verify & Sign In** if entering the sixth digit did not submit the form. If the code is incomplete or has the wrong format, correct the entry using the message beside the field. Select **Back To Sign In** to start again with your username and password.
3. After successful sign-in, wait for the menu to load. The available destinations depend on your effective permissions. If permissions fail to load, reload the page or sign in again. Contact your administrator if the problem continues.

If you see **Unable to sign in. Please check your credentials or contact your administrator.**, check your username and password. The same message covers incorrect credentials and unavailable accounts. At **Verify Your Identity**, check the time on your authenticator device and try the next code if the previous one expired. After repeated failures, wait for the temporary sign-in limit to expire. For lost credentials, use [password recovery from sign-in](#recover-your-password-from-sign-in) if available, or contact your administrator.

### If An Authenticator Code Is Rejected

If your password is accepted but a current authenticator code is rejected, start by checking the clocks. A time difference between the phone and the Docker host can cause the rejection. Docker containers use the host clock; the application's display time zone does not correct it.

1. Check that your phone is set to use the correct date and time automatically, and that you selected the right Caffoot Lite entry in your authenticator. If you are temporarily restricted, wait for the stated period instead of repeatedly retrying.
2. Ask your authorised host operator to confirm synchronisation on the **Docker host**, not inside the container. On systems that provide it, use `timedatectl status`. On hosts running Chrony, also use `chronyc tracking` and `chronyc sources -v` to check synchronisation and its sources.
3. If the host is not synchronised, check the permitted time-service paths. Network Time Protocol (NTP) uses UDP port 123; Network Time Security (NTS) key establishment uses TCP port 4460. Use approved internal time sources where appropriate. Preserve the existing time configuration. Obtain authorisation before correcting a production clock, especially if it would move backwards.
4. After synchronisation is confirmed, retry sign-in with a fresh authenticator code. If it still fails, contact your administrator privately. Do not reset the password or MFA, edit the database or disable security as the first response. Keep usernames, host details, addresses, passwords and codes out of public reports.

### Voluntary Enrolment And Eligible Removal

A Staff-only account with no wider grants or enabled additional role can enrol voluntarily through **My Account → Security → Multi-Factor Authentication**. Enter **Your Password**, select **Start MFA Enrolment**, scan the QR code or enter its key, then enter the **Six-Digit Authenticator Code** and select **Confirm MFA**. Return to sign-in and use the authenticator afterwards.

Once enrolled, MFA remains required at sign-in even if a role is disabled or removed. Only an eligible account owner can remove it:

1. Open **My Account → Security** and expand **Remove MFA** when offered.
2. Enter **Current Password** and **Current Authenticator Code**.
3. Select **Confirm MFA Removal**.
4. After success, all your sessions end. Sign in again with your password. Roles and grants have not changed.

Removal is unavailable for Administrators, accounts with any enabled additional role, or accounts with wider effective Read/Edit access. The server rechecks eligibility and credentials before saving. Losing an authenticator does not make required MFA optional; contact the administrator and use maintained recovery guidance where applicable.

![My Account Security for a baseline Staff Member with MFA not yet enrolled, an empty Your Password field and the Start MFA Enrolment button.](../v2.3.3/screenshots/account-security-voluntary.png)

*Jamie has the baseline Staff Member role and no wider grants. The password fields are empty and voluntary enrolment has not begun.*

![My Account Security with MFA Enabled and an optional Remove MFA form showing empty password and code fields.](../v2.3.3/screenshots/account-mfa-removal-eligible-current.png)

*An eligible account sees Remove MFA. The empty credentials show that removal has not been submitted.*

![Administrator My Account Security showing MFA Enabled without a Remove MFA action.](../v2.3.3/screenshots/account-mfa-removal-protected-current.png)

*This administrator must retain MFA. The Security tab does not offer Remove MFA.*

## Change Your Password Safely

### After An Administrator Gives You A Temporary Password

1. At **Sign In**, enter your username and the temporary password. For example, Jamie Taylor enters `jamie.taylor` and the password their administrator supplied privately.
2. If prompted, enter the six-digit authenticator code. If **Secure Your Account** appears first, [complete enrolment](#required-enrolment-at-sign-in) and sign in again with the temporary password and your authenticator.
3. On **Change Your Password**, enter a personal **New Password** and repeat it in **Confirm New Password**. Select **Change Password**. Use a password different from the temporary password. Correct any mismatch and submit again.
4. When you see **Password changed successfully. Sign in again with your new password.**, enter the new password on the sign-in screen and provide your authenticator code if prompted. Only that fresh sign-in opens the workspace.

**Back To Sign In** clears the form. The restricted password-change screen expires after five minutes and cannot open normal application pages. The password change remains required the next time you sign in with the temporary password. If the change screen expires, begin again at sign-in. If the administrator resets the account again, use the latest temporary password. If the account is disabled, ask your administrator to check its status. A verified-email recovery can also complete the required password change when recovery is available and you choose a different password.

### Change Your Password From My Account

1. Open **My Account → Security → Change Password**.
2. Enter **Current Password**.
3. Enter a long, unique **New Password**, then repeat it in **Confirm New Password**. A password manager can help you retain it securely.
4. Select **Change Password**. Mismatched new values or an invalid current password are rejected without replacing the saved password. Correct the identified field and submit again. Session or other record-wide failures appear once for the form.
5. After success, sign in again with the new password and your authenticator where required. All of this account's existing sessions have ended.

Typing values without submitting does not change the password. Follow the result shown and check a fresh sign-in rather than assuming an old tab saved it. Password changes do not remove MFA or grant access. Do not share your old password with an administrator or put credentials in an equipment note.

The [Security illustration above](#voluntary-enrolment-and-eligible-removal) also shows this empty Change Password form. Reusing it here does not imply a password change was submitted.

### Save Your Personal Details In My Account

1. Open **My Account → Overview → Personal Details**. Edit **First Name**, **Surname**, **Display Name** or **Email Address**. Leave **Display Name** blank to use your username.
2. Select **Save Personal Details**. Switching tabs or leaving **My Account** does not save your changes.
3. Check the saved values. If the save fails, look beside the field or for a message covering the whole form. If **Display Name** was rejected, check the [reserved name rules](#reserved-account-names), correct or clear it and select **Save Personal Details** again.

If you try to leave with changes you haven’t saved, select **Keep Editing** to stay on the form with your entries intact, or **Discard Changes** to continue without saving. Discarding leaves your previously saved details unchanged. If you restore all edited fields to their original values, you can leave without a prompt.

### Prepare Verified Email Recovery

Verify your address while you can still sign in. You’ll need it if you forget your password. Ask your administrator to check outgoing email if your organisation has yet to set it up.

1. Open **My Account → Overview → Personal Details**. Check your optional email address and select **Save Personal Details** if you added or changed it. Changing the saved address removes its verification.
2. Select **Verify Email**, enter **Current Password** and choose **Send Confirmation Code**. The code field appears after the request.
3. Check the inbox for the saved address. If you need a new code, check **Current Password** and select **Resend Confirmation Code**. A new code replaces the previous one and clears the code field. Use the code from your latest request.
4. Enter all eight digits in **Email Confirmation Code (8 Digits)**, including any leading zeroes. Select **Verify Email Address** and check that the address shows **Verified**.

A code works once and expires after 15 minutes. Resending does not reset the limit of five failed confirmations in a rolling 15 minutes. If you reach the limit, wait for earlier failures to fall outside that period before requesting another code. Keep your password and code private.

To stop, select **Cancel**. This clears the password and code fields without verifying the address.

![My Account Overview with Jamie’s saved email address and an amber Not Verified badge beside Verify Email.](../v2.3.3/screenshots/account-email-not-verified-light.png)

*The amber Not Verified badge appears beside Verify Email. Saving Personal Details does not verify an address.*

![Verify Email Address form with empty Current Password and eight-digit Email Confirmation Code fields, Resend Confirmation Code, Cancel and Verify Email Address.](../v2.3.2/screenshots/account-email-code-desktop-light.png)

*Current Password and Email Confirmation Code are empty in this example. The confirmation form was captured without sending an email.*

### Reload My Account Safely

If a message asks you to **Reload My Account**, use your browser’s refresh control. First finish any other edits you want to keep. Refreshing can lose unsaved entries. Sign in again if asked, then open **My Account → Overview**.

- **Personal details saved**, **Profile photo saved** or **Email address verified** means the change succeeded but the page could not show all the latest details. Check the saved fields, photo or **Verified** status. You do not need to repeat a confirmed change.
- If Caffoot Lite **could not confirm** a photo change, check the photo after refreshing before you try again. If you still cannot tell what was saved, stop and ask your administrator for help.

### Recover Your Password From Sign-In

You need an active Caffoot Lite account, a verified email address saved to that account and outgoing email configured by your administrator. If you have enrolled an authenticator, keep it to hand. Recovery cannot remove or bypass MFA. If roles require MFA but you have not yet enrolled, complete the required enrolment through sign-in using known credentials; ask an administrator for an assisted password reset if you cannot do that. You can start recovery from the sign-in page without an active session.

1. Select **Forgot Password?** on the sign-in page. **Request A Recovery Code** replaces the sign-in form. Enter your recovery **Username**, for example `recovery-owner`, and select **Request Recovery Code**. The response is **If recovery is available, instructions will be emailed. Otherwise, contact your Caffoot Lite administrator.** It protects account privacy and does not confirm that mail was sent.
2. When **Reset Your Password** opens, check your verified mailbox and enter the emailed **Recovery Code (8 Digits)**, including any leading zeroes. Use the most recent code. Codes work once and expire after 15 minutes.
3. Enter a long, unique **New Password** and repeat it exactly in **Confirm New Password**, including capital letters and any spaces. If you use a password manager, check that it filled both fields with the same generated password.
4. If you have enrolled MFA, enter the current six-digit **Authenticator Code (If Enrolled)**. This is the code from your authenticator app.
5. Select **Reset Password**. If the passwords differ, the form shows **The passwords do not match.** and returns focus to **Confirm New Password**. Correct the entries and try again. A mismatch, missing required entry or incorrectly formatted recovery code prevents the request; correct each reported field before continuing. If you clear a password while correcting a mismatch, its feedback changes to the required-field message; an unrelated recovery-code error remains. Your password and recovery challenge remain unchanged. The confirmation entry stays in the browser and is cleared with the new password when the form is reset.
6. When **Password Updated** appears, both password fields clear and your existing sessions end. Use **Back To Sign In** and sign in with the new password and your authenticator if required.

If an administrator has set a temporary password, successful recovery also clears the required password change. Enter a different password at step 3 and still complete all recovery and authenticator checks.

Select **Back To Sign In** from either step to clear recovery and restore the preceding sign-in step. If recovery was opened from **Verify Your Identity**, it returns to that authenticator challenge with focus on its code field; otherwise it returns to Username. Closing clears the local recovery fields and does not change your saved password. **Request Another Code** clears the reset fields and takes you back to **Request A Recovery Code** with your username filled in. Making that request replaces the previous code and keeps the existing failed-attempt limits. Five failed confirmations can exhaust a challenge, and the rolling account limit can require a wait of up to 15 minutes.

If no email arrives, check the junk folder and ask your administrator to check your verification and outgoing mail privately. The request message confirms neither eligibility nor delivery. If confirmation is rejected, the highlighted error panel distinguishes the message from neutral instructions. Check that the recovery code is current and that you used the correct authenticator. For a sole administrator who cannot use email recovery, see the [last-resort host recovery procedure](#recover-administrator-access).

![Request A Recovery Code in the desktop light theme, with Username blank and the Request Recovery Code and Back To Sign In buttons visible.](../v2.3.2/screenshots/recovery-request-desktop-light.png)

*Request step, with recovery prerequisites and administrator fallback.*

![Reset Your Password on desktop, with empty recovery fields and Reset Password.](../v2.3.2/screenshots/password-recovery-confirmation-desktop-light.png)

*Reset step, showing the neutral request response and Reset Password.*

![Reset Your Password showing Invalid or expired confirmation, with the recovery code and password fields blank for the illustration.](../v2.3.2/screenshots/password-recovery-invalid-or-expired-desktop-light.png)

*The message does not reveal account eligibility. Check your username and current code without sharing them.*

### Password Values And Lost Authenticators

Use long, unique passwords and communicate initial or temporary values privately. Caffoot Lite rejects an empty password; it does not display or enforce a documented minimum length, complexity score or mandatory expiry period. Password and confirmation must match exactly. A mandatory replacement must differ from the temporary password. A newly created account does not require the person to change their initial password at sign-in. Ask them to change it in **My Account**.

An emailed eight-digit recovery code is a password-recovery proof, not a backup authenticator code. There is no user-facing set of downloadable MFA recovery codes or administrator MFA-reset button in these account controls. A lost required authenticator prevents email recovery as well as normal sign-in. Contact the system operator privately; the [host-only recovery reference](#recover-administrator-access) has limited eligibility and is not a general account bypass. Do not delete an account, create duplicate Staff or remove permissions as an improvised recovery procedure.

## Recover Administrator Access

If the existing password works but the authenticator code is rejected, follow the [authenticator time checks](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected) before using last-resort recovery.

Use this last-resort procedure only if you are the authorised Docker host operator and the installation has exactly one Administrator account, which is active. If normal [email recovery](#recover-your-password-from-sign-in) works, use that instead. This is not a way to recover an ordinary Staff account or bypass MFA. The procedure keeps the existing administrator identity, accounts, permissions and inventory, but replaces that administrator's password and authenticator, ends their sessions and records a protected security event.

### 1. Back Up And Stop

Follow [Back Up A Complete Installation](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation) first. Confirm the complete backup is readable and matches the stopped data. Keep the original container and its storage mapping. If you restarted after taking the backup, stop it again before recovery; if anything has changed since the backup, take a fresh stopped backup.

```sh
sudo docker stop caffoot-lite
sudo docker inspect --format '{{.State.Running}}' caffoot-lite
sudo docker inspect --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Type}} {{.Name}} {{.Source}}{{end}}{{end}}' caffoot-lite
IMAGE=$(sudo docker inspect --format '{{.Image}}' caffoot-lite)
printf '%s\n' "$IMAGE"
```

Continue only if the normal container is stopped (`false`), no other process is writing to its data, and the mount and image match your actual installation. Use the actual container name if you changed it. The following commands use its exact local image, not a potentially different image pulled by tag. This example assumes the standard `/data/caffoot.sqlite3` database and rootful Linux Docker.

### 2. Run The Existing Recovery Command

Choose the command matching the mount you just inspected. For a Docker named volume, replace `ACTUAL_VOLUME_NAME` with its actual name (including the Portainer stack prefix if present):

```sh
sudo docker run --rm -it --network none \
  --mount type=volume,src=ACTUAL_VOLUME_NAME,dst=/data \
  --entrypoint python "$IMAGE" -m backend.recover_admin
```

For your own host directory, replace `/absolute/existing/data` with the existing directory shown by Docker:

```sh
sudo docker run --rm -it --network none \
  --mount type=bind,src=/absolute/existing/data,dst=/data \
  --entrypoint python "$IMAGE" -m backend.recover_admin
```

Enter your exact sole administrator username, type `RECOVER` when prompted and enter your new password twice. To cancel, do not type `RECOVER`. The recovery command refuses an absent database, wrong schema, incorrect administrator identity or more than one administrator account. It does not create a replacement account or database. If any check fails, stop and investigate without editing SQLite, changing the storage or disabling MFA.

### 3. Restart And Enrol Your New Authenticator

After the command reports that credentials were restored, start the original container with its unchanged settings:

```sh
sudo docker start caffoot-lite
```

Open your existing trusted HTTPS address. Resume administrator setup with your replacement credentials, scan the new authenticator QR code and confirm its six-digit code. Sign in again with your new password and authenticator. The old authenticator no longer works. Check your existing accounts, permissions and inventory and review the protected [Audit Trail](Audit-Trail.md#credential-recording-and-privacy-limits). Look for the **Local host operator** recovery event and **Setup operation** authenticator confirmation. A completed sign-in is a separate event. Keep the backup until recovery is verified.

This is the existing local recovery mechanism, not a new feature. It is restricted to the sole active Administrator and requires new MFA enrolment. No public recovery endpoint or MFA bypass is provided. These examples have been checked against the published recovery command; this particular command sequence has not been executed in this review.

## Sessions, Sign-Out And Unsaved Work

A session keeps a browser signed in after authentication. It expires 12 hours after creation; the application does not promise an unlimited or activity-renewed session. Relevant account, role and security changes can end it sooner. **My Account → Sign Out** ends the current session; it does not sign out every other browser.

When your installation changes application release, existing sessions end. Sign in again and complete MFA if required. Restarting or recreating the same release does not itself sign you out of a still-valid session; ordinary expiry, account and security checks still apply.

Restoring a backup with its matching older image is different. It can restore the sessions saved in that backup. Ask an administrator to follow the [stopped-copy session and rollback safeguards](../../../technical-details/Authentication-and-Permissions.md#application-release-changes--v230-candidate) before starting the restored copy. Earlier upgrade evidence prompted a fresh sign-in; manual session revocation on the restored older database was not verified. Verify the current release and your restored copy separately. See [recovery limits](Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits).

A browser page with an expired or invalid session returns to the existing sign-in page with **Your Session Has Ended** and a request to sign in again. A page opened with no session asks you to sign in. In an already-open workspace this occurs when a failed application request establishes that the session has ended; there is no immediate countdown or background-expiry alert. An ordinary permission denial while the session remains valid is a separate error.

After signing in, reopen the record and check its saved state before trying the action again. Unsaved entries are not guaranteed to return. If a save's outcome was unclear because the connection failed, inspect the record or authorised history before resubmitting: the session message alone does not establish whether an earlier request saved. Do not keep working from an old screen after access has been revoked.

## Common Problems And Recovery

| What You See | What To Check |
| --- | --- |
| An account is missing from Permissions | Open Staff Members, search for the sign-in username, and use View Details → Manage Permissions. Permissions contains the overview and reusable roles. |
| No inventory after account creation | New accounts have Staff Member only. Ask an administrator to review section grants and switches. Your own My Account and eligible My Equipment are separate. |
| IT Staff shown, but one section remains Read or No Access | Review the override and current role definition. An access-preserving upgrade or deliberate exception may explain it. Remove an override only through an intentional reviewed change. |
| Read configured, but sign-in requires an authenticator | Wider Read requires MFA; any enabled additional role also makes it mandatory. Complete enrolment. |
| Disabled role, but a section remains readable | Another enabled role or individual override may supply access. Review the effective level. |
| Feature Disabled beside a configured permission | An administrator must review Optional Features. Editing a role does not turn it on. |
| IPAM, rack or Device action unavailable in a form | Check that section's permission, feature state and record-specific restrictions. Do not broaden unrelated rights to bypass the error. |
| Preview changed or expired | Nothing was saved by that rejected confirmation. Review the refreshed impact, or reload if unavailable. |
| Saved change, but no email | Review notification feedback, verified address and outgoing email privately. A queued notice has not necessarily been delivered. The access change remains saved. |
| Remove MFA unavailable | Required access or an enabled additional role may prevent removal. Enrolment does not disappear automatically after role changes. |
| Password accepted but authenticator code rejected | Follow the [authenticator time checks](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected) before considering account recovery. Repeated attempts can be throttled. |
| Recovery email absent | Review eligibility and delivery with the administrator privately. A neutral response reveals neither. Resending does not reset failure limits. |
| Session ends while working | Sign in again and inspect saved state before repeating the action. Review recent account changes if unexpected. |

Essential **Account**, **Role** and **Security** audit events remain available to authorised MFA-confirmed administrators, including when optional inventory features are disabled. Ordinary section Read does not grant this history. Inventory details within history remain permission-filtered. Use the [Audit Trail guide](Audit-Trail.md#credential-recording-and-privacy-limits) to distinguish the actor from the account targeted by a failed sign-in, and to understand recording limits. Share only necessary evidence when requesting help; exclude passwords, authenticator keys, session cookies, recovery codes and private email details from public reports.

## Related Workflows

[Optional Features And Link To IPAM](Optional-Features-and-Link-To-IPAM.md) · [Staff Members](Staff-Members.md) · [Departments And Shared Equipment](Departments-and-Shared-Equipment.md) · [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md) · [IT Assets Stock Intake](IT-Assets-Stock-Intake.md)

[Connected Equipment Example: Supplier, Stock, Assignment And Later Use](Connected-Equipment-Journey.md).

## Temporary Sign-In Restrictions

The fifth counted failure and blocked attempts show **Sign-In Temporarily Restricted** with a server-calculated remaining wait, rounded up to whole minutes. Wait before retrying; a blocked retry does not extend the restriction. Caffoot Lite counts failed attempts in the past 15 minutes for the same username and IP address seen by the server. See [Sign-In Feedback](Sign-In-Throttling.md) for examples, MFA/enrolment, expiry and troubleshooting.
