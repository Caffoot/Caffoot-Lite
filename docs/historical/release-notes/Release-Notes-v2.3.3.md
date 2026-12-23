# Caffoot Lite v2.3.3 — Bug Fixes And Corrections

This maintenance release focuses on making Caffoot Lite easier to use, improving accessibility, providing clearer error messages and correcting inconsistencies throughout the application and its documentation.

No new features have been introduced. The database update to schema 38 is limited to making Device edit reservations belong to the correct editing attempt. Back up the complete installation with its matching image before upgrading.

## Navigation
- The sidebar menu announces whether it is expanded or collapsed when the application first opens.
- The main Settings & Data, Devices, IPAM and Network Racks tabs support arrow keys, Home and End. Keyboard focus follows the selected tab when the view changes.
- In Permissions, Audit Trail and the Devices dashboard, use arrow keys to move between tabs. Focus stays on the selected tab.
- Screen readers no longer announce an extra hidden control for a searchable list.
- Keyboard focus stays on a useful control when you page through linked tickets, filter inventory, change Rack views or close a searchable list by scrolling.

## Saving And Validation
- Opening a Device for editing in a second window with the same account no longer lets the earlier editor save, delete or release the newer edit. Reopen and review saved details after a restart, restoration or expired edit. The five-minute reservation and permission checks remain.
- Device deletion, editing, Rack moves and recorded software removal now keep newer drafts and focus intact if an earlier request finishes late. A missing reply tells you to check the saved record before trying again; a confirmed save or deletion is not reported as rejected when the display cannot refresh. A reservation release warning no longer hides the deletion result.
- Creating a related Rack or subnet preserves the original Device edit rather than starting another one. A late result does not replace a newer draft or change its selections. If the Device changes before its deletion can be reserved, review the latest record before deleting it. Linked shelf removal, subnet deletion and related VM changes wait for any independent affected Device edit to finish, including one in another window of the same account.
- Caffoot Lite checks for changes made by someone else before saving or deleting reviewed catalogue, IPAM, Rack and Service Desk records. When a review is out of date, check the latest details before you try again.
- Staff Member, Department and Lifecycle Settings saves now tell you when the change was saved but the view needs reloading.
- More validation messages point to the affected field or choice. This includes Network Range, reporting dates, Device storage entries and equipment return quantities. Working Hours shows an error beside each invalid day. Correcting or closing a day clears only its own local error; errors from a rejected server save remain until the details are checked again. Account and outgoing email forms also show each missing or invalid field separately.
- Improved keyboard focus in Audit Trail details, searchable choices and Device storage controls.
- Device, IPAM, Rack, Lifecycle, Staff, Supplier, Stock and Ticket forms now show independent errors beside each invalid field or related group. Correcting one local problem does not hide another. Keyboard focus goes to the first invalid visible control. Names consisting only of spaces no longer clear required-name messages. Independent invalid drive and network entries retain their own errors, gateway feedback follows the current subnet and password confirmation distinguishes a missing entry from a mismatch.
- Out-of-date Catalogue, Rack and IP address reviews now tell you to check the latest record before trying again, rather than displaying an unrelated server error.
- Rack moves, unassignment and deletion now give one message if the save cannot be confirmed. Check the saved record before trying again.
- If Caffoot Lite cannot confirm a Device Type rack graphic change, VLAN deletion or individual IP address change, it now says to check the saved record or its history before trying again. It no longer says the change failed when the result is unknown.
- Catalogue and subnet changes now show one result. If a network interruption leaves the result uncertain, check the saved records before trying again. If a catalogue change was saved but the list could not refresh, reload the page to see it.
- Some forms temporarily lock their submitted fields while saving so that later edits cannot be lost. Where access cannot be checked, reload the page before continuing.
- More save messages distinguish a completed save from a view that could not refresh. If the change was saved, the message tells you to reload rather than try the save again.
- When resizing closes a searchable list, keyboard focus returns to the control that opened it.

## Dashboard
- Corrected singular and plural wording for Department totals and Device charts.
- IP Address Blocks no longer add to subnet totals, available addresses or the IPAM report. Recorded IPv6 subnets no longer show a misleading utilisation percentage. The CSV column names are unchanged. Existing Device Inventory CSV type values are also unchanged.
- Reports & Exports is hidden when your permissions leave no available report or export actions.

