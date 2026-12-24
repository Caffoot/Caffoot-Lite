# Set The Service Desk Time Zone

The Service Desk uses one installation time zone for working hours, excluded dates and reporting dates. A named time zone follows local clock changes automatically. Ticket creation, updates and the live queue remain available while the time zone needs attention.

Check the prerequisites below, then follow the method you already use to run Caffoot Lite. Choose [Portainer](#update-a-portainer-stack), [Docker Compose](#update-a-docker-compose-installation) or [Docker CLI](#update-a-docker-cli-installation). Afterwards, [check the result](#check-the-result).

## Before You Start

- You need permission to update the existing Portainer stack, Compose project or Docker CLI container. You also need a Caffoot Lite administrator account to verify the setting in the app.
- Find the name for your organisation in the [IANA Time Zone Database](https://www.iana.org/time-zones). Ask whoever manages your server if you are unsure of the right zone. `Europe/London` is an example for the UK. Choose the zone where your support calendar operates.
- Use [Installation](Installation.md) for a new isolated test instance. For existing data, record the original matching image/configuration and protect a complete stopped backup before changes that need recovery. Do not replace an existing stack with a new-install template.
- Identify the current Portainer stack, Compose project or Docker CLI container, and its existing mount at `/data`. In a standard installation, SQLite and its account records are stored in that mount. If you set a custom database or certificate location, identify and retain those paths and their storage too. See [persistent storage settings](Installation.md#choose-persistent-storage). Keep the same project, storage, image or build source, HTTPS address, server address, ports and network settings when changing the time zone.

## Update A Portainer Stack

1. In Portainer, open **Stacks** and select your existing Caffoot Lite stack.
2. Open **Editor** and find the Caffoot Lite service beneath `services`. Inside its existing `environment` mapping, add or replace the `TZ` entry at the same indentation as the other environment entries. This line is a **UK example only**.

   ```yaml
   TZ: "Europe/London"
   ```

3. Check that there is one `TZ` entry and that the current `volumes` mapping still points to the same `/data` storage. Check the existing addresses, ports and networks.
4. Keep the verified current image; a time-zone correction does not need a new public image or a fresh volume. Use **Update the stack** to apply the edited configuration. For a Git-managed stack, make the equivalent edit in its actual source and apply it using the stack’s existing update method. The service may be briefly unavailable while the container is recreated.
5. Use [Check The Result](#check-the-result) after Caffoot Lite comes back.

The [Portainer example](portainer-v2.3.4.yaml) shows where `TZ` goes. The example uses `TZ: "Europe/London"` for the UK. Edit that line directly in your stack if your organisation uses a different time zone; no separate time-zone variable is needed. The stack uses `ghcr.io/caffoot/caffoot-lite:v2.3.4`. Confirm its availability and architecture against the GitHub Release before deployment. See [installation](Installation.md) before any authorised deployment.

## Update A Docker Compose Installation

1. On the Docker host, open the directory from which you normally manage the existing Caffoot Lite Compose project.
2. In the Compose file that actually defines the Caffoot Lite service, add or replace `TZ` inside that service’s existing `environment` block. Match the indentation of the other environment entries. This line is a **UK example only**.

   ```yaml
   TZ: "Europe/London"
   ```

3. Check that you have retained your existing `/data` mapping, project name, addresses, ports and networks. Run `docker compose config --quiet` from the same project directory to validate the YAML, using the same `-f` or `-p` options you normally use.
4. Apply the change with `docker compose up -d`, keeping those same project and file options. Compose recreates the service with the updated environment. Restarting the existing container alone keeps its old environment.
5. Use [Check The Result](#check-the-result) after Caffoot Lite comes back.

For a separate source checkout, the [Docker Compose example](compose-v2.3.4.yaml) uses `TZ: "Europe/London"` for the UK. Edit that line directly in your private YAML copy to use your organisation's time zone. The root source-build Compose file also passes `TZ` through, retaining the application warning if it is unset; it assumes no default zone.

## Update A Docker CLI Installation

Use the saved `docker run` command for your existing installation. Do not use the new-install command as a replacement.

1. Record the current container name, exact image, persistent mount, ports, network settings and HTTPS configuration. [Back up the stopped installation](Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation) before replacing its container.
2. Add or replace the single `--env TZ=Europe/London` option in the saved command, before the image name. Use the correct IANA time zone for your organisation. Keep the same image and existing storage and network options.
3. Stop the original container and make sure it is not writing to the data. Retain it for recovery, using a different container name if needed, then recreate the container with the amended command. Do not start both containers against the same data.
4. Open the same trusted HTTPS address. If you see first-time setup instead of your existing installation, stop and check the data mount before continuing.

## Check The Result

1. Sign in to Caffoot Lite with your administrator account and authenticator.
2. Open **Settings & Data → Service Desk → Working Hours**. Under **Weekly Schedule Preview**, check that **Installation Time Zone** shows the IANA name you entered. A warning at the top of the settings panel means the app could not apply a valid zone.
3. Open **IT → Service Desk**. Check that **Service Desk Activity** can show period totals and **Technician Activity** again. The average may still be unavailable for a period containing a closure with incomplete working-time history. See [how the dashboard presents each case](Service-Desk-Tickets.md#read-service-desk-activity).

![Working Hours showing the weekly support schedule and Installation Time Zone in Weekly Schedule Preview.](../v2.3.3/screenshots/service-desk-working-hours-desktop-light.png)

*Check Installation Time Zone in the preview after applying the deployment setting.*

![Administrator warning in Working Hours when the deployment time zone is missing.](../v2.3.3/screenshots/service-desk-missing-time-zone-desktop-light.png)

*Set a valid IANA zone in the deployment configuration and recreate the service to clear this warning.*

## Automatic Clock Changes And Effective History

Working Hours and Excluded Dates use the chosen installation-wide zone, not each employee's browser zone. IANA rules handle daylight saving automatically; do not manually move the weekly opening times when clocks change. Under the UK example `Europe/London`, Sunday 01:00–03:00 includes **one actual eligible hour in spring** and **three in autumn**. Sunday 01:30–02:30 includes **30 eligible minutes in spring** and **90 in autumn**: each real occurrence of the repeated eligible part counts. Ordinary weekdays remain as configured.

A valid changed `TZ` takes effect when applied at startup. Earlier known calendar/zone portions and completed measurements remain unchanged. Changes to Working Hours or Excluded Dates apply from the time they are saved: an example 10:00 opening, 13:00 calendar change and 18:00 closure gives **3 original + 5 new = 8 hours**, without holds/exclusions. A period with unknown/invalid time zone history cannot be reconstructed after correction; an attempt spanning that interval has no complete trustworthy duration. A valid time zone lets Caffoot Lite measure working time from then on. It cannot fill in missing times from before the change.

No completed closures (displayed as a dash), a genuine measured zero (**0h 0m**) and an unavailable/incomplete measurement are distinct. Missing/invalid TZ also makes period counts unavailable while ordinary ticket creation, updates, reopening and live workload continue. [Calendar and reporting examples](Service-Desk-Administration.md#understand-working-time-measurements)

## If The Warning Persists

- Check the exact spelling and capitalisation of the IANA name, the indentation and whether the entry is under the Caffoot Lite service. Check that you edited and updated the actual running stack or project.
- Check **My Account → About** for your installed version. If you manage the installation, check its running Docker image against the [installation guide](Installation.md). Keep the same storage and installation settings when correcting the time zone.
- If the warning is gone but an earlier closure still has no duration, see [Automatic Clock Changes And Effective History](#automatic-clock-changes-and-effective-history).

See [set working hours and excluded dates](Service-Desk-Administration.md#configure-working-hours) for examples of calendar changes and clock changes.

[Installation](Installation.md) · [Service Desk Administration](Service-Desk-Administration.md) · [Backup And Recovery](Legacy-Import-and-Docker-Upgrade.md) · [User Guides](README.md)
