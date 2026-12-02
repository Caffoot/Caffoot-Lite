# Development Status

## Current Boundary — 30 November 2026

Caffoot Lite **v2.2**, schema 32, is published and is the development baseline. Keep `main` as the only permanent branch; use temporary task branches when required and delete them after accepted merges. Issues hold decisions, pull requests hold changes, Actions holds automated verification and Git history holds superseded development material.

The [release notes](../historical/release-notes/Release-Notes-v2.2.md) describe delivered functionality and accepted verification limits. The [release acceptance record](../historical/development-handovers/v2.2.md) remains because release preflight requires it. It is a historical record, not current work or approval for another release.

Preserve all open future requests, planned improvements and unresolved bugs. Agree each new task in its own issue; no feature is approved merely because it appears on the [roadmap](../../ROADMAP.md). [CONTRIBUTING.md](../../CONTRIBUTING.md) and the [development guide](README.md) define the existing contributor standards.

[Previous detailed development status](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Development-Status.md), [historical releases](../historical/README.md) and version-specific guides remain available. New merges, releases, publication and deployment require their own approvals and checks.

## v2.2.1 Stage 5 — Combined Integration, Unreleased

The [owner-approved Stage 5 decision](https://github.com/Caffoot/Caffoot-Lite/pull/518#issuecomment-7341299940) authorises the temporary `acceptance/v2.2.1-combined` branch and one combined draft PR against main. It starts from accepted private revision `66bff8625bc90ceedf83ba4bc92e25fd2aa2d5ef` (#518 and #520), integrating frozen #522, #523 and #524 in that order. Main, all five source branches and the original acceptance branch remain frozen. Published v2.2 and schema 32 remain unchanged; the published version selector is deferred until release finalisation.

- **Personal Details (#515/#518):** Done saves changed details before closing, tab switches retain drafts and Close/Escape offers discard confirmation. The owner [accepted the private ARM64 revision and schema 32](https://github.com/Caffoot/Caffoot-Lite/pull/518#issuecomment-7339177964). The two approved original screenshots now accompany the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Personal-Details.md).
- **Private build helper (#519/#520):** explicit branch/full-SHA gates are independently reviewed and the real ARM64 build at the accepted private revision is verified. Use only the [existing runbook](Private-Raspberry-Pi-Acceptance.md); a successful old build does not verify the combined revision.
- **Authentication investigation (#516/#522):** [formally accepted](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7339544345), test-only work. The original incident was not reproduced; its cause remains unknown. Keep #516 open. Only the two HTTP regression tests' throttle-response expectations are reconciled with #523; security, expiry, persistence and recovery assertions remain.
- **Sign-in feedback (#517/#523):** independently reviewed and [accepted for private testing](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7339951691), with its screenshot approved. The existing limiter supplies a server-calculated remaining wait in the existing alert; see the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md).
- **Rack styling (#488/#489/#524):** independently reviewed and [accepted for private testing](https://github.com/Caffoot/Caffoot-Lite/issues/488#issuecomment-7341165308), with both original screenshots approved. See the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Racks.md). Existing focus issue #525 and 320px overflow #526 remain deferred.

The [draft maintenance notes](../Release-Notes-v2.2.1.md) describe the combined changes. All five approved screenshots have captions, accessible alt text and [source provenance/checksums](../how-tos/features-and-instructions/v2.2.1/screenshots/README.md). Earlier accepted evidence remains valid only within its recorded scope; actual integration checks and exact revision belong in the combined draft PR.

Stop at that draft for independent review and separate owner approval of the exact-revision private Raspberry Pi ARM64 acceptance build and deployment. Combined functional acceptance, full CI at Ready For Review, outstanding native/physical-device/screen-reader checks and all existing release safeguards remain required. #521, #525, #526 and Milestone 02 are outside this task. No production changes, merge, publication or website changes are authorised.
