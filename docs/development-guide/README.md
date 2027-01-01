# Caffoot Lite — Development Guide

> **v2.3.4:** Check [Development Status](Development-Status.md) for verification results and [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability. Use the [v2.3.4 guides](../how-tos/features-and-instructions/v2.3.4/README.md) for this version.

Use this guide to find the right standards, understand the application and locate the code or tests for your change.

[Find the standards and technical references](#find-what-you-need) · [Look up the source](#quick-source-map) · [Before changing the application](#before-making-a-change)

## In Simple Terms

Caffoot Lite helps small IT teams manage infrastructure, people, equipment custody and support work. Devices, IPAM and Network Racks share identities and access checks with the Staff directory, stock, Suppliers, Lifecycle and Service Desk. The earlier HTML release saves its inventory in one browser. The Docker application keeps a **shared inventory** in a central SQLite database so authorised users see the same information.

Think of it as three parts:

1. **The browser** displays infrastructure, Staff/Departments, stock, Purchasing, Service Desk and Audit Trail screens according to effective access and enabled features. Employees have restricted My Equipment and ticket views; administrators manage accounts and settings.
2. **The server** checks who is signed in, whether they may make the requested change, and whether the inventory will remain valid.
3. **SQLite** keeps the accepted records. It sits in the container's persistent `/data` directory so normal container recreation need not remove inventory.

For example, when somebody edits a device, the browser requests an exclusive, temporary editing reservation. On saving, the server checks the reservation, the user's permissions, the device revision and relevant inventory relationships. A valid change is committed to SQLite; an invalid one is rejected rather than partly applied. Other users can keep viewing that device or editing different devices.

**Important:** The old HTML release's browser-local storage and JSON backup mechanism are **not** the Docker application's ongoing backup system. The deployed application's data is backed up and restored by external Docker/volume backup tools. The JSON importer is only for **one-way migration from a fresh published v1.3.3 export**.

## Find What You Need

Start with [CONTRIBUTING.md](../../CONTRIBUTING.md) and the repository pull-request checklist. Use the guides below according to the task; they do not need to be read in chapter order.

### Standards

| Guide or Standard | What It Covers |
| --- | --- |
| [Who Is Caffoot Lite For?](../../CONTRIBUTING.md#who-is-caffoot-lite-for) | Mandatory target-market and simplicity criteria to consult before every feature proposal, design and implementation |
| [Coding And Naming Conventions](../standards/Coding-and-Naming-Conventions.md) | Mandatory standards for naming, UI labels, refactoring and documentation |
| [Testing And Maintenance](../standards/Testing-and-Maintenance.md) | How to check a change and protect the published baseline |
| [Security Fixes And Releases](../standards/Security-Fixes-and-Releases.md) | The safe path from a private report or approved change to a verified release |

### Technical Details

| Guide or Standard | What It Covers |
| --- | --- |
| [Architecture](../technical-details/Architecture.md) | What runs where, and how the components fit together |
| [Database](../technical-details/Database.md) | Which SQLite tables exist, and how changes are saved |
| [Frontend And Backend](../technical-details/Frontend-and-Backend.md) | How browser actions reach backend functions and APIs |
| [Authentication And Permissions](../technical-details/Authentication-and-Permissions.md) | Sign-in, MFA, user accounts and access rules |
| [Inventory And Migration](../technical-details/Inventory-and-Migration.md) | Data relationships, v1.3.3 compatibility and importing |
| [Function And Code Reference](../technical-details/Function-and-Code-Reference.md) | Where to find an implementation before changing it |
| [Function Index](../technical-details/Function-Index.md) | Source-pinned named runtime definitions and bridge methods |
| [Dependencies And Licences](../technical-details/Dependencies.md) | Runtime, browser, development and website dependencies, with release evidence and known limits |
| [Modular Interface](../technical-details/Modular-Interface.md) | Approved modular frontend structure |
| [Optional Features](../technical-details/Optional-Features.md) · [Role Permissions](../technical-details/Role-Permissions.md) | Feature availability and access boundaries |
| [Staff Directory](../technical-details/Staff-Directory-Foundation.md) · [Staff APIs](../technical-details/Staff-Directory-APIs.md) · [Device Assignments](../technical-details/Device-Assignments.md) | Staff identity, APIs and equipment custody |
| [Associated Equipment](../technical-details/Associated-Equipment.md) · [Direct Handover](../technical-details/Direct-Handover-Decision.md) | Equipment relationships and handover rules |
| [Device Stock Registration And Reissue](../technical-details/Device-Stock-Registration-and-Reissue.md) | Stock registration and reuse of permanent Device records |
| [IT Assets Foundation](../technical-details/IT-Assets-Foundation.md) · [Stock Intake](../technical-details/IT-Assets-Stock-Intake.md) · [Issue, Return And Write Off](../technical-details/IT-Assets-Issue-Return-and-Write-Off.md) · [Correct Movement](../technical-details/IT-Assets-Correct-Movement.md) · [Dashboard](../technical-details/IT-Assets-Dashboard.md) | Stock data, movements, corrections and reporting |
| [Service Desk Foundation](../technical-details/Service-Desk-Foundation.md) | Ticket and employee support boundaries |

### Practical Development And Maintenance

- [Development Status](Development-Status.md): current release and approved work.
- [v2.3.4 account recovery](../how-tos/features-and-instructions/v2.3.4/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in); [v2.3.3 account recovery](../how-tos/features-and-instructions/v2.3.3/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in); [v2.3.2 account recovery](../how-tos/features-and-instructions/v2.3.2/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in) for the published v2.3.2 release; [v2.3.1 account recovery](../how-tos/features-and-instructions/v2.3.1/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in) for v2.3.1; [v2.3.0 guided recovery](../how-tos/features-and-instructions/v2.3.0/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in) remains available. [Account Recovery](Account-Recovery.md) is the historical v2.1 procedure only.
- [Private Raspberry Pi Acceptance](Private-Raspberry-Pi-Acceptance.md): Steve’s isolated testing.
- [Approved HTML Integration](https://github.com/Caffoot/Caffoot-Lite/blob/e1e474b4f971abf940ba6a016680c77a9c04a1a6/docs/development-guide/Approved-HTML-Integration.md): historical design source and acceptance record.
- [Upgrade And Restore Rehearsal](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-guide/Upgrade-And-Restore-Rehearsal.md): historical Stage 1 procedure and its limits.
- [Historical development handover](../historical/development-handovers/v2.0.3.md): earlier decisions and completed work.

## Quick Source Map

- [`inventory.html`](../../inventory.html): the shared application shell; screen fragments and runtime logic are under [`interface/`](../../interface/).
- [`interface/loader.js`](../../interface/loader.js), [`interface/application.js`](../../interface/application.js), [`interface/screens/`](../../interface/screens/) and [`interface/styles/`](../../interface/styles/): authenticated modular presentation and shared navigation.
- [`setup.html`](../../setup.html): first-run administrator and sign-in interface.
- [`backend/server.py`](../../backend/server.py): HTTPS entry point, routes and request handling.
- [`backend/schema.py`](../../backend/schema.py): SQLite tables and schema upgrades.
- [`backend/`](../../backend/): permissions, saves, import and validation modules.
- [`tests/`](../../tests/): backend and browser compatibility checks.
- [`compose.yaml`](../../compose.yaml), [`portainer-v2.3.4.yaml`](../../portainer-v2.3.4.yaml) and [`Dockerfile`](../../Dockerfile): deployment configuration.
- [`app/caffoot-lite.html` at v1.3.3](https://github.com/Caffoot/Caffoot-Lite/blob/v1.3.3/app/caffoot-lite.html): **published** inventory behaviour to preserve.

Use the [root installation page](../../INSTALLATION.md) for version-specific installation and recovery guidance. Verify public release and image availability before using the examples.

## Before Making A Change

Follow the [release development branch policy and diagram](../standards/Security-Fixes-and-Releases.md#release-development-branch). From v2.3.4 onwards, develop each approved issue in a focused temporary branch and PR targeting the version-named release branch. Merge only accepted work into that branch. For v2.3.4, remove the issue branch after checkpoint verification; from the next release, remove the completed issue branch as part of the verified merge operation and verify the integrated checkpoint before proceeding. Integrated release preparation stays on the version branch until the final release PR is approved for merge into main. From the next release, [repository preparation](../standards/Security-Fixes-and-Releases.md#1-repository-preparation) must demonstrate the complete working process and authorised contributor capabilities before application development starts; routine coordination must not depend on Steve.

Agree any new work with Steve before starting. Read the approved scope for the proposed change, inspect the exact authorised source revision, review the Function Index and relevant tests, and preserve established inventory behaviour, using tagged earlier releases when a compatibility question arises rather than assumptions. Historical audit findings may already have been fixed. Source renaming for clarity is a welcome, separately approved maintenance activity: update every dependent reference, test and guide. [Future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) are suggestions, not permission to start implementation.

Earlier development records are available in Git history. The [historical screenshot inventory](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Milestone-01-Batch-7-Image-Inventory.md) records the original review; it is not needed to build the website. The website uses the screenshots linked by the published guides.

## Historical Context

Read the [v2.3.1 release notes](../historical/release-notes/Release-Notes-v2.3.1.md) for changes in that release and the [v2.3.1 historical acceptance record](../historical/development-handovers/v2.3.1.md) for verification and its limits.

v2.2.1 retained the modular interface, profiles, email/recovery workflows and Audit Trail. See [Modular Interface](../technical-details/Modular-Interface.md), [v2.2.1 accounts and recovery](../how-tos/features-and-instructions/v2.2.1/Roles-Section-Permissions-and-MFA.md#recover-your-password-from-sign-in) and the [historical v2.1 release acceptance record](../historical/development-handovers/v2.1.md) for release-preparation evidence and acceptance limits. [Issue #215](https://github.com/Caffoot/Caffoot-Lite/issues/215) documents completed historical work; it does not control future development. [CONTRIBUTING.md](../../CONTRIBUTING.md) describes the mandatory standards for every future contribution. The original [v2.0](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0) and standalone [v1.3.3](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3) tags are preserved.
