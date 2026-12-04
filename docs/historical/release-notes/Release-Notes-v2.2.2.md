# Caffoot Lite v2.2.2 — Release Notes

Caffoot Lite v2.2.2 was published on 4 December 2026 from [`c5ee2656fdccd849033e2f9be1a07ad2d90cabcd`](https://github.com/Caffoot/Caffoot-Lite/commit/c5ee2656fdccd849033e2f9be1a07ad2d90cabcd). Database schema 32 is unchanged. All nine jobs in [Publish Release #561](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47376259070) passed. The [Docker image](https://github.com/Caffoot/Caffoot-Lite/pkgs/container/caffoot-lite) is available for AMD64 and ARM64, and unauthenticated registry manifest access was verified.

## Maintenance Corrections

The following changes were merged in [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) at [`f5696f0`](https://github.com/Caffoot/Caffoot-Lite/commit/f5696f08896ab2d972bfb370adb1ef2b2898074a). They are included in v2.2.2, not in the published v2.2.1 image.

- **Equipment Lifecycle:** **Clear Filters** refreshes the dashboard results after restoring the default filters.
- **Departments:** Opening a Department for editing refreshes whether it may be permanently deleted. A previously opened list no longer supplies a stale **Delete Department** option after a change to Department associations. Departments with protected records still cannot be permanently deleted.
- **Service Desk:** Ordinary clicks on attachment filenames use the existing secure download response. This corrected the failure in the recorded direct-HTTPS Chromium check for [#534](https://github.com/Caffoot/Caffoot-Lite/issues/534). Confirmation in Microsoft Edge on the affected installation is still outstanding.
- **Account and administration safeguards:** Strengthens checks when setting up voluntary multi-factor authentication or confirming **Clean Start**. Changing your password while signed in invalidates outstanding email confirmation and recovery codes. The database schema remains 32.
- **Direct HTTPS:** Improves how the server handles slow or incomplete secure connections so they do not hold up acceptance of other connections. Existing certificate and trust requirements still apply.

The repository also consolidates the existing documentation and test structure and adds a dependency reference. This is not a change to installation or website availability.

## Network Racks

- [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525): keeps keyboard focus within the accessory removal confirmation, including when opened from the editor. The affected Chromium journey passed in draft #536.
- [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526): the Rack header now wraps at 360 px or narrower, keeping the action button in view. The coordinated Chromium checks covered 16 layout combinations and the 360/361 px boundary.

## Devices

- [#532](https://github.com/Caffoot/Caffoot-Lite/issues/532): when deleting a host that has virtual machines, Caffoot Lite now requires a valid choice for every current guest. Reassign it to an eligible host, unassign it or retire it. Incomplete or invalid choices leave the host and guest records unchanged. The affected Devices backend and browser checks passed; see [Development Status](../../development-guide/Development-Status.md#v222-candidate) for scope.

## Protect Unsaved Work

- [#538](https://github.com/Caffoot/Caffoot-Lite/issues/538): affected forms ask before discarding changed entries when you leave. In IT Ticket Details, **Close Window** saves an ordinary update, with its attachments and chosen visibility. Employees still choose **Send Reply** to send a reply. Closing a window does not resolve a ticket, record a stock movement or confirm a separate protected action.

## Installation, Backup And Recovery

Caffoot Lite is distributed as a Docker container image. The source code archives automatically provided by GitHub are not required for installation.

Follow the [v2.2.2 installation guide](../../how-tos/features-and-instructions/v2.2.2/Installation.md) and [user and administrator guides](../../how-tos/features-and-instructions/v2.2.2/README.md). Before deploying, check that your Docker host uses a supported architecture and that the image matches the release. The examples use `TZ: "Europe/London"`. If your organisation uses a different IANA time zone, change that line directly in your private stack or Compose file.

Keep the actual `/data` mapping, a complete stopped backup, the exact image that wrote that backup and all private settings. Verify restoration and rollback with separate storage before considering a live upgrade.

## Verification And Known Limits

The earlier development and private acceptance checks recorded in [Development Status](../../development-guide/Development-Status.md) apply only to their recorded revisions and scope. The [dependency record](../../technical-details/Dependencies.md) distinguishes the verified v2.2.2 ARM64 runtime from the AMD64 publication logs. Direct AMD64 runtime inspection remains outstanding, and complete SBOM verification is deferred. The [coordinated browser run](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47341218816) passed the eight affected Chromium groups and the retained Firefox and WebKit checks at `b20a323`. The [native Safari acceptance](https://github.com/Caffoot/Caffoot-Lite/issues/538#issuecomment-7412981472) demonstrated IT update saves, attachments, visibility, unread notifications and employee draft protection. Employee **Send Reply** persistence was verified by automation only. Microsoft Edge confirmation over direct HTTPS on the affected installation remains outstanding ([#534](https://github.com/Caffoot/Caffoot-Lite/issues/534)). These results do not establish manual screen-reader acceptance.

The [private ARM64 acceptance and recovery record](https://github.com/Caffoot/Caffoot-Lite/pull/536#issuecomment-7413442029) records a stopped-volume restore using the matching v2.2.1 image in separate storage, then return to the candidate. The archive comparison and final isolation were captured; intermediate rollback configuration and behaviour were owner-reported. An attachment-bearing backup, TLS fingerprint comparison, off-host backup and outgoing-email isolation were not separately demonstrated.

The earlier [#516 investigation](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7354027504) was closed after acceptance: the original failure was not reproduced and its cause was not established. No fix for that incident is claimed. [#535](https://github.com/Caffoot/Caffoot-Lite/issues/535) and [#537](https://github.com/Caffoot/Caffoot-Lite/issues/537) remain planning only.
