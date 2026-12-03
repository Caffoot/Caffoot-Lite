# Testing And Maintenance

## In Simple Terms

Before changing Caffoot Lite, identify the existing behaviour that must remain intact, then verify the affected path. Reuse existing tests and evidence. Green automation is useful, but **the product owner must still approve release**. For the practical owner-facing decision points, see [Security Fixes and Releases](Security-Fixes-and-Releases.md).

## Existing Test Evidence

| Source | Purpose |
| --- | --- |
| [`tests/`](../../tests/) | Python unit and HTTP checks for schema, accounts/MFA, permissions, import, infrastructure, Staff/Departments, custody, stock, Suppliers/Lifecycle, tickets, reporting and email |
| [`tests/browser-compat.cjs`](../../tests/browser-compat.cjs) | Chromium/Playwright checks of approved browser workflows |
| [`tests/release/test_compose_lifecycle.py`](../../tests/release/test_compose_lifecycle.py) | Optional Docker lifecycle test for port and persistent database/certificate |
| [`tests/import-and-recovery/test_volume_recovery.py`](../../tests/import-and-recovery/test_volume_recovery.py) | Opt-in stopped-volume upgrade from schema 10 to 32, restore and matching v2.1 rollback using pinned isolated images. The superseded intermediate rehearsal tests remain in [Git history](https://github.com/Caffoot/Caffoot-Lite/tree/68dacf123811b41d9ec62179a15ce07a89eadbfc/tests). The [original rehearsal](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-guide/Upgrade-And-Restore-Rehearsal.md) records Stage 1 schema 10→12; later [Stage 6 evidence](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/stage-6-3/README.md) has its own pinned scope. Neither establishes schema-32 recovery; see the [accepted schema-32 recovery evidence](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-handovers/evidence/final-schema32-recovery/README.md) for the later checks and their limits |
| [`app/` at the published v1.3.3 tag](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3/app) | Original HTML application's historical source and tests, excluded from the current Docker source |
| [Published v1.3.3 source and tests](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3/app) | Authoritative published inventory compatibility baseline; check later fixes before using older audit findings |

## Device Registration, Reissue And Optional Storage

Focused backend commands and source/transaction boundaries are recorded in
[Device Stock Registration And Reissue](../technical-details/Device-Stock-Registration-and-Reissue.md).
The existing browser workflow also runs `tests/device-stock-interface.cjs` and
`tests/device-storage-interface.cjs` against real isolated HTTPS/SQLite. Set
`CAFFOOT_DEVICE_CAPTURE=1` for changed-screen desktop/mobile light/dark captures,
with `CAFFOOT_DEVICE_STOCK_OUTPUT` and `CAFFOOT_STORAGE_OUTPUT` as destinations.
See [actual results and gallery](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-handovers/evidence/device-stock-registration/Report.md).

## Stock Circulation Checks

<a id="unreleased-stock-circulation-checks"></a>

The stock circulation checks include [assignment-closure tests](../../tests/devices/test_assignment_closure.py),
[circulation and privacy tests](../../tests/stock/test_stock_circulation.py) and the real
[HTTPS browser flow](../../tests/stock-circulation-interface.cjs). The latter captures
52 fictional desktop/mobile light/dark views when `CAFFOOT_CIRCULATION_CAPTURE=1`.
See [the version-pinned report](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-handovers/evidence/stock-circulation/Report.md)
for actual commands, passes, skips, source hashes and separate owner visual review.
The [unassigned-Device return tests](../../tests/devices/test_unassigned_device_returns.py) and
[real browser flow](../../tests/unassigned-device-return-interface.cjs) cover the separately
approved 16 November correction, with [16 affected-screen captures and evidence](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/unassigned-device-return/Report.md).
These tests complement, rather than replace, native acceptance and release verification.

## Archived Audit And Migration Evidence

The 25 earlier audit, workflow, test-matrix and draft migration documents are accessible in the [pre-cleanup Git snapshot](https://github.com/Caffoot/Caffoot-Lite/tree/049262f196be494074f698a72f377153f202171b/docs/required-only). They document historical observations and test provenance from v1.3.0 through v1.3.3, including subsequent fixes. Use published [v1.3.3 source/tests](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3/app), current [Caffoot Lite tests](../../tests/) and actual [GitHub Actions results](https://github.com/Caffoot/Caffoot-Lite/actions) to decide whether an old finding still applies. Proposed tests in the archive are not automatically executed or requirements.

## GitHub Actions

- [Application Backend Tests](../../.github/workflows/backend-tests.yml) — syntax checking and Python unit tests.
- [Application Browser Tests](../../.github/workflows/browser-compat.yml) — browser compatibility checks of real application workflows.
- [Docker Tests](../../.github/workflows/compose-lifecycle.yml) — opt-in Docker integration check.
- [Release Documentation](../../.github/workflows/release-documentation.yml) — required `release-documentation` pull-request status check; its check identifier must remain stable.
- [Security Checks](../../.github/workflows/git-history-secrets.yml) — full-history secret scan on pull requests and main.
- [Publish Release](../../.github/workflows/publish-release.yml) — owner-started release workflow with read-only pull-request preflight and shared release checks; publication requires a separate explicit owner decision.
- [Release preflight verifier](../../scripts/verify_release.py) and [focused tests](../../tests/release/test_release_preflight.py) — verify that the version shown in About matches release notes, Portainer and current installation guidance, without publishing anything. A read-only PR check permits an explicitly unreleased README target with draft notes while checking the published installation files. An explicit publication version must match every release file; the read-only allowance grants no publication rights.

Workflows have path filters to conserve CI minutes. A documentation-only PR may not trigger backend or browser checks; don't claim it did. The manual publishing workflow calls the existing test workflows at the release gate, regardless of PR path filters, and publishes nothing unless each required job succeeds.

## Maintenance Procedure

**When resuming work:** Verify current GitHub state, the approved issues and [Development Status](../development-guide/Development-Status.md) before resuming. v2.2 uses schema 32; v2.1 uses schema 10. Verify the relevant revision in Development Status and the accepted results and limits in the [v2.2 release acceptance record](../historical/development-handovers/v2.2.md). Do not present old Stage 1 or earlier release tests as current milestone, native/manual or production-upgrade acceptance. The [archived v2.1 handover](../historical/development-handovers/v2.1.md) and [historical v2.0.3 handover](../historical/development-handovers/v2.0.3.md) remain evidence; follow the [modular interface guide](../technical-details/Modular-Interface.md) and [release checklist](Security-Fixes-and-Releases.md) for their relevant scope.

1. Review the product-owner-approved scope, current decisions and the [contribution guide](../../CONTRIBUTING.md). [#215](https://github.com/Caffoot/Caffoot-Lite/issues/215) and [#218](https://github.com/Caffoot/Caffoot-Lite/issues/218) are completed historical release records, not live development restrictions.
2. Verify the protected `main` branch, relevant CI and [published v1.3.3 compatibility baseline](https://github.com/Caffoot/Caffoot-Lite/tree/v1.3.3).
3. Find the existing owner in the [code reference](../technical-details/Function-and-Code-Reference.md). Reconcile older reports against subsequent fixes.
4. Change only the approved path in a coherent batch. Preserve established inventory functionality.
5. Run relevant existing tests, adding a focused test only for a changed path or genuine gap.
6. Update factual documentation and report only checks actually executed. Merging and publishing require separate approval.

## Existing Commands

From the repository root, run the existing backend unit tests in Bash:

```sh
export PYTHONPATH=.:tests:$(printf '%s:' tests/*/)
for directory in tests tests/*/; do
    if compgen -G "$directory/test_*.py" > /dev/null; then
        python -m unittest discover -s "$directory" -v || exit 1
    fi
done
```

Check changed Markdown links manually against the current repository tree. The historical `scripts/check-documentation-links.cjs` command is no longer present in this repository; do not use it. Chromium tests use the dependencies in their workflow, and Compose lifecycle verification requires Docker and is opt-in.

## Historical Acceptance And Release Evidence

The original Raspberry Pi 5 acceptance and Docker/SQLite release stages, including manual same-device backup/restore testing, are recorded in [completed release tracker #218](https://github.com/Caffoot/Caffoot-Lite/issues/218). The manual restore did not prove off-host backup resilience. Subsequently, the v2.0.2 security correction and testing were tracked in [#255](https://github.com/Caffoot/Caffoot-Lite/issues/255) and its release preparation in [PR #256](https://github.com/Caffoot/Caffoot-Lite/pull/256). [Caffoot Lite v2.0.2](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0.2) was published on 2 November 2026. These records are historical evidence, not instructions to repeat completed release work.

[Start here](../development-guide/README.md) · [Inventory migration](../technical-details/Inventory-and-Migration.md)

## Device Assignment Checks

Run `PYTHONPATH=.:tests:$(printf '%s:' tests/*/) python -m unittest test_device_assignments test_device_assignments_http -v`
for allocation atomicity, identity/history preservation, permissions and private
employee views. `node tests/device-assignments-interface.cjs` exercises both
entry points and the two My Equipment sections against real HTTPS/SQLite.
Set `CAFFOOT_EQUIPMENT_OUTPUT` to retain screenshots and measurements; use
`CAFFOOT_CHROMIUM_PATH` only when selecting an existing local Chromium binary.
The [Batch 3.4 report](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/stage-3-batch-34/Report.md)
records the original results, source-preservation checks and then-outstanding owner decisions. Use the v2.2 release acceptance record for subsequent acceptance.
