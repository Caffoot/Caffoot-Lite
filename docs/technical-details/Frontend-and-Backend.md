# Frontend, Backend And API

**Database versions:** Caffoot Lite v2.2.1 and v2.2 use database schema 32. v2.1 uses schema 10. The schema number identifies the structure of the database. See [Development Status](../development-guide/Development-Status.md) for the current release and the [v2.2 release record](../historical/development-handovers/v2.2.md) for earlier testing and its limitations.

## In Simple Terms

The familiar inventory screens are still built from the published HTML application's interface. A small integration layer in the new HTML file communicates with the server to load shared data and save changes. The browser shows the forms; **the server decides whether a write is allowed and valid**.

The frontend is the interface running in the browser; the backend is the server code. An application programming interface (API) is the set of request addresses and data formats they use to communicate.

## Where To Look

- [`inventory.html`](../../inventory.html) is the shared application shell. [`interface/loader.js`](../../interface/loader.js) loads the authenticated screen fragments, pinned styles and runtime; [`interface/application.js`](../../interface/application.js) owns inventory interactions.
- [`setup.html`](../../setup.html) handles first-run setup and sign-in, including the approved two-stage MFA sign-in presentation.
- [`backend/server.py`](../../backend/server.py) contains `Handler.do_GET`, `Handler.do_POST` and the backend API dispatch.
- [`backend/`](../../backend/) contains the write, validation, import and security functions reached by the handler.

## How The Page Talks To SQLite

In `interface/application.js`, find `refreshCentralInventory` for reloading shared state, `postInventory` for posting a modifying request, `applyAllowedControls` for showing actions permitted by the active user's role, `loadCentralUsers` for the administrator's user list, and `showImportReview` / `actOnImport` for the migration interface.

Existing rendering such as `renderDevicesHTML` and `renderRackHubV13` is retained to preserve the inventory experience. Authenticated screen/style resources retain strict path matching. The inventory entry page additionally accepts exactly the documented `?rack-print=same-tab` trial query, with unchanged authentication, permissions and headers. Default printing remains separate.

Some functions inherited from the HTML release still exist for compatibility; **their presence does not mean browser localStorage is the database authority**. Follow the current call path before changing anything.

The UI hides edit controls from read-only users, but that is presentation only. The backend performs authorisation again for every protected operation.

## Approved Appearance And Font Loading

The released v2.1 pages follow the twelve pinned HTML sources and explicit approved amendments, including the full tagline on Sign In/About. Shared navigation, screen fragments and extracted source styles remain modular. Inter has a system-font fallback; authentication and SQLite operations do not depend on external font delivery. The original published v1.3.3 single-file application remains historical compatibility input, not the current presentation structure.

## Local Tailwind Stylesheet

The Docker edition ships [`assets/tailwind.css`](../../assets/tailwind.css), a **static Tailwind CSS v3.4.17** build generated for the application shell and modular interface, preserving the existing `darkMode: 'class'` behaviour and established `brand` colour values. The HTTPS backend serves this file from `/assets/tailwind.css` and the Dockerfile bundles it. **There is no externally loaded Tailwind JavaScript, Node.js requirement or CSS compilation during installation or at runtime.**

If an approved future UI change needs new Tailwind utility classes, regenerate the stylesheet using that pinned Tailwind v3 version, the same dark-mode and brand settings, and the shell plus all runtime HTML/JavaScript under `interface/` and `setup.html` as content inputs; commit the resulting CSS alongside the HTML change. Then rerun the relevant Chromium compatibility checks and compare affected screens with the relevant pinned approved HTML and explicit issue amendments for that change. Do not introduce an unapproved inventory redesign or a permanent runtime build dependency.

## HTTP Endpoints

The live route list is defined by the conditions in `Handler.do_GET` and `Handler.do_POST`, not by this summary. Particularly useful route groups are:

