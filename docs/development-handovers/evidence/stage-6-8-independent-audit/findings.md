# Findings and coverage limitations — running register

Candidate `2c85fbf44f3cefcc924ad138eee32cc3303bc284`. This is a partial audit. No critical/high defect is confirmed in completed probes; that is not evidence that remaining source or workflows are safe. No remediation authorised or performed.

## DOC-001 — Current documentation register incorrectly reports #496 open

- Severity: Low; repository current-status accuracy.
- Reference: docs/development-guide/Milestone-01-Documentation-Register.md:5, under Current Reconciliation — 30 November 2026. It says “#496 remains open for independent review and owner acceptance”. Line7 also retains pending acceptance language.
- Evidence/reproduction: read this current section at the candidate; compare #496 API state=closed, state_reason=completed, closed_at2026-11-30T12:53:24Z and owner closure7279061304. #3517279000010 records integrated Stage6.7 acceptance. Saved approved-specifications.md supplies the controlling source index.
- Impact: misleading current handover/gate status; no demonstrated security/data loss or broken end-user task.
- Minimal proposed correction: separately authorised correction to current-status statements and pointers, preserving dated historical pending records and all original images/evidence. Review the related current AGENTS/Development-Status paragraphs for the same reconciliation, without globally rewriting history.
- Verification after correction: read current register/status against exact owner acceptance/closure records; check links and confirm dated historical evidence unchanged.
- Proposed disposition: owner review; low-severity correction. Not independently classified as a material release-blocking documentation defect on current evidence.

## HARNESS-001 — MFA enrolment expected status and invalid fictional secret

- Classification: audit harness error, resolved in scratch; not a product finding.
- Evidence: runtime-results.json retains one mismatch, expected401/observed200 for required enrolment. backend/server.py:774 and tests/test_required_mfa_http.py:87 establish approved200 challenge without cookie. Separate correct challenge probe passed.
- Fictional MFA secret was below the20-byte minimum; only fictional fixture values replaced with generated valid secrets. No code/test correction. Later actual password+MFA login passed. Do not count the initial stop as a product vulnerability or silently omit it.

## COVERAGE-001 — Firefox/WebKit executables unavailable

- Classification: environment coverage limitation; no product severity assigned.
- Neither engine ran independently in this audit. Chromium156.0.8078.79 ran via installed tooling. Prior accepted automated engines/native Safari/Pi evidence is explicitly separate.
- Minimum resolution if new independent engine runs are required: provision the project's existing pinned Firefox/WebKit runtimes in this disposable environment, or obtain owner approval for that narrowly scoped installation. No dependency/scanner/architecture addition, cloud desktop or alternate environment is authorised by this finding. Retain completed checks rather than repeating them.

## COVERAGE-002 — Remaining mandatory review

Full backend/frontend/schema/migration/tests semantic review, complete standards/accessibility/design checks, all current documentation/configurations and representative actual procedures, all224 image visual/provenance/permissions/privacy/approval checks, complete v2.1→v2.2 issue/PR/source/evidence release reconciliation, accepted website factual completeness and remaining runtime/UI security permutations are outstanding. The final independent audit gate is not satisfied. This coverage gap must not be represented as a completed audit or an application defect. See README.md, security-runtime.md and source-document-file-register.tsv for exact next work.

## COVERAGE-003 — Approved browser provisioning blocked by managed capabilities

Owner approved pinned binaries and minimal runtime libraries. Binaries installed; Firefox standalone launch works with writable cache but page creation hits content sandbox crashes; WebKit lacks six OS libraries. Non-root account has neither sudo nor documented managed package helper, so approved installation cannot be completed. See environment-blocker.md and exact retained logs. This is an environment blocker, not an application security finding or automatic approval rejection. Requires supported environment provisioning, not renewed authorisation for already approved scope. No Firefox/WebKit application UI pass claimed.
