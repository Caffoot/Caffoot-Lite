# Caffoot Lite v2.3.2 — Advanced Networking & Inventory

See [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability. Confirm that both the release and the Docker image for your architecture are available before installing or upgrading.

[What changed](#whats-changed) · [Installation and upgrading](#installation-and-documentation) · [What has and hasn’t been verified](#verification-and-known-limitations)

## What's Changed

Caffoot Lite makes it easier to record networks and equipment, organise your inventory and handle everyday IT requests. You can record multiple IP addresses and virtual drives, group networks, duplicate devices and save personal inventory views.

The [application simplicity improvements (#576)](https://github.com/Caffoot/Caffoot-Lite/issues/576) clarify everyday screens, including Dashboard reports, Departments, Network Racks and the Device form. Subnet creation opens directly for a network; IP Address Blocks have a dedicated creation action. Existing record types, placement rules and equipment-ticket access requirements are retained.

On narrow screens, tabs wrap as needed in the Device editor, Device Details, the selected Network Rack view, My Account and Manage Permissions. Service Desk Ticket Details keeps its single row with evenly sized touch targets. These responsive tab changes retain the desktop tab arrangements. Ordinary Add and Edit Subnet use the wider desktop form; compact IPAM dialogs keep their own widths.

The approved consolidated IPAM improvements provide **Add Subnet**, **Add Multiple Subnets** and **Organise Networks**. Optional Network Groups organise disjoint ranges independently of CIDR IP Address Blocks. New networks explicitly distinguish **Gateway Configured**, **No Gateway** and **Not Yet Known**, with uncertainty explained beside recorded availability. Gateway changes review effective DHCP eligibility and retain real address records. Device Networking groups the optional block filter, Subnet and read-only VLAN together and shows interface and WAN configuration only when applicable. Field-level errors retain entered values without duplicate notifications. Remaining approved catalogue, Dashboard, Device, account and legacy-backup clarification text is corrected; historical events are preserved.

Schema **33** adds an initially empty Network Groups collection without rewriting existing networks or adopting them. See [IPAM instructions](../../how-tos/features-and-instructions/v2.3.2/IPAM.md) and [database compatibility](../../technical-details/Database.md#network-organisation-and-gateway-compatibility--v232). The legacy v1.3.3 importer remains one-way and discloses groups removed by a confirmed replacement; it is not a schema-33 backup format.

On a new installation, **Choose Your Features** lets the first administrator choose any of the six optional features, or none. The Dashboard still offers the core workspace with inventory features off. A rejected save retains the selected features when saved choices are unchanged. Upgrades keep existing choices and skip onboarding.

Staff can raise **General IT Requests** from **My Tickets** without recording equipment. Service Desk editors can raise them on behalf of active Staff. The original requester's access is separate from Department and equipment access, and internal IT notes stay private.

Network Interface and DHCP/DNS row actions wrap with consistent spacing. Virtual Drive captions use the ordinary Device field style. Bulk IPAM review shows **Apply 1 Change** for one eligible change and keeps the zero-change action disabled. A saved honeypot designation is reported as saved even if inventory cannot refresh; reload before attempting another change. A stale equipment ticket link no longer allows submission until another authorised item is deliberately selected, while General IT Request remains available.

- Devices retain the simple Primary IP workflow. Add more addresses directly or assign them to a recorded interface. For managed IPv4 you can select an available address or enter one manually. Routers and Firewalls open WAN entry directly from Networking ([#231](https://github.com/Caffoot/Caffoot-Lite/issues/231)).
- Virtual Machines can record several drives alongside vCPU and RAM on General. Device Details shows those resources in Overview, and existing single-capacity records are preserved ([#574](https://github.com/Caffoot/Caffoot-Lite/issues/574)).
- Record new Port Groups under Hardware on a Switch, Layer 3 Switch, Router or Firewall, without entering or moving an IP address. Previously recorded groups on other Device types are retained for review or correction. Record individual cards and ports under Hardware without adding an address. Networking holds address assignment, DHCP, Honeypot Designation and WAN records. VMs offer numbered adapter choices for counts from 1 to 100 and validated number entry above 100. Existing counts are not capped; historical interfaces stay separate.
- IPAM lists recorded IPv6 addresses, documents DHCP pools and existing DHCP and DNS services in one expandable section and can mark a recorded address as a honeypot without changing its address status ([#319](https://github.com/Caffoot/Caffoot-Lite/issues/319)).

Schema **34** adds the optional Mobile Working location without moving existing equipment. Schema **35** records onboarding completion and adds general ticket identity while preserving existing tickets, conversations, attachments and history. Schema **36** stores active networking records separately from historical inventory data.

Inventory Completeness adds a distinct **Needs Attention** count and contextual reasons in the existing Data Quality, filtered inventory and Device Details views ([#291](https://github.com/Caffoot/Caffoot-Lite/issues/291)). It respects inherited locations and current permissions, excludes retired Devices and keeps optional details optional. It does not change validation or saved operational statuses.

Multiple Device Duplication adds an explicit 1–50-row review and atomic creation, with batch-only identity checks, fresh child records and safe retry receipts ([#289](https://github.com/Caffoot/Caffoot-Lite/issues/289)). VM rows require a deliberate power-status choice; physical copies begin Active. Choose Single Device or Multiple Devices directly from Duplicate. Single Device retains its existing editor. Multiple rack-mounted copies offer only available Start U positions and keep atomic collision checks. Both copy paths allow new ordinary IP addresses alongside optional named interfaces. The multiple-copy form groups identity, placement and networking, and offers available IPv4 choices for the ordinary Primary IP without claiming an address before save. Copies keep independent Hardware Port Groups without copying live addresses or inventing interfaces. Current specialist firmware fields, NAS storage specifications and Tape Drive counts are retained. Explicit stale-source reload preserves compatible network drafts and identifies incompatible inputs for review before final confirmation. Shared additive schema **37** adds account-owned duplication receipts and the storage for personal inventory views, without rewriting earlier migrations.

Personal Saved Inventory Views adds account-specific named filter/sort choices, explicit update/save-as-new and personal management ([#241](https://github.com/Caffoot/Caffoot-Lite/issues/241)). Current data and permissions are checked before restoration; unavailable dependencies retain their filters and return no matches. A retired Device's rack reference does not block an otherwise valid completeness view. All Devices is reserved. Read-only Device users can save preferences without gaining edit access. Conflicted or uncertain selection and management changes require an authoritative reload before another explicit write, retaining current filters and safe name drafts.

See the [approved roadmap](../../../ROADMAP.md#provisional-milestone-02-release-plan) for future scope. [Portable JSON Export & Import (#346)](https://github.com/Caffoot/Caffoot-Lite/issues/346) is a separate future increment, without an assigned release version. Deferred network configuration import (#558) is not part of this release.

The Device editor keeps IP addresses together, with their own subnet and interface context. **Organise Networks** summarises recorded services, the rack drag preview shows one position label, and **Network Insights** shows height and a details action alongside each rack’s capacity. **Service Desk Settings** and **Email Templates** use the same outlined secondary tabs. Long Device Address selections stay within their DHCP or DNS Server fields. Clean Start restores the default **General Question** category without changing the original default category identifiers. **Device Type** filters are listed by their displayed names, and **Add IP Address** focuses **Subnet** when available or **IP Address** otherwise.

## Installation And Documentation

Caffoot Lite is distributed as a Docker container image; GitHub's automatically generated source archives are not needed for installation. Confirm the release and image are available for your architecture before using the [Portainer, Docker Compose or Docker CLI instructions](../../how-tos/features-and-instructions/v2.3.2/Installation.md). See the [user and administrator guides](../../how-tos/features-and-instructions/v2.3.2/README.md).

Keep the existing `/data` mount, complete stopped backup, matching image and private settings. Follow the [upgrade, backup and recovery guide](../../how-tos/features-and-instructions/v2.3.2/Legacy-Import-and-Docker-Upgrade.md) and verify recovery in isolation before upgrading.

## Verification And Known Limitations

The [historical acceptance record](../development-handovers/v2.3.2.md) links the verified application, immutable guides and offline website. It distinguishes scoped private ARM64 and browser acceptance from publication and live website verification.

The schema 37 Compose check verified persistence after restart and recreation. A separate full matching-image stopped-volume restore and rollback rehearsal was not performed. This does not change the backup and recovery instructions: check your own backup and matching-image recovery in isolation before changing a live installation.
