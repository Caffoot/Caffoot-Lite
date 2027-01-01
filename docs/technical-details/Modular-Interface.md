# Modular Interface

[Find a screen template](#source-and-rendering) · [Trace a callback](#module-loading-and-shared-callbacks) · [Check dialogue behaviour](#navigation-dialogues-and-feedback) · [Check Device and Rack controls](#device-and-rack-compatibility-controls)

> **Current reference:** v2.3.4. Earlier implementation and verification checkpoints remain dated evidence. See [Development Status](../development-guide/Development-Status.md).

The browser application uses HTML templates, plain JavaScript and local stylesheets. [inventory.html](../../inventory.html) is the authenticated shell; [setup.html](../../setup.html) is the sign-in/first-run document. `/`, `/setup`, `/inventory`, `/account` and inventory fragment navigation retain their server-defined entry rules. Being able to load a template or stylesheet does not grant access to the API. See [Frontend And Backend](Frontend-and-Backend.md) for transport and [Function And Code Reference](Function-and-Code-Reference.md) for the connected journeys.

## Source And Rendering

[loader.js](../../interface/loader.js) loads the installed-software catalogue and fourteen screen files in parallel: Audit Trail, Dashboard, Migration, My Account, Users, Settings, Racks, IPAM, Device Management, Device Details, Devices, Device Inventory, Service Desk and Shared. It extracts named `interface-template` blocks into a map and rejects duplicate names. Navigation is the fifteenth screen file, inserted as the single shared sidebar/header. Together with the two entry documents, these are seventeen runtime HTML files.

`renderInterfaceTemplate` expands explicit `interface-include` markers and numbered `{{slot:n}}` values as strings. It does not escape values or evaluate JavaScript. Callers must use the appropriate escaping before inserting untrusted text into markup. Plain-text DOM updates use `textContent`. HTML escaping and JavaScript-argument serialisation are different operations.

My Account is the single owner of the personal preferences, password, MFA, Help and About panels. The obsolete Settings renderer and its eight exclusive templates have been removed. Settings & Data retains its live installation storage guidance in the Settings screen and the backup guidance action in the application script. The release verifier checks the installed version in My Account and the immutable guide revision shared across all three source files, including the specific backup section; earlier published layouts retain their original checks. Obsolete account-first, catalogue and browser-only import markup has been retired; the server's reviewed import and permission checks remain authoritative.

The shell retains the universal modal container and live-region toast. Section navigation replaces the page content and selected page stylesheet rather than loading a second application shell. [application.js](../../interface/application.js) retains inventory calculations, delegated actions, validation, reservations, rights display and central API bridges. Its startup loads session policy and authorised inventory before enabling the corresponding live actions.

## Module Loading And Shared Callbacks

After templates and styles, the loader inserts scripts in this order:

1. `staff-directory.js`
2. `equipment.js`
3. `stock-intake.js`
4. `suppliers.js`
5. `lifecycle.js`
6. `uk-date-controls.js`
7. `service-desk.js`
8. `email-templates.js`
9. `application.js`

These modules expose their existing `window.caffoot…` objects. The application configures the feature modules with current rights, CSRF proof, inventory access, modal/notification callbacks and navigation. For example, Supplier rendering already receives its HTML escaping callback from application startup. Equipment and Stock notify Staff views when equipment changes. Lifecycle is an existing helper object without the same configuration interface; do not assume every module has an identical bridge.

In [#521](https://github.com/Caffoot/Caffoot-Lite/issues/521) at [v2.3.0 source checkpoint `0df8f83`](https://github.com/Caffoot/Caffoot-Lite/commit/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8), the existing `escapeHtml` implementation moved into [`loader.js`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L39-L47), where it is available before any feature script runs. Application, Equipment and Staff use it by name; Stock Intake and Lifecycle keep their local `safe` and `esc` aliases. Supplier callback wiring is unchanged. The helper still converts null or undefined to empty text and escapes ampersands, angle brackets and both quote characters. Template substitution, plain-text DOM writes and JavaScript-argument serialisation retain their separate responsibilities.

[#304](https://github.com/Caffoot/Caffoot-Lite/issues/304) closed after its planning review; no wider JavaScript restructuring was undertaken. Those two helper changes did not alter the loading order or CSS; later v2.3.0 work separately consolidated shared styling.

Direct listeners, delegated `data-action` handlers, bridge properties, dynamically selected routes and template hooks all invoke functions. The [Function Index](Function-Index.md) lists definitions, enclosing functions and classes, supplied callbacks and some same-name calls in the same file. It does not establish if a function is used. Check event handlers, template hooks and calls from other modules before changing a callback.

## Styles And Source Provenance

The inventory document links `utilities.css`, `shared.css`, `components.css`, `dialogs.css`, the initial Dashboard stylesheet, `themes.css` and `uk-date-controls.css`. Font Awesome 6.4.0 and Inter are external presentation requests. Sign In uses its own local sign-in styles and theme handling. The local QRCode script generates authenticator QR codes without an external QR service. See [Dependencies](Dependencies.md) for licences and version evidence.

The loader retrieves section styles and appends Lifecycle additions to Dashboard, Settings, Device Details and Device Management; it also appends Email Template settings styles. Equipment, Suppliers and Service Desk styles are mounted globally. Staff and Departments combine Users and Staff styles; IT Assets adds Stock; Suppliers combines inventory-table, Staff and Stock styles; Purchasing uses the Dashboard page stylesheet. Both also receive the globally loaded Supplier rules. Service Desk queue uses Device Inventory styling. These combinations and cascade order matter when assessing apparently duplicated rules.

In v2.3.0, shared application styles provide component defaults and theme tokens; `themes.css` supplies consolidated Light and Dark Mode overrides. Reuse shared form fields, headings, tabs, feedback and status treatments rather than copying section rules. Section styles still own specialised layouts such as rack elevations. Sign In retains its separate `sign-in-controls.css` treatment. See [Testing And Maintenance](../standards/Testing-and-Maintenance.md#rendered-accessibility-checks) for the contrast method and verification boundary.

[design-sources.json](../../interface/design-sources.json) records twelve approved source designs, their revision and original CSS/HTML digests, template files and entry functions. The original source revision is `c26db4a56bbc30f95b56201e81a7a76d13c6037b`. This provenance is not a claim that every current stylesheet is byte-identical: approved integration, theme, form, tab and Rack amendments exist. The manifest's My Account entry still names `nextHydrateAccount`; the current runtime binding is `hydrateAccount` in `application.js`. Treat that field as a provenance-era identifier, not a verified current definition. Generated Tailwind utility CSS and third-party code are separate from first-party components. Historical designs remain in Git history rather than a live `future-design` application.

<a id="unreleased-v221-rack-stylesheet-amendment"></a>

### v2.2.1 Rack Stylesheet Amendment

Current Rack CSS includes the approved rail background/border/hover changes and accessory-removal theme/focus rules. [Steve’s decision](https://github.com/Caffoot/Caffoot-Lite/pull/527#issuecomment-7342915044) identifies which Rack styles changed. The manifest still identifies the original design, rather than silently replacing its provenance with the amended stylesheet.

## Navigation, Dialogues And Feedback

`renderSectionTabIcon`, `revealSectionTab` and `revealActiveSectionTabs` share tab icons and horizontal reveal. Focusing a tab scrolls its navigation row, not the page. Main tab/content spacing is 16px; Audit Trail and Rack Overview keep their shared metrics after the secondary navigation.

`applyAllowedControls` and `isBlockedAction` control offered actions using current session rights. Read-only users can still see equipment in racks, but cannot drag it or edit its placement. These browser checks are presentation only: each server operation rechecks its own rights.

Existing modal open/close helpers are configured into feature modules. The shared form snapshot compares user-entered values, including selected files where applicable, against the initial draft. Domain forms retain their own draft, pending and discard responsibilities. Stock navigation checks the current form, including return and correction forms. Service Desk keeps an authorised update draft when switching tabs within a ticket. Dismissing a dialogue does not submit a separate account, ticket or stock operation. Account workspace closure uses `userProfileChanged` and `requestUserWorkspaceClose`; `closeUserWorkspace` is its unconditional internal path. Updating account security or roles retains the personal draft and original revision. Role layers and feature dialogues preserve their established focus and Escape handling. A generic modal close is not interchangeable with every domain's reviewed cancellation.

`showNotification` and `showToast` display notifications. Field and group errors belong beside the relevant controls, not in an additional notification. In [loader.js](../../interface/loader.js), `associateValidationError` marks a control invalid and adds the message to its accessible description without dropping its existing guidance. It returns a cleanup function that removes the added association and restores the previous state. [themes.css](../../interface/styles/themes.css) supplies the shared error text and invalid-field styling for forms that use it, independently of keyboard focus. The form still decides where to place the message, where to move focus and when the error has been corrected or revalidated. The server still decides whether a record can be saved.

See [Shared Form Validation](Function-and-Code-Reference.md#shared-form-validation--v233) for the form-specific responsibilities.

A successful queue admission, request or local calculation must not be labelled external delivery or persistence unless that operation establishes it.

## Date Controls And Browser-Only State

[uk-date-controls.js](../../interface/uk-date-controls.js) enhances native date inputs using a MutationObserver. Visible text uses DD/MM/YYYY while the original input's ID, name, type and ISO value remain available to existing form and server code. It validates real calendar dates and min/max, retains invalid typed values, mirrors disabled/read-only state, and provides keyboard calendar navigation and focus restoration. Its `window.caffootUkDates` interface exposes conversion, sync, validation and focus helpers.

The picker uses UTC arithmetic for date-only movement, but its Today default uses the browser's local calendar date. Lifecycle server calculations use UTC dates; Service Desk reporting uses persisted installation time zone rules. These have different responsibilities. Audit Trail shows event times in UTC as `DD/MM/YYYY HH:MM:SS`. The browser changes only the display. Stored timestamps and the authorised JSON export keep their original values.

Search/filter/sort controls, unsaved form values, catalogue suggestions, tab scroll positions, navigation and PDF downloads can operate entirely in the browser over authorised data. They do not write SQLite simply because the screen redraws. Settings, inventory and domain writes require their explicit API operation.

Published v2.2.2 defers the Lifecycle **Clear Filters** refresh with `setTimeout(..., 0)`. The [historical Chromium Dashboard journey](https://github.com/Caffoot/Caffoot-Lite/actions/runs/47194847145) verifies that scoped correction, not broader browser acceptance.

## Device And Rack Compatibility Controls

The five-tab Device editor retains type-specific hardware, custom OS/platform versions, installed software/services, subnet/VLAN, Rack/shelf creation and Notes tools within the existing cards. Host product/version refresh runs in its ordered change handler. Historical stored software flags and unknown catalogue metadata are preserved; new offered choices need not become a backend whitelist. Software and service names allow 100 browser-counted characters, while unchanged historical names remain compatible.

Rack dimension readers accept valid modern/legacy saved fields. Missing/invalid saved dimensions show Not Recorded; only a new Rack gets defaults. Shelf associations use stable shelf IDs and do not copy shelf U allocation into the Device. Vertical drops reuse `renderRackViewPreservingScrollPosition`.

Both **Download PDF** buttons call `printRackElevation` in [application.js](../../interface/application.js). It prepares both faces and their side rails for `downloadRack` in [topology-exports.js](../../interface/topology-exports.js). The browser downloads the PDF directly. Open the saved file in a PDF reader to print it. The old `/inventory?rack-print=same-tab` address still opens inventory. It no longer selects a printing method.

## Static Test References

[Template integrity tests](../../tests/release/test_template_integrity.py) check named templates, their includes and the existing call forms in all interface JavaScript files. At the #658 correction, 297 distinct literal targets, two alternative catalogue targets, four Users Overview icons and one included Device Inventory page account for all 304 named templates; no missing target was found. The checks resolve these known references, not arbitrary JavaScript expressions or runtime reachability. An uncovered definition is not evidence that it can be deleted. Feature `.cjs` files under [tests](../../tests/) contain UI scenarios; the existing workflow selects full Chromium groups and a smaller Firefox group set, with a separate WebKit job for the retained native-select checks. Browser fixtures abort external fonts/CDN requests, so those checks cannot establish external presentation delivery. No test result, screenshot acceptance, screen-reader acceptance or native Safari acceptance follows from this static reference.
