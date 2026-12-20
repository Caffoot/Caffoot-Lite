# Caffoot Lite v2.3.3 — Bug Fixes And Corrections

This maintenance release focuses on making Caffoot Lite easier to use, improving accessibility, providing clearer error messages and correcting inconsistencies throughout the application and its documentation.

No new features have been introduced, and the database structure remains unchanged.

## Dashboard

- Corrected singular and plural wording for Department totals and Device charts.

## Departments

- Clearer error messages when a Department name is already in use.
- Improved keyboard navigation when saving, archiving, reactivating or deleting Departments.

## Devices

- Corrected the Switch configuration example in the user guide.
- Updated the software management instructions to reflect the options available within Device Details.

## Racks

- Rack position selection now only offers positions available for the selected equipment.
- Corrected an issue where a previously selected Rack position could remain displayed after being cleared.
- Prevented repeated placement requests from displaying misleading equipment collision warnings.
- Improved keyboard accessibility and error messages when selecting Rack positions.

## Stock

- Improved Stock readiness error messages so that they remain visible whilst corrections are checked.
- Removed duplicate Stock readiness error messages.

## Staff

- Improved error messages when entering invalid Staff details, usernames or passwords.
- Username and password error messages remain visible when an edit does not resolve the problem.
- Corrected an issue where the recorded employment status could be lost when editing Staff details without permission to change that status.
- Improved the handling of partially completed Staff forms when corrections are required, retaining permitted non-sensitive entries whilst clearing passwords when fields are rebuilt.

## My Account

- Improved Personal Details and password error messages, making it clearer what needs correcting.
- Corrected the display of the default Display Name guidance.
- Improved error messages and accessibility when configuring multi-factor authentication (MFA).
- Error messages remain visible whilst corrections are checked.

## Users And Permissions

- Clearer error messages when creating or renaming a Role using a name that already exists.

## Help And Guides

- Improved sign-in and authenticator troubleshooting guidance.
- Clarified the differences between password recovery and administrator account recovery.
- Corrected documentation navigation on smaller screens.
- Updated user and technical documentation to reflect the application's existing behaviour.
- Clarified how Staff, Devices and Stock records affect whether a Department can be deleted.

## Technical Maintenance

- Corrected database version information within the technical documentation.
- Updated development and testing records.

The database remains at schema version 37.

## Installing Or Upgrading

Caffoot Lite supports installation using [Portainer, Docker Compose or Docker CLI](../../how-tos/features-and-instructions/v2.3.3/Installation.md).

Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) and image availability for your host architecture before installing.

Before upgrading an existing installation, follow the [Upgrade, Backup And Recovery Guide](../../how-tos/features-and-instructions/v2.3.3/Legacy-Import-and-Docker-Upgrade.md). Preserve your exact data mount, keep a stopped backup of the complete installation and its matching image, and verify restore and upgrade using separate storage before changing the live installation.

An inventory export alone is not a complete backup.

## Further Information

- [Installation Guide](../../how-tos/features-and-instructions/v2.3.3/Installation.md)
- [User And Administrator Guides](../../how-tos/features-and-instructions/v2.3.3/README.md)
- [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases)
- [v2.3.2 Release Notes](Release-Notes-v2.3.2.md)
- [Development Roadmap](../../../ROADMAP.md)
