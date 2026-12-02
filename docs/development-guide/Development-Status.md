# Development Status

## Current Boundary — 30 November 2026

Caffoot Lite **v2.2**, schema 32, is published and is the development baseline. Keep `main` as the only permanent branch; use temporary task branches when required and delete them after accepted merges. Issues hold decisions, pull requests hold changes, Actions holds automated verification and Git history holds superseded development material.

The [release notes](../historical/release-notes/Release-Notes-v2.2.md) describe delivered functionality and accepted verification limits. The [release acceptance record](../historical/development-handovers/v2.2.md) remains because release preflight requires it. It is a historical record, not current work or approval for another release.

Preserve all open future requests, planned improvements and unresolved bugs. Agree each new task in its own issue; no feature is approved merely because it appears on the [roadmap](../../ROADMAP.md). [CONTRIBUTING.md](../../CONTRIBUTING.md) and the [development guide](README.md) define the existing contributor standards.

[Previous detailed development status](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Development-Status.md), [historical releases](../historical/README.md) and version-specific guides remain available. New merges, releases, publication and deployment require their own approvals and checks.

## v2.2.1 Stage 3 — Sign-In Feedback, Unreleased

[#517](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7337899440) authorises the existing technical plan: reuse the limiter and show server-calculated remaining wait in the existing sign-in feedback area, including required MFA enrolment. See the [unreleased instructions](../how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md) and [maintenance notes](../Release-Notes-v2.2.1.md). This separate task branch implements #517 only, against main; earlier accepted revisions and screenshots are preserved for later integration.

Stage 2 is [formally accepted](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7339544345). The original #516 failure was not reproduced; no authentication correction is authorised. Focused results, screenshot provenance and integration reconciliation belong in #517 and its draft PR. Independent review, owner acceptance of this implementation and any new documentation screenshot, and final release safeguards remain outstanding. No #521 development, merge, deployment or publication is authorised here.
