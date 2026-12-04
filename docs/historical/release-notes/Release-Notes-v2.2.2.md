# Caffoot Lite v2.2.2 — Draft Release Notes

**v2.2.2 is unreleased.** These notes describe changes in development. No public v2.2.2 Docker image or production upgrade is announced.

## Maintenance Corrections Merged Into Development

The following changes were merged in [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) at [`f5696f0`](https://github.com/Caffoot/Caffoot-Lite/commit/f5696f08896ab2d972bfb370adb1ef2b2898074a). They are not in the published v2.2.1 image.

- **Equipment Lifecycle:** **Clear Filters** refreshes the dashboard results after restoring the default filters.
- **Departments:** Opening a Department for editing refreshes whether it may be permanently deleted. A previously opened list no longer supplies a stale **Delete Department** option after a change to Department associations. Departments with protected records still cannot be permanently deleted.
- **Service Desk:** Ordinary clicks on attachment filenames use the existing secure download response. This corrected the failure in the recorded direct-HTTPS Chromium check for [#534](https://github.com/Caffoot/Caffoot-Lite/issues/534). Confirmation in Microsoft Edge on the affected installation is still outstanding.
- **Account and administration safeguards:** Strengthens checks when setting up voluntary multi-factor authentication or confirming **Clean Start**. Changing your password while signed in invalidates outstanding email confirmation and recovery codes. The database schema remains 32.
- **Direct HTTPS:** Improves how the server handles slow or incomplete secure connections so they do not hold up acceptance of other connections. Existing certificate and trust requirements still apply.

The repository also consolidates the existing documentation and test structure and adds a dependency reference. This is not a change to installation or website availability.

## Network Racks

- [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525): keeps keyboard focus within the accessory removal confirmation, including when opened from the editor. The affected Chromium journey passed in draft #536.
- [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526): the reported narrow-page overflow was not reproduced in the recorded checks. No layout fix is claimed.

## Devices

- [#532](https://github.com/Caffoot/Caffoot-Lite/issues/532): when deleting a host that has virtual machines, Caffoot Lite now requires a valid choice for every current guest. Reassign it to an eligible host, unassign it or retire it. Incomplete or invalid choices leave the host and guest records unchanged. The affected Devices backend and browser checks passed; see [Development Status](../../development-guide/Development-Status.md#v222-candidate) for scope.

## Installation, Backup And Recovery

Caffoot Lite is distributed as a Docker container image. The source code archives automatically provided by GitHub are not required for installation.

For production, follow the [published v2.2.1 installation guide](../../how-tos/features-and-instructions/v2.2.1/Installation.md). The [v2.2.2 review guides](../../how-tos/features-and-instructions/v2.2.2/README.md) are for separately authorised isolated use only. The examples use `TZ: "Europe/London"`. If your organisation uses a different IANA time zone, change that line directly in your private stack or Compose file.

Keep the actual `/data` mapping, a complete stopped backup, the exact image that wrote that backup and all private settings. Verify restoration and rollback with separate storage before considering a live upgrade.

## Verification And Known Limits

The checks recorded in [Development Status](../../development-guide/Development-Status.md) apply to their stated revisions and scope. The targeted backend, browser and Docker lifecycle checks are not final v2.2.2 release verification. The core runtime versions in the published v2.2.1 image are verified on AMD64 and ARM64. The AMD64 Alpine package inventory was obtained; the full ARM64 package inventory and SBOM completeness remain unverified. See the [dependency record](../../technical-details/Dependencies.md) for the exact published image digest. This does not verify the future v2.2.2 image. The full-volume recovery rehearsal and affected Edge confirmation remain outstanding. Automated browser checks do not establish native Safari or manual screen-reader acceptance.

The earlier [#516 investigation](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7354027504) was closed after acceptance: the original failure was not reproduced and its cause was not established. No fix for that incident is claimed. [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535) remains planning-only.
