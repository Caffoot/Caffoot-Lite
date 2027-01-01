# Contributing To Caffoot Lite

Thank you for helping improve Caffoot Lite. Whether you report a problem, suggest a feature, improve a guide or write code, you're welcome here. The same standards apply to maintainers and community contributors.

- Found a possible security problem? [Report it privately](SECURITY.md). Keep sensitive details out of public issues.
- Want to suggest a change? [Check the scope with Steve](#start-with-an-agreed-scope) before you start.
- Improving a guide? Read the [writing standard](AGENTS.md#documentation-writing-standard) and [what each guide needs to cover](#mandatory-long-form-user-and-administrator-guides).
- Preparing a contribution? [Check the affected work](#focused-development-checks-and-final-regression) and [prepare your pull request](#before-opening-a-pull-request).

## Who Is Caffoot Lite For?

Caffoot Lite is designed for small businesses with up to 50 employees and home lab enthusiasts. It helps them document and manage their infrastructure, equipment and everyday work without the cost or complexity of an enterprise management platform. Large enterprises and data centres are not our target market. The employee figure describes our intended audience, not a software-enforced limit.

**Powerful when needed, simple by default.** Useful capabilities should make everyday work easier, not require users to learn unnecessary technical distinctions or administrative processes.

Before proposing or designing a feature, ask:

- Does it solve a genuine problem for a small business or home lab?
- Is it proportionate to the needs of those users, rather than justified only by a specialist enterprise or data centre use case?
- Can the ordinary task be completed with fewer fields, decisions or steps, using familiar application controls?
- Can existing features or optional details meet the need without duplicating records or workflows?
- Does the benefit justify the complexity of using, documenting, testing and maintaining it?

Keep optional details optional; use clear language and sensible, safe workflows. Avoid unnecessary confirmations and warnings, especially where Caffoot Lite only records information rather than configuring external equipment. Retain genuine security, privacy, permission, data integrity, recovery and destructive-action safeguards. Simplicity never means bypassing them.

Read this section before reviewing a feature request, agreeing a design or starting implementation. In the existing GitHub issue, briefly explain the benefit to our intended users and the simplest supported approach. If a proposal does not fit, stop and discuss it with Steve before proceeding. Apply the same test to existing roadmap proposals; scheduling alone does not establish that a feature is needed. Do not remove existing functionality, change saved data or redesign approved workflows without Steve's explicit approval.

## Start With An Agreed Scope

Start with the [roadmap](ROADMAP.md) and [Development Status](docs/development-guide/Development-Status.md). Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) to find out which versions you can download.

For v2.3.4, see the [provisional development plan](https://github.com/Caffoot/Caffoot-Lite/issues/638) and [immutable test record](https://github.com/Caffoot/Caffoot-Lite/blob/1dacf8beffaa75a6f8dc610a4485dfedb25516f3/docs/development-handovers/v2.3.4-Tests.md). See the [v2.3.4 historical acceptance record](docs/historical/development-handovers/v2.3.4.md) and the [v2.3.3 acceptance record](docs/historical/development-handovers/v2.3.3.md) for their respective verification and limitations.

Before making changes to the code or documentation, read the [project working instructions](AGENTS.md) and the [development guide](docs/development-guide/README.md). Familiarise yourself with the relevant code, tests and decisions already agreed for the work.

Check [existing feature requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) before opening an [issue](https://github.com/Caffoot/Caffoot-Lite/issues/new/choose). Use one issue per feature or improvement. Steve agrees what to build, how it should behave and when it is ready. Record decisions, scope changes and acceptance in that issue. Keep pull requests focused on the agreed work; don't start speculative features, unsolicited audits or unrelated architectural changes.

## How We Write For Our Community

Use clear, friendly British English in issues, pull requests, guides, release notes and code comments. Explain unfamiliar terms, put the reader's needs first and link to existing evidence rather than copying it. Keep records concise. Write for people, not for an AI tool.

### Before Posting An Issue Or Pull Request Update

- Explain what changed and why it matters to the reader.
- Say what was checked, whether it passed and what remains untested. Link to evidence instead of copying logs or internal shorthand.
- Make the current position and next decision clear. Never imply a proposal is approved, a skipped test passed or a release is published when it isn't.

Maintainers and reviewers check the writing as well as the code. People reporting problems or asking for help can write in their own words. Preserve completed historical records rather than rewriting them for tone.

## AI-Assisted Development And Review

Caffoot Lite is developed with AI-assisted coding and documentation tools. Steve decides the features, design and scope, reviews and tests changes, and approves their acceptance, merge and release. Community contributions may also use AI assistance; the contributor remains responsible for understanding the changes, checking their accuracy and explaining how they were verified.

Review changes against the agreed requirements and relevant test evidence. Where a review is AI-assisted, automated or carried out by Steve, describe it accurately. A separate AI-assisted review is not an independent professional human security audit, and passing automated checks does not establish that the application has no vulnerabilities. State any untested areas and limitations. Report suspected security weaknesses privately using [SECURITY.md](SECURITY.md).

## Mandatory Naming And UI Standards

Choose names that explain what something is or does, not the development phase in which it was written. Follow the [Coding And Naming Conventions](docs/standards/Coding-and-Naming-Conventions.md).

- JavaScript: descriptive `camelCase` functions and variables.
- Python: descriptive `snake_case` functions, methods, modules and variables, `PascalCase` classes and `UPPER_SNAKE_CASE` constants.
- HTML/CSS: descriptive semantic `kebab-case` identifiers, classes and action hooks. Keep selectors, handlers, accessibility labels and styles aligned.
- Repository folders: descriptive lowercase hyphenated names; preserve conventional filenames and Python naming. Check every dependent reference before moving anything.
- Interface labels: Title Case for headings, navigation, tabs, controls, form and table labels and short statuses; preserve acronyms such as IPAM and MFA. Use sentence case for prose.

Avoid names such as `phase3Handler` and `tempFix`. Improve unclear historical names only within approved work, updating affected references and tests.

For applicable website work, follow the [Website Design And SEO Standards](docs/standards/Website-Design-and-SEO-Standards.md).

## Source Comments Are Public-Facing Documentation

Write comments and docstrings in plain British English for someone new to programming. Explain what code does, what it affects and why a safeguard matters. Define necessary technical terms. Avoid unexplained abbreviations, internal prompts, diary notes and development-stage references. Keep comments concise and update or remove them when they become inaccurate.

For example:

```python
# Stop two people from changing the same device at once.
# This protects the first person's changes from being overwritten.
```

## Documentation Is Part Of The Change

Update the affected guides, configuration, README, release notes and developer references alongside each change. Keep installation and recovery guidance accurate, existing links working and earlier version instructions intact.

When functions are added, removed, moved or renamed, regenerate and review the [Function Index](docs/technical-details/Function-Index.md) and update the [Function And Code Reference](docs/technical-details/Function-and-Code-Reference.md) where affected. The index is a navigation aid, not proof of unused code. Document meaningful functions and component responsibilities rather than every line.

Use one issue per genuine task, issues for decisions, pull requests for changes, Actions for automated verification and pinned Git history for superseded development material. Don't duplicate evidence or add unnecessary administrative processes. Remove obsolete development terminology from active documentation; preserve historical wording, necessary fixtures, image provenance and compatibility references.

### Mandatory Long-Form User And Administrator Guides

**Our standard for all current and future feature instructions is the comprehensive, beginner-friendly approach used in the [v2.2 guides](docs/how-tos/features-and-instructions/v2.2/README.md).** Write the relevant instructions alongside each new or materially changed feature.

1. **Purpose and starting point:** explain what the feature does, when to use it, prerequisites, settings, optional features and effective permissions.
2. **Exact on-screen guidance:** use actual accepted menu names, tabs, buttons, fields, options, validation rules and statuses.
3. **Complete numbered procedures:** explain each action and its outcome, including saving, cancellation, confirmation, rejection and conflicting or stale changes. Include connected workflows where useful.
4. **Practical examples:** use clearly fictional records and explain calculations, custody changes and access restrictions.
5. **Safety and recovery:** explain data and permission boundaries, safeguards, common errors, troubleshooting and the next useful task.
6. **Authentic illustrations:** use genuine approved correct-version desktop light-theme screenshots, descriptive captions and accessible alternative text. Preserve source and approval records separately. Do not pass off mock-ups, generated images or older interfaces as current screenshots.
7. **Version and release accuracy:** keep future-version guidance clearly identified until authorised finalisation. Never claim unverified installations, upgrades, backups, recovery, images or features. Preserve dated historical decisions and previous-version guidance.

Review instructions against the actual application and approved screens. Check links, image provenance and any deferred captures or manual checks. Obtain Steve’s approval before using older or missing captures as current publication evidence. Documentation completeness does not replace functional, security, accessibility, native/manual or release checks. Keep development notes, internal review links and screenshot-production commentary out of user instructions. Website content changes require separate approval.

## Target-Version Branch And Release Preparation Standard

Keep `main` as the only permanent branch. Agree the target version and scope with Steve, then follow the [release development branch policy and diagram](docs/standards/Security-Fixes-and-Releases.md#release-development-branch): one temporary version-named release branch and one final draft release PR into `main`. From v2.3.4 onwards, use one focused temporary issue branch and PR into the target release branch at a time. Keep the issue's decisions, review and acceptance there; link the PR and existing test evidence. For v2.3.4, remove each merged issue branch after verifying its accepted recovery checkpoint. From the next release, remove each completed temporary issue branch as part of the verified merge operation, and verify the integrated recovery checkpoint before subsequent development. The [repository-readiness gate](docs/standards/Security-Fixes-and-Releases.md#1-repository-preparation) also requires demonstrated end-to-end contributor capability and direct coordination, not routine handovers through Steve. Complete integrated verification and release preparation on the version branch before separate approval to merge into `main`. Separate approved documentation-only tasks may use temporary task branches. Keep active README, installation/configuration, guides, application help, About, roadmap, contributor and release information accurate for that target from the start. Keep protected main and published releases unchanged until separately authorised.

Use the [release checklist](docs/standards/Security-Fixes-and-Releases.md). Prepare intended live documentation at branch creation, maintain it during development and apply the [permanent documentation checks](docs/standards/Security-Fixes-and-Releases.md#mandatory-documentation-checks-for-every-release) at final acceptance for every release. Keep intended release content separate from verified publication and image availability.

### Repository Lifecycle And Mandatory Release Finalisation

- Keep version-specific guides in their permanent locations. Preserve previous releases, archived instructions, screenshots, legacy paths, anchors, pinned links and compatibility. Agree any necessary moves or destructive changes before acting.
- Use Git history for completed development handovers and evidence. Retain records required by release checks, image provenance or published documentation; keep active architecture, operational guides, source and tests available. Preserve all open future requests, planned improvements and unresolved bugs.
- Before publication, reconcile every active candidate notice, version, guide link and image reference; preserve truthful historical and compatibility text. Pin Help & Guides to the accepted guide revision. Run strict publication preflight and the existing mandatory checks against the final revision. Review the changed files and obtain Steve’s acceptance; unresolved notices or links block release.
- Preserve the protected-main, version, collision, exact-revision, security, architecture and public-access safeguards. Never weaken checks without separately approved scope. Obtain separate approvals for merge, tagging, publication, website deployment and analytics. Verify the public image and platforms before advertising availability.

## Protect Existing Installations

Preserve existing behaviour, data, permissions, security and self-hosted compatibility. Changing an API key, export format, database field or other public contract requires separate compatibility review, migration planning and approval. Review permissions and MFA on the server, not just in visible controls. Consider affected editing rights, device reservations, persistence, recovery and concurrent users.

## Security Fixes And Published Releases

Report possible security weaknesses privately through [SECURITY.md](SECURITY.md), never a public issue. Follow the [security and release checklist](docs/standards/Security-Fixes-and-Releases.md). Agree the corrective scope and obtain separate approvals for merging, publishing and vulnerability disclosure.

## Focused Development Checks And Final Regression

Use the [testing guide](docs/standards/Testing-and-Maintenance.md). Test affected functionality, permissions, security, persistence and accessibility as applicable. Reuse accepted evidence. Do not repeat passed tests or captures without a reason, poll CI during coding or invent results.

Keep development pull requests draft. Request the affected application test groups in version-prefixed issue-branch or release-branch commit messages using the automatic selection described in the testing guide, and retain applicable results when Steve approves Ready For Review; that transition does not require another full application run. Keep required documentation and secret-scanning checks, and run Docker checks when deployment or persistence is affected. Full retained verification remains required at release. Verify the exact base and head before merging; repeat affected checks if the base or head changes materially. Use pull requests for integration changes. Exceptional authorised direct integration changes require the existing full backend, Docker and browser checks; never bypass required checks. Skipped or blocked checks are not passes.

## Before Opening A Pull Request

1. Link the agreed issue and describe the change in plain British English.
2. Review affected code, references, data and compatibility.
3. Run proportionate checks and report actual results and limitations.
4. Complete the pull request template, including documentation, naming, UI, Function Index and compatibility checks.
5. Respond constructively to review. Correct non-conforming contributions before merging or obtain an explicit, documented compatibility exception.

Steve agrees scope, acceptance, merge and release decisions. Thank you for helping keep Caffoot Lite simple, accurate and useful.
