# Development Status

<a id="current-boundary--30-november-2026"></a>

## Current Boundary — 2 December 2026

Caffoot Lite **v2.2.1** was released on 2 December 2026. The database structure is unchanged from v2.2 (schema 32). The [release record](https://github.com/Caffoot/Caffoot-Lite/pull/528#issuecomment-7350692732) confirms that the Docker image is publicly available for AMD64 and ARM64, from revision `b4eca7245ed958d8b59d42ad5efdddee8a18c4dc` (workflow 46912977148). Firefox checks passed during release testing, but a separate Firefox check after merging (job 143572624507) timed out when saving an IPAM subnet. The cause is not known. No new application development has been approved.

Read the [release notes](../historical/release-notes/Release-Notes-v2.2.1.md) for what changed and the [release testing record](../historical/development-handovers/v2.2.1.md) for what was checked. The owner has [approved moving the website into the Caffoot Lite repository](https://github.com/Caffoot/Caffoot-Lite/pull/529#issuecomment-7352421811). Keep existing guides, screenshots, website addresses and analytics preferences working. Website deployment remains separate from application publication.

The installed application's Help links continue to use the fixed guide revision `75054e76f078192d7ed93723c34d5b5ead203be6`. Issue #516 remains open. [Issue #521](https://github.com/Caffoot/Caffoot-Lite/issues/521) is the current owner-approved repository standards and dependency transparency task. The website source consolidation is complete; the source consent reconciliation and agreed website wording/link corrections remain part of #521. Issues #525 and #526 and Milestone 02 remain deferred. Keep existing backups and test volumes. Do not repeat completed tests without a reason.

## Repository Standards — 3 December 2026

Draft [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) consolidates the existing test and documentation structure, includes a shared workflow section selector and restores distinct concurrency, migration and ticket acknowledgement safeguards. The technical reference describes published v2.2.1, with two draft runtime corrections identified separately. [Backend #960](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194786510) passed the restored safeguards; [Browser #860](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194847145) passed Firefox, WebKit and Chromium Dashboard before failing the Department deletion-button assertion. The owner approved correcting the stale Department management record. The correction and remaining Chromium journeys still require verification; retain applicable previous results. No merge, release or deployment has been approved. See [issue #521](https://github.com/Caffoot/Caffoot-Lite/issues/521) for the verification checkpoint and separate follow-ups.

<a id="v221-stage-5--combined-integration-unreleased"></a>

Completed integration checkpoints are preserved in the [historical Stage 5 record](https://github.com/Caffoot/Caffoot-Lite/blob/927e9963885b8f18e9b5110ca067bc2ee0762a5d/docs/development-guide/Development-Status.md#v221-stage-5--combined-integration-unreleased), not repeated as current instructions.
