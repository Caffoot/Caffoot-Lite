# Caffoot Lite v2.3.4

<a id="caffoot-lite-v233"></a>

<a id="caffoot-lite-v22"></a>

## Everyday IT Management, Simplified.

**Caffoot Lite is free, open-source IT management software for small businesses with up to 50 employees and home labs.**

Keep track of your devices, network addresses, racks, equipment assignments, stock and IT support tickets in one place. Caffoot Lite runs on your own Docker host, with a shared SQLite database, so you manage your installation and its data without needing a hosted service.

Choose the features you need. Accounts are managed by your administrator, with HTTPS, multi-factor authentication (MFA) and permissions that control what each person can see and change. There is no public account registration.

*Simplicity in everything. Your infrastructure. Your users. Your data.*

[Visit The Website](https://caffoot.co.uk) · [Installation Guide](INSTALLATION.md) · [User And Administrator Guides](docs/how-tos/features-and-instructions/v2.3.4/README.md) · [Release Notes](docs/historical/release-notes/Release-Notes-v2.3.4.md) · [Roadmap](ROADMAP.md)

> Before installing or upgrading, check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and confirm that the matching Docker image is available for your host's processor architecture. Use the guide for the version you have installed.

## Infrastructure In One Place

- **Devices:** record and find physical equipment and virtual machines, their hardware, software, locations and relationships.
- **IP Address Management (IPAM):** organise subnets, IPv4 address allocations, reservations and VLANs. You can also record basic IPv4 or IPv6 addresses on devices without IPAM.
- **Network Racks:** record equipment placement, accessories, shelves and available rack space. Download rack elevations as PDF.
- **Topology:** follow recorded network cables, power connections, VLAN membership and dependencies. View and download diagrams or connection lists. Caffoot Lite documents your infrastructure; it does not discover, configure or monitor it.

![Device Inventory with Studio selected shows one of six devices, Core-Switch-01, at 10.0.10.2.](docs/how-tos/features-and-instructions/v2.3.4/screenshots/studio-switch-inventory.png)

*Filter Device Inventory by location to find the Studio switch and check its IP address and serial number at a glance.*

![Overall Topology shows the office network and power connections. Hypervisor-01 relies on Storage-01 and hosts App-VM-01 and Mail-VM.](docs/how-tos/features-and-instructions/v2.3.4/screenshots/topology-office-overall.png)

*Overall Topology maps the connections you record. Before restarting Hypervisor-01, you can see which virtual machines depend on it.*

[Devices](docs/how-tos/features-and-instructions/v2.3.4/Devices.md) · [IPAM](docs/how-tos/features-and-instructions/v2.3.4/IPAM.md) · [Network Racks](docs/how-tos/features-and-instructions/v2.3.4/Racks.md) · [Topology](docs/how-tos/features-and-instructions/v2.3.4/Devices.md#read-and-share-the-diagram)

## People, Accounts And Equipment Access

Keep staff and department records, assign equipment to individuals or share eligible devices across departments. Staff can use **My Equipment** to see the equipment assigned to them or shared with their department, without gaining access to the wider IT inventory or other people's private records.

Administrators manage sign-in accounts, roles, permissions and MFA. A staff record does not need a sign-in account.

[Staff Members](docs/how-tos/features-and-instructions/v2.3.4/Staff-Members.md) · [Departments](docs/how-tos/features-and-instructions/v2.3.4/Departments-and-Shared-Equipment.md) · [Accounts, Roles And MFA](docs/how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md) · [Assignments And My Equipment](docs/how-tos/features-and-instructions/v2.3.4/Device-Assignments-and-My-Equipment.md)

## Stock, Custody And Reuse

Use optional **IT Assets** to receive stock, check readiness, issue equipment, record returns and prepare equipment for reuse. Keep a single Device record throughout its working life, track associated accessories and correct recording mistakes without erasing the original history.

[Receive Stock](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Stock-Intake.md) · [Issue, Return And Write Off](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Issue-Return-and-Write-Off.md) · [Registration And Reissue](docs/how-tos/features-and-instructions/v2.3.4/Device-Stock-Registration-and-Reissue.md) · [Accessories And Handovers](docs/how-tos/features-and-instructions/v2.3.4/Associated-Equipment.md) · [Correct Movement](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Correct-Movement.md) · [Stock Reporting](docs/how-tos/features-and-instructions/v2.3.4/IT-Assets-Dashboard.md)

## Suppliers And Equipment Lifecycle

Keep supplier details, contacts and issues together, and link suppliers to equipment and deliveries. Record purchase, service, warranty and planned replacement dates. Lifecycle warnings help you plan; they do not buy, retire or replace equipment automatically.

[Suppliers](docs/how-tos/features-and-instructions/v2.3.4/Supplier-Management.md) · [Supplier Issues](docs/how-tos/features-and-instructions/v2.3.4/Supplier-Issues-and-Purchasing.md) · [Supplier Links](docs/how-tos/features-and-instructions/v2.3.4/Equipment-Supplier-Integration.md) · [Equipment Lifecycle](docs/how-tos/features-and-instructions/v2.3.4/Equipment-Lifecycle.md)

## Service Desk, Email And Reporting

Employees can report equipment problems or raise general IT requests. Technicians can manage tickets, add private notes or share updates, and report on workload and resolution times. Ticket access respects permissions and protects previous holders' conversations when equipment changes hands. Configure optional email notifications and company branding.

[Tickets And Reporting](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Tickets.md) · [Service Desk Administration](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Administration.md) · [Time Zone](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Time-Zone.md) · [Email Templates And Branding](docs/how-tos/features-and-instructions/v2.3.4/Email-Templates-and-Company-Branding.md)

## History And Everyday Use

The **Audit Trail** helps you see who changed a record and when, within your permissions. Administrators can check **Server Health** for processor use, system memory visible to the installation, available container readings, storage and the running version. Caffoot Lite supports light and dark themes, keyboard navigation and built-in help.

Enable or disable optional features to suit your installation. Switching a feature off retains its data and permissions.

[Audit Trail](docs/how-tos/features-and-instructions/v2.3.4/Audit-Trail.md) · [Server Health](docs/how-tos/features-and-instructions/v2.3.4/Server-Health.md) · [Optional Features](docs/how-tos/features-and-instructions/v2.3.4/Optional-Features-and-Link-To-IPAM.md) · [Navigation And Dates](docs/how-tos/features-and-instructions/v2.3.4/README.md)

<a id="install-caffoot-lite-v22"></a>

<a id="install-caffoot-lite-v230"></a>

<a id="install-caffoot-lite-v231"></a>

<a id="install-caffoot-lite-v233"></a>

## Install Caffoot Lite v2.3.4

<a id="prepare-an-isolated-v22-review-instance"></a>

Install using **Portainer**, **Docker Compose** or **Docker CLI (`docker run`)**. All three use the same image, `ghcr.io/caffoot/caffoot-lite:v2.3.4`. Verify the release and matching image first. The [installation guide](INSTALLATION.md) covers preparation, persistent storage, HTTPS and your first administrator account. You do not need to download the source code. Developers can [build from source](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#build-from-source-developers).

**Already installed?** Keep your exact `/data` mapping, environment and secrets. Never replace a working installation with an empty-volume example. Make a complete stopped backup and verify isolated upgrade and matching-image recovery before changing your live installation. Follow the [upgrade, backup and recovery guide](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md).

## Where Your Data Is Stored

Caffoot Lite keeps its database and installation files in the persistent Docker `/data` mount. New installations use a named Docker volume by default. Existing installations must keep their original mount. Changing to a different, empty volume does not migrate your data.

If you prefer a host directory, follow [Choose Persistent Storage](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#choose-persistent-storage) before changing its location or permissions.

## Backups And HTTPS

Use trusted external backup tools to protect the complete data mount, including the database, TLS certificates and private settings. Stop the container before making a manual copy. Keep protected backups away from the host and test restoration with the matching image. An inventory or Audit Trail JSON export is not a complete backup.

Verify and trust the HTTPS certificate before entering credentials. If using a reverse proxy, follow the [installation guide](INSTALLATION.md) for HTTPS upstream connections, certificate trust and restricting access to the published port.

## Migrating Your Standalone Inventory

To migrate an older standalone installation, first export a fresh JSON backup from [published v1.3.3](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3). Earlier standalone editions must upgrade to v1.3.3 first. This is a one-way inventory migration, not a routine database backup or an account migration. Follow the [import instructions](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#import-legacy-inventory) to review the replacement and its protected Device relationships before confirming.

## Documentation

- [v2.3.4 user and administrator guides](docs/how-tos/features-and-instructions/v2.3.4/README.md)
- [v2.3.4 release notes](docs/historical/release-notes/Release-Notes-v2.3.4.md)
- [Worked equipment example](docs/how-tos/features-and-instructions/v2.3.4/Connected-Equipment-Journey.md) and [worked support ticket example](docs/how-tos/features-and-instructions/v2.3.4/Connected-Service-Desk-Journey.md)
- [v2.3.3 guides](docs/how-tos/features-and-instructions/v2.3.3/README.md) and [release notes](docs/historical/release-notes/Release-Notes-v2.3.3.md)
- [v2.3.2 guides](docs/how-tos/features-and-instructions/v2.3.2/README.md), [v2.3.1 guides](docs/how-tos/features-and-instructions/v2.3.1/README.md) and [v2.2.2 guides](docs/how-tos/features-and-instructions/v2.2.2/README.md)
- [All releases and version history](https://github.com/Caffoot/Caffoot-Lite/releases) and [archived guides and installation examples](docs/historical/README.md)

Historical releases: [v2.0](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0), [v2.0.1](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0.1), [v2.1](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.1) and [v2.2](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2). Check the [version and recovery limits](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits) before upgrading.

## Help Build Caffoot Lite

You do not need to write code to help. Report a problem, suggest an improvement, make a guide clearer or share your experience.

- [Report a bug, ask a question or suggest a feature](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose). Check [existing ideas](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) first and open one issue per idea.
- [Find good first issues](https://github.com/Caffoot/Caffoot-Lite/labels/good%20first%20issue) or [issues where help is wanted](https://github.com/Caffoot/Caffoot-Lite/labels/help%20wanted).
- Read the [Community Participation Guide](docs/Community-Participation.md), [Contribution Guide](CONTRIBUTING.md) and [Product Direction](CONTRIBUTING.md#who-is-caffoot-lite-for).

Please [report potential security vulnerabilities privately](SECURITY.md). Caffoot Lite is distributed under its [open-source licence](LICENSE).
