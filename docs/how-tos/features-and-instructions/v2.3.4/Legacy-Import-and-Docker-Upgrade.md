# Import Legacy Inventory Or Upgrade Docker

Start with the job you need to do:

- **Back up:** [Back Up A Complete Installation](#back-up-a-complete-installation).
- **Recover:** [Restore A Complete Installation](#restore-a-complete-installation) using its matching image.
- **Upgrade or import:** find your starting version below. An old standalone inventory export is not a complete Docker backup.

| Starting Point | Procedure |
| --- | --- |
| The standalone v1.3.3 HTML application | Export its inventory with **Download Backup**, then use [Import legacy inventory](#import-legacy-inventory). This is a one-way transfer of inventory into Docker. |
| An existing Caffoot Lite v2.3.3 Docker installation | Follow [Rehearse An Upgrade From v2.3.3](#rehearse-an-upgrade-from-v233) using isolated test storage. |
| An existing Caffoot Lite v2.3.2 Docker installation | See the [v2.3.2 to v2.3.3 procedure](../v2.3.3/Legacy-Import-and-Docker-Upgrade.md#rehearse-an-upgrade-from-v232) and verify subsequent upgrades separately. |
| An existing Caffoot Lite v2.3.1 Docker installation | See the [v2.3.1 to v2.3.2 procedure](../v2.3.2/Legacy-Import-and-Docker-Upgrade.md#rehearse-an-upgrade-from-v231) and verify subsequent upgrades separately. |
| An existing Caffoot Lite v2.3.0 Docker installation | See the [v2.3.0 to v2.3.1 procedure](../v2.3.1/Legacy-Import-and-Docker-Upgrade.md#rehearse-an-upgrade-from-v230). It does not establish a direct upgrade to v2.3.4. |
| An existing Caffoot Lite v2.2.2 Docker installation | Identify the exact v2.2.2 image, settings and actual `/data` mount. Follow [Version And Recovery Limits](#version-and-recovery-limits) and verify this path on isolated test storage before changing the live installation. Do not assume a direct upgrade to v2.3.4 has been verified. |
| An existing Caffoot Lite v2.2.1 Docker installation | See the [published v2.2.1 to v2.3.0 rehearsal](../v2.3.0/Legacy-Import-and-Docker-Upgrade.md#rehearse-an-upgrade-from-v221). It does not establish a direct path to v2.3.4. |
| An existing Caffoot Lite v2.2 Docker installation | Start with the [published v2.2 to v2.2.1 guide](../v2.2.1/Legacy-Import-and-Docker-Upgrade.md#upgrade-v22-to-the-v221-candidate). This guide does not claim a direct v2.2 to v2.3.4 upgrade. |
| An existing v2.1 Docker installation | Read the retained [v2.1 → v2.2 migration reference](#upgrade-a-v21-docker-installation) and published v2.2 guidance; no direct v2.1 to v2.3.4 rehearsal is claimed. |
| A working Docker installation that needs a backup | Follow [Back Up A Complete Installation](#back-up-a-complete-installation). |
| A Docker installation that needs recovery | Follow [Restore A Complete Installation](#restore-a-complete-installation) using its matching image. A standalone inventory JSON file cannot recover a Docker installation. |

<a id="upgrade-v22-to-v221"></a>

## Version And Recovery Limits

Before upgrading, confirm the [release record](../../../historical/release-notes/Release-Notes-v2.3.4.md), public image availability and evidence for your source and target versions. Earlier results below are historical and do not establish v2.3.4 upgrade or recovery acceptance.

The [8 December ARM64 acceptance record](https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7521211428) covers restoring v2.3.0 records and restoring a v2.2.1 backup with its matching image before upgrading that restored copy to v2.3.0. Safari required sign-in again after the release change. Additional manual session revocation on the restored older database, off-host backup verification and other recovery cases were not completed. A Rack notification also differed in the temporary recovery environment; the cause was not established. These results do not establish a direct upgrade from v2.2.2 or other versions, or verify your own installation.

For any source version, retain the exact image, settings and actual `/data` mapping. [Back up the complete stopped installation](#back-up-a-complete-installation) and [restore it onto separate empty test storage](#restore-a-complete-installation) with its original image. Confirm the restored source works before rehearsing the change to the verified v2.3.4 image. Keep the original backup and image available for recovery. Never use a new-install example over an existing mount or run an older image against data written by a newer release.

The [schema 37 Compose lifecycle check](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7688547793) verified persistent state after a restart and recreation. It did not verify restoration from a stopped-volume backup. The separate matching-image stopped-volume restore and rollback rehearsal was not performed for v2.3.2 and [Steve did not require it for that release](https://github.com/Caffoot/Caffoot-Lite/issues/585#issuecomment-7712277985). That decision does not apply to v2.3.4 or change the backup and recovery procedure. In an isolated restoration, check representative active and historical interface, DNS/DHCP, virtual-drive and honeypot details, alongside completed onboarding and General IT Requests with requester access and attachments. v2.3.3 introduced schema 38 for ownership-specific Device edit reservations. Retain the saved-view, duplication, reservation and stale proof checks when rehearsing subsequent upgrades. Reopen any Device edit after restarting or restoring the application; an earlier editor cannot use a newer reservation. During rollback, use the pre-upgrade backup and matching earlier image, not a schema-37 image against a schema-38 database. After restoring an isolated copy, compare saved models, hidden or renamed suggestions, custom software and its Device types, archived entries and Server Services. Check a Device with an older software selection. A newer release may offer extra choices without changing that record. The JSON importer accepts the v1.3.3 format only. Use the full volume backup for a current installation. CSV reports omit recovery data.

Keep the complete backup with the exact application image used to create it. Together, they let you restore and check the original installation on separate storage.

### Earlier Release Evidence

The [v2.3.3 acceptance record](../../../historical/development-handovers/v2.3.3.md) records the scoped private upgrade and hosted recovery verification and their limitations. These results do not establish v2.3.4 upgrade or recovery acceptance.

The [v2.3.2 acceptance record](../../../historical/development-handovers/v2.3.2.md) records the published application checks and recovery limits. It does not verify a v2.3.4 upgrade or restore.

The [v2.3.1 acceptance record](../../../historical/development-handovers/v2.3.1.md) records the scoped upgrade and accepted reuse of recovery evidence, with its limitations. It does not verify a v2.3.4 upgrade, restore or session behaviour.

The published [v2.2.1 release testing record](../../../historical/development-handovers/v2.2.1.md) covers the v2.2 to v2.2.1 ARM64 Portainer rehearsal. Earlier AMD64 testing covered v2.1 to v2.2. These tests do not prove that every installation can be recovered or that a backup taken while the application is writing data is safe. Recovery after server failure or a crash, recovery using tools on another host, SQLite journal and related database files, graceful shutdown, full record comparisons and real production legacy exports were not fully verified. Follow the stopped-backup and matching-image safeguards and verify the records and any ticket attachments you rely on in your own isolated restore.

## Import Legacy Inventory

Check the source Device Types before confirming the import. Older manually created names such as **NVR** stay separate from the twelve new [built-in types](Devices.md#device-types-and-placement-defaults). Look for **NVR (Manually Added)** after import. If a reserved identifier is reported, stop and review the original records and their associations. Keep the source and backup intact.

### If A Device Type Name Matches A Built-In

The standalone v1.3.3 application did not include **IP Camera** or **IP Phone** as built-ins. A matching name from an older inventory could give your equipment the wrong lifespan or hide the type from new selections. Caffoot Lite stops the import if it finds a conflict with one of these built-ins, including an earlier rename or a difference in capital letters. The reference may be in a saved Device, its history, a type list, a graphic or a hardware or software entry.

![Backup Import Could Not Continue identifies IP Camera and IP Phone and confirms that the existing inventory has not been replaced.](screenshots/legacy-type-conflict-1440-light.png)

*The warning lists the affected types. Your inventory stays unchanged, even if the conflict appears after the initial review.*

1. Choose **Close**. Keep the original export and the complete destination backup unchanged.
2. Check the named types and their linked records with your administrator. Compare the source inventory with **IT → Devices → Device Types** on the destination. Check any previous renames. Do not edit the JSON or delete a type to get past the warning.
3. Start a new review only with an export that you have verified is free of the conflict. If you cannot establish which records belong together, stop and seek help. The import cannot separate records that already share an identity.

The same protection applies to offline restoration of a legacy export. For recovery of a complete Docker installation, use the [stopped backup](#back-up-a-complete-installation) and its matching image. Restoring a complete SQLite backup preserves the identities it contains.

### Before You Start

- In the standalone application, check that you are using the [published v1.3.3 HTML version](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3). If you use an older HTML version, follow that application's upgrade guidance, open your inventory in v1.3.3 and check it before exporting.
- Set up the destination Docker installation with persistent `/data`, HTTPS and an active Administrator account with MFA enrolled. Import requires Edit access to **Devices**, **IPAM** and **Racks** together. All three features must be enabled under **Settings & Data → Optional Features**. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md).
- Keep your original HTML and JSON file somewhere private. The export can include equipment and network details. If the destination already contains inventory, [back up the complete stopped destination](#back-up-a-complete-installation) and retain its matching image before replacing that inventory.

Import has been tested with genuine published v1.3.3 exports containing fictional inventory. Actual private production exports have not been tested, so these results do not establish compatibility with every export. Keep your original files and complete destination backup, review the proposed replacement and verify your own records after import. Do not bypass validation or protected Device conflicts.

### Export, Review And Confirm

1. In published v1.3.3, open **Settings & Data**. Under **Back Up & Restore**, select **Download Backup**. Keep the downloaded original JSON file unchanged in protected storage, with its source version and export date. Review a copy; do not overwrite the only original while correcting migration problems.
2. Sign in to the Docker application as an Administrator. Open **Settings & Data → Data & Backups**. In **Import Standalone Inventory**, select **Import v1.3.3 Inventory** and choose the JSON file from v1.3.3.
3. If you select another file while a review is loading, only the latest selection is reviewed. If that file cannot be read, choose a valid file again; an earlier review will not replace it. If the review lists Access Points, choose the correct placement for each one and select **Continue**. The import clears existing rack assignments for the Access Points in this review. For example, choose **Wall Mounted** for a Landing Access Point fitted to a corridor wall.
4. In the replacement review, check **Network Groups (Removed By Replacement)** as well if present: the legacy file has no groups, so all current groups and memberships will be removed by the explicitly confirmed replacement. If a group changes after the first review, select the export file again and start a new review. Compare the **Current** and **Import** counts for Devices, Racks, Subnets and IPAM allocations. If **Review Legacy Computer Placement Corrections** appears, check each proposed change. For example, a Workshop Laptop with an obsolete **Rack Mounted** value may be proposed as **Desktop** with location **Unknown**. Select **I approve these placement corrections** only if those changes are right. If both approvals are missing, the first missing placement approval receives focus; each missing approval must be corrected before replacement can proceed.
5. To leave the destination unchanged, choose **Cancel**. To proceed, check **I understand that this replaces all existing central inventory (not user accounts or permissions)** and select **Confirm Import**. The application validates the replacement again and shows **Inventory imported.** after it succeeds.
6. Open **Devices**, **IPAM** and **Network Racks** and verify the results. Check representative device names, notes and custom fields, linked IP allocations and rack positions. For example, the Reception Desktop should still show asset tag `TRAIN-204` and its saved IP allocation. Existing Docker users, permissions, MFA, audit records and private settings stay with the destination.

![Import Inventory From v1.3.3 showing the placement choice for a fictional Landing Access Point.](screenshots/access-point-placement-review.png)

*Choose the placement for every listed Access Point before continuing to the counts.*

![Replacement review with the Network Groups row. A Workshop Laptop placement correction and the two approval checkboxes are shown.](screenshots/computer-placement-review.png)

*Review the counts, including Network Groups, and the proposed placement change before you approve either action.*

![Settings & Data shows Inventory imported, with Back Up Your Docker Data and Import Standalone Inventory in view.](../v2.3.3/screenshots/legacy-import-success.png)

*After the confirmation appears, check the Device, IPAM and rack records themselves.*

### If A Device Is Protected

An existing Device can have Staff or Department assignment history, a handover, a stock link or movement history, associated equipment, a Supplier association, Lifecycle information or Service Desk ticket history. Those relationships still count when an optional feature is switched off. The import keeps an identical reviewed Device record, its stored revision and its linked records.

If the reviewed backup changes or omits any protected Device, Caffoot Lite rejects the entire replacement. **Backup Import Could Not Continue** lists each affected Device, **changed in the backup** or **missing from the backup**, and its protected relationship types. For example, the Reception Desktop could be missing from a backup while a renamed Workshop Laptop could conflict with its Lifecycle record. The dialogue confirms that no inventory or associated records have changed. Replacement can also be rejected at confirmation if someone records a new relationship after your preview. Caffoot Lite checks your permissions and the protected relationships again when you confirm. A preview does not reserve any records or guarantee the import will succeed. A rejected import saves none of its proposed replacement, and invalid or expired reviews must be started again from the original file.

![Backup Import Could Not Continue lists a missing Reception Desktop with a Supplier association and a changed Workshop Laptop with a Lifecycle record.](screenshots/protected-import.png)

*This separate import would omit a protected desktop and change a protected laptop. Both conflicts stop replacement. Keep the original backup and review the file and placement choices.*

| What You See | What To Check |
| --- | --- |
| **Import v1.3.3 Inventory** is unavailable | Confirm the session belongs to an active MFA-enrolled Administrator and that Devices, IPAM and Racks are enabled. |
| A validation error appears | Check that you selected a fresh JSON export from published v1.3.3 and that the file is no larger than 10 MiB. If the legacy inventory has an invalid relationship, correct it in the source application and download a fresh export. |
| A protected Device is changed or missing | Use the list in the rejection dialogue to check that you chose the intended backup and, where applicable, the correct placement choices. Proceed only if the reviewed backup leaves every listed Device identical. If the only copy conflicts, stop and keep the current installation and the original export. |
| The review expires, you sign out or the application restarts | Choose the file again and repeat the review. Reviews are temporary and specific to your session. |

<a id="upgrade-v22-to-the-v221-candidate"></a>

<a id="rehearse-an-upgrade-from-v230"></a>

<a id="rehearse-an-upgrade-from-v231"></a>

## Rehearse An Upgrade From v2.3.3

Use this procedure to rehearse the v2.3.3-to-v2.3.4 upgrade before changing a live installation. For another starting version, use its matching published guidance and verify your path separately. Confirm [v2.3.4 availability](https://github.com/Caffoot/Caffoot-Lite/releases), verify the target image revision and architecture, and keep the matching source image.

Changing release ends existing sessions. Sign in again and complete MFA if required. If your password works but your authenticator code fails, [check the time on your devices](Roles-Section-Permissions-and-MFA.md#if-an-authenticator-code-is-rejected) before attempting recovery or assuming the upgrade failed.

Restarting the same release does not itself sign you out. If you restore a backup with its older matching image, do not assume the restored sessions have ended. Follow the [administrator session and recovery safeguards](../../../technical-details/Authentication-and-Permissions.md#application-release-changes--v230-candidate).

1. Record the v2.3.3 image digest, actual `/data` mapping, stack settings, trusted HTTPS identity and organisation time zone. Retain the matching image and follow [Back Up A Complete Installation](#back-up-a-complete-installation).
2. [Restore the complete stopped backup](#restore-a-complete-installation) into separate test storage. Confirm that the review stack cannot reach live storage or send live email. Check that the copy runs with the original image before changing it.
3. Change only the image in the isolated stack to the verified v2.3.4 image. Retain the test mount, environment and HTTPS settings. Do not replace the stack with an empty-storage example.
4. Check for schema 39 on v2.3.4 and schema 38 on v2.3.3. Use the matching image and complete stopped backup for rollback. Check database integrity, trusted HTTPS, sign-in and MFA. Your optional features should keep their settings and first-run onboarding should stay closed.
5. Compare the test copy with your restored v2.3.3 records. Check representative active and historical inventory, Device interfaces, rack placements, permissions, tickets, conversations, attachments and [Audit Trail](Audit-Trail.md) entries. Include the [saved-view and duplication recovery checks](#version-and-recovery-limits).
6. Restart or recreate the test container with the same data mount. Check that your restored records are still there and note what you checked.
7. If anything differs unexpectedly, stop and retain the test copy and logs privately. For rollback, restore the complete pre-upgrade snapshot into a clean target using the exact v2.3.3 image that wrote the snapshot and its saved settings. Do not run the earlier image against data written by v2.3.4.

## Upgrade A Live v2.3.3 Installation

Proceed only after the isolated rehearsal succeeds and you have verified the published v2.3.4 release and the exact image for your architecture. Plan downtime. Make a fresh [complete stopped backup](#back-up-a-complete-installation) of the live installation and keep the matching v2.3.3 image and saved configuration.

Update the existing installation, not a new stack. Change only the image to the verified v2.3.4 image. Keep the existing storage mapping, environment, ports and HTTPS settings.

- **Portainer:** Edit the existing stack, change the image and update the stack.
- **Docker Compose:** In the existing Compose project, change the image in its configuration, then pull and recreate the service using that same project.
- **Docker CLI:** Recreate the stopped container with its recorded launch options and the verified new image. Use the same named volume or bind mount, not the new-installation example. Copy the recorded `--mount` or `--volume` option into the recreated container command without changing its source or its `/data` destination. For recovery into separate storage, use the restored target instead, as described in [Restore A Complete Installation](#restore-a-complete-installation).

Check trusted HTTPS, About, sign-in and MFA, and representative saved records and permissions as in the rehearsal. If the checks fail, stop and retain the logs privately. Follow [Restore A Complete Installation](#restore-a-complete-installation) using the stopped backup and its exact matching v2.3.3 image. Do not run the earlier image against data written by v2.3.4.

## Upgrade A v2.1 Docker Installation

This retained reference describes the earlier v2.1 → v2.2 migration. It does not establish a direct upgrade path to v2.3.4. Use the [published v2.2 guide](../v2.2/Legacy-Import-and-Docker-Upgrade.md#upgrade-a-v21-docker-installation) for that published transition. Keep this historical route separate from the v2.3.4 rehearsal.

v2.2 uses **schema 32**; published v2.1 uses **schema 10**. The application applies pending numbered migrations on startup and rejects a database newer than the image understands.

Schema 30 adds temporary-password change state; schema 31 adds account-specific reply-message read receipts; schema 32 adds separate account-specific original-ticket receipts. The schema-32 migration creates an empty additive receipt table and does not initialise historical original requests as read, reset message receipts or alter existing tickets, messages, attachments or history. Eligible IT accounts can therefore see existing original requests as unread. Existing ticket messages are not automatically marked read. Startup also reconciles Left Company linked logins without another schema number. A protected inventory import still requires matching saved Device records for equipment with retained relationships.

For any separately authorised isolated upgrade, first identify the original image, architecture, schema, actual project/mount and complete private configuration. Confirm the intended source-to-target path, make a complete stopped pre-upgrade backup and retain its matching image. Keep that archive separate from the upgrade copy. Historical schema-28/29 recovery copies require their own matching images; schema-31 and schema-32 copies each require their own matching source image. A schema-31 image rejects a schema-32 database; the schema number alone does not identify the matching image. See [Back Up A Complete Installation](#back-up-a-complete-installation). Keep production unchanged until your isolated upgrade and matching-image recovery have been verified and the transition authorised.

### Historical Associated Equipment Tickets

Authorised IT can still open historical associated accessory tickets in **IT → Service Desk** with the existing Service Desk and IT Assets permissions. When the original employee audience cannot be verified, those tickets and their files are available only to authorised IT. This covers earlier tickets raised against issues that have since been explicitly associated with a Device. Existing ticket numbers, replies, attachments and audit records are retained.

During upgrade checks, sign in as a representative Staff Member and confirm that a saved link to a restricted historical ticket is unavailable. Confirm the same ticket still opens for an authorised technician. If the equipment still needs support, an eligible employee can open **My Equipment → Report A Problem** and submit a new ticket after reading the shared-equipment warning. Tickets for standalone IT Assets and individual Devices retain their existing access rules. [Ticket privacy and custody](Service-Desk-Administration.md#what-happens-to-service-desk-tickets-when-equipment-changes-hands)

### Make A Complete Pre-Upgrade Backup

Follow [Back up a complete installation](#back-up-a-complete-installation) while the source is on its original matching image: the exact published image that wrote your pre-upgrade data. For the separate historical v2.1 → v2.2 migration, use the image that wrote that earlier source data. Test restoring the backup with that matching image before proceeding. Keep the verified snapshot and image for rollback, including when both versions use the same schema number: schema 32 alone does not identify the full application behaviour or deployment.

### Start The v2.2 Image And Check The Result

<a id="start-the-review-image-and-check-the-result"></a>

1. Use a separate disposable installation and a consistent copy of the stopped source `/data`. Confirm that the test stack cannot see your production mount. Use the verified v2.2 image for the intended revision and architecture.
2. Before starting, preserve its original snapshot/image and ensure copied SMTP cannot send unintended real alerts. Choose the organisation's correct IANA `TZ` and retain the saved earlier settings. Keep the test stack's existing `/data` mapping and working HTTPS/network settings when you replace the image. For Portainer, edit the existing test stack and replace its image reference. For Compose, change the image in the existing test definition and recreate the service in the same project. Confirm the volume mapping before starting. The application applies pending migrations on startup. Configuration/TLS failures can occur after database initialisation; failed health or startup does not establish that the database stayed on its old schema.
3. Check that the instance becomes healthy and that it still presents the trusted certificate. Sign in using an authorised test account. On the v2.1 upgrade, earlier migrations end existing sessions and revoke affected outstanding email proofs. Legacy Readers and other active accounts moved to **IT Staff** may need to enrol an authenticator, even if their inventory access remains **No Access**. Existing authenticator details are retained. See [Roles, Section Permissions And MFA](Roles-Section-Permissions-and-MFA.md#what-an-existing-account-may-show-after-upgrade).
4. Verify representative Devices, linked IPAM and Racks records, preferences and Audit Trail entries. Check a saved profile, existing Read and Edit access, Administrator sign-in and private email settings. For a populated v2.2 review source, compare Department assignments, original stock recipients and quantities, associated equipment, ticket visibility and attachments. The upgrade preserves established effective access under its migration rules while applying the new MFA requirements and historical accessory restriction above. Verify actual roles and individual overrides rather than relying on job titles. Check protected Left Company status and retained-disabled login behaviour, pending temporary-password changes, current-custody/Department boundaries, internal notes, attachment bytes and independent original-request/message unread receipts with representative authorised and unauthorised accounts. On a schema-31 source, retain and compare the existing message receipts; verify another authorised IT account receives one original-request item, the creator does not, and original attachments do not duplicate it. Read Updates with one account, verify the other remains unread, then confirm both states after restart.
5. Recreate the isolated container again against the same mount and repeat the health, sign-in and sample record checks. Check the expected schema 32, SQLite integrity and foreign keys, and compare records and files with the pre-upgrade copy. If startup fails or records/permissions differ unexpectedly, stop and preserve the upgraded copy and logs privately for investigation. Do not repeatedly restart under different images, edit schema/security flags, bypass a last-administrator conflict or treat an empty database as a successful upgrade. Revert only with the complete matching pre-upgrade snapshot/image procedure below.

### Left Company Linked Login Reconciliation

v2.2 uses schema 32. The existing linked-login reconciliation introduced at schema 31 still runs on startup. On startup it checks for existing inactive/Left Company Staff with enabled linked logins. Within the upgrade transaction, it disables those logins and revokes their sessions, email verification/recovery proofs and temporary-password change proofs. Staff identities, assignments, equipment custody, tickets, MFA enrolment and historical records are retained. A new Audit Trail event identifies **Application upgrade** as the actor; original events remain unchanged. Repeated startup does not add duplicate reconciliation events.

If the affected accounts include every active administrator, startup stops with an explicit last-active-administrator conflict and rolls back the transaction. Keep the complete pre-upgrade backup and matching image. Ask the administrator responsible for your installation to review the conflict. Do not edit database flags or bypass the safeguard.

Reactivation later leaves the login disabled. An administrator must first reactivate Staff and then explicitly use **Enable Login** after reviewing access. See [Staff lifecycle](Staff-Members.md#mark-as-left-company-or-reactivate).

### Roll Back Using The Complete Pre-Upgrade Backup

1. Stop the upgraded container. If you need its data for investigation or later recovery, back up its complete stopped mount separately and label that copy with its exact image, revision and schema.
2. [Restore The Complete Pre-Upgrade Snapshot](#restore-a-complete-installation) into a clean target using the matching source image and saved stack settings. Use the stopped backup with that image, because the upgraded database may already be schema 32 or otherwise changed by that image. **Never simply start an older image against the newer migrated database as a rollback.**
3. Check trusted HTTPS, MFA sign-in, representative inventory, profiles, permissions and private settings. For a v2.2 or v2.2.1 source, also check Staff assignments, stock and restricted Service Desk access. Rollback restores the state captured in the backup. Any later changes are absent from that recovery.

## Back Up A Complete Installation

Practise on an isolated installation first. This example backs up the whole **stopped** `/data` mount, whether you use Portainer, Docker Compose or Docker CLI. It covers both a Docker-managed named volume and your own host folder.

**Check where your database and TLS files actually live before running any command.** This example assumes their default locations. If either is outside `/data`, stop. The archive will miss those files. [Identify every persistent location](Installation.md#choose-persistent-storage) and use a backup and restore procedure that preserves the files, ownership and permissions in all of them.

You need authorised SSH or terminal access to the Linux Docker host, standard rootful Docker and GNU tar. For rootless Docker or remapped users, choose a tool that preserves your installation’s ownership and permissions. Check your settings and mount. Replace `caffoot-lite` with your actual container name if you changed it.

### 1. Find Your Data And Save Your Settings

On the Docker host, run:

```sh
sudo docker inspect --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Type}} {{.Source}}{{end}}{{end}}' caffoot-lite
sudo docker inspect --format '{{.Config.Image}} {{.Image}}' caffoot-lite
IMAGE_ID=$(sudo docker inspect --format '{{.Image}}' caffoot-lite)
sudo docker image inspect --format '{{.Architecture}} {{json .RepoDigests}}' "$IMAGE_ID"
```

Check all three results before you stop the container.

1. Look for `volume` or `bind` and the actual host directory. A named volume may include the Portainer stack prefix.
2. Record the configured image and its exact local image ID.
3. Check the architecture and repository digests for that ID. If there is no digest, keep the exact local image and record its ID. A version tag alone cannot identify the image reliably.

Keep access to that matching image. Store these details, including the digest when available and the architecture, with a private copy of your stack, environment settings, `TZ`, addresses, ports and secrets. If you use a reverse proxy, back up its configuration and TLS credentials separately.

### 2. Stop And Back Up

Stop Caffoot Lite in Portainer or run:

```sh
sudo docker stop caffoot-lite
sudo docker inspect --format '{{.State.Running}}' caffoot-lite
```

Continue only when the result is `false` and no other process is writing to the same data. Keep the application stopped until the backup is checked. Run these commands in the same shell:

```sh
DATA=$(sudo docker inspect --format '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' caffoot-lite)
printf '%s\n' "$DATA"
sudo ls -la "$DATA"
```

Confirm that the directory is the one shown in step 1 and contains `caffoot.sqlite3`. If the path is empty, unexpected or the database is missing, stop. Do not continue with a different directory.

```sh
sudo install -d -m 0700 -o root -g root /var/backups/caffoot
BACKUP=$(sudo mktemp "/var/backups/caffoot/caffoot-$(date +%Y%m%d-%H%M%S)-XXXXXX.tar")
sudo tar --numeric-owner -cpf "$BACKUP" -C "$DATA" .
sudo chmod 600 "$BACKUP"
sudo tar -tf "$BACKUP"
sudo tar --numeric-owner -df "$BACKUP" -C "$DATA"
printf '%s\n' "$BACKUP"
```

Stop if any command fails or tar reports differences. The archive must contain `./caffoot.sqlite3` and the complete data directory, including hidden files, any remaining SQLite journal files, the TLS certificate and private key, SMTP settings and account-email key when present. The compare command checks that the archive matches the files on disk while Caffoot Lite is stopped. Do not omit private files or change their permissions.

### 3. Restart And Keep The Backup Safe

```sh
sudo docker start caffoot-lite
```

Confirm the application becomes healthy and your existing accounts and records are available. Keep the archive, matching image and saved stack settings in protected storage outside this host. The archive contains private account, MFA, inventory and potentially email credentials and ticket data. Keep it access-controlled; never upload it to GitHub.

A readable archive is not proof of recovery. Practise the [restore procedure](#restore-a-complete-installation) with a separate target before relying on the backup. Caffoot Lite has no complete Docker backup export in the browser. SQLite stores account details, permissions, staff, inventory, tickets and their attachments, email templates and branding. A standalone inventory JSON file cannot restore the complete database. Backups taken while the application writes data are not covered by this example. See [Version And Recovery Limits](#version-and-recovery-limits).

## Restore A Complete Installation

**A restore takes you back to the date of the backup.** Keep the original installation and archive intact. Practise on an isolated host or separate endpoint first. Never extract over your only working data or mix older and newer databases.

Restore the whole archive with the matching image and saved stack settings.

These examples use standard rootful Linux Docker and the archive created above with the database in its default location. If your saved configuration points to a database or TLS files outside `/data`, stop here and use the recovery procedure for those locations as well. Run the commands in the same terminal so that the archive path and selected destination remain available for extraction. Replace the example backup path with your actual archive filename:

```sh
BACKUP=/var/backups/caffoot/caffoot-20261203-070000-AbCdEf.tar
sudo tar -tf "$BACKUP"
```

Stop if the archive cannot be read or does not contain the expected complete data. Choose **one** of the following storage options. Do not start an application against the new storage until restoration is complete.

### Option A: Restore Into A Docker Named Volume

Create a new volume, using an unused name:

```sh
sudo docker volume create caffoot-restored
DATA=$(sudo docker volume inspect --format '{{.Mountpoint}}' caffoot-restored)
printf '%s\n' "$DATA"
sudo ls -la "$DATA"
```

Confirm this is the new, unused, empty volume. In the saved Portainer stack, keep the service mount `caffoot_data:/data` and replace its top-level `volumes:` definition with:

```yaml
volumes:
  caffoot_data:
    external: true
    name: caffoot-restored
```

This tells Portainer to use the volume you restored rather than create a differently named stack volume. Do not deploy yet.

### Option B: Restore Into Your Own Folder

Choose a new, unused directory. For example:

```sh
DATA=/srv/caffoot-restored/data
sudo install -d -m 0750 -o 10001 -g 10001 "$DATA"
sudo ls -la "$DATA"
```

Confirm the directory is new, empty and not used by another service. In the saved Portainer stack, change the service's data mount to:

```yaml
    volumes:
      - /srv/caffoot-restored/data:/data
```

Remove the unused top-level `caffoot_data` volume definition if nothing else uses it. Do not deploy yet.

### Extract And Start The Restored Installation

Before extracting, print and verify the archive path and destination below. The destination must still be the new empty location you chose, with no container writing to it. Run the extraction and checks one at a time, stopping at the first error:

```sh
printf 'Archive: %s\nDestination: %s\n' "$BACKUP" "$DATA"
sudo tar --numeric-owner --same-owner --same-permissions -xpf "$BACKUP" -C "$DATA"
sudo tar --numeric-owner -df "$BACKUP" -C "$DATA"
sudo ls -la "$DATA"
```

Stop if extraction or comparison fails. The database must be directly inside the destination, not inside an additional `data` directory. Preserve the saved ownership and modes; the application runs as `10001:10001` inside the container. Rootless or user-namespace installations require their own ownership mapping.

If this restore is a rollback, [revoke sessions on the stopped restored copy before starting it](../../../technical-details/Authentication-and-Permissions.md#application-release-changes--v230-candidate). Use the matching image’s runtime and leave the original archive unchanged.

Use the exact matching image, the restored mount, the correct `TZ` and your saved settings. Use the same method as the saved installation:

- **Portainer:** deploy the saved stack with the restored mount from Option A or B.
- **Docker Compose:** use a copy of the saved Compose file. For Option A, map `caffoot_data:/data` to the restored external volume as shown above. For Option B, map the restored directory to `/data`. Start the saved file with an unused project name for an isolated rehearsal.
- **Docker CLI:** use the saved container options with the exact matching image. Replace the former data mount with `--mount type=volume,src=caffoot-restored,dst=/data` for Option A or `--mount type=bind,src=/srv/caffoot-restored/data,dst=/data` for Option B. Use your actual restored volume or directory.

Before starting the container, check the database and TLS paths. These examples assume both are inside the verified data mount. If you changed them, restore the other protected files and mappings in the [installation storage guidance](Installation.md#choose-persistent-storage) too.

For a rehearsal, isolate the copy on a separate host or use a non-conflicting container or stack name, ports and endpoint. Prevent unintended outgoing email. **Never reuse a live endpoint or data mount.**

Check that the HTTPS identity and trust match the intended endpoint. Compare the certificate fingerprint with your trusted record before signing in. Stop if you cannot establish both safe isolation and trusted HTTPS.

Check that the container becomes healthy, sign in with your existing account and MFA, and verify representative inventory, rack positions, permissions, staff, tickets, attachments and settings. Restart with the same data mount and check that your records are still there. If setup appears instead of your existing accounts, stop and check the mount; do not initialise a new database. If the image or schema is wrong, stop and use the exact matching image. Keep the original archive and data until recovery is verified.

The stopped-volume recovery approach has been tested on specific AMD64 and ARM64 installations. These particular copyable examples have not been independently executed against every configuration; verify your own isolated recovery before relying on it. See [Version And Recovery Limits](#version-and-recovery-limits).

### Recovery Problems To Investigate

| Symptom | Response |
| --- | --- |
| Setup appears instead of the expected accounts | Stop. Check actual target volume/project and whether extraction nested the files one directory too deep. Do not initialise an empty replacement or overwrite the original archive. |
| Schema newer than image / startup migration conflict | Stop and match the archive to its original image. For approved rollback restore the entire pre-upgrade snapshot, not selected tables or a new database mixed with old private keys. |
| TLS fingerprint differs | Check the expected restored TLS pair and actual endpoint. Do not approve a changed identity until independently verified. |
| Private SMTP/key file cannot be read | Check ownership and restrictive regular-file modes; do not make credentials world-readable or omit the file to suppress an error. |
| Ticket attachment or branding/photo missing | Verify the complete database and correct snapshot, account permissions/feature switches and original file bytes. An inventory JSON cannot reconstruct those records. |
| Docker reports that `python` or `/usr/local/bin/python` cannot be found, although the same image runs normally | Keep the backup unchanged and check the Docker host configuration. On Linux hosts with customised systemd services (the service manager used by many distributions), a separate network namespace can also create separate filesystem mount views for Docker and containerd, preventing the container from seeing its image files. Ask the Docker host administrator to review the service overrides and mount visibility. Do not install Python into the restored image or change the security settings of a live Docker service to bypass the error. See the [systemd service configuration reference](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html#NetworkNamespacePath=). Ordinary Docker installations do not require this adjustment. |
| Integrity, permissions or record checks fail | Keep the recovered target stopped and preserve the original backup/source. Ask for help with your specific installation. Do not edit the database by hand or try an older version as a repair. |

[New Installation](Installation.md) · [Installation Time Zone](Service-Desk-Time-Zone.md) · [Service Desk Administration](Service-Desk-Administration.md) · [User Guides](README.md)
