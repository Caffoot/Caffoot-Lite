# Caffoot Lite v2.3.1 — IT Infrastructure Consolidation & General Improvements

See [Development Status](../../development-guide/Development-Status.md) for current evidence and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for verified availability.

## What's Changed

v2.3.1 consolidates the existing IT platform. Its scope includes reserved account names ([#307](https://github.com/Caffoot/Caffoot-Lite/issues/307)), Audit Trail coverage ([#339](https://github.com/Caffoot/Caffoot-Lite/issues/339)), General Improvements and mandatory website reconciliation ([#566](https://github.com/Caffoot/Caffoot-Lite/issues/566)) as a separate release step. The initial Sales & CRM delivery ([#432](https://github.com/Caffoot/Caffoot-Lite/issues/432)) [moves to v2.4.0, Milestone 03](https://github.com/Caffoot/Caffoot-Lite/issues/432#issuecomment-7549895198); it is not part of v2.3.1.

### Device Movements, Rack Elevations And Physical Network PoE

Steve approved the coordinated [#487](https://github.com/Caffoot/Caffoot-Lite/issues/487), [#562](https://github.com/Caffoot/Caffoot-Lite/issues/562) and [#571](https://github.com/Caffoot/Caffoot-Lite/issues/571) implementation under General Improvements. Device Details now shows authorised equipment movements in a separate five-column history table, retaining historical names and existing source order. Rack elevations grow with the viewport while preserving unit scale, placement safeguards and scrolling within the elevation when needed. Physical Switch, Layer 3 Switch, Router and Firewall record optional PoE output capability and a validated partial port count; Device Details derives counts where known. Virtual and unrelated Device types do not gain the new physical fields. The original generic dropdown/storage/RAID behaviour is retained. Unknown capability is not zero. Existing data, permissions, legacy import, recovery structure and schema 32 are preserved. See [assignment history](../../how-tos/features-and-instructions/v2.3.1/Device-Assignments-and-My-Equipment.md#read-current-assignments-and-history), [rack scrolling](../../how-tos/features-and-instructions/v2.3.1/Racks.md#find-a-rack-and-read-capacity) and [physical network ports and PoE](../../how-tos/features-and-instructions/v2.3.1/Devices.md#record-physical-network-ports-and-poe). See the [historical acceptance record](../development-handovers/v2.3.1.md) for the verification and its limits.

### Reserved Account Names

New usernames, including the first administrator, and new or changed display names reject 12 exact reserved names, regardless of capital letters or surrounding spaces. Longer personal names remain allowed. Existing usernames, unchanged legacy display names, permissions, sign-in, MFA, recovery and Audit Trail history are preserved. See the [rules and correction steps](../../how-tos/features-and-instructions/v2.3.1/Roles-Section-Permissions-and-MFA.md#reserved-account-names). Database schema 32 is unchanged.

### Audit Trail Account And Security Coverage

Records first setup, completed sign-ins and approved rejected credential proofs alongside existing account, role, permission and security changes. Public failures have a shared 100-observation budget per fixed UTC 15-minute period plus one suppression marker, with fixed descriptions and no raw submitted usernames, addresses or credentials in the audit entries. Recording Coverage reflects the implemented scope; missing historical results/actions remain Not recorded, and operation actors do not inflate people totals. Failed sign-in details distinguish the Unauthenticated actor from the account found by the normal lookup, even for an incorrect password; an explicitly unmatched lookup shows Unknown account without retaining raw submitted names. Older generic events are not relabelled. Existing navigation, permissions, historical records and schema 32 are preserved. See [Audit Trail](../../how-tos/features-and-instructions/v2.3.1/Audit-Trail.md).

### Device Editor Storage And Server Software

[#569](https://github.com/Caffoot/Caffoot-Lite/issues/569) separates the action buttons from nearby fields in [Additional Storage](../../how-tos/features-and-instructions/v2.3.1/Devices.md#record-boot-and-additional-storage) without changing stored data. [#570](https://github.com/Caffoot/Caffoot-Lite/issues/570) puts the three [server Software & Firmware panels](../../how-tos/features-and-instructions/v2.3.1/Devices.md#server-software-and-firmware) side by side when space allows, with fewer columns on smaller screens or when the OS panel is hidden. Add Software and Add Server Service open above the panels. **Add & Select** saves the catalogue entry; **Save Device** still saves the Device's selections. The Installed Software and Server Services catalogue managers now use consistent action-button styling.

### IPAM And Hardware Inventory

- Review affected addresses together when changing a documented DHCP pool. Confirm static exceptions and fixed DHCP reservations individually, or apply the same valid type to selected unconfirmed addresses without replacing earlier choices. A single reminder explains that the real DHCP server must exclude static exceptions from dynamic allocation. The Dashboard now shows the same five recorded address states and includes fixed DHCP reservations in utilisation. Caffoot Lite records these details without configuring your DHCP server ([#572](https://github.com/Caffoot/Caffoot-Lite/issues/572)).
- Record more accurate Ethernet port totals and type-specific hardware specifications. Place a tracked vertical PDU Device through its Device mounting form, or use **Add Vertical Accessory** directly on the rack side for a separate PDU or cable manager. A PDU accessory can record an optional outlet count. Neither route uses central rack units ([#573](https://github.com/Caffoot/Caffoot-Lite/issues/573)).

### Equipment Identification, Record History And Profile Photographs

- IT Asset tickets show the recorded asset name and category where available. Staff assigned-equipment lists show the category recorded when the item was issued ([#502](https://github.com/Caffoot/Caffoot-Lite/issues/502)).
- Audit Trail **History By Record** is easier to scan on desktop and narrow screens, without changing recorded events ([#474](https://github.com/Caffoot/Caffoot-Lite/issues/474)).
- Current profile photographs appear in authorised Staff Members and Service Desk views, including beside the actual authors in a ticket conversation. Names remain visible, with initials when a photograph is unavailable or the Staff Member has left ([#473](https://github.com/Caffoot/Caffoot-Lite/issues/473)).

## Installation And Documentation

Caffoot Lite is distributed as a Docker container image. The source code archives automatically provided by GitHub are not required for installation. Confirm both the GitHub release and image availability for your architecture before using the [Portainer, Docker Compose or Docker CLI instructions](../../how-tos/features-and-instructions/v2.3.1/Installation.md). Refer to the [user and administrator guides](../../how-tos/features-and-instructions/v2.3.1/README.md) for day-to-day use.

Keep your exact `/data` mount, settings and matching image. Take a complete stopped backup and rehearse recovery in isolation before upgrading. See [upgrade, backup and recovery](../../how-tos/features-and-instructions/v2.3.1/Legacy-Import-and-Docker-Upgrade.md).

## Verification And Known Limitations

Steve accepted the scoped application checks, user documentation and offline website. The [historical acceptance record](../development-handovers/v2.3.1.md) links the exact checkpoints and verification. It distinguishes the private ARM64/Safari checks and Docker Compose lifecycle from the separate publication and live website checks.

Steve agreed to reuse the earlier manual recovery evidence, supported by the v2.3.1 upgrade and automated recovery checks. A fresh stopped-volume restore, off-host backup verification and a separate check of session invalidation on this version were not recorded. Verify your own upgrade and matching-image recovery in isolation before changing a live installation.

Check GitHub Releases and confirm that the public image is available for your architecture before using the installation examples. The acceptance record does not attest to the published image digest or platform availability, or to deployment and live analytics.
