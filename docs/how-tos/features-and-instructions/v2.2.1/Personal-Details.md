# Personal Details In Manage Permissions — v2.2.1

**Draft — unreleased.** These instructions describe the approved v2.2.1 Personal Details change. Published [v2.2 instructions](../v2.2/Roles-Section-Permissions-and-MFA.md#review-an-account) remain available for that version. Installation, account security and independent role/account operations retain their v2.2 requirements.

## Before You Start

Sign in as an administrator with access to Staff Members. Open **Staff Members**, find the person, select **View Details**, then **Manage Permissions** in their **Caffoot Login** card. The person must already have a linked login. The dialogue has **Personal Details**, **Roles**, **Permissions** and **Account Controls** tabs.

Your own administrator account is protected here. Use **My Account** for your own personal details and security settings. Wider account changes still require the existing permissions, MFA and email eligibility checks.

## Edit And Save

1. Open **Personal Details**. Check **Sign-in Username**, which is read-only and cannot be changed here.
2. Edit **First Name** (up to 100 characters), **Last Name** (100), **Display Name** (120) or **E-Mail Address** (254). These fields are optional; a supplied email must be valid. First name, last name and email are shared with the linked Staff Member; display name belongs to the account.
3. You may switch tabs to review access. Switching tabs keeps your unsaved personal details without saving them. Role, permission and account controls continue to save independently through their existing controls and confirmations.
4. Select the existing orange **Done** button from any tab. If personal details changed, Done saves them and closes only after a successful save. If you made no changes, or restored every edited field to its original value, Done simply closes. There is no separate **Save Personal Details** button in this dialogue.
5. Wait while saving. The controls are unavailable during the request to prevent duplicate saves or accidental dismissal. On success you return to the same Staff Details.

For example, change fictional colleague Morgan Reed’s display name to “Morgan — Support”, review the **Roles** tab, then select **Done**. The display name saves before the dialogue closes; reviewing Roles does not itself save personal details.

Changing an email address removes its previous verification. The account owner must verify the new address through My Account. Saving details never changes the sign-in username, grants access or bypasses account security. My Account retains its own existing save controls.

![Manage alex.morgan in the desktop light theme, showing the Personal Details fields, optional email verification status and orange Done button.](screenshots/personal-details.png)

*Done saves changed Personal Details before closing. Other account controls continue to save separately. This owner-approved capture shows fictional details on the accepted private ARM64 revision.*

## Cancel Personal Edits

Select **Close** or press Escape. When personal details are unchanged the dialogue closes immediately. Otherwise **Unsaved Personal Details** offers:

- **Keep Editing**, the initially focused safe choice, keeps the dialogue and draft open. Escape in this confirmation also keeps the draft.
- **Discard Changes** closes and discards only the unsaved personal details. Already saved role, permission and account changes remain in effect.

Escape in a nested role or password dialogue acts on that dialogue first. Mandatory session termination still takes precedence; a personal draft cannot keep an ended session open. Unsaved drafts are held in the open dialogue, not a recovery store; do not rely on them surviving page reload or session termination.

![Unsaved Personal Details confirmation over Manage alex.morgan, offering Keep Editing and Discard Changes and warning that continuing will lose the personal edits.](screenshots/unsaved-personal-details.png)

*Keep Editing retains the draft; Discard Changes closes without saving those personal edits. Saved role, permission and account changes remain in effect.*

## Correct A Problem

Invalid fields become visible on **Personal Details** for correction. A rejected or failed save keeps the dialogue open, retains your draft and shows the error. Correct the details and select **Done** again when appropriate.

If another person saved newer details, the revision check rejects the stale draft rather than overwriting their work. Note the changes you need, close and discard the stale draft, reopen the account and review the latest values before applying them again. Resolve existing Staff/account differences through **Edit Staff Member** as described in the [Staff guide](../v2.2/Staff-Members.md#edit-staff-and-shared-personal-details).

If the message says **Personal Details saved. Unable to refresh the latest account data. Reload the page.**, the save succeeded and the dialogue closes. Reload to obtain the current Staff/account data; do not repeat the save merely because refreshing failed.

Screenshot originals, exact source revision and checksums are recorded in the [screenshot provenance](screenshots/README.md).