## Departments
- Clearer error messages when a Department name is already in use. In Assign Equipment, a recipient or Device search error stays visible until that search is checked again.
- Improved keyboard navigation when saving, archiving, reactivating or deleting Departments. Department History now explains when some authorised activity could not be loaded, instead of treating that as no history.

## Devices
- Virtual Machine forms, Details and validation use the same **vCPU Count** wording.
- Corrected the Switch configuration example in the user guide.
- Updated the software management instructions to reflect the options available within Device Details.
- When you make a single copy of a Device, the editor now makes clear that adding an IP address is optional. If the app cannot confirm a batch copy, it keeps the submitted details unchanged while you check the result. If a retry returns a definite row error, corrected and reviewed details are used for the next submission.
- **Add & Select** now confirms selection only after the item is selected in the Device form. If the catalogue item was saved but the form could not update, the message tells you to check the form rather than add the item again.
- Field errors in the Device editor use shared red highlighting without hiding keyboard focus. Entering spaces alone does not clear a missing Device Name error. If a name is taken while you are editing, the form uses a plain error message instead of showing a database error.
- Device Details now shows the same public device type as Device Inventory, including **Virtual Machine**.
- Restored spacing between the optional network card panel and the next Hardware fields.
- Added visible names and adjacent validation to the installed software and server service catalogue managers. Device Type, Location, Manufacturer and Model forms also show validation beside the field or choice that needs correcting.
- Equipment assignment shows one error beside the missing choice and takes keyboard focus there.
- If you try to add a location without a name, the message appears beside New Location Name and puts keyboard focus there.
- Dependent Device copy and network address choices stay in sync with available options, including their searchable controls and keyboard feedback. Each invalid copy field retains its own message while you correct other rows.
- Older results from opening Device, address-link and Rack removal forms cannot replace a newer form or draft. Reload Source in Device duplication waits for the current request and does not overwrite another draft.
- Personal Views retain the current form during a pending change. Reload Views restores keyboard focus to the retry button or selector, including when the first load fails. Late results cannot replace newer saved-view information or repeat a write. An older reload cannot take focus from a new visit, and an interrupted or discarded reload leaves a usable way to retry; if the result is uncertain, reload and check the current list before trying again.
- Reopening **Get From Stock** keeps the current batch visible. If that batch has changed or is no longer available, review the choice before saving. Choosing **Use Direct Device Add** continues without consuming stock.

## IPAM
- Add and Edit Network Range show one specific CIDR message; correcting the range does not hide independent errors. IPv4 and IPv6 gateway, address block, bulk and subnet-generation rules are unchanged.
- Bulk Edit IP Range and Record Address show invalid addresses beside the field that needs correcting. The error remains visible until the input is checked again.
- Clearer messages when a subnet or its linked records change during a deletion review. If the review is out of date, nothing is deleted.
- If changes to selected IP addresses are saved but the display cannot refresh, the message tells you to reload the page.

## Racks
- Rack position selection now only offers positions available for the selected equipment.
- Corrected an issue where a previously selected Rack position could remain displayed after being cleared.
- Prevented repeated placement requests from displaying misleading equipment collision warnings.
- Improved keyboard accessibility and error messages when selecting Rack positions.
- The optional same-tab print view uses ordinary Print / PDF wording and gives a practical fallback if printing cannot open.
- Kept long horizontal accessory choices inside the rack placement form on small screens.

## Stock
- Read-only stock actions say **View Details**, including registered Device rows. **View / Update** appears only where the account can edit the record.
- Stock matching treats names that only differ in upper and lower case as the same, including accented letters. Existing names and records are unchanged.
- Return Equipment separates quantity errors from its summary. Errors in Correct Stock Movement remain visible whilst a revised entry is checked.
- Improved Stock readiness error messages so that they remain visible whilst corrections are checked.
- Removed duplicate Stock readiness error messages. If a stock change is saved but the screen cannot refresh, the app tells you to reload instead of asking you to repeat the change.
- In Receive Stock, Memory Size and Storage Capacity each stay with their own unit. On small screens, the unit appears immediately below its value.
- Write Off Equipment keeps clear space between the equipment choice, detail fields and optional note. The list of individual units is unchanged.

