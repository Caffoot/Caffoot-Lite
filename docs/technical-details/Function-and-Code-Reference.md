# Function And Code Reference

<a id="unreleased-v221-sign-in-throttling-feedback"></a>

## v2.2.1 Sign-In Throttling Feedback

[`LoginThrottle.remaining_seconds`](../../backend/login_throttle.py) reads rolling failure timestamps under the existing lock; `allowed` shares this calculation. [`sign_in_throttle_feedback`](../../backend/request_auth.py) converts the wait to rounded-up minutes and structured neutral feedback. [`server.py`](../../backend/server.py) uses it for normal login and required enrolment, preserving HTTP 401 and existing audit/notification paths. [`sign-in.js`](../../interface/sign-in.js) renders the approved heading and server message in the existing alert. See [authentication boundaries](Authentication-and-Permissions.md#unreleased-v221-sign-in-feedback) and [user guidance](../how-tos/features-and-instructions/v2.2.1/Sign-In-Throttling.md).

Stock reporting uses `backend/stock_reporting.py:read_stock_report`, `backend/schema.py:migrate_it_staff_stock_default` and the Overview rendering/filter functions in `interface/stock-intake.js`. See the [dashboard contract and upgrade boundary](IT-Assets-Dashboard.md) and [actual verification limits](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-handovers/evidence/stock-dashboard/Report.md).

Stock registration uses [`device_stock.py`](../../backend/device_stock.py) for atomic stock
registration and separate canonical reissue, and
[`device_storage.py`](../../backend/device_storage.py) for optional storage
validation. `create_device_in_transaction` reuses the normal writer without a
nested commit; direct creation retains its own wrapper. Existing stock journal
and assignment protections remain. See [the source/transaction mapping](Device-Stock-Registration-and-Reissue.md).


## In Simple Terms

This page tells you where to look. Search for a function's exact name, then read the source and its callers before changing anything. Line numbers change, so this guide uses file paths and searchable identifiers.

For the retained source-pinned list of named declarations, owning bridge methods and selected maintenance helpers at its recorded revision, see the [Function Index](Function-Index.md). It complements this short maintainer reference; the index contains no reference counts or example-call-site report and is not a runtime call graph.

## Entry Points

| Source | Search terms | Responsibility |
| --- | --- | --- |
| [`backend/server.py`](../../backend/server.py) | `Handler.do_GET`, `Handler.do_POST`, `Handler.handle_import`, `main` | HTTPS entry point and request routing |
| [`backend/history_permissions.py`](../../backend/history_permissions.py) | `visible_change_history`, `visible_subnet_batch_reason` | Both inventory history responses; essential administrator events independent of optional features, with hidden-inventory filtering and existing association redaction; see [administrator audit history](Authentication-and-Permissions.md#administrator-audit-history) |
| [`backend/service_desk.py`](../../backend/service_desk.py) | `read_ticket_list`, `read_ticket_attachment`, `save_ticket_request` | Transactional ticket storage and employee/IT projections |
| [`backend/service_desk_attachments.py`](../../backend/service_desk_attachments.py) | `validate_ticket_attachments`, `insert_ticket_attachments` | File format validation and transaction-bound retained quota |
| [`interface/service-desk.js`](../../interface/service-desk.js) | `hydrateTicketQueue`, `hydrateTicketReporting`, `hydrateServiceDeskSettings` | Employee and technician queues, shared ticket details, activity dashboard and administrator calendar and categories |
| [`backend/service_desk_access.py`](../../backend/service_desk_access.py) | `ticket_scope_filter`, `ticket_equipment_for_creation`, `employee_ticket_equipment` | Effective permissions, current custody and the assignment privacy boundary |
| [`backend/service_desk_schema.py`](../../backend/service_desk_schema.py) | `migrate_service_desk`, `migrate_ticket_software`, `migrate_service_desk_reporting` | Ticket records and relationships (schema 25), affected software (26), and effective-dated configuration and reporting preferences (27). [Service Desk Foundation](Service-Desk-Foundation.md) |
| [`backend/service_desk_calendar.py`](../../backend/service_desk_calendar.py) | `activate_deployment_timezone`, `eligible_working_time`, `measure_resolution_attempt` | Effective calendar and timezone rules, elapsed eligible working time and closure measurements |
| [`backend/service_desk_settings.py`](../../backend/service_desk_settings.py) | `read_service_desk_settings`, `save_service_desk_settings` | Verified administrator access, validation, atomic calendar and category updates, and audit |
| [`backend/service_desk_reporting.py`](../../backend/service_desk_reporting.py) | `read_service_desk_report`, `save_report_period` | Permission-scoped event reports, technician attribution and per-account date preferences |
| [`backend/ticket_software.py`](../../backend/ticket_software.py) | `ticket_software_choices` | Installed application choices for a currently authorised Laptop or Desktop |
| [`backend/email_templates.py`](../../backend/email_templates.py) | `read_email_templates`, `mutate_email_templates`, `sample_email`, `render_account_email` | Schema 28 stores each template’s draft and publication, plus one shared branding record and managed logo. The app reads published wording for eligible account mail. |
| [`backend/email_template_catalogue.py`](../../backend/email_template_catalogue.py) and [`backend/email_rendering.py`](../../backend/email_rendering.py) | `TEMPLATES`, `account_security_text`, `validate_email_wording`, `render_email` | Template-specific variables, protected security details, allowed formatting and shared HTML/text rendering |
| [`backend/email_logo.py`](../../backend/email_logo.py) and [`backend/smtp_settings.py`](../../backend/smtp_settings.py) | `validate_logo`, `deliver_email` | Content-checked PNG/JPEG with bounded size and dimensions, configured SMTP sender and inline MIME logo |
| [`interface/email-templates.js`](../../interface/email-templates.js) | `hydrateEmailTemplates`, `mountEmailEditor` | Design 04 editor, fictional preview and shared branding within Settings & Data. [Administrator guide](../how-tos/features-and-instructions/v2.2/Email-Templates-and-Company-Branding.md) |
| [`backend/schema.py`](../../backend/schema.py) | `SCHEMA_VERSION`, `initialise_database` | SQLite definitions and migrations |
| [`backend/device_handovers.py`](../../backend/device_handovers.py) | `device_handover_context`, `reassign_device` | Atomic prepared direct reassignment, Devices-only operation and registered custody without a receipt; see [the approved sequence](Direct-Handover-Decision.md) |
| [`backend/handover_schema.py`](../../backend/handover_schema.py) | `migrate_device_handovers`, `validate_device_handovers` | Schema 19 audited canonical closure/successor links and narrowly guarded stock custody |
| [`backend/equipment_associations.py`](../../backend/equipment_associations.py) | `migrate_equipment_associations`, `validate_equipment_associations`, `read_equipment_associations`, `add_associated_equipment`, `has_outstanding_associated_equipment` | Schema 18 explicit links, protected history, atomic association and unresolved-accessory checks across all holder history; see [Associated Equipment](Associated-Equipment.md) |
| [`backend/assignment_closure.py`](../../backend/assignment_closure.py) | `migrate_assignment_closure`, `validate_assignment_closure` | Schema 17 one-way closure linked to a permanent stock fact and audit; see [Stock Circulation](IT-Assets-Issue-Return-and-Write-Off.md) |
| [`backend/stock_circulation.py`](../../backend/stock_circulation.py) | `issue_stock`, `issue_stock_in_transaction`, `return_stock`, `prepare_stock`, `write_off_stock` | Atomic circulation, shared transaction-aware issue, original issue references, canonical Device history and permission-safe projections; see [Stock Circulation](IT-Assets-Issue-Return-and-Write-Off.md) |
| [`backend/stock_intake.py`](../../backend/stock_intake.py) | `receive_stock`, `update_stock_readiness`, `read_stock` | Protected, atomic receipt/readiness records and stock/history projections; see [Stock Intake](IT-Assets-Stock-Intake.md) |
| [`backend/stock_corrections.py`](../../backend/stock_corrections.py) | `stock_correction_context`, `replay_corrected_stock`, `preview_stock_correction`, `save_stock_correction` | Read-only correction preview, chronological safeguards and atomic append-only quantity corrections; see [Correct Movement](IT-Assets-Correct-Movement.md) |
| [`interface/stock-intake.js`](../../interface/stock-intake.js) | `renderStock`, `hydrateStock`, `showStockIssueConfirmation`, `editStockIssue`, `stockReturnCorrectionEntry`, `restoreStockReturn`, `closeStockCorrection` | Existing-style stock views, final Issue Equipment confirmation retaining the original form, and retained Return Equipment form across the shared correction workflow |
| [`backend/stock_schema.py`](../../backend/stock_schema.py) | `migrate_it_asset_stock`, `validate_it_asset_stock` | Empty stock foundation, retained feature choices and permanent-history guards; see [IT Assets Foundation](IT-Assets-Foundation.md) |
| [`backend/inventory.py`](../../backend/inventory.py) | `reconstruct_inventory`, `stage_inventory`, `inspect_export` | Source-shaped inventory, import storage, export format |
| [`interface/application.js`](../../interface/application.js) | `renderDevicesHTML`, `renderRackHubV13`, `refreshCentralInventory`, `postInventory`, `applyAllowedControls` | Inventory calculations, actions and server integration; HTML lives in `interface/screens/` |
| [`interface/staff-directory.js`](../../interface/staff-directory.js) | `renderDepartmentDetails`, `loadDepartmentDetails`, `selectDepartmentTab` | Department tabs using existing protected records, independent access and original Staff navigation |
| [`interface/sign-in.js`](../../interface/sign-in.js) and [`setup.html`](../../setup.html) | `/api/setup`, `/api/login` | Account setup and sign-in |

Presentation corrections use `renderDeviceCategoryCatalogue`, `renderCatalogueRecord` and `renderCatalogueButton` for approved catalogue fragments, and `revealActiveSectionTabs` for narrow section navigation. Existing catalogue saves and permissions remain in their original handlers.

See [Modular Interface](Modular-Interface.md) for the Issue #282 presentation modules, pinned sources and private acceptance boundaries.

The Issue #309 tab icons use `renderSectionTabIcon`. `revealSectionTab` scrolls a navigation row horizontally to show a focused or selected tab, and `revealActiveSectionTabs` retains the existing selected-tab behaviour after rendering or resizing. The shared 16px content entrance and icon styling live in `interface/styles/components.css`; Audit Trail's single totals block follows its tabs in `interface/screens/audit-trail.html`.

## Connected v2.2 Domains

The infrastructure writers below are one part of the application. Follow these modules for the connected people, purchasing and support workflows; the server still checks each operation independently.

| Source | Responsibility |
| --- | --- |
| [`suppliers.py`](../../backend/suppliers.py), [`supplier_schema.py`](../../backend/supplier_schema.py), [`supplier_issue_schema.py`](../../backend/supplier_issue_schema.py) | Supplier directory, contacts/locations/notes, Issue updates and Purchasing reporting; `save_supplier_operation` dispatches authorised writes. |
| [`equipment_suppliers.py`](../../backend/equipment_suppliers.py), [`equipment_supplier_schema.py`](../../backend/equipment_supplier_schema.py) | Explicit Device/receipt Supplier associations, original-supply reporting and retained history. |
| [`equipment_lifecycle.py`](../../backend/equipment_lifecycle.py), [`equipment_lifecycle_schema.py`](../../backend/equipment_lifecycle_schema.py) | Per-Device lifecycle dates, lifespans, warnings and first-service capture. |
| [`shared_devices.py`](../../backend/shared_devices.py), [`shared_device_schema.py`](../../backend/shared_device_schema.py) | Equal Department links within one physical Device custody period and current employee audience. |
| [`staff_employment.py`](../../backend/staff_employment.py), [`staff_identity.py`](../../backend/staff_identity.py) | Linked employment/login eligibility, offboarding reconciliation and shared Staff/account identity safeguards. |
| [`service_desk_reads.py`](../../backend/service_desk_reads.py) | Per-account unread counts and acknowledgement of an authorised loaded conversation. |
| [`service_desk_email.py`](../../backend/service_desk_email.py) | Notification events and recipient rechecks, separate from template wording and SMTP delivery. |

## Inventory Writers And Validators

| File | Search terms |
| --- | --- |
| [`device_saves.py`](../../backend/device_saves.py) | `save_reserved_device`, `create_device`, `delete_reserved_device` |
| [`ipam_saves.py`](../../backend/ipam_saves.py) | `change_independent_allocation`, `change_bulk_allocations` |
| [`collection_saves.py`](../../backend/collection_saves.py) | `change_inventory_record`, `change_ipam_subnet_and_vlan_records`, `delete_subnet_with_dependencies` |
| [`device_catalogue.py`](../../backend/device_catalogue.py) | `change_device_catalogue` |
| [`settings_saves.py`](../../backend/settings_saves.py) | `save_inventory_setting` |
| [`reset_inventory.py`](../../backend/reset_inventory.py) | `reset_inventory` |
| [`ipam_repair.py`](../../backend/ipam_repair.py) | `apply_ipam_repairs` |
| [`application_integrity.py`](../../backend/application_integrity.py) | `validate_detached_application_state` |
| [`rack_validation.py`](../../backend/rack_validation.py) | `find_rack_import_conflicts` |

## Organisation Feature Settings

[`feature_settings.py`](../../backend/feature_settings.py) provides `read_feature_settings` and `save_feature_setting`; `Handler.handle_feature_settings` serves the administrator API. Schema 13 stores durable choices separately from inventory settings. See [Optional Features](Optional-Features.md) for defaults, validation, audit, effective access and interface behaviour. `permissions.feature_enabled` combines with role-based access control (RBAC) in `can_access`; `inventory_projection.project_inventory_response` filters response copies without changing saved records.

## Optional Device Addresses

`device_addresses.py` prepares and validates the explicit basic-address marker. `application_integrity.validate_live_application_state` permits only that bounded exemption; `validate_detached_application_state` retains strict legacy import validation by default. `ipam_linking.link_device_to_ipam` owns the explicit atomic Device/IPAM association. See [Optional Features](Optional-Features.md#optional-device-addresses-and-explicit-linking) for the data and API contract.

## Optional Feature Interface And Rack Preservation

`device_rack_fields.prepare_device_rack_fields` merges omitted protected placement/Location values while Racks is off and rejects explicit changes. `inventory_projection.count_basic_ips_outside_subnets` feeds the doubly authorised snapshot statistic. `hydrateOptionalFeatureSettings`, `openDeviceIpamLink` and `cancelDeviceIpamLink` connect the approved additions to the existing secured operations and component styles.

## Accounts And Editing

`staff_directory.py` provides protected Staff/Department reads and saves.
`_staff_revision` identifies saved Staff values and their last Staff audit event;
`save_staff_member` rejects stale revisions inside its existing write transaction.
`showStaffConflict` keeps form entries visible and `refreshStaffRecord` loads current
values only after the user agrees to replace unsaved entries.
`permissions.create_user_in_transaction` shares the existing account writer with
combined Staff/login creation. `staff_identity.link_account_staff` runs within
account creation, setup and combined transactions without committing.
`profiles.reconcile_saved_staff_profiles` fills safe blanks at start-up on schema
29. Staff and My Account saves share `write_personal_details` for the account
email security rules. `renderUserWorkspace` mounts the existing account dialogue
over Staff Details. Reusable role definitions remain in Permissions.
[Staff Directory APIs](Staff-Directory-APIs.md)

`schema.py:migrate_staff_directory` adds schema 14 under the existing upgrade
transaction. It copies compatible saved account details once without changing
account security or existing records. `role_policy.SECTIONS` recognises Staff
Members, Departments and IT Assets; `permissions.can_replace_inventory` explicitly
retains Devices/IPAM/Racks Edit requirements. See
[Staff Directory Foundation](Staff-Directory-Foundation.md) for link and feature rules.

During migration, `schema.py:migrate_role_permissions` and `verify_role_migration` introduce and check schema 11 within the existing upgrade transaction. `role_policy.py:assign_staff_member` is shared by first-administrator setup and ordinary account creation. `evaluate_role_policy` combines enabled role grants and individual overrides, and `AccountRolePolicy.allows` applies account, section and MFA safeguards. Authentication, sessions, recovery and the Users response use the same evaluator. See [Shared Roles And Account Permissions](Role-Permissions.md) for development boundaries and rollback requirements.

| File | Search terms |
| --- | --- |
| [`accounts.py`](../../backend/accounts.py) | `bootstrap_first_admin`, `confirm_admin_mfa` |
| [`authentication.py`](../../backend/authentication.py) | `verify_active_password`, `authenticate`, `MFAEnrolmentRequired` |
| [`mfa.py`](../../backend/mfa.py) | `new_secret`, `provisioning_uri`, `verify_code` |
| [`sessions.py`](../../backend/sessions.py) | `login_session`, `session_account`, `revoke_account_sessions` |
| [`request_auth.py`](../../backend/request_auth.py) | `authorised_mutation`, `authorised_inventory_import` |
| [`roles.py`](../../backend/roles.py) | `preview_role_change`, `confirm_role_change`, `account_access_details`, `role_catalogue` |
| [`permissions.py`](../../backend/permissions.py) | `can_access`, `set_permission`, `can_replace_inventory` |
| [`account_security.py`](../../backend/account_security.py) | `change_own_password`, `begin_mfa_enrolment`, `start_required_mfa_enrolment`, `confirm_required_mfa_enrolment`, `remove_own_mfa` |
| [`account_email.py`](../../backend/account_email.py) | `issue_email_proof`, `confirm_email_proof`, `notify_security_change` |
| [`recover_admin.py`](../../backend/recover_admin.py) | `recover_sole_administrator` (local host command only) |
| [`http_security.py`](../../backend/http_security.py) | `session_cookie`, `require_same_origin` |
| [`tls.py`](../../backend/tls.py) | `ensure_certificate` |

## Migration Path

Start in [`import_drafts.py`](../../backend/import_drafts.py) (`ImportDrafts.begin` and `confirm`), follow [`import_review.py`](../../backend/import_review.py) (`prepare_published_export_review`) and [`import_service.py`](../../backend/import_service.py) (`preview_published_export` and `replace_from_published_export`). Existing conditional corrections are in [`access_point_review.py`](../../backend/access_point_review.py) and [`legacy_mounting.py`](../../backend/legacy_mounting.py).

Published inventory behaviour comes from [tagged v1.3.3 source](https://github.com/Caffoot/Caffoot-Lite/blob/v1.3.3/app/caffoot-lite.html), including `createInventoryBackup`, `validateBackupVersion` and `normaliseImportedBackupAndPlanLegacyMountRepairs`. For declarations and search locations in the v2.2 application, use the [Function Index](Function-Index.md). Older source investigations remain in the [historical Git snapshot](https://github.com/Caffoot/Caffoot-Lite/tree/049262f196be494074f698a72f377153f202171b/docs/required-only), not as new specifications.

See [coding conventions](../standards/Coding-and-Naming-Conventions.md) and [tests](../standards/Testing-and-Maintenance.md).

Rack printing uses `printRackElevation` for the existing document and default separate print view. `printRackElevationInFrame` is the explicitly selected same-tab trial. `readRackDimension` and `formatRackDimension` read saved modern/legacy dimensions without inventing values; `rackPhysicalDetails` supplies defaults only for a new rack. See the Issue #306 section of [Modular Interface](Modular-Interface.md) for the trial and acceptance gate.

The approved owner follow-up uses `updateRackDragPointerLabel` and `clearRackDragPointerLabel` with the pinned preview styles. Vertical drops reuse `renderRackViewPreservingScrollPosition`; placement validation and persistence are unchanged. `initialiseAccountEmailVerification` connects the saved verification badge and guided inline form to the existing proof endpoints. On Sign In, `resetRecoveryFlow` clears secret fields and `showRecoveryFeedback` keeps neutral results visible. The recovery backend remains username-only. See [Account Recovery](../development-guide/Account-Recovery.md).

Email proof helpers now use `email_proof_secret`, `email_attempts_remaining`, `issue_email_proof` and `confirm_email_proof` for account-bound eight-digit challenges. Schema 10 and the approved transition are documented in [Account Recovery](../development-guide/Account-Recovery.md). The exact inventory trial route preserves the default print action and its security boundary.

## Device Editor Amendments

`initialiseDeviceTabs` moves existing controls into the approved form cards, with General hosting, VM visibility and the flexible Notes workspace. `isDeviceEditorHypervisorProduct` filters offered form choices; `renderDeviceEditorRetainedSoftware` explains preserved assignments without removing stored keys. `refreshDeviceEditorHostVersionChoices` retains custom versions alongside existing suggestions. `showDeviceEditorFeedback` and `bindDeviceEditorValidation` reveal editor-local errors and the first relevant field. Other screens retain their existing feedback. The [Issue #327 plan](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-327-Device-Forms-Plan.md) records the owner amendments and preservation rules.

## Rack Shelf Associations

`backend/shelf_associations.py::validate_device_shelf_association` checks the optional stable shelf reference without allocating device U. `backend/collection_saves.py::remove_linked_rack_shelf` checks the reviewed shelf/device revisions and existing reservations, then commits explicit reassignment/retirement, shelf deletion and history together. Existing device save permissions include the new placement field. See the [Issue #331 contract](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-331-Implementation.md).


The editor shelf helpers are `initialiseDeviceShelfFields`, `refreshDeviceShelfFields`, `openRackShelfCreation`/`returnFromRackShelfCreation` and `openRackShelfRemovalReview`. The existing Rack bridge exposes `reviewShelf` and `removeShelf` for the reviewed atomic operation. `getRackShelfLocation` derives the current location without copying U into device records.

## Contextual Device Software

`getDeviceSoftwareContext` uses the device/guest OS or the physical host's dedicated hosting product. `getDeviceSoftwareSuggestions` intersects static platform metadata, type scope and existing hide preferences. `getDeviceSoftwareCatalogueEntries` and `isDeviceSoftwareSelected` supply the separate historical retention path; `renderDeviceEditorRetainedSoftware` renders removable checked exceptions. `refreshDeviceSoftwareSuggestions` captures selections before refreshing choices. `preserveLegacyDeviceSoftwareFlags` retains original top-level storage locations using an unchanged source snapshot. The version map remains an offline suggestion list, with sources/exclusions in [Issue #331 catalogue record](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-331-Catalogue-Sources.md). No backend OS/software whitelist is introduced.


## Device Choice And Location Corrections

`refreshDeviceEditorContext` refreshes type/deployment/purpose-dependent fields; `getRecordedDevicePlatform` distinguishes saved historical values from new choices. `clearDeviceDraftPlatformVersion` clears a replaced product's draft version. `refreshDeviceEditorDropdowns` updates existing searchable captions without sending business-change events. `defaultDeviceLocationFromRack` applies a matching rack area only to an eligible new draft, respecting its manual-override state. These flags belong to the draft, not inventory or SQLite. The existing `safe_device_differences` helper records only the two named OS fields as bounded before/after values. See [Issue #332](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-332-Device-Corrections.md).

The [Issue #333 follow-up](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-333-Private-Acceptance.md) keeps host product/version refresh in one ordered change handler so real keyboard events cannot read the previous product. Physical Rack Mounted forms require Rack; missing/stale rack failures use the existing modal-local feedback and Rack focus. Shelf rules and backend permissions/reservations remain unchanged.

The [Issue #329 implementation](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-329-Subnet-First-IPAM.md) extends the existing subnet transaction with new-record purpose/optional-field validation and a 50-created-network limit. `openMultipleSubnets`, `generateSubnetBatchPreview`, `getSubnetBatchIssues` and `renderSubnetBatchPreview` provide the approved review workflow. `refreshDeviceSubnetSelectionCascade` now selects named networks before displaying a read-only VLAN. `visible_subnet_batch_reason` rebuilds bounded IPAM-only summaries without forwarding free-text history to restricted readers.


The [private #329 corrections](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-329-Private-Corrections.md) add `subnetNameConflicts` for historical-safe browser checks, `formatSubnetValidationMessage` for user-readable hierarchy feedback and `showSubnetFormError` for visible field-linked messages. Generation supports subnet-sized strides and validated editable CIDRs; server mutation checks enforce new/renamed name uniqueness within the existing transaction. Approved optional planning and select presentation do not change stored relationships or native control semantics.

The [planning/capacity follow-up](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Issue-329-Planning-and-Capacity.md) adds `calculateSubnetCapacity` and `updateSubnetCapacityGuidance`, with no stored or automatic prefix change. Browser/server hierarchy helpers allow only strict containment of an independent network by a block. Parent filters still use explicit links. Reviewed block deletion skips independent device/allocation ownership, while all network deletion checks and explicit-child guards remain.


## Role And MFA Interface Integration

`schema.py:migrate_configurable_builtin_roles` applies schema 12 after the
unchanged schema-11 migration, preserves existing role IDs and section levels,
and invalidates sessions/proofs for active accounts newly assigned IT Staff.
`roles.py:_action_targets` distinguishes the immutable Staff Member baseline
from configurable built-ins with protected names/keys and allowed membership,
grant and enabled-state changes. Existing preview/confirmation remains authoritative.
The existing catalogue/editor/membership renderers expose those distinctions;
The account dialogue explains overrides in its Permissions tab, separately from personal details, role membership and Account Controls.

`nextRenderAccount` renders the session's own `assigned_roles` names/enabled
flags, including disabled assignments, separately from `is_admin`.
`isBlockedAction` checks rack actions directly against Racks Edit, including
unassignment and suggested mounting. `applyAllowedControls` preserves vertical
accessory and empty-U representations as non-interactive content for readers
and removes drag affordances without changing stored records or data visibility.

For independent schema-upgrade and complete-directory restoration checks, see
[`test_volume_recovery.py`](../../tests/import-and-recovery/test_volume_recovery.py) and its
[fictional upgrade fixture](../../tests/fixtures/upgrade_inventory.py). These test helpers
are outside the Function Index's documented runtime scope; no runtime function
or declaration location changes in this verification batch. The
[rehearsal guide](https://github.com/Caffoot/Caffoot-Lite/blob/15a8fe8261ff5887eac07efbf05f763f6d7ff390/docs/development-guide/Upgrade-And-Restore-Rehearsal.md) explains the comparison method.

`renderRoleCatalogue`, `renderRoleMemberships` and `accountMfaLabel` display the `/api/users` catalogue and account details without calculating authoritative grants. `previewRoleAction`, `requestRoleChange` and `renderRoleImpact` connect the server's preview/confirmation responses, including stale proofs. `openRoleEditor`, `openRoleLayer` and `closeRoleLayer` keep the new dialogs within existing Users conventions and contain keyboard focus. `roleNotificationMessage` describes queue state rather than delivery. Existing `nextRenderUsers`, `loadCentralUsers` and account-management handlers retain profile/lifecycle functionality.

`renderAccountMfaPanel` adds the eligible removal form to the existing My Account Security tab. The startup path uses the session's `mfa_removal_eligible` and `can_enter_inventory` flags; Staff-only `/account` skips inventory-state loading. `interface/sign-in.js:clearRequiredMfaDisplay` clears displayed required-enrolment material on completion, cancellation and page exit. Ordinary pre-login enrolment uses `/api/login/mfa/*`, never first-admin setup routes. See the [role guide](Role-Permissions.md#users-and-my-account-interface) for the approved entry route and boundaries.

## Raspberry Pi Acceptance Corrections

`filterDashboardReadAccess` removes Dashboard cards, counts, report sections and actions whose required collections are inaccessible. Dashboard calls `validateApplicationState` with its effective Read scope; other validation callers retain complete-state checks. `showNotification` paints the existing shared notification, while `showToast`, `showDeviceEditorFeedback` and `showSubnetFormError` retain their inline/focus responsibilities. `defaultDeviceLocationFromRack` accepts explicit selection intent for the approved Edit default. See [acceptance corrections](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-guide/Pi-Acceptance-Corrections.md).

## Device Assignments

<a id="device-assignments-unreleased"></a>

`schema.py:migrate_device_assignments` adds schema 15 without inferring stock,
readiness or existing holders. `device_assignments.py:assign_devices` validates
an initial allocation in one write transaction, including the live session,
effective Devices Edit permission, recipient eligibility, Device revisions and
edit reservations. `read_assignments` supplies one shared history for authorised
IT views. `assignment_recipients` offers only eligible names and identifiers;
it does not grant directory access. `my_equipment` resolves the account's own
Staff link and current Department on the server and returns employee-safe fields.
`assignment_device_choices` applies its offset and limit after the shared
eligibility check, so other Device types cannot hide eligible search results.
See [Device Assignments](Device-Assignments.md) for API and workflow boundaries.

`device_saves.py:_validate_device_identity_change` protects the current type and
physical/virtual identity during ordinary reserved saves, using all persisted
assignments and stock-unit links even when IT Assets is disabled. The same check
covers related guest edits. `DeviceIdentityConflict` supplies a fixed, safe HTTP
400 explanation without exposing hidden records. The separate managed catalogue
rename/delete workflow retains its existing behaviour.

`interface/equipment.js` supplies `staffPlaceholder`/`loadStaffEquipment`,
`loadDeviceEquipment`, `renderMyEquipment`/`loadMyEquipment` and the shared
`showAssignmentDialog`/`saveAssignment` operation. The existing application
bridge supplies Devices rights and session CSRF proof; server checks remain
authoritative. `selectDeviceDetailsTab` reuses `revealSectionTab` to keep its
selected tab visible after narrow-screen changes. The existing Staff forms,
Department renderer and My Account controls are preserved.

`interface/staff-directory.js:renderStaffDetails` retains the existing Staff
status action immediately after profile/login content and before the equipment
placeholder. The action's permission, confirmation and handler are unchanged.
See the [consolidated Batch 3.4 review](https://github.com/Caffoot/Caffoot-Lite/blob/2c85fbf44f3cefcc924ad138eee32cc3303bc284/docs/development-handovers/evidence/stage-3-batch-34/Visual-Review.md)
for the original active/inactive administrator and restricted views. Use [Development Status](../development-guide/Development-Status.md) for later acceptance.

## Release Consistency Checks

[`scripts/verify_release.py`](../../scripts/verify_release.py) is a read-only maintenance tool. `check_repository_files` chooses candidate, published or older split-baseline validation for normal PR checks; `check_candidate_files` requires consistent unreleased v2.2 documents, private-image/TZ configuration, installed-version About panels, permanent guide links and an active handover. `check_release_files` is the strict explicit-version publication path. `check_compatibility_files` protects both existing guide directories and historical stack/note pairs. The required workflow calls the same verifier; its existing guide byte-equality checks remain in place.

`publication_notice_scope` records the active publication surfaces and explicit historical exceptions. `check_publication_notices` rejects residual candidate wording, stale current-version claims and mismatched targets; `_check_publication_links` checks local document/image destinations and sections. `_current_section` requires the named current status sections, `_current_paragraph` requires the named current-direction and documentation-policy paragraphs without scanning adjacent dated records, `_heading_anchors` preserves original section addresses, and `_check_required_time_zone` shares the mandatory operator-supplied IANA TZ rule between candidate and final stacks. Compatibility verification also requires the complete archived v2.1 set, matching notices and original anchors at both legacy paths, correct version indexes and persistent root installation archive links.

The release verifier and tests are outside the retained application [Function Index](Function-Index.md)'s documented scope. No application functions were added, removed or renamed in this transition. See the [release checklist](../standards/Security-Fixes-and-Releases.md#mandatory-publication-notice-link-and-version-scan) for the precise scan scope, exceptions and remaining publication conditions.

<a id="unreleased-v221-account-dialogue"></a>

## v2.2.1 Account Dialogue

In [`interface/application.js`](../../interface/application.js), `userProfileChanged` detects editable personal drafts, `requestUserWorkspaceClose` confirms discarding, and `saveUserWorkspace` validates and commits through the existing profile route before closing. `updateUserWorkspace` retains draft values, original revision and comparison values across independent account operations. `closeUserWorkspace` is the unconditional internal closure path. The existing `tests/native-acceptance-corrections.cjs` supports `CAFFOOT_CORRECTIONS_ONLY_PERSONAL=1` for the focused real HTTPS/SQLite browser checks; `tests/users-and-permissions/user-roles.cjs` continues to exercise independent account and role operations.
