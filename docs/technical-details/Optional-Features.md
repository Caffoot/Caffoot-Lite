# Optional Features

If someone cannot see a section, check [the organisation’s saved choices](#storage-and-upgrade) and [the account’s effective access](#effective-access-and-response-filtering). Enabling a feature leaves account permissions unchanged.

The six switches control Devices, IPAM, Network Racks, Suppliers, Equipment Lifecycle and IT Assets. Staff Members, Departments and Service Desk have no organisation-wide switch.

Equipment Lifecycle uses Devices permissions for physical Device information. Settings and manual replacement overrides require administrator rights. There is no separate Lifecycle permission column.

See the [administrator guide](../how-tos/features-and-instructions/v2.3.4/Optional-Features-and-Link-To-IPAM.md) for procedures. Source ownership is [feature_settings.py](../../backend/feature_settings.py), [permissions.py](../../backend/permissions.py), [inventory_projection.py](../../backend/inventory_projection.py) and [application.js](../../interface/application.js).

## Storage And Upgrade

`organisation_features` stores six independent boolean choices, separate from `inventory_settings`: `devices`, `ipam`, `racks`, `suppliers`, `equipment_lifecycle` and `it_assets`. The numbered migrations preserve existing choices and make the supported features available when an installation upgrades. See [IT Assets Foundation](IT-Assets-Foundation.md) for the transaction and stock safeguards.

A new database starts with the optional features off. The first administrator can choose which to enable during onboarding. Historically, schema 13 seeded Devices, IPAM and Network Racks on for existing installations, even when the inventory was empty. Schema 16 preserved those choices and added IT Assets off. Suppliers and Equipment Lifecycle were introduced disabled. The seeds run once within the migration transaction. Current upgrades and restarts retain the saved choices rather than applying the old defaults again.

Inventory imports replace inventory settings. Clean Start also clears operational module data and restores standard catalogues. Neither importing inventory nor running Clean Start changes the saved feature choices. Existing whole-database backup/restore includes it; there is no separate backup mechanism. No toggle changes inventory records, roles, grants or sessions. Successful transitions append attributable history with the previous and new boolean; repeated unchanged values add no event. Existing inventory history retention rules still apply.

## Administrator API

`GET /api/settings/features` returns `{"features":{"devices":false,"ipam":false,"racks":false,"suppliers":false,"equipment_lifecycle":false,"it_assets":false}}` on a fresh database before feature selection. It requires a live session for an active administrator with confirmed MFA. Responses use the existing no-store policy. Cross-site requests and any supplied foreign Origin are rejected; ordinary same-origin browser GET requests need no Origin header.

`POST /api/settings/features` uses the same identity, plus the existing configured Origin, session cookie and `X-CSRF-Token` checks. Send JSON of at most 4096 bytes:

```json
{"feature":"devices","enabled":true}
```

Every disable request must explicitly confirm the action:

```json
{"feature":"devices","enabled":false,"confirmDisable":true}
```

The interface asks for confirmation every time, including empty inventories; cancellation sends no request. `confirmDisable` is a boolean acknowledgement, not a new security proof. Unknown keys, duplicate JSON fields, non-boolean values, extra fields and unsupported feature choices are rejected. All six supported features can change. Success returns the current `features` object. Missing/invalid GET authentication returns 401; insufficient rights or failed POST authentication/Origin/CSRF returns 403; invalid JSON/shape/size/choice returns 400; non-JSON POST returns 415.

The service owns a write transaction, rechecks session validity and administrator/MFA status after obtaining the database lock, and commits the setting with its audit entry. A failure rolls both back. These endpoints do not depend on inventory section permissions.

## First-Run Onboarding — v2.3.2

Schema 35 stores completion in the database, not the browser. Only genuinely fresh databases are pending; upgrading an existing database preserves choices and marks onboarding complete even if its inventory is empty. `GET /api/settings/onboarding` reads state for an active, MFA-enrolled administrator. `POST` also requires session-bound CSRF and same-origin proof and accepts complete expected/proposed maps containing the six known strict-boolean fields. Duplicate, missing and extra fields are rejected.

The writer rechecks administrator access and the expected choices under the database write lock. Feature choices, per-feature audit records, completion audit and completion itself commit or roll back together. Stale or completed submissions conflict without duplicate changes. Existing individual Settings controls and confirmation on disable are unchanged. Core areas, including Service Desk and linked Staff **My Tickets**, do not require an inventory feature.

## Effective Access And Response Filtering

`permissions.can_access` requires the organisation feature to be enabled and the existing account/role/override/MFA policy to allow the operation. Missing and unknown choices deny access. Feature switches never change saved grants or MFA requirements. Administrator identity remains separate for Settings & Data, Users & Permissions and My Account.

Existing inventory writers recheck their section after obtaining a write lock. Live legacy import and Clean Start require an Administrator and enabled Devices, IPAM and Racks with Edit access to each. The underlying full-inventory import permission predicate checks those three sections; the HTTP import route separately checks Administrator status. Import requires reviewed replacement confirmation; Clean Start requires deliberate reset confirmation. Neither operation bypasses an off feature. Device mutations through IPAM/Racks also require Devices to be enabled, without adding a new user grant. Independent Rack and IPAM record operations retain their existing permissions.

Read APIs use a single SQLite snapshot. Disabled collections, revision/editor metadata and device catalogue settings are excluded from unauthorised projections. IPAM-only allocation responses retain references but omit Device-derived hostnames. History is filtered for administrators too when a feature is disabled; full administrator history remains unchanged when all features are available. Partial-access validation errors do not expose hidden inventory names or addresses. No stored records or history are redacted or rewritten.

A device's existing primary address and placement references remain device-owned data; no hidden subnet, allocation collection or rack record is included in its response. Unrelated Device saves retain hidden relationships and leave disabled IPAM allocations untouched. Forged relationship changes and operations which would remove hidden relationships are refused. Omitted-field Rack form merging is described below. Optional/basic IP workflows are covered below.

With all six switches off, an administrator opening the inventory lands on **Dashboard → Your Workspace**. **My Account** remains available independently. The Dashboard and **Audit Trail** navigation use Read access to Devices, IPAM or Racks. Administrators can open the Dashboard without those grants. The [history API](../../backend/history_permissions.py) can still return authorised account, role and security summaries to an active administrator with confirmed MFA when the Audit Trail entry is hidden.

## Optional Device Addresses And Explicit Linking

Devices Edit can create a Device with an empty `primaryIp`, with IPAM on or off. New nonempty addresses while IPAM is off are saved as `primaryIpMode: "basic"`; no subnet or allocation is created. Basic addresses remain basic and editable with Devices Edit after IPAM is enabled, including when their subnet later exists. A normal Device save cannot remove their marker to link them. Clearing a basic address retains its mode so a Devices editor can enter another basic address after IPAM has been enabled; only explicit linking changes it to managed. Existing nonempty unmarked records remain managed; they cannot be silently converted to basic. Managed changes still require effective IPAM Edit, and existing managed addresses are read-only while IPAM is off.

The legacy single-address validator requires canonical, valid, unique IPv4 without an incompatible assignment, reservation or reservation flag. The repeatable Networking editor accepts basic IPv4 and IPv6 through the active-network validator, with separate restrictions for link-local addresses. All other Device/inventory integrity checks remain. The published v1.3.3 normalisation/import validator remains separate and rejects this internal marker; this is not a new portable import format. Reconciliation and repair never create allocations for basic addresses.

`POST /api/devices/ipam/link` uses the existing Origin, session and CSRF controls, with a 4096-byte JSON limit and duplicate-field rejection. Its required fields are shown here:

```json
{"deviceId":"device-id","revision":0,"subnetId":"existing-network-id","primaryIp":"192.0.2.10"}
```

For an eligible repeatable entry, include its stable `addressId`. The request accepts `confirmation` when the existing DHCP claim rules require explicit confirmation. Only the chosen eligible entry is linked: IPv4 for the legacy primary field, or IPv4 or IPv6 for a repeatable address. The managed network must be of the same address family. The supplied subnet must already exist, be a managed network and contain the usable host address. Both effective Devices Edit and IPAM Edit and a live session are rechecked under the write lock. A changed revision/address, non-basic record, active Device edit, unavailable feature, protected gateway, conflicting address representation or incompatible reservation saves nothing. Existing allocation notes are retained when an available record is linked. The marker is removed, the existing allocation authority is updated and the Device revision advances atomically with attributable history. Success returns `{"revision":1}`. Cancel = no POST and no change. The visible control is described below.

The existing Device form keeps its layout and styles. IP and subnet are no longer mandatory for a no-IP save. While IPAM is off, Networking accepts optional basic address entries, including repeatable IPv4 and IPv6, and managed subnet/allocation controls are hidden. Already-basic records keep that field after IPAM is enabled; unmarked managed references are read-only without effective IPAM Edit. The ordinary IPAM allocation display/repair logic does not infer an assignment from a basic address, and next-available suggestions avoid known basic addresses. The interface controls are described below.

## Optional Features Interface And Rack Preservation

The Settings & Data Optional Features tab uses the existing administrator-only feature API. Devices, IPAM, Network Racks, IT Assets, Suppliers and Equipment Lifecycle have live switches, descriptions and saved Enabled/Disabled states. IT Assets remains independently off by default. Its existing Additional Features card now says “Receive, issue and return equipment, record checks and write off unusable items.” Disabling hides its navigation and denies stock reads/writes, while preserving all records and grants. Every disable asks for confirmation, even with no inventory; cancelling sends no mutation. Suppliers and Equipment Lifecycle start disabled and can be enabled independently. Equipment Lifecycle also offers the administrator Lifecycle Settings control when enabled. All-off administrators keep Settings and Users access. Existing Data & Backups, Email Settings and System Maintenance panels are retained.

With Racks off, Device forms hide Rack-only selectors/actions and retain type-specific non-Rack choices. Existing mounted/shelf-linked Devices keep their exact saved placement and Location on unrelated edits. The server supplies omitted fields under the write lock and refuses explicit changes to protected values. Hidden fields are omitted by the form adapter, but preservation does not rely on the browser. No rack, shelf or allocation is created or detached by this merge. Enabled Racks retain their current workflows and permissions.

The saved combined snapshot includes `basicIpsOutsideSubnets` only with both effective Devices Read and IPAM Read. It counts nonblank basic addresses outside all configured managed network ranges, including network/broadcast boundaries as inside; containers do not substitute for managed network subnets. The existing IPAM Overview statistic reads this value, without a repair or write.

**Device Details → Network** offers **Link To IPAM** for a recorded basic address when IPAM is enabled and you have Devices Edit and IPAM Edit. The chooser lists suitable existing subnets. If none are suitable, it shows setup guidance and disables submission. Cancel saves nothing; submission uses the existing revision/address-bound operation. Stale/conflicting requests show validation without silently adopting a new address or revision. No new grants or alternate linking operation are introduced.

## Shared Interface And Static Test References

`hydrateOptionalFeatureSettings` loads the live administrator API. `settings/optional-feature-card` supplies each switch card; `.optional-features-panel` integration rules live in `components.css`. Disable confirmation, cancellation, pending controls and inline errors reuse existing application helpers. Enabling a card does not grant a role or authenticate a later write.

Current source scenarios are in [test_settings.py](../../tests/settings/test_settings.py), [settings-tests.cjs](../../tests/settings/settings-tests.cjs), [test_users_and_permissions.py](../../tests/users-and-permissions/test_users_and_permissions.py) and the Devices/IPAM/Racks groups. Source references establish assertions rather than test results.
