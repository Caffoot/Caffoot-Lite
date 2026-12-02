# Caffoot Lite v2.2.1 — Draft Release Notes

**Draft — unreleased.** This maintenance candidate contains the accepted corrections below and keeps database **schema 32**. Published v2.2 remains unchanged. No public v2.2.1 image or release is available. The [complete candidate guides](how-tos/features-and-instructions/v2.2.1/README.md) include installation/configuration and recovery preparation; they do not authorise a build, deployment or production upgrade.

## Personal Details In Manage Permissions

The existing orange **Done** button saves changed Personal Details from any of the four tabs, then closes after a successful save. The separate **Save Personal Details** button is removed from this dialogue. Switching tabs keeps unsaved details. **Close** or Escape offers **Keep Editing** or **Discard Changes** when details have changed.

Validation or save failure retains the draft and exposes Personal Details for correction. Duplicate submissions and accidental dismissal are blocked while saving. A confirmed save followed by a refresh failure is reported as saved, with a request to reload. Independent roles, permissions and account controls keep their existing save behaviour; security, self-protection, server validation and revision checks remain in place. My Account keeps its existing controls.

See the [draft Personal Details instructions](how-tos/features-and-instructions/v2.2.1/Personal-Details.md). The approved scope and authorisation are in [#515](https://github.com/Caffoot/Caffoot-Lite/issues/515).

## Temporary Sign-In Restrictions

Sign-in shows **Sign-In Temporarily Restricted** after the fifth counted failure and on subsequent blocked attempts. For example: “Too many unsuccessful sign-in attempts. Please try again in 12 minutes.” The server calculates the actual remaining wait, rounded up to the next whole minute, with “1 minute” when appropriate. The same feedback covers password and authenticator failures, including required MFA enrolment.

Incorrect credentials below the limit retain their existing generic error. The existing five-failure rolling 15-minute limit, peer/normalised username scope, security checks, audit/notifications and successful clearing remain unchanged. Blocked retries do not add failures or extend the restriction. The message does not confirm that an account exists. There is no live countdown or interface redesign. First-administrator setup and recovery retain their existing behaviour.

See the [unreleased sign-in instructions](how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md) and [approved #517 plan](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7337886133). The accepted [#516 investigation](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7339544345) did not reproduce the original incident or establish an authentication defect; this change does not claim to correct that incident.

## Network Rack Appearance

The existing accessory removal confirmation uses standard secondary and destructive button styling, visible keyboard focus in both themes and wrapping actions on narrow screens. Both vertical 0U rails restore slate shading and 2px boundaries at each U position, including while hovering. Existing rail widths, geometry, occupied accessory colours, placement, permissions and removal behaviour remain unchanged.

See the [unreleased rack instructions](how-tos/features-and-instructions/v2.2.1/Racks.md) and approved [#488](https://github.com/Caffoot/Caffoot-Lite/issues/488#issuecomment-7340063044) and [#489](https://github.com/Caffoot/Caffoot-Lite/issues/489#issuecomment-7340063815) scope. The existing nested-editor keyboard focus issue [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525) and 320px rack-page overflow [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526) are deferred outside v2.2.1.

## Installation And Documentation Preparation

The complete permanent [user and administrator collection](how-tos/features-and-instructions/v2.2.1/README.md) carries forward unchanged workflows and integrates the three corrections. Five approved v2.2.1 screenshot originals retain their checksums, descriptions and captions; unaffected v2.2 illustrations remain linked to their originals and labelled by source version. Published v2.2 guides, both compatibility path sets, root installation/configuration and immutable in-application Help links remain unchanged. About identifies the installed v2.2.1 candidate while v2.2 remains published.

[Candidate installation](how-tos/features-and-instructions/v2.2.1/Installation.md) explains the private-image Portainer boundary, source-build Compose, required IANA time zone, HTTPS, initial administrator and exact persistent-storage mappings. [Upgrade and complete-volume recovery](how-tos/features-and-instructions/v2.2.1/Legacy-Import-and-Docker-Upgrade.md) preserves complete stopped backups and matching-image rollback. No public target image is configured or offered. The four application-side website source documents are draft preparation only; no website generation, change or deployment is included.

## Accepted Verification And Limits

The [accepted Stage 5 evidence](https://github.com/Caffoot/Caffoot-Lite/pull/527#issuecomment-7343447943) retains its original functional/security/runtime limits and establishes application-byte equivalence at frozen `724bb2ca33172f8e740c4673893b553a377103e7`. [Stage 6.1 acceptance](https://github.com/Caffoot/Caffoot-Lite/pull/527#issuecomment-7345429767) covers the linked focused ARM64/Portainer rehearsal: published v2.2 revision `4197126a4cde4e48c0b9333087fd9bc585e3c3b1` and private candidate revision `79377d1a56324628ec95862bb315bd6ef3ad1349`, both schema 32. Owner-supplied output supports stopped-volume backup/restore comparisons for each image and candidate SQLite integrity; functional sign-in, MFA, permissions and representative records were owner-reported. Matching-image rollback was owner-reported without raw rollback extraction/comparison output. Trusted HTTPS was reported without a recorded certificate fingerprint comparison. No independent Pi execution or exhaustive all-table equivalence is claimed.

Historical local AMD64 v2.1 → v2.2 upgrade/recovery evidence remains valid within its recorded scope. Neither rehearsal verifies host-loss/off-host recovery, active-writer backups, crash/SQLite-sidecar-specific recovery or graceful shutdown for every installation. Retain all backups and test volumes. A separately reported normal-installation update and sole-administrator recovery were outside the isolated rehearsal; they do not establish a verified production upgrade/restore.

The [GHCR access investigation](https://github.com/Caffoot/Caffoot-Lite/pull/528#issuecomment-7346051207) resolved the earlier SSH access blocker within its limits: owner-supplied clean and normal Docker configuration checks accessed published v2.2 with matching AMD64/ARM64 manifests. Both pulls used cached layers; a fresh download of every layer was not tested. A client configuration/credential problem is strongly supported, but the precise credential fault and logout execution were not proven. Mandatory target-version platform and anonymous-access checks remain at publication.

The private acceptance helper retains its explicit branch/full-revision gates, image revision check and local-only build/export behaviour; it does not deploy or publish. The [owner runbook](development-guide/Private-Raspberry-Pi-Acceptance.md) remains authoritative for any separately authorised private test.

The [accepted Stage 6.2 checkpoint](https://github.com/Caffoot/Caffoot-Lite/pull/528#issuecomment-7345842912), `2c9df1725115dd80e89cdd84351651338f329e42`, changes About candidate text and read-only release preflight, with no independent runtime execution of the new About displays. Batch A reuses accepted evidence; its actual documentation/configuration/verifier checks and exact increment are recorded in [draft PR #528](https://github.com/Caffoot/Caffoot-Lite/pull/528). Documentation preparation is not release acceptance.

## Remaining Gates And Deferred Work

Independent Batch A review and separate owner acceptance remain required. Full required CI is reserved for the later Ready For Review gate. Offline website preparation, independent audit, candidate-notice removal, final root/version-selector/Help changes, public target-tag configuration, completed acceptance archive and strict finalisation require separately approved Batch B. Merging, tagging, image/release publication, deployment and website changes each retain their existing separate approvals and publication-time checks.

[#516](https://github.com/Caffoot/Caffoot-Lite/issues/516) remains open: its accepted test-only investigation did not reproduce the original incident or establish its cause. [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521), [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525), [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526), Milestone 02 and manual screen-reader checks remain deferred. No broader accessibility, recovery or authentication-fix claim is made.
