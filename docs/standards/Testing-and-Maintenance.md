# Testing And Maintenance

[Plan the affected checks](#maintenance-procedure) · [Find existing commands](#existing-commands) · [Select GitHub Actions tests](#github-actions) · [Record the results](#one-test-document-per-release)

## In Simple Terms

Before changing Caffoot Lite, identify the existing behaviour that must remain intact, then verify the affected path. Reuse existing tests and evidence. Passing automated checks is useful evidence, but **Steve must still approve the release**. For Steve’s decision points, see [Security Fixes And Releases](Security-Fixes-and-Releases.md).

## One Test Document Per Release

Maintain only one active test document for the release in development, in `docs/development-handovers/`. At preparation of each new release, create its version-specific document with empty completed and required test tables. Replace the previous active record and update links, keeping the previous release's record in its released Git history. The completed [v2.3.3 test record](https://github.com/Caffoot/Caffoot-Lite/blob/c8806342fbbbdf28a4f5a0cf61a1d5e5bb94ffd5/docs/development-handovers/v2.3.3-Tests.md) is retained in immutable Git history; the [historical acceptance record](../historical/development-handovers/v2.3.3.md) identifies the verified scope and remaining release requirements.

As each approved development change starts, add its required tests. Alan, Dave and Colin must record their own changes, affected tests and all actual results before moving on. Use concise tables with tested revision, outcome, evidence and limitations. At each handover, compare the record with the approved changes and actual test evidence. Make sure it includes all completed work and required tests. A missing entry does not mean a check is unnecessary or complete.

Before running a test, check whether valid evidence already exists. Repeat only for a relevant code change, specific defect or agreed release requirement not already satisfied; record the reason. Do not list each browser separately. Link original results for detail, including failures, skips and blockers. Existing acceptance requirements may change only with Steve's approval; never mark an unperformed test as passed.

## Mandatory Schema And Test Alignment

All tests that exercise the current application must match the database schema approved for the release. Whenever the schema changes, review every test group, shared fixture and test runner for schema-specific assumptions, including literal versions, migration markers and expected database structure. Update all affected current-schema expectations in the same development increment, not only the tests for the feature that changed. Keep intentionally historical source, migration, compatibility and rollback expectations at their own versions; never replace every occurrence of an older number indiscriminately or weaken an assertion to obtain a pass.

Before completing a schema-changing increment, run the existing full backend suite across every test group and the applicable browser, Docker and recovery checks. Verify that current-schema assertions use the approved target and that historical checks still exercise their intended versions. Record the exact tested revision, coverage, corrections, actual results and outstanding limitations in the existing release test record and PR. Alan, Dave and Colin must apply this requirement; reading or acknowledging it is not verification.

At final repository verification for every release, reconcile all schema-dependent test expectations against the schema being released. For a schema-changing release, require passing full backend evidence before merge; reuse it when subsequent changes do not invalidate it, otherwise rerun the affected checks or full suite as needed. Do not defer the first complete backend run after a schema change until publication. Retain the existing integrated publication checks and separate approvals. No new test framework or duplicate test register is required.

## Existing Test Evidence

| Source | Purpose |
| --- | --- |
| [`tests/`](../../tests/) | Python unit and HTTP checks for schema, accounts/MFA, permissions, import, infrastructure, Staff/Departments, custody, stock, Suppliers/Lifecycle, tickets, reporting and email |
| Feature folders under [`tests/`](../../tests/) | Playwright journeys against disposable HTTPS/SQLite inventory, including browser actions, persistence, permissions, keyboard access and responsive layouts |
| [`tests/release/test_compose_lifecycle.py`](../../tests/release/test_compose_lifecycle.py) | Optional Docker lifecycle test for port and persistent database/certificate |
| [`tests/release/test_volume_recovery.py`](../../tests/release/test_volume_recovery.py) | Opt-in complete stopped-volume backup, matching restore, upgrade, candidate restore and original-image rollback from the immediately preceding successfully published release to the exact clean candidate. The v2.3.4 rehearsal targets schema 38 to 41 from published v2.3.3. The earlier v2.3.3 rehearsal targeted schema 37 to 38. The rehearsal retains representative active and historical records, account-owned saved views and duplication receipts, requester-scoped tickets, permissions and the existing data safeguards. The target contract is not evidence of a completed rehearsal. Original older-version tests and evidence remain in [Git history](https://github.com/Caffoot/Caffoot-Lite/tree/68dacf123811b41d9ec62179a15ce07a89eadbfc/tests), [Stage 1 rehearsal](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-guide/Upgrade-And-Restore-Rehearsal.md), [Stage 6 evidence](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/stage-6-3/README.md) and [schema-32 recovery evidence](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-handovers/evidence/final-schema32-recovery/README.md). These are historical results, not evidence that the current release or any skipped-version path has passed. |
| [`app/` at the published v1.3.3 tag](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3/app) | Original HTML application's historical source and tests, excluded from the current Docker source |
| [Published v1.3.3 source and tests](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3/app) | Authoritative published inventory compatibility baseline; check later fixes before using older audit findings |

## Device Registration, Reissue And Optional Storage

Focused backend commands and source/transaction boundaries are recorded in
[Device Stock Registration And Reissue](../technical-details/Device-Stock-Registration-and-Reissue.md).
The existing browser workflow runs [Device browser tests](../../tests/devices/devices-tests.cjs)
against isolated HTTPS/SQLite, including Device inventory, duplication and storage controls.
See [actual results and gallery](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-handovers/evidence/device-stock-registration/Report.md).

## Stock Circulation Checks

<a id="unreleased-stock-circulation-checks"></a>

The stock circulation checks are grouped in [Device backend tests](../../tests/devices/test_devices.py),
[Stock backend tests](../../tests/stock/test_stock.py) and the
[Stock browser journey](../../tests/stock/stock-tests.cjs), including Issue Equipment confirmation.
See [the version-pinned report](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-handovers/evidence/stock-circulation/Report.md)
for actual commands, passes, skips, source hashes and Steve’s separate visual review.
The separately approved 16 November unassigned-Device return correction has
[16 affected-screen captures and evidence](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/unassigned-device-return/Report.md).
These tests complement, rather than replace, native acceptance and release verification.

## Archived Audit And Migration Evidence

The 25 earlier audit, workflow, test-matrix and draft migration documents are accessible in the [pre-cleanup Git snapshot](https://github.com/Caffoot/Caffoot-Lite/tree/049262f196be494074f698a72f377153f202171b/docs/required-only). They document historical observations and test provenance from v1.3.0 through v1.3.3, including subsequent fixes. Use published [v1.3.3 source/tests](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3/app), current [Caffoot Lite tests](../../tests/) and actual [GitHub Actions results](https://github.com/Caffoot/Caffoot-Lite/actions) to decide whether an old finding still applies. Proposed tests in the archive are not automatically executed or requirements.

## GitHub Actions

- [Application Backend Tests](../../.github/workflows/backend-tests.yml) — syntax checking and Python unit tests.
- [Application Browser Tests](../../.github/workflows/browser-compat.yml) — browser compatibility checks of real application workflows.
- [Docker Tests](../../.github/workflows/compose-lifecycle.yml) — opt-in Docker integration check.
- [Release Documentation](../../.github/workflows/release-documentation.yml) — required `release-documentation` pull-request status check; its check identifier must remain stable.
- [Security Checks](../../.github/workflows/git-history-secrets.yml) — full-history secret scan on pull requests and main.
- [Publish Release](../../.github/workflows/publish-release.yml) — release workflow started by Steve with read-only pull-request preflight and shared release checks; publication requires Steve’s separate explicit decision.
- [Release preflight verifier](../../scripts/verify_release.py) and [focused tests](../../tests/release/test_release_preflight.py) — verify that the version shown in About matches release notes, Portainer and current installation guidance, without publishing anything. From v2.3.1, follow the [eight-stage release procedure](Security-Fixes-and-Releases.md#application-release-procedure-from-v231-onwards). The read-only development check validates the central development status and prepared public installation examples, with private acceptance kept separate. Explicit-version publication preflight requires the finalised repository and rejects the development state. Neither check grants publication approval. The earlier unreleased notices and private-image requirement apply only to historical candidate checks.

Application Backend Tests and Application Browser Tests run automatically when a contributor pushes a version-prefixed issue-branch or release-branch commit requesting the affected groups. Add `Browser-Tests: devices` and/or `Backend-Tests: devices` on separate lines in the commit message, substituting all affected groups. Alan and Dave own the selection, execution and result review; Steve does not start routine tests. Commits without a corresponding request do not execute that application suite. Manual selection remains available to contributors. Enter one or more comma-separated test-group names: `audit`, `authentication`, `dashboard`, `departments`, `devices`, `import-and-recovery`, `ipam`, `racks`, `service-desk`, `settings`, `staff`, `stock`, `suppliers` and `users-and-permissions`. Dashboard is browser-only; backend selection excludes `dashboard` and also accepts the existing `release` test group. Names match the folders under `tests/`; unknown names, an empty value and empty list entries fail. Selection does not infer dependencies. Select all affected groups explicitly when work crosses sections. Both application workflows use the same [section selector](../../scripts/select_test_groups.py). The existing Release Documentation workflow checks current document titles and local links, maintained source/test filenames and the shared selector; these objective checks do not judge writing quality or semantic correctness.

Docker Tests retain manual/release invocation and automatic filters for deployment, schema, TLS and persistence changes. Release Documentation and Security Checks remain automatic. Publish Release calls the existing backend and browser workflows with full release verification, independently of development selections, and retains the Docker, documentation, platform and publication safeguards. Publication still needs Steve’s separate approval.

Run each affected check once after a coordinated change, and reuse recorded results while they remain applicable. Changing draft status does not by itself require another complete application run. A check that was skipped or did not run does not count as a pass. Independent review and Steve’s acceptance remain separate. Independent repetition of browser tests and visual verification by Alan is not an acceptance requirement. Alan reviews the implementation and recorded browser and visual evidence; Dave's applicable browser tests and visual verification remain required. Record any evidence gaps accurately; do not describe evidence review as independent browser execution.

### Parallel Browser Checks

Keep requesting the affected groups in the same way. For example, `Browser-Tests: devices, authentication, import-and-recovery` requests four Chromium jobs. Devices uses two runners, one for `devices-tests.cjs` and one for its other seven files. Each other group uses one runner. The workflow validates the request once and runs up to four Chromium jobs at a time. Each job runs its files in order against disposable inventories. Keep concurrent jobs on separate runners because the local HTTPS servers use the same default port.

The first Chromium job runs the layout checker self-tests once. Each file has five minutes, except the main Devices file which has ten. Each Chromium job has 60 minutes. Firefox and WebKit keep separate 40-minute jobs and run the selected native checks. A group without a native check adds no native work.

If a test fails, inspect its job summary and log. The other selected jobs can finish. The `browser-compat` check requires successful selection, Chromium and both native jobs. It compares the files completed by each Chromium job with the original selection. Missing, failed, timed out, skipped or cancelled work cannot count as a pass. A push without a browser request still skips the suite.

For release verification the caller requests all 14 groups, currently 39 Chromium files in 15 jobs and six native entry points per engine. When changing coverage, keep the selector, the named job outputs and the [coverage and result checks](../../tests/release/test_release_preflight.py) aligned. To compare timings, use the same application, tests, groups and runner setup. Record elapsed time, summed job durations and any waits for runners. Extra setup can increase total runner time.

### Credit-Efficient Hosted Verification

Colin completes the approved implementation and applicable local verification, then pushes the exact revision requesting all applicable hosted checks through automatic test selection. Hand over the revision, run links, completed evidence and outstanding checks; do not keep a Codex turn active solely to wait for GitHub Actions. Alan reviews the exact-revision hosted results at the next review interaction and records them in the existing issue, pull request and single release test record as applicable. Resume Colin only for necessary corrections, missing verification or documentation. This is the default for all future releases; it does not imply background monitoring or guaranteed credit savings. Keep all existing test coverage, assertions, workflows, timeouts, safeguards and approval requirements. Reuse valid evidence and request affected checks again after corrections. Pending or skipped checks are not passes, and work is not complete or accepted until all applicable verification and review requirements are met. Do not make Steve monitor or launch routine tests. Quality First, Credits Second.

## Maintenance Procedure

**When resuming work:** Verify current GitHub state, the approved issues and [Development Status](../development-guide/Development-Status.md) before resuming. Published v2.3.3 uses [schema 38](../technical-details/Database.md#device-edit-reservation-ownership--schema-38); the v2.3.4 candidate uses [schema 41](../technical-details/Database.md#dedicated-management-connections--schema-41). Verify the relevant revision in Development Status and the scoped results in the current release test record. For historical context, v2.2 used schema 32 and v2.1 used schema 10; see the [v2.2 release acceptance record](../historical/development-handovers/v2.2.md). Do not present old Stage 1 or earlier release tests as current milestone, native/manual or production-upgrade acceptance. The [archived v2.1 handover](../historical/development-handovers/v2.1.md) and [historical v2.0.3 handover](../historical/development-handovers/v2.0.3.md) remain evidence; follow the [modular interface guide](../technical-details/Modular-Interface.md) and [release checklist](Security-Fixes-and-Releases.md) for their relevant scope.

1. Review the scope Steve approved, current decisions and the [contribution guide](../../CONTRIBUTING.md). [#215](https://github.com/Caffoot/Caffoot-Lite/issues/215) and [#218](https://github.com/Caffoot/Caffoot-Lite/issues/218) are completed historical release records, not live development restrictions.
2. Verify the protected `main` branch, relevant CI and [published v1.3.3 compatibility baseline](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3).
3. Find the existing owner in the [code reference](../technical-details/Function-and-Code-Reference.md). Reconcile older reports against subsequent fixes.
4. Change only the approved path in a coherent batch. Preserve established inventory functionality.
5. Run relevant existing tests, adding a focused test only for a changed path or genuine gap.
6. Update factual documentation and report only checks actually executed. Merging and publishing require separate approval.

## Existing Commands

From the repository root, set the existing helper import paths and choose the affected feature folder:

```sh
export PYTHONPATH=.:tests:$(printf '%s:' tests/*/)
python -m unittest discover -s tests/racks -v
node tests/racks/rack-tests.cjs
```

Use the same commands with another selected folder or browser file. A full backend verification iterates over every feature folder containing `test_*.py`. Browser verification executes every `.cjs` file in the selected feature folders; `tests/fixtures/` contains shared setup and is not a test group. This includes Equipment Lifecycle, Inventory Import, Supplier Management, Stock Dashboard, date controls and the formerly opt-in functional journeys.

The browser workflow keeps its existing Playwright and axe-core versions. `CAFFOOT_CHROMIUM_PATH` may select an installed Chromium binary. Native Firefox and WebKit runs retain the keyboard-select, IPAM, placement, Dashboard, validation and permissions checks through the feature files' `runNative` entry points. Chromium execution does not establish native Safari or Steve’s manual acceptance.

`tests/fixtures/browser_inventory.py` contains fictional rows directly. `tests/fixtures/browser-session.cjs` creates and stops the disposable HTTPS server, signs in and removes its temporary database. Routine screenshots, comparison servers and capture switches are removed. The pinned v1.3.3 exporter remains because it verifies real import compatibility. The [stopped-volume recovery rehearsal](Security-Fixes-and-Releases.md#mandatory-publication-notice-link-and-version-scan) and Compose lifecycle checks are opt-in. Report skips and unavailable prerequisites explicitly. Historical schema 32 or 37 results do not verify a schema 38 rehearsal. The separate matching-image stopped-volume restore and rollback rehearsal was not performed for v2.3.2 and [was not a mandatory gate for that release](https://github.com/Caffoot/Caffoot-Lite/issues/585#issuecomment-7712277985). This release-specific decision does not waive subsequent recovery verification. [Steve’s revised standing scope](https://github.com/Caffoot/Caffoot-Lite/issues/619#issuecomment-7963838468) requires one complete immediately preceding published-release rehearsal, not repeated older-image rehearsals.

For the dedicated GitHub-hosted recovery runner only, the launcher assigns Docker and containerd to the same disconnected network namespace. Its temporary service overrides set `PrivateMounts=no` explicitly because systemd otherwise implies private filesystem mounts when `NetworkNamespacePath=` is set. This keeps container image files visible while retaining the existing network isolation checks. [The hosted recovery run](https://github.com/Caffoot/Caffoot-Lite/actions/runs/51191491776) verified workload isolation and progressed into the recovery driver after this correction. Do not apply these overrides to a live Docker host. See the [systemd service configuration reference](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html#NetworkNamespacePath=).

Check changed Markdown links against the current tree. Keep historical evidence revision-pinned and published guides unchanged.

### UI Wording And Form Checks

Run `python3 scripts/check_ui.py --review` for the read-only template and JavaScript wording check, and `PYTHONPATH=.:tests/release python3 -m unittest -v test_ui_wording` for its positive and negative regressions. The required documentation job runs both with Node 24. The parser uses Node's bundled Acorn and fails if it is unavailable; it never evaluates application source. Review entries identify computed labels, user values, prose and historical metadata for inspection. They are not passing wording checks or permission to change saved values. Static option captions are checked separately from their submitted values.

The browser workflow runs `node tests/fixtures/ui-layout-test.cjs` before the selected feature journeys. Required fixtures exercise 1440, 390 and 320 CSS px in both themes; a missing state fails coverage. Preserve the approved family widths, gutters and control sizes. Only the specifically approved Device, Service Desk, Manage Account and IPAM generator/preview structures may distinguish clipped controls from footer overlap, after structural, boundary, real-scroll and hit-test verification. Ordinary overlaps and inaccessible controls still fail. Self-tests include broken structures, missing controls and genuine overlaps. Network Interfaces also checks actual sibling gaps, action grouping, label-to-field alignment, padding and reachability through empty, repeated, populated and removal states in all six settings. Negative fixtures reject a real zero gap despite an unchanged CSS gap, a separated action and a displaced field.

The existing IPAM group includes `specialist-forms-tests.cjs` for block/group editors, address forms, bulk review and expanded planning. Users and Permissions includes `my-account-tests.cjs` for personal cards, email feedback, Help/About and voluntary MFA. These use disposable accounts and inventory. The account journey checks real MFA enrolment/removal and session revocation; only email delivery is stubbed, so it does not establish SMTP delivery. Its accessibility checks preserve incomplete results as review items, with the unchanged decorative Help chevrons identified separately and the containing button's text contrast checked. Automated checks do not establish native Safari, screen-reader or visual acceptance.

## Rendered Accessibility Checks

Apply [WCAG 2.2 AA text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html): at least **4.5:1** for normal text, including meaningful secondary text and placeholders, and **3:1** for qualifying large text (at least 18 pt regular or 14 pt bold). Apply [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) of at least **3:1** against adjacent colours to visual information needed to identify enabled controls, their states and meaningful graphics. Decorative elements and inactive controls are not ordinary control-boundary failures. Use visible labels or other cues alongside semantic warning, success and status colours. Preserve the approved IPAM statuses and rack elevation treatments.

Use the retained Playwright fixture and axe-core text-contrast rule, then inspect rendered styles for cases that require manual measurement. Measure foreground, actual painted background, opacity and adjacent colours where applicable; do not round a failing ratio up to the threshold. Record revision, browser, viewport, theme, control and state. Test both Light and Dark Mode, including visible keyboard focus, hover, selected states and representative warning and error states. Record unmeasured gradients, external asset limitations, unavailable states and incomplete axe results as limitations, not passes.

Functional browser tests confirm the exercised behaviour; they do not replace the dedicated rendered contrast check or establish WCAG compliance. Keep evidence pinned to its revision and link to the existing record rather than copying the audit.

See [v2.3.0 Colour Contrast Verification](../technical-details/Accessibility-Contrast-Verification.md) for the measured results, source checkpoints and coverage limits.

## Historical Acceptance And Release Evidence

The original Raspberry Pi 5 acceptance and Docker/SQLite release stages, including manual same-device backup/restore testing, are recorded in [completed release tracker #218](https://github.com/Caffoot/Caffoot-Lite/issues/218). The manual restore did not prove off-host backup resilience. Subsequently, the v2.0.2 security correction and testing were tracked in [#255](https://github.com/Caffoot/Caffoot-Lite/issues/255) and its release preparation in [PR #256](https://github.com/Caffoot/Caffoot-Lite/pull/256). [Caffoot Lite v2.0.2](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0.2) was published on 2 November 2026. These records are historical evidence, not instructions to repeat completed release work.

[Start here](../development-guide/README.md) · [Inventory migration](../technical-details/Inventory-and-Migration.md)

## Device Assignment Checks

Run `PYTHONPATH=.:tests:$(printf '%s:' tests/*/) python -m unittest discover -s tests/devices -v`
for Device backend checks, including assignment integrity and permissions.
The related browser checks are grouped under Devices, Departments and Stock.
Use `CAFFOOT_CHROMIUM_PATH` only when selecting an existing local Chromium binary. `CAFFOOT_TEST_PORT` may select a free isolated test listener where the default 8080 is reserved by the execution environment; it changes only the disposable test process, not the application’s Docker port contract.
The [Batch 3.4 report](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/stage-3-batch-34/Report.md)
records the original results, source-preservation checks and then-outstanding owner decisions. Use the v2.2 release acceptance record for subsequent acceptance.

Actual browser page zoom and reflow testing and VoiceOver screen reader testing are not mandatory acceptance requirements for Caffoot Lite or its website, in any release. Do not add them to required test lists or treat their absence as a blocker. Safari is ordinary browser compatibility testing, not a separate acceptance gate. Retain approved responsive viewport, keyboard, contrast and other existing checks.
