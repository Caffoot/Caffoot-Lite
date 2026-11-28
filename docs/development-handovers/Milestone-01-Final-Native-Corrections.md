# Milestone 01 final native acceptance corrections

28 November 2026. Target: unreleased v2.2. Branch: `fix/milestone-01-final-native-corrections`; base: verified remote milestone-1 `904cba1a0978c2210e7aa0094b49aeaa23967a02`. The unrelated local `work` branch remains at `3d66c3ee6fd9d9c51ecbdd5822bc1c4fe98b8e7b`.

Authority: [master scope](https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7240247299), [Audit correction](https://github.com/Caffoot/Caffoot-Lite/issues/496#issuecomment-7240244737), [notification correction](https://github.com/Caffoot/Caffoot-Lite/issues/497#issuecomment-7240245437), [original notification decisions](https://github.com/Caffoot/Caffoot-Lite/issues/461#issuecomment-7163850096).

## Audit correction (#496)

The existing dialogue, columns and collapsed Technical Details remain. Known recorded role/access structures are interpreted as changed role memberships/grants, individual overrides, inherited/effective access and recorded access flags. Unchanged context is omitted from the main comparison. Malformed or missing values are not guessed. Existing projection controls all data reaching this view; JSON export continues to use original authorised events.

Device Department edits record added/removed names inside their existing authorised transaction. The stored ID lists remain. Display uses only the event's recorded name or an explicit historical-name fallback. No lookup of today's Department name and no historical update occurs. Restricted projections continue to withhold before/after values.

Affected guide: [Audit Trail](../how-tos/features-and-instructions/v2.2/Audit-Trail.md#read-role-individual-permission-and-department-changes). Three genuine light desktop captures from disposable HTTPS/SQLite fixtures are in [audit evidence](evidence/milestone-01-final-native-corrections/audit/Provenance.json); fictional historical records are seeded explicitly, never presented as production data. Source hashes and screenshot hashes identify the captured implementation. Existing unaffected screenshots remain in use. New illustrations require owner visual/publication acceptance; capture is not acceptance.

## Verification and gates

Audit checkpoint checks: `PYTHONPATH=tests:. python3 -m unittest tests/test_shared_devices.py tests/test_history_permissions.py tests/test_roles.py tests/test_history_http.py`: **44 passed**. Added Department snapshot projection/preservation case: **1 passed**. Existing approved Chromium fixture `tests/milestone-01-correction-batch-4.cjs`: **passed**, including new role/override/effective-access/membership and named/historical Department cases; desktop/mobile light/dark geometry, keyboard/focus, raw originals, escaping and unchanged JSON export/history. The first fixture attempt could not locate the role's original label because the existing display correctly uses its recorded role name; the selector was corrected without changing application behaviour or weakening assertions. `CAFFOOT_FOLLOWUP_WORDING=1` restricted/one-sided/no-difference wording checks: **passed**. JavaScript syntax and `git diff --check`: **passed**. Native Pi/Portainer acceptance, supported native upgrade, complete-volume recovery, independent ChatGPT review, owner product/visual acceptance and final mandatory CI remain outstanding. Existing schema-31 evidence remains historical. This draft work authorises no PR promotion, merge, main change, deployment, image publication or release.

## Original-ticket correction (#497)

Schema 32 adds only `service_desk_ticket_reads(account_id,ticket_id)` and its ticket index. It creates no initial receipts, changes no saved tickets/messages and resets no message receipts. Account/ticket cascades and existing Clean Start handle receipt deletion. Marker/schema/index/FK validation runs in the migration transaction and newer-schema rejection is unchanged.

IT counts use the existing authorised ticket scope: original submission once for another account plus eligible unread replies. Initial attachment placeholders remain excluded. Distinct-ticket navigation totals and automatic refresh remain. Employee reply counts and existing internal-note/shared-custody boundaries are unchanged. IT per-ticket/Updates accessible descriptions now say “unread item(s)”; employee descriptions remain “unread reply/replies”. These describe the approved additive count without changing badge styling.

The IT messages response returns the original request separately. Existing Updates renders it before messages. The existing server-key HMAC authenticates the original body/author/time as well as session, actor, scope, ticket, expiry and exact eligible message identities. A zero maximum supports no-reply tickets. The server rechecks access in the same protected transaction and inserts original/message receipts together. Permission/feature withdrawal, changed original, cross-account/session, expired and invalid-CSRF requests fail closed. Background/Overview/History do not acknowledge. Failed/incomplete display does not acknowledge; later replies remain unread. No message is fabricated and there is no new notification subsystem.

### Focused verification actually run

- `PYTHONPATH=tests:. python3 -m unittest test_original_ticket_reads test_schema test_service_desk_schema` plus the existing three unread HTTP cases and populated Clean Start case: **21 passed**. Covers fresh schema 32, receipt constraints, repeat startup, preserved schema-30 data, migration rollback, creator exclusion, attachments, no-reply proofs, original/reply persistence, exact-snapshot/concurrent replies, independent accounts, expiry/session/CSRF, permission withdrawal, original-body change, employee scopes and Clean Start rollback/deletion.
- Final schema-31 eligibility/preservation, published schema-10 administrator/MFA upgrade, existing schema-29 upgrade, shared-custody schema tests, strengthened two-technician acknowledgement, shared ticket/internal attachment privacy and existing Staff startup reconciliation cases: **11 passed**. The two schema-31 receipt tests overlap the first group; these numbers are executions, not a claimed unique-test total. The additional historical-ticket fixture initially lacked valid MFA state and an enabled Devices feature; both fixture prerequisites were corrected, with the access assertions retained. No application workaround or weakened assertion was used.
- Strengthened attachment/permission case with Devices feature withdrawal before acknowledgement: **1 passed**. Re-enabling access retains the unread original until successfully acknowledged.
- `tests/final-ticket-unread-interface.cjs`, existing approved Service Desk reporting seed and installed Chromium: **passed**. Actual HTTPS saves create fictional tickets. Verifies one original item with/without attachments, accurate accessible label, Overview/History/background non-acknowledgement, failed request and missing-original response, no-reply display, concurrent later reply, desktop/mobile light/dark geometry and a real application-process restart retaining receipts. Negative load fault injections are removed before capture. No cloud desktop, packages or new dependencies used.
- Python compilation, JavaScript syntax and whitespace checks: **passed**. All **333** local Markdown destinations across affected documentation exist. Existing unread-section anchors are retained.

Initial #497 desktop-light captures (the queue illustration and affected Ticket Details evidence are superseded by the combined follow-up below): [ticket provenance](evidence/milestone-01-final-native-corrections/tickets/Provenance.json), [queue](evidence/milestone-01-final-native-corrections/tickets/service-desk-original-unread.png), [Updates](evidence/milestone-01-final-native-corrections/tickets/service-desk-original-updates.png). Audit captures: [permission comparison](evidence/milestone-01-final-native-corrections/audit/audit-final-permissions.png), [Department comparison](evidence/milestone-01-final-native-corrections/audit/audit-final-departments.png), [historical fallback](evidence/milestone-01-final-native-corrections/audit/audit-final-historical-departments.png). Manifests record the parent revision and hashes of the changed source actually captured; the implementation was uncommitted at capture. Existing unaffected illustrations remain. These are genuine disposable application evidence, not owner visual acceptance or native acceptance.

### Documentation and delivery boundary

Updated draft v2.2 Audit Trail, Service Desk Tickets, Service Desk Administration and Legacy Import/Docker Upgrade guidance; maintained old unread-section anchors. Updated applicable database/architecture/authentication/frontend/testing references, Service Desk technical foundation, release inventory, development status and draft release notes. No completed documentation batch was reopened or historical evidence rewritten. Schema-31 matching-image archives remain valid only for their corresponding source images; schema-32 archives require their schema-32 image. The schema-31 version check rejects a schema-32 database. Rollback requires the complete pre-upgrade snapshot and matching image, never an older image against migrated data.

Not run or claimed: full backend/Docker/multi-browser regression or final CI; native ARM64/Pi/Portainer reacceptance; schema-32 native supported upgrade; complete-volume recovery/matching-image restore; production/private exports; independent security audit, ChatGPT review, product/visual acceptance or publication. Earlier acceptance evidence remains historical. Follow the existing native owner runbook only after separate authorisation. PR [#498](https://github.com/Caffoot/Caffoot-Lite/pull/498) remains draft targeting `milestone-1`. Audit checkpoint `3c9a49a3f2b5f229f465332d963dad623c3bcf2c` was pushed and remotely verified before #497 work. A narrow follow-up `d9039a38` rejects malformed prototype-named permission levels, adds a negative browser assertion and makes the selective capture option explicit while preserving the original fixture capture behaviour. The affected Chromium audit fixture passed again, including immutable history/export and light/dark responsive checks; refreshed audit captures record schema 32 and actual pending source hashes. Separate review, acceptance, final CI, merge and deployment gates remain.

## Combined reviewed-head follow-up — #499 and screenshot correction

Authority: [independent review of `15d02261ee7810552ca65b832ffad22fb0aeb826`](https://github.com/Caffoot/Caffoot-Lite/pull/498#issuecomment-7240537192), [owner-approved combined follow-up](https://github.com/Caffoot/Caffoot-Lite/pull/498#issuecomment-7240572462) and [approved #499 header](https://github.com/Caffoot/Caffoot-Lite/issues/499). The correction branch continued from that exact reviewed HEAD. The earlier review found no application-code blocker in its scope but correctly identified that the original unread illustration did not show the queue or individual badges. Its earlier caption overstated what was visible. The replacement below supersedes that illustration and its provenance; earlier #496/#497 implementation and recorded checks remain intact.

### Implemented presentation

IT Ticket Details retains the eyebrow and ticket number/subject primary heading. Immediately below it, a prominent `Device / Asset: [existing authorised equipment display name]` line wraps long labels using the existing theme colours. Smaller metadata retains requester, status and priority without duplicating the equipment label. The header persists across Overview, Updates and History. The Equipment & Requester panel is unchanged. Employee ticket presentation, notification code, permissions and schema 32 are unchanged.

Implementation/test checkpoint `169ad60530e38eba2a39c56bc7582d3a2440fc94` was committed, pushed to the existing correction branch and verified with `git ls-remote` before documentation completion.

### Actual focused verification

`CAFFOOT_HEADER_OUTPUT=work/ticket-header node tests/final-ticket-header-interface.cjs`: **passed** using installed Chromium **155.0.8059.79**, the approved disposable Service Desk reporting SQLite fixture and real local HTTPS application/API. No packages were installed.

- **96 header combinations passed:** normal and long Device/IT Asset labels × Overview/Updates/History × 1440, 700, 390 and 320px widths × light/dark. Assertions cover the retained ticket number/subject, exact equipment label, separate requester/status/priority metadata, relative prominence, header geometry, long unbroken-label wrapping, visible close control and retained Overview equipment panel.
- Desktop light screenshot journey: both fictional **SD-0005** and **SD-0006** rows and their individual **1 unread item** badges are within the 1440×1000 viewport. The sidebar shows **6 unread tickets** across the fixture, including tickets outside the Open filter. Original attachments do not inflate the illustrated ticket count. Explicit server `TZ`, seeded installation zone and browser timezone are **Europe/London**; the missing-time-zone warning is absent.
- Genuine refreshed Overview, Updates and History captures were inspected. Updates shows the original request, employee-visible reply/file and internal IT note. Narrow long-asset light/dark renders were also inspected. No page errors occurred.
- Initial fixture attempts failed on waiting for a hidden modal to detach, an outdated heading selector and an assumed asset display label. These were corrected to the existing hidden-modal lifecycle, actual “Ticket Updates” heading and canonical “Display” label. The complete focused fixture then passed; no application workaround was needed.
- `node --check` for the changed application JavaScript and new focused fixture, plus `git diff --check`: **passed**. All **121** local Markdown destinations across the **5** affected documents exist. All **5** captured source hashes match both the working files and pushed implementation checkpoint; all **4** screenshot hashes and 1440×1000 PNG dimensions match the manifest.

### Refreshed illustrations and provenance

[Queue](evidence/milestone-01-final-native-corrections/tickets/service-desk-original-unread.png) · [Overview](evidence/milestone-01-final-native-corrections/tickets/service-desk-ticket-overview.png) · [Updates](evidence/milestone-01-final-native-corrections/tickets/service-desk-original-updates.png) · [History](evidence/milestone-01-final-native-corrections/tickets/service-desk-ticket-history.png) · [provenance and SHA-256 hashes](evidence/milestone-01-final-native-corrections/tickets/Provenance.json).

The capture manifest records parent HEAD `15d02261ee7810552ca65b832ffad22fb0aeb826` because the implementation and focused fixture were pending at capture. Its source hashes exactly identify the files subsequently committed in `169ad60530e38eba2a39c56bc7582d3a2440fc94`. Images are genuine application viewport captures, without composition or DOM restyling. The affected v2.2 guide now uses these refreshed Ticket Details images; superseded historical image files and all unaffected illustrations, including Audit evidence, are retained.

PR #498 remains **draft** for independent ChatGPT review of the changed head and separate owner product/visual acceptance. The earlier independent review applies only to `15d02261ee7810552ca65b832ffad22fb0aeb826`. Native acceptance, supported native schema-32 upgrade/recovery and mandatory final CI remain outstanding. This follow-up ran no backend/schema regression suite, broad Docker/multi-browser run or CI polling. No promotion, merge, deployment, publication or release occurred.

### Files changed by this combined follow-up

- `interface/service-desk.js`
- `interface/styles/service-desk.css`
- `tests/final-ticket-header-interface.cjs`
- `docs/development-guide/Development-Status.md`
- `docs/development-guide/Milestone-01-Release-Inventory.md`
- `docs/development-handovers/Milestone-01-Final-Native-Corrections.md`
- `docs/historical/release-notes/Release-Notes-v2.2.md`
- `docs/how-tos/features-and-instructions/v2.2/Service-Desk-Tickets.md`
- `docs/development-handovers/evidence/milestone-01-final-native-corrections/tickets/Provenance.json`
- `docs/development-handovers/evidence/milestone-01-final-native-corrections/tickets/service-desk-original-unread.png`
- `docs/development-handovers/evidence/milestone-01-final-native-corrections/tickets/service-desk-original-updates.png`
- `docs/development-handovers/evidence/milestone-01-final-native-corrections/tickets/service-desk-ticket-overview.png`
- `docs/development-handovers/evidence/milestone-01-final-native-corrections/tickets/service-desk-ticket-history.png`
