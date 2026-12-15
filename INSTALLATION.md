# Caffoot Lite v2.3.2 — Docker / SQLite Installation

Before installing or upgrading, confirm that both the [v2.3.2 release on GitHub](https://github.com/Caffoot/Caffoot-Lite/releases) and its Docker image for your host architecture are available. If either is unavailable, keep your existing installation or use the [published v2.3.1 installation guide](docs/how-tos/features-and-instructions/v2.3.1/Installation.md).

- **New installation:** choose [Portainer](docs/how-tos/features-and-instructions/v2.3.2/Installation.md#portainer), [Docker Compose](docs/how-tos/features-and-instructions/v2.3.2/Installation.md#docker-compose) or [Docker CLI (`docker run`)](docs/how-tos/features-and-instructions/v2.3.2/Installation.md#docker-cli). All three use the same Docker image and share the storage, trusted HTTPS, first-administrator and backup instructions. GitHub source archives are not needed.
- **Existing installation:** use the [upgrade, backup and recovery guide](docs/how-tos/features-and-instructions/v2.3.2/Legacy-Import-and-Docker-Upgrade.md). Keep your original `/data` mapping, a complete stopped backup, the matching image, and private settings. Verify recovery in isolation before changing a live installation.
- **Time zone:** change `TZ: "Europe/London"` in your stack or Compose file, or change `TZ=Europe/London` in the Docker CLI command, if your organisation works in a different IANA time zone. See [Service Desk Time Zone](docs/how-tos/features-and-instructions/v2.3.2/Service-Desk-Time-Zone.md).

**Developers:** [Build from source](docs/how-tos/features-and-instructions/v2.3.2/Installation.md#build-from-source-developers) using the separate, existing source-build procedure.

## Earlier Installation Guides

- [Published v2.3.1 installation](docs/how-tos/features-and-instructions/v2.3.1/Installation.md)

- [Published v2.3.0 installation](docs/how-tos/features-and-instructions/v2.3.0/Installation.md)

- [Published v2.2.2 installation](docs/how-tos/features-and-instructions/v2.2.2/Installation.md)

- [Published v2.2.1 installation](docs/historical/installation/INSTALLATION-v2.2.1.md)
- [Published v2.2 installation](docs/historical/installation/INSTALLATION-v2.2.md)
- [Published v2.1 installation](docs/historical/installation/INSTALLATION-v2.1.md)
- [Archived v2.1 guides](docs/historical/features-and-instructions/v2.1/README.md)

## Earlier Section Links

<a id="caffoot-lite-v231--docker--sqlite-installation"></a>

<a id="caffoot-lite-v222--docker--sqlite-installation"></a>

<a id="caffoot-lite-v230--docker--sqlite-installation"></a>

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

For the original instructions, use the [archived v2.2.1 guide](docs/historical/installation/INSTALLATION-v2.2.1.md). For the current procedure, use the [v2.3.2 installation guide](docs/how-tos/features-and-instructions/v2.3.2/Installation.md).
