# Frontend, Backend And API

[Find the files](#where-to-look) · [Follow a request to SQLite](#how-the-page-talks-to-sqlite) · [Look up an endpoint](#http-endpoints) · [Follow a Device edit](#example-editing-a-device)

> **Current reference:** v2.3.4 uses [database schema 41](Database.md#dedicated-management-connections--schema-41) for connected infrastructure. The preceding v2.3.3 release uses schema 38. Use the [Function Index](Function-Index.md#scope-and-how-to-read-this-reference) for current source locations. Older examples pinned to [v2.3.0 source](https://github.com/Caffoot/Caffoot-Lite/tree/31414de197d3e2282d120ce71ab775067ec58ebe) describe the schema 32 baseline. See [Development Status](../development-guide/Development-Status.md) for verification limits.

## Connected Infrastructure

GET `/api/inventory/state` includes `connections` with filtered links, dependencies, sockets, memberships, definition IDs and subnet references. Device create and reserved edit saves and rack accessory saves accept an optional `connections` change set. Omission preserves relationships. The server checks endpoint ownership, permission, current revisions, occupancy and connector identities before commit. POST `/api/inventory/sockets` accepts a Location, socket kind and list of references or a saved socket ID to remove. It requires the existing session, origin and CSRF checks and Devices Edit.

POST `/api/inventory/connections/save` records a cable, a dependency or one selection of numbered ports on existing equipment. It requires the current connection schema header, the authenticated session, origin and CSRF checks, and edit permission at both ends. A Device needs its current revision and reservation. A rack accessory needs the matching saved record. The transaction includes any inline socket, occupancy and power cycle checks, peer revisions and the audit entry. It advances the Device and reservation revisions together without extending the reservation. A failure rolls back the whole change.

On Hardware, a plain network socket click opens the existing selected-port editor. The range controls use the same editor. Summaries split physical ranges at saved and draft exceptions, model runs and explicit group membership. Quantity-only records never allocate endpoints. When selected ports, memberships and cable are unchanged, the editor sends no save request. An actual successful Device relationship save advances the existing Device and reservation revisions together, without committing unrelated form edits or extending the reservation. Tagged membership compares sets while keeping unknown and empty distinct. The selected-port editor saves only the chosen numbers, connector settings, speeds, VLAN changes and any cable together. The server applies the saved hardware and shared eligible wired-interface rules at both cable ends. Numbered ports, custom labels and named interfaces share the recorded total; Port N aliases are checked without rewriting labels. An inferred Port 1 does not impose a recorded total. Ordinary ports accept one link and patch-panel ports two. Existing links remain reviewable and removable; count reductions or loss of eligible linked interfaces are guarded. A new wall socket reference and its cable save atomically; only power allows a blank reference. Power Connection, Network Connection and Add Dependency each save their own change. The form updates both ends and Topology from the saved result. Saving the equipment later does not submit that addition again. Disconnect and Remove Dependency still stage removal in the parent form, whose existing save validates that change. Unknown network mounting uses the approved neutral cube outside connector selection. No schema changes are needed.

## In Simple Terms

The application uses an HTML shell, screen templates, stylesheets and JavaScript
modules. The browser shows forms and sends requests; **the server decides whether
a write is allowed and valid**. The browser loads the interface code from `interface/`; the application is not a single HTML file.

The frontend is the interface running in the browser; the backend is the server code. An application programming interface (API) is the set of request addresses and data formats they use to communicate.

## Where To Look

- [`inventory.html`](../../inventory.html) is the shared application shell. [`interface/loader.js`](../../interface/loader.js) loads the authenticated screen fragments, maintained stylesheets and runtime; [`interface/application.js`](../../interface/application.js) owns inventory interactions.
- [`setup.html`](../../setup.html) handles first-run setup and sign-in, including the approved two-stage MFA sign-in presentation.
- [`backend/server.py`](../../backend/server.py) contains `Handler.do_GET`, `Handler.do_POST` and the backend API dispatch.
- [`backend/`](../../backend/) contains the write, validation, import and security functions reached by the handler.

## How The Page Talks To SQLite

### Loading And Configuring The Interface

`initialiseInterface` in [`loader.js`](../../interface/loader.js) loads template
markers (`interface-template`) and expands included fragments through
[`renderInterfaceTemplate`](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/loader.js#L49). Numbered `{{slot:…}}` placeholders receive values
prepared by the caller. The renderer substitutes strings; it does not escape
them automatically. Callers use the shared [`escapeHtml`](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/loader.js#L40) for untrusted text and quoted attribute values before interpolation.

The loader reads `pageStylesheetNames` from `interface/styles/`, appends the existing Lifecycle
and Email Templates additions and builds combined styles for Staff, Departments,
IT Assets, Suppliers and Purchasing. The Staff and Stock builders and the [Supplier Issue form](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/suppliers.js#L740) use the shared `record-form-field` class. The loader starts the feature scripts in dependency
order, then `application.js`. The Staff script’s load handler creates `equipmentScript`; its [load callback](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/loader.js#L125) starts the Stock script chain. The application’s final asynchronous initialisation
reads `/api/session`, captures the session CSRF token, and configures feature
modules with current permission callbacks and shared dialogue, toast, navigation
and refresh functions. It loads the account profile, authorised account/directory
data and inventory before making the application interactive.

`refreshCentralInventory` requests `/api/inventory/state`. A request counter
prevents an older response replacing newer permission data. The accepted response
updates permissions, revisions, editors, suppliers and lifecycle projections,
then reconstructs `appState` from defaults and server values. This prevents
settings removed by import or Clean Start remaining in the browser's old state.
`postInventory` sends JSON with `X-CSRF-Token`, returns the decoded response or
throws an error containing the server's message and error code. Feature modules
also have their own request helpers; they do not all call `postInventory`.

### Session And Permission Boundaries

The loader's `window.fetch` wrapper preserves the original response and checks
`/api/session` after same-origin API/interface responses with status 401 or 403.
Only a confirmed session 401 triggers `returnToExistingSignIn`, which stops
Service Desk unread polling and navigates to `/setup#session-ended`.

v2.3.0 ends existing sessions on a release change before serving requests. A same-release restart does not itself end them. The existing session-ended sign-in journey handles the rejected session; see [Authentication and Permissions](Authentication-and-Permissions.md#application-release-changes--v230-candidate) for the persistence and rollback boundaries.

On the server, `authenticated_account` resolves the session cookie through
`session_account`. `authorised_mutation` additionally checks the exact configured
origin and a session-derived CSRF proof. Domain functions apply their own access
and integrity checks. The server's `Handler.respond` returns JSON with
`Cache-Control: no-store`; the browser's hidden or disabled controls do not grant
or revoke server permissions.

In `interface/application.js`, find `refreshCentralInventory` for reloading shared state, `postInventory` for posting a modifying request, `applyAllowedControls` for showing actions permitted by the active user's role, `loadCentralUsers` for the administrator's user list, and `showImportReview` / `actOnImport` for the migration interface.

`renderDevicesHTML` still renders Devices; [`renderRacksWorkspaceHTML`](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/application.js#L2160) renders the Racks workspace using [`racks/workspace-body`](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/screens/racks.html#L82). [`applyNavigationVisibility`](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/application.js#L10321) checks permitted links under [`.sidebar-group-children`](https://github.com/Caffoot/Caffoot-Lite/blob/31414de197d3e2282d120ce71ab775067ec58ebe/interface/screens/navigation.html#L17); the sidebar’s existing `data-tab` navigation hooks still identify destinations. These browser bindings do not change server authorisation. Authenticated screen/style resources retain strict path matching. The [server](../../backend/server.py) still accepts `/inventory?rack-print=same-tab` for compatibility with old links. The same access checks and headers apply. Both entry routes use [Download PDF](Modular-Interface.md) for rack elevations.

Rack placement editors recompute available Start U choices when the Device, accessory, face or height changes. An unavailable selected position is cleared instead of being replaced automatically. The browser requests an explicit available choice; the server still checks permissions and placement when saving. See [Racks, Accessories, Shelves and Printing](Function-and-Code-Reference.md#racks-accessories-shelves-and-printing) for the related handlers.

The [design source manifest](../../interface/design-sources.json) records approved historical designs at [`c26db4a`](https://github.com/Caffoot/Caffoot-Lite/tree/c26db4a56bbc30f95b56201e81a7a76d13c6037b). Its original labels identify that design snapshot, not necessarily current runtime bindings. Use the [Function Index](Function-Index.md) for names and callback locations at the same pinned candidate checkpoint as this guide.

Some functions inherited from the HTML release still exist for compatibility; **their presence does not mean browser localStorage is the database authority**. Follow the current call path before changing anything.

The UI hides edit controls from read-only users, but that is presentation only. The backend performs authorisation again for every protected operation.

## Appearance And Font Loading

Shared navigation, screen fragments and component styles provide the current
presentation. `inventory.html` references Font Awesome 6.4.0 through cdnjs and
Inter through Google Fonts. `setup.html` also references Inter. System-font
fallbacks are present; authentication and SQLite operations do not depend on
external font delivery. The [dependency guide](Dependencies.md) records these
external presentation dependencies and their version limits.

## Local Tailwind Stylesheet

The inventory shell directly references
[`interface/styles/utilities.css`](../../interface/styles/utilities.css), whose
banner identifies Tailwind CSS v3.4.17. The image also bundles
[`assets/tailwind.css`](../../assets/tailwind.css), which the server exposes at
`/assets/tailwind.css`. The setup page instead references `sign-in.css` and
`sign-in-controls.css`. These are static stylesheets.
There is no externally loaded Tailwind JavaScript, Node.js runtime requirement or
CSS compilation during installation or application use.

If an approved future UI change needs new Tailwind utility classes, regenerate the stylesheet using that pinned Tailwind v3 version, the same dark-mode and brand settings, and the shell plus all runtime HTML/JavaScript under `interface/` and `setup.html` as content inputs; commit the resulting CSS alongside the HTML change. Then rerun the relevant Chromium compatibility checks and compare affected screens with the relevant pinned approved HTML and explicit issue amendments for that change. Do not introduce an unapproved inventory redesign or a permanent runtime build dependency.

## HTTP Endpoints

The live route list is defined by the conditions in `Handler.do_GET` and `Handler.do_POST`, not by this summary. Particularly useful route groups are:

| Purpose | Existing Routes |
| --- | --- |
| Pages and health | `/setup`, `/inventory`, authenticated own-account `/account`, `/health` |
| Setup and sign-in | `/api/setup/status`, `/api/setup`, `/api/setup/mfa-secret`, `/api/setup/mfa`, `/api/login`, `/api/logout`, `/api/session` |
| Existing-account pre-login MFA | `/api/login/mfa/start`, `/api/login/mfa/confirm` |
| User accounts | `/api/users`, `/api/users/create`, `/api/users/roles/preview`, `/api/users/roles/confirm`, `/api/users/active`, `/api/users/admin`, `/api/users/delete` |
| Personal details and mail | `/api/account/profile`, `/api/account/photo`, `/api/account/photo/remove`, `/api/account/email/request`, `/api/account/email/confirm`, `/api/recovery/request`, `/api/recovery/confirm`, `/api/settings/email`, `/api/settings/email/test` |
| Own account | `/api/account/password`, `/api/account/mfa/start`, `/api/account/mfa/confirm`, `/api/account/mfa/remove` |
| Read inventory | `/api/inventory/state`, `/api/inventory/sections`, `/api/inventory/devices`, `/api/inventory/ipam`, `/api/inventory/racks`, `/api/inventory/settings`, `/api/inventory/history` |
| Device changes | `/api/devices/create`, `/api/devices/edit/start`, `/api/devices/edit/save`, `/api/devices/edit/cancel`, `/api/devices/delete` |
| IPAM | `/api/ipam/allocation/save`, `/api/ipam/allocation/delete`, `/api/ipam/allocation/bulk`, `/api/ipam/pools/review`, `/api/ipam/subnets/save`, `/api/ipam/subnets/delete`, `/api/inventory/ipam/repair` |
| Save a connection or dependency | `/api/inventory/connections/save` |
| Other established inventory | `/api/inventory/record/save`, `/api/inventory/record/delete`, `/api/inventory/settings/save`, `/api/inventory/device-catalogue/change`, `/api/inventory/reset` |
| Directory and custody | `/api/staff-members`, `/api/departments`, `/api/equipment/…`, `/api/my-equipment`; see [directory](Staff-Directory-APIs.md) and [custody](Device-Assignments.md) contracts |
| IT Assets | `/api/it-assets/…` for stock, receive, readiness, issue, return, preparation, write-off, correction, report, registration and reissue; see [code journeys](Function-and-Code-Reference.md#it-assets-and-registration) |
| Suppliers and Purchasing | `/api/suppliers` and its protected child routes; see [source ownership](Function-and-Code-Reference.md#suppliers-purchasing-and-equipment-attribution) |
| Service Desk | `/api/service-desk/…` with `personal`, `department` and `it` scopes; see [ticket contracts](Service-Desk-Foundation.md) |
| [Server Health](Function-and-Code-Reference.md#server-health) | Administrator-only `GET /api/settings/server-health` returns the current readings with caching disabled. |
| Organisation settings | `/api/settings/features`, `/api/settings/lifecycle`, `/api/settings/service-desk`, `/api/settings/email-templates` |
| v1.3.3 import | `/api/import/preview`, `/api/import/access-point-choices`, `/api/import/confirm`, `/api/import/cancel` |

v2.2 integrates mandatory enrolment and eligible MFA removal into the existing sign-in and My Account screens. See the [exact fields and security contract](Role-Permissions.md#existing-account-mfa-operations). Authenticated `/account` serves the existing interface for own-account operations without inventory grants; `/api/session` reports server-derived `mfa_removal_eligible`. Static interface resources contain templates/code only; inventory and administrator data still require their established API permissions. The [administrator role contract](Role-Permissions.md#administrator-role-operations) covers server-computed previews and atomic confirmation. The old direct-permission route returns HTTP 410 and cannot mutate access. These routes use the same HTTPS server, not a second service. The backend derives the user from the validated session rather than trusting a browser-supplied user ID. The exact JSON request/response fields should always be read from the handler and its matching UI caller.

The IPAM batch save compares each original record and the relevant VLANs. Pool review reads the affected addresses through `/api/ipam/pools/review`; `/api/ipam/subnets/save` rechecks and applies the explicit choices within the existing transaction. See [DHCP pool review and static guidance](Function-and-Code-Reference.md#dhcp-pool-review-and-static-guidance--v231). Subnet deletion also compares the reviewed subnet, VLAN and allocations under the write lock. A changed review returns HTTP 409 so the editor can retain its context and the user can review the current records.

## Onboarding And General Requests — v2.3.2

The Dashboard mounts the one-time organisation form for an eligible administrator and refreshes the workspace after saving through `/api/settings/onboarding`. The stored completion state is authoritative. Personal **My Tickets** remains separate from equipment navigation. The shared ticket form and queue distinguish general and equipment ticket kinds; equipment fields and Department visibility do not apply to general requests. The backend enforces each audience on reads and writes. See [optional features](Optional-Features.md#first-run-onboarding--v232) and [Service Desk](Service-Desk-Foundation.md#general-it-requests-and-requester-identity).

## Advanced Networking And Virtual Drives — v2.3.2

The Device editor retains its simple address controls and offers optional physical interface entry on Hardware. Assign addresses separately under Networking. The VM editor and Details Overview group drive rows with allocated virtual hardware. The IPAM editor stores network documentation separately from DHCP pool ranges and renders IPv6 as recorded rows, not an enumerated grid. A honeypot designation is a label, independent of allocation status.

The browser displays authorised active data from the inventory projection. The server validates identity, ownership and permissions before committing changes; matching historical fields are not active data. See [Database](Database.md#advanced-networking-and-virtual-drives--schema-36) and the [code reference](Function-and-Code-Reference.md#batch-1-advanced-networking-and-virtual-drives).

## Example: Editing A Device

1. The user opens an existing Device's Edit control. The browser calls `/api/devices/edit/start` with `deviceId`, required integer `reservationVersion: 1` and optional `section` (Devices by default; IPAM and Racks supported). The successful response contains `status: "reserved"`, `reservationId`, `expiresAt` and `revision` for this acquisition only. A cached client without the version must reopen using the current application.
2. [`device_edit_reservations.py`](../../backend/device_edit_reservations.py) checks the active session and section/feature rights under the write lock, removes expired rows and creates one identity bound to this session and running server. The grant lasts **300 seconds**. Another account is excluded; an explicit same-account start supersedes the earlier grant while retaining its live base revision.
3. The browser keeps the identity in its specific working editor, including intentional child-editor detours. It does not publish it in inventory or persist it in browser storage. Restart/restoration or supersession requires explicit reopening and review, not reuse of another reservation.
4. Save (`/api/devices/edit/save`) and delete (`/api/devices/delete`) require `reservationId` alongside the existing Device ID, revision and relevant record/review data. [`device_saves.py`](../../backend/device_saves.py) checks the current session/section rights, exact identity, expiry, original revision and live saved revision inside the existing transaction; relationships, authorised allocations and audit changes remain atomic. An invalid current identity gives a non-disclosing 409 `stale_device_reservation`; a rejected save or delete does not consume a newer grant.
5. `/api/devices/edit/cancel` requires Device ID and the exact reservation identity, with optional section. It returns `released` only for its own current grant and `not_current` for a superseded, expired or absent grant; repeated stale cancellation is harmless. A successful write consumes its own grant. An abandoned unknown acquisition expires; a lost response does not prove release or rejection. Check the saved record before repeating a write. No account-only fallback.

The reservation is shared across Devices, IPAM and Racks editing paths; a Racks-only editor is restricted to rack-placement fields on the Device record. Independently reviewed guest, subnet and shelf changes cannot use another live Device reservation, even for the same account.

## Relevant Backend Modules

[`device_saves.py`](../../backend/device_saves.py) covers create/save/delete with device dependencies; [`ipam_saves.py`](../../backend/ipam_saves.py) covers independent and bulk allocation changes; [`collection_saves.py`](../../backend/collection_saves.py) covers collection saves, subnet/VLAN changes and dependency-aware subnet deletion; [`device_catalogue.py`](../../backend/device_catalogue.py) handles managed type/location changes. Validation helpers are listed in the [code reference](Function-and-Code-Reference.md).

**Do not add endpoints or browser fallbacks merely because a historical source comment refers to future integration.** Check the actual handler, UI call and current tests first.

### Related Reading

[Architecture](Architecture.md) · [Database](Database.md) · [Authentication](Authentication-and-Permissions.md) · [Code reference](Function-and-Code-Reference.md)

<a id="unreleased-v221-personal-details"></a>

## v2.2.1 Personal Details

`saveUserWorkspace` in `interface/application.js` posts changed editable fields and their original revision through `/api/users/profile`. It prevents duplicate submission, exposes Personal Details on validation/save errors, and closes only after a confirmed write. Staff and account refresh errors after that write produce saved/reload feedback rather than retrying the mutation. `userProfileChanged` compares against the original saved fields across rerenders; `requestUserWorkspaceClose` uses the existing nested role-dialog and focus machinery for Keep Editing/Discard Changes. Internal `closeUserWorkspace` remains available to authoritative account/session/navigation closure. No backend, API, schema or permission contract changes.
