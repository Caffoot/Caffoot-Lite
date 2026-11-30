# Milestone 01 — v2.2 handover

**Unreleased v2.2**, schema 32. Integration branch `milestone-1`; accepted frozen executable `4c72ffcc6b0799098b3119c0bf577082783f50e2`. Integration before cleanup `2c85fbf44f3cefcc924ad138eee32cc3303bc284`. Application [PR #505](https://github.com/Caffoot/Caffoot-Lite/pull/505) and website [PR #32](https://github.com/Caffoot/Caffoot-Website/pull/32) remain draft. Owner decisions: [milestone #351](https://github.com/Caffoot/Caffoot-Lite/issues/351), [documentation #366](https://github.com/Caffoot/Caffoot-Lite/issues/366), [release review #443](https://github.com/Caffoot/Caffoot-Lite/issues/443), [website #30](https://github.com/Caffoot/Caffoot-Website/issues/30).

## Completed

- [Documentation batches and repository preparation](https://github.com/Caffoot/Caffoot-Lite/issues/366#issuecomment-7228963307) accepted. [Final native acceptance](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7275947519) covers Tests 1–108 and affected corrections within recorded limits; original Test 105 failure was corrected and reaccepted in #481. See the original record for #382 and other deferred/disposed cases.
- [Integrated recovery acceptance](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7277924160): local AMD64 exact-source schema 10→32 upgrade, complete stopped-volume restoration and matching-image rollback with fictional data. No native ARM64/Pi recovery, off-host/host-loss, hot/active-writer/crash/sidecar or graceful-shutdown verification. [Private production exports remain unverified](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7277941342); Test 101 owner-reported, raw output not supplied.
- Prior accepted exact-runtime CI: [Chromium/Firefox/WebKit](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46180752891), [backend](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46180752840), [Docker](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46180752948). Reuse valid results, not repeat accepted work.
- [Website Batches 1–8](https://github.com/Caffoot/Caffoot-Website/issues/30#issuecomment-7275776581) and [Stage 6.7](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7279000010) accepted. #496 [closed](https://github.com/Caffoot/Caffoot-Lite/issues/496#issuecomment-7279061304). [Current private website package](https://github.com/Caffoot/Caffoot-Website/tree/7e6c4d9ffd6c788c3a8cde886abab3430794e9c9/tools/website-sync/review/stage-6-7) remains unreleased, with analytics off. The authoritative app content pin is `943873c317141d2bb23255ced0bcb4e181d29b01`.

## Next

Finish authorised repository simplification. The [release review](evidence/stage-6-8-independent-audit/report.md) is incomplete; resolve or explicitly dispose of DOC-001 and A11Y-001 and remaining material risk/coverage. New independent Firefox/WebKit execution blocked; do not retry or weaken safeguards. Prior CI is separate evidence.

After owner acceptance, separately authorised finalisation must reconcile candidate notices, prepare public tag references in matching Portainer examples, pin Help & Guides to final version-specific documentation, run strict exact-revision preflight and required final-head CI, and archive this handover only when acceptance is genuinely complete. Obtain separate approvals for merge, publication, website deployment and analytics. Verify the published image platforms and availability before advertising it. No new features or repeated audits.

## Earlier records

The [original detailed handover](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/milestone-01.md) and [release-transition inventory](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/stage-6-7/publication-transition-inventory.json) remain in Git history, including original checks, scope and limitations. Do not duplicate them.
