# Approved HTML Interface Integration — Source And Acceptance Record

**Current status:** This is the preserved integration/source record. For the current modular implementation and owner acceptance, read [Modular Interface](../technical-details/Modular-Interface.md) and the [v2.1 handover archived for release preparation](../historical/development-handovers/v2.1.md). The twelve source revisions and hashes remain authoritative.

This record accompanies [issue #280](https://github.com/Caffoot/Caffoot-Lite/issues/280).

## What we are building

The interface integrates the **actual markup and CSS** from each approved standalone HTML design into Caffoot Lite. Connect every visible action to the working JavaScript and Python/SQLite implementation. Preserve existing business rules when maintaining the interface.

The approved visual files remain in Git history. Do **not** restore `future-design` to `main`. The source revision pinned here is `c26db4a56bbc30f95b56201e81a7a76d13c6037b`, so subsequent edits to other branches cannot silently change what we agreed to use.

## Approved design sources

| Area | Original approved HTML |
| --- | --- |
| Dashboard | [dashboard-draft-02.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/dashboard-draft-02.html) |
| My Account and shared header/navigation | [my-account-draft-06.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/my-account-draft-06.html) |
| Settings & Data | [settings-data-draft-02.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/settings-data-draft-02.html) |
| Devices Overview | [devices-overview-draft-03.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/devices-overview-draft-03.html) |
| Device Inventory | [devices-inventory-draft-02.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/devices-inventory-draft-02.html) |
| Device Details and Add/Edit/Duplicate | [devices-details-forms-batch-04.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/devices-details-forms-batch-04.html) |
| Devices management and six catalogues | [devices-management-batch-02.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/devices-management-batch-02.html) |
| IPAM | [ipam-draft-01.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/ipam-draft-01.html) |
| Network Racks | [racks-draft-04.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/racks-draft-04.html) |
| Users & Permissions | [users-permissions-draft-02.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/users-permissions-draft-02.html) |
| Sign In and First Run | [sign-in-first-run-draft-03.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/sign-in-first-run-draft-03.html) |
| Audit Trail | [audit-trail-draft-01.html](https://github.com/Caffoot/Caffoot-Lite/blob/c26db4a56bbc30f95b56201e81a7a76d13c6037b/future-design/approved/audit-trail-draft-01.html) |

All 12 files have been checked as retrievable from that Git revision. The previous attempt mistakenly left the original Devices nested navigation and patched existing screens instead of carrying across these approved structures. Do not treat CSS similarity alone as implementation.

## Application files and compatibility

- `inventory.html`: main navigation, Dashboard, Devices, IPAM, Racks, Users, Settings & Data, My Account and Audit Trail.
- `setup.html`: Sign In, first administrator setup and MFA enrolment.
- Keep existing supporting assets, authenticated Python API, SQLite schema, saved inventory, permissions, edit reservations and Docker mounting unchanged unless separately approved.
- The design files show demonstration data and illustrative interactions. They do **not** replace live queries, permission-aware actions or existing storage.
- The shared navigation must be implemented **once** and remain identical while moving between application sections. Verify the sidebar, top-right account control, collapse and nested links against the approved HTML as well as their live actions.
- Preserve the published v2.0.3 functional baseline: hardware tab only for physical devices; hypervisor-managed VMs; manufacturer and software multi-type selections; all IPAM and Rack functions including L/R rails, front/rear views, printing and drag-and-drop; all six Help topics and eight guide links; permissions, MFA, backups, exports and imports.
- Under the product owner's explicit 4 November 2026 scope clarification in [#280](https://github.com/Caffoot/Caffoot-Lite/issues/280), approved optional personal details and images, SMTP/email and meaningful Audit Trail functionality **are included** in this same integration batch. Preserve the approved security and recovery boundaries in [#227](https://github.com/Caffoot/Caffoot-Lite/issues/227); do not invent further features.

## Acceptance before another owner Docker test

Follow the existing [testing guide](../standards/Testing-and-Maintenance.md), [private acceptance runbook](Private-Raspberry-Pi-Acceptance.md) and [release safeguards](../standards/Security-Fixes-and-Releases.md) for an agreed future change.

## Current status

The modular interface is published in v2.2. See [Modular Interface](../technical-details/Modular-Interface.md) and [Development Status](Development-Status.md) for current architecture and acceptance limits.

## Source-by-source status register — 4 November 2026

The completed integration register, checkpoints, audit and Actions investigation remain in [Git history](https://github.com/Caffoot/Caffoot-Lite/blob/0757e7e375160daf40153d636a375f5b042c474b/docs/development-guide/Approved-HTML-Integration.md#source-by-source-status-register--4-november-2026). They do not define current tasks or acceptance.

### Devices Overview Draft 03 — source correction checkpoint (4 November 2026)

### Devices Hardware Draft 03 — source correction (4 November 2026)

### Devices Overview Draft 03 — batched OS, Software and Data Quality source integration (4 November 2026)

### Batched Devices Inventory Draft 02 source correction (4 November 2026)

### Network Racks Draft 04 — batched approved-interface conversion (4 November 2026)

### IPAM Draft 01 — live editor and safety-dialog integration (4 November 2026)

## GitHub Actions operation and cross-session handover — 4 November 2026

### Investigation update — the PR warning and missing automatic checks (4 November 2026)

### Pinned-source class-family audit — 4 November 2026 (NOT a visual pass)

### Verified catalogue and Dashboard source-integration batches — 4 November 2026

## Development standards

Follow [CONTRIBUTING.md](../../CONTRIBUTING.md), the [Coding and Naming Conventions](../standards/Coding-and-Naming-Conventions.md) and the [Function Index](../technical-details/Function-Index.md). Describe source and test changes in plain British English, and keep the Function Index accurate if live functions are added or renamed.
