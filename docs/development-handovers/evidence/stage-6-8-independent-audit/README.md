# Independent v2.2 Audit — Running Checkpoint

Audit started 30 November 2026. **In progress: no audit pass, release approval or remediation is claimed.** This evidence-only branch targets `milestone-1` under [#443](https://github.com/Caffoot/Caffoot-Lite/issues/443) and [owner execution authority](https://github.com/Caffoot/Caffoot-Lite/issues/443#issuecomment-7279149582). Findings require separate owner decisions. Do not close #443, promote or merge this PR, alter runtime/tests/existing guidance, finalise, deploy, publish or activate analytics.

## Exact revision checkpoint

| Item | Verified revision |
| --- | --- |
| Application `milestone-1` remote and detached checkout before audit branch | `2c85fbf44f3cefcc924ad138eee32cc3303bc284` |
| Frozen executable | `4c72ffcc6b0799098b3119c0bf577082783f50e2` |
| Published v2.1 baseline object | `c3237114108cad9f7d4e57657b6aed5e0091a5ef` |
| Website accepted draft PR #32 head and local checkout | `7e6c4d9ffd6c788c3a8cde886abab3430794e9c9` |
| Permanent design archive remote branch | `2929951c9a5db559a8eefa9b558f3fdc8045dad9` |

`git diff 4c72ffcc..2c85fbf4 -- backend interface inventory.html setup.html assets Dockerfile compose.yaml scripts tests` showed only added `tests/fixtures/final_schema32_recovery.py` and `tests/test_final_schema32_recovery.py`; no runtime edits. Schema 32 was subsequently confirmed in source and the running fictional fixture. Website PR #32 is open, draft and unmerged. Read both pinned AGENTS.md, application CONTRIBUTING.md and all four #443 comments, including additions 7185179385, 7185504577, 7188395827. The saved approved-specifications.md indexes the reviewed authority and supersessions; full implementation conformance is outstanding. Historical proposals do not supersede later approved behaviour.

## Coverage register

| ID | Requirement | State | Evidence / next action |
| --- | --- | --- | --- |
| AUTH | #443 and additions; latest #351/#496 authority; Stages 1–6 specs/designs | Completed source index; conformance outstanding | approved-specifications.md; continue implementation-to-spec verification. |
| CODE | Whole application backend/frontend/schema/migrations/tests/tooling, design conformity and defects | Partial | source-document-file-register.tsv; complete unreviewed backend/frontend/schema/migrations/tests. |
| SEC | Real isolated UI/API security, complete role/membership/feature/history/sharing matrix | Partial | security-runtime.md/runtime-results.json; continue uncovered UI/API/security permutations. |
| STORE | Active/legacy browser storage, reachability, residual keys/cache/logout/switch/revocation/session isolation | Partial | Initial partial and resumed Chromium evidence; full legacy source reachability outstanding. |
| UI | Naming/readability/function indexes/comments/British English/accessibility/approved designs/dates/timezones | Partial | Partial Chromium render/escape observations only; complete design/accessibility/standards review. |
| DOC | Every current public document/config/template, v2.1 compatibility and representative actual procedures | Partial | DOC-001 confirmed; exhaustive file semantic/procedure review outstanding. |
| IMG | Every current v2.2 documentation screenshot: provenance/version/UI/permissions/alt/caption/privacy/approval | Partial | 224 distinct images/255 placements enumerated; visual/provenance/approval review outstanding. |
| REL | Complete v2.1→v2.2 inventory vs approved issues/merged PRs/source/evidence and release notes | Outstanding | Complete inventory reconciliation against baseline/requirements/PRs/source/evidence. |
| WEB | Corresponding accepted private website content and provenance accuracy | Partial | 298 independent integrity comparisons passed; factual completeness outstanding. |
| DEPLOY | Docker/Portainer/HTTPS/TZ/install/upgrade/schema32/persistence/import/recovery/rollback | Partial | deployment-recovery.md;42 focused tests passed; accepted recovery evidence reused; finish register. |
| REPORT | Consolidated traceable findings, severity/repro/evidence/impact/minimal fix/reverification/disposition | Partial | report.md/findings.md are interim; audit gate not passed. |
| REMOTE | Early and regular evidence-only checkpoints/draft PR/remote verification/#443 handover | Completed checkpoints; ongoing | PR505 draft; remote verified cf909a80→fa236180→cfd8c908→6572f2a5; continue coherent checkpoints. |

## Evidence rules and accepted limits

Use one isolated disposable development application environment and fictional data only. No owner Pi/private installation/production data/genuine credentials, new dependencies/scanners or cloud desktop alternative. Actual browser coverage must be recorded separately for Chromium, Firefox and WebKit; automated WebKit never establishes native Safari. Reuse applicable accepted native Safari/Pi and stopped-volume recovery evidence without inventing native ARM64, off-host, active-writer or actual private-export verification. Do not repeat recovery rehearsal without a specific technical reason.

States are completed/pass, failed, partial, outstanding, blocked or deferred, with evidence. Prior acceptance is labelled reused evidence and does not replace independent coverage. Public evidence must exclude credentials, private data and exploitable secrets; follow SECURITY.md for sensitive findings.

## Resume from this checkpoint

1. Verify this branch remote head and exact application/website baselines; preserve all completed section evidence.
2. Read section reports as they appear: security-runtime.md, frontend-storage.md, docs-review.md, release-website.md, deployment-recovery.md and approved-specifications.md.
3. Continue only outstanding rows; record exact commands/results and scope limits, commit/push coherent evidence sections immediately and verify the remote head.
4. Consolidate report and findings register; report actual completion or exact blockers in #443 with draft PR and evidence revision. Stop for independent review and owner decisions before corrections or further release activity.
