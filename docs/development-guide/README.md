# Caffoot Lite — Development Guide

> **Version boundary:** The unreleased v2.2 executable is frozen at `4c72ffcc6b0799098b3119c0bf577082783f50e2`, schema 32. Integration `f927270a7bdc4ebaf7bfdc2538bd114012bbf678` adds accepted recovery evidence/tests without executable changes. [Development Status](Development-Status.md#current-boundary--30-november-2026) records accepted native and local AMD64 upgrade/recovery evidence, retained limitations and remaining gates; [draft v2.2 guides](../how-tos/features-and-instructions/v2.2/README.md) explain the workflows.

Welcome. This guide explains **how Caffoot Lite actually works**, from the everyday user experience through to the Python backend, SQLite database and tests. It is written for the product owner, new contributors and maintainers.

**Status:** This branch prepares unreleased v2.2, including the modular interface, profiles, email/recovery workflows and Audit Trail. See [Modular Interface](Modular-Interface.md), [Account Recovery](Account-Recovery.md) and the [v2.1 handover archived for release preparation](../historical/development-handovers/v2.1.md) for release-preparation evidence and acceptance limits. [Issue #215](https://github.com/Caffoot/Caffoot-Lite/issues/215) documents completed historical work; it does not control future development. [CONTRIBUTING.md](../../CONTRIBUTING.md) describes the mandatory standards for every future contribution. The original [v2.0](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.0) and standalone [v1.3.3](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3) tags are preserved.

## In simple terms

**Current development target: v2.2 (Milestone 01).** The integrated application includes roles and optional features; Staff/Departments and equipment custody; IT Assets stock/circulation; Suppliers and Lifecycle; and employee/technician Service Desk, reporting, templates and notifications. See [Development Status](Development-Status.md), the [active handover](../development-handovers/milestone-01.md), [draft release notes](../historical/release-notes/Release-Notes-v2.2.md). Accepted results retain their recorded limits; release review #443, finalisation and separate release approval remain.

Caffoot Lite helps small IT teams manage infrastructure, people, equipment custody and support work. Devices, IPAM and Network Racks share identities and access checks with the Staff directory, stock, Suppliers, Lifecycle and Service Desk. The earlier HTML release saves its inventory in one browser. The Docker application keeps a **shared inventory** in a central SQLite database so authorised users see the same information.

Think of it as three parts:

1. **The browser** displays infrastructure, Staff/Departments, stock, Purchasing, Service Desk and Audit Trail screens according to effective access and enabled features. Employees have restricted My Equipment and ticket views; administrators manage accounts and settings.
2. **The server** checks who is signed in, whether they may make the requested change, and whether the inventory will remain valid.
3. **SQLite** keeps the accepted records. It sits in the container's persistent `/data` directory so normal container recreation need not remove inventory.

For example, when somebody edits a device, the browser requests an exclusive, temporary editing reservation. On saving, the server checks the reservation, the user's permissions, the device revision and relevant inventory relationships. A valid change is committed to SQLite; an invalid one is rejected rather than partly applied. Other users can keep viewing that device or editing different devices.

**Important:** The old HTML release's browser-local storage and JSON backup mechanism are **not** the Docker application's ongoing backup system. The deployed application's data is backed up and restored by external Docker/volume backup tools. The JSON importer is only for **one-way migration from a fresh published v1.3.3 export**.

## Find what you need

| Guide | What it answers |
| --- | --- |
| [01 — Architecture](01-Architecture.md) | What runs where, and how the components fit together |
| [02 — Database](02-Database.md) | Which SQLite tables exist, and how changes are saved |
| [03 — Frontend and backend](03-Frontend-and-Backend.md) | How browser actions reach backend functions and APIs |
| [04 — Authentication and permissions](04-Authentication-and-Permissions.md) | Sign-in, MFA, user accounts and access rules |
| [05 — Inventory and migration](05-Inventory-and-Migration.md) | Data relationships, v1.3.3 compatibility and importing |
| [06 — Coding and naming conventions](06-Coding-and-Naming-Conventions.md) | Mandatory standards for naming, UI labels, refactoring and documentation |
| [07 — Function and code reference](07-Function-and-Code-Reference.md) | Where to find an implementation before changing it |
| [Full Function Index](Function-Index.md) | Existing named runtime definitions and bridge methods linked to the approved application source; use the code reference for later additions |
| [08 — Testing and maintenance](08-Testing-and-Maintenance.md) | How to check a change and protect the published baseline |
| [Security fixes and releases — owner checklist](Security-Fixes-and-Releases.md) | The short, safe path from private report or approved change to a verified release |
| [v2.0.3 development handover (historical)](../historical/development-handovers/v2.0.3.md) | Completed v2.0.3 decisions and work, kept as a dated record |

All contributors should first read [CONTRIBUTING.md](../../CONTRIBUTING.md) and complete the repository pull-request checklist. Each technical chapter starts with **In simple terms**, then adds details for developers. Follow links rather than reading all eight chapters in order.

## Quick source map

- [`inventory.html`](../../inventory.html): the shared application shell; screen fragments and runtime logic are under [`interface/`](../../interface/).
- [`interface/loader.js`](../../interface/loader.js), [`interface/application.js`](../../interface/application.js), [`interface/screens/`](../../interface/screens/) and [`interface/styles/`](../../interface/styles/): authenticated modular presentation and shared navigation.
- [`setup.html`](../../setup.html): first-run administrator and sign-in interface.
- [`backend/server.py`](../../backend/server.py): HTTPS entry point, routes and request handling.
- [`backend/schema.py`](../../backend/schema.py): SQLite tables and schema upgrades.
- [`backend/`](../../backend/): permissions, saves, import and validation modules.
- [`tests/`](../../tests/): backend and browser compatibility checks.
- [`compose.yaml`](../../compose.yaml), [`portainer-v2.2.yaml`](../../portainer-v2.2.yaml) and [`Dockerfile`](../../Dockerfile): deployment configuration.
- [`app/caffoot-lite.html` at v1.3.3](https://github.com/Caffoot/Caffoot-Lite/blob/v1.3.3/app/caffoot-lite.html): **published** inventory behaviour to preserve.

For current installation instructions see [`INSTALLATION.md`](../../INSTALLATION.md). The [root README](../../README.md) introduces unreleased v2.2 and links to its guides and archived release records.

## Before making a change

Read the approved scope for the proposed change, inspect the exact authorised source revision, review the Function Index and relevant tests, and preserve established inventory behaviour, using tagged earlier releases when a compatibility question arises rather than assumptions. Historical audit findings may already have been fixed. Source renaming for clarity is a welcome, separately approved maintenance activity: update every dependent reference, test and guide. [Future requests](https://github.com/Caffoot/Caffoot-Lite/labels/future%20request) are suggestions, not permission to start implementation.

The old image inventory is retained unchanged solely because the current website renderer verifies its original bytes. Its full historical context and image links are available at the [original revision](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Milestone-01-Batch-7-Image-Inventory.md). Earlier development records are available in Git history, not additional current requirements. For retained historical provenance records that reference superseded images or logs, use the [original evidence directory at its preserved revision](https://github.com/Caffoot/Caffoot-Lite/tree/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence). The original bytes of required provenance files remain unchanged.
