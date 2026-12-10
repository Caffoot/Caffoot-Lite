# Caffoot Lite v2.3.2 — Advanced Networking & Inventory

See [Development Status](../../development-guide/Development-Status.md) for development progress and verification, and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability.

## What's Changed

See the [approved roadmap](../../../ROADMAP.md#provisional-milestone-02-release-plan) for planned scope. Record completed changes and their verified user impact here as they are accepted. Roadmap entries are not release claims.

The approved first [simplicity corrections (#576)](https://github.com/Caffoot/Caffoot-Lite/issues/576) remove obsolete development wording from Dashboard reports, Departments, Network Racks and the Device form. New subnet entry offers the two available types, Subnet / Network and IP Address Block. Existing record types and placement rules are retained. When no eligible equipment is available for a new Service Desk ticket, a short explanation and **Close** replace the unusable form. Ticket access and equipment association requirements are unchanged.

## Installation And Documentation

Caffoot Lite is distributed as a Docker container image; GitHub's automatically generated source archives are not needed for installation. Confirm the release and image are available for your architecture before using the [Portainer, Docker Compose or Docker CLI instructions](../../how-tos/features-and-instructions/v2.3.2/Installation.md). See the [user and administrator guides](../../how-tos/features-and-instructions/v2.3.2/README.md).

Keep the existing `/data` mount, complete stopped backup, matching image and private settings. Follow the [upgrade, backup and recovery guide](../../how-tos/features-and-instructions/v2.3.2/Legacy-Import-and-Docker-Upgrade.md) and verify recovery in isolation before upgrading.

## Verification And Known Limitations

[Development Status](../../development-guide/Development-Status.md) records the available evidence and its limits. Earlier verification remains tied to its original release and does not establish v2.3.2 acceptance or publication.
