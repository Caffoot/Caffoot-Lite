# Development Status

<a id="current-boundary--30-november-2026"></a>

## Current Boundary — 2 December 2026

Caffoot Lite **v2.2.1** is published at schema 32, tag revision `b4eca7245ed958d8b59d42ad5efdddee8a18c4dc`. The [approved publication record](https://github.com/Caffoot/Caffoot-Lite/pull/528#issuecomment-7350692732) confirms workflow 46912977148, AMD64/ARM64 images and anonymous registry inspection. Publication Firefox passed; separate post-merge Firefox job 143572624507 timed out saving subnet-first IPAM. Its cause is unestablished; no new development is authorised.

The approved final batch prepares current documentation and website source, existing website PR #38 and public output for separate owner acceptance, merge and manual deployment. Preserve the live analytics/consent arrangements. No merge, deployment, release-body edit, branch deletion or issue closure is authorised.

Installed Help remains pinned to immutable revision `75054e76f078192d7ed93723c34d5b5ead203be6`; its publication-era wording cannot change without a new build. Current guide copies can be corrected without repinning or retagging. Preserve open #516, deferred #521/#525/#526 and Milestone 02, backups and test volumes. Reuse accepted evidence within its recorded limits.

The sections below preserve the historical Stage 5 checkpoint and are not current instructions.

## v2.2.1 Stage 5 — Combined Integration, Unreleased

The [owner-approved Stage 5 decision](https://github.com/Caffoot/Caffoot-Lite/pull/518#issuecomment-7341299940) authorises the temporary `acceptance/v2.2.1-combined` branch and one combined draft PR against main. It starts from accepted private revision `66bff8625bc90ceedf83ba4bc92e25fd2aa2d5ef` (#518 and #520), integrating frozen #522, #523 and #524 in that order. Main, all five source branches and the original acceptance branch remain frozen. Published v2.2 and schema 32 remain unchanged; the published version selector is deferred until release finalisation.

- **Personal Details (#515/#518):** Done saves changed details before closing, tab switches retain drafts and Close/Escape offers discard confirmation. The owner [accepted the private ARM64 revision and schema 32](https://github.com/Caffoot/Caffoot-Lite/pull/518#issuecomment-7339177964). The two approved original screenshots now accompany the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Personal-Details.md).
- **Private build helper (#519/#520):** explicit branch/full-SHA gates are independently reviewed and the real ARM64 build at the accepted private revision is verified. Use only the [existing runbook](Private-Raspberry-Pi-Acceptance.md); a successful old build does not verify the combined revision.
- **Authentication investigation (#516/#522):** [formally accepted](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7339544345), test-only work. The original incident was not reproduced; its cause remains unknown. Keep #516 open. Only the two HTTP regression tests' throttle-response expectations are reconciled with #523; security, expiry, persistence and recovery assertions remain.
- **Sign-in feedback (#517/#523):** independently reviewed and [accepted for private testing](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7339951691), with its screenshot approved. The existing limiter supplies a server-calculated remaining wait in the existing alert; see the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md).
- **Rack styling (#488/#489/#524):** independently reviewed and [accepted for private testing](https://github.com/Caffoot/Caffoot-Lite/issues/488#issuecomment-7341165308), with both original screenshots approved. See the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Racks.md). Existing focus issue #525 and 320px overflow #526 remain deferred.

The [draft maintenance notes](../Release-Notes-v2.2.1.md) describe the combined changes. All five approved screenshots have captions, accessible alt text and [source provenance/checksums](../how-tos/features-and-instructions/v2.2.1/screenshots/README.md). Earlier accepted evidence remains valid only within its recorded scope; actual integration checks and exact revision belong in the combined draft PR.

Stop at that draft for independent review and separate owner approval of the exact-revision private Raspberry Pi ARM64 acceptance build and deployment. Combined functional acceptance, full CI at Ready For Review, outstanding native/physical-device/screen-reader checks and all existing release safeguards remain required. #521, #525, #526 and Milestone 02 are outside this task. No production changes, merge, publication or website changes are authorised.
