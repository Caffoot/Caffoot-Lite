# Architecture

[Follow a browser request](#a-request-through-the-application) · [Find the components](#the-implemented-pieces) · [Check where data lives](#persistence-and-deployment)

> v2.3.4 uses [schema 41 for connected infrastructure](Database.md#dedicated-management-connections--schema-41). See the [database schema history](Database.md), [Batch 1 networking and virtual drives](Function-and-Code-Reference.md#batch-1-advanced-networking-and-virtual-drives) and [development status and remaining checks](../development-guide/Development-Status.md).

## Connected Infrastructure

The existing inventory read returns the relationships the signed-in account is allowed to see. The browser uses those records to build the Overall and focused views and the installation list. The layout and downloaded files are derived locally. No graph database, remote diagram service or extra runtime dependency is involved.

## In Simple Terms

The schema number identifies the structure of the database. The application release identifier is separate; see [session handling across application releases](Authentication-and-Permissions.md#application-release-changes--v230-candidate).

Shared roles, section permissions and multi-factor authentication (MFA) control what each account can access. Switching an optional feature on does not grant anyone permission to use it. Staff and Department equipment assignments, IT Assets, Suppliers, purchasing and Equipment Lifecycle share the same application. Service Desk adds technician/employee ticket workflows, reporting, email templates and notifications on the same server and database. Refer to [Role Permissions](Role-Permissions.md), [Optional Features](Optional-Features.md) and [Staff Directory Foundation](Staff-Directory-Foundation.md) for how those features work together.

The Docker version of Caffoot Lite is a small web application, not a collection of separate services. A browser opens the application's HTTPS page; the Python server serves that page and processes its requests; SQLite stores the shared inventory and account details. A Portainer stack or Docker Compose configuration starts the same application.

## IPAM Organisation — v2.3.2

The approved [#576 changes](https://github.com/Caffoot/Caffoot-Lite/issues/576#issuecomment-7597176050) keep the existing HTML/CSS/JavaScript, Python and SQLite architecture. [Network Groups](../../backend/network_groups.py) stores group names, descriptions and memberships in database transactions. The existing subnet writers still manage which IP Address Block contains a subnet and which scope owns its VLAN. The two Organise Networks views show the same saved subnet records. [Database](Database.md#network-organisation-and-gateway-compatibility--v232) describes schema 33, gateway compatibility, permissions, import and recovery boundaries. That schema 33 change preceded Device interfaces, IPv6, WAN connections and DNS documentation. v2.3.2 does not import network configuration files or provide portable JSON export and import.

## The Implemented Pieces

The published [v2.2.1 release](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1) was the baseline for the earlier architecture review. [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) merged at [`f5696f0`](https://github.com/Caffoot/Caffoot-Lite/commit/f5696f08896ab2d972bfb370adb1ef2b2898074a), separately from that image. It corrects Lifecycle Dashboard reset behaviour, refreshes Department deletion eligibility, corrects Service Desk attachment downloads and strengthens account, reset and HTTPS handling. It retains the architecture and schema 32. For revision-specific evidence and outstanding checks, see [Development Status](../development-guide/Development-Status.md). That earlier production guidance applied to v2.2.2. For v2.3.3, follow the [installation](../how-tos/features-and-instructions/v2.3.3/Installation.md) and [recovery](../how-tos/features-and-instructions/v2.3.3/Legacy-Import-and-Docker-Upgrade.md) guides.

| Part | Source | Responsibility |
| --- | --- | --- |
| Container image | [`Dockerfile`](../../Dockerfile) | Python 3.12 Alpine image, copies the backend, browser pages and selected assets; runs as UID/GID 10001 |
| Local build/Compose | [`compose.yaml`](../../compose.yaml) | Builds the application, maps a configurable host port and mounts persistent `/data` |
| Portainer installation example | [`portainer-v2.3.4.yaml`](../../portainer-v2.3.4.yaml) | Uses the v2.3.4 image after verifying availability for AMD64 or ARM64; retains persistent `/data` storage and uses an IANA time zone, such as `Europe/London`. [Previous Portainer examples](../historical/portainer/) remain available, including [v2.3.1](../historical/portainer/portainer-v2.3.1.yaml). |
| HTTP/HTTPS server | [`backend/server.py`](../../backend/server.py) | Python standard-library `ThreadingHTTPServer`, route dispatch, SQLite connections |
| Pages | [`setup.html`](../../setup.html) and [`inventory.html`](../../inventory.html) | Account setup/sign-in and familiar inventory screens |
| Backend domain modules | [`backend/`](../../backend/) | Authentication, authorisation, inventory operations, validation and import |
| Durable storage | [`backend/schema.py`](../../backend/schema.py) | SQLite tables under the persistent mount |

### Browser Composition And Shared Services

[`inventory.html`](../../inventory.html) contains the application root, shared
dialogue and toast containers, licence notices and stylesheet references. It loads
the local QR-code library and [`loader.js`](../../interface/loader.js).
`initialiseInterface` reads the software catalogue and fourteen screen-template
files, builds the template map, combines screen styles and inserts
[`navigation.html`](../../interface/screens/navigation.html). It then loads Staff,
Equipment, Stock, Suppliers, Lifecycle, UK date controls, Service Desk and Email
Templates in sequence before loading [`application.js`](../../interface/application.js).
This ordering makes their exported browser bindings available to the application.

`application.js` coordinates navigation, infrastructure screens, account controls
and the shared dialogue. Its authenticated initialisation configures the feature
modules with callbacks for permissions, notifications, navigation and refresh.
For example, Equipment and Stock both notify Staff Directory through
`equipmentChanged`; their dialogue callbacks reuse the application's `openModal`
and `closeModal`. These modules share services while retaining their own forms,
requests and state. The [frontend guide](Frontend-and-Backend.md) explains loading
and requests; the [code reference](Function-and-Code-Reference.md) traces domain
journeys.

After access and unsaved changes have been checked, `enterWorkspaceTab` compares
the destination with the current section before rendering it. A different
section opens at the top after rendering. Same-section redraws and routes
such as Back and Forward skip this reset. My Tickets always starts at the top.
A Device location or IPAM block can still bring its own target into view.

The loader also wraps `window.fetch`. After an API or interface request returns
401 or 403, it probes `/api/session` before redirecting to sign-in. A permission
denial alone does not prove that the session has ended. A pending probe is shared
between concurrent requests, and the original fetch binding prevents the probe
from calling the wrapper recursively.

The server listens on **HTTPS on internal port 8080**. `CAFFOOT_PORT` controls the **host-published port** in the Compose/Portainer deployment. They are different settings.

## A Request Through The Application

[Server Health](Function-and-Code-Reference.md#server-health) reads the running environment on demand for administrators. Only the visible page requests updates. The application stores no samples in SQLite, runs no monitoring service and uses no Docker socket or additional host mounts. The public Docker health check still tests database availability.

Caffoot Lite shares account access and MFA decisions through `backend/role_policy.py`. The server, permissions, authentication, sessions and recovery call that policy over the four schema-11 role tables. The old permission table is historical only. See [Shared Roles And Account Permissions](Role-Permissions.md). Existing-account pre-login enrolment and voluntary MFA removal reuse the account services, shared policy, TOTP verifier and SQLite write transactions; they create no restricted session or separate authentication system. `backend/roles.py` uses that same policy for administrator impact previews and confirmation. Preview simulation is rolled back; confirmed values, history and affected revocation commit together. Optional existing security email is queued only afterwards. The interface integrates those services into sign-in, My Account and Staff account administration. Its authenticated `/account` entry reuses My Account for Staff-only users; it loads own-account data and packaged static resources while inventory and administrator APIs retain their independent checks.

1. The browser loads `/setup` for initial account setup or sign-in, then `/inventory` for inventory.
2. `server.py` serves the browser files and checks the session on API requests.
3. A protected modifying API request must satisfy the authenticated session, configured origin, CSRF proof and relevant permissions. Public setup, sign-in and account recovery use their own entry-point checks rather than requiring an existing authenticated session.
4. The handler calls the appropriate domain module. Inventory save modules validate the record, its dependencies and edit reservation where applicable.
5. The SQLite transaction either commits the affected records or rolls back. The interface refreshes its view of the shared data.

The browser still maintains temporary display/form state and personal appearance choices; it does **not** own a second authoritative inventory.

## Persistence And Deployment

- The database normally lives at `/data/caffoot.sqlite3` (`CAFFOOT_DB_PATH` in the image); generated TLS material is persisted under `/data/tls`.
- SMTP configuration is a separate file beside the database, managed by
  [`smtp_settings.py`](../../backend/smtp_settings.py); it is not an inventory
  setting or a second database.
- The local Compose file uses `CAFFOOT_DATA_PATH` to select either a host folder or the default Docker volume. The versioned Portainer example uses a Docker-managed named volume by default; existing installations must retain their actual `/data` mapping.
- `CAFFOOT_WEB_ADDRESS` is the exact external **HTTPS origin** used in the browser, including an unusual port when applicable.
- `CAFFOOT_SERVER_ADDRESS` is the hostname or IP identity used for the application's TLS certificate. A proxy's public name and the backend server identity may differ.
- `CAFFOOT_PORT` defaults to 8080 for the host-published port; the container remains on port 8080.
- A first-start self-signed certificate is generated and persisted; installers must verify its identity/fingerprint and establish trust. A reverse proxy must also connect to the backend over HTTPS, with upstream certificate trust handled explicitly.

See the [v2.3.4 installation and certificate instructions](../how-tos/features-and-instructions/v2.3.4/Installation.md); for v2.3.3 use the [v2.3.3 guide](../how-tos/features-and-instructions/v2.3.3/Installation.md); for v2.3.2 use the [v2.3.2 guide](../how-tos/features-and-instructions/v2.3.2/Installation.md).

## Boundaries Worth Preserving

There is one central SQLite inventory, not an authoritative browser copy or a separate recovery database. Modular screens, account profiles, SMTP configuration, verified-email recovery and protected Audit Trail views use the same application server. The supported v1.3.3 inventory import is a migration workflow, not an ongoing backup service.

### Related Reading

[Database](Database.md) · [Frontend and API](Frontend-and-Backend.md) · [Authentication](Authentication-and-Permissions.md) · [Tests](../standards/Testing-and-Maintenance.md)
