# Findings and coverage limitations — running register

Candidate `2c85fbf44f3cefcc924ad138eee32cc3303bc284`. This is a partial audit. No critical/high defect is confirmed in completed probes; that is not evidence that remaining source or workflows are safe. No remediation authorised or performed.

## DOC-001 — Current documentation and release registers incorrectly report #496 open

- Severity: Low; repository current-status accuracy.
- Reference: docs/development-guide/Milestone-01-Documentation-Register.md:5, under Current Reconciliation — 30 November 2026. It says “#496 remains open for independent review and owner acceptance”. Line7 also retains pending acceptance language.
- Evidence/reproduction: read this current section at the candidate; compare #496 API state=closed, state_reason=completed, closed_at2026-11-30T12:53:24Z and owner closure7279061304. #3517279000010 records integrated Stage6.7 acceptance. Saved approved-specifications.md supplies the controlling source index.
- Additional independently confirmed reference: docs/development-guide/Milestone-01-Release-Inventory.md:7, Current Release Reconciliation —30 November2026, says “#496 remains open until independent review and owner acceptance of the four approved illustrations”. Same closed-issue evidence and disposition apply.
- Impact: misleading current handover/gate status; no demonstrated security/data loss or broken end-user task.
- Minimal proposed correction: separately authorised correction to current-status statements and pointers, preserving dated historical pending records and all original images/evidence. Review the related current AGENTS/Development-Status paragraphs for the same reconciliation, without globally rewriting history.
- Verification after correction: read current register/status against exact owner acceptance/closure records; check links and confirm dated historical evidence unchanged.
- Proposed disposition: owner review; low-severity correction. Not independently classified as a material release-blocking documentation defect on current evidence.

## HARNESS-001 — MFA enrolment expected status and invalid fictional secret

- Classification: audit harness error, resolved in scratch; not a product finding.
- Evidence: runtime-results.json retains one mismatch, expected401/observed200 for required enrolment. backend/server.py:774 and tests/test_required_mfa_http.py:87 establish approved200 challenge without cookie. Separate correct challenge probe passed.
- Fictional MFA secret was below the20-byte minimum; only fictional fixture values replaced with generated valid secrets. No code/test correction. Later actual password+MFA login passed. Do not count the initial stop as a product vulnerability or silently omit it.

## COVERAGE-001 — Accepted Firefox/WebKit managed-environment blocker

- Classification: outstanding browser-engine application coverage; no product severity assigned.
- Pinned binaries downloaded under earlier owner approval. Firefox page creation failed in the content sandbox; WebKit host libraries are absent. No independent Firefox/WebKit application journey passed. Chromium remains supported; previous native Safari/Pi evidence is separately reused.
- The owner now accepts the recorded managed-environment blocker and explicitly prohibits retries, installation workaround investigation, sandbox weakening or environment replacement. Do not propose further provisioning in this audit. Preserve affected coverage for separate owner/environment resolution and continue all unblocked scope. environment-blocker.md retains original logs and approvals.

## COVERAGE-002 — Remaining mandatory review

Full backend/frontend/schema/migration/tests semantic review, complete standards/accessibility/design checks, all current documentation/configurations and representative actual procedures, all224 image visual/provenance/permissions/privacy/approval checks, complete v2.1→v2.2 issue/PR/source/evidence release reconciliation, accepted website factual completeness and remaining runtime/UI security permutations are outstanding. The final independent audit gate is not satisfied. This coverage gap must not be represented as a completed audit or an application defect. See README.md, security-runtime.md and source-document-file-register.tsv for exact next work.

## COVERAGE-003 — Approved browser provisioning blocked by managed capabilities

Owner approved pinned binaries and minimal runtime libraries. Binaries installed; Firefox standalone launch works with writable cache but page creation hits content sandbox crashes; WebKit lacks six OS libraries. Non-root account has neither sudo nor documented managed package helper, so approved installation cannot be completed. See environment-blocker.md and exact retained logs. This is an environment blocker, not an application security finding or automatic approval rejection. Requires supported environment provisioning, not renewed authorisation for already approved scope. No Firefox/WebKit application UI pass claimed.

## A11Y-001 — Department editor dismissal loses keyboard focus

- Severity: Low; keyboard navigation/accessibility defect.
- References: interface/staff-directory.js:329 openDepartmentDialog, :339 closeDepartmentDialog, :474 Escape handler. The dialog is appended to main content and removal does not retain/restore its opener. Other shared role-dialog Tab trapping does apply; do not claim focus can escape the open dialog.
- Reproduction/evidence: in Chromium156 at candidate, open `/inventory#departments` as an authorised administrator, focus Production's Manage button and activate with Enter. Initial focus correctly enters Department Name; Shift+Tab from header Close correctly wraps to Save Department. Press Escape. The modal disappears, activeElement becomes BODY and next Tab goes to My Equipment in the sidebar rather than the originating Manage. department-keyboard-results.json preserves the observed failed focus-return check with overall harness execution success.
- Impact: keyboard users lose their working location after dismissing the editor and must traverse navigation again. No unauthorised save, permission leakage or data loss demonstrated. Not classified as a release-blocking broken required data journey on this evidence.
- Minimal proposed correction: separately authorised preservation of the actual opener and focus restoration on Department Close/Cancel/Escape (safe fallback if detached), following existing account/role dialog patterns. No correction performed.
- Verification after correction: keyboard-only open/Tab/Shift+Tab/Escape/Close/Cancel from list and Details; confirm no save on dismissal, appropriate focus return and surviving modal/permission behaviour. Firefox/WebKit/native accessibility verification remains outstanding.
- Proposed disposition: owner review for a narrow accessibility correction.


### Related current-status reconciliation observation (not a third confirmed finding)

ROADMAP.md (28 November current wording) describes native/manual and recovery checks broadly as outstanding; the current Development-Status.md section retains pre-integration Stage 6.7 pending language. Compare with accepted #351/#496/PR504 evidence at correction/finalisation, state precisely what is accepted versus genuinely unverified, and preserve historical sections. The broad roadmap wording can refer to real remaining limitations, so do not label it a new product defect or authorise a rewrite. Existing DOC-001/A11Y-001 remain the confirmed findings.
