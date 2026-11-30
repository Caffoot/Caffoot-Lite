# Caffoot Lite — working instructions

The product owner decides what is built, how it behaves and when it is released. Read the approved GitHub issue, relevant source and tests before changing anything.

## Development

- Follow the approved design and scope exactly. Ask before changing behaviour, architecture, dependencies or the agreed plan. Preserve working features, security, permissions, data, APIs, URLs and compatibility.
- Keep the code, repository and development process simple, accurate and readable by humans. Use the existing HTML/CSS/JavaScript and Python/SQLite architecture. Do not add speculative work, duplicate records, audit machinery or administrative files. Use GitHub issues for decisions, PRs for changes, Actions for test results and one concise active handover for continuity. Keep genuinely necessary fixtures and documentation; use revision-pinned Git history for superseded development material.
- Test the affected functionality, including relevant permissions, persistence, accessibility and security. Reuse valid accepted results. Never repeat a passed test or capture without a technical reason. Do not confuse skipped or blocked checks with passes. Report exact results and limitations. Independent review and owner acceptance remain separate.
- Commit and push coherent checkpoints to the authorised development branch. Keep PRs draft during development; Ready For Review triggers the existing full CI. Do not poll CI during coding, rerun unrelated suites or bypass required checks. Do not push directly to the integration branch without separate approval and full required checks.
- If the owner or assistant says work is too complicated, stop the repeated procedure and choose the simplest safe supported route. Obtain approval before materially changing the agreed scope, verification method or security boundary. Cloud desktop/computer use and resource-intensive deviations require explicit prior approval.
- Never invent results or claim completion without verification. Use clear British English. Report blockers immediately.

## Documentation

- Write approachable, thorough British English for first-time users; explain terminology and purpose.
- Maintain **version-specific truth**: unreleased v2.2 guidance stays draft; archived guidance describes its own version. Do not claim unverified installation, upgrade, backup, recovery or release results.

Write complete, practical user and administrator instructions alongside feature changes: prerequisites, permissions, navigation, fields, actions, expected outcomes, cancellation, examples, troubleshooting and relevant safety/privacy limits. Use genuine approved correct-version desktop light-theme screenshots with accessible alt text and captions. Preserve originals and provenance through stable references; do not invent screenshots or claim unverified results. All user-facing content, including administrative and audit details, must be human-readable rather than raw JSON or internal structures.

Maintain current installation/configuration, help links, README, release notes, architecture and contribution guidance. Keep published historical guides and compatibility URLs valid. Use Git history for completed internal development records, not duplicated active registers. Preserve dependencies of automated checks and release tooling. Do not make destructive changes without owner approval.

## Release

- Work against the agreed target version; keep candidate status truthful and public releases unchanged until separately authorised. Complete required functional, security, Docker, browser, native/manual, migration/recovery and documentation checks or obtain explicit owner disposition of a genuine gap. Do not weaken release checks.
- For authorised private Pi acceptance follow the [existing runbook](docs/development-guide/Private-Raspberry-Pi-Acceptance.md); verify production/test isolation and the exact revision and architecture. Never invent a deployment route.
- Before release, review version/configuration/help links, remove obsolete candidate notices only when authorised, run strict publication preflight and required CI against the final revision. Keep prior version compatibility. Obtain separate owner approval for merging, tagging, publishing images/releases, website deployment and analytics activation. Verify public image availability and platforms after publication before advertising availability.
- Website content comes from approved version-specific application documentation; website changes and deployment are separately authorised.

## Current release and next work

Unreleased v2.2; integration branch `milestone-1`; frozen executable `4c72ffcc6b0799098b3119c0bf577082783f50e2`, schema 32. Follow [milestone #351](https://github.com/Caffoot/Caffoot-Lite/issues/351), [release review #443](https://github.com/Caffoot/Caffoot-Lite/issues/443) and the [active handover](docs/development-handovers/milestone-01.md). Preserve all approved product behaviour and outstanding release safeguards. Detailed earlier decisions, including approved design and Service Desk access, remain in [the preceding instructions](https://github.com/Caffoot/Caffoot-Lite/blob/8f1abd6413bfae802f3895767e45d6504b14540e/AGENTS.md) and their controlling issues. Do not treat historical administrative procedures as new work.
