<a id="v22-user-and-administrator-guides"></a>

<a id="v221-user-and-administrator-guides"></a>

# v2.3.4 User And Administrator Guides

Choose the guide that matches your installed version. The desktop screenshots in this guide show v2.3.4. What you see depends on the features enabled for your installation and your access.

<a id="draft-v22-user-and-administrator-guides"></a>

For another version, see the [v2.3.3 guides](../v2.3.3/README.md) or the [version index](../README.md). See the [v2.3.4 release notes](../../../historical/release-notes/Release-Notes-v2.3.4.md).

Start with the task you want to do. If you cannot see a menu item or action, ask your administrator to check whether the feature is switched on and your account has access. Clear any filters before deciding that a record is missing.

On a fresh installation, the first administrator can [choose the optional features or leave them all off](Optional-Features-and-Link-To-IPAM.md#first-run-onboarding).

## Start With A Task

- **Connect equipment** — [record a cable](Devices.md#connect-a-device), [trace a power feed](Devices.md#trace-a-power-feed), [add a dependency](Devices.md#add-a-dependency) or [assign VLANs](IPAM.md#define-a-vlan-and-assign-ports).
- **Prepare for a site visit** — [download a diagram](Devices.md#download-a-diagram), [prepare an installation list](Devices.md#prepare-the-installation-list) or [download rack elevations](Racks.md#download-a-rack-pdf).

- **Check server resources** — [view Server Health](Server-Health.md) to check processor use, system memory, any available container readings, storage, the running version and network interfaces.
- **Set up or upgrade:** [Install Caffoot Lite](Installation.md) or [back up, upgrade or recover an existing installation](Legacy-Import-and-Docker-Upgrade.md).
- **Record equipment or a network:** [Add a Device](Devices.md#prepare-before-you-add-a-device), [add a subnet](IPAM.md#worked-example-add-one-subnet) or [find space in a Network Rack](Racks.md#find-a-rack-and-read-capacity).
- **Need help with equipment?** [Find your equipment](Device-Assignments-and-My-Equipment.md#my-equipment), [report a fault and check the fix](Connected-Service-Desk-Journey.md) or [raise a General IT Request](Service-Desk-Tickets.md#raise-a-general-it-request) for a different problem.
- **Having trouble signing in?** [Check a rejected authenticator code](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected), [check how long to wait](Sign-In-Throttling.md#understand-the-wait) or [recover your password](Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in).
- **Setting up a colleague?** [Add a Staff Member](Staff-Members.md#add-a-person-without-a-login) and [follow a laptop from delivery to reissue](Connected-Equipment-Journey.md).
- **Manage sign-in and access:** [Create an account, set permissions or manage MFA](Roles-Section-Permissions-and-MFA.md).

## Move Around The Application

Choose a different section from the menu to start at the top of its page. For example, if you scroll down the Dashboard and select **Network Racks**, you’ll see the Network Racks heading. If you choose to locate a Device in a rack, the page takes you straight to the Device.

The thin orange outline marks the selected tab. When you use the keyboard, a second outline shows which control has focus. On a small screen the tabs can wrap onto more than one row. In the Device editor, scroll inside the selected panel to see more fields while the tabs and actions stay in place.

On desktop, the left-hand navigation scrolls independently of the main page when the expanded menu is taller than the window. Scroll over the sidebar, or use the keyboard to reach the permitted links. **Settings & Data** (administrators only) and **Collapse Menu** remain reachable at the bottom.

For example, if IT, Staff and Purchasing are expanded, scroll down to Settings & Data from either IT Assets Overview or Device Inventory. Collapsing a group or the menu does not change your permissions.

![Administrator navigation with Topology below Network Racks, Settings & Data selected and the Server Health tab outlined.](screenshots/server-health-memory.png)

*The blue sidebar selection and orange icon identify Settings & Data. The orange outline marks Server Health. Topology appears under IT when available. Other sections depend on the enabled features and your permissions.*

Some earlier illustrations show the menu before Topology was added. Follow the current menu rather than the order shown in those illustrations.

The same navigation works from [Device Inventory](Devices.md#find-equipment-and-understand-your-inventory). In the main tabs for Devices, IPAM, Network Racks and Settings & Data, Tab reaches the selected tab. Use Left or Right Arrow to change tabs, or Home and End to go to the first or last tab.

## Help & Guides And About

Open **My Account → Help & Guides** to read eleven expandable Quick Help topics offline. Their online links lead to the version-specific documentation snapshot built into that application revision. **About** shows the installed version, official project resources and offline **Software Licences**. Caffoot Lite is free, open-source, self-hosted IT management for small businesses and home labs.

## Import, Upgrade And Recovery

Use [Installation](Installation.md) for the Portainer, Docker Compose and Docker CLI setup, storage, HTTPS and first-administrator steps.

Use [Import Legacy Inventory Or Upgrade Docker](Legacy-Import-and-Docker-Upgrade.md) to review a standalone v1.3.3 export, understand protected Device conflicts, rehearse an authorised Docker upgrade on an isolated copy, or recover a complete Docker installation with its matching image.

## UK Date Entry And Calendar Controls

Caffoot Lite's date-entry controls show and accept **DD/MM/YYYY** regardless of the browser's own regional date display. For example, **15/03/2023** means 15 March 2023, and **05/06/2024** means 5 June 2024, not 6 May. Use a four-digit year. Saved dates and data exports still use year-month-day format, such as `2023-03-15`.

The original **Issued** date in [Return Equipment](IT-Assets-Issue-Return-and-Write-Off.md) and the movement date in [Department history](Departments-and-Shared-Equipment.md) show the same calendar day in every time zone. The [Audit Trail](Audit-Trail.md) shows when the change was recorded in UTC, including seconds.

Type a date with slashes or use eight digits. For example, `15032023` becomes `15/03/2023`. You can also select the calendar button beside the field. Each week starts on Monday. Check the month, year and day labels.

| To Move Or Select | Key |
| --- | --- |
| Day or week | Arrow keys |
| Start or end of the week | Home or End |
| Month | Page Up or Page Down |
| Year | Shift with Page Up or Page Down |
| Select or close | Enter or Escape |

Only real calendar dates are accepted: **29/02/2024** is valid, but **29/02/2023** is not. Each field also applies its own date restrictions. For example, Purchase Date cannot be in the future, and neither can Date Issued when it records first service. An invalid date shows a validation message and cannot replace the previous recorded value. You can still clear an optional date. Permissions and read-only fields remain in force; Cancel and protection for unsaved changes work as before.

This is a change to how dates are **entered and shown**, not to the dates already saved, the actual event times, the configured time zone, lifecycle calculations, or stock movement history.

## Infrastructure

| Task | Guide |
| --- | --- |
| Find, record, edit and manage physical Devices or virtual machines | [Devices: Creating, Editing And Managing Equipment](Devices.md) |
| Manage subnets, address blocks, VLANs, reservations and address allocations | [IPAM: Subnets, VLANs And Individual Addresses](IPAM.md) |
| Record racks, inspect elevations, place equipment and manage shelves/accessories | [Network Racks](Racks.md) |
| Check cabling, supplies, dependencies and VM hosting | [Topology and the Connection List](Devices.md#read-and-share-the-diagram) |
| Enable optional features, record basic IPv4 or IPv6 addresses, or link an eligible address to IPAM | [Optional Features, Basic IPv4 And IPv6, And Link To IPAM](Optional-Features-and-Link-To-IPAM.md) |

### A Sensible Infrastructure Setup Order

1. Agree which infrastructure areas the organisation uses. An administrator enables the required Optional Features and grants access separately.
2. If you use IPAM to manage addresses, record the subnets you already use, including their purpose, gateway choice and any VLAN. An IP Address Block can organise subnets, but you cannot assign an individual address from the block itself.
3. For equipment in a rack or on a rack shelf, first record the measured rack and any shelves it contains. Check which side the equipment mounts on and that enough space is free.
4. Search Devices before adding equipment. You can save a Device without an address, record basic IPv4 or IPv6 addresses, or link an eligible address to an existing managed network in IPAM. [Choose the right address workflow](Devices.md#choose-the-right-address-workflow) before adding an address.
5. [Record connections](Devices.md#document-connections-and-prepare-an-installation-list) and choose any [port VLANs](IPAM.md#choose-the-ports) from IPAM. Use **IT → Topology** to check the saved links.
6. Reopen the Device, IPAM and rack records. For custody and physical issue, follow the assignment and stock guides as well.
7. Review authorised Audit Trail records where navigation is available. An audit entry explains a change; it is not a backup or proof of a physical action.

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
| Enable sections, preserve Rack information or record or link basic IPv4 or IPv6 addresses | [Optional Features, Basic IPv4 And IPv6, And Link To IPAM](Optional-Features-and-Link-To-IPAM.md) |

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

Start with **Receive Stock** and check which units are **Ready To Issue**.

- For ordinary stock, choose **Issue Equipment**.
- For a managed computer, [register it from stock](Device-Stock-Registration-and-Reissue.md#register-one-brand-new-device) if it has no Device record. Choose **Reissue Existing Device** for a registered unit, even on its first issue.

For equipment already with a holder, inspect the current assignment and associated accessories before choosing Return Equipment or the checked direct-handover route. Use Correct Movement for a recording mistake; do not invent a receipt or return to conceal it.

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

The [v2.3.4 test record](../../../development-handovers/v2.3.4-Tests.md) identifies the application revisions used for the desktop examples. The illustrations use fictional records and the light theme. Different examples can show different inventories and account permissions. The [earlier guide revision](https://github.com/Caffoot/Caffoot-Lite/tree/8e7e8815a59f56940c45c51d64949de67691252c/docs/how-tos/features-and-instructions/v2.3.4) preserves the previous illustrations, source notes and links to earlier releases.