| Purpose | Existing routes |
| --- | --- |
| Pages and health | `/setup`, `/inventory`, authenticated own-account `/account`, `/health` |
| Setup and sign-in | `/api/setup/status`, `/api/setup`, `/api/setup/mfa-secret`, `/api/setup/mfa`, `/api/login`, `/api/logout`, `/api/session` |
| Existing-account pre-login MFA | `/api/login/mfa/start`, `/api/login/mfa/confirm` |
| User accounts | `/api/users`, `/api/users/create`, `/api/users/roles/preview`, `/api/users/roles/confirm`, `/api/users/active`, `/api/users/admin`, `/api/users/delete` |
| Personal details and mail | `/api/account/profile`, `/api/account/photo`, `/api/account/photo/remove`, `/api/account/email/request`, `/api/account/email/confirm`, `/api/recovery/request`, `/api/recovery/confirm`, `/api/settings/email`, `/api/settings/email/test` |
| Own account | `/api/account/password`, `/api/account/mfa/start`, `/api/account/mfa/confirm`, `/api/account/mfa/remove` |
| Read inventory | `/api/inventory/state`, `/api/inventory/sections`, `/api/inventory/devices`, `/api/inventory/ipam`, `/api/inventory/racks`, `/api/inventory/settings`, `/api/inventory/history` |
| Device changes | `/api/devices/create`, `/api/devices/edit/start`, `/api/devices/edit/save`, `/api/devices/edit/cancel`, `/api/devices/delete` |
| IPAM | `/api/ipam/allocation/save`, `/api/ipam/allocation/delete`, `/api/ipam/allocation/bulk`, `/api/ipam/subnets/save`, `/api/ipam/subnets/delete`, `/api/inventory/ipam/repair` |
| Other established inventory | `/api/inventory/record/save`, `/api/inventory/record/delete`, `/api/inventory/settings/save`, `/api/inventory/device-catalogue/change`, `/api/inventory/reset` |
| v1.3.3 import | `/api/import/preview`, `/api/import/access-point-choices`, `/api/import/confirm`, `/api/import/cancel` |

v2.2 integrates mandatory enrolment and eligible MFA removal into the existing sign-in and My Account screens. See the [exact fields and security contract](Role-Permissions.md#existing-account-mfa-operations). Authenticated `/account` serves the existing interface for own-account operations without inventory grants; `/api/session` reports server-derived `mfa_removal_eligible`. Static interface resources contain templates/code only; inventory and administrator data still require their established API permissions. The [administrator role contract](Role-Permissions.md#administrator-role-operations) covers server-computed previews and atomic confirmation. The old direct-permission route returns HTTP 410 and cannot mutate access. These routes use the same HTTPS server, not a second service. The backend derives the user from the validated session rather than trusting a browser-supplied user ID. The exact JSON request/response fields should always be read from the handler and its matching UI caller.

## Example: Editing A Device

1. The user opens an existing device's Edit control. The browser calls `/api/devices/edit/start` with the device identity and relevant section.
2. The server checks section edit access, removes expired reservations and gives the editor a reservation tied to the device's current revision. The reservation lasts **300 seconds** from acquisition/refresh.
3. The browser edits its working copy. Other users can view the device, but cannot obtain a competing reservation for it.
4. Saving calls `/api/devices/edit/save`. [`device_saves.save_reserved_device`](../../backend/device_saves.py) checks the authorisation, reservation owner and expiry, and revision. It validates affected relationships and commits the allowed change with related IPAM records as appropriate.
5. Saving or cancelling releases the reservation. An abandoned reservation expires. A stale or conflicting save fails rather than silently overwriting someone else's changes.

The reservation is shared across Devices, IPAM and Racks editing paths; a Racks-only editor is restricted to rack-placement fields on the device record.

## Relevant Backend Modules

[`device_saves.py`](../../backend/device_saves.py) covers create/save/delete with device dependencies; [`ipam_saves.py`](../../backend/ipam_saves.py) covers independent and bulk allocation changes; [`collection_saves.py`](../../backend/collection_saves.py) covers collection saves, subnet/VLAN changes and dependency-aware subnet deletion; [`device_catalogue.py`](../../backend/device_catalogue.py) handles managed type/location changes. Validation helpers are listed in the [code reference](Function-and-Code-Reference.md).

**Do not add endpoints or browser fallbacks merely because a historical source comment refers to future integration.** Check the actual handler, UI call and current tests first.

### Related Reading

[Architecture](Architecture.md) · [Database](Database.md) · [Authentication](Authentication-and-Permissions.md) · [Code reference](Function-and-Code-Reference.md)

<a id="unreleased-v221-personal-details"></a>

## v2.2.1 Personal Details

`saveUserWorkspace` in `interface/application.js` posts changed editable fields and their original revision through `/api/users/profile`. It prevents duplicate submission, exposes Personal Details on validation/save errors, and closes only after a confirmed write. Staff and account refresh errors after that write produce saved/reload feedback rather than retrying the mutation. `userProfileChanged` compares against the original saved fields across rerenders; `requestUserWorkspaceClose` uses the existing nested role-dialog and focus machinery for Keep Editing/Discard Changes. Internal `closeUserWorkspace` remains available to authoritative account/session/navigation closure. No backend, API, schema or permission contract changes.
