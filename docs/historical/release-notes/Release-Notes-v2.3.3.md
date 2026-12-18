# Caffoot Lite v2.3.3 — Connected Infrastructure

## Install Or Upgrade

Use [Portainer, Docker Compose or Docker CLI](../../how-tos/features-and-instructions/v2.3.3/Installation.md). Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and image availability for your host architecture before installing. Existing installations should follow [Upgrade, Backup And Recovery](../../how-tos/features-and-instructions/v2.3.3/Legacy-Import-and-Docker-Upgrade.md) and preserve their exact data mount.

## Connected Infrastructure

- Document network ports, cables, patch panels and wall sockets. Record VLANs independently in IPAM and record tagged and untagged port membership separately.
- Document infrastructure dependencies and conventional power feeds without duplicating VM hosting or recording PoE twice. Inspect authorised PDU, UPS and injector connections through the existing equipment views.
- Open [Topology And Connection Lists](../../how-tos/features-and-instructions/v2.3.3/Topology.md) to view documented relationships. Select a Device box to open **Device Details**. Rack accessory boxes show information only. Download editable Draw.io diagrams, direct PDFs and Connection List PDF, CSV and TXT reports. The diagrams show documented records, not live status.
- Use the existing Device editor for IP Cameras and Network Video Recorders. Download Rack diagrams directly as PDFs.

## Database And Recovery

This version uses [database schema 39](../../technical-details/Database.md#physical-port-identities--schema-39). Keep a stopped backup of the complete installation and its matching image. Verify restore and upgrade using separate storage before changing the live installation. A standalone inventory export is not a Docker backup.

## Guides And Earlier Releases

See the [v2.3.3 user and administrator guides](../../how-tos/features-and-instructions/v2.3.3/README.md) and the [v2.3.2 release notes](Release-Notes-v2.3.2.md). The [roadmap](../../../ROADMAP.md) lists proposed work separately from released changes.
