# Architecture

## In Simple Terms

**Current application:** Caffoot Lite v2.2.1 uses database schema 32. The schema number identifies the structure of the database. See [Development Status](../development-guide/Development-Status.md) for release and verification information.

Shared role tables, permission policy and MFA govern account access. Optional features have independent rules. Staff and Department equipment assignments, IT Assets, Suppliers, purchasing and Equipment Lifecycle share the same application. Service Desk adds technician/employee ticket workflows, reporting, email templates and notifications on the same server and database. Refer to [Role Permissions](Role-Permissions.md), [Optional Features](Optional-Features.md) and [Staff Directory Foundation](Staff-Directory-Foundation.md) for their established contracts.

The Docker version of Caffoot Lite is a small web application, not a collection of separate services. A browser opens the application's HTTPS page; the Python server serves that page and processes its requests; SQLite stores the shared inventory and account details. A Portainer stack or Docker Compose configuration starts the same application.

## The Implemented Pieces

This describes the published v2.2.1 application on [main](https://github.com/Caffoot/Caffoot-Lite/tree/15a8fe8261ff5887eac07efbf05f763f6d7ff390). The draft Lifecycle Dashboard reset correction passed Chromium; the draft Department management correction passed Chromium in [Browser #861](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47200506203). The draft Service Desk attachment correction also passed Chromium. The approved security maintenance strengthens account and reset transaction boundaries and moves TLS handshakes to bounded workers. It retains the existing architecture and database schema. See [Development Status](../development-guide/Development-Status.md).

| Part | Source | Responsibility |
| --- | --- | --- |
| Container image | [`Dockerfile`](../../Dockerfile) | Python 3.12 Alpine image, copies the backend, browser pages and selected assets; runs as UID/GID 10001 |
| Local build/Compose | [`compose.yaml`](../../compose.yaml) | Builds the application, maps a configurable host port and mounts persistent `/data` |
| Portainer installation example | [`portainer-v2.2.1.yaml`](../../portainer-v2.2.1.yaml) | Uses the published v2.2.1 image for AMD64 or ARM64; retains persistent `/data` storage and requires an IANA time zone (a named zone such as `Europe/London`) |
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

The loader also wraps `window.fetch`. After an API or interface request returns
401 or 403, it probes `/api/session` before redirecting to sign-in. A permission
denial alone does not prove that the session has ended. A pending probe is shared
between concurrent requests, and the original fetch binding prevents the probe
from calling the wrapper recursively.

The server listens on **HTTPS on internal port 8080**. `CAFFOOT_PORT` controls the **host-published port** in the Compose/Portainer deployment. They are different settings.

## A Request Through The Application

Caffoot Lite shares account access and MFA decisions through `backend/role_policy.py`. The server, permissions, authentication, sessions and recovery call that policy over the four schema-11 role tables. The old permission table is historical only. See [Shared Roles And Account Permissions](Role-Permissions.md). Existing-account pre-login enrolment and voluntary MFA removal reuse the account services, shared policy, TOTP verifier and SQLite write transactions; they create no restricted session or separate authentication system. `backend/roles.py` uses that same policy for administrator impact previews and confirmation. Preview simulation is rolled back; confirmed values, history and affected revocation commit together. Optional existing security email is queued only afterwards. The interface integrates those services into sign-in, My Account and Staff account administration. Its authenticated `/account` entry reuses My Account for Staff-only users; it loads own-account data and packaged static resources while inventory and administrator APIs retain their independent checks.

1. The browser loads `/setup` for initial account setup or sign-in, then `/inventory` for inventory.
2. `server.py` serves the browser files and checks the session on API requests.
3. A modifying API request must satisfy the authenticated session, configured origin, CSRF proof and relevant section permissions.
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

See [installation and certificate instructions](../../INSTALLATION.md). That document contains examples rather than hard-coded defaults for your own network.

## Boundaries Worth Preserving

There is one central SQLite inventory, not an authoritative browser copy or a separate recovery database. Modular screens, account profiles, SMTP configuration, verified-email recovery and protected Audit Trail views use the same application server. The supported v1.3.3 inventory import is a migration workflow, not an ongoing backup service.

### Related Reading

[Database](Database.md) · [Frontend and API](Frontend-and-Backend.md) · [Authentication](Authentication-and-Permissions.md) · [Tests](../standards/Testing-and-Maintenance.md)
