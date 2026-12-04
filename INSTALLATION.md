# Caffoot Lite v2.2.2 — Docker / SQLite Installation

**v2.2.2 is unreleased.** This page points to isolated review instructions. It is not a production installation or upgrade guide.

- **New isolated review installation:** follow the [v2.2.2 installation guide](docs/how-tos/features-and-instructions/v2.2.2/Installation.md), which covers the private Portainer image, approved source-build Compose, trusted HTTPS and first-administrator setup.
- **Existing installation:** use the [upgrade, backup and recovery guide](docs/how-tos/features-and-instructions/v2.2.2/Legacy-Import-and-Docker-Upgrade.md) for planning only. Keep your original `/data` mapping, a complete stopped backup, the matching image, and private settings. Verify recovery in isolation before changing a live installation.
- **Time zone:** change `TZ: "Europe/London"` directly in your private stack or Compose file if your organisation works in a different IANA time zone. See [Service Desk Time Zone](docs/how-tos/features-and-instructions/v2.2.2/Service-Desk-Time-Zone.md).

## Published Installation Guides

- [Published v2.2.1 installation](docs/historical/installation/INSTALLATION-v2.2.1.md)
- [Published v2.2 installation](docs/historical/installation/INSTALLATION-v2.2.md)
- [Published v2.1 installation](docs/historical/installation/INSTALLATION-v2.1.md)
- [Archived v2.1 guides](docs/historical/features-and-instructions/v2.1/README.md)

## Earlier Section Links

These links retain the section addresses from the previous root guide.

<a id="caffoot-lite-v22--docker--sqlite-installation"></a>
<a id="upgrade-backup-and-recovery"></a>
<a id="before-using-the-v22-image"></a>
<a id="install-an-isolated-v22-review-instance"></a>
<a id="understand-the-draft-examples"></a>
<a id="method-1--portainer-stack-editor"></a>
<a id="method-2--docker-compose-source-build"></a>
<a id="install-caffoot-lite-v22"></a>
<a id="caffoot-lite-v221--docker--sqlite-installation"></a>
<a id="decide-which-procedure-applies"></a>
<a id="prerequisites-and-preparation"></a>
<a id="understand-the-examples"></a>
<a id="environment-and-ports"></a>
<a id="choose-persistent-storage"></a>
<a id="method-1-portainer-stack-editor"></a>
<a id="method-2-docker-compose-source-build"></a>
<a id="verify-https-identity-before-setup"></a>
<a id="create-the-initial-administrator-and-first-sign-in"></a>
<a id="confirm-startup-and-persistence"></a>
<a id="troubleshoot-without-discarding-data"></a>

For the original instructions, use the [archived v2.2.1 guide](docs/historical/installation/INSTALLATION-v2.2.1.md). For the candidate procedure, use the [v2.2.2 installation guide](docs/how-tos/features-and-instructions/v2.2.2/Installation.md).
