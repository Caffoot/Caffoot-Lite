# Caffoot Lite v2.3.4

<a id="caffoot-lite-v233"></a>

<a id="caffoot-lite-v22"></a>

## Everyday IT Management, Simplified.

**Free, open-source IT management software for small businesses with up to 50 employees and home lab enthusiasts.**

Who has the spare laptop? Is it ready to issue? What happened to the fault the last user reported?

Caffoot Lite keeps your equipment records and support tickets together. You host it yourself and keep control of your data. Follow [a laptop from delivery to reissue](docs/how-tos/features-and-instructions/v2.3.4/Connected-Equipment-Journey.md). If Alex keeps the laptop instead, [see how Alex reports a flickering screen](docs/how-tos/features-and-instructions/v2.3.4/Connected-Service-Desk-Journey.md).

*Simplicity in everything.*

Caffoot Lite is designed for everyday IT management, not large enterprises or data centres. Our [product direction and development principles](CONTRIBUTING.md#who-is-caffoot-lite-for) guide every feature decision.

> Before installing or upgrading, check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and make sure the matching Docker image is available for your host.

**[Visit The Website](https://caffoot.co.uk)** · **[Read The v2.3.4 Installation Guide](INSTALLATION.md)** · **[Explore The v2.3.4 Guides](docs/how-tos/features-and-instructions/v2.3.4/README.md)** · **[Read The Release Notes](docs/historical/release-notes/Release-Notes-v2.3.4.md)** · **[See The Roadmap](ROADMAP.md)**

**Already installed?** [Back up, rehearse an upgrade or recover an installation](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md). Start with the version you already have.

You can record a Device, its network address in IP address management (IPAM) and its position in **Network Racks**. Link it to a Supplier, track its working life and issue it with accessories to a Staff Member or Department.

Keep the same Device record when the equipment comes back. Once you’ve checked it, you can issue it again. Employees see only the equipment and conversations they have permission to access.

It runs in Docker with a shared SQLite database, HTTPS, administrator-managed accounts, multi-factor authentication (MFA) and permissions checked by the server. Choose the optional features your organisation needs; switching one off retains its data and permissions. There is no public account registration.

For the changes in this version, see the [v2.3.4 release notes](docs/historical/release-notes/Release-Notes-v2.3.4.md). The [v2.3.3 release notes](docs/historical/release-notes/Release-Notes-v2.3.3.md) describe the previous release.

## Infrastructure In One Place

- **Devices:** find, filter, create, duplicate and maintain physical equipment and virtual machines. Record hardware, serial numbers, software, locations, host/guest relationships and type-specific details, including physical-server boot storage and ZFS information. Five-minute editing reservations protect a Device from competing edits.
- **Flexible Networking:** save a Device without an address, record IPv4 or IPv6 addresses without using IPAM, or link an eligible saved IPv4 address to an existing subnet. Enabling IPAM does not silently convert an address.
- **IPAM:** manage named LAN, Management and VPN subnets, optional VLANs and address blocks, gateways, allocations, notes and reservations. Preview guided subnet batches and bulk address changes before confirming them.
- **Network Racks:** document measured enclosures, front/rear elevations, Device placement, horizontal and vertical 0U accessories, shelves and capacity. Check for clashes and equipment that depends on the rack. Choose **Download PDF** to save both faces. Open the file in a PDF reader to print it.
- **Topology:** trace recorded network cables, power feeds, VLAN membership and dependencies. Download diagrams or a connection list for the records you have permission to see. Caffoot Lite shows your recorded connections; it does not discover or monitor equipment. See [Read And Share The Diagram](docs/how-tos/features-and-instructions/v2.3.4/Devices.md#read-and-share-the-diagram).

Earlier workspace illustrations show the menu before Topology was added. Available sections depend on the enabled features and your permissions.

![Device Inventory with personal views, search and filters above the records.](docs/how-tos/features-and-instructions/v2.3.4/screenshots/device-inventory-workspace.png)

*The inventory includes devices without an IP address. You can filter the list without changing the records.*

[Devices](docs/how-tos/features-and-instructions/v2.3.4/Devices.md) · [IPAM](docs/how-tos/features-and-instructions/v2.3.4/IPAM.md) · [Racks](docs/how-tos/features-and-instructions/v2.3.4/Racks.md) · [Optional Features](docs/how-tos/features-and-instructions/v2.3.4/Optional-Features-and-Link-To-IPAM.md)

## People, Accounts And Equipment Access

- **Staff Members:** record people with or without logins, their contact details, employment status and the equipment and history you have permission to see. Administrators manage linked accounts from Staff Details, resolve profile differences, reset passwords and check which accounts can be made administrators.
- **Departments:** maintain independent groups and share eligible Workstation PCs, Laptops or Printers equally across several Departments. Membership does not grant section permissions or move personal equipment. Eligible members can see shared equipment and tickets without gaining access to the full inventory.
- **Roles And Permissions:** combine reusable roles with explicit account overrides. The baseline Staff Member role grants no general inventory access; wider access requires MFA. Section permissions and organisation-wide feature switches are separate.
- **My Equipment:** employees with linked accounts can see equipment assigned to them or shared with their Department. This does not give them access to the IT inventory, private notes or previous holders’ history. Marking a person Left Company disables their linked login and ends sessions while retaining equipment and records; reactivation does not automatically re-enable sign-in.
- **My Account:** maintain personal details, appearance and security, verify an email address and use configured password recovery. Recovery does not bypass MFA. If an administrator gives you a temporary password, replace it before using the application.

![Staff Members workspace with directory search and actions.](docs/development-handovers/evidence/v2.3.4-forms/staff-1440.png)

*A staff record can exist without a login. Account controls depend on your permissions.*

[Staff Members](docs/how-tos/features-and-instructions/v2.3.4/Staff-Members.md) · [Departments](docs/how-tos/features-and-instructions/v2.3.4/Departments-and-Shared-Equipment.md) · [Accounts, roles and MFA](docs/how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md) · [Assignments and My Equipment](docs/how-tos/features-and-instructions/v2.3.4/Device-Assignments-and-My-Equipment.md)

## Stock, Custody And Reuse

Optional **IT Assets** records quantity-based and individually tracked equipment from receipt to final write-off.

- Record deliveries and checks; distinguish **Physically Held**, **Ready To Issue**, **Awaiting Checks** and **Awaiting Preparation**. Physical presence or an unassigned Device does not prove readiness.
- Register a computer from Ready stock without counting it twice. Use the same Device record when you issue it, take it back, prepare it and issue it again.
- Issue equipment to Staff or Departments, record which accessories go with the Device during the assignment, record partial or damaged returns, and account for missing items. Use checked direct handovers when equipment moves between holders without returning to the storeroom.
- Where a correction is allowed, record what changed without overwriting the original movement or losing related history. The correction shows who made it.
- Review current balances, category/readiness charts, 30/90-day movement reporting and optional per-item **Low Stock** warnings based on Ready quantities.

![IT Assets Overview with the stock totals and movement tabs.](docs/development-handovers/evidence/v2.3.4-forms/it-assets-1440.png)

*Check how many units are ready to issue before committing stock to a request.*

[Stock intake](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Stock-Intake.md) · [Issue, return and write-off](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Issue-Return-and-Write-Off.md) · [Registration and reissue](docs/how-tos/features-and-instructions/v2.3.4/Device-Stock-Registration-and-Reissue.md) · [Accessories and handovers](docs/how-tos/features-and-instructions/v2.3.4/Associated-Equipment.md) · [Corrections](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Correct-Movement.md) · [Stock reporting](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Dashboard.md)

## Suppliers And Equipment Lifecycle

- **Suppliers And Purchasing:** maintain companies, categories, locations, contacts and work notes. Record Supplier Issues, updates and contact handovers. Explicitly link Suppliers to Devices and original receipts; supplied quantities describe original supply rather than current stock.
- **Equipment Lifecycle:** record purchase, first-service and warranty dates, planned replacement dates and configurable warnings/lifespans. When a first stock issue qualifies, it records the first date in service even if Equipment Lifecycle is switched off. Warnings help you plan; they do not purchase, retire or replace equipment automatically.

[Suppliers](docs/how-tos/features-and-instructions/v2.3.4/Supplier-Management.md) · [Supplier Issues](docs/how-tos/features-and-instructions/v2.3.4/Supplier-Issues-and-Purchasing.md) · [Supplier links](docs/how-tos/features-and-instructions/v2.3.4/Equipment-Supplier-Integration.md) · [Lifecycle](docs/how-tos/features-and-instructions/v2.3.4/Equipment-Lifecycle.md)

## Service Desk, Email And Reporting

- **Employee Support:** raise a **General IT Request** in **My Tickets**, even without equipment. Only the requester and authorised IT staff can see it. For equipment support, follow **My Tickets** or permitted **Department Tickets**; shared-ticket warnings explain who can see a reply before you write. Attach permitted files or reopen a returning problem.
- **IT Service Desk:** if you have Service Desk access, use the IT queue to create and assign tickets, set priority/category, add internal notes or employee-visible updates, pause, resolve and reopen work. Unread indicators are personal. Opening Updates marks only the requests and replies you were able to see as read.
- **Privacy And History:** what equipment employees hold and which Departments they belong to determine what they can see. Earlier conversations remain with authorised IT when equipment changes hands; a new holder does not inherit another person's conversation.
- **Activity Reporting:** distinguish live workload from tickets created, closures, reopenings, technician activity and average working-time resolution over a selected period. Administrators configure Working Hours, Excluded Dates, Ticket Categories and the installation time zone.
- **Email And Branding:** configure outgoing SMTP and an IT support mailbox; preview, test, save drafts and publish wording for seven Service Desk and three account/security email templates. Share a company name, colours, footer and optional logo. Saving a ticket does not depend on email arriving.

![My Tickets with a recorded request about a display losing its signal.](docs/how-tos/features-and-instructions/v2.3.4/screenshots/my-tickets-queue.png)

*Use the reference, subject and equipment together to identify a ticket.*

[Tickets and reporting](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Tickets.md) · [Service Desk administration](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Administration.md) · [Time zone](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Time-Zone.md) · [Email templates and branding](docs/how-tos/features-and-instructions/v2.3.4/Email-Templates-and-Company-Branding.md)

## History And Everyday Use

Administrators can open [Server Health](docs/how-tos/features-and-instructions/v2.3.4/Server-Health.md) in **Settings & Data** to check container resource use, available storage and the running version. Readings update every five seconds while the page is visible.

**Audit Trail** shows what changed, who made the change and the names in use at the time. You can see only the details your permissions allow. If authorised, you can export the history as JSON. Each record keeps its own timeline. Ticket conversations have their own History; an audit export is not a backup.

The responsive interface supports light/dark themes, independently scrolling desktop navigation, keyboard-accessible **DD/MM/YYYY** date controls and built-in help. Devices, IPAM, Network Racks, IT Assets, Suppliers and Equipment Lifecycle can be enabled independently; Staff and Departments remain core, permission-controlled sections.

[Audit Trail](docs/how-tos/features-and-instructions/v2.3.4/Audit-Trail.md) · [Navigation and dates](docs/how-tos/features-and-instructions/v2.3.4/README.md) · [Connected equipment example](docs/how-tos/features-and-instructions/v2.3.4/Connected-Equipment-Journey.md) · [Connected support example](docs/how-tos/features-and-instructions/v2.3.4/Connected-Service-Desk-Journey.md)

*These desktop screenshots show fictional records in the light theme. Available navigation and actions depend on enabled features and permissions.*

<a id="install-caffoot-lite-v22"></a>

<a id="install-caffoot-lite-v230"></a>

<a id="install-caffoot-lite-v231"></a>

<a id="install-caffoot-lite-v233"></a>

## Install Caffoot Lite v2.3.4

<a id="prepare-an-isolated-v22-review-instance"></a>

Use **Portainer**, **Docker Compose** or **Docker CLI (`docker run`)** to install from the same image tag, `ghcr.io/caffoot/caffoot-lite:v2.3.4`, after verifying the GitHub release and image availability. The [installation guide](INSTALLATION.md) explains the three methods and the shared time-zone, persistent storage, HTTPS and administrator setup. GitHub source archives are not needed. Developers can use the [separate source-build procedure](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#build-from-source-developers).

**Existing installations must keep their exact `/data` mapping, environment and secrets; never replace a working stack with an empty-volume example.** Use the [upgrade, backup and recovery guide](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md) for isolated rehearsals. Verify your own isolated upgrade and matching-image recovery before changing your live installation.

## Help Build Caffoot Lite

**Caffoot Lite is an open-source community project, and everyone is welcome to help.** You don't need to be a developer or have written code before.

You can contribute by reporting a bug, testing the application, improving a help guide, suggesting a useful feature, answering a question or sharing a clear example. Even pointing out something confusing is valuable.

- **[Suggest A Feature Or Future Improvement](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose)** — open one issue per idea. Check the [existing future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) first to see whether the idea has already been suggested.
- **[Report A Bug Or Ask A Question](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose)** — choose the relevant issue form and explain it in your own words.
- **[Improve The Documentation](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose)** — suggest clearer wording, screenshots or missing instructions, with no programming required.
- **[Explore Good First Issues](https://github.com/Caffoot/Caffoot-Lite/labels/good%20first%20issue)** and **[Help Wanted](https://github.com/Caffoot/Caffoot-Lite/labels/help%20wanted)** — find appropriately scoped tasks where community help would be useful.
- **[Community Participation Guide](docs/Community-Participation.md)** — find out what labels mean and how to get involved.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — the shared naming, documentation, plain-English code-comment and review standards for all contributors, including maintainers.

**Every idea and its decisions belong in its own GitHub issue**, not in a new comment on the future-ideas index. Steve sets priorities and decides what gets built. Suggesting an improvement is always welcome and never requires a technical specification. Please [report potential security vulnerabilities privately](SECURITY.md), not in public issues.

## Migrating Your Standalone Inventory

For legacy inventory migration, export a fresh JSON backup using **published Caffoot Lite v1.3.3**. Users of earlier standalone HTML editions must first upgrade to v1.3.3. After creating your administrator account, go to **Settings & Data → Data & Backups → Import v1.3.3 Inventory**, review the proposed replacement and confirm it. This is a **one-way migration**, not a routine database backup. It does not replace user accounts, MFA or permissions. The [v2.3.4 import instructions](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#import-legacy-inventory) also explain protected Device conflicts: a replacement cannot change or remove equipment with protected relationships.

## Where Your Data Is Stored

**New installations:** Docker manages a persistent `caffoot_data` volume, mounted at `/data` inside Caffoot Lite. Portainer and Compose normally prefix its name with the stack or project name; Docker CLI uses the exact volume name in the command. Check the actual mount before changing or backing up an installation.

**Existing installations:** Keep your original `/data` mapping when updating, whether it is a named volume or custom host directory. Switching to a different, empty volume does **not** migrate your existing database and can make the application appear empty.

**Optional custom location:** You may replace `caffoot_data:/data` with a host bind mount such as `/srv/caffoot-lite/data:/data`. Give the container access to that directory. On a standard rootful Docker host, the container uses user and group IDs `10001:10001`. Rootless Docker or user namespaces can use different IDs on the host. Follow [Choose Persistent Storage](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#choose-persistent-storage) before changing ownership or permissions.

## Backups And HTTPS

The application stores its database and HTTPS certificates in the Docker `/data` mount (`caffoot.sqlite3`, `tls/`, `account-email-secret.key` when present, and all other installation files). Keep this directory when restarting or recreating the container. Back it up with trusted **external** Docker/volume/file backup tools; stop the container first if you make a manual copy. Keep securely protected backups away from the host and verify that they can be restored. Use a complete Docker data backup for recovery, not an in-app JSON export. Inventory or Audit Trail JSON cannot recover accounts, MFA, tickets, attachments, branding, TLS or private email settings.

For direct HTTPS, verify and trust the application certificate before entering credentials. Configure reverse proxies for HTTPS upstream connections, trusted certificates and restricted exposure of the published Docker port. See the [v2.3.4 installation guide](INSTALLATION.md).

## Documentation

- [v2.3.4 user and administrator guides](docs/how-tos/features-and-instructions/v2.3.4/README.md)
- [v2.3.4 release notes](docs/historical/release-notes/Release-Notes-v2.3.4.md)
- [v2.3.3 guides](docs/how-tos/features-and-instructions/v2.3.3/README.md)
- [v2.3.2 guides](docs/how-tos/features-and-instructions/v2.3.2/README.md)
- [Published v2.3.1 guides](docs/how-tos/features-and-instructions/v2.3.1/README.md)
- [Published v2.2.2 guides](docs/how-tos/features-and-instructions/v2.2.2/README.md)
- [Releases and version history](https://github.com/Caffoot/Caffoot-Lite/releases)
- [Archived guides, installation examples and release records](docs/historical/README.md)
- [Contributing To Caffoot Lite — mandatory naming, UI and documentation standards](CONTRIBUTING.md)
- [Public roadmap](ROADMAP.md)
- [Ideas under consideration](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request)
- [Standalone v1.3.3 release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3)

**Version history:** [v2.0](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0) introduced the Docker/SQLite multi-user edition. [v2.0.1](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0.1) moved the Docker source to the repository root. v2.0.2 delivered a focused security correction. v2.0.3 updated the documentation, code-reference baseline and existing browser regression coverage without changing the supported inventory data format.

[v2.1](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.1) was published on 8 November 2026. [v2.2](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2) was published on 30 November 2026. If you are upgrading an existing installation, read the [upgrade and recovery guide](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits) for the supported procedures and testing limits. Verify your own data and isolated recovery before relying on a backup.