## Staff
- Improved error messages when entering invalid Staff details, usernames or passwords.
- Username and password error messages remain visible when an edit does not resolve the problem.
- If someone changes a Staff record while you are editing it, keyboard focus stays in the editor when you cancel or reload the saved details.
- Corrected an issue where the recorded employment status could be lost when editing Staff details without permission to change that status.
- Improved the handling of partially completed Staff forms when corrections are required, retaining permitted non-sensitive entries whilst clearing passwords when fields are rebuilt.

## Settings And Service Desk
- Both IT Create Ticket paths identify all independent missing entries and focus Ticket Category before equipment or requester when Category is the first invalid field. The order of fields and access checks is unchanged.
- If Outgoing Email Settings cannot load, you can retry without leaving the page. The settings stay locked until they load. If a test send cannot be confirmed, the message distinguishes that from a settings save.
- Email Templates and Company Branding retain applicable feedback while corrections are checked.
- When you insert an email link, the error stays beside Link Address until the address is valid. The field shows its invalid state without hiding keyboard focus.
- Excluded Dates and Ticket Categories retain server feedback until the affected value is revalidated. When more than one required entry is invalid, Excluded Dates focuses the first field and keeps its date feedback visible.
- Interrupted feature, stock, account and lifecycle reads and import previews give practical retry guidance instead of a browser connection error.
- Four administrator guide illustrations now show the current Settings & Data view.
- Supplier and ticket forms keep an error visible while a retry is checked. An edit that leaves the problem unresolved no longer removes the warning. A Supplier record changed by someone else shows one red message while retaining your unsaved entry.
- Lifecycle Settings keeps a failed-save message visible while it checks a retry and identifies invalid fields without hiding keyboard focus.
- Supplier lookup errors stay visible until a new check succeeds. Failed lookups and failed attempts to open Add Supplier no longer appear as ordinary hints.
- Service Desk explains that changing the installation time zone requires applying the updated settings and recreating the container, not restarting the existing one.
- Email previews and messages use readable text on custom branding colours. The template editor explains how the equipment name field is used for general requests.
- If linked tickets cannot be loaded in Device or Stock Details, you can retry loading the list instead of seeing an empty result.
- Service Desk reporting explains how to check the saved reporting period when a change cannot be confirmed.

## Audit Trail
- Recording Coverage uses consistent capitalisation for headings, row labels and the permission status. Recording Coverage now makes clear that downloading history as JSON does not record an access event. Recorded events have not changed.

## My Account
- The email status clearly distinguishes **Not Verified** (amber) from **Verified** (green) in both themes. The badge always states the status in words.
- Wrong or missing confirmation details are shown in the relevant verification form. A saved email verification or profile photo update is not reported as an unsuccessful save if the page cannot refresh.
- Improved Personal Details and password error messages, making it clearer what needs correcting.
- Corrected the display of the default Display Name guidance.
- Improved error messages and accessibility when configuring multi-factor authentication (MFA).
- Error messages remain visible whilst corrections are checked.
- My Equipment now announces an unavailable equipment detail and explains how to try loading it again.

## Users And Permissions
- Clearer error messages when creating or renaming a Role using a name that already exists. Department and Role duplicate-name checks now also recognise differences in the capitalisation of accented letters; saved names and relationships are unchanged.
- The temporary password form shows missing or mismatched entries beside the affected field and keeps the message visible until the entries are corrected.
- After a Role change is saved, the message explains which email notices were queued. It does not imply they were delivered and points to Email Settings if you need to check delivery setup.

## Sign In And Setup
- Incorrectly formatted authenticator and password recovery codes show a persistent local message before submission. Existing sign-in limits and private recovery responses remain unchanged.
- During first-time setup, a reserved name is explained beside **Username**. The error stays visible if another reserved name is entered, and keyboard focus remains distinct from the red error border.
- If Sign In loses its connection, it gives a plain-language message rather than a browser error. Missing required entries during Sign In, setup and password recovery show persistent feedback beside the relevant field.

