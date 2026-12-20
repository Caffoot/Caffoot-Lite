# Caffoot Lite v2.3.3 — Bug Fixes And Corrections

This release contains bug fixes and corrections only. No new features are included.

## Bug Fixes And Non-Conformity Corrections

- **IC001:** Corrected the database reference to distinguish the supported schema 37 from the separate application release marker.
- **IC002:** Added the completed preparation checks, their evidence and outstanding checks to the v2.3.3 test record.
- **IC003:** The Department count now uses the singular for one Department and the plural for other totals.
- **IC004:** Device chart buttons now use singular or plural wording according to the number of Devices in the chart entry.
- **IC005:** Stock readiness shows one error message beside the checks and retains it whilst the server revalidates the submission.
- **IC006:** **Start U** now shows and enables only the Rack positions that the current selection permits; a cleared position no longer retains the old caption. Quick placement also guards pending saves so repeated submission does not show a false collision warning.
- **IC007:** The enhanced Rack **Start U** control retains its label, keyboard controls and associated help. An unavailable selection has an error message beside the control and is marked as invalid.
- **IC008:** The Documentation Centre now starts with sign-in and authenticator troubleshooting, keeps normal password recovery separate and explains when last-resort administrator recovery applies. The linked FAQ destination remains visible below the narrow sticky header with JavaScript disabled.
- **IC009:** The Staff API reference now describes the refresh of Department deletion eligibility and the Staff, Device and Stock relationships that protect deletion.
- **IC010:** Staff validation names the relevant field and explains what needs correcting instead of showing internal field names.
- **IC011:** The worked Switch example now points to the Hardware and Software & Firmware tabs rather than a heading that is not shown.
- **IC012:** Both Devices guide instructions now use the exact **Mark As Uninstalled** action name and identify its location in **Device Details → Software**.
- **IC013:** Personal Details validation uses the visible field names and explains their length and character limits. In My Account, the blank Display Name field shows **Defaults to username** in full.
- **IC014:** Personal Details, password and voluntary MFA errors remain visible whilst their corrections are rechecked. Voluntary MFA uses the shared error text and invalid-field styling, separate from the keyboard focus indicator. Existing Settings consumers remain compatible with the shared feedback and use their own single field-validation handler.
- **IC015:** A duplicate role name now produces actionable feedback beside **Role Name** rather than a database error.
- **IC016:** Staff password and username errors remain visible when an edit does not resolve the cause. Redrawn field errors retain the shared error text and invalid-field styling, and correcting them removes their associated markers. Staff redraws preserve permitted non-sensitive entries while clearing passwords from reconstructed fields.
- **IC017:** Department actions return keyboard focus to the relevant control after Save, Archive, Reactivate or Delete. When deletion removes the original control, its fallback is brought into view.
- **IC018:** The Staff editor retains the recorded employment status during a redraw when the signed-in user cannot change it.
- **IC019:** A duplicate Department name now gives a clear correction beside **Department Name**.

## Install Or Upgrade

Use [Portainer, Docker Compose or Docker CLI](../../how-tos/features-and-instructions/v2.3.3/Installation.md). Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and image availability for your host architecture before installing. Existing installations should follow [Upgrade, Backup And Recovery](../../how-tos/features-and-instructions/v2.3.3/Legacy-Import-and-Docker-Upgrade.md) and preserve their exact data mount.

## Database And Recovery

This version uses database schema 37. Keep a stopped backup of the complete installation and its matching image. Verify restore and upgrade using separate storage before changing the live installation. A standalone inventory export is not a Docker backup.

## Guides And Earlier Releases

See the [v2.3.3 user and administrator guides](../../how-tos/features-and-instructions/v2.3.3/README.md) and the [v2.3.2 release notes](Release-Notes-v2.3.2.md). The [roadmap](../../../ROADMAP.md) lists proposed work separately from released changes.
