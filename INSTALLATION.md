# Caffoot Lite v2.3.4 — Docker / SQLite Installation

Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for v2.3.4 and confirm that the matching Docker image is available for your host’s processor architecture before installing or upgrading. If v2.3.4 is not available, use the guide that matches your version in [Earlier Installation Guides](#earlier-installation-guides).

- **New installation:** choose [Portainer](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#portainer), [Docker Compose](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#docker-compose) or [Docker CLI (`docker run`)](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#docker-cli). All three use the same Docker image. Follow the same steps for storage, trusted HTTPS, your first administrator and backups. GitHub source archives are not needed.
- **Existing installation:** use the [upgrade, backup and recovery guide](docs/how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md). Keep the original `/data` mapping, the matching image and your private settings. Make a complete backup while the application is stopped, then verify you can recover it using separate storage before you change the live installation.
- **Sign-in:** if a valid password is followed by a rejected authenticator code, use the [authenticator time checks](docs/how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected) before resetting credentials or attempting recovery.
- **Time zone:** change `TZ: "Europe/London"` in your stack or Compose file, or change `TZ=Europe/London` in the Docker CLI command, if your organisation works in a different IANA time zone. See [Service Desk Time Zone](docs/how-tos/features-and-instructions/v2.3.4/Service-Desk-Time-Zone.md).

**Developers:** [Build from source](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#build-from-source-developers) using the separate, existing source-build procedure.

Before starting a new installation, check the [Docker prerequisites](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#prerequisites-and-preparation), [example addresses and ports](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#environment-and-ports), and [persistent storage](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#choose-persistent-storage). A second installation needs its own container name, host port and storage. A different stack or project name does not change the explicit container name in the YAML.

## Install With Portainer

Use the complete [Portainer stack](portainer-v2.3.4.yaml). In your Docker Standalone environment, create an unused stack, paste the YAML into **Web editor**, set your host addresses, port and time zone, and select **Deploy the stack**. Keep credentials out of the stack text.

## Install With Docker Compose

For an image-based installation, save the same [complete public YAML](portainer-v2.3.4.yaml) as `compose.yaml` in a separate installation folder. Do not use the repository's source-build `compose.yaml` for this method. Set your host addresses, port and time zone, then run these commands with an unused project name:

```sh
docker compose -p caffoot-install config --quiet &&
docker compose -p caffoot-install pull &&
docker compose -p caffoot-install up -d --no-build &&
docker compose -p caffoot-install ps
```

## Install With Docker CLI

Set your host addresses, port and time zone. Use an unused container and volume name for a new installation:

```sh
docker run -d \
  --name caffoot-lite \
  --restart unless-stopped \
  --env TZ=Europe/London \
  --env CAFFOOT_WEB_ADDRESS=https://192.168.1.100:8443 \
  --env CAFFOOT_SERVER_ADDRESS=192.168.1.100 \
  --env CAFFOOT_PORT=8443 \
  --publish 8443:8080 \
  --volume caffoot_data:/data \
  --health-cmd "python -c \"import ssl,urllib.request; urllib.request.urlopen('https://127.0.0.1:8080/health',context=ssl._create_unverified_context(),timeout=3)\"" \
  --health-interval 30s \
  --health-timeout 5s \
  --health-retries 3 \
  ghcr.io/caffoot/caffoot-lite:v2.3.4
```

After any of the three methods, confirm the container is running the expected image, is healthy and is using the intended storage. [Verify HTTPS identity](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#verify-https-identity-before-setup) before setting up the first administrator. Then [create the first administrator and enrol an authenticator](docs/how-tos/features-and-instructions/v2.3.4/Installation.md#create-the-initial-administrator-and-first-sign-in). The full guide explains how to check that your data persists and where to find backup instructions.

## Earlier Installation Guides

- [v2.3.3 installation](docs/how-tos/features-and-instructions/v2.3.3/Installation.md)
- [v2.3.2 installation](docs/how-tos/features-and-instructions/v2.3.2/Installation.md)
- [Published v2.3.1 installation](docs/how-tos/features-and-instructions/v2.3.1/Installation.md)
- [Published v2.3.0 installation](docs/how-tos/features-and-instructions/v2.3.0/Installation.md)
- [Published v2.2.2 installation](docs/how-tos/features-and-instructions/v2.2.2/Installation.md)
- [Published v2.2.1 installation](docs/historical/installation/INSTALLATION-v2.2.1.md)
- [Published v2.2 installation](docs/historical/installation/INSTALLATION-v2.2.md)
- [Published v2.1 installation](docs/historical/installation/INSTALLATION-v2.1.md)
- [Archived v2.1 guides](docs/historical/features-and-instructions/v2.1/README.md)

## Earlier Section Links

<a id="caffoot-lite-v233--docker--sqlite-installation"></a>

<a id="caffoot-lite-v232--docker--sqlite-installation"></a>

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

For the original instructions, use the [archived v2.2.1 guide](docs/historical/installation/INSTALLATION-v2.2.1.md). For the current procedure, use the [v2.3.4 installation guide](docs/how-tos/features-and-instructions/v2.3.4/Installation.md).
