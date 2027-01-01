# Security Fixes And Releases — Steve’s Checklist

To report a suspected vulnerability, [follow the private reporting instructions](../../SECURITY.md). For agreed work, [check the branch rules](#release-development-branch), [follow the release procedure](#application-release-procedure-from-v231-onwards) or [find the documentation checks](#mandatory-documentation-checks-for-every-release).

## In Simple Terms

**Release status:** See [Development Status](../development-guide/Development-Status.md) and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for the current version and verified availability. The editable `TZ: "Europe/London"` is an approved UK example, not a requirement to use that zone.

This is Caffoot Lite's **short, repeatable process** for correcting security problems and publishing a release. It is written for Steve and contributors in plain British English. Use the relevant steps once, record actual evidence, and avoid repeating a completed audit or test without a reason.

**Steve authorises the scope, the merge, the release and any public vulnerability disclosure separately.** Planning, a green check or a merged pull request is not permission to publish. Preserve the protected `main` branch; do not bypass its pull-request rules or rename the required `release-documentation` check.

## Device Catalogue Maintenance

Bundle the reviewed offline suggestions with each release. Compare with the preceding published catalogue and [approved additions](https://github.com/Caffoot/Caffoot-Lite/issues/631#issuecomment-8089707084). Check dated sources and remove duplicates from proposed additions. Retain every shipped manufacturer, model and type association, even for discontinued equipment. Add evidenced omissions without rolling expiry, guesses or silent renames. Merge versions in release order, newest first. Check the displayed order against the approved lists, including older series. Keep local choices available between releases. Check that a matching manufacturer keeps its saved types and offers the other models for those types. Restore older software titles with different punctuation under their original keys. Preserve permanent keys, local overrides, archives, historical values and Custom options. Verify unchanged records, backups and matching-image rollback. Keep independent catalogue updates under [#583](https://github.com/Caffoot/Caffoot-Lite/issues/583). Never fetch suggestions at runtime.

## Release Development Branch

Keep `main` as the only permanent stable branch. Each agreed application release has one temporary development branch named for its target version, for example `v2.3.0`. Create it from the current `main` only when work on that release is ready to begin.

![Next-release branch lifecycle: reviewed issue PRs merge into the version branch, their temporary branches are deleted on merge and the checkpoint is verified before the next issue. Only the final approved release PR merges into main.](release-development-branch.svg)

*Focused issue PRs target the version branch; the final release PR alone targets main. The diagram shows the order from the next release. For v2.3.4, verify the checkpoint before deleting the merged issue branch.*

Earlier releases followed their recorded branch procedures and decisions. From v2.3.1 onwards follow the [eight-stage application release procedure](#application-release-procedure-from-v231-onwards) below; the focused issue PR procedure applies from v2.3.4 onwards.

1. Open one consolidated draft pull request from the release branch into `main`. Record each feature's agreed design and acceptance in its existing GitHub issue.
2. For v2.3.4, create a temporary issue branch from the current version branch, named for the version and issue (for example, `v2.3.4-620`). Normally keep one issue branch active at a time. Complete approved work, related documentation and affected tests in a focused draft PR targeting the version branch, never main. Record design, decisions, review, acceptance and evidence links in the existing issue; keep one release test record. Merge only reviewed, tested and accepted work, verify the exact integrated revision and applicable evidence, then create and verify the existing recovery checkpoint. Keep GitHub’s automatic head-branch deletion disabled. Verify that setting before each issue merge. After independently verifying the integrated recovery checkpoint, Alan must cite [Steve’s standing cleanup authority](https://github.com/Caffoot/Caffoot-Lite/issues/638#issuecomment-8087547007) in the handover, name the exact merged issue branch and expected tip and instruct deletion of that branch alone. Recheck the merge, unchanged tip and checkpoint immediately before deletion. Stop on any mismatch. Verify the branch is absent afterwards. Qualifying cleanup needs no further approval from Steve. Any platform consent remains separate. Before closing the increment and starting the next issue, confirm the merged branch is absent and all authorised retained references remain unchanged, including `main`, the current version branch, intentional asset archives (such as `v2.3.4-661-assets`) and checkpoint tags. If cleanup is blocked, record the blocker and do not start another issue branch. Do not delete unmerged, unrelated, protected or checkpoint references. Reuse valid test results; do not repeat checks without a technical reason.
   From the next release, apply [Steve’s revised branch lifecycle](https://github.com/Caffoot/Caffoot-Lite/issues/693): merge only approved, reviewed and tested temporary issue or task branches. As part of the same integration operation, the responsible contributor confirms the exact merged head and integrated result, removes the completed temporary branch and verifies its absence. No separate checkpoint-dependent cleanup handover, repeated merge verification or further owner approval is required. Do not delete on any mismatch; protect unmerged work, `main`, the active release branch until verified publication, intentional asset archives and all checkpoint tags. Use the existing authorised Git capability; automatic head-branch deletion must not remove the release branch prematurely. The accepted integrated revision still receives its independently verified recovery checkpoint before the next increment.
3. Prepare the complete target release on that branch, including integrated verification, version-specific documentation, release configuration and Steve’s private acceptance. Before documentation acceptance, complete the full affected-guide review in the [project working instructions](../../AGENTS.md#documentation), record the evidence and limitations in the existing release pull request, and obtain technical review and Steve’s documentation acceptance before website preparation from the accepted guide snapshot.
4. Obtain Steve’s explicit approval to merge the completed release PR into `main`. Do not merge individual features into `main` during release development.
5. Obtain separate publication approval and follow the existing protected-main publication procedure below. Verify the public release before removing the temporary release branch.
6. Create the next version's development branch from current `main` only when the next release is agreed and ready to start.

Approved standalone documentation-only changes may use temporary task branches, deleted after accepted merges. Security-sensitive work still requires private or coordinated preparation when necessary. No changes to existing security, verification, disclosure or publication safeguards are implied.

### Development Recovery Checkpoints

From v2.3.4 onwards, preserve the exact accepted repository state after repository readiness and each completed, tested and accepted development increment. Keep one release branch and one final draft release PR, with normally one temporary issue branch at a time. Checkpoint tags are not additional branches or releases.

1. Complete the existing applicable verification and acceptance requirements. Commit and push the coherent increment, including the required documentation and recorded evidence. Identify the exact accepted integrated version-branch commit in the existing release PR and relevant issue; distinguish the tested application revision from any subsequent evidence-only commit.
2. The assigned contributor with verified Git tag capability creates and pushes a new Git tag pointing to that exact commit. From the next release, merged temporary issue-branch cleanup is part of the merge operation and does not wait for tag creation. Use descriptive lower-case names under `checkpoint/`, for example `checkpoint/v2.3.4/01-repository-prepared`. Use the next sequence number for each accepted increment. Never force, move, reuse or overwrite a checkpoint tag.
3. Alan reads the tag directly from GitHub and verifies that its commit matches the recorded accepted revision. Record the tag, full commit and existing acceptance/evidence links in the release PR. Continue to the next increment only after this readback. If creation or verification fails, record the blocker; do not claim a checkpoint exists or ask Steve to perform routine Git operations.
4. Retain every checkpoint until the release is successfully published and verified. Do not delete them automatically. Any subsequent deletion, recovery operation that rewrites history, or replacement of a development branch requires Steve's explicit approval. If a development branch is lost or later work must be abandoned, use the last applicable accepted checkpoint as the recovery source, preserving later evidence and checking the restored revision before resuming. Prefer ordinary corrective commits where practicable.

These are repository recovery points only. They are not public release version tags, GitHub Releases, Docker images, website packages or backups of application data. Do not dispatch publication or add a workflow because a checkpoint is created. Keep protected main, existing tests, security safeguards, separate publication approval and the stopped-volume recovery procedure unchanged. Do not publish private material or sensitive security work through checkpoint tags.

## Application Release Procedure From v2.3.1 Onwards

This is the authoritative sequence for application releases from v2.3.1 onwards, implementing the mandatory repository-readiness rule in [AGENTS.md](../../AGENTS.md#development). The existing security-fix route, protected-main controls, publication safeguards and Steve’s separate approvals remain in force. The shared verifier supports central development status and prepared public installation examples from v2.3.1 onwards. Do not weaken strict publication checks.

### 1. Repository Preparation

Complete the repository setup before any application development begins. Prepare the target documentation as intended live release content, maintain it throughout development and verify it at final acceptance. Record actual publication and public image availability only after verification.

- Agree the target version and milestone scope. Create the version-specific development branch from published `main` and open one consolidated draft PR.
- Dave prepares the entire repository for the target version: README, installation and recovery instructions, root and versioned Portainer YAML files, Docker Compose and Docker CLI installation instructions, development and private testing configurations, user and administrator guides, technical documentation, documentation indexes, release-note structure, the About screen, Help & Guides references and relevant website preparation.
- Prepare all three public installation methods at branch setup using the intended target image tag. The root Portainer YAML must be byte-identical to its maintained versioned guide example. Maintain these throughout development; verify rather than create them at finalisation. Keep private testing configuration separate. Public image creation occurs only during authorised publication; do not promote or use the public examples before verifying the release and image availability.
- Preserve historical documentation, compatibility and previous release configurations.
- Alan ensures the workflows and verifier support the agreed process, with the specific changes reviewed and approved before implementation. Preserve all publication safeguards.
- Before readiness approval, Dave (or Colin when Steve assigns him) must audit the entire tracked target-version repository against approved GitHub decisions and repository standards, not merely changed files or a sample. Account for every tracked path or coherent group, including application source, tests, documentation, naming, configuration, installation, recovery, website material, workflows and release safeguards. Correct preparation-related defects within Steve’s authorised scope; report other defects or conflicts and obtain Steve’s approval before changing them. Record the exact revision, coverage, findings, corrections, verification evidence and outstanding limitations in the dedicated readiness audit issue; link it from the release PR. Alan reviews the audit and verifies readiness before Steve explicitly approves it. This initial audit does not replace the mandatory final whole-repository audit or other acceptance gates.
- From the next release, the existing readiness audit must also demonstrate complete end-to-end operational readiness under [Steve’s instruction](https://github.com/Caffoot/Caffoot-Lite/issues/693). Verify actual authorised access and capability for the assigned contributors to assign and receive work, implement, test, independently review, retrieve and preserve evidence, merge, remove merged temporary branches, create and verify checkpoints, prepare recovery and carry out applicable release and website procedures. Demonstrate the working arrangement before declaring readiness; do not rely on written assurances or use Steve as the routine messenger or technical coordinator. Resolve capability, access and coordination blockers before application development. Use the capable tool first. Preserve existing owner approvals, independent review and release safeguards; no new automation, permissions, infrastructure or cost without specific approval.
- Alan technically reviews the complete repository setup and demonstrated working process and records readiness evidence in the audit issue, with a concise link in the release PR. Steve explicitly approves repository readiness.

**No application development begins until Steve approves the complete repository setup. No exceptions.**

### 2. Application Development

- Follow approved GitHub specifications and designs. Reuse and simplify existing code within the approved scope.
- Maintain documentation and all three installation methods alongside application changes.
- Use the focused issue branch and PR procedure above. Test affected functionality using the existing test procedures; reuse valid accepted evidence. Commit coherent batches, not fragmented corrections.
- Record development status in the existing draft PR and development records, not in repeated candidate, draft or unreleased notices throughout normal user documentation. Do not claim unimplemented features or public image availability.

### 3. Application And Documentation Acceptance

- Before final release acceptance, Dave performs a consolidated, read-only audit of the entire tracked target-version branch, not merely the latest diff. Account for every path or coherent group against approved requirements: application functionality, UI and coding standards, tests and test integrity, documentation and screenshots, naming, repository hygiene, configuration, installation, recovery, website material and release-facing readiness. Use the approved [whole-branch audit scope](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7727938273) and [standing decision](https://github.com/Caffoot/Caffoot-Lite/pull/581#issuecomment-7728403982). Record the exact revision, actual coverage and limitations, confirmed discrepancies with locations, requirements, evidence and smallest necessary corrections in one consolidated report in the final audit issue, linked from the release PR. Do not change files during the audit. Alan reviews the report and Steve explicitly approves any corrective batch. Retain valid passing evidence and historical material, verify affected corrections, and keep all existing acceptance and publication gates. Do not repeat the entire audit solely because a targeted correction was made.
- Complete the required functional, security and accessibility verification, private Raspberry Pi and browser acceptance, and applicable backup, upgrade and recovery testing. Use the existing [private Pi acceptance runbook](../development-guide/Private-Raspberry-Pi-Acceptance.md).
- Dave reviews the affected documentation against the tested application using the full review requirements in [AGENTS.md](../../AGENTS.md#documentation). Alan technically reviews the documentation and records evidence and limitations in the existing release PR.
- Steve accepts the application and documentation before website preparation. Do not repeat accepted testing without a genuine technical reason.

#### Mandatory Documentation Checks For Every Release

These checks apply to every release, not only the next version. They are a required part of the whole-repository audit, not a limit on its coverage. Prepare the documents at branch creation, maintain them alongside the work and verify them together against the exact release revision and approved decisions at final acceptance.

| Area | Verify |
| --- | --- |
| README | Target version, intended audience and functionality match the accepted application. |
| Roadmap | Current release positioning, future scope, dependencies, provisional work and links reflect approved decisions. |
| Development Status | Current boundary, verification, acceptance and outstanding limits are accurate. Dated checkpoints are clearly historical. |
| Installation and recovery | Portainer, Docker Compose and Docker CLI examples use the same target image. Check commands, configuration, prerequisites, upgrade, backup and recovery against the approved procedures. |
| Release notes | The complete approved scope and known limitations are accurate and link to the appropriate instructions. |
| Technical documentation | Schema, permissions, configuration, interface and behaviour match the tested application. |
| Website | Intended public release, documentation pin, installation and release links, and version labels match the accepted website package. Validate the prepared website separately before publication or deployment. |
| Historical documentation | Earlier guides, evidence, version pins, screenshots and compatibility links remain accurate for their own releases and accessible. |

Record the exact revision, coverage, discrepancies, corrections, actual checks and limits in the existing release PR. Distinguish intended live wording from evidence of publication. Recheck GitHub Releases and public image availability after authorised publication before claiming either is available. Keep the existing technical review, Steve’s acceptance and separate publication and deployment approvals.

### 4. Website Preparation And Acceptance

- Dave prepares the website from the accepted documentation and audits the whole site for accuracy, simplicity and consistency. Remove unnecessary duplication, redundant navigation and unnecessary version labels. Retain meaningful version identifiers, approved design, URLs, accessibility and privacy behaviour.
- Alan technically reviews the consolidated offline preview. Steve reviews it using the established [offline preview procedure](../../website/README.md#offline-website-preview): one ZIP download link, one complete Terminal command to paste and one browser URL. Safari can be used, but it is not a separate acceptance gate.
- Steve accepts the website. For the localhost website preview, serve only prepared website files on `127.0.0.1`. Keep the approved browser-public production analytics values and their matching wording in GitHub source. Verify that choosing Allow Analytics on localhost sends no analytics requests. Retain the HTTPS, exact production hostname and standard port safeguards; keep credentials and private operational settings out of source. Keep normal production indexing configuration; do not add temporary `noindex` directives or a disallow-all `robots.txt`. Never expose or deploy the preview. Production indexing checks and separate deployment approval still apply.

### 5. Final Repository Verification

- Verify existing version references, root and versioned Portainer file equality, Docker Compose and Docker CLI instructions, documentation and links. Pin Help & Guides to the accepted immutable documentation revision after the reviewed guides are committed; do not substitute a branch link or pin an unaccepted guide revision.
- Finalise release notes, archive the completed development handover and record Steve’s actual acceptance. Do not record completion before acceptance.
- Apply any remaining approved corrections as one coherent batch. Verify the complete preparation against the existing release requirements before committing; do not use successive failing Actions to discover individual errors.
- Verify [Mandatory Schema And Test Alignment](Testing-and-Maintenance.md#mandatory-schema-and-test-alignment) for the schema being released, including all current-schema test expectations and retained historical migration assertions. For a schema-changing release, require valid passing full backend evidence before merge; do not defer that first full run until publication.
- Complete mandatory release verification against the final revision, including the strict publication preflight, required CI and the publication notice, link and version scan described below. Record actual results and limitations.

**This stage is for verification and finalisation of an already prepared repository, not preparation from scratch.**

### 6. Merge And Publication

- Steve explicitly approves merging into `main` after the required checks pass. Merge through the existing protected PR process.
- Steve separately approves publication. Use the existing [Publish Release procedure](#publish-release-in-one-controlled-run) from protected `main`.
- Build and publish the AMD64 and ARM64 Docker images; verify both architectures, anonymous registry access and the GitHub Release. Do not announce availability before verification.

### 7. Website Deployment

Use the single [website release procedure](../../website/README.md#publishing-updates) for all website releases. It is authoritative for preparation, package verification, Alan’s technical review, Steve’s visual acceptance and approval to dispatch Website Publish, the permanent non-latest website asset, the separately authorised one-command deployment and rollback, live and analytics verification, search engine notification and final acceptance. The [website version and package format](../../website/README.md#website-version) are independent of the application version; retain legacy-backup compatibility and verify the permanent asset and title before retiring the previous approved ZIP.

Prepare offline, but do not switch the live site until application publication and public image availability have been verified and Steve has explicitly approved deployment. Dave prepares the guarded deployment command and Steve executes it. Reuse valid evidence, record results and limitations in the existing release test record, and stop on failed checks. Preserve the existing recovery, privacy and separate approval safeguards, including Steve’s explicit approval before IndexNow submission through OpenSEO. Google Search Console remains separate. Alan completes technical review and Steve gives final acceptance.

### 8. Release Completion

- Complete and verify the production installation. Record actual release results, close completed issues and preserve historical release records.
- Remove the temporary development branch after verified publication. Start the next release only after its scope is agreed, repeating the repository-readiness gate.

Prepare everything possible at the beginning, maintain it throughout development and verify everything required at the end. Follow approved GitHub instructions without deviation, never weaken verification to obtain passing Actions and never repeat accepted work unnecessarily.

## The Straightforward Route

| Step | What We Do | Steve’s Decision Or Evidence |
| --- | --- | --- |
| **1 — Report privately when necessary** | For a possible security weakness, use [SECURITY.md](../../SECURITY.md) and a private GitHub Security Advisory/reporting route. Never put vulnerability details, credentials, demonstrations or secrets in public issues or PR discussion. Ordinary non-security bugs can use the public bug-report form. | Agree whether the report is a confirmed weakness, needs a focused check, or can be closed without a fix. |
| **2 — Agree a small scope** | Review the established application and existing tests; describe the intended fix and affected version without disclosing sensitive details. Keep the scope limited to what is evidenced. | **Approve the exact corrective work** before code or test changes begin. |
| **3 — Prepare the change** | Use the agreed release development branch and consolidated draft PR against protected `main`, or an approved standalone documentation task branch. Include necessary regression tests, current documentation and, where appropriate, version-specific release notes, Portainer example and release-image workflow. If a public PR would reveal an unpatched weakness prematurely, agree a private/coordinated preparation and disclosure plan first. | Review the proposed files and decide whether the batch is ready for validation. |
| **4 — Verify once** | Run the relevant existing backend, browser and permissions tests; run Docker Compose lifecycle testing when deployment, persistence or the release gate warrants it. Check the required documentation status and history-secret scan. Record which checks actually ran and what was not tested. | Review results and any remaining practical risks; do not insist on unrelated, speculative audits. |
| **5 — Protect existing installations** | Verify affected roles, MFA and data paths where relevant. Preserve the actual Docker `/data` mount, SQLite inventory and TLS material. Review the applicable backup/restore and upgrade instructions without changing users' storage mappings. | Confirm the change is acceptable for existing installs and for the proposed new version. |
| **6 — Approve and merge** | Confirm the intended PR contents, passed required checks and active `main` protection. Merge through the normal PR process and confirm the result. Retain an application release branch until publication has been verified; remove a standalone documentation task branch after its accepted merge. | **Explicit approval to merge**; never merge merely because CI is green. |
| **7 — Approve and publish a version** | Before tagging, verify that the *new version* has approved release notes, an appropriate versioned Portainer example, and a working image-publication workflow. Confirm the final `main` commit and release version; create/publish the Git tag and GitHub Release only after approval. Verify the Docker build produced the intended AMD64 and ARM64 image and that its GHCR package is public. Record any verification not actually performed. | **Separate explicit approval to tag, build and publish**. Website updates and production deployments are separate actions unless expressly included. |
| **8 — Disclose and close** | Coordinate the private advisory's publication only when the fix and affected-version guidance are ready. Record the release, tests, status, links and any consciously deferred work in the relevant tracker. Stop when the agreed checks are complete. | **Separate approval to publish an advisory**, where one exists; confirm the release is complete. |

<a id="important-release-workflow-check"></a>

### Publish Release In One Controlled Run

The [Publish Release workflow](../../.github/workflows/publish-release.yml) is the **only publishing entry point**. It runs on a manual GitHub Actions request, rather than publishing automatically when a PR is merged or a tag is pushed. It supports stable version numbers such as `2.0.3` and `2.1`; the leading `v` is optional.

After the version's consolidated development and release-preparation pull request has been reviewed and merged, and **only after Steve has explicitly approved publication**:

1. Open [GitHub → Actions](https://github.com/Caffoot/Caffoot-Lite/actions), choose **Publish Release**, then **Run workflow**.
2. Select **main**, enter the approved version number, and select **Run workflow**.
3. Review the workflow results. Do **not** tell users to pull the new image until the GitHub Release and the public multi-platform image are confirmed.

The workflow permits publication only by Steve’s GitHub login, `sdelnevo`, including re-runs, and only from protected `main`. Changing the permitted account needs a reviewed, separately approved update. This does **not** require a personal access token or account credentials in the repository.

Before making anything public, the workflow checks the About-page version, README, installation guide, root Portainer file, release notes, historical handover and duplicate version tags. It rejects a version that is not newer than the latest published release. It then runs our **existing backend, Chromium, Docker persistence, release-documentation and Git-history tests**, sharing their maintained definitions rather than creating alternative checks.

Once those checks pass, GitHub creates the new tag at the **exact tested commit**, builds and pushes the AMD64/ARM64 Docker image, checks both platforms and attempts an anonymous registry read to confirm public access. **Only then** does it publish the GitHub Release using the approved release-notes file. Creating a tag using the workflow's standard `GITHUB_TOKEN` does not start a second publication workflow; the old tag-triggered image workflow has been replaced.

**If any publication step fails:** stop and inspect the Actions log, tag, GHCR image and GitHub Release. A failed run may already have created a tag or image. One step can succeed before a later step fails. The duplicate-tag safeguard will intentionally refuse an ordinary re-run. Agree a focused recovery before trying again; never silently delete, rewrite or retag an existing release.

**Safe testing:** Pull requests modifying the release process run read-only preflight tests with **no tag, image or GitHub Release creation**. The existing required `release-documentation` check retains its job identifier. Each actual release still requires its own approved version references and documentation; the publishing workflow itself should not need a version-specific rewrite.

Website publication, production deployment and any security-advisory disclosure remain separate decisions.

During development, `python3 scripts/verify_release.py` can validate candidate files without granting publication rights. After finalisation it checks the prepared release files. From v2.3.1, development verification reads the target, published baseline and availability gate from Development Status, checks the prepared public installation methods and preserves the separate source-build/private acceptance path. Earlier candidate fixtures retain their original checks. The normal `release-documentation` job uses the shared verifier, including both legacy-guide byte-equality checks.

**Historical example:** `python3 scripts/verify_release.py --version v2.2.1` was the strict check for v2.2.1. Its accepted handover is [the v2.2.1 release testing record](../historical/development-handovers/v2.2.1.md). Neither v2.2 nor v2.2.1 evidence verifies v2.2.2.

**For each next release:** After separate approval of the exact final revision and the required acceptance gates, run the strict preflight with `--version` set to the agreed target version. Verify the already prepared intended public tag in all three installation methods and matching root and permanent-guide Portainer examples, with availability conditional on successful publication. Reconcile final instructions and notices, and archive the completed handover under the version-specific historical path. Mark it historical and record `Release acceptance: complete` only after Steve’s actual acceptance. Reconcile active handover links. Report pending gates rather than declaring completion.

The public image need not exist before the workflow that creates it. The unchanged workflow builds/pushes the exact tested revision, verifies AMD64/ARM64 and anonymous access, then publishes the GitHub Release. Public installation directions and announcements wait for successful verification and their separate approvals.

The publication workflow still enforces its separate protected-main/manual entry restricted to Steve, exact tested commit, required regression/security checks, version, tag collision, newer-version and architecture safeguards. It sets the source revision label during the build and reads the public registry manifest without credentials. A manifest read is not an anonymous image pull and does not read either platform’s image configuration. During separately approved publication, verify anonymous pulls and the exact source revision label on both AMD64 and ARM64 before announcing availability. Repository consistency alone proves none of those external results.

### Mandatory Publication Notice, Link And Version Scan

During release preparation, inventory and prepare the final wording after verified native, upgrade and recovery evidence. Keep the central development boundary truthful until Steve authorises finalisation after the required offline website preparation and independent audit. Recheck affected acceptance/audit evidence after final changes. Record the inventory, exceptions and exact final-head results in the agreed issue and release PR; obtain independent review and Steve’s separate acceptance. Unresolved notices or links block release.

Explicit `--version` preflight for v2.2 and later runs `check_publication_notices` automatically. The existing publishing workflow uses that preflight without a workflow change. A successful explicit CLI run lists every scanned surface so its output can be retained as release evidence. The v2.2.1 inventory has 73 surfaces:

- Entire root README, installation, Compose and target Portainer files; target release notes; application shell, both Help & Guides fragments and the application script (then containing Settings About/help); roadmap, security and community participation pages; developer-guide, historical and development-handover indexes, and the current product vision.
- All Markdown and YAML files beneath the permanent target guide directory, including future subdirectories, except `screenshots/` evidence records.
- Only **Current Release And Next Work** in AGENTS.md, **Start With An Agreed Scope** in CONTRIBUTING.md and **Current Boundary** in Development-Status.md. Missing current sections fail. The current-direction paragraphs in both product planning documents and the named version-specific documentation guidance paragraphs in AGENTS.md and CONTRIBUTING.md are also required and scanned; dated planning records and reusable procedural policy outside those paragraphs remain excluded.
- The introduction of every compatibility notice at both legacy paths, including both version indexes, up to **Original v2.1 Sections**. The v2.1 archive, installation links and original section labels/anchors remain version-specific compatibility guidance. Candidate references in an introduction must still be reconciled at finalisation.

The scan rejects unreleased, private/isolated-review and release/review-candidate notices, release-specific draft labels, obsolete image-availability warnings, prior-version-current claims and incorrect target descriptions/titles. Current indexes/status must name the requested version. Local Markdown/image links and section addresses must resolve. Existing About/version, immutable Help & Guides, final public image, root/guide equality, required configurable IANA TZ, complete v2.1 archive, legacy-anchor and accepted-handover checks remain mandatory.

Exceptions are deliberate: older release notes/archives/tags, dated milestone evidence and screenshot provenance are not active release claims; original compatibility labels and retained HTML anchors/image addresses may contain old draft wording. Ordinary product actions such as **Save as Draft**, email-template drafts and cancelled form drafts remain valid. Historical v2.1 installation access stays prominent in root installation during and after finalisation. External availability and exact immutable content still require separate verification; local link checks do not prove public image access or Steve’s acceptance.

From v2.3.1, read-only development checks require the central truthful target/baseline status and availability gate, target public-image examples for Portainer, Docker Compose and Docker CLI, and separate source-build configuration. The development boundary cannot pass explicit-version publication preflight. Earlier candidate checks retain their unreleased notices and private image reference. Preserve the compatibility indexes, section anchors and earlier installation, Portainer and release-note records.

For each release, the [final stopped-volume recovery rehearsal](../../tests/release/test_volume_recovery.py) verifies the immediately preceding successfully published application image and the exact candidate, using fully isolated fictional data. The authorised Recovery Rehearsal workflow selects the published source automatically using the verified publication and dependency records, exact tag, immutable image digests, native platform and strict revision labels; an unavailable or contradictory provenance check stops execution. The opt-in driver requires the exact clean checkout and both bound image identities. Verify a complete stopped backup, matching-image restore, upgrade, restart and recreation, stopped candidate backup and matching restore, and rollback from the untouched original backup into separate storage with the original image. Compare complete data, archive checksums, settings, ownership, permissions and affected migration and security behaviour. Retain representative active and historical records, not repeated historic-image rehearsals. For v2.3.3 this means v2.3.2 schema 37 to schema 38, including the reservation migration and restored proof safeguards. Older published guidance and historical evidence remain unchanged; no skipped-version path is implied. The development Compose lifecycle is not this rehearsal. [Steve’s v2.3.2 decision](https://github.com/Caffoot/Caffoot-Lite/issues/585#issuecomment-7712277985) removed the separate rehearsal as a mandatory gate for that release only; it was not performed. [Steve’s standing recovery scope](https://github.com/Caffoot/Caffoot-Lite/issues/619#issuecomment-7963838468) applies to subsequent releases.

The coordinated v2.2.2 switch retained exactly one active root Portainer stack, with an identical permanent-guide copy and the previous v2.2.1 stack and installation guide in the archive. That release pinned its Help links in `interface/application.js`, `interface/screens/settings.html` and `interface/screens/my-account.html` and reconciled both About displays. Preserve the published v2.2.1 image and its pinned Help snapshot.

From v2.3.3, My Account is the single Help/About owner. Commit the reviewed guide content before pinning the My Account links, the live Settings & Data installation storage link in the Settings screen and the backup guidance action in the application script to that same immutable guide revision. The backup guidance action must retain its specific Back Up A Complete Installation section link. Reconcile the My Account About version with the target and keep development status in the central record. The publication notice scan still covers the application script and both screen files. Earlier modular and standalone About layouts retain their historical verification checks.

The current [release verifier](../../scripts/verify_release.py) checks the time-zone setting in the Portainer stack and in the versioned candidate Compose example. The approved editable `TZ: "Europe/London"` example is accepted for v2.2.2 and later Portainer stacks and candidate Compose examples, provided the value is a valid IANA time zone. The earlier published v2.2.1 Portainer exception remains unchanged. Missing or invalid time zones still fail preflight. A documentation ZIP is not a passing preflight.


The existing [Release Documentation](../../.github/workflows/release-documentation.yml) retains the protected-branch job identifier `release-documentation`. The [Application Backend Tests](../../.github/workflows/backend-tests.yml), [Application Browser Tests](../../.github/workflows/browser-compat.yml), [Docker Tests](../../.github/workflows/compose-lifecycle.yml) and [Security Checks](../../.github/workflows/git-history-secrets.yml) have different triggers. Inspect the actual run for the relevant commit: **a skipped or untriggered workflow is not a pass**. See [GitHub Actions](https://github.com/Caffoot/Caffoot-Lite/actions).

### Archive The Completed Development Handover Before Publication

In the **release-preparation PR Steve approved, before creating the release tag**:

1. Update the **active development status for that version, if present**, with what was actually delivered, merged PRs and tests, deferred work and the release decision. The [v2.0.3 development handover](../historical/development-handovers/v2.0.3.md) is the archived example. Do not describe planned work as completed.
2. Use Git history for completed development material. Retain the version-specific acceptance record required by release preflight in `docs/historical/development-handovers/`, mark it **historical** and keep its links valid. Do not create duplicate archives or evidence directories.
3. Remove or replace links to the old active file in the root README, Development Guide, contributor guidance and any other referencing document. Check the resulting links and normal required GitHub checks. **Do not present an outdated "Current Development Status" document as current.**
4. Only create the next active handover once Steve has agreed the **next** version's development scope. If no scope is approved, leave no active handover and use GitHub's current published release and closed issue/PR evidence as the starting point.

Archiving is part of release preparation, **not** an automatic background action. Publication, merging and the next implementation phase each still require Steve’s approval.

<a id="keep-the-owner-experience-simple"></a>

### Keep Steve’s Review Simple

Where possible, the contributor doing the work should prepare the branch, PR, changelog and evidence, then give Steve **one clear decision at a time**: approve the scope, approve the merge, approve the release, and separately approve advisory disclosure when needed. Do not ask Steve to repeat completed work or perform needless manual Git operations. If GitHub permissions require Steve to act directly, provide the exact page and plain-English instruction; never imply an action succeeded without verification.

## Proportionate Recurring Security Checks

Steve approved this cadence on 2 November 2026 in the completed [v2.0.2 security tracker #255](https://github.com/Caffoot/Caffoot-Lite/issues/255):

- **Every release:** run security regression tests relevant to its changes, including applicable authentication, permissions and dependencies.
- **Broader review:** every **three feature releases or at least once annually**, whichever comes first.
- **Change-driven:** check security boundaries when authentication, MFA, authorisation, sensitive information, imports or deployment protections materially change.
- **Incident-driven:** investigate reported vulnerabilities privately and promptly, without waiting for the next release.

This is a proportionality rule, **not** an instruction to run a full security audit for a documentation or visual change.

## Reference Without Reopening Completed Work

The [v2.0.2 security review #255](https://github.com/Caffoot/Caffoot-Lite/issues/255) is complete. The published [v2.0.2 release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0.2), [release-preparation PR #256](https://github.com/Caffoot/Caffoot-Lite/pull/256), [workflow housekeeping PR #257](https://github.com/Caffoot/Caffoot-Lite/pull/257) and [historical documentation PR #258](https://github.com/Caffoot/Caffoot-Lite/pull/258) are historical examples, not steps to repeat.

Use the [testing and maintenance guide](Testing-and-Maintenance.md) for technical test details and the [published installation guide](../../INSTALLATION.md) for production deployment and backup instructions. Keep actionable security reports private under [SECURITY.md](../../SECURITY.md).
