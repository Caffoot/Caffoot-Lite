# Caffoot Lite v2.3.3 — Bug Fixes And Corrections

This release contains bug fixes and corrections only. No new features are included.

## Bug Fixes And Non-Conformity Corrections

- **IC001:** Corrected the database reference to distinguish the supported schema 37 from the separate application release marker.
- **IC002:** Added the completed preparation checks, their evidence and outstanding checks to the v2.3.3 test record.
- **IC008:** The Documentation Centre now starts with sign-in and authenticator troubleshooting, keeps normal password recovery separate and explains when last-resort administrator recovery applies.
- **IC009:** The Staff API reference now describes the existing refresh of Department deletion eligibility before opening the editor.
- **IC011:** The worked Switch example now points to the Hardware and Software & Firmware tabs rather than a heading that is not shown.
- **IC012:** Both Devices guide instructions now use the exact **Mark As Uninstalled** action name.

## Install Or Upgrade

Use [Portainer, Docker Compose or Docker CLI](../../how-tos/features-and-instructions/v2.3.3/Installation.md). Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and image availability for your host architecture before installing. Existing installations should follow [Upgrade, Backup And Recovery](../../how-tos/features-and-instructions/v2.3.3/Legacy-Import-and-Docker-Upgrade.md) and preserve their exact data mount.

## Database And Recovery

This version uses database schema 37. Keep a stopped backup of the complete installation and its matching image. Verify restore and upgrade using separate storage before changing the live installation. A standalone inventory export is not a Docker backup.

## Guides And Earlier Releases

See the [v2.3.3 user and administrator guides](../../how-tos/features-and-instructions/v2.3.3/README.md) and the [v2.3.2 release notes](Release-Notes-v2.3.2.md). The [roadmap](../../../ROADMAP.md) lists proposed work separately from released changes.
