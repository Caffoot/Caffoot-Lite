# Caffoot Lite v2.3.1 — Release Notes

See [Development Status](../../development-guide/Development-Status.md) for current evidence and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for verified availability.

## What's Changed

The agreed scope is Sales and Customer foundations: Customers, multiple customer locations, Contacts, Opportunities, Sales Activities, Customer Quotations and an actionable Sales Pipeline dashboard ([#432](https://github.com/Caffoot/Caffoot-Lite/issues/432)). It also includes the agreed work tracked in [#307](https://github.com/Caffoot/Caffoot-Lite/issues/307) and [#339](https://github.com/Caffoot/Caffoot-Lite/issues/339), and the public website reconciliation in [#566](https://github.com/Caffoot/Caffoot-Lite/issues/566). This is scope, not a record of delivered changes.

Steve approved scheduling [#487](https://github.com/Caffoot/Caffoot-Lite/issues/487) (Device Assigned To movement history table) and [#562](https://github.com/Caffoot/Caffoot-Lite/issues/562) (vertical space in Network Rack elevations) under General Improvements for v2.3.1. Both remain in Milestone 02. Steve also scheduled [#569](https://github.com/Caffoot/Caffoot-Lite/issues/569) (Device storage form spacing) and [#570](https://github.com/Caffoot/Caffoot-Lite/issues/570) (Device Software & Firmware layout and software/service entry) under v2.3.1 General Improvements. This is scheduling only; the precise design and implementation of each item require separate approval.

### Reserved Account Names

New usernames, including the first administrator, and new or changed display names reject 12 exact reserved names, regardless of capital letters or surrounding spaces. Longer personal names remain allowed. Existing usernames, unchanged legacy display names, permissions, sign-in, MFA, recovery and Audit Trail history are preserved. See the [rules and correction steps](../../how-tos/features-and-instructions/v2.3.1/Roles-Section-Permissions-and-MFA.md#reserved-account-names). Database schema 32 is unchanged.

### Audit Trail Account And Security Coverage

Records first setup, completed sign-ins and approved rejected credential proofs alongside existing account, role, permission and security changes. Public failures have a shared 100-observation budget per fixed UTC 15-minute period plus one suppression marker, with fixed descriptions and no raw submitted usernames, addresses or credentials in the audit entries. Recording Coverage reflects the implemented scope; missing historical results/actions remain Not recorded, and operation actors do not inflate people totals. Failed sign-in details distinguish the Unauthenticated actor from the account found by the normal lookup, even for an incorrect password; an explicitly unmatched lookup shows Unknown account without retaining raw submitted names. Older generic events are not relabelled. Existing navigation, permissions, historical records and schema 32 are preserved. See [Audit Trail](../../how-tos/features-and-instructions/v2.3.1/Audit-Trail.md).

### Device Editor Storage And Server Software

Storage actions have consistent separation from their fields and neighbouring configurations. Server Software & Firmware uses three columns on wide desktops, two on intermediate windows and one on mobile, with a full-width inline software/service quick-add editor. Existing catalogue persistence, separate Device save, validation, permissions and storage data remain unchanged. See [Server Software And Firmware](../../how-tos/features-and-instructions/v2.3.1/Devices.md#server-software-and-firmware).

## Installation And Documentation

Caffoot Lite is distributed as a Docker container image. The source code archives automatically provided by GitHub are not required for installation. Confirm both the GitHub release and image availability for your architecture before using the [Portainer, Docker Compose or Docker CLI instructions](../../how-tos/features-and-instructions/v2.3.1/Installation.md). Refer to the [user and administrator guides](../../how-tos/features-and-instructions/v2.3.1/README.md) for day-to-day use.

Keep your exact `/data` mount, settings and matching image. Take a complete stopped backup and rehearse recovery in isolation before upgrading. See [upgrade, backup and recovery](../../how-tos/features-and-instructions/v2.3.1/Legacy-Import-and-Docker-Upgrade.md).

## Verification And Known Limitations

Record only the exact source revision, image and platform evidence, accepted functional and accessibility results, tested upgrade and recovery paths and any remaining limitations after verification. Previous releases' results do not establish v2.3.1 acceptance.
