# Inventory Behaviour And v1.3.3 Migration

[Check the v1.3.3 export format](#supported-export-format) · [Trace a one-way import](#supported-one-way-import) · [Check what an import leaves out](#what-the-import-is-not) · [Investigate a failed import](#draft-lifetime-and-failure-behaviour)

To recover a Docker installation, use the [complete restore procedure](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#restore-a-complete-installation). An inventory export cannot restore accounts, tickets or a complete installation.

The v2.3.4 database uses [schema 41](Database.md#dedicated-management-connections--schema-41). Numbered connectors belong to the active Device record. The one-way legacy import does not assign numbered connectors or change its file format. Schema 33, 35 and 36 below identify when individual migrations were introduced, not the schema to use when checking a complete v2.3.4 backup.

## Connected Infrastructure

A schema 40 upgrade adopts unambiguous scoped subnet references. Resolve disputed historical entries in IPAM. A replacement legacy import is refused when the inventory contains protected connection data. Clean Start clears these operational rows in child-first order. A full stopped-volume restore includes the relationship tables.

## Network Organisation Compatibility — v2.3.2

[Schema 33](Database.md#network-organisation-and-gateway-compatibility--v232) adds initially empty Network Groups independently of existing CIDR parents. No existing records are automatically added to the new groups. New gateway states distinguish a configured address, confirmed absence and incomplete documentation. Older valid addresses and permitted VPN blanks are interpreted without migration rewrites. Existing Device links, allocations, VLAN domains and historical events remain intact.

The supported one-way v1.3.3 import does not accept `networkGroups`, `networkGroupId` or `gatewayState` fields, and does not promise a new JSON export/import format. Its full replacement review discloses existing groups that will be removed. Server-held group snapshots are checked again inside the final transaction; changed or unreviewed groups reject the replacement. Explicitly confirmed replacement clears those reviewed groups and memberships with the replaced subnets, retaining historical events and adding group-removal events. Existing protected Device and DHCP restrictions still apply. Use a complete stopped-volume backup with its matching image. Do not run an older image against an upgraded database.

General IT Requests in schema 35 are stored Service Desk records, not equipment links. Legacy JSON import is not a backup or recovery path for those requests, conversations or attachments. Use the [complete stopped backup and matching-image procedure](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation).

## In Simple Terms

The shared application stores Devices, IPAM, Racks, their relationships and Change History in SQLite. Its one-way migration accepts a fresh inventory backup exported by published **Caffoot Lite v1.3.3**. This import replaces the inventory collections only after the server prepares the review and an administrator confirms the replacement; it is separate from a full persistent-volume restore.

**The importer is only for the supported inventory export. It cannot restore a Docker installation.**

<a id="the-published-baseline"></a>

## Supported Export Format

The current application supports only the inventory format exported by [Caffoot Lite v1.3.3](https://github.com/Caffoot/Caffoot-Lite/blob/v1.3.3/app/caffoot-lite.html). The current importer validates and reviews that format using the backend modules described below. The older application's interface is not the current source reference.

## Data And Relationships

- **Devices:** names, types, locations, hardware/software details, host/guest relationships, optional and historical fields, and device identity.
- **IPAM:** blocks/subnets, VLANs, primary device IPs, independent allocations/reservations, gateway restrictions, notes, dependent and bulk operations.
- **Racks:** rack definitions, placement, faces, capacity, rack accessories and vertical side-rail items, with collision/dependency rules.
- **Change History:** retains event information in SQLite without the browser-era 200-event cap. Server-side permission rules protect the visible history.

<a id="preserved-data-contracts--carried-forward-from-source-review"></a>

### Current Data Contracts

The published v1.3.3 export and the current [SQLite projection](../../backend/inventory.py) use the inventory collections `devices`, `subnets`, `vlans`, `racks`, `rackAccessories` and `ipAllocations`. The backend's `SETTINGS` fields include `deviceTypes`, `deviceTypeGraphics`, `deviceLocations`, `serverFunctions`, `installedSoftware`, `managedOptionsCleared`, `stateVersion`, `hardwareCatalogue`, `hardwareSeedPreferences` and `softwareTypeExclusions`. These and unknown supported historical/custom values must not be silently dropped.

Device records may carry `typeDetails`, `virtualHostId`, `primaryIp`, mounting/location fields and other optional historical properties. The exact available fields and relationships come from the published application and its current validators, not a fixed list in this guide. Importing retains the existing Access Point and legacy mounting reviews when triggered by the supplied v1.3.3 export, without adding support for older direct imports.

Source-shaped records are reconstructed by [`inventory.reconstruct_inventory`](../../backend/inventory.py) for compatibility checks and display. Core authoritative data remains divided across SQLite tables; save modules must keep linked IP/rack outcomes consistent. See [database ownership](Database.md).

## Supported One-Way Import

The **only supported source** is a fresh JSON inventory export from the published v1.3.3 application. Someone on an older HTML version must first upgrade their HTML application to v1.3.3, verify the inventory and export from there. There is no direct older-format import promise and no reverse migration.

The implemented route chain is:

1. `server.Handler.handle_import` receives `/api/import/preview`, checks a logged-in administrator and forwards to [`ImportDrafts.begin`](../../backend/import_drafts.py).
2. [`inventory.inspect_export`](../../backend/inventory.py) checks the JSON and published-export metadata. Metadata is a **format gate**, not cryptographic proof of where a file originated.
3. [`import_review.prepare_published_export_review`](../../backend/import_review.py) preserves the existing Access Point mounting review *before* the remaining detached normalisation, legacy mounting review and integrity checks.
4. [`import_service.preview_published_export`](../../backend/import_service.py) checks protected Device conflicts when the reviewed candidate is available. A clear review returns replacement counts. The server retains original file bytes in a **short-lived in-memory draft** tied to the session. Confirmation rebuilds the candidate from those bytes.
5. `/api/import/access-point-choices` collects any required Access Point corrections. `/api/import/cancel` discards the draft without replacing inventory.
6. `/api/import/confirm` requires the documented reviews and explicit replacement confirmation. [`import_service.replace_from_published_export`](../../backend/import_service.py) re-derives and validates the candidate, checks permission again inside the database write transaction, and calls [`inventory.stage_inventory`](../../backend/inventory.py).
7. The transaction rechecks durable Device dependencies under the write lock. It keeps identical protected Device rows, including their revisions and linked records, and rejects the whole import if a protected Device is changed or missing. The check reads storage directly and includes links for disabled features. The rejection names Devices and relationship types while keeping associated record details private. Accounts, passwords, MFA, permissions, sessions and the audit trail are outside the replacement scope.

The server's `/api/import/*` routes are **live**. The protected import helper and staging transaction are called from the running HTTP service after review and confirmation. Their docstrings describe that current behaviour; the live permission checks and transaction handling remain authoritative.

In **v2.3.0**, the importer rejects an unsupported address-allocation status and protects existing DHCP-linked Devices from silent removal or changes during legacy replacement. A documented pool or DHCP Device association is not part of the v1.3.3 export format. **Clean Start** is a separate confirmed reset, not an import or a recovery method.

## What The Import Is Not

The Docker application does not manage complete installation backups or restores. Back up the deployed SQLite data and supporting persistent files with an existing external container/volume backup tool. Do not add pre-import snapshots, browser recovery keys or reverse-export machinery without express approval.

For Docker backup and recovery, follow the [v2.3.4 stopped-volume procedure](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation) or use the guide for the release you run. Check [which recovery paths have been verified](../how-tos/features-and-instructions/v2.3.4/Legacy-Import-and-Docker-Upgrade.md#version-and-recovery-limits) and read the [session safeguards for rollback](Authentication-and-Permissions.md#application-release-changes--v230-candidate) before restoring.

## Draft Lifetime And Failure Behaviour

`ImportDrafts` defaults to a fifteen-minute monotonic expiry and at most sixteen pending drafts. Drafts retain original bytes, a hash of the session token, explicit choices and readiness; they are lost on process restart. Another session cannot access them. Cancellation rechecks current full-import access. Confirmation authenticates before consuming the draft, then consumes it even if replacement fails; retry requires a new preview and decisions. A protected-Device conflict during Access Point review also removes the draft. Browser-supplied candidate records, counts and approvals are never trusted as the replacement.

The detached normalisation/review functions calculate candidates without database writes. HTTP authentication belongs to the live import service and transaction boundary, not to those pure helpers. This is distinct from an administrator's offline restoration of a whole stopped persistent volume.

## Static Test References

See [Import backend tests](../../tests/import-and-recovery/test_import_and_recovery.py), [Import browser tests](../../tests/import-and-recovery/import-and-recovery-tests.cjs), [schema tests](../../tests/release/test_schema.py) and [volume recovery tests](../../tests/release/test_volume_recovery.py). Their source contains import/recovery assertions; no current execution result is implied.

## Related Reading

[Database](Database.md) · [Frontend and API](Frontend-and-Backend.md) · [v2.2 import and upgrade guide](../how-tos/features-and-instructions/v2.2/Legacy-Import-and-Docker-Upgrade.md)

## Preserve Schema 36 Active And Historical Records

Schema 36 adds separately stored active networking, virtual drive, network-service and honeypot details. Historical values with matching names stay where they were recorded; migration and v1.3.3 import do not promote them into active fields. A legacy JSON file is not a full schema 36 backup. Keep a complete stopped-volume backup with its exact image. On isolated restoration, compare representative active and historical details, verify relationships and confirm that the same details remain readable after restarting and recreating the container.
