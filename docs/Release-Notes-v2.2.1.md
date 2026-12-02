# Caffoot Lite v2.2.1 — Draft Release Notes

**Draft — unreleased.** This task branch describes Stage 3 (#517) only. Earlier accepted work remains on its separate branches for later integration. Independent review, owner acceptance and the existing release checks remain required. No v2.2.1 image, installation, upgrade or release is claimed. Published v2.2 and schema 32 remain unchanged.

## Temporary Sign-In Restrictions

Sign-in shows **Sign-In Temporarily Restricted** after the fifth counted failure and on subsequent blocked attempts. For example: “Too many unsuccessful sign-in attempts. Please try again in 12 minutes.” The server calculates the actual remaining wait, rounded up to the next whole minute, with “1 minute” when appropriate. The same feedback covers password and authenticator failures, including required MFA enrolment.

Incorrect credentials below the limit retain their existing generic error. The existing five-failure rolling 15-minute limit, peer/normalised username scope, security checks, audit/notifications and successful clearing remain unchanged. Blocked retries do not add failures or extend the restriction. The message does not confirm that an account exists. There is no live countdown or interface redesign. First-administrator setup and recovery retain their existing behaviour.

See the [unreleased sign-in instructions](how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md) and [approved #517 plan](https://github.com/Caffoot/Caffoot-Lite/issues/517#issuecomment-7337886133). The accepted [#516 investigation](https://github.com/Caffoot/Caffoot-Lite/issues/516#issuecomment-7339544345) did not reproduce the original incident or establish an authentication defect; this change does not claim to correct that incident.
