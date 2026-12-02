# Caffoot Lite v2.2.1 — Release Notes

**Release preparation.** This maintenance release contains the accepted corrections below and keeps database **schema 32**. Use the intended v2.2.1 image only after the GitHub Release, AMD64/ARM64 platforms and anonymous access have been verified following separately approved publication. The [complete guides](../../how-tos/features-and-instructions/v2.2.1/README.md) retain installation and recovery safeguards.

## Personal Details In Manage Permissions

The existing orange **Done** button saves changed Personal Details from any of the four tabs, then closes after a successful save. The separate **Save Personal Details** button is removed from this dialogue. Switching tabs keeps unsaved details. **Close** or Escape offers **Keep Editing** or **Discard Changes** when details have changed.

Validation or save failure retains the draft and exposes Personal Details for correction. Duplicate submissions and accidental dismissal are blocked while saving. A confirmed save followed by a refresh failure is reported as saved, with a request to reload. Independent roles, permissions and account controls keep their existing save behaviour; security, self-protection, server validation and revision checks remain in place. My Account keeps its existing controls.

See the [Personal Details instructions](../../how-tos/features-and-instructions/v2.2.1/Personal-Details.md). The approved scope and authorisation are in [#515](https://github.com/Caffoot/Caffoot-Lite/issues/515).

## Temporary Sign-In Restrictions

Sign-in shows **Sign-In Temporarily Restricted** after the fifth counted failure and on subsequent blocked attempts. For example: “Too many unsuccessful sign-in attempts. Please try again in 12 minutes.” The server calculates the actual remaining wait, rounded up to the next whole minute, with “1 minute” when appropriate. The same feedback covers password and authenticator failures, including required MFA enrolment.

Incorrect credentials below the limit retain their existing generic error. The existing five-failure rolling 15-minute limit, peer/normalised username scope, security checks, audit/notifications and successful clearing remain unchanged. Blocked retries do not add failures or extend the restriction. The message does not confirm that an account exists. There is no live countdown or interface redesign. First-administrator setup and recovery retain their existing behaviour.

See the [sign-in instructions](../../how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md) and [approved #517 plan](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7337886133). The accepted [#516 investigation](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7339544345) did not reproduce the original incident or establish an authentication defect; this change does not claim to correct that incident.

## Network Rack Appearance

The existing accessory removal confirmation uses standard secondary and destructive button styling, visible keyboard focus in both themes and wrapping actions on narrow screens. Both vertical 0U rails restore slate shading and 2px boundaries at each U position, including while hovering. Existing rail widths, geometry, occupied accessory colours, placement, permissions and removal behaviour remain unchanged.

See the [rack instructions](../../how-tos/features-and-instructions/v2.2.1/Racks.md) and approved [#488](https://github.com/Caffoot/Caffoot-Lite/issues/488#issuecomment-7340063044) and [#489](https://github.com/Caffoot/Caffoot-Lite/issues/489#issuecomment-7340063815) scope. The existing nested-editor keyboard focus issue [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525) and 320px rack-page overflow [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526) are deferred outside v2.2.1.

<a id="installation-and-documentation-preparation"></a>

## Installation And Documentation

The permanent [user and administrator collection](../../how-tos/features-and-instructions/v2.2.1/README.md) carries forward unchanged workflows and integrates the three corrections. Illustrations retain descriptions and captions; inherited v2.2 screenshots are labelled by source version. Published v2.2 guides, configuration, notes and earlier archives are preserved. Both selectors retain historical destinations and compatibility anchors. Installed About identifies v2.2.1; Help links use an immutable commit of the final guide collection.

[Installation](../../how-tos/features-and-instructions/v2.2.1/Installation.md) explains Portainer and source-build Compose, required IANA time zone, HTTPS, initial administrator and exact persistent-storage mappings. The root and permanent-guide Portainer files are identical and use intended `ghcr.io/caffoot/caffoot-lite:v2.2.1`, conditional on verified publication. [Upgrade and complete-volume recovery](../../how-tos/features-and-instructions/v2.2.1/Legacy-Import-and-Docker-Upgrade.md) retains complete stopped backups and matching-image rollback. The superseded root v2.2 installation and stack are archived under the existing conventions.

## Accepted Verification And Limits

Development, testing, independent review and owner acceptance are complete. The [historical acceptance record](../development-handovers/v2.2.1.md) retains the accepted checkpoints, exact revisions and verification limits. Final-revision checks remain required before merge; acceptance does not establish public image availability.

Upgrade and recovery evidence covers the recorded isolated rehearsals, not every installation or host-loss scenario. Keep complete stopped-volume backups, matching images and test volumes, and verify recovery for your own installation. Native Safari and manual screen-reader acceptance are not established by automated browser checks; no broader accessibility or recovery claim is made.

## Remaining Gates And Deferred Work

Application merge, tagging, image/release publication, deployment and website synchronisation require separate approvals. Installation remains conditional on verified GitHub Release availability, AMD64/ARM64 images and anonymous registry access.

[#516](https://github.com/Caffoot/Caffoot-Lite/issues/516) remains open: its accepted test-only investigation did not reproduce the original incident or establish its cause. [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521), [#525](https://github.com/Caffoot/Caffoot-Lite/issues/525), [#526](https://github.com/Caffoot/Caffoot-Lite/issues/526), Milestone 02 and manual screen-reader checks remain deferred. No broader accessibility, recovery or authentication-fix claim is made.
