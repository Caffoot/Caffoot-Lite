<a id="install-caffoot-lite-v221"></a>

<a id="install-caffoot-lite-v222-in-an-isolated-environment"></a>

# Install Caffoot Lite v2.3.4

<a id="install-an-isolated-v22-review-instance"></a>

Install a new copy of Caffoot Lite v2.3.4 with **Portainer**, **Docker Compose** or **Docker CLI**. Choose one method. All three use the same Docker image. Confirm v2.3.4 is listed on [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and the image is available for your host before using the examples. Otherwise use the [v2.3.3 installation guide](../v2.3.3/Installation.md). GitHub source archives are not needed. A container is the running application; an image is the packaged application it starts from. A Docker volume or bind mount holds persistent data outside that replaceable container. If you point the container at empty storage, it starts a new installation. It does not copy an existing one.

Already running Caffoot Lite? Use the [upgrade and recovery guide](Legacy-Import-and-Docker-Upgrade.md) instead of a new-install example. For a new installation, check the prerequisites and persistent storage before choosing [Portainer](#portainer), [Docker Compose](#docker-compose) or [Docker CLI](#docker-cli). The examples use the same image and share the HTTPS, first-administrator and backup steps.

## Decide Which Procedure Applies

| Your Situation | Start Here |
| --- | --- |
| New v2.3.4 installation | Choose one method below. Use a new container, a free host port and new empty storage. |
| Existing Docker installation with data you want to retain | Identify its image and actual `/data` first; use [upgrade, backup and recovery](Legacy-Import-and-Docker-Upgrade.md). Never paste a new-install example over its settings. |
| Published standalone v1.3.3 HTML inventory | Prepare the destination first, then use [one-way legacy import](Legacy-Import-and-Docker-Upgrade.md#import-legacy-inventory). Its JSON is not a Docker installation backup. |

Before upgrading an existing installation, keep a complete stopped backup and the matching Docker image. With authorisation, rehearse the upgrade and restore on isolated storage before changing the live system. See [Version And Recovery Limits](Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits) for the paths tested and their limits.

## Prerequisites And Preparation

1. If you do not manage the Docker host, ask its administrator to arrange access and agree the installation first. Choose the HTTPS address you will open in your browser and a free port on the host. Use a Portainer Docker Standalone environment, or a Docker host with Docker Engine. The Compose method also requires the **Docker Compose plugin**. Host administrator/Docker permissions can expose the installation's secrets; limit them appropriately.
2. Before deploying, check that the image and its exact source revision match the release and that the image supports your host’s processor type, such as AMD64 or ARM64. A successful build does not show that the application has started.
3. Allow space for the image or source build, the growing SQLite database, ticket attachments, profile and branding images, and complete protected backups. No universal minimum disk/RAM requirement is specified. Check free capacity for the intended workload and retention; the 100 MB attachment allowance is per ticket, not an installation storage cap.
4. Choose a distinct project/stack, container identity, host endpoint and data mount. Keep production and other installations inaccessible to an isolated test stack. Copied data may contain active accounts, private files and SMTP settings: isolate it and use controlled mail destinations before exercising notifications. Never reuse a production mount for an isolated test.
5. Keep the existing repository YAML unchanged. Make your installation-specific copy or Portainer editor configuration privately. Protect saved environment/configuration and backups. Do not put passwords, mail credentials or private certificates in Git, tickets or screenshots.
6. Check your organisation's time zone before starting. The examples set `TZ` to `Europe/London` for the UK. If your organisation is elsewhere, change it directly in the example to your local IANA time zone (for example `Europe/Paris` or `America/New_York`). Use a named time zone, not a fixed clock offset. [Time zone configuration and warnings](Service-Desk-Time-Zone.md)

## Understand The Examples

<a id="understand-the-draft-examples"></a>

The examples use `ghcr.io/caffoot/caffoot-lite:v2.3.4`. Before deploying, verify the host architecture and image identity against the [GitHub release](https://github.com/Caffoot/Caffoot-Lite/releases). Check the actual image revision, architecture and mount on the container after deployment; a tag alone is not proof of identity.

For direct access, change `192.168.1.100` in both address settings to your Docker host’s reachable IP address. If you need a different host port, change `8443` in the browser URL, `CAFFOOT_PORT` and the host side of the mapping together. Keep the container port at `8080`. For a reverse proxy, follow the address and HTTPS guidance below instead. The examples publish on Docker host interfaces: use the host’s Docker-aware firewall or network controls to restrict reachability, including to the intended administrator only during first setup.

### Environment And Ports

For fictional Aster Services, a direct test address might be `https://192.0.2.40:8446`. Documentation-range addresses below are illustrations; replace them with reachable addresses for your host.

| Setting | Meaning And Checks |
| --- | --- |
| `CAFFOOT_WEB_ADDRESS` | Exact HTTPS browser origin, such as `https://192.0.2.40:8446`. No path, trailing slash, credentials, query or fragment. For a reverse proxy, use its external HTTPS origin. This also supplies the trusted origin used for protected requests and links; do not derive it from arbitrary forwarding headers. |
| `CAFFOOT_SERVER_ADDRESS` | Hostname/IP used to establish the application's TLS identity, without a scheme or port. For direct access, align it with the host part of the browser URL. The TLS source accepts comma-separated identities if genuinely needed. Existing stored certificates are not silently regenerated when it changes. |
| `CAFFOOT_PORT` | Published **host** port, numeric 1–65535. Match it to the left (host) side of `ports`. For direct access, it must also match the port in the browser URL. Behind a reverse proxy, use the public HTTPS origin for `CAFFOOT_WEB_ADDRESS` and the Docker host port for the proxy’s upstream connection. The internal listener stays on 8080. |
| `ports` | Host-to-container mapping. For the example: `8446:8080`; preserve the container side **8080**. The supplied examples publish on Docker host interfaces; restrict reachability using the intended network/firewall. |
| `TZ` | The support calendar's installation-wide IANA zone, e.g. `Europe/London` for a UK team or the correct zone elsewhere. It has no silent UTC/browser fallback for Service Desk metrics. |
| `/data` mapping | Persist the actual named volume or bind directory. Preserve it exactly for existing installations. Docker may prefix a named volume with the project/stack name. |

The image defaults to `/data/caffoot.sqlite3` and `/data/tls`. Advanced `CAFFOOT_DB_PATH` or `CAFFOOT_TLS_DIR` overrides change what storage must be persisted and backed up; the supplied examples do not need them. Do not relocate those paths casually. The default listener binds inside the container on `0.0.0.0:8080`.

## Choose Persistent Storage

1. For a new standard instance, keep a named volume mounted at `/data`. Portainer and Compose normally prefix the YAML name with the stack or project name (for example, `caffoot-install_caffoot_data`). Docker CLI uses the exact name in `--volume` (here, `caffoot_data`) without a prefix. These are different volumes. Docker can create a missing volume or reuse one that already exists; check the intended name is unused before starting a new installation. Record the actual mount from the container inspection.
2. For a deliberately chosen bind mount, use a new host directory, for example `/srv/caffoot-review/data:/data`, and prepare its access for container UID/GID **10001:10001**. On a standard rootful host, an administrator can prepare a new directory with `sudo install -d -m 0750 -o 10001 -g 10001 /srv/caffoot-review/data`. Rootless Docker/user namespaces may map host IDs differently; verify ownership as seen inside the container rather than applying guessed IDs to existing data.
3. Keep the complete mount: SQLite stores accounts/MFA/permissions, inventory, Staff and equipment assignments, and tickets with their messages and attachments, templates and branding. TLS files, optional private SMTP settings and the account-email proof key also persist as files. See [complete backup contents](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation).
4. Before changing an existing container, record its mount and preserve that exact storage. A renamed project, new volume or extra enclosing directory can make an old installation appear empty. Never remove a volume or use `docker compose down -v` as an update or repair step.

## Install The Published Image

Use one method only. These are alternatives, not successive steps. Both the container name and host port must be free. Portainer and Docker Compose use the explicit `container_name` from the example: changing only the stack or project name does not change that name. For a separate test installation, edit the example's container name and host port and use separate empty storage. Never point a test installation at live data.

### Portainer

<a id="method-1-portainer-stack-editor"></a>

<a id="method-1--portainer-stack-editor"></a>

1. In your Docker Standalone environment, choose **Stacks → Add stack → Web editor**. Give the new stack an unused name.
2. Paste the complete YAML below. Edit the example addresses, port and time zone as described above. Keep credentials out of the stack text.
3. Select **Deploy the stack**. In Portainer, open the container and check its actual image, `/data` mount and health. Then continue to [HTTPS verification](#verify-https-identity-before-setup).

Use the [v2.3.4 Portainer YAML](portainer-v2.3.4.yaml). The same YAML also works with Docker Compose.

```yaml
# IMPORTANT — CHANGE THE EXAMPLE IP ADDRESSES BEFORE DEPLOYING.
# Replace 192.168.1.100 in CAFFOOT_WEB_ADDRESS and
# CAFFOOT_SERVER_ADDRESS with your own Docker server's IP address.
# These addresses are examples only, not installation defaults.
# Match CAFFOOT_PORT to the host side of ports. For direct access, also
# match the browser URL port. For a proxy, use its public HTTPS origin.

# Caffoot Lite v2.3.4. Verify public image availability and architecture before deploying.
# Change the example server IP address and port to suit your installation.
# New installations use a Docker-managed named volume for persistent data.
# IMPORTANT: Existing installations must keep their current /data mount.
services:
  caffoot-lite:
    image: ghcr.io/caffoot/caffoot-lite:v2.3.4
    container_name: caffoot-lite
    restart: unless-stopped
    environment:
      # Change this to your local time zone. Europe/London is a UK example.
      TZ: "Europe/London"
      CAFFOOT_WEB_ADDRESS: "https://192.168.1.100:8443"
      CAFFOOT_SERVER_ADDRESS: "192.168.1.100"
      CAFFOOT_PORT: "8443"
    ports:
      - "8443:8080"
    volumes:
      - caffoot_data:/data
    healthcheck:
      test: ["CMD", "python", "-c", "import ssl,urllib.request; urllib.request.urlopen('https://127.0.0.1:8080/health',context=ssl._create_unverified_context(),timeout=3)"]
      interval: 30s
      timeout: 5s
      retries: 3

volumes:
  caffoot_data:
```

### Docker Compose

1. In a new folder on your Docker host, save the [complete YAML above](#portainer) as `compose.yaml`. Edit its example addresses, port and time zone.
2. From that folder, run the commands below. Use an unused project name; if you change `caffoot-install`, use the same replacement in every command.

```sh
docker compose -p caffoot-install config --quiet &&
docker compose -p caffoot-install pull &&
docker compose -p caffoot-install up -d --no-build &&
docker compose -p caffoot-install ps
```

If a command fails, stop and check the error. Use `docker compose -p caffoot-install logs --tail=50 caffoot-lite` for recent startup messages. Keep logs private. Check the actual image and mount, then continue to [HTTPS verification](#verify-https-identity-before-setup).

### Docker CLI

1. On your Docker host, use a POSIX shell (such as Bash). Check `docker ps -a` and `docker volume ls`: use a new container name and an unused volume name for a new installation. If you change the container name, also use it in the checks below.
2. Edit the example addresses, port and time zone as above, then run:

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

3. Use `docker ps --filter name=caffoot-lite` to check health, and `docker logs --tail=50 caffoot-lite` for recent startup messages. Check the actual image and mount before [verifying HTTPS](#verify-https-identity-before-setup). If startup fails, keep the volume and follow the troubleshooting guidance below.

## Verify HTTPS Identity Before Setup

1. Open the configured HTTPS browser address only after confirming it is the intended container/host. The server creates a self-signed certificate/key once under `/data/tls` and reuses them. A browser warning is expected for an untrusted self-signed issuer; do not enter credentials until the identity is independently verified and trust established.
2. From trusted administration on the Docker host, use the actual container name if different. In Portainer you can instead open a console in the intended container and run just the `openssl` part:

   ```sh
   docker exec caffoot-lite openssl x509 -in /data/tls/server.crt -noout -fingerprint -sha256 -subject -dates -ext subjectAltName
   ```

3. For a direct connection, compare the SHA-256 fingerprint of the certificate presented at the browser address with the certificate checked on the trusted host. Check that the certificate names the hostname or IP address you used. Do not enter credentials if the identity cannot be verified. Keep `server.key` private. The generated certificate is not automatically publicly trusted or automatically renewed; plan controlled rotation before expiry and update client/proxy trust.
4. If the identity has changed unexpectedly, stop and verify mount/image/host before trusting it. Changing `CAFFOOT_SERVER_ADDRESS` does not silently replace the stored certificate. An incomplete certificate/key pair is a startup error, not permission to delete the whole volume.
5. For an authorised reverse proxy, verify the certificate presented by the proxy at the public HTTPS address before entering credentials. Separately verify that the proxy trusts the intended Caffoot Lite upstream certificate and connects to that server using HTTPS. The source server serves HTTPS; this guide establishes no plain-HTTP upstream or automatic certificate-service procedure.

The container health check requests `https://127.0.0.1:8080/health` without checking certificate trust. It only tells you that the service responds inside the container. Separately, open the application in a browser and check the certificate, sign-in and saved records.

## Choosing The First Username

Choose a new username for the first administrator. Exact names such as `admin`, `root` and `system` are reserved, including capital-letter and surrounding-space variants. Use a personal choice such as `aster.admin`. **This name is reserved. Please choose another.** means no administrator was created by that submission: correct Username and continue. Existing administrators keep their saved usernames and can resume setup normally. See the [complete reserved-name rules](Roles-Section-Permissions-and-MFA.md#reserved-account-names).

![Create Your Administrator showing a red reserved-name error just below the focused Username field.](../v2.3.3/screenshots/setup-username-validation.png)

*Choose a different username. The error remains beside Username while the name is reserved.*

## Create The Initial Administrator And First Sign-In

A new installation has no default administrator password and no public registration. During setup, restrict access to the application so only the intended administrator can create the first account. Outgoing email is not required for initial administration.

1. Open the verified HTTPS address for your installation. On a new installation, choose **Get Started**, then **Create Your Administrator**. Enter your chosen **Username**, **Password** and **Confirm Password**. For a fictional example use `aster.admin`, with a unique secret stored securely rather than a published example password.
2. Choose **Continue To Authenticator Setup**. Correct any field error, including mismatched confirmation, before continuing. **Back** returns to the welcome step before the account is created. If you already created the account, resume enrolment instead of creating another.
3. On **Secure Your Account**, scan the private QR code with your authenticator. If needed use **Can't Scan? Show Setup Key**. Enter the current six-digit **Authenticator Code** and choose **Confirm MFA Setup**. Keep the QR code, setup key and authenticator codes private. An invalid code leaves setup incomplete; check the selected account and device clock before trying again.
4. At **You're All Set!**, choose **Continue To Sign In**. Enter **Username** and **Password**, then **Sign In**. The enrolled account sees **Verify Your Identity**: enter **Authenticator Code** and choose **Verify & Sign In**.
5. If setup was interrupted, use **Finish Administrator Setup → Continue Enrolment** with the original credentials. Do not clear the database to restart enrolment. Unexpected first-run setup on an existing installation is a reason to stop and check the mount.
6. After sign-in and the [initial feature choice](#choose-your-features), use **My Account** to review personal/security settings and verify an email address when SMTP is configured. A successful SMTP test does not verify the account’s address or make it eligible for password recovery. Later promotion of another administrator has its own verified-email/MFA/no-pending-password-change requirements; the first administrator can enrol MFA without first verifying an email address. Reserved usernames are still rejected during initial setup. [Accounts and MFA](Roles-Section-Permissions-and-MFA.md)
7. An administrator reviews **Settings & Data → Optional Features**, granting section access separately, and checks **Settings & Data → Service Desk → Working Hours**. Look for **Installation Time Zone** under **Weekly Schedule Preview**. See the guides for choosing features and setting up employee access to equipment. Some optional sections may be off. [Initial workflow index](README.md)

### Choose Your Features

On the first administrator sign-in to a new installation, **Welcome / Choose Your Features** on the Dashboard starts with all six optional features off. Choose what your organisation needs now, or leave them all off, and select **Save & Continue**. **Your Workspace** then shows the core areas you can use without inventory: Staff Members, Departments and Service Desk. To change your choices later, use **Settings & Data → Optional Features**. Existing installations keep their choices and skip first-run onboarding. See [Optional Features](Optional-Features-and-Link-To-IPAM.md#first-run-onboarding).

If you need to read the saved choices again before continuing, choose **Reload Saved Choices** beside **Save & Continue**. A successful reload replaces the choices you were reviewing with the saved ones; it does not enable or disable a feature. If the read fails, check your connection and try again.

## Confirm Startup And Persistence

1. Confirm the intended container is running/healthy and read its relevant logs for migration, origin, TLS or storage errors. A healthy container is responding locally. Check browser access and saved data separately.
2. Sign in through trusted HTTPS and check the expected installation: existing accounts/data for an upgrade/recovery, or the new setup for a new installation. Open representative permitted records and verify feature choices and the applied time zone. On a new installation, use the [Audit Trail](Audit-Trail.md#credential-recording-and-privacy-limits), where available, to distinguish first-administrator creation and authenticator confirmation from the first completed sign-in.
3. As part of separately authorised installation verification, recreate/restart using the **same** mount and settings, then check sign-in, HTTPS fingerprint and records remain. Recreating is not a backup. Do not run deletion or recovery rehearsals merely because this guide lists verification steps.
4. Retain image identity, configuration and a protected complete off-host backup/recovery plan. [Backup, recovery and matching-image rollback](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation)

Recording a [management network in IPAM](IPAM.md#worked-example-record-a-management-network) is optional and done after setup. It does not configure the Docker host's network, HTTPS address or port. Use the host and browser settings above independently of the inventory you record.

## Back Up And Maintain Your Installation

Once Caffoot Lite is working, use the following guides with the actual container, image and data storage that you just configured:

- [Back Up Caffoot Lite](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation) — protect the complete installation, whether you use a named volume or your own folder.
- [Restore Caffoot Lite](Legacy-Import-and-Docker-Upgrade.md#restore-a-complete-installation) — restore the complete archive into a new empty storage location using the matching image and saved settings.
- [Recover Administrator Access](Roles-Section-Permissions-and-MFA.md#recover-administrator-access) — use the existing host-only recovery command if the sole administrator cannot sign in.

Keep a protected copy of your backup and deployment settings outside the Docker host, and verify recovery in a separate installation before relying on it.

## Troubleshoot Without Discarding Data

| Symptom | Checks And Safe Response |
| --- | --- |
| Image missing, pull denied or wrong architecture | Confirm the selected Docker host, publication, image access, exact revision and architecture. Stop rather than substitute an unverified image. |
| Build cannot verify package-server TLS | Check the approved trusted CA/BuildKit-secret configuration with the environment administrator. Keep TLS verification enabled, then retry the build once the trust configuration is correct. |
| Container does not start | Read the targeted logs and validate actual web origin, numeric host port, server identity, mount permissions and database compatibility. A failure later in startup does not prove that the database was left unchanged. Preserve that copy and use matching-image recovery if needed. |
| Address unreachable or host port occupied | Check reachable host/DNS, matching URL and left port mapping, firewall and another container using that port. Keep internal 8080; do not stop unrelated services or change an existing mount to fix networking. |
| Browser certificate warning/mismatch | Compare independent trusted fingerprint, SAN, date/expiry and actual host/mount. Establish trust deliberately. Do not bypass an unexplained warning or delete persistent identity. |
| Permission denied writing data/private file | Check `10001:10001` inside the container, rootless mappings, layout and restrictive file modes; do not make credential files world-readable. |
| Empty setup appears for an existing installation | Stop, inspect actual mount/project/volume name and archive layout. Do not create a replacement administrator on the wrong empty volume. |
| Service Desk time warning | Set the correct valid IANA `TZ` in the actual service configuration and recreate with the same storage/settings. Metrics may remain incomplete for unknown historical periods; ticket operations continue. |
| Sign-in/MFA fails | Confirm the intended installation and account. If a valid password is followed by a rejected code, use the [authenticator time checks](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected). Do not rush to reset the account or edit the database. |
| Storage is full | Stop new writes as appropriate, preserve current files, and arrange capacity/backup with the host administrator. Do not delete database, ticket bytes or TLS material to make room. |

## Build From Source (Developers)

<a id="method-2-docker-compose-source-build"></a>

The commands below describe an authorised build and installation. Configuration validation alone does not build or start the application.

<a id="method-2--docker-compose-source-build"></a>

The [Compose example](compose-v2.3.4.yaml) builds from the authorised source checkout. Its `build.context: ../../../..` resolves from the guide directory to the repository root, using the root Dockerfile. It requires web/server environment values, defaults the published port to 8080 and uses `${CAFFOOT_DATA_PATH:-caffoot_data}:/data`. Do not move this file to another directory and assume its relative build context still resolves correctly. Use the explicit file path from the repository root as shown below, or deliberately correct a private copy's context to the verified source root.

The root `compose.yaml` is also a source-build configuration. It passes the operator's `TZ` through without a default; if unset, the application retains its missing-zone warning and incomplete Service Desk metrics. Set it explicitly for a usable support calendar.

Use a separate isolated instance when testing a source build or upgrade; do not reuse production storage.

1. Use a clean checkout at the exact separately authorised v2.3.4 source revision and record `git rev-parse HEAD`. Keep local changes/other branches safe. Confirm that the Dockerfile and example build context identify this checkout. Never label an unverified working tree as an exact source revision.
2. In the shell from that repository root, provide the values for your isolated instance. Example only:

   ```sh
   export CAFFOOT_WEB_ADDRESS='https://192.0.2.40:8446'
   export CAFFOOT_SERVER_ADDRESS='192.0.2.40'
   export CAFFOOT_PORT='8446'
   ```

3. Put your private configuration copy beside the original example file, using a distinct filename, so `../../../..` still resolves to the same source root; if storing it elsewhere, explicitly set its build context to the absolute verified source root. Edit the `TZ: "Europe/London"` line in your private YAML copy if your organisation uses a different time zone. A private `.env` file can supply the address and port values instead; use an explicit `--env-file /path/to/private.env` consistently if it is outside Compose's normal environment-file location. Keep it outside Git and protect it as installation configuration. Retain the intended `/data` mapping. Use a distinct project consistently; for illustration, commands below use `aster-review`. In every command replace `/path/to/private-installation.yaml` with the absolute path to that edited private copy.
4. Validate the configuration without starting services:

   ```sh
   docker compose -p aster-review -f /path/to/private-installation.yaml config --quiet
   ```

   Check the private configuration's correct build context before running the commands. Do not print expanded configuration containing secrets into public records.

5. Build from the verified clean source, supplying its actual full SHA as the build argument (replace `VERIFIED_FULL_SHA`):

   ```sh
   docker compose -p aster-review -f /path/to/private-installation.yaml build --build-arg CAFFOOT_SOURCE_REVISION=VERIFIED_FULL_SHA
   docker compose -p aster-review -f /path/to/private-installation.yaml up -d
   ```

   The label records what the builder supplies; verify it against the source and actual resulting image. The example file itself sets no revision build argument. If a private build proxy needs an extra trusted CA, the Dockerfile supports the existing BuildKit secret `proxy_ca`; follow the approved environment's trusted-build configuration. Do not disable certificate verification or invent a different source/image as a workaround.

6. With the same file/project options, use `docker compose ps` and `docker compose logs --follow caffoot-lite` to check startup, and inspect the actual image architecture/revision and `/data` mount. Keep logs private. Press **Ctrl+C** to stop viewing logs. This leaves the container and its data in place.

The Dockerfile uses Python 3.12 Alpine with OpenSSL and IANA tzdata, packages the backend/setup/interface and required local assets, and runs as `10001:10001`. Its source revision label defaults to `development` unless supplied. Build-context ignore files and explicit COPY paths are packaging controls; they do not certify an arbitrary private checkout contains no secrets.

[Time Zone](Service-Desk-Time-Zone.md) · [Service Desk Administration](Service-Desk-Administration.md) · [Legacy Import, Upgrade And Recovery](Legacy-Import-and-Docker-Upgrade.md) · [User Guides](README.md)

<a id="install-caffoot-lite-v22"></a>
