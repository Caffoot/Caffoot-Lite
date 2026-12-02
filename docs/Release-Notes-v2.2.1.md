# Caffoot Lite v2.2.1 — Draft Release Notes

**Draft — unreleased.** This combined candidate contains the approved maintenance changes below. Independent integration review, combined private acceptance and the existing release checks remain required. Published v2.2 and schema 32 remain unchanged. No public v2.2.1 image, installation, upgrade or release is available.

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

## Private Acceptance Tooling And Verification

The private acceptance helper requires an explicitly approved branch and full commit before building, then checks the image revision. It retains the existing local-only build and optional export behaviour; it does not deploy or publish. See the [owner runbook](development-guide/Private-Raspberry-Pi-Acceptance.md).

The accepted #516 investigation adds regression coverage only: the original incident was not reproduced and its cause remains unknown. Previous accepted results retain their recorded limits. The combined candidate still needs independent review and separate owner approval of its exact revision before the private ARM64 build and functional acceptance. Full CI remains required at Ready For Review, alongside outstanding native, physical-device, screen-reader and release safeguards. No merge, production change, publication or website change is authorised.
