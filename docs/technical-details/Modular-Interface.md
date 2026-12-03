# Modular Interface — Issue #282

The [Issue #309 presentation amendment](https://github.com/Caffoot/Caffoot-Lite/issues/309) uses one 16px gap between main tabs and the first content block. Headings and secondary navigation keep their own internal spacing. Audit Trail places its tabs before the four shared totals, which remain visible on every Audit tab. Twenty-six previously text-only tabs use the existing shared SVG icons; their labels and actions are unchanged. Focusing a tab reveals its complete label by scrolling only that navigation row. The pinned source files and backend permissions remain unchanged.

The modular interface was released in v2.1. It uses HTML screen modules, separate JavaScript and the twelve approved source stylesheets, with recorded owner amendments. The existing `/`, `/setup`, `/inventory` and inventory fragment entry points remain available. See [Development Status](../development-guide/Development-Status.md) to distinguish published source from later account and Staff workspace additions.

## Source And Rendering

- `inventory.html` is the authenticated compatibility entry document. `setup.html` retains the approved sign-in and first-run layout.
- `interface/screens/navigation.html` contains the one sidebar and header. It is inserted once; changing sections replaces only the page content.
- `interface/screens/` contains Dashboard, Devices, Device Inventory, Details/forms, catalogues, IPAM, Racks, Users, Account, Settings, Audit Trail, migration and shared fragments.
- `interface/application.js` retains the existing inventory calculations, API bridges, edit reservations, form validation, delegated actions and permission controls. `interface/sign-in.js` handles account access.
- `interface/loader.js` loads the screen modules and styles before starting live actions. The application remains inert until session, permissions and central inventory have loaded.
- Templates contain numbered value slots and explicit includes. They are interpolated as strings without `eval`, generated functions or a framework. Existing escaping remains at the data-binding calls. Stored inventory values never become executable template source.

`interface/design-sources.json` maps all twelve immutable sources to their extracted CSS and SHA-256 digests. The CSS starts from exact copies at `c26db4a56bbc30f95b56201e81a7a76d13c6037b`, with explicit approved amendments for Users, Audit Trail and the v2.2.1 Racks changes described below. The [historical source-provenance test](https://github.com/Caffoot/Caffoot-Lite/blob/68dacf123811b41d9ec62179a15ce07a89eadbfc/tests/test_modular_interface.py) verified the exact amendment bytes and original CSS checksums. Its results remain historical evidence; routine testing checks current affected functionality instead of comparing every stylesheet byte. Shared dialog mounting, functional controls, utility declarations and the existing theme preference are separate integration styles. Tailwind's element reset is excluded so it cannot change the approved HTML's native heading and element defaults.

Devices Overview, Inventory and catalogue sections select their own pinned stylesheet. Catalogue records use the approved header, KPI, toolbar and row fragments; existing management and drill-down actions still use the same handlers. The User Workspace uses the approved profile and permission grid, including disabled self-management controls. Device forms move existing controls into the source grids without replacing their listeners or API fields. Shared dialog rules target the overlay itself as well as its contents.

Dashboard Activity keeps the three existing CSV exports in the approved report card. The additional Network Reports button opens the existing detailed reports in an approved catalogue dialog. Section tab strips retain their scroll position and reveal the selected section after navigation or resizing.

The owner-approved [Correction Batch 01](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Owner-Acceptance-Correction-Batch-01.md) adds explicit presentation exceptions: labelled header Close actions, consistent 42px ordinary form controls derived from the original Device/IPAM/Users controls, unboxed searchable options derived from the original device menu, an orange empty-inventory shortcut, and paired maintenance rows. The original pinned sources, manifest and checksums remain immutable; the extracted stylesheets incorporate the explicit approved amendments recorded by the historical source-provenance test. Further design changes still require owner approval. Existing selection, keyboard, discard confirmation and permission handlers remain authoritative; User Workspace closure restores focus to Manage.

The approved source designs remain in Git history. `future-design` is not restored. The original integration specification is unchanged.

<a id="unreleased-v221-rack-stylesheet-amendment"></a>

### v2.2.1 Rack Stylesheet Amendment

The [owner-approved provenance test correction](https://github.com/Caffoot/Caffoot-Lite/pull/527#issuecomment-7342915044) covers only the #488/#489 rack amendment in frozen [#524 at `3d550cd254b37a1ec87d40189fe7eb6f1f5806eb`](https://github.com/Caffoot/Caffoot-Lite/blob/3d550cd254b37a1ec87d40189fe7eb6f1f5806eb/interface/styles/racks.css). It replaces exactly three rail rules (background/right border, last-child left border and hover background) and appends the exact accessory-removal comment and five theme/focus rules. The [original test](https://github.com/Caffoot/Caffoot-Lite/blob/68dacf123811b41d9ec62179a15ce07a89eadbfc/tests/test_modular_interface.py) recorded the old and new bytes and checked the exact appended block before reversing the approved changes for the full-byte and checksum comparisons. The original test and approved source remain in Git history. The application stylesheets and `interface/design-sources.json` are unchanged by the test simplification.

## Access And Persistence

Presentation resources use an explicit packaged-file allow-list and authenticated access; unknown paths and traversal attempts are rejected. Published v2.1 inventory entry requires the established inventory rights. Later own-account and Staff/Department workspace entry deliberately allow the corresponding permitted users without inventory grants. Static resource access does not grant access to protected inventory or administrator data; the relevant server APIs still enforce those rights.

Inventory and account data remain in the existing SQLite database. Historical migration 9 added an email-proof table; published v2.1 reaches schema 10 with challenge/attempt protections. Existing account IDs, passwords, MFA, permissions and inventory records are retained. Personal photographs remain private account data in SQLite. SMTP configuration keeps its existing private file beside the database, with protected secret readback.

## Account Security

Optional email verification requires an authenticated session, CSRF proof and the current password. Email proofs are bound to the account, current address and purpose, expire after fifteen minutes, and are consumed atomically. Password recovery is offered only for a verified address with configured delivery. Its public request response does not disclose whether an account exists or is eligible. Recovery never creates a session or removes MFA: accounts requiring an authenticator must supply it when confirming recovery. Password recovery revokes sessions. Email changes invalidate verification and outstanding proofs.

Email operations have a separate bounded request limit; the existing five-failures/fifteen-minute peer-and-username login limiter is unchanged. Significant blocked sign-ins produce protected, deduplicated audit events. Essential account/security notices go only to verified affected addresses and active verified administrators. Notices are coalesced for one minute per recipient and delivered through a bounded, best-effort queue. Mail failures do not undo account operations or prevent ordinary use. Delivery is not guaranteed across process termination, and no real external mail-provider result is claimed by the automated tests.

See [Account Recovery](../development-guide/Account-Recovery.md) for the strictly local emergency procedure. There is no HTTP endpoint for host recovery.

## Checks And Private Acceptance

The existing Python and Chromium tests cover presentation-resource access, template dependencies, email proof expiry, replay and account binding, MFA-preserving recovery, notification recipient selection and host recovery. The retained `tests/release/test_template_integrity.py` checks template resolution and packaging, not historical stylesheet equality.

`tests/approved-visual.cjs` serves the original pinned HTML over loopback HTTP and captures it alongside the live application using isolated demonstration data at 1440px and 390px. It also captures major tabs, catalogues and device-editor tabs. It does not read an existing installation's data. Different demonstration values are expected; screenshots and geometry alone do not establish pixel equality or owner acceptance. Set `CAFFOOT_VISUAL_OUTPUT` to choose a private output directory.

Build only from the clean implementation commit:

```sh
python scripts/build_private_acceptance.py --expected-branch APPROVED_BRANCH --expected-commit APPROVED_FULL_SHA --save /path/to/private-acceptance.tar
```

Use the explicitly approved branch name and full 40-character commit SHA for the two placeholders; follow the [private acceptance runbook](../development-guide/Private-Raspberry-Pi-Acceptance.md) for the mandatory checks. The script rejects a detached HEAD, checkout mismatches and local changes before Docker. It builds a local image from `git archive`, labels it with the exact commit and verifies that label. When a build proxy requires a private CA, add `--build-ca /path/to/trusted-ca-bundle.pem`. Docker mounts this optional bundle only while installing packages; it is not stored in the image. For the opt-in Compose lifecycle test, set `CAFFOOT_BUILD_CA` to the same bundle path. It has no image push, merge or release action. It must not be used as evidence of a successful build when dependency access fails. See the [Issue #282 handover](../historical/development-handovers/v2.1.md) for current results and limitations.


Batch 02 presentation corrections use `styles/themes.css` for the existing slate dark palette across page and external modal mounts; high-specificity shared controls consume theme tokens with unchanged light fallbacks. `sign-in-controls.css` applies that palette to the public authentication flow without changing protected asset access. The existing preference is also applied by `applySignInTheme` in `sign-in.js`. See the [Batch 02 verification record](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/owner-acceptance-batch-02.md) for measured results and remaining owner acceptance.


Issue #305 explicitly amends Rack Overview to place its existing secondary tabs before the four shared metrics on every subtab, with vertical rhythm measured from live Device Intelligence. It removes only the three Audit Coverage card eyebrows. Scoped integration rules preserve the historical pinned sources. See the [Issue #305 verification record](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/issue-305/Report.md).


Issue #306 reserves two label lines for the OS/version fields in the existing two-column editor, sharing their label row in browsers with CSS subgrid support when enlarged text needs more lines and restores a 15px gap above Create Subnet. Rack details now read valid saved legacy dimensions as well as modern fields. Missing/invalid dimensions display as **Not Recorded**; existing-rack inputs remain blank rather than suggesting unsaved defaults. New racks retain their 600mm defaults. Import review explains that missing dimensions need explicit entry through Correct Rack Specifications; import data and confirmation are unchanged.

**Same-tab printing is an opt-in trial, not the default.** Open `/inventory?rack-print=same-tab`, select a rack and use its existing Print / PDF button. The unchanged generated elevation document prints from a local frame outside the application shell. It remains available after the print call; the next trial or main-section navigation removes it. Remove `?rack-print=same-tab` to use the existing separate print-view tab as the fallback. Native Chromium and owner Safari print/cancel/save acceptance are required before any default change. No authenticated URL is framed and security headers remain unchanged.


For the Issue #309 navigation checks, use the existing isolated visual runner:

```sh
CAFFOOT_INTERFACE_CONSISTENCY=1 CAFFOOT_VISUAL_FILTER='^$' CAFFOOT_VISUAL_OUTPUT=work/issue-309 node tests/approved-visual.cjs
CAFFOOT_INTERFACE_CONSISTENCY=1 CAFFOOT_INTERFACE_CONSISTENCY_EXTRAS=1 CAFFOOT_VISUAL_FILTER='^$' CAFFOOT_VISUAL_OUTPUT=work/issue-309 node tests/approved-visual.cjs
```

The first command checks all affected layouts, the exact icon mapping, keyboard activation and focused labels. The second adds 18px tab-label and empty-inventory checks. These commands use temporary demonstration data, not an existing installation. Follow the existing browser-workflow Playwright setup; `CAFFOOT_CHROMIUM_PATH` can select an already-installed Chromium. [Results and private review instructions](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/issue-309/Report.md) distinguish automated checks from owner appearance acceptance.

## Approved Rack, Recovery And Brand Follow-Up

Issues [#310](https://github.com/Caffoot/Caffoot-Lite/issues/310), [#311](https://github.com/Caffoot/Caffoot-Lite/issues/311) and [#317](https://github.com/Caffoot/Caffoot-Lite/issues/317) were approved on 6 November 2026. Runtime templates restore the shared Remove Accessory button and approved blue/red placement overlays. Vertical accessory drops reuse the existing scroll-preserving helper; no horizontal placement or validation rules change.

My Account now presents saved email verification status and an inline password/request/code flow. Sign In offers guided username-only recovery, immediate live feedback and progressive reset fields. The existing backend eligibility, MFA, proof and privacy rules are unchanged. Sign In and About use the exact primary tagline. The Sign In typography is scoped in `sign-in-controls.css`; About changes only its existing tagline paragraph. These explicit visual amendments do not alter the twelve pinned sources or extracted stylesheets. README and website work are excluded.

Run `CAFFOOT_APPROVED_OWNER_BATCH=1 CAFFOOT_VISUAL_FILTER='^$' node tests/approved-visual.cjs` for the focused isolated browser checks. Set `CAFFOOT_CHROMIUM_PATH` if using a system Chromium. Mocked mail/proof responses in UI checks do not establish real external delivery. Native-browser, screen-reader and private owner acceptance remain separate from automated checks.


## Device Editor Compatibility Controls

The [Issue #327 plan](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-327-Device-Forms-Plan.md) retains working controls within the approved Batch 04 cards: type-specific hardware and catalogue management within Hardware & Lifecycle; custom OS/platform and version controls within Operating System / Platform; VLAN and available-IP selection within Network Identity with Create Subnet in Subnet Guidance; rack creation and software/service management in their respective cards; and Numbers, Code and Link alongside the existing Notes toolbar controls. These compatibility controls do not introduce cards or tabs. Issue #326 is closed historical evidence, not visual acceptance. The #327 owner amendments place physical-server hosting beneath Device Type on General, hide ordinary OS controls while hosting is enabled, filter offered hypervisor products only within the editor and let Notes fill the available body height. Saved values and the existing guest-safety rules remain intact.

Software and server-service names allow up to 100 characters across inline creation, catalogue Add/Edit, retained managers and the settings-save API. Browser and server use the same browser-field length counting. Existing stored names and unknown metadata are not truncated or migrated; unchanged legacy names survive other catalogue updates. A new or renamed oversize name is rejected atomically. Other field limits and permissions remain unchanged.


## Device Follow-Up Regression

Issue #332 adds `tests/device-form-followups.cjs` to the existing isolated visual runner. Use `CAFFOOT_DEVICE_FORM_FOLLOWUPS=1 CAFFOOT_VISUAL_FILTER='^$' node tests/approved-visual.cjs` for dependent choices, rack location defaults/manual overrides and Details close behaviour. It uses fictional records and a temporary SQLite store, captures the unchanged Batch 04 source alongside live Details and checks real saving/history. The regular browser workflow runs it after the existing editor and #331 modules. Native Safari remains owner acceptance; Chromium results do not certify it.
