# Caffoot Lite v2.3.0 — Release Notes

v2.3.0 focuses on simplifying infrastructure records and improving consistency. Database schema 32 is unchanged. Before installing, confirm availability and platform information on [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases). The development evidence below does not establish publication or registry availability.

## Shared Code And Interface Consistency

[#521](https://github.com/Caffoot/Caffoot-Lite/issues/521) consolidates duplicate HTML escaping and live JSON request validation while retaining route-specific messages and keeping legacy import validation separate. Common CSS now supplies repeated styles for navigation, footers, headings and other shared controls, and internal names are clearer. The existing application architecture, approved layouts and permissions are retained. This is a maintenance change, not a rewrite or a performance claim.

## Devices, Stock And Racks

- Physical Device forms use clearer types and mounting choices. The built-in **Desktop** label is now **Workstation PC**, and the former **Desktop** mounting displays as **Free Standing**. Existing records are not automatically relabelled or converted in storage. Historical mounting values and existing rack shelf relationships are preserved.
- [Physical hosts and virtual machines](../../how-tos/features-and-instructions/v2.3.0/Devices.md#record-a-virtual-machine) record explicit host and power status. Resolve each guest before removing or retiring its host. Caffoot Lite does not operate the hypervisor.
- Devices and Racks share Location Areas. Supported physical Devices can record optional boot and additional storage, including a boot reference to an existing ZFS pool. Stored sizes are inventory records, not calculated capacities.
- [Rack placement](../../how-tos/features-and-instructions/v2.3.0/Racks.md#change-a-rack-placement) requires you to choose another Start U when the previous position no longer fits. The application does not silently move equipment to another position. Rack accessory validation now gives a concise prompt instead of listing every Start U choice in the notification. A cancelled, blocked or rejected Device deletion leaves its Details window open; only a successful deletion closes it.

## IPAM

- The [#312 walkthrough](../../how-tos/features-and-instructions/v2.3.0/IPAM.md#worked-example-rename-and-group-an-imported-subnet) shows how to organise imported subnets in named IP Address Blocks without deleting or recreating them. The controls already existed; #312 did not change application behaviour.
- Use the Active Subnet summary and labelled address states to read the recorded network. Document [DHCP pools](../../how-tos/features-and-instructions/v2.3.0/IPAM.md#document-a-dhcp-pool) and [DHCP-assigned Devices](../../how-tos/features-and-instructions/v2.3.0/Devices.md#record-a-dhcp-assigned-device) without assigning individual static addresses to those Devices. This does not operate a DHCP server or discover active leases. Only the approved DHCP pool portion of [#319](https://github.com/Caffoot/Caffoot-Lite/issues/319) is included alongside [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535); broader DNS/DHCP server documentation and honeypot design remain provisional for v2.3.2.
- A cancelled or blocked deletion keeps the originating IPAM editor open. A stale subnet, VLAN or allocation review is rejected; reopen it against the current saved data before retrying.

## Installation, Backup And Recovery

Caffoot Lite is distributed as a Docker container image. GitHub’s automatically generated source archives are not required for installation. Use the [installation guide](../../how-tos/features-and-instructions/v2.3.0/Installation.md) for Portainer, Docker Compose or Docker CLI, and the [user and administrator guides](../../how-tos/features-and-instructions/v2.3.0/README.md) for day-to-day use. Change the `Europe/London` example to your organisation’s IANA time zone if needed.

Keep your exact `/data` mount, settings and matching image. Take a complete stopped backup and rehearse recovery in isolation before upgrading. Never run an older image against data written by a newer version, even with the same schema number. After changing application release, sign in again and complete MFA where required; a same-release restart does not itself end sessions. See [upgrade and recovery](../../how-tos/features-and-instructions/v2.3.0/Legacy-Import-and-Docker-Upgrade.md).

## Verification And Known Limits

- The [scoped colour contrast reference](../../technical-details/Accessibility-Contrast-Verification.md) records 18 targeted rendered correction groups. The dormant Planned treatment was checked by calculation only. Limited fixture, browser and mobile coverage and unresolved wider audit results remain; this is not full WCAG compliance.
- The [owner’s ARM64/Safari acceptance decision](https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7521211428) records native acceptance, same-release session retention, stopped-volume backup and recovery, and a restored v2.2.1 copy upgraded to v2.3.0 with sign-in required. Additional manual session revocation on the restored older database, off-host backup verification and other recovery checks were not completed. A differing Rack notification in temporary recovery was not diagnosed. Accepted limitations are not passes.
- See [Development Status](../../development-guide/Development-Status.md#v230-development-shared-code-reuse) for scoped development checks. The earlier direct-HTTPS Edge attachment confirmation ([#534](https://github.com/Caffoot/Caffoot-Lite/issues/534)) is not claimed here. Final publication, platform and runtime evidence must come from the released images.
