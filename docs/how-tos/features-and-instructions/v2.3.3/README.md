<a id="v22-user-and-administrator-guides"></a>

<a id="v221-user-and-administrator-guides"></a>

# v2.3.3 User And Administrator Guides

Use the screenshots alongside the written steps, which give the current control names.

<a id="draft-v22-user-and-administrator-guides"></a>

For another version, see the [v2.3.2 guides](../v2.3.2/README.md) or the [version index](../README.md). See the [v2.3.3 release notes](../../../historical/release-notes/Release-Notes-v2.3.3.md).

Start with the task you want to do. If you cannot see a menu item or action, ask your administrator to check whether the feature is switched on and your account has access. Clear any filters before deciding that a record is missing.

On a fresh installation, the first administrator can [choose the optional features or leave them all off](Optional-Features-and-Link-To-IPAM.md#first-run-onboarding).

## Start With A Task

- **Set up or upgrade:** [Install Caffoot Lite](Installation.md) or [back up, upgrade or recover an existing installation](Legacy-Import-and-Docker-Upgrade.md).
- **Record equipment or a network:** [Add a Device](Devices.md#prepare-before-you-add-a-device), [add a subnet](IPAM.md#worked-example-add-one-subnet) or [find space in a Network Rack](Racks.md#find-a-rack-and-read-capacity).
- **Ask for IT support:** [Raise a General IT Request](Service-Desk-Tickets.md#raise-a-general-it-request).
- **Manage sign-in and access:** [Create an account, set permissions or manage MFA](Roles-Section-Permissions-and-MFA.md).

## Move Around The Application

On desktop, the left-hand navigation scrolls independently of the main page when the expanded menu is taller than the window. Scroll over the sidebar, or use the keyboard to reach the permitted links. **Settings & Data** (administrators only) and **Collapse Menu** remain reachable at the bottom. For example, if IT, Staff and Purchasing are expanded, scroll down to Settings & Data from either IT Assets Overview or Device Inventory. Collapsing a group or the menu does not change your permissions.

![IT Assets Overview with the expanded sidebar scrolled to Settings & Data and Collapse Menu.](../v2.2/screenshots/milestone-01-sidebar-device-staff-corrections/sidebar-it-assets-overview-light.png)

*Scroll within the desktop sidebar rather than moving the main page. The lower links remain reachable at a short 1440 × 600 viewport.*

The same navigation works from [Device Inventory](Devices.md#find-equipment-and-understand-your-inventory). In the main tabs for Devices, IPAM, Network Racks and Settings & Data, Tab reaches the selected tab. Use Left or Right Arrow to change tabs, or Home and End to go to the first or last tab.

## Help & Guides And About

Open **My Account → Help & Guides** to read eleven expandable Quick Help topics offline. Their online links lead to the version-specific documentation snapshot built into that application revision. **About** shows the installed version, official project resources and offline **Software Licences**. Caffoot Lite is free, open-source, self-hosted IT management for small businesses and home labs.

## Import, Upgrade And Recovery

Use [Installation](Installation.md) for the Portainer, Docker Compose and Docker CLI setup, storage, HTTPS and first-administrator steps.

Use [Import Legacy Inventory Or Upgrade Docker](Legacy-Import-and-Docker-Upgrade.md) to review a standalone v1.3.3 export, understand protected Device conflicts, rehearse an authorised Docker upgrade on an isolated copy, or recover a complete Docker installation with its matching image.

## UK Date Entry And Calendar Controls

Caffoot Lite's date-entry controls show and accept **DD/MM/YYYY** regardless of the browser's own regional date display. For example, **15/03/2023** means 15 March 2023, and **05/06/2024** means 5 June 2024, not 6 May. Use a four-digit year. Saved dates and data exports still use year-month-day format, such as `2023-03-15`.

Type a date with slashes, or enter eight consecutive digits (for example, `15032023`), which are formatted as `15/03/2023`. Use the calendar button on the same field if you prefer not to type. The calendar begins each week on Monday and includes the month, year and labelled days. With keyboard focus inside the calendar, use the arrow keys to move by day or week, Home/End for the beginning/end of the week, Page Up/Down to move months, Shift+Page Up/Down to move years, Enter to select and Escape to close it.

Only real calendar dates are accepted: **29/02/2024** is valid, but **29/02/2023** is not. Fields with existing restrictions, such as no future Purchase Date or qualifying first-service Date Issued, keep those restrictions. An invalid date is shown with a validation message and is not submitted as a replacement for the previous recorded value. Clearing an optional date remains possible. The calendar preserves existing permissions, read-only fields, Cancel and the existing handling of unsaved changes.

This is a change to how dates are **entered and shown**, not to the dates already saved, the actual event times, the configured time zone, lifecycle calculations, or stock movement history.

## Infrastructure

| Task | Guide |
| --- | --- |
| Find, record, edit and manage physical Devices or virtual machines | [Devices: Creating, Editing And Managing Equipment](Devices.md) |
| Manage subnets, address blocks, VLANs, reservations and address allocations | [IPAM: Subnets, VLANs And Individual Addresses](IPAM.md) |
| Record racks, inspect elevations, place equipment and manage shelves/accessories | [Network Racks](Racks.md) |
| Enable optional features, record basic IPv4 or explicitly link to IPAM | [Optional Features, Basic IPv4 And Link To IPAM](Optional-Features-and-Link-To-IPAM.md) |

### A Sensible Infrastructure Setup Order

1. Agree which infrastructure areas the organisation uses. An administrator enables the required Optional Features and grants access separately.
2. If you use IPAM to manage addresses, record the subnets you already use, including their purpose, gateway choice and any VLAN. An IP Address Block can organise subnets, but you cannot assign an individual address from the block itself.
3. For equipment in a rack or on a rack shelf, first record the measured rack and any shelves it contains. Check which side the equipment mounts on and that enough space is free.
4. Search Devices before adding equipment. You can save a Device without an address, record basic IPv4 or IPv6 addresses, or link an eligible address to an existing managed network in IPAM. [Choose the right address workflow](Devices.md#choose-the-right-address-workflow) before adding an address.
5. Reopen the Device and related IPAM/Rack records to verify the saved result. Use the specialised assignment and stock guides for custody or physical issue; Add Device alone does not complete those tasks.
6. Review authorised Audit Trail records where navigation is available. An audit entry explains a change; it is not a backup or proof of a physical action.

## Accounts And Access

| Task | Guide |
| --- | --- |
| Understand Staff Member, IT Staff, shared roles and individual overrides | [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md) |
| Add a login, resolve linked profile differences or open Manage Permissions | [Staff Members](Staff-Members.md) |
| Troubleshoot a rejected authenticator code after a valid password | [Authenticator Time Checks](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected) |
| Enrol MFA, recover a password or understand a session ending | [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md) |
| Understand a temporary sign-in restriction and when to try again | [Temporary Sign-In Restrictions](Sign-In-Throttling.md) |
| Reset an ordinary user’s password or sign in with a temporary password | [Reset A Staff Member’s Password](Roles-Section-Permissions-and-MFA.md#reset-a-staff-members-password) · [Change A Temporary Password](Roles-Section-Permissions-and-MFA.md#after-an-administrator-gives-you-a-temporary-password) |
| Check eligibility and promote an existing user to Administrator | [Make An Existing User An Administrator](Roles-Section-Permissions-and-MFA.md#make-an-existing-user-an-administrator) |
| Edit, preview, test and publish email wording or set shared branding | [Email Templates And Company Branding](Email-Templates-and-Company-Branding.md) |
| Enable sections, preserve Rack information or record/link basic IPv4 addresses | [Optional Features, Basic IPv4 And Link To IPAM](Optional-Features-and-Link-To-IPAM.md) |

An application account is the identity used to sign in. A Staff Member is a person in your organisation; that person may have a linked account or no login at all. Roles determine section access, while an organisation's Optional Features switches determine whether optional functions are available. A role does not switch a feature on.

## People And Equipment

| Task | Guide |
| --- | --- |
| Add or update Staff, link a login or manage Staff status safely | [Staff Members](Staff-Members.md) |
| Maintain Departments, archive them or manage shared equipment | [Departments And Shared Equipment](Departments-and-Shared-Equipment.md) |
| Assign an existing Device or view personal/Department equipment | [Device Assignments And My Equipment](Device-Assignments-and-My-Equipment.md) |

Staff Members and Departments are core functions, with independent section permissions. You can use Caffoot Lite's infrastructure inventory without adding Staff Members or Departments. **My Equipment** gives linked Staff an appropriately restricted view of their equipment; it does not grant access to IT inventory or another person's private details.

## Connected Equipment Example

[Follow Aster Services and laptop AST-LAP-014](Connected-Equipment-Journey.md) from Supplier information and physical receipt to Device registration, personal/Department visibility, return/reissue or direct handover, lifecycle review and eventual write-off. The example links the detailed instructions; it is not a compulsory application sequence.

## Stock And Technician Workflows

| Task | Guide |
| --- | --- |
| Configure IT Assets, receive deliveries and inspect Stock Inventory/readiness | [Receive Stock And Stock Inventory](IT-Assets-Stock-Intake.md) |
| Issue equipment, record partial/damaged returns, prepare it or write it off | [Issue, Return And Write Off](IT-Assets-Issue-Return-and-Write-Off.md) |
| Register a computer from stock or reissue an existing registered Device | [Device Stock Registration And Reissue](Device-Stock-Registration-and-Reissue.md) |
| Explicitly associate accessories, resolve missing items or hand a Device to a new holder | [Associated Equipment And Direct Handovers](Associated-Equipment.md) |
| Correct an incorrectly recorded quantity without erasing its history | [Correct Movement](IT-Assets-Correct-Movement.md) |
| Read stock balances, movement reporting and Minimum Stock Level warnings | [IT Assets Overview And Reporting](IT-Assets-Dashboard.md) |

IT Assets is independently optional and is **off by default** on fresh installations. Its availability and your permission to read or edit it are separate checks. Device operations retain their own Devices permissions.

Before changing stock, keep these distinctions in mind:

- A **Device** is the permanent record for a managed piece of equipment. Keep that identity through return, reissue and handover rather than creating a replacement record.
- **Physically Held** describes equipment actually in your stockholding. Registering one stock unit as a Device changes its classification without reducing that total. Physically issuing it reduces held stock.
- **Readiness** records preparation/checking for issue. Being unassigned, operationally active or physically present does not by itself mean equipment is Ready.
- **Assignment History** records successive holders. **Movement History** records stock events. Correcting a movement retains the original event and an attributed correction.

For a new delivery, follow Receive Stock → check/readiness → Issue Equipment, using Device registration first where needed. For equipment already with a holder, inspect the current assignment and associated accessories before choosing Return Equipment or the checked direct-handover route. Use Correct Movement for a recording mistake; do not invent a receipt or return to conceal it.

## Suppliers

| Task | Guide |
| --- | --- |
| Enable Suppliers, set access, and manage companies, categories, locations, contacts and notes | [Supplier Management](Supplier-Management.md) |
| Use Purchasing, file or correct Issues, hand them over between contacts and manage Issue Categories | [Supplier Issues And Purchasing](Supplier-Issues-and-Purchasing.md) |
| Record, correct or review Supplier associations on Devices and stock receipts | [Equipment Supplier Integration](Equipment-Supplier-Integration.md) |

Suppliers starts switched off and uses its own section permissions. Use Supplier Equipment to review linked Devices and stock receipts without duplicating their inventory records.

## Equipment Lifecycle

| Task | Guide |
| --- | --- |
| Record dates, review Dashboard warnings, configure warning periods and lifespans, archive or restore types | [Equipment Lifecycle](Equipment-Lifecycle.md) |

Equipment Lifecycle is independently optional and starts switched off. Enabling it makes its date controls, settings and warnings available without replacing equipment or changing physical stock.

## Service Desk

| Task | Guide |
| --- | --- |
| Follow Alex and Sam through one connected support request | [Connected Service Desk Journey](Connected-Service-Desk-Journey.md) |
| Raise, find, reply to and reopen tickets for personal and Department equipment | [Employee Ticket Instructions](Service-Desk-Tickets.md#raise-a-support-request) |
| Use the IT queue, record tickets, handle technician actions and attachments, and understand equipment privacy | [Service Desk Tickets](Service-Desk-Tickets.md) |
| Grant technician access, configure Working Hours, Excluded Dates and Ticket Categories, and protect ticket-linked records | [Administer The Service Desk](Service-Desk-Administration.md) |
| Set or correct the Service Desk time zone in Portainer, Docker Compose or Docker CLI | [Set The Service Desk Time Zone](Service-Desk-Time-Zone.md) |
| Read workload figures, change the reporting period and see how work is credited to technicians | [Read Service Desk Activity](Service-Desk-Tickets.md#read-service-desk-activity) |
| Configure the IT support mailbox, check notification recipients and troubleshoot missing mail | [Service Desk Email Settings](Service-Desk-Administration.md#configure-the-it-support-mailbox) |
| Edit and publish templates, set company branding and send a sample | [Email Templates And Company Branding](Email-Templates-and-Company-Branding.md) |

Employees use **My Tickets** for [General IT Requests](Service-Desk-Tickets.md#raise-a-general-it-request) and eligible personal equipment tickets, and **Department Tickets** for eligible shared equipment. Technicians need separate permission to use the IT Service Desk. Administrators manage its calendar, categories and email settings.

## Audit Trail

Use [Read The Audit Trail](Audit-Trail.md) to find the names and original references recorded at the time, where your access allows it, understand recorded labels and export the history available to your account.

<a id="planned-v222-maintenance"></a>

<a id="v221-maintenance-changes"></a>

<a id="maintenance-status"></a>

## Screenshot Sources

The guide replacements approved on 21 December have recorded [capture sources and earlier locations](../../../development-handovers/v2.3.3-Tests.md#further-illustration-proposals-for-approval), as do the [corrected email status figure](../../../development-handovers/v2.3.3-Tests.md#approved-light-mode-image-7-installed) and the [24 follow-on illustrations](../../../development-handovers/v2.3.3-Tests.md#approved-24-follow-on-illustrations-installed). The historical examples below remain available at their original revisions.

The current v2.3.3 guide replacements and their approval records are listed in the [existing release test record](../../../development-handovers/v2.3.3-Tests.md) under the screenshot recheck and the fourteen application corrections. The four updated Settings captures show Working Hours, Excluded Dates, a missing time zone and System Maintenance. Earlier illustrations and their recorded source revisions remain available.

[Steve approved eight current guide illustrations](https://github.com/Caffoot/Caffoot-Lite/pull/612#issuecomment-7903042328). The [release record](../../../development-handovers/v2.3.3-Tests.md#approved-illustration-replacements-and-dashboard-csv) identifies the exact application revisions and retained original references. The captures show fictional records in an isolated desktop Light browser.

The role impact, recovery confirmation and rejected confirmation illustrations were captured from [the same application revision `60646f24`](https://github.com/Caffoot/Caffoot-Lite/commit/60646f245dc9197e4d369e332afb40e3edbd8bd8) on 14 December 2026. They use fictional data, isolated local HTTPS and Chromium 151.0.7922.34 at 1440 × 950 in Light Mode. The role change was cancelled. Recovery was exercised against a fictional username with no account; no email was sent or password reset, and no entered code or password appears in the captures. These are not full recovery or accessibility acceptance evidence.

The earlier Network Interfaces illustration and the Personal Details, My Equipment and email verification illustrations were captured on 14 December 2026 from [source revision `60646f24`](https://github.com/Caffoot/Caffoot-Lite/commit/60646f245dc9197e4d369e332afb40e3edbd8bd8). They show the running application at 1440 × 950 in Chromium 151.0.7922.34, Light Mode, with fictional records on isolated local HTTPS. Email delivery was simulated locally to show the confirmation form; no message or code was sent. These illustrations do not establish native-browser, accessibility or release acceptance.

These guides use the accepted [v2.3.2 illustrations](../v2.3.2/README.md#screenshot-sources) for unchanged controls. The captures retain their original revisions and are not new v2.3.3 test evidence. See the [published v2.3.1 guide snapshot and provenance](https://github.com/Caffoot/Caffoot-Lite/blob/8791dfbef4d9041783dc92fd233f5e5827862108/docs/how-tos/features-and-instructions/v2.3.1/README.md#screenshot-sources) and the original version-specific asset records. No images have been relabelled as new captures.

The four reused v2.3.0 PNGs were captured on 8 December 2026 from [source revision `540e28d`](https://github.com/Caffoot/Caffoot-Lite/commit/540e28d877351f12317b6d48571cddedc751752f), using Chromium 155.0.8059.79 at 1440 × 1050, desktop Light Mode and isolated fictional inventory. They illustrate the controls, not additional test results. The [reviewed handover](https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7522817517) identifies the four originals. For older illustrations, see the [v2.2.1 screenshot sources](../v2.2.1/screenshots/README.md) and the [v2.2.2 guides](../v2.2.2/README.md).

The original reserved-name illustrations were captured on 9 December 2026 from [source revision `d69357e`](https://github.com/Caffoot/Caffoot-Lite/commit/d69357ec5ce674492f153d4af9e00833bd3064a5) in Chromium 151.0.7922.34 on Linux, at 1440 × 1050 in desktop Light Mode, using an isolated local HTTPS instance and fictional records. The original Installation capture remains in the v2.3.1 guide. The active [Installation figure](Installation.md#choosing-the-first-username) shows the corrected adjacent Username error from [application revision `6a42f64`](https://github.com/Caffoot/Caffoot-Lite/commit/6a42f64e94a341246a578000ff1a17b50a681a79). The active [Staff Members reserved Username](Staff-Members.md#correct-a-reserved-login-name) and [Personal Details reserved Display Name](Personal-Details.md#choose-a-display-name) figures are later replacements, documented in the [capture mapping](https://github.com/Caffoot/Caffoot-Lite/pull/609#issuecomment-7874775503) and [approved by Steve](https://github.com/Caffoot/Caffoot-Lite/pull/609#issuecomment-7874810216). These illustrations show correction messages, not native browser or release acceptance evidence.

The original networking and virtual drive illustrations for [Devices](Devices.md) and [IPAM](IPAM.md) were captured on 12 December 2026 from [source revision d7dfebb](https://github.com/Caffoot/Caffoot-Lite/commit/d7dfebb09349b7dfaeedf8111a9202dc807453a2). The guide illustrations use desktop Light Mode at 1440 × 950 in Chromium 151.0.7922.34, with fictional data on an isolated instance. The review also sampled Dark Mode and 390 × 844 layouts. These captures illustrate behaviour and are not native-browser, accessibility or release acceptance.

The earlier DHCP/DNS illustration and the current Virtual Machine, stock registration, Rack-disabled location, restricted Supplier chooser and Manage Permissions illustrations were captured on 14 December 2026 at [application revision `9c8d3de`](https://github.com/Caffoot/Caffoot-Lite/commit/9c8d3de0194074425910e79b916f433b3f7edff7), using fictional records in Chromium 151 at 1440 × 950, Light Mode. The DHCP/DNS, Virtual Machine and Supplier chooser captures used the loaded Inter font. Older captures and their original filenames remain in Git. The role-review and recovery files use descriptive names in this guide set without changing their image bytes or capture revision.

The Account Controls administrator-eligibility example was captured at [application revision `2495b1b`](https://github.com/Caffoot/Caffoot-Lite/commit/2495b1b3655db6908f257c4d8999dff6a91a6b69) with a fictional Staff record, Inter loaded, and a 1440 × 950 Light Mode Chromium viewport. The [earlier Account Controls capture](../v2.3.2/screenshots/manage-permissions-account-controls-desktop-light.png) is retained as historical evidence.

The **Report A Problem** draft and saved **My Tickets** examples use [application revision `2702b3c`](https://github.com/Caffoot/Caffoot-Lite/commit/2702b3cbf3b4c9c6117b425a1da3cecc8ee755ef), fictional data and loaded Inter at 1440 × 950 in Light Mode Chromium. The earlier [draft](../v2.2/screenshots/batch-7e/personal-ticket-draft.png) and [saved-ticket view](../v2.2/screenshots/batch-7e/personal-ticket-saved.png) remain available as historical evidence.

The **Remove Rack Accessory** example uses [application revision `0ca1258`](https://github.com/Caffoot/Caffoot-Lite/commit/0ca1258b47d43d851720c2054ac3c42ff1b9afce), fictional equipment and loaded Inter at 1440 × 950 in Light Mode Chromium. The [earlier confirmation capture](../v2.2.1/screenshots/rack-confirmation-candidate.png) remains available as historical evidence.

The Audit Trail permission-change example was captured from [application revision `d534afd`](https://github.com/Caffoot/Caffoot-Lite/commit/d534afdd9d9d14c50507666ed0b0143817587848) with a fictional account and loaded Inter at 1440 × 950 in Light Mode Chromium. The [earlier audit capture](../../../development-handovers/evidence/milestone-01-final-native-corrections/audit/audit-final-permissions.png) remains available as historical evidence.

The earlier **Add Multiple IP Addresses** and **Record A WAN Connection** illustrations use [application snapshot `c64b13e`](https://github.com/Caffoot/Caffoot-Lite/commit/c64b13e5b0b6fbd5744b3369213ca858ea1d4a17). The direct-address illustration was refreshed after the approved label styling was applied in [`7cdd9db`](https://github.com/Caffoot/Caffoot-Lite/commit/7cdd9db145756cef14ef8588b12ce361b482ccd8). Both are genuine 1440 × 950 Light Mode Chromium captures, using loaded Inter and fictional records on isolated HTTPS. They show the independent device-address workflow and the new WAN entry reached through the Networking shortcut.

The disabled-login, promotion-eligibility and protected-administrator illustrations use the application at [`7cdd9db`](https://github.com/Caffoot/Caffoot-Lite/commit/7cdd9db145756cef14ef8588b12ce361b482ccd8), fictional accounts and loaded Inter at 1440 × 950 in Light Mode Chromium. The promotion-eligible account was prepared in the disposable fixture; no promotion or email delivery was performed. The [disabled login](../v2.2/screenshots/batch-7b/account-login-disabled.png), [promotion eligibility](../v2.2/screenshots/batch-7b/account-administrator-eligible.png) and [protected administrator](../v2.2/screenshots/batch-7b/account-administrator-protected.png) originals are retained as historical evidence.

The refreshed **Port Groups** image, at [`46285f1`](https://github.com/Caffoot/Caffoot-Lite/commit/46285f1baaefa8ab7375b241e14a9b45fb6a5f55), shows the corrected spacing below the Switch specifications in a 1440 × 950 Light Mode Chromium viewport with Inter and fictional equipment. The [earlier Port Groups capture](../../../development-handovers/evidence/v2.3.2-standards-audit/device-hardware-port-groups-desktop-light.png) remains available as historical evidence.

The [original screenshot paths and filenames](https://github.com/Caffoot/Caffoot-Lite/tree/b19e8c5918421e00cf73084a87410e1539338c2a/docs/how-tos/features-and-instructions/v2.3.2/screenshots) are preserved at the pre-rename revision. Three unchanged active screenshots now have descriptive feature filenames; previous development evidence has moved intact to the [original audit evidence](../../../development-handovers/evidence/v2.3.2-standards-audit/). The three earlier role and recovery filenames were byte-identical to the descriptively named images already used by these guides.

The **Archive Supplier** illustration uses [`585735c`](https://github.com/Caffoot/Caffoot-Lite/commit/585735cddc4a938928edfc65da0c4f3609a4af37), a fictional Supplier and loaded Inter at 1440 × 950 in Light Mode Chromium. The confirmation was cancelled. The [original screenshot](../v2.2/screenshots/batch-7c/supplier-archive-protection.png) is retained with its original guide.

The **Department Ticket** screenshot at [`4197e79`](https://github.com/Caffoot/Caffoot-Lite/commit/4197e790e7e0a7d156471f448ffe969620178bf1) shows the corrected Light Mode warning with fictional employee access, loaded Inter and a 1440 × 950 Chromium viewport. The Device is shared by two Departments; no ticket or notification was sent. The [single-Department](../v2.2/screenshots/batch-7e/department-confidentiality-warning.png), [shared-Department](../v2.2/screenshots/batch-7e/equal-department-audience-warning.png) and [associated-accessory](../v2.2/screenshots/batch-7e/associated-accessory-confidentiality.png) illustrations remain in the earlier guide evidence.

The current **Add Contact Note** and **Receipt History** illustrations use isolated fictional records, loaded Inter and a 1440 × 950 Light Mode Chromium viewport. The note draft was cancelled in [`103a1df`](https://github.com/Caffoot/Caffoot-Lite/commit/103a1df20be70facf96c5c67c07a4ffb414cf4e5). At [`9eeded1`](https://github.com/Caffoot/Caffoot-Lite/commit/9eeded16e6a9fb577c95b5f251ec291b4398cba0) a two-laptop receipt retained its original Supplier name and quantity after a link was created and removed. The [earlier note](../v2.2/screenshots/batch-7c/contact-note.png) and [earlier receipt](../v2.2/screenshots/batch-7c/receipt-supplier-unlinked.png) remain available.

An earlier **Reset Password** illustration shows the running application at [`5237dff`](https://github.com/Caffoot/Caffoot-Lite/commit/5237dff62c21ff42008021944b670fdd5ec8ca9d) with a fictional Staff Member, loaded Inter and a 1440 × 950 Light Mode Chromium viewport. Both password fields are empty; no reset or email was sent. The [earlier screenshot](../v2.2/screenshots/batch-7b/account-reset-password.png) remains with the historical guide.

The previous **DHCP And DNS Servers** illustration uses [application revision `fef3537`](https://github.com/Caffoot/Caffoot-Lite/commit/fef35377b20a37a87e7b65794fb7ae4364896383). It shows fictional external servers at 1440 × 950 in Light Mode Chromium with Inter loaded on an isolated local instance. The [previous compact-layout capture](https://github.com/Caffoot/Caffoot-Lite/blob/bd44d83a807021f3a1b1326900fdb7e3da5c0928/docs/how-tos/features-and-instructions/v2.3.2/screenshots/subnet-dhcp-and-dns-servers-desktop-light.png) is retained in Git history.

The current Device Inventory, combined filters, collapsed filters, physical server General, Add Subnet and front-right PDU Device illustrations were captured on 14 December 2026 from [application revision `4f599c4`](https://github.com/Caffoot/Caffoot-Lite/commit/4f599c4959a602da4ea935a5d412a9e783902ebf) in Chromium 151.0.7922.34 at 1440 × 950, Light Mode, with Inter and fictional records on isolated HTTPS. The Add Subnet example is unsaved; the PDU Device is a fictional recorded placement, not a Vertical Accessory. Earlier images and their original reference points remain in the [preceding guide snapshot](https://github.com/Caffoot/Caffoot-Lite/tree/fb49038937ad7637f2b4e994b3efc63fb9bc283a/docs/how-tos/features-and-instructions/v2.3.2). These captures explain current controls; they are not additional release acceptance.

The earlier Hardware Network Interfaces illustration and the available IPv4 selection, static WAN, numbered Virtual Adapter, Duplicate choices, multiple-copy Start U, and combined DHCP/DNS illustrations were captured from [application revision `10de65d`](https://github.com/Caffoot/Caffoot-Lite/commit/10de65d9262bad4e4d2673f8139e4c1f210740ec) on 14 December 2026 in a 1440 × 950 Light Mode Chromium 151.0.7922.34 viewport, with Inter loaded and fictional records on isolated HTTPS. Original assets and previous capture references are unchanged. These illustrations document the corrected controls, not final release acceptance.

The Hardware Network Interfaces, protected Location with Network Racks off and protected secondary IP illustrations were captured on 15 December 2026 from [application revision `94ae18f`](https://github.com/Caffoot/Caffoot-Lite/commit/94ae18f356d71db2d031dd87a8feb3d70349f9d6) in a 1440 × 950 Light Mode Chromium 151.0.7922.34 viewport, with Inter loaded on isolated HTTPS and fictional data. The earlier [Hardware interface](https://github.com/Caffoot/Caffoot-Lite/blob/d2a966ed19a44b465fce147f806f9a36cd7e1c43/docs/how-tos/features-and-instructions/v2.3.2/screenshots/physical-device-network-interfaces-hardware-desktop-light.png), [Racks-off Location](https://github.com/Caffoot/Caffoot-Lite/blob/d2a966ed19a44b465fce147f806f9a36cd7e1c43/docs/how-tos/features-and-instructions/v2.3.2/screenshots/device-location-with-racks-disabled-desktop-light.png) and [historical IP ownership](../v2.2/screenshots/batch-7a/ipam-protected-device-address.png) images remain available.

The Network Identity, available IPv4 selection, static WAN, numbered Virtual Adapter, VM resources and multiple-copy rack and address illustrations were refreshed on 15 December 2026 at [application revision `b741cf8`](https://github.com/Caffoot/Caffoot-Lite/commit/b741cf8b735916f62021f0ae1f660881a28451c6). These are genuine 1440 × 950 Light Mode Chromium 141.0.7390.37 captures with Inter loaded and fictional data on isolated HTTPS. [The previous captures remain in Git history](https://github.com/Caffoot/Caffoot-Lite/tree/5b28c44afd30972bd08ffb7d93a541c4d40fd73e/docs/how-tos/features-and-instructions/v2.3.2/screenshots).

The compact **Add Subnet** and **DHCP And DNS Servers** examples, repeatable IPv4 selection, static WAN and numbered Virtual Adapter illustrations use [application revision `fbceaa4`](https://github.com/Caffoot/Caffoot-Lite/commit/fbceaa480306c4e7cb0e019e5b3c9620495d5148). These are genuine 1440 × 950 Light Mode Chromium 151.0.7922.34 viewport captures with Inter loaded, fictional records and isolated HTTPS. No records were saved for these captures. The [superseded illustrations](https://github.com/Caffoot/Caffoot-Lite/tree/481fe4d54e9ec1b1fa87f6f62bbf1a22a0887a95/docs/how-tos/features-and-instructions/v2.3.2/screenshots) remain in Git history.

The current Hardware, IP address, WAN, VM, Organise Networks, DHCP/DNS and Service Desk Settings illustrations show the corrected [v2.3.2 application source](https://github.com/Caffoot/Caffoot-Lite/tree/84d46180a2dd742879eadf1945ce2e75809acc83) with fictional inventory, in Chromium at 1440 × 950 with Inter loaded. Earlier captures remain available at their recorded revisions.

The three updated Device Networking illustrations show the [address presentation correction](https://github.com/Caffoot/Caffoot-Lite/tree/1c16e8820d5569e6e9f999e1d660e1dd1b80b746) at 1440 × 950 in Chromium Light Mode, with fictional inventory and Inter loaded. Previous captures remain available at their recorded revisions.

The [Email Templates And Company Branding illustrations](Email-Templates-and-Company-Branding.md#open-email-templates) show the shared secondary tabs at [source `4d464cc`](https://github.com/Caffoot/Caffoot-Lite/commit/4d464cc517af21ec4b0710d1999eef9a0d2bd037). The [linked DHCP and DNS Device Address image](IPAM.md#document-dhcp-and-dns-servers) shows the fieldset correction at [source `c5a22af`](https://github.com/Caffoot/Caffoot-Lite/commit/c5a22affe96f80ad45d743148ea99ae8426c56bf). Both use desktop Light Mode Chromium and fictional data; original capture references remain unchanged.