## Help And Guides
- Selecting a different legacy inventory file supersedes the earlier pending review, even if the new file is invalid. Leaving the review protects unrelated drafts. Inventory replacement still requires the existing explicit confirmation.
- Improved sign-in and authenticator troubleshooting guidance.
- Clarified the differences between password recovery and administrator account recovery. The recovery command now gives useful guidance when it cannot open or read the database.
- My Account explains when files kept outside the default data folder need a separate backup.
- Corrected documentation navigation on smaller screens.
- Updated user and technical documentation to reflect the application's existing behaviour.
- Made guidance clearer for installing and recovering Caffoot Lite, returning stock, reporting on Service Desk activity and correcting an inventory import.
- Clarified how Staff, Devices and Stock records affect whether a Department can be deleted.

## Technical Maintenance
- Corrected database version, IPv4 and IPv6 gateway and migration 29/35 information within the technical documentation.
- Docker checks now watch changes to the effective `Dockerfile.dockerignore` on both pushes and pull requests. Release preflight requires the exact application backup Help destination and section alongside the existing immutable guide checks.
- Removed an unused export dispatcher action without changing the supported Dashboard CSV and Audit JSON downloads. Strengthened the Saved Views regression to observe every write throughout recovery.
- Applied existing descriptive naming and shared-configuration conventions, without changing values, lookups or visual styling.
- Updated development and testing records, corrected a historical Device Hardware illustration reference without changing the illustration, and removed obsolete internal comments without changing styling.
- Consolidated identical account and appearance rules without removing declarations needed for existing layouts.

Older versions must not open the upgraded schema-38 database.

## Installing Or Upgrading

Caffoot Lite supports installation using [Portainer, Docker Compose or Docker CLI](../../how-tos/features-and-instructions/v2.3.3/Installation.md).

Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and image availability for your host architecture before installing.

Before upgrading an existing installation, follow the [Upgrade, Backup And Recovery Guide](../../how-tos/features-and-instructions/v2.3.3/Legacy-Import-and-Docker-Upgrade.md). Preserve your exact data mount, keep a stopped backup of the complete installation and its matching image, and verify restore and upgrade using separate storage before changing the live installation.

The installation guide explains how to check the certificate presented at your browser address before signing in. The upgrade guide now explains how to update an existing installation after a successful rehearsal, without replacing its storage.

An inventory export alone is not a complete backup.

## Known Limitations And Follow-Ups
- [Changing main navigation sections may retain the previous scroll position (#630)](https://github.com/Caffoot/Caffoot-Lite/issues/630). Scroll to the top of the new page as needed.
- [The Service Desk Ticket Queue may repeat the requester and creator when they are the same person (#633)](https://github.com/Caffoot/Caffoot-Lite/issues/633). Both refinements are deferred to v2.3.4.
- The stopped-volume recovery rehearsal verified the immediately preceding v2.3.2 image and v2.3.3 on native AMD64. It does not cover every installation, architecture or earlier upgrade path. Follow the recovery guide and verify your own backup before upgrading.

## Further Information
- [Installation Guide](../../how-tos/features-and-instructions/v2.3.3/Installation.md)
- [User And Administrator Guides](../../how-tos/features-and-instructions/v2.3.3/README.md)
- [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases)
- [v2.3.2 Release Notes](Release-Notes-v2.3.2.md)
- [Development Roadmap](../../../ROADMAP.md)

## Instructions And Technical References
- Clarified how to check Stock balances and movement history after an interrupted save, and when pooled and individually tracked equipment return to preparation.
- Corrected guidance on Department membership and shared equipment access, managed IPv4 and IPv6 address links, Docker CLI time-zone changes, and the limits of the default backup procedure.
- Updated the technical Function Index to match the corrected application source.
- Removed unused older interface and browser-only import code and consolidated repeated catalogue and validation rules. My Account remains the single place for personal Help & Guides and About. Current controls and the server-reviewed import remain unchanged; Help links point to the accepted v2.3.3 guide snapshot.
- Simplified shared website styling and privacy panel source without changing consent behaviour. The separately prepared website update includes matching Documentation Centre cards, the wider About introduction and a corrected Service Desk illustration.
