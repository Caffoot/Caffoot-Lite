# Caffoot Lite — Working Instructions

The product owner decides what is built, how it behaves and when it is released. Read the approved GitHub issue, relevant source and tests before changing anything.

## Development

- Follow the approved design and scope exactly. Ask before changing behaviour, architecture, dependencies or the agreed plan. Preserve working features, security, permissions, data, APIs, URLs and compatibility.
- Keep the code, repository and development process simple, accurate and readable by humans. Use the existing HTML/CSS/JavaScript and Python/SQLite architecture. Do not add speculative work, duplicate records, audit machinery or administrative files. Use GitHub issues for decisions, PRs for changes, Actions for test results. Keep genuinely necessary fixtures and documentation; use revision-pinned Git history for superseded development material.
- Test the affected functionality, including relevant permissions, persistence, accessibility and security. Reuse valid accepted results. Never repeat a passed test or capture without a technical reason. Do not confuse skipped or blocked checks with passes. Report exact results and limitations. Review the changes, complete the relevant checks and obtain product-owner approval before merging. Additional independent reviews are only required when explicitly requested by the product owner.
- For each agreed application release, create one temporary version-named development branch (for example, `v2.3.0`) from current `main` and use one consolidated draft PR into `main`. Complete approved feature work, documentation, affected tests, integrated release preparation and private owner acceptance on that branch. Commit and push coherent checkpoints. Do not merge individual features into `main` during development. Obtain explicit merge approval, then separate publication approval. Verify publication and remove the release branch afterwards. See the [release development diagram and procedure](docs/standards/Security-Fixes-and-Releases.md#release-development-branch). Manually select the affected application test groups in Application Backend Tests and Application Browser Tests; validate the affected paths once and reuse applicable results. Ready For Review does not require another full application run. Documentation and security checks remain automatic, and release verification runs all retained checks. Do not poll CI during coding, rerun unrelated suites or bypass required checks. Do not push directly to `main` without separate approval and full required checks.
- If the owner or assistant says work is too complicated, stop the repeated procedure and choose the simplest safe supported route. Obtain approval before materially changing the agreed scope, verification method or security boundary. Cloud desktop/computer use and resource-intensive deviations require explicit prior approval.
- Never invent results or claim completion without verification. Use clear British English. Report blockers immediately.

## Documentation

- Write approachable, thorough British English for first-time users; explain terminology and purpose.
- Maintain **version-specific truth**: guidance for future versions stays clearly identified until release finalisation; archived guidance describes its own version. Do not claim unverified installation, upgrade, backup, recovery or release results.

Write complete, practical user and administrator instructions alongside feature changes: prerequisites, permissions, navigation, fields, actions, expected outcomes, cancellation, examples, troubleshooting and relevant safety/privacy limits. Use genuine approved correct-version desktop light-theme screenshots with accessible alt text and captions. Preserve originals and provenance through stable references; do not invent screenshots or claim unverified results. All user-facing content, including administrative and audit details, must be human-readable rather than raw JSON or internal structures.

Maintain current installation/configuration, help links, README, release notes, architecture and contribution guidance. Keep published historical guides and compatibility URLs valid. Use Git history for completed internal development records, not duplicated active registers. Preserve dependencies of automated checks and release tooling. Do not make destructive changes without owner approval.

## Release

- Work against the agreed target version; keep candidate status truthful and public releases unchanged until separately authorised. Complete required functional, security, Docker, browser, native/manual, migration/recovery and documentation checks or obtain explicit owner disposition of a genuine gap. Do not weaken release checks.
- For authorised private Pi acceptance follow the [existing runbook](docs/development-guide/Private-Raspberry-Pi-Acceptance.md); verify production/test isolation and the exact revision and architecture. Never invent a deployment route.
- Before release, review version/configuration/help links, remove obsolete candidate notices only when authorised, run strict publication preflight and required CI against the final revision. Keep prior version compatibility. Obtain separate owner approval for merging, tagging, publishing images/releases, website deployment and analytics activation. Verify public image availability and platforms after publication before advertising availability.
- Website content comes from approved version-specific application documentation; website changes and deployment are separately authorised.

## Current release and next work

**Caffoot Lite v2.2.2 is published at schema 32.** AMD64 and ARM64 images are available, with unauthenticated registry manifest access verified. See [Development Status](docs/development-guide/Development-Status.md) for release evidence and remaining limitations.

New documentation changes require affected checks and existing mandatory CI. The published v2.2 baseline and its historical records remain preserved. Keep `main` as the only permanent branch. Follow the release development branch policy above; separate approved documentation-only tasks may use temporary task branches, removed after accepted merges. Use one issue per genuine task, issues for decisions, pull requests for changes, Actions for automated verification and Git history for superseded development material. Preserve open future requests, planned improvements and unresolved bugs. Do not duplicate planning or evidence.

Read [Development Status](docs/development-guide/Development-Status.md) and the approved issue for the next task. The existing release safeguards and accepted limitations remain in force; completed milestone procedures do not authorise new work.
