# v2.2 release review

**Incomplete; not release approval.** Candidate `2c85fbf44f3cefcc924ad138eee32cc3303bc284`; frozen executable `4c72ffcc6b0799098b3119c0bf577082783f50e2`, schema 32. The owner has directed removal of unnecessary repository administration, retaining required checks. Detailed existing results, registers, logs and review limitations remain accessible in [the original review checkpoint](https://github.com/Caffoot/Caffoot-Lite/tree/8f1abd6413bfae802f3895767e45d6504b14540e/docs/development-handovers/evidence/stage-6-8-independent-audit). They need not be copied into the active tree. Decisions remain in [issue #443](https://github.com/Caffoot/Caffoot-Lite/issues/443).

## Verified work already available

- Previous accepted exact-runtime CI: [Chromium, Firefox, WebKit](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46180752891), [backend](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46180752840), [Docker](https://github.com/Caffoot/Caffoot-Lite/actions/runs/46180752948). Comparison confirmed unchanged executable source, assets, deployment and workflows. These are prior checks, not newly executed independent browser tests.
- Independent source review of backend/server/domain and schema helpers, storage reachability and targeted frontend trust boundaries; actual HTTPS account, MFA, role, session, recovery and privacy checks; Chromium ticket and sharing journeys. Scope, harness mismatch and limits in the [original report](https://github.com/Caffoot/Caffoot-Lite/tree/8f1abd6413bfae802f3895767e45d6504b14540e/docs/development-handovers/evidence/stage-6-8-independent-audit/report.md).
- Accepted native Safari/Pi and local AMD64 schema 10→32 stopped-volume recovery/rollback results reused; native ARM64 recovery, off-host/host-loss, hot/active writer/crash/sidecars, graceful shutdown and private production export remain unverified within recorded limits.
- All 224 guide image identities and 255 placements reconciled by existing checks; all 19 contact sheets inspected; four Stage 6.7 original images inspected. Key current guide claims and headings reviewed; 131 local document paths resolved. This is not an exhaustive independent semantic or full-resolution inspection. Accepted website private package and 298 byte comparisons preserved; historical preview copies removed separately without changes to the current website or fixtures.

## Findings

- **DOC-001 (low): corrected in repository clean-up, pending final review.** The superseded documentation and release registers have been removed from the active tree; the current Development Status and handover record the accepted closure of #496. Original records remain in Git history.
- **A11Y-001 (low):** closing the Department editor with Escape loses keyboard focus. Restore focus to its opener following existing patterns if separately authorised, and verify Close/Cancel/Escape and no unintended save.
- [Original findings and reproduction](https://github.com/Caffoot/Caffoot-Lite/tree/8f1abd6413bfae802f3895767e45d6504b14540e/docs/development-handovers/evidence/stage-6-8-independent-audit/findings.md). No product corrections in this cleanup.

## Before release

Finish only genuinely outstanding release-risk checks and obtain owner disposition of remaining scope. New independent Firefox/WebKit app execution was blocked by managed sandbox/host-library limitations; the owner prohibits retries or weakened safeguards. Prior accepted CI is not new independent execution. Record the owner's disposition explicitly. Do not mark incomplete reviews passed. Preserve the strict finalisation, final-head CI, owner acceptance, merge, publication and separate website deployment gates. No promotion, merge, runtime change, deployment or release in this cleanup.

The detailed unfinished scope and completed results remain in the pinned checkpoint above; administrative registers are not required as active duplicates. No additional Codex assignment.
