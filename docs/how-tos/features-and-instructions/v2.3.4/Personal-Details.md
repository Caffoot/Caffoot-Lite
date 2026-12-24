<a id="personal-details-in-manage-permissions--v221"></a>

# Personal Details In Manage Permissions — v2.3.4

Use **Manage Permissions** to correct a colleague’s details. For your own name, photo or email, use [My Account](Roles-Section-Permissions-and-MFA.md#save-your-personal-details-in-my-account).

Changing a saved email address removes its verification. The account owner will need to [verify the new address](Roles-Section-Permissions-and-MFA.md#prepare-verified-email-recovery).

## Before You Start

Sign in as an administrator with access to Staff Members. Open **Staff Members**, find the person, select **View Details**, then **Manage Permissions** in their **Caffoot Login** card. The person must already have a linked login. The dialogue has **Personal Details**, **Roles**, **Permissions** and **Account Controls** tabs.

Your own administrator account is protected here. Use **My Account** for your own personal details and security settings. Wider account changes still require the existing permissions, MFA and email eligibility checks.

The optional profile photograph is managed in **My Account → Overview → Personal Details**, not in Manage Permissions. Choose **Upload Profile Image** for a JPG, PNG or WEBP up to 5 MB, or **Remove Photo** to take it down. The current photo can appear in authorised Staff Members and Service Desk views. For viewers without access, the photograph is not made available through those views.

## Edit And Save

1. Open **Personal Details**. Check **Sign-In Username**, which is read-only and cannot be changed here.
2. Edit **First Name** (up to 100 characters), **Surname** (100), **Display Name** (120) or **Email Address** (254). These fields are optional; a supplied email must be valid. First name, last name and email are shared with the linked Staff Member; display name belongs to the account.
3. You may switch tabs to review access. Switching tabs keeps your unsaved personal details without saving them. Role, permission and account controls continue to save independently through their existing controls and confirmations.
4. Select **Save Personal Details & Close Window** from any tab when personal details have changed. The dialogue closes only after a successful save. If nothing changed, or all edited fields were restored to their original values, the button reads **Close Window** and closes without saving.
5. Wait while saving. The controls are unavailable during the request to prevent duplicate saves or accidental dismissal. On success you return to the same Staff Details.

For example, change fictional colleague Morgan Reed’s display name to “Morgan — Support”, review the **Roles** tab, then select **Save Personal Details & Close Window**. The display name saves before the dialogue closes; reviewing Roles does not itself save personal details.

Saving details never changes the sign-in username, grants access or bypasses account security. My Account retains its own existing save controls.

![Manage Permissions showing Personal Details, Surname and Close Window with no unsaved edits.](../v2.3.2/screenshots/manage-permissions-clean-desktop-light.png)

*Close Window is shown before any edits. After a change, use Save Personal Details & Close Window.*

## Cancel Personal Edits

Select **Close** (the window close control) or press Escape. When personal details are unchanged the dialogue closes immediately. Otherwise **Unsaved Personal Details** offers:

- **Keep Editing**, the initially focused safe choice, keeps the dialogue and draft open. Escape in this confirmation also keeps the draft.
- **Discard Changes** closes and discards only the unsaved personal details. Already saved role, permission and account changes remain in effect.

Escape in a nested role or password dialogue acts on that dialogue first. Mandatory session termination still takes precedence; a personal draft cannot keep an ended session open. Unsaved drafts are held in the open dialogue, not a recovery store; do not rely on them surviving page reload or session termination.

![Unsaved Personal Details offering Keep Editing and Discard Changes.](../v2.3.3/screenshots/unsaved-personal-details-current.png)

*Keep Editing returns to the draft, where you can save it. Discard Changes closes without saving the personal edits; separately saved account changes are unaffected.*

## Choose A Display Name

Display Name is optional. A new or changed value must follow the [reserved account name rules](Roles-Section-Permissions-and-MFA.md#reserved-account-names). For example, `Support` is reserved, while `Morgan — Support` is allowed. If **This name is reserved. Please choose another.** appears, the dialogue stays open with your draft: correct Display Name and select **Save Personal Details & Close Window** again. You may keep an existing reserved display name unchanged while editing other fields, or replace it with an allowed name or a blank value. Changing only its capitalisation still counts as a change. Sign-In Username remains read-only; ordinary first names and surnames are unaffected.

![Manage Permissions on Personal Details, showing a reserved-name error beneath Display Name and Save Personal Details & Close Window.](../v2.3.3/screenshots/administrator-reserved-display-name.png)

*The dialogue keeps your draft after rejecting the reserved name. Correct Display Name or leave it blank, then select Save Personal Details & Close Window.*

## Correct A Problem

Invalid fields become visible on **Personal Details** for correction, with a single message next to the relevant field. Record-wide conflicts and other failures appear once for the form. A rejected or failed save keeps the dialogue open and retains your draft. A field message names the affected detail and explains its limit. If a save rejects a detail that the browser cannot check, the message remains until the save checks the corrected value. Correct the details and select **Save Personal Details & Close Window** again when appropriate.

If someone else saved changes while you were editing, Caffoot Lite does not overwrite their work. Note the changes you still need, close and discard your draft, then reopen the account and review the saved details before editing them again. Resolve existing Staff/account differences through **Edit Staff Member** as described in the [Staff guide](Staff-Members.md#edit-staff-and-shared-personal-details).

If the message says **Personal Details saved. Unable to refresh the latest account data. Reload the page.**, the save succeeded and the dialogue closes. Reload to obtain the current Staff/account data; do not repeat the save merely because refreshing failed.
