# Caffoot Lite — Function Index

## Scope And How To Read This Reference

The [published v2.2.1 image](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1) is the release baseline (database schema 32). The saved analysis used [`15a8fe8`](https://github.com/Caffoot/Caffoot-Lite/tree/15a8fe8261ff5887eac07efbf05f763f6d7ff390) and [`30d1122`](https://github.com/Caffoot/Caffoot-Lite/tree/30d1122a378c22fbfa11207ca1e13e9754bd7dd5). [PR #531](https://github.com/Caffoot/Caffoot-Lite/pull/531) merged at [`f5696f0`](https://github.com/Caffoot/Caffoot-Lite/commit/f5696f08896ab2d972bfb370adb1ef2b2898074a); the updated backend source locations and TLS methods were recorded against [`ff1808a`](https://github.com/Caffoot/Caffoot-Lite/tree/ff1808ae859838d4a71f359d8d712bd738255652). Relative source links follow the checkout being viewed. For recorded maintenance line locations, consult the pinned merge revision rather than assuming they match later work. The affected host-deletion and Rack locations were refreshed against draft [`25eb478`](https://github.com/Caffoot/Caffoot-Lite/tree/25eb4780ad7162659d832915146984fb0bb49443); the index does not establish exhaustive caller resolution or runtime verification. Earlier versions are mentioned only for retained compatibility or exact source identifiers.

The #521 entries for `escapeHtml`, `unique_request_fields`, their aliases and existing hooks were checked against [v2.3.0 source checkpoint `0df8f83`](https://github.com/Caffoot/Caffoot-Lite/commit/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8). Those entries use pinned definition links. This is a focused refresh, not a re-index of all v2.3.0 code; remaining locations and caller annotations still describe the recorded checkpoints above.

The saved baseline covered **604 Python and 3,077 JavaScript definitions in 100 runtime files**, including nested functions and callbacks. HTML event entry points are separate. Third-party QRCode.js, generated CSS, tests, website/build tooling and historical applications are excluded.

Each entry links to its definition (line:column). Purpose is retained where the saved analysis gives a specific description; a missing description is not a claim about behaviour. “Called from” gives recorded direct caller locations; L means the same module. “Supplied to” identifies callback registration; “Other refs” are references that may be indirect. Multiple locations are comma-separated. These are static observations, not runtime coverage. A source location may contain more than one callback; the column distinguishes definitions. Follow the linked source for exact signatures, return values and dependencies.

For functional journeys and security/transaction boundaries, see the [Function and Code Reference](Function-and-Code-Reference.md), [Database](Database.md) and [Authentication and Permissions](Authentication-and-Permissions.md). The [original detailed analysis](https://github.com/Caffoot/Caffoot-Lite/blob/5adabce99e6d652196dce88ee2ed963f7dc2a99e/docs/technical-details/Function-Index.md) is retained in Git history. No application or tests were executed to condense this index; caller resolution and semantic accuracy have not been independently established by this condensation.

## Runtime Modules

| Source | Indexed definitions |
| --- | ---: |
| [backend/access_point_review.py](../../backend/access_point_review.py) | 2 |
| [backend/account_email.py](../../backend/account_email.py) | 13 |
| [backend/account_security.py](../../backend/account_security.py) | 8 |
| [backend/accounts.py](../../backend/accounts.py) | 4 |
| [backend/application_integrity.py](../../backend/application_integrity.py) | 2 |
| [backend/assignment_closure.py](../../backend/assignment_closure.py) | 4 |
| [backend/audit_events.py](../../backend/audit_events.py) | 6 |
| [backend/authentication.py](../../backend/authentication.py) | 2 |
| [backend/collection_saves.py](../../backend/collection_saves.py) | 5 |
| [backend/deployment_settings.py](../../backend/deployment_settings.py) | 1 |
| [backend/device_addresses.py](../../backend/device_addresses.py) | 3 |
| [backend/device_assignments.py](../../backend/device_assignments.py) | 9 |
| [backend/device_catalogue.py](../../backend/device_catalogue.py) | 1 |
| [backend/device_handovers.py](../../backend/device_handovers.py) | 4 |
| [backend/device_rack_fields.py](../../backend/device_rack_fields.py) | 1 |
| [backend/device_saves.py](../../backend/device_saves.py) | 9 |
| [backend/device_stock.py](../../backend/device_stock.py) | 8 |
| [backend/device_storage.py](../../backend/device_storage.py) | 3 |
| [backend/email_logo.py](../../backend/email_logo.py) | 2 |
| [backend/email_rendering.py](../../backend/email_rendering.py) | 13 |
| [backend/email_template_catalogue.py](../../backend/email_template_catalogue.py) | 1 |
| [backend/email_templates.py](../../backend/email_templates.py) | 14 |
| [backend/equipment_associations.py](../../backend/equipment_associations.py) | 9 |
| [backend/equipment_lifecycle.py](../../backend/equipment_lifecycle.py) | 17 |
| [backend/equipment_lifecycle_schema.py](../../backend/equipment_lifecycle_schema.py) | 2 |
| [backend/equipment_supplier_schema.py](../../backend/equipment_supplier_schema.py) | 1 |
| [backend/equipment_suppliers.py](../../backend/equipment_suppliers.py) | 14 |
| [backend/feature_settings.py](../../backend/feature_settings.py) | 3 |
| [backend/handover_schema.py](../../backend/handover_schema.py) | 5 |
| [backend/history_permissions.py](../../backend/history_permissions.py) | 2 |
| [backend/http_security.py](../../backend/http_security.py) | 7 |
| [backend/import_commit.py](../../backend/import_commit.py) | 2 |
| [backend/import_diagnostics.py](../../backend/import_diagnostics.py) | 1 |
| [backend/import_drafts.py](../../backend/import_drafts.py) | 8 |
| [backend/import_review.py](../../backend/import_review.py) | 4 |
| [backend/import_service.py](../../backend/import_service.py) | 3 |
| [backend/inventory.py](../../backend/inventory.py) | 14 |
| [backend/inventory_projection.py](../../backend/inventory_projection.py) | 2 |
| [backend/ipam_linking.py](../../backend/ipam_linking.py) | 2 |
| [backend/ipam_reconciliation.py](../../backend/ipam_reconciliation.py) | 1 |
| [backend/ipam_repair.py](../../backend/ipam_repair.py) | 2 |
| [backend/ipam_saves.py](../../backend/ipam_saves.py) | 2 |
| [backend/ipam_validation.py](../../backend/ipam_validation.py) | 3 |
| [backend/legacy_mounting.py](../../backend/legacy_mounting.py) | 1 |
| [backend/login_throttle.py](../../backend/login_throttle.py) | 8 |
| [backend/mfa.py](../../backend/mfa.py) | 5 |
| [backend/normalisation.py](../../backend/normalisation.py) | 2 |
| [backend/normalisation_addresses.py](../../backend/normalisation_addresses.py) | 1 |
| [backend/normalisation_pipeline.py](../../backend/normalisation_pipeline.py) | 3 |
| [backend/normalisation_validation.py](../../backend/normalisation_validation.py) | 5 |
| [backend/permissions.py](../../backend/permissions.py) | 12 |
| [backend/profiles.py](../../backend/profiles.py) | 14 |
| [backend/rack_validation.py](../../backend/rack_validation.py) | 5 |
| [backend/recover_admin.py](../../backend/recover_admin.py) | 2 |
| [backend/request_auth.py](../../backend/request_auth.py) | 7 |
| [backend/reset_inventory.py](../../backend/reset_inventory.py) | 3 |
| [backend/role_policy.py](../../backend/role_policy.py) | 3 |
| [backend/roles.py](../../backend/roles.py) | 15 |
| [backend/schema.py](../../backend/schema.py) | 8 |
| [backend/server.py](../../backend/server.py) | 24 |
| [backend/service_desk.py](../../backend/service_desk.py) | 21 |
| [backend/service_desk_access.py](../../backend/service_desk_access.py) | 6 |
| [backend/service_desk_attachments.py](../../backend/service_desk_attachments.py) | 8 |
| [backend/service_desk_calendar.py](../../backend/service_desk_calendar.py) | 8 |
| [backend/service_desk_email.py](../../backend/service_desk_email.py) | 7 |
| [backend/service_desk_reads.py](../../backend/service_desk_reads.py) | 8 |
| [backend/service_desk_reporting.py](../../backend/service_desk_reporting.py) | 6 |
| [backend/service_desk_schema.py](../../backend/service_desk_schema.py) | 8 |
| [backend/service_desk_settings.py](../../backend/service_desk_settings.py) | 7 |
| [backend/sessions.py](../../backend/sessions.py) | 11 |
| [backend/settings_saves.py](../../backend/settings_saves.py) | 1 |
| [backend/shared_device_schema.py](../../backend/shared_device_schema.py) | 7 |
| [backend/shared_devices.py](../../backend/shared_devices.py) | 11 |
| [backend/shelf_associations.py](../../backend/shelf_associations.py) | 1 |
| [backend/smtp_settings.py](../../backend/smtp_settings.py) | 14 |
| [backend/staff_directory.py](../../backend/staff_directory.py) | 17 |
| [backend/staff_employment.py](../../backend/staff_employment.py) | 3 |
| [backend/staff_identity.py](../../backend/staff_identity.py) | 6 |
| [backend/stock_circulation.py](../../backend/stock_circulation.py) | 23 |
| [backend/stock_corrections.py](../../backend/stock_corrections.py) | 8 |
| [backend/stock_intake.py](../../backend/stock_intake.py) | 18 |
| [backend/stock_reporting.py](../../backend/stock_reporting.py) | 4 |
| [backend/stock_schema.py](../../backend/stock_schema.py) | 5 |
| [backend/subnet_validation.py](../../backend/subnet_validation.py) | 9 |
| [backend/supplier_issue_schema.py](../../backend/supplier_issue_schema.py) | 1 |
| [backend/supplier_schema.py](../../backend/supplier_schema.py) | 1 |
| [backend/suppliers.py](../../backend/suppliers.py) | 40 |
| [backend/ticket_software.py](../../backend/ticket_software.py) | 4 |
| [backend/tls.py](../../backend/tls.py) | 5 |
| [interface/application.js](../../interface/application.js) | 2046 |
| [interface/email-templates.js](../../interface/email-templates.js) | 71 |
| [interface/equipment.js](../../interface/equipment.js) | 94 |
| [interface/lifecycle.js](../../interface/lifecycle.js) | 44 |
| [interface/loader.js](../../interface/loader.js) | 29 |
| [interface/service-desk.js](../../interface/service-desk.js) | 156 |
| [interface/sign-in.js](../../interface/sign-in.js) | 27 |
| [interface/staff-directory.js](../../interface/staff-directory.js) | 122 |
| [interface/stock-intake.js](../../interface/stock-intake.js) | 217 |
| [interface/suppliers.js](../../interface/suppliers.js) | 219 |
| [interface/uk-date-controls.js](../../interface/uk-date-controls.js) | 44 |

## backend/access_point_review.py

- [find_access_point_mount_conflicts · 19:1](../../backend/access_point_review.py#L19) · Called from backend/import_review.py:54,63
- [apply_access_point_mount_choices · 45:1](../../backend/access_point_review.py#L45) — Apply all explicitly selected published choices, or reject entirely. · Called from backend/import_review.py:72

## backend/account_email.py

- [queue_mail_task · 40:1](../../backend/account_email.py#L40) — Use the shared bounded queue without logging recipients or message content. · Called from L77; backend/service_desk_email.py:17
- [deliver · 45:5](../../backend/account_email.py#L45) · Owner: queue_mail_task@40 · No resolved direct caller · Other refs L55
- [queue_email · 62:1](../../backend/account_email.py#L62) — Queue an account message with the established plain-text security fallback. · Called from L263; backend/server.py:1898
- [send · 64:5](../../backend/account_email.py#L64) · Owner: queue_email@62 · No resolved direct caller · Other refs L77; interface/screens/navigation.html:4; interface/screens/settings.html:108,186
- [email_proof_secret · 80:1](../../backend/account_email.py#L80) — Keep the short-code signing key beside the database, outside SQLite. A private backup must include this file. Never replace a missing key while usable challenges remain: the operator must restore the matching backup. · Called from L140,189
- [_digest · 117:1](../../backend/account_email.py#L117) · Called from L189,157
- [email_attempts_remaining · 126:1](../../backend/account_email.py#L126) — Keep the five-failure budget across resends, peers and server restarts. · Called from L149,184,204
- [issue_email_proof · 135:1](../../backend/account_email.py#L135) — Replace one challenge without resetting its account's failed-attempt budget. · Called from backend/server.py:1889
- [confirm_email_proof · 166:1](../../backend/account_email.py#L166) — Consume one account-bound code atomically; failed guesses are durable. · Called from backend/server.py:1903
- [security_recipients · 233:1](../../backend/account_email.py#L233) — Only verified addresses receive account-security notices. · Called from L283,286; backend/server.py:166,1906,1907,711,712,791
- [notify_security_change · 248:1](../../backend/account_email.py#L248) — Report queue admission only; delivery remains optional and untracked. · Called from L290; backend/server.py:720,791,1834,1908,1293
- [role_change_notifications · 272:1](../../backend/account_email.py#L272) — Attempt existing notices after commit without affecting the saved change. · Called from backend/server.py:1447
- [record_blocked_sign_in · 302:1](../../backend/account_email.py#L302) — Record one blocked-attempt alert per peer/account window, without secrets. · Called from backend/server.py:790

## backend/account_security.py

- [change_own_password · 13:1](../../backend/account_security.py#L13) — Require the current password; update the hash in one transaction. · No resolved direct caller
- [begin_mfa_enrolment · 35:1](../../backend/account_security.py#L35) — Return the current pending secret after checking the signed-in account and password under the write lock. · Called from backend/server.py:1679
- [complete_mfa_enrolment · 59:1](../../backend/account_security.py#L59) — Confirm the pending authenticator once after checking the live session and current code under the write lock. · Called from backend/server.py:1687
- [_pending_mandatory_mfa_account · 78:1](../../backend/account_security.py#L78) — Recheck the password and current setup requirement while writes are locked. · Called from L95,131
- [start_required_mfa_enrolment · 91:1](../../backend/account_security.py#L91) — Return a pending authenticator only after fresh, eligible password proof. · Called from backend/server.py:701
- [_record_mfa_change · 110:1](../../backend/account_security.py#L110) — Record only the enrolment status, then revoke sessions and email proofs. · Called from L71,135,160
- [confirm_required_mfa_enrolment · 127:1](../../backend/account_security.py#L127) — Confirm password and authenticator together; require a fresh normal sign-in. · Called from backend/server.py:708
- [remove_own_mfa · 143:1](../../backend/account_security.py#L143) — Allow an eligible account owner to remove MFA with both current proofs. · Called from backend/server.py:1667

## backend/accounts.py

- [hash_password · 16:1](../../backend/accounts.py#L16) · Called from backend/account_email.py:218; backend/account_security.py:22; L57; backend/permissions.py:250,62; backend/recover_admin.py:19; backend/server.py:1710; backend/sessions.py:147
- [verify_password · 24:1](../../backend/accounts.py#L24) · Called from backend/account_email.py:215; backend/account_security.py:20,45,154; backend/authentication.py:32; backend/server.py:1881,748,1708; backend/sessions.py:144
- [bootstrap_first_admin · 43:1](../../backend/accounts.py#L43) — Create only the first administrator; enrolment remains mandatory. · Called from backend/server.py:737
- [confirm_admin_mfa · 68:1](../../backend/accounts.py#L68) — Activate first-admin MFA only after an authenticator code verifies. · Called from backend/server.py:760

## backend/application_integrity.py

- [validate_detached_application_state · 15:1](../../backend/application_integrity.py#L15) — Keep legacy diagnostics strict; only explicit live callers allow basic IPs. · Called from L120; backend/import_review.py:29,102; backend/reset_inventory.py:99
- [validate_live_application_state · 118:1](../../backend/application_integrity.py#L118) — Validate saved application data while retaining strict legacy import rules. · Called from backend/collection_saves.py:53,197,340,459; backend/device_catalogue.py:139; backend/device_saves.py:332,230,439; backend/ipam_linking.py:68; backend/ipam_repair.py:94; backend/ipam_saves.py:36,100

## backend/assignment_closure.py

- [assignment_schema_objects · 57:1](../../backend/assignment_closure.py#L57) — Read the allocation table and its explicitly named safeguards. · Called from L81,95,105
- [expected_assignment_schema · 63:1](../../backend/assignment_closure.py#L63) — Keep the original migration intact when comparing the approved extension. · Called from L94,105; backend/shared_device_schema.py:98
- [validate_assignment_closure · 84:1](../../backend/assignment_closure.py#L84) — Reject missing or unexpected closure guards without changing records. · Called from L113; backend/handover_schema.py:161,171; backend/schema.py:271
- [migrate_assignment_closure · 101:1](../../backend/assignment_closure.py#L101) — Add the closure reference and retain every original allocation field. · Called from backend/schema.py:268

## backend/audit_events.py

- [_safe_audit_value · 34:1](../../backend/audit_events.py#L34) · Called from L90,91,56,68,129,132
- [safe_device_differences · 46:1](../../backend/audit_events.py#L46) — Bounded, non-sensitive before/after data for updated device fields. · Called from backend/collection_saves.py:455; backend/device_saves.py:132,257
- [safe_inventory_differences · 75:1](../../backend/audit_events.py#L75) — Safe structural before/after details for approved IPAM and Rack changes. Omit fields with unsafe, complex or excessively long values. A record's private notes and arbitrary extra properties are never captured, even for full administrators. · Called from backend/collection_saves.py:476,230,103; backend/ipam_saves.py:112,56
- [attribute_event · 99:1](../../backend/audit_events.py#L99) · Called from L166; backend/collection_saves.py:378,107,252,482; backend/device_catalogue.py:198; backend/device_saves.py:362,466,279; backend/ipam_repair.py:116; backend/ipam_saves.py:60,119; backend/reset_inventory.py:157; backend/settings_saves.py:59
- [audit_subject · 114:1](../../backend/audit_events.py#L114) — Capture only a caller's explicit, bounded event-time subject fields. Identity is not proof that a record survived deletion, import or reset. The original audit label remains unchanged. · Called from L151; backend/collection_saves.py:360,366,363,371,474,454,228,102; backend/device_catalogue.py:181; backend/device_saves.py:354,357,131,453,456,461,256,272; backend/history_permissions.py:182; backend/ipam_repair.py:91; backend/ipam_saves.py:111,55; backend/reset_inventory.py:129,123; backend/settings_saves.py:49; backend/staff_employment.py:41
- [record_actor_event · 137:1](../../backend/audit_events.py#L137) — Append one sanitised, attributable security/account event. Call only inside an already-authorised mutation transaction. Passing safe, explicit field/value details is the caller's responsibility. Never pass passwords, MFA values, tokens or secret-bearing objects. · Called from backend/account_email.py:223; backend/account_security.py:115; backend/device_assignments.py:219; backend/device_catalogue.py:108; backend/device_handovers.py:106; backend/device_stock.py:97,156; backend/email_templates.py:125,100,163; backend/equipment_associations.py:231; backend/equipment_lifecycle.py:240,294,184,193; backend/equipment_suppliers.py:80,124,163; backend/feature_settings.py:62; backend/ipam_linking.py:77,81; backend/permissions.py:72,172,178,257,139,224; backend/profiles.py:123,277,313,181; backend/recover_admin.py:35; backend/roles.py:304; backend/server.py:1718,1742,1752; backend/service_desk_settings.py:125,88; backend/sessions.py:151; backend/shared_devices.py:152; backend/staff_directory.py:327,249,281; backend/staff_employment.py:36; backend/stock_circulation.py:87,93; backend/stock_corrections.py:207; backend/stock_intake.py:453; backend/suppliers.py:228

## backend/authentication.py

- [verify_active_password · 22:1](../../backend/authentication.py#L22) — Check a password without revealing whether an unknown account exists. · Called from backend/account_security.py:80; L43
- [authenticate · 36:1](../../backend/authentication.py#L36) — Return an active account ID only after required credential proofs. Wider Read or Edit access, additional enabled roles and administrators require MFA. Staff Member alone may use a password unless already enrolled. · Called from backend/sessions.py:65 · Other refs interface/screens/settings.html:84

## backend/collection_saves.py

- [change_inventory_record · 20:1](../../backend/collection_saves.py#L20) — Create, update or delete one source-shaped record without replacing other inventory. · Called from backend/server.py:1543
- [change_ipam_subnet_and_vlan_records · 115:1](../../backend/collection_saves.py#L115) — Save the published subnet form's linked subnet/VLAN edits as one transaction. · Called from backend/server.py:1568
- [lambda@235 · 235:56](../../backend/collection_saves.py#L235) · Owner: change_ipam_subnet_and_vlan_records@115 · No resolved direct caller
- [delete_subnet_with_dependencies · 260:1](../../backend/collection_saves.py#L260) — Published reviewed subnet deletion, including device detachment, in one save. · Called from backend/server.py:1560
- [remove_linked_rack_shelf · 386:1](../../backend/collection_saves.py#L386) — Apply every reviewed device choice and shelf removal together, or none. Reuse device revisions and the existing five-minute reservations. The shelf preview is compared with its saved record; no extra locking table is needed. · Called from backend/server.py:1535

## backend/deployment_settings.py

- [validate_published_port · 5:1](../../backend/deployment_settings.py#L5) · Called from backend/server.py:2047

## backend/device_addresses.py

- [is_basic_address · 6:1](../../backend/device_addresses.py#L6) · Called from backend/application_integrity.py:68,111; L18,28,26; backend/device_saves.py:310,320,346,355,178,222,187; backend/ipam_linking.py:42
- [prepare_device_address · 10:1](../../backend/device_addresses.py#L10) — Preserve address ownership; a normal save can never link a basic address. · Called from backend/device_saves.py:308,174
- [basic_address_errors · 37:1](../../backend/device_addresses.py#L37) — Basic addresses bypass only managed-subnet and allocation requirements. · Called from backend/application_integrity.py:73; backend/ipam_linking.py:58

## backend/device_assignments.py

- [require_assignment_access · 13:1](../../backend/device_assignments.py#L13) · Called from L54,81,190; backend/shared_devices.py:124
- [assignment_recipients · 18:1](../../backend/device_assignments.py#L18) — Offer only eligible recipient names and IDs, without directory/contact data. · Called from backend/server.py:1173; backend/stock_circulation.py:35
- [device_assignment_dependency · 35:1](../../backend/device_assignments.py#L35) — An initial allocation records a holder; it never declares stock or readiness. · Called from L63,208,134
- [assignment_device_choices · 53:1](../../backend/device_assignments.py#L53) · Called from backend/server.py:1180
- [read_assignments · 76:1](../../backend/device_assignments.py#L76) — Authorised IT views share the same history and current-holder projection. · Called from backend/server.py:1189
- [assign_devices · 184:1](../../backend/device_assignments.py#L184) — Validate every selected Device before committing any allocation or audit event. · Called from backend/server.py:1202
- [_employee_text · 230:1](../../backend/device_assignments.py#L230) · Called from L238,239,255,256,257,258,260,273,274,275
- [_employee_operating_system · 234:1](../../backend/device_assignments.py#L234) · Called from L261
- [my_equipment · 243:1](../../backend/device_assignments.py#L243) — Resolve the current login link and membership without accepting a client identity. · Called from backend/server.py:1167

## backend/device_catalogue.py

- [change_device_catalogue · 16:1](../../backend/device_catalogue.py#L16) — Save Device type or location catalogue changes and affected Device records in one database transaction, with Devices Edit permission rechecked under the write lock. · Called from backend/server.py:1527

## backend/device_handovers.py

- [require_handover_access · 16:1](../../backend/device_handovers.py#L16) — Devices-only work stays independent; recorded stock also needs Assets Edit. · Called from L31,75
- [device_handover_source · 29:1](../../backend/device_handovers.py#L29) — Resolve current custody and safeguards inside the caller's transaction. · Called from L59,81
- [device_handover_context · 56:1](../../backend/device_handovers.py#L56) — Offer only permitted preparation/Device fields, never hidden stock details. · Called from backend/device_assignments.py:145
- [reassign_device · 65:1](../../backend/device_handovers.py#L65) — Keep the previous holder unless every prepared handover fact commits together. · Called from backend/server.py:1206

## backend/device_rack_fields.py

- [prepare_device_rack_fields · 8:1](../../backend/device_rack_fields.py#L8) — Restore omitted hidden values and refuse explicit placement changes. · Called from backend/device_saves.py:307,173

## backend/device_saves.py

- [_check_primary_ip_claim · 38:1](../../backend/device_saves.py#L38) — Apply the published primary-IP ownership and reservation checks. · Called from L214,321; backend/ipam_linking.py:55
- [_validate_device_identity_change · 57:1](../../backend/device_saves.py#L57) — Keep recorded equipment attached to the same type and physical identity. · Called from L104,199
- [_prepare_related_guests · 77:1](../../backend/device_saves.py#L77) — Validate the published host/guest choices within the host transaction. · Called from L204,417
- [_persist_related_guests · 123:1](../../backend/device_saves.py#L123) · Called from L251,445
- [save_reserved_device · 136:1](../../backend/device_saves.py#L136) — Commit one reserved device change only if its original revision still matches. · Called from backend/server.py:1596
- [create_device_in_transaction · 290:1](../../backend/device_saves.py#L290) — Save the normal Device, allocation and audit within the caller’s transaction. · Called from L372; backend/device_stock.py:87
- [create_device · 368:1](../../backend/device_saves.py#L368) — Create a normal Device and commit all of its related changes together. · Called from backend/server.py:1590
- [_validate_deleted_host_guests · 383:1](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/backend/device_saves.py#L383) — Require a complete set of valid decisions for current guests and preserve their host and platform history. · Called from L472
- [delete_reserved_device · 433:1](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/backend/device_saves.py#L433) — Delete a reserved Device and release its IPAM assignment. A host deletion and guest decisions are saved together or not at all. · Called from backend/server.py:1581

## backend/device_stock.py

- [require_device_stock_access · 17:1](../../backend/device_stock.py#L17) — Both independent editing rights are needed for a stock-to-Device operation. · Called from L32,119,75,134
- [registration_source_ready · 25:1](../../backend/device_stock.py#L25) · Called from L83,37
- [device_stock_sources · 30:1](../../backend/device_stock.py#L30) — Offer only compatible, unregistered Ready stock and common specifications. · Called from backend/server.py:919
- [validate_registration_identity · 49:1](../../backend/device_stock.py#L49) — A shared batch must never create a duplicate or virtual Device identity. · Called from L86
- [register_stock_device · 67:1](../../backend/device_stock.py#L67) — Transfer one quantity unit into one held Device in the normal save transaction. · No resolved direct caller · Other refs backend/server.py:952
- [device_ready_for_reissue · 108:1](../../backend/device_stock.py#L108) — Only a genuine held Ready unit can leave stock through a new assignment. · Called from backend/device_assignments.py:153; L144,122
- [reissue_device_choices · 118:1](../../backend/device_stock.py#L118) · Called from backend/server.py:917; backend/stock_circulation.py:199
- [reissue_stock_device · 126:1](../../backend/device_stock.py#L126) — Keep the original Device and commit its new assignment and physical issue together. · No resolved direct caller · Other refs backend/server.py:949

## backend/device_storage.py

- [storage_text · 5:1](../../backend/device_storage.py#L5) · Called from L34,52,53,67,80,92,100
- [storage_number · 10:1](../../backend/device_storage.py#L10) · Called from L76,77,93,94
- [validate_device_storage · 22:1](../../backend/device_storage.py#L22) — Check newly changed details while retaining unrelated and historic values. · Called from backend/device_saves.py:309,175

## backend/email_logo.py

- [png_has_valid_pixels · 15:1](../../backend/email_logo.py#L15) — Check the compressed rows, including interlaced images, within the pixel limit. · Called from L71
- [validate_logo · 50:1](../../backend/email_logo.py#L50) — Identify PNG or JPEG from its contents and return dimensions for scaling. · Called from backend/email_templates.py:152

## backend/email_rendering.py

- [safe_email_url · 16:1](../../backend/email_rendering.py#L16) — Accept absolute HTTPS links with a host and no embedded credentials. · Called from L193,213,69,73; backend/service_desk_email.py:136
- [replace_email_variables · 36:1](../../backend/email_rendering.py#L36) — Replace each approved token once so supplied values remain literal text. · Called from L160,163,107
- [lambda@38 · 38:29](../../backend/email_rendering.py#L38) — Supplied to `_PLACEHOLDER.sub` at L38. · Owner: replace_email_variables@36
- [EmailBody.__init__ · 43:5](../../backend/email_rendering.py#L43) · No resolved direct caller · Other refs backend/sessions.py:25,26; backend/login_throttle.py:15; backend/import_drafts.py:18
- [EmailBody.handle_starttag · 54:5](../../backend/email_rendering.py#L54) · Called from L89
- [EmailBody.handle_startendtag · 88:5](../../backend/email_rendering.py#L88) · No resolved direct caller
- [EmailBody.handle_endtag · 92:5](../../backend/email_rendering.py#L92) · Called from L90
- [EmailBody.handle_data · 102:5](../../backend/email_rendering.py#L102) · No resolved direct caller
- [EmailBody.close_tags · 112:5](../../backend/email_rendering.py#L112) · Called from L99
- [parse_email_body · 123:1](../../backend/email_rendering.py#L123) · Called from L142,164
- [email_placeholders · 131:1](../../backend/email_rendering.py#L131) · Called from L149
- [validate_email_wording · 135:1](../../backend/email_rendering.py#L135) · Called from backend/email_templates.py:194,111,120
- [render_email · 157:1](../../backend/email_rendering.py#L157) — Use the same branded layout for delivery and the fictional live preview. · Called from backend/email_templates.py:217,231,244,199

## backend/email_template_catalogue.py

- [account_security_text · 209:1](../../backend/email_template_catalogue.py#L209) — Keep the working instructions and single-use code outside editable wording. · Called from backend/account_email.py:264; backend/email_templates.py:200; backend/server.py:1899

## backend/email_templates.py

- [migrate_email_templates · 26:1](../../backend/email_templates.py#L26) — Keep the settings and managed logo together in the existing SQLite backup. · Called from backend/schema.py:309
- [email_template_state · 43:1](../../backend/email_templates.py#L43) · Called from L97,128,241,82; backend/service_desk_email.py:124
- [read_email_branding · 59:1](../../backend/email_templates.py#L59) · Called from L148,195,239,83; backend/service_desk_email.py:123
- [public_email_branding · 70:1](../../backend/email_templates.py#L70) · Called from L166,83
- [read_email_templates · 75:1](../../backend/email_templates.py#L75) · Called from backend/server.py:1374
- [require_email_revision · 86:1](../../backend/email_templates.py#L86) · Called from L109,149
- [save_email_template · 93:1](../../backend/email_templates.py#L93) · Called from L180
- [validate_branding_fields · 131:1](../../backend/email_templates.py#L131) · Called from L150,226
- [save_email_branding · 145:1](../../backend/email_templates.py#L145) · Called from L178
- [mutate_email_templates · 169:1](../../backend/email_templates.py#L169) — Check the active administrator again inside the transaction used for saving. · Called from backend/server.py:1398
- [sample_email · 184:1](../../backend/email_templates.py#L184) — Use only fictional records, even if the administrator supplies extra fields. · Called from backend/server.py:1396
- [render_ticket_email · 211:1](../../backend/email_templates.py#L211) · Called from L205; backend/service_desk_email.py:165
- [sample_email_branding · 221:1](../../backend/email_templates.py#L221) — Preview unsaved branding fields using a single fictional notification. · Called from backend/server.py:1394
- [render_account_email · 235:1](../../backend/email_templates.py#L235) — Use the published wording and a consistent branding snapshot for account mail. · Called from backend/account_email.py:68

## backend/equipment_associations.py

- [equipment_association_schema · 60:1](../../backend/equipment_associations.py#L60) — Read only the association table and its named safeguards. · Called from L88,78
- [validate_equipment_associations · 67:1](../../backend/equipment_associations.py#L67) — Refuse an unexpected relationship or missing history protection. · Called from L92; backend/schema.py:277; backend/shared_device_schema.py:204
- [migrate_equipment_associations · 84:1](../../backend/equipment_associations.py#L84) — Add empty explicit links within the existing database upgrade transaction. · Called from backend/schema.py:274
- [read_equipment_associations · 95:1](../../backend/equipment_associations.py#L95) — Read explicit links only after both independent inventory grants pass. · Called from backend/server.py:1184
- [add_associated_equipment · 143:1](../../backend/equipment_associations.py#L143) — Save the issue, explicit links and attributed history as one complete change. · Called from backend/server.py:1208
- [associate · 187:9](../../backend/equipment_associations.py#L187) · Owner: add_associated_equipment@143 · Called from L228,212
- [movement_issue_ids · 195:9](../../backend/equipment_associations.py#L195) · Owner: add_associated_equipment@143 · Called from L212
- [lambda@209 · 209:33](../../backend/equipment_associations.py#L209) · Owner: add_associated_equipment@143 · No resolved direct caller
- [has_outstanding_associated_equipment · 242:1](../../backend/equipment_associations.py#L242) — Count unresolved accessories across every former and current holder. · Called from backend/device_assignments.py:154; backend/device_handovers.py:35; backend/device_stock.py:146,123

## backend/equipment_lifecycle.py

- [utc_today · 28:1](../../backend/equipment_lifecycle.py#L28) · Called from L228,250,289
- [physical_device · 32:1](../../backend/equipment_lifecycle.py#L32) · Called from L220,256
- [calendar_date · 37:1](../../backend/equipment_lifecycle.py#L37) · Called from L289,230
- [add_calendar_years · 51:1](../../backend/equipment_lifecycle.py#L51) · Called from L261
- [warning_state · 61:1](../../backend/equipment_lifecycle.py#L61) · Called from L266,267
- [lifecycle_configuration · 72:1](../../backend/equipment_lifecycle.py#L72) · Called from L249,136
- [display_type · 79:1](../../backend/equipment_lifecycle.py#L79) · Called from L100
- [lifecycle_types · 83:1](../../backend/equipment_lifecycle.py#L83) — Combine settings with the existing managed and discovered types. · Called from L136
- [device_type_availability · 106:1](../../backend/equipment_lifecycle.py#L106) · Called from backend/device_stock.py:33; L120; backend/inventory_projection.py:39
- [require_selectable_device_type · 117:1](../../backend/equipment_lifecycle.py#L117) · Called from backend/device_saves.py:306,103,198
- [read_lifecycle_settings · 132:1](../../backend/equipment_lifecycle.py#L132) · Called from L152,200 · Other refs backend/server.py:1313
- [whole_number · 139:1](../../backend/equipment_lifecycle.py#L139) · Called from L161,178
- [save_lifecycle_settings · 147:1](../../backend/equipment_lifecycle.py#L147) · No resolved direct caller · Other refs backend/server.py:1313
- [device_lifecycle_values · 208:1](../../backend/equipment_lifecycle.py#L208) · Called from L227,277
- [write_device_lifecycle · 215:1](../../backend/equipment_lifecycle.py#L215) — Persist approved fields inside the existing reserved Device transaction. · Called from backend/device_saves.py:241
- [project_device_lifecycle · 247:1](../../backend/equipment_lifecycle.py#L247) — Compute only visible physical Device dates, using one UTC reference date. · Called from backend/inventory_projection.py:41
- [capture_first_service_from_stock · 272:1](../../backend/equipment_lifecycle.py#L272) — Only known registration followed by its first physical issue proves first service. · Called from backend/device_stock.py:153

## backend/equipment_lifecycle_schema.py

- [seed_equipment_lifecycle_defaults · 6:1](../../backend/equipment_lifecycle_schema.py#L6) — Create the initial warning periods and equipment lifespan catalogue. · Called from L49; backend/reset_inventory.py:52
- [migrate_equipment_lifecycle · 18:1](../../backend/equipment_lifecycle_schema.py#L18) · Called from backend/schema.py:297

## backend/equipment_supplier_schema.py

- [migrate_equipment_suppliers · 30:1](../../backend/equipment_supplier_schema.py#L30) · Called from backend/schema.py:294

## backend/equipment_suppliers.py

- [read_supplier_choices · 13:1](../../backend/equipment_suppliers.py#L13) — An equipment editor can choose a company without browsing its directory. · Called from backend/server.py:835
- [selectable_supplier · 24:1](../../backend/equipment_suppliers.py#L24) · Called from L44,157; backend/stock_intake.py:298
- [device_supplier_values · 37:1](../../backend/equipment_suppliers.py#L37) · Called from backend/device_saves.py:169,374
- [supplier_audit_name · 54:1](../../backend/equipment_suppliers.py#L54) — Capture the linked company name at this event, never from later history. · Called from L84,86,128,130
- [write_device_supplier · 66:1](../../backend/equipment_suppliers.py#L66) · Called from backend/device_saves.py:243,375; L203
- [read_device_suppliers · 89:1](../../backend/equipment_suppliers.py#L89) · Called from backend/inventory_projection.py:37
- [read_receipt_suppliers · 101:1](../../backend/equipment_suppliers.py#L101) · Called from backend/stock_intake.py:201
- [write_receipt_supplier · 118:1](../../backend/equipment_suppliers.py#L118) · Called from L232; backend/stock_intake.py:356
- [assign_equipment_supplier · 132:1](../../backend/equipment_suppliers.py#L132) — Revalidate confirmed selections under the same lock as every association and audit. · Called from backend/server.py:865
- [equipment_revisions · 174:1](../../backend/equipment_suppliers.py#L174) · Called from L191,221
- [assign_device_suppliers · 188:1](../../backend/equipment_suppliers.py#L188) · Called from L160
- [receipt_visible_to_equipment_reader · 208:1](../../backend/equipment_suppliers.py#L208) · Called from L222
- [assign_receipt_suppliers · 218:1](../../backend/equipment_suppliers.py#L218) · Called from L162
- [read_supplied_equipment · 236:1](../../backend/equipment_suppliers.py#L236) — Return only readable source records, with original physical supply counted once. · Called from backend/suppliers.py:179

## backend/feature_settings.py

- [unique_feature_fields · 11:1](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/feature_settings.py#L11) — Named live request hook; delegates to [`unique_request_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/http_security.py#L13) at line 13 with `Duplicate feature setting field`. · Hook refs backend/server.py:1347,1386,1477
- [read_feature_settings · 20:1](../../backend/feature_settings.py#L20) — Return saved choices only to an active, MFA-enrolled administrator. · Called from L73; backend/server.py:1340 · Other refs backend/server.py:1312
- [save_feature_setting · 28:1](../../backend/feature_settings.py#L28) — Save one confirmed choice and its audit event together. Recheck the session and administrator after obtaining the write lock, so a waiting request cannot use access that was revoked by another administrator. · No resolved direct caller · Other refs backend/server.py:1312

## backend/handover_schema.py

- [handover_assignment_statements · 119:1](../../backend/handover_schema.py#L119) — Retain the physical-return guard and add a separately checked closure path. · Called from backend/assignment_closure.py:79; L180
- [handover_stock_guard · 130:1](../../backend/handover_schema.py#L130) — Permit only an audited pair of issued-custody changes, with no held state. · Called from L180; backend/shared_device_schema.py:146; backend/stock_schema.py:577
- [handover_schema_objects · 142:1](../../backend/handover_schema.py#L142) · Called from L173,159
- [validate_device_handovers · 147:1](../../backend/handover_schema.py#L147) — Fail closed if any handover guard or canonical relationship is unexpected. · Called from L183; backend/schema.py:283; backend/shared_device_schema.py:203
- [migrate_device_handovers · 165:1](../../backend/handover_schema.py#L165) — Extend history in the upgrade transaction without inventing assignments or stock. · Called from backend/schema.py:280

## backend/history_permissions.py

- [visible_subnet_batch_reason · 38:1](../../backend/history_permissions.py#L38) — Show authorised IPAM readers the complete count without forwarding free text. Rebuild this new summary only from bounded counts and valid network ranges. Existing mixed-event redaction and omitted-detail rules remain unchanged. · Called from L207
- [visible_change_history · 66:1](../../backend/history_permissions.py#L66) — Keep essential administrator events visible when inventory is disabled. Administrators with Devices, IPAM and Racks access retain complete events unless an event includes IT Assets changes they cannot read. Other events return only approved fields from readable sections and essential Account, Role and Security changes for verified admins. Unknown categories, extra details and omitted counts stay out of these restricted responses. · Called from backend/server.py:493,521

## backend/http_security.py

- [unique_request_fields · 13:1](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/http_security.py#L13) — Rejects duplicate keys in each decoded request object using the caller's existing message. · Called from backend/feature_settings.py:13; backend/ipam_linking.py:19; backend/staff_directory.py:48

- [session_cookie · 13:1](../../backend/http_security.py#L13) — Issue a host-only, HttpOnly, SameSite=Strict cookie. · Called from backend/server.py:797
- [clear_session_cookie · 28:1](../../backend/http_security.py#L28) · Called from backend/server.py:647,1835
- [read_session_cookie · 41:1](../../backend/http_security.py#L41) — Never accept a duplicate cookie name or malformed token. · Called from backend/import_drafts.py:25; backend/request_auth.py:64,73,89; backend/server.py:1440,863,1348,956,1398,1285,1289,1080,1095,1100,1202,1204,1206,1208,571,1522,1586,1669,1681,1689,1796,1801
- [new_csrf_token · 62:1](../../backend/http_security.py#L62) · No resolved direct caller
- [check_csrf · 66:1](../../backend/http_security.py#L66) — Double-submit requests require a secret tied to the current session. · Called from backend/request_auth.py:76; backend/server.py:1080
- [require_same_origin · 77:1](../../backend/http_security.py#L77) — Reject absent, malformed and cross-origin state-changing requests. · Called from backend/request_auth.py:74; backend/server.py:634,1415,1458,1840,1925,1956,822,897,898,997,1146,1147,1244,1245,1319,1321,1362

## backend/import_commit.py

- [prepare_restore_confirmation · 15:1](../../backend/import_commit.py#L15) — Prepare read-only import review; approvals never imply persistence. · Called from L28
- [restore_reviewed_export_offline · 21:1](../../backend/import_commit.py#L21) — Offline-only migration: validate, confirm, replace atomically or rollback. · No resolved direct caller

## backend/import_diagnostics.py

- [inspect_detached_candidate · 13:1](../../backend/import_diagnostics.py#L13) — Report component findings separately, without pretending they form a gate. Input must already have passed structural checks and source normalisation. This deliberately does not call stage_inventory or approve an import. · Called from backend/import_review.py:36

## backend/import_drafts.py

- [ImportDrafts.__init__ · 18:5](../../backend/import_drafts.py#L18) · No resolved direct caller · Other refs backend/sessions.py:25,26; backend/login_throttle.py:15; backend/email_rendering.py:43,44
- [ImportDrafts._identity · 24:5](../../backend/import_drafts.py#L24) · Called from L59,36
- [ImportDrafts._get · 30:5](../../backend/import_drafts.py#L30) · Called from L70,98,117
- [ImportDrafts.begin · 41:5](../../backend/import_drafts.py#L41) — Create a private draft only after authenticating and inspecting bytes. · No resolved direct caller · Other refs interface/application.js:3257; interface/screens/racks.html:90; interface/screens/ipam.html:59; backend/stock_reporting.py:88,89,90,92; backend/server.py:1993
- [ImportDrafts.choose_access_point_mounts · 65:5](../../backend/import_drafts.py#L65) — Rebuild review from server-held original bytes and explicit choices. · No resolved direct caller · Other refs backend/server.py:1998
- [ImportDrafts.confirm · 86:5](../../backend/import_drafts.py#L86) — Consume the draft once; require authentication and confirmation. · No resolved direct caller · Other refs interface/email-templates.js:139,272,349,556,590; interface/service-desk.js:281,282,382; interface/staff-directory.js:279,304,310,402,430,434; interface/application.js:219,521,522,2421,2599,2765,3439,4067,4145,4214,4369,4400,4691,5196,5383,5462,5601,7565,7595,7604,7831,7897,7903,8111,8471,8776,8779,9184,9194,9206,9214,9237,9255,9302,9541,9641,9646,9649,9651,9655,9662,9674,9680,9704,9778,10557,10671,11047,11150,11203,11207,11238,11241,11246,11343,11605,11617,11653,11661,11676,11692,11732,11802,11849,11964,11981; interface/sign-in.js:29,75,76,83,98,146,151,157,160,161,211,227,230,252,261,278,284,288; interface/screens/device-details.html:1,149,154,158,165,213; interface/screens/settings.html:219,296,298,300,302; interface/screens/device-management.html:112,114,200,211,213,226,228; interface/screens/racks.html:219; interface/screens/shared.html:136,138,140,152; interface/screens/ipam.html:353,355; interface/screens/users.html:13,71; interface/screens/my-account.html:9,64,72,78,96; backend/email_template_catalogue.py:161; backend/recover_admin.py:65; backend/stock_circulation.py:336; backend/suppliers.py:450; backend/import_commit.py:25; backend/server.py:128,599,603,604,614,629,686,688,1427,1472,1684,2011
- [ImportDrafts.cancel · 115:5](../../backend/import_drafts.py#L115) · Called from L130 · Other refs interface/email-templates.js:555; interface/service-desk.js:392,393,1227,1262,1313,1427,1428; interface/suppliers.js:759,775,1024; interface/application.js:3025,4405,4549,5953,7564,7582,7603,7616,7642,8415,8787,8788,8789,8790,9227,9240,9245,9254,9259,9263,9477,10318,10332,10349,10601,10803,10872,10901,10975,11017,11577,11642; interface/equipment.js:241,256,340; interface/stock-intake.js:76,95,408,414,415,438,497,498,611,633; interface/screens/device-details.html:113,153,164,194,217,224; interface/screens/settings.html:1,218,301; interface/screens/migration.html:19,27; interface/screens/device-management.html:114,199,213,228; interface/screens/devices.html:142,259; interface/screens/racks.html:223,249,303,305; interface/screens/ipam.html:372,417; interface/screens/my-account.html:111; backend/ipam_linking.py:47; backend/import_review.py:51; backend/server.py:128,615,1601,2002
- [ImportDrafts.cancel_authenticated · 120:5](../../backend/import_drafts.py#L120) — Cancel only with current authenticated full-import permissions. · No resolved direct caller · Other refs backend/server.py:2003

## backend/import_review.py

- [prepare_detached_import_review · 17:1](../../backend/import_review.py#L17) — Prepare a source-ordered candidate and report; never write to storage. Legacy mounting changes are proposals, not automatically approved. A candidate returned here is not authorised for stage_inventory. · Called from L75
- [inspect_published_export_mounting · 47:1](../../backend/import_review.py#L47) — Read-only first stage of the published import sequence. Access Point mounting decisions precede normalisation. Callers must explicitly collect every choice or cancel; nothing is written here. · No resolved direct caller
- [prepare_published_export_review · 57:1](../../backend/import_review.py#L57) — Validate the supported v1.3.3 inventory export and prepare the Access Point mounting and import review without writing to the database. · Called from backend/import_commit.py:18; backend/import_service.py:29,62
- [confirm_detached_import_review · 81:1](../../backend/import_review.py#L81) — Offline confirmation gate; never writes to SQLite or trusts UI flags. The caller must have already resolved the Access Point stage and obtained any required legacy mounting approval. This is NOT authentication, authorisation, or a live import endpoint. · Called from backend/import_service.py:30

## backend/import_service.py

- [replace_from_published_export · 14:1](../../backend/import_service.py#L14) — Replace current inventory from a supported v1.3.3 export only after required reviews and explicit confirmation. Rebuild from original bytes and recheck full import permission under the write lock. · Called from backend/import_drafts.py:106
- [require_current_permission · 38:5](../../backend/import_service.py#L38) · Owner: replace_from_published_export@14 · No resolved direct caller · Other refs L45
- [preview_published_export · 49:1](../../backend/import_service.py#L49) — Read-only, authenticated preparation for the published import reviews. Access Point decisions come first. Only a fully validated candidate gets replacement counts. This returns no approval and never persists inventory. The eventual HTTP workflow must retain original bytes server-side. · Called from backend/import_drafts.py:45,72

## backend/inventory.py

- [_json · 34:1](../../backend/inventory.py#L34) · Called from L331,339,316,321,326
- [_check_keys · 38:1](../../backend/inventory.py#L38) · Called from L101,43,46
- [_unique_object · 49:1](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/inventory.py#L49) — Legacy v1.3.3 export parser hook; raises `ImportRejected("Duplicate JSON key")`. Separate from live HTTP request hooks. · Hook ref L95
- [_reject_nonfinite · 58:1](../../backend/inventory.py#L58) · No resolved direct caller · Other refs L95
- [validate_published_structure · 62:1](../../backend/inventory.py#L62) — Check the supported legacy export's record structure and size limits before further import validation. · Called from L102
- [inspect_export · 86:1](../../backend/inventory.py#L86) — Validate the supported v1.3.3 export format, metadata and structure; metadata does not establish provenance. · Called from backend/import_review.py:53,62
- [inspect_device_mounts · 137:1](../../backend/inventory.py#L137) — Published getRecognisedDeviceMountTypes / findInvalidDeviceMounts subset. Suggestions for particular device types are not restrictions on imports. This is a read-only diagnostic, not the full import validation pipeline. · Called from backend/import_diagnostics.py:25; backend/import_review.py:25,100
- [inspect_import_relationships · 151:1](../../backend/inventory.py#L151) — Read-only diagnostics for a subset of published integrity rules. Not a substitute for normaliseState, hierarchy validation, mounting review, rack conflicts or validateApplicationState. No write path uses it. · No resolved direct caller
- [preview_inventory_counts · 195:1](../../backend/inventory.py#L195) — Count validated replacement inventory for the current import review without saving or approving it. · Called from backend/import_commit.py:40; backend/import_service.py:78
- [counts · 201:5](../../backend/inventory.py#L201) · Owner: preview_inventory_counts@195 · Called from L209,210 · Other refs interface/screens/device-management.html:267; interface/screens/racks.html:42
- [retain_protected_devices · 217:1](../../backend/inventory.py#L217) — Check the reviewed candidate against durable Device relationships. · Called from backend/import_service.py:72; L285
- [_write_detached · 283:1](../../backend/inventory.py#L283) — Replace validated inventory inside the caller's transaction. · Called from backend/import_commit.py:41; L352; backend/reset_inventory.py:146
- [stage_inventory · 343:1](../../backend/inventory.py#L343) — Save already-reviewed inventory as one complete database transaction. The protected import service calls this after its permission and review checks. · Called from backend/import_service.py:45
- [reconstruct_inventory · 359:1](../../backend/inventory.py#L359) — Rebuild source-shaped collections; retain optional top-level settings. · Called from backend/collection_saves.py:33,125,273,402; backend/device_catalogue.py:38; backend/device_saves.py:315,171,413; backend/import_commit.py:39,42; backend/import_service.py:79; backend/ipam_linking.py:39; backend/ipam_repair.py:63; backend/ipam_saves.py:21,78; backend/reset_inventory.py:111

## backend/inventory_projection.py

- [project_inventory_response · 10:1](../../backend/inventory_projection.py#L10) — Filter response copies only; saved records and relationships stay intact. A device's own primary address remains its approved visible reference. IPAM-only users receive allocation references without Device-derived names. · Called from backend/server.py:430,494,509
- [count_basic_ips_outside_subnets · 47:1](../../backend/inventory_projection.py#L47) — Count only unlinked addresses outside complete managed network ranges. · Called from L43

## backend/ipam_linking.py

- [unique_link_fields · 17:1](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/ipam_linking.py#L17) — Named live request hook; delegates to [`unique_request_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/http_security.py#L13) at line 19 with `Duplicate Link to IPAM field`. · Hook refs backend/server.py:1476
- [link_device_to_ipam · 26:1](../../backend/ipam_linking.py#L26) — Recheck current identity, ownership and revision within one write lock. · Called from backend/server.py:1585

## backend/ipam_reconciliation.py

- [reconcile_published_ipam · 9:1](../../backend/ipam_reconciliation.py#L9) — Return a detached candidate with published primary-IP repairs applied. Device primary IP and name are authoritative; address-specific notes and other allocation fields are preserved. Missing allocations are created. · Called from backend/normalisation_pipeline.py:99

## backend/ipam_repair.py

- [plan_ipam_repairs · 15:1](../../backend/ipam_repair.py#L15) — Identify safe synchronisation repairs for uniquely owned managed Device IP addresses within configured subnets, without replacing conflicting allocations. · Called from L64
- [apply_ipam_repairs · 46:1](../../backend/ipam_repair.py#L46) — Replan from locked SQLite state; never accept client-proposed allocation values. · Called from backend/server.py:1516

## backend/ipam_saves.py

- [change_independent_allocation · 11:1](../../backend/ipam_saves.py#L11) — Save or delete an unassigned IP allocation without altering device-owned links. · Called from backend/server.py:1552
- [change_bulk_allocations · 68:1](../../backend/ipam_saves.py#L68) — Commit the published bulk IP reservation/release preview atomically. · Called from backend/server.py:1575

## backend/ipam_validation.py

- [_ip_number · 10:1](../../backend/ipam_validation.py#L10) · Called from backend/device_addresses.py:40,49,43,46; backend/ipam_linking.py:56; L32,33; backend/normalisation_addresses.py:31; backend/normalisation_pipeline.py:46
- [ip_belongs_to_subnet · 24:1](../../backend/ipam_validation.py#L24) — Published isUsableHostAddressInSubnet and /23–/30 restriction. · Called from backend/application_integrity.py:36,104,78; backend/collection_saves.py:283,286,187,184; backend/ipam_linking.py:51; backend/ipam_repair.py:27; L61,71; backend/normalisation_addresses.py:25,33; backend/normalisation_pipeline.py:65; backend/subnet_validation.py:271,269
- [inspect_ipam_integrity · 41:1](../../backend/ipam_validation.py#L41) — Return source-worded IPAM findings in published device/allocation order. This is a detached subset, not the complete validateApplicationState. · Called from backend/import_diagnostics.py:27

## backend/legacy_mounting.py

- [plan_legacy_computer_mounting_corrections · 12:1](../../backend/legacy_mounting.py#L12) · Called from backend/import_review.py:23

## backend/login_throttle.py

- [LoginThrottle.__init__ · 15:5](../../backend/login_throttle.py#L15) · No resolved direct caller · Other refs backend/sessions.py:25,26; backend/import_drafts.py:18; backend/email_rendering.py:43,44
- [LoginThrottle._prune · 19:5](../../backend/login_throttle.py#L19) · Called from L48
- [lambda@25 · 25:46](../../backend/login_throttle.py#L25) · Owner: LoginThrottle._prune@19 · No resolved direct caller
- [LoginThrottle.allowed · 28:5](../../backend/login_throttle.py#L28) · No resolved direct caller · Other refs interface/service-desk.js:98,99,103; interface/staff-directory.js:90; interface/application.js:2580,2582,2586,2624,2626,3211,3819,7534,7536,7538,8231,8239,10139,10144; interface/stock-intake.js:693,694,695,700,710,736,1018,1019,1020; interface/screens/ipam.html:141; backend/service_desk.py:89,105,110,114,118,122,129,135,141,144,147,159; backend/request_auth.py:35; backend/email_templates.py:187,188; backend/role_policy.py:12; backend/stock_corrections.py:137,147,181; backend/service_desk_reporting.py:60,78,94,111; backend/authentication.py:15; backend/service_desk_reads.py:45,48; backend/audit_events.py:82,83,86; backend/stock_intake.py:46,214,215,275,277,372,374; backend/server.py:729,1664,1872
- [LoginThrottle.remaining_seconds · 31:5](../../backend/login_throttle.py#L31) — Wait until enough counted failures expire to allow another proof. · Called from L29 · Other refs backend/request_auth.py:22
- [LoginThrottle.failed · 43:5](../../backend/login_throttle.py#L43) · No resolved direct caller · Other refs interface/service-desk.js:660; interface/loader.js:4; interface/application.js:530,665,1134,8474,8480,8486,8495,8499,8502,8510,8521,8522,11501; interface/sign-in.js:58; interface/screens/audit-trail.html:47; interface/screens/my-account.html:108; backend/request_auth.py:42; backend/equipment_supplier_schema.py:53; backend/schema.py:418; backend/service_desk_email.py:171; backend/assignment_closure.py:98; backend/staff_directory.py:227; backend/equipment_associations.py:81; backend/stock_schema.py:597; backend/supplier_schema.py:119; backend/import_review.py:105; backend/account_email.py:136,168; backend/supplier_issue_schema.py:92; backend/import_commit.py:46; backend/server.py:704,714,749,762,1672,1828,1878; backend/shared_device_schema.py:218,225
- [LoginThrottle.succeeded · 54:5](../../backend/login_throttle.py#L54) · No resolved direct caller · Other refs backend/request_auth.py:44; backend/server.py:719,755,764,1674
- [LoginThrottle._key · 60:5](../../backend/login_throttle.py#L60) · Called from L35,46,55

## backend/mfa.py

- [new_secret · 18:1](../../backend/mfa.py#L18) — Generate a unique 160-bit authenticator secret. · Called from backend/account_security.py:50,99; backend/accounts.py:53; backend/recover_admin.py:30
- [_secret_bytes · 23:1](../../backend/mfa.py#L23) · Called from L40,56
- [provisioning_uri · 36:1](../../backend/mfa.py#L36) — Standard otpauth URI; a QR renderer will encode this exact value. · Called from backend/server.py:706,741,757,1683
- [code_at · 50:1](../../backend/mfa.py#L50) — RFC 6238 SHA1 TOTP with six digits and a 30-second period. · Called from L73
- [verify_code · 63:1](../../backend/mfa.py#L63) — Accept adjacent time steps for clock drift; reject malformed input. · Called from backend/account_email.py:196; backend/account_security.py:68,132,155; backend/accounts.py:80; backend/authentication.py:60

## backend/normalisation.py

- [_unique · 14:1](../../backend/normalisation.py#L14) · Called from L61,66
- [normalise_published_fields · 22:1](../../backend/normalisation.py#L22) — Normalise imported inventory fields on a detached copy using the supported legacy export defaults, preserving its compatibility contract. · Called from backend/normalisation_pipeline.py:92

## backend/normalisation_addresses.py

- [validate_normalisation_addresses · 9:1](../../backend/normalisation_addresses.py#L9) · Called from backend/normalisation_pipeline.py:98

## backend/normalisation_pipeline.py

- [_valid_supported_cidr · 36:1](../../backend/normalisation_pipeline.py#L36) — Published isValidCidr24: aligned IPv4 /23 through /30. · Called from backend/application_integrity.py:32; L56
- [validate_normalisation_subnets · 50:1](../../backend/normalisation_pipeline.py#L50) — Published normaliseState subnet checks, then hierarchy and type checks. · Called from L95
- [normalise_detached_v133_state · 77:1](../../backend/normalisation_pipeline.py#L77) — Normalise and validate supported v1.3.3 inventory on a detached copy after format validation; reconcile IPAM without authorising or saving the import. · Called from backend/import_review.py:24

## backend/normalisation_validation.py

- [_number · 12:1](../../backend/normalisation_validation.py#L12) · Called from backend/application_integrity.py:42,97,98,99; backend/collection_saves.py:166,305,310,314; backend/normalisation_pipeline.py:59; L44,24,95,99,101
- [_integer · 23:1](../../backend/normalisation_validation.py#L23) · Called from backend/normalisation_pipeline.py:59; L45,96
- [_valid_ipv4 · 27:1](../../backend/normalisation_validation.py#L27) · Called from backend/application_integrity.py:35; backend/normalisation_pipeline.py:63; L77
- [validate_normalisation_vlans · 37:1](../../backend/normalisation_validation.py#L37) — Raise the published normaliseState VLAN error for the first failure. · Called from backend/collection_saves.py:51,195,338; backend/normalisation_pipeline.py:96
- [validate_normalisation_devices · 59:1](../../backend/normalisation_validation.py#L59) — Mirror published device identity, mounting and rack-position checks. · Called from backend/collection_saves.py:52,196,339,458; backend/device_catalogue.py:138; backend/device_saves.py:331,229; backend/ipam_linking.py:67; backend/ipam_repair.py:93; backend/normalisation_pipeline.py:97

## backend/permissions.py

- [_admin · 14:1](../../backend/permissions.py#L14) · Called from backend/email_templates.py:76,186,223,175; backend/equipment_lifecycle.py:133,225; backend/equipment_suppliers.py:147; backend/feature_settings.py:22,38; L56,115,156,195,244; backend/roles.py:70; backend/reset_inventory.py:107; backend/server.py:1379; backend/service_desk_settings.py:29,138; backend/staff_directory.py:212,39,246,258,262,198; backend/suppliers.py:748,446
- [_target · 23:1](../../backend/permissions.py#L23) · Called from L116,121,157,163,196,245; backend/roles.py:118
- [create_user · 32:1](../../backend/permissions.py#L32) · Called from backend/server.py:1761
- [create_user_in_transaction · 48:1](../../backend/permissions.py#L48) — Reuse the account writer within a combined Staff and login save. Only a verified administrator may create a login. The caller owns the transaction, so this writer never commits part of a combined operation. · Called from L40; backend/staff_directory.py:223
- [set_permission · 80:1](../../backend/permissions.py#L80) — Require the same reviewed confirmation for older internal callers too. · No resolved direct caller
- [can_access · 91:1](../../backend/permissions.py#L91) · Called from backend/collection_saves.py:117,123,263,271,23,31,399; backend/device_addresses.py:32; backend/device_assignments.py:78,79,130,155,156,180,169,171,14,20; backend/device_catalogue.py:19,36; backend/device_handovers.py:18,25; backend/device_saves.py:294,304,300,310,312,385,391,139,150,178,202,188,196; backend/device_stock.py:21; backend/equipment_associations.py:157,97,116; backend/equipment_lifecycle.py:217; backend/equipment_suppliers.py:104,105,220,238,239,240,90,16,143; backend/history_permissions.py:75; backend/inventory_projection.py:16; backend/ipam_linking.py:36; backend/ipam_repair.py:48,49,60,61; backend/ipam_saves.py:13,19,70,76; L276; backend/reset_inventory.py:108; backend/server.py:280,386,387,402,439,452,502,517,561,562,563,564,554,566,567,568,569,546,550,555,1819,1607,1613; backend/service_desk.py:174,178,226,227,289; backend/service_desk_access.py:113; backend/service_desk_reporting.py:103; backend/settings_saves.py:15,20; backend/staff_directory.py:149,57; backend/stock_circulation.py:180,200,687,733,734,341,367,393,494; backend/stock_intake.py:202,27; backend/stock_reporting.py:30; backend/suppliers.py:15
- [feature_enabled · 96:1](../../backend/permissions.py#L96) — Unknown or missing organisation choices deny access, including for admins. · Called from backend/collection_saves.py:284; backend/device_addresses.py:22; backend/device_assignments.py:264,252,266; backend/device_rack_fields.py:11; backend/device_saves.py:152,222,411,427; backend/equipment_lifecycle.py:134,217; backend/equipment_suppliers.py:25,38,102,17,144; backend/history_permissions.py:98,107,111; backend/inventory_projection.py:36,40; L92; backend/roles.py:103; backend/server.py:446,447,560,559,1615; backend/service_desk_access.py:81,94,71,185,194,196,113,146
- [set_account_active · 110:1](../../backend/permissions.py#L110) · Called from backend/server.py:1790
- [delete_user · 153:1](../../backend/permissions.py#L153) · Called from backend/server.py:1785
- [set_administrator · 187:1](../../backend/permissions.py#L187) — Manage administrator status without self-demotion or last-admin removal. · Called from backend/server.py:1795
- [reset_user_password · 238:1](../../backend/permissions.py#L238) — Replace an ordinary account's password and revoke all affected proofs together. · Called from backend/server.py:1801
- [can_replace_inventory · 268:1](../../backend/permissions.py#L268) — Require Edit access to Devices, IPAM and Racks for full inventory replacement. Authentication, request verification and persistence remain the responsibility of the calling request handler. · Called from backend/request_auth.py:105

## backend/profiles.py

- [_authorise · 24:1](../../backend/profiles.py#L24) — A profile belongs to its active owner, or a verified administrator. · Called from L79,291,163,270,302
- [read_personal_details · 43:1](../../backend/profiles.py#L43) · Called from L80,164,141; backend/staff_directory.py:186,94
- [_profile_revision · 61:1](../../backend/profiles.py#L61) · Called from L83,166
- [read_profile · 77:1](../../backend/profiles.py#L77) · Called from L188; backend/server.py:313,373
- [validate_profile_details · 86:1](../../backend/profiles.py#L86) · Called from backend/permissions.py:37,59; L160; backend/staff_directory.py:175
- [write_personal_details · 101:1](../../backend/profiles.py#L101) — Use the account email and proof rules inside either profile save. · Called from L186,146; backend/staff_directory.py:207
- [reconcile_saved_staff_profiles · 128:1](../../backend/profiles.py#L128) — Fill safe blanks on start-up or restore, including databases already at schema 29. · Called from backend/server.py:162
- [save_profile · 153:1](../../backend/profiles.py#L153) · Called from backend/server.py:1501,1776
- [_check_dimensions · 196:1](../../backend/profiles.py#L196) · Called from L266
- [_jpeg_dimensions · 200:1](../../backend/profiles.py#L200) · Called from backend/email_logo.py:66; L240
- [_image_dimensions · 232:1](../../backend/profiles.py#L232) · Called from L265
- [save_profile_photo · 260:1](../../backend/profiles.py#L260) · Called from backend/server.py:1947
- [read_profile_photo · 289:1](../../backend/profiles.py#L289) · Called from backend/server.py:315
- [remove_profile_photo · 298:1](../../backend/profiles.py#L298) · Called from backend/server.py:1506

## backend/rack_validation.py

- [_number · 17:1](../../backend/rack_validation.py#L17) — Approximate JavaScript Number() for rack-position fields. · Called from L36,56,68,59,69,60
- [_integer · 35:1](../../backend/rack_validation.py#L35) · Called from L57,58
- [_label · 40:1](../../backend/rack_validation.py#L40) · Called from L94,85
- [find_rack_import_conflicts · 44:1](../../backend/rack_validation.py#L44) — Return source-compatible conflict messages without mutating candidate. · Called from backend/collection_saves.py:56,200,460; backend/device_catalogue.py:142; backend/device_saves.py:335,233,442; backend/import_diagnostics.py:28; backend/import_review.py:30,103; backend/ipam_repair.py:97
- [place · 51:5](../../backend/rack_validation.py#L51) · Owner: find_rack_import_conflicts@44 · Called from L85,107 · Other refs interface/screens/racks.html:106,263,265,266,267,269,270; interface/screens/my-account.html:12

## backend/recover_admin.py

- [recover_sole_administrator · 17:1](../../backend/recover_admin.py#L17) — Keep the same identity and data, revoke sessions and require fresh MFA. · Called from L64
- [main · 47:1](../../backend/recover_admin.py#L47) · Called from L69 · Other refs interface/screens/navigation.html:52; interface/screens/settings.html:19,309; interface/screens/device-management.html:279; interface/screens/devices.html:56; interface/screens/audit-trail.html:1,56; interface/screens/my-account.html:11,86

## backend/request_auth.py

- [sign_in_throttle_feedback · 20:1](../../backend/request_auth.py#L20) — Return neutral feedback with a server-rounded wait, only while blocked. · Called from backend/server.py:694,787,715
- [login · 31:1](../../backend/request_auth.py#L31) — Throttle invalid proofs; report valid-password setup without a session. · Called from backend/server.py:773 · Other refs interface/screens/my-account.html:74
- [csrf_for_session · 48:1](../../backend/request_auth.py#L48) — Derive a per-session request proof without persisting another secret. A client can obtain this proof only from an authenticated same-origin response. Never expose it in a URL or log. · Called from L76; backend/server.py:1080,571
- [authenticated_account · 63:1](../../backend/request_auth.py#L63) · Called from backend/server.py:219,266,308,330,350,379,398,435,498,513,526,1986,830,906,1045,1155,1254,1328,1370,1818
- [authorised_mutation · 70:1](../../backend/request_auth.py#L70) — Require active session, matching origin and session-bound CSRF proof. · Called from L84,102; backend/server.py:1938,1334,1376,1390,1429,1483,1701,850,907,1009,1046,1156,1255,1862
- [logout · 81:1](../../backend/request_auth.py#L81) — Revoke only a session whose owner supplied the correct CSRF proof. · Called from backend/server.py:639
- [authorised_inventory_import · 93:1](../../backend/request_auth.py#L93) — Require a verified session and edit access to every inventory section. Returns the authenticated account ID or None. This does not approve an import, validate its contents, or write to the database. · Called from backend/import_drafts.py:93,125; backend/import_service.py:25,58,39

## backend/reset_inventory.py

- [_restore_operational_defaults · 39:1](../../backend/reset_inventory.py#L39) — Replace cleared catalogues with the defaults used for a new installation. · Called from L88
- [_clear_operational_records · 55:1](../../backend/reset_inventory.py#L55) — Clear populated modules and restore their deletion guards before commit. · Called from L142
- [reset_inventory · 94:1](../../backend/reset_inventory.py#L94) — Reset operational data after rechecking current session, administrator status and section permissions under the write lock; retain accounts and central Change History. · Called from backend/server.py:1521

## backend/role_policy.py

- [AccountRolePolicy.allows · 21:5](../../backend/role_policy.py#L21) — Check the account's section access, including its sign-in safeguards. · No resolved direct caller · Other refs backend/sessions.py:23; backend/service_desk_access.py:67,71; backend/roles.py:107,108; backend/schema.py:641; backend/permissions.py:93; backend/device_saves.py:182,185
- [evaluate_role_policy · 33:1](../../backend/role_policy.py#L33) — Combine enabled roles, then apply each deliberate individual choice. Missing overrides inherit the highest role grant. An explicit No Access blocks it, while Read or Edit replaces it. Unknown sections never grant access. An enrolled authenticator remains required even if grants change. · Called from backend/account_email.py:195; backend/account_security.py:81,147; backend/authentication.py:52; backend/permissions.py:92,206; backend/roles.py:86; backend/schema.py:534,608,629,635,640,522; backend/server.py:280,365,441,502,517,543; backend/service_desk_access.py:63; backend/sessions.py:103,175
- [assign_staff_member · 75:1](../../backend/role_policy.py#L75) — Assign the protected baseline within the caller's account transaction. · Called from backend/accounts.py:59; backend/permissions.py:64

## backend/roles.py

- [_json · 23:1](../../backend/roles.py#L23) · Called from L235,242
- [_validate_action · 27:1](../../backend/roles.py#L27) — Accept proposed values only, never a caller's claimed consequences. · Called from L255,267
- [_require_actor · 67:1](../../backend/roles.py#L67) · Called from L259,272
- [role_catalogue · 73:1](../../backend/roles.py#L73) — List stable role identifiers and configured grants for administrators. · Called from L197,325; backend/server.py:375
- [account_access_details · 84:1](../../backend/roles.py#L84) — Describe inheritance separately from an overriding individual choice. · Called from L203,208; backend/server.py:372,541
- [lambda@101 · 101:29](../../backend/roles.py#L101) · Owner: account_access_details@84 · No resolved direct caller
- [_action_targets · 115:1](../../backend/roles.py#L115) — Protect the baseline and identify every account whose role is involved. · Called from L201
- [_apply_values · 137:1](../../backend/roles.py#L137) — Write proposed values inside the caller's preview or confirmation transaction. · Called from L207,295
- [_security_snapshot · 169:1](../../backend/roles.py#L169) — Include private dependencies in the proof digest, never in its public preview. · Called from L204,210
- [_preview_impact · 200:1](../../backend/roles.py#L200) · Called from L246
- [_confirmation_signature · 238:1](../../backend/roles.py#L238) · Called from L249,289
- [_issue_preview · 245:1](../../backend/roles.py#L245) · Called from L260,274
- [preview_role_change · 253:1](../../backend/roles.py#L253) — Return an authoritative preview without saving any proposed change. · Called from backend/server.py:1442
- [confirm_role_change · 265:1](../../backend/roles.py#L265) — Recheck the displayed consequences, then save values, history and revocation together. · Called from backend/permissions.py:86; backend/server.py:1444
- [_audit_role_value · 323:1](../../backend/roles.py#L323) — Keep the changed role readable in history after its active record is deleted. · Called from L202,209,294,299

## backend/schema.py

- [initialise_database · 77:1](../../backend/schema.py#L77) — Apply schema changes in one transaction; fail closed on newer versions. · Called from backend/server.py:161
- [_initialise_database · 98:1](../../backend/schema.py#L98) · Called from L92
- [migrate_staff_directory · 350:1](../../backend/schema.py#L350) — Add independent Staff identities and copy available account details once. The database upgrade owns the transaction, including every new table and link. Unexpected tables or links stop the upgrade without merging people. Removing a login clears only its link, retaining the Staff directory record. · Called from L255
- [migrate_role_permissions · 415:1](../../backend/schema.py#L415) — Keep existing access and account details while introducing shared roles. The caller owns the upgrade transaction. A failed check therefore restores the old tables and sessions as well as removing the incomplete upgrade. · Called from L234
- [verify_role_migration · 500:1](../../backend/schema.py#L500) — Refuse an upgrade that loses identities, grants or the safe baseline. · Called from L497
- [migrate_configurable_builtin_roles · 526:1](../../backend/schema.py#L526) — Add configurable built-ins without widening existing section access. The caller's transaction also covers rebuilding the role constraint and restoring its dependent rows. Active accounts gain IT Staff, but retain earlier section levels through the existing individual override choices. · Called from L237
- [migrate_it_staff_stock_default · 620:1](../../backend/schema.py#L620) — Add the new role default without granting historical accounts more access. Preserve configured levels even for disabled accounts and accounts awaiting MFA. The numbered migration records when this compatibility change ran. Individual choices already present are never replaced. · Called from L285
- [migrate_device_assignments · 648:1](../../backend/schema.py#L648) — Retain each allocation against its original Device and recipient identity. Nothing is inferred from existing inventory. In particular, an unassigned Device is not evidence that it has been received or prepared as stock. · Called from backend/assignment_closure.py:67; L258

## backend/server.py

- [validate_public_origin · 133:1](../../backend/server.py#L133) — Accept only an explicit canonical HTTPS browser origin. · Called from L2048
- [connect · 151:1](../../backend/server.py#L151) · Called from L160,2054,1937,218,265,295,301,306,329,348,377,396,433,496,511,524,638,698,734,772,668,789,826,902,1043,1007,1151,1250,1325,1367,1428,1482,1831,1817,1859,1985
- [initialise_database · 159:1](../../backend/server.py#L159) · Called from L2046
- [profile_email_notice_recipients · 165:1](../../backend/server.py#L165) · Called from L1494,1502,1287,1778
- [Handler.end_headers · 170:5](../../backend/server.py#L170) · Called from L2041,214,235,250,260,290,278,325,1136
- [Handler.do_GET · 177:5](../../backend/server.py#L177) · No resolved direct caller
- [Handler.do_POST · 576:5](../../backend/server.py#L576) · No resolved direct caller
- [Handler.handle_supplier_request · 799:5](../../backend/server.py#L799) — Use the authenticated request boundary for every Supplier operation. · Called from L187,582
- [Handler.handle_stock_request · 880:5](../../backend/server.py#L880) — Protect stock reads and saves with the existing session and request checks. · Called from L190,585
- [Handler.handle_service_desk_request · 969:5](../../backend/server.py#L969) — Keep every ticket route behind one session and audience check. · Called from L184,579
- [Handler.handle_equipment_request · 1141:5](../../backend/server.py#L1141) — Show only permitted equipment and verify the signed-in user before saving. · Called from L193,588
- [Handler.handle_directory_request · 1225:5](../../backend/server.py#L1225) — Protect directory reads and saves with the established request checks. · Called from L196,591
- [lambda@1287 · 1287:45](../../backend/server.py#L1287) · Owner: Handler.handle_directory_request@1225 · No resolved direct caller
- [Handler.handle_feature_settings · 1308:5](../../backend/server.py#L1308) — Use existing session and request proofs for organisation settings. · Called from L202,597
- [Handler.handle_email_templates · 1357:5](../../backend/server.py#L1357) — Protect template administration with the existing settings request proofs. · Called from L199,594
- [Handler.handle_role_change · 1413:5](../../backend/server.py#L1413) — Require the existing request safeguards before preview or confirmation. · Called from L601
- [Handler.handle_user_mutation · 1455:5](../../backend/server.py#L1455) — Administrator-only account creation and section permission changes. · Called from L624
- [lambda@1502 · 1502:41](../../backend/server.py#L1502) · Owner: Handler.handle_user_mutation@1455 · No resolved direct caller
- [lambda@1778 · 1778:41](../../backend/server.py#L1778) · Owner: Handler.handle_user_mutation@1455 · No resolved direct caller
- [Handler.handle_account_email · 1838:5](../../backend/server.py#L1838) — Keep email proofs separate from sessions, with same-origin and abuse checks. · Called from L605
- [Handler.handle_profile_photo · 1922:5](../../backend/server.py#L1922) — Upload private user image bytes only after session and CSRF verification. · Called from L608
- [Handler.handle_import · 1953:5](../../backend/server.py#L1953) — Authenticated server-owned import stages; never accept a candidate. · Called from L627
- [Handler.respond · 2032:5](../../backend/server.py#L2032) · Called from L797,631,635,646,651,654,681,684,721,795,644,660,665,678,691,696,725,732,778,781,784,793,671,674,676,705,716,740,767,769,756,765,1835,1459,1465,1468,1808,1811,1824,1828,1488,1498,1951,1926,1931,1935,1943,1949,2030,1957,1962,1967,2019,2022,2025,2028,1990,817,823,868,870,872,874,876,878,832,836,860,893,899,957,959,961,963,965,967,910,946,974,992,998,1109,1111,1113,1115,1117,1119,1121,1139,1029,1048,1148,1213,1215,1217,1219,1221,1223,1158,1211,1198,1235,1240,1246,1294,1296,1298,1300,1302,1304,1306,1257,1281,1322,1349,1351,1353,1355,1332,1345,1330,1363,1403,1405,1407,1409,1411,1374,1384,1372,1416,1420,1423,1449,1451,1453,1435,1841,1845,1848,1909,1911,1913,1920,1901,1916,1918,1866,1874,1876,297,304,221,243,282,299,310,313,317,346,332,339,375,344,352,359,389,381,430,400,403,494,437,442,509,500,504,522,574,515,519,537,528,535
- [main · 2045:1](../../backend/server.py#L2045) · Called from L2060 · Other refs interface/screens/navigation.html:52; interface/screens/settings.html:19,309; interface/screens/device-management.html:279; interface/screens/devices.html:56; interface/screens/audit-trail.html:1,56; interface/screens/my-account.html:11,86

## backend/service_desk.py

- [ticket_rows · 50:1](../../backend/service_desk.py#L50) — Name the API fields explicitly selected by each query. · Called from L79,145,160,282,247,255,267,276; backend/service_desk_reporting.py:66; backend/service_desk_settings.py:31
- [ticket_text · 56:1](../../backend/service_desk.py#L56) — Validate bounded plain text before it becomes part of ticket history. · Called from L90,350,351,379,425,450,473; backend/service_desk_settings.py:113,76
- [ticket_category · 66:1](../../backend/service_desk.py#L66) · Called from L340,505
- [read_ticket_categories · 77:1](../../backend/service_desk.py#L77) · Called from backend/server.py:1084
- [lambda@82 · 82:25](../../backend/service_desk.py#L82) · Owner: read_ticket_categories@77 · No resolved direct caller
- [read_ticket_list · 86:1](../../backend/service_desk.py#L86) · Called from backend/server.py:1066
- [read_ticket_equipment_choices · 168:1](../../backend/service_desk.py#L168) — Offer only canonical equipment and identify separate outstanding stock issues. · Called from backend/server.py:1086
- [lambda@209 · 209:46](../../backend/service_desk.py#L209) · Owner: read_ticket_equipment_choices@168 · No resolved direct caller
- [read_ticket_software_choices · 212:1](../../backend/service_desk.py#L212) · Called from backend/server.py:1071
- [read_ticket_assignment_choices · 217:1](../../backend/service_desk.py#L217) — Use the same eligibility check as assignment and omit the current assignee. · Called from backend/server.py:1088
- [eligible_ticket_technician · 225:1](../../backend/service_desk.py#L225) · Called from L427,222; backend/service_desk_reporting.py:107
- [require_ticket · 230:1](../../backend/service_desk.py#L230) · Called from backend/server.py:1013,1098; L219,244,303,550; backend/service_desk_email.py:87
- [read_ticket · 243:1](../../backend/service_desk.py#L243) · Called from backend/server.py:1092
- [read_ticket_attachment · 302:1](../../backend/service_desk.py#L302) · Called from backend/server.py:1090
- [record_ticket_event · 315:1](../../backend/service_desk.py#L315) · Called from L369,405,395,529,439,444,457,469,475,487,502,511
- [insert_ticket_message · 323:1](../../backend/service_desk.py#L323) · Called from L404,364,474
- [create_ticket · 330:1](../../backend/service_desk.py#L330) · Called from L546
- [save_ticket_message · 375:1](../../backend/service_desk.py#L375) · Called from L558
- [change_ticket_lifecycle · 409:1](../../backend/service_desk.py#L409) · Called from L577
- [remove_ticket_attachment · 516:1](../../backend/service_desk.py#L516) — Remove the file and retain its attributed change with the parent message. · Called from L555
- [save_ticket_request · 533:1](../../backend/service_desk.py#L533) — Write a ticket and its history as one operation under the caller's lock. · Called from backend/server.py:1102

## backend/service_desk_access.py

- [linked_ticket_staff · 46:1](../../backend/service_desk_access.py#L46) — Get the current Staff identity through its saved link to this account. · Called from backend/server.py:1019,558; L76,120,176
- [device_recipient_filter · 54:1](../../backend/service_desk_access.py#L54) · Called from L86,129,191
- [ticket_scope_filter · 61:1](../../backend/service_desk_access.py#L61) — Return the same audience filter for counts, search, details and writes. · Called from backend/server.py:1017; backend/service_desk.py:78,89,172,231; L101,175; backend/service_desk_reads.py:45; backend/service_desk_reporting.py:25,94
- [ticket_equipment_for_creation · 98:1](../../backend/service_desk_access.py#L98) — Resolve canonical equipment and record exactly the assignment seen now. · Called from backend/service_desk.py:213,335
- [employee_ticket_equipment · 173:1](../../backend/service_desk_access.py#L173) — List only current equipment for this personal or Department audience. · Called from backend/service_desk.py:171
- [lambda@205 · 205:46](../../backend/service_desk_access.py#L205) · Owner: employee_ticket_equipment@173 · No resolved direct caller

## backend/service_desk_attachments.py

- [is_ticket_png · 23:1](../../backend/service_desk_attachments.py#L23) — Check that the image has valid chunk boundaries, checksums and image data. · Called from backend/email_logo.py:63 · Other refs L199
- [is_ticket_jpeg · 55:1](../../backend/service_desk_attachments.py#L55) — Require a bounded JPEG frame, image scan and end marker. · Called from backend/email_logo.py:65 · Other refs L199
- [is_ticket_pdf · 94:1](../../backend/service_desk_attachments.py#L94) — Check the PDF version, final trailer and referenced cross-reference table. · No resolved direct caller · Other refs L200
- [is_ticket_text · 110:1](../../backend/service_desk_attachments.py#L110) — Accept Unicode plain text with ordinary tabs and line endings. · No resolved direct caller · Other refs L200
- [read_ticket_office_xml · 120:1](../../backend/service_desk_attachments.py#L120) — Read a bounded XML part with document type declarations disabled. · Called from L147,148,163
- [is_ticket_office_document · 133:1](../../backend/service_desk_attachments.py#L133) — Distinguish genuine Word and Excel packages from other ZIP files. · Called from L202
- [validate_ticket_attachments · 173:1](../../backend/service_desk_attachments.py#L173) — Check file names, decoded sizes and contents before saving any ticket changes. · Called from backend/server.py:1040
- [insert_ticket_attachments · 212:1](../../backend/service_desk_attachments.py#L212) — Check and reserve the retained allowance under the same write lock. · Called from backend/service_desk.py:366,560

## backend/service_desk_calendar.py

- [utc_timestamp · 16:1](../../backend/service_desk_calendar.py#L16) · Called from backend/service_desk.py:544; L63; backend/service_desk_settings.py:86
- [read_deployment_timezone · 20:1](../../backend/service_desk_calendar.py#L20) — Read the installed IANA rules so upgrades can retain earlier rules. · Called from L58
- [read_support_calendar · 38:1](../../backend/service_desk_calendar.py#L38) · Called from L61; backend/service_desk_reporting.py:96; backend/service_desk_settings.py:30,56
- [append_support_calendar · 48:1](../../backend/service_desk_calendar.py#L48) · Called from L63; backend/service_desk_settings.py:87
- [activate_deployment_timezone · 56:1](../../backend/service_desk_calendar.py#L56) — Apply the deployment rules under the same lock as ticket and calendar writes. · Called from backend/server.py:2055
- [split_timezone_offsets · 66:1](../../backend/service_desk_calendar.py#L66) — Yield intervals with one UTC offset, cutting at the exact clock change. · Called from L96
- [eligible_working_time · 91:1](../../backend/service_desk_calendar.py#L91) — Intersect actual elapsed time with enabled local hours and dates. · Called from L161
- [measure_resolution_attempt · 110:1](../../backend/service_desk_calendar.py#L110) — Measure this attempt before it closes, leaving unknown time unmeasured. · Called from backend/service_desk.py:477

## backend/service_desk_email.py

- [queue_ticket_email · 15:1](../../backend/service_desk_email.py#L15) · Called from backend/server.py:1127
- [lambda@17 · 17:28](../../backend/service_desk_email.py#L17) — Supplied to `queue_mail_task` at L17. · Owner: queue_ticket_email@15
- [department_device_members · 20:1](../../backend/service_desk_email.py#L20) — Resolve the Department audience from the ticket's physical custody ID. · Called from L43,52,152
- [snapshot_department_notice · 39:1](../../backend/service_desk_email.py#L39) — A later addition must never receive an already recorded Device update. · Called from backend/server.py:1105
- [employee_audience · 51:1](../../backend/service_desk_email.py#L51) · Called from L130
- [authorised_mailbox · 85:1](../../backend/service_desk_email.py#L85) · Called from L154,48
- [send_ticket_email · 107:1](../../backend/service_desk_email.py#L107) · Called from L17

## backend/service_desk_reads.py

- [unread_parameters · 38:1](../../backend/service_desk_reads.py#L38) · Called from backend/service_desk.py:149,286; L49,141
- [read_unread_counts · 42:1](../../backend/service_desk_reads.py#L42) — Count distinct accessible tickets, independently of list filters/pages. · Called from backend/server.py:1082
- [counts_for · 44:5](../../backend/service_desk_reads.py#L44) · Owner: read_unread_counts@42 · Called from L56,57,52
- [_eligible_ids · 65:1](../../backend/service_desk_reads.py#L65) · Called from L97,125
- [original_ticket_request · 73:1](../../backend/service_desk_reads.py#L73) — Read the separately stored submission; callers already checked ticket access. · Called from backend/service_desk.py:263; L92,126
- [_signature · 82:1](../../backend/service_desk_reads.py#L82) · Called from L127,101
- [conversation_read_proof · 88:1](../../backend/service_desk_reads.py#L88) — Called only in the authorised read transaction that returned these rows. · Called from backend/server.py:1094
- [acknowledge_conversation · 105:1](../../backend/service_desk_reads.py#L105) — Caller must hold BEGIN IMMEDIATE and have rechecked session/ticket access. The upper bound is only a query limit: the signature also authenticates every eligible identity in the exact returned snapshot. A changed set cannot be acknowledged. Newer messages remain unread. · Called from backend/server.py:1099

## backend/service_desk_reporting.py

- [read_report_period · 16:1](../../backend/service_desk_reporting.py#L16) · Called from L95,39
- [save_report_period · 24:1](../../backend/service_desk_reporting.py#L24) · Called from backend/server.py:1076
- [reporting_dates · 48:1](../../backend/service_desk_reporting.py#L48) · Called from L102
- [report_event_rows · 60:1](../../backend/service_desk_reporting.py#L60) · Called from L111
- [read_service_desk_report · 93:1](../../backend/service_desk_reporting.py#L93) · Called from backend/server.py:1077
- [lambda@130 · 130:61](../../backend/service_desk_reporting.py#L130) · Owner: read_service_desk_report@93 · No resolved direct caller

## backend/service_desk_schema.py

- [has_service_desk_storage · 130:1](../../backend/service_desk_schema.py#L130) — Check for the ticket table when opening an earlier database schema. · Called from backend/device_saves.py:404
- [migrate_service_desk · 137:1](../../backend/service_desk_schema.py#L137) — Create the ticket tables within the existing versioned transaction. · Called from backend/schema.py:300
- [migrate_ticket_software · 152:1](../../backend/service_desk_schema.py#L152) — Keep the software label as it was when the request was raised. · Called from backend/schema.py:303
- [migrate_service_desk_reporting · 157:1](../../backend/service_desk_schema.py#L157) — Retain applied calendars and completed measurements in existing data. · Called from backend/schema.py:306
- [migrate_message_reads · 194:1](../../backend/service_desk_schema.py#L194) — Add private per-account message receipts without altering any existing messages. · Called from backend/schema.py:334
- [validate_message_reads · 208:1](../../backend/service_desk_schema.py#L208) — Fail closed if the schema marker exists without the required relationships. · Called from backend/schema.py:336
- [migrate_ticket_reads · 229:1](../../backend/service_desk_schema.py#L229) — Add original-request receipts without initialising or changing read state. · Called from backend/schema.py:339
- [validate_ticket_reads · 243:1](../../backend/service_desk_schema.py#L243) — Reject a marker with missing, incompatible or invalid receipt storage. · Called from backend/schema.py:341

## backend/service_desk_settings.py

- [parse_support_date · 19:1](../../backend/service_desk_settings.py#L19) · Called from backend/service_desk_reporting.py:32; L71
- [read_service_desk_settings · 28:1](../../backend/service_desk_settings.py#L28) · Called from L145 · Other refs backend/server.py:1314
- [lambda@32 · 32:25](../../backend/service_desk_settings.py#L32) · Owner: read_service_desk_settings@28 · No resolved direct caller
- [validate_working_hours · 38:1](../../backend/service_desk_settings.py#L38) · Called from L63
- [save_support_calendar · 54:1](../../backend/service_desk_settings.py#L54) · Called from L144
- [save_ticket_category · 95:1](../../backend/service_desk_settings.py#L95) · Called from L142
- [save_service_desk_settings · 132:1](../../backend/service_desk_settings.py#L132) — Recheck permission under the write lock and save the audit with the change. · No resolved direct caller · Other refs backend/server.py:1314

## backend/sessions.py

- [PasswordChangeRequired.__init__ · 25:5](../../backend/sessions.py#L25) · No resolved direct caller · Other refs backend/login_throttle.py:15; backend/import_drafts.py:18; backend/email_rendering.py:43,44
- [_digest · 30:1](../../backend/sessions.py#L30) · Called from L126,162,183,120,85
- [password_change_state_available · 40:1](../../backend/sessions.py#L40) — Identify accounts written before the additive schema 30 migration. · Called from backend/permissions.py:202; L52,167,72
- [revoke_password_change_proof · 51:1](../../backend/sessions.py#L51) · Called from backend/permissions.py:135; backend/roles.py:311; backend/staff_employment.py:29
- [login_session · 56:1](../../backend/sessions.py#L56) — Issue a fresh session only after credential and MFA verification. · Called from backend/request_auth.py:37
- [_password_change_account · 96:1](../../backend/sessions.py#L96) · Called from L113,139
- [_issue_password_change_proof · 112:1](../../backend/sessions.py#L112) · Called from L79
- [complete_password_change · 125:1](../../backend/sessions.py#L125) · Called from backend/server.py:669
- [session_account · 160:1](../../backend/sessions.py#L160) — Resolve a live session; re-check account and current MFA requirements. · Called from backend/account_security.py:39,63,153; backend/reset_inventory.py:105; backend/device_assignments.py:188; backend/device_handovers.py:73; backend/email_templates.py:173; backend/equipment_lifecycle.py:150; backend/equipment_suppliers.py:142; backend/feature_settings.py:36; backend/ipam_linking.py:35; backend/permissions.py:242,193; backend/request_auth.py:67,78; backend/roles.py:68; backend/service_desk_settings.py:136; backend/shared_devices.py:122; backend/staff_directory.py:239,301; backend/stock_intake.py:268; backend/suppliers.py:704
- [logout_session · 181:1](../../backend/sessions.py#L181) — Revoke exactly one session; invalid or unknown tokens are harmless. · Called from backend/request_auth.py:89
- [revoke_account_sessions · 190:1](../../backend/sessions.py#L190) — Invalidate all sessions after security-sensitive account changes. · No resolved direct caller

## backend/settings_saves.py

- [save_inventory_setting · 12:1](../../backend/settings_saves.py#L12) · Called from backend/server.py:1511

## backend/shared_device_schema.py

- [assignment_schema · 97:1](../../backend/shared_device_schema.py#L97) · Called from backend/assignment_closure.py:92; backend/handover_schema.py:158; L229
- [stock_entries_schema · 135:1](../../backend/shared_device_schema.py#L135) · Called from L233; backend/stock_schema.py:583
- [stock_movement_guard · 145:1](../../backend/shared_device_schema.py#L145) · Called from L246; backend/stock_schema.py:584
- [association_guard · 157:1](../../backend/shared_device_schema.py#L157) · Called from backend/equipment_associations.py:77; L247
- [replace_table · 179:1](../../backend/shared_device_schema.py#L179) — Copy original columns verbatim and retain any AUTOINCREMENT high-water mark. · Called from L232,233
- [validate_relationships · 200:1](../../backend/shared_device_schema.py#L200) · Called from backend/schema.py:316; L250
- [migrate_shared_devices · 221:1](../../backend/shared_device_schema.py#L221) · Called from backend/schema.py:313

## backend/shared_devices.py

- [is_shared_device_type · 12:1](../../backend/shared_devices.py#L12) · Called from backend/device_assignments.py:136; L131
- [department_selection · 17:1](../../backend/shared_devices.py#L17) · Called from L40,138
- [device_recipient · 33:1](../../backend/shared_devices.py#L33) — Read either the established recipient ID or a Department selection. · Called from backend/device_assignments.py:197; backend/device_handovers.py:84; backend/device_stock.py:148
- [recipient_audit · 51:1](../../backend/shared_devices.py#L51) · Called from backend/device_assignments.py:222; backend/device_handovers.py:111; backend/device_stock.py:159
- [custody_stock_recipient · 58:1](../../backend/shared_devices.py#L58) · Called from backend/device_handovers.py:132; backend/device_stock.py:161; backend/equipment_associations.py:181
- [historical_stock_recipient · 63:1](../../backend/shared_devices.py#L63) · Called from backend/device_handovers.py:121; backend/stock_circulation.py:422,619,647
- [shared_device_schema_active · 71:1](../../backend/shared_devices.py#L71) · Called from L98; backend/stock_circulation.py:109
- [next_custody_id · 75:1](../../backend/shared_devices.py#L75) · Called from backend/device_handovers.py:102; L84
- [insert_device_custody · 81:1](../../backend/shared_devices.py#L81) · Called from backend/device_assignments.py:216; backend/device_handovers.py:128; backend/device_stock.py:155
- [current_departments · 97:1](../../backend/shared_devices.py#L97) · Called from backend/device_assignments.py:124; backend/device_handovers.py:49; backend/equipment_associations.py:113,174; backend/service_desk.py:191; L136; backend/stock_circulation.py:305,169
- [manage_departments · 110:1](../../backend/shared_devices.py#L110) — Change sharing inside the current custody and invalidate stale edits. · Called from backend/server.py:1204

## backend/shelf_associations.py

- [validate_device_shelf_association · 8:1](../../backend/shelf_associations.py#L8) — Validate the optional reference; return whether this is a linked shelf device. · Called from backend/access_point_review.py:28; backend/application_integrity.py:87; backend/normalisation_validation.py:79; backend/rack_validation.py:78

## backend/smtp_settings.py

- [config_path · 42:1](../../backend/smtp_settings.py#L42) · Called from backend/server.py:720,791,1834,1741,1751,1908,1888,1898,1293,1400,1448,342; backend/service_desk_email.py:108
- [_read_private · 46:1](../../backend/smtp_settings.py#L46) · Called from L75,173
- [public_settings · 63:1](../../backend/smtp_settings.py#L63) · Called from backend/account_email.py:288; backend/server.py:1888,342; L193
- [read_delivery_settings · 73:1](../../backend/smtp_settings.py#L73) · Called from backend/service_desk_email.py:108; L64,209,220
- [_check_text · 78:1](../../backend/smtp_settings.py#L78) · Called from L89,104,136,137,152,154
- [_validate_address · 88:1](../../backend/smtp_settings.py#L88) · Called from L96,153,219
- [_single_address · 95:1](../../backend/smtp_settings.py#L95) · Called from L208,229,159
- [_validate_host · 103:1](../../backend/smtp_settings.py#L103) · Called from L121
- [_validate · 118:1](../../backend/smtp_settings.py#L118) · Called from L174
- [save_settings · 169:1](../../backend/smtp_settings.py#L169) — Validate and atomically save mode-0600 credentials on the data volume. · Called from backend/server.py:1741
- [_rate_limit_test · 196:1](../../backend/smtp_settings.py#L196) · Called from L212
- [send_test_email · 205:1](../../backend/smtp_settings.py#L205) — Send an administrator's test with the existing SMTP timeout and cooldown. · Called from backend/server.py:1400,1751
- [send_account_email · 217:1](../../backend/smtp_settings.py#L217) — Deliver an approved account message without exposing SMTP errors to users. · Called from backend/account_email.py:73,75
- [deliver_email · 227:1](../../backend/smtp_settings.py#L227) — Use the configured sender and embed the logo inside the HTML alternative. · Called from backend/service_desk_email.py:167; L213,223

## backend/staff_directory.py

- [_staff_revision · 30:1](../../backend/staff_directory.py#L30) — Identify the saved Staff values without including linked-account details. · Called from L86,255
- [_is_administrator · 37:1](../../backend/staff_directory.py#L37) · Called from L87,88,140,200
- [unique_directory_fields · 46:1](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/staff_directory.py#L46) — Named live request hook; delegates to [`unique_request_fields`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/backend/http_security.py#L13) at line 48 with `Duplicate directory field`. · Hook refs backend/server.py:657,862,948,1035,1200,1283,1478
- [require_directory_access · 55:1](../../backend/staff_directory.py#L55) — Check section rights before revealing whether a record exists. · Called from backend/server.py:1259; L83,120,128,148,241,303
- [_text · 61:1](../../backend/staff_directory.py#L61) · Called from L129,170,179,316
- [_staff_record · 68:1](../../backend/staff_directory.py#L68) · Called from L84,215,248,280,254
- [_department_record · 75:1](../../backend/staff_directory.py#L75) · Called from L121,305,326,270
- [read_staff_member · 82:1](../../backend/staff_directory.py#L82) · Called from backend/server.py:1269; L289,141
- [department_has_associations · 100:1](../../backend/staff_directory.py#L100) — Retain Departments referenced currently or in append-only Staff history. · Called from L122,311
- [read_department · 119:1](../../backend/staff_directory.py#L119) · Called from backend/server.py:1270; L143
- [list_directory · 126:1](../../backend/staff_directory.py#L126) — Search bounded pages, with sign-in names available only to administrators. · Called from backend/server.py:1272
- [list_staff_department_choices · 146:1](../../backend/staff_directory.py#L146) — Expose only linked labels, plus active Department choices for Staff editors. · Called from backend/server.py:1267
- [_validate_staff · 159:1](../../backend/staff_directory.py#L159) · Called from L253
- [_save_linked_personal_details · 184:1](../../backend/staff_directory.py#L184) · Called from L264
- [_create_login · 211:1](../../backend/staff_directory.py#L211) · Called from L247,288
- [save_staff_member · 234:1](../../backend/staff_directory.py#L234) — Save directory changes and an optional administrator-created login together. · Called from backend/server.py:1285
- [save_department · 297:1](../../backend/staff_directory.py#L297) — Keep memberships and historic Department references through lifecycle changes. · Called from backend/server.py:1289

## backend/staff_employment.py

- [require_active_staff_login · 9:1](../../backend/staff_employment.py#L9) · Called from backend/permissions.py:118
- [disable_employment_login · 15:1](../../backend/staff_employment.py#L15) — Preserve administrator safeguards and revoke existing authentication proofs. · Called from backend/staff_directory.py:260; L60
- [reconcile_employment_logins · 48:1](../../backend/staff_employment.py#L48) — Fail before changing anything if legacy offboarding would remove every administrator. · Called from backend/schema.py:343

## backend/staff_identity.py

- [read_linked_staff · 6:1](../../backend/staff_identity.py#L6) · Called from backend/permissions.py:168; backend/profiles.py:81,165,140
- [staff_history_revision · 14:1](../../backend/staff_identity.py#L14) · Called from backend/profiles.py:71; backend/staff_directory.py:33
- [shared_profile_conflicts · 31:1](../../backend/staff_identity.py#L31) · Called from backend/profiles.py:169; backend/staff_directory.py:187,94
- [fill_shared_profile_blanks · 39:1](../../backend/staff_identity.py#L39) — Copy a missing name either way, and a saved email to Staff only. · Called from backend/profiles.py:143,174; backend/staff_directory.py:192
- [write_shared_staff_details · 48:1](../../backend/staff_identity.py#L48) · Called from backend/profiles.py:145,180
- [link_account_staff · 55:1](../../backend/staff_identity.py#L55) — Create one directory identity, or link the explicitly selected person. This helper never commits. Account creation, the protected login role and the Staff link must succeed or roll back together. · Called from backend/accounts.py:60; backend/permissions.py:71

## backend/stock_circulation.py

- [stock_event_date · 15:1](../../backend/stock_circulation.py#L15) · Called from backend/device_handovers.py:92; backend/device_stock.py:151; L237,440,523,584
- [stock_recipients · 27:1](../../backend/stock_circulation.py#L27) — Offer the same eligible name-only picker under independent stock rights. · Called from backend/server.py:935
- [stock_recipient · 38:1](../../backend/stock_circulation.py#L38) · Called from backend/equipment_associations.py:177,179; backend/shared_devices.py:48; L33,235
- [stock_movement_snapshot · 52:1](../../backend/stock_circulation.py#L52) · Called from L257,254,512,519,661,669
- [publish_stock_movement · 59:1](../../backend/stock_circulation.py#L59) — Publish all transfers, their audit and any allocation closure together. · Called from backend/device_handovers.py:136; backend/device_stock.py:168; L260,461,467,529,674
- [stock_issue_records · 106:1](../../backend/stock_circulation.py#L106) — Resolve outstanding quantities from the original issue and its transfers. · Called from backend/device_assignments.py:174; backend/device_handovers.py:43; backend/equipment_associations.py:117,217; backend/service_desk.py:181; backend/service_desk_access.py:142; L148,181,414,630,615
- [associated_issue_custodies · 135:1](../../backend/stock_circulation.py#L135) — Find explicit associations, including those whose custody has ended. · Called from backend/service_desk.py:180; backend/service_desk_access.py:157; L146
- [current_stock_issues · 144:1](../../backend/stock_circulation.py#L144) — Project current holders without modifying original stock issue facts. · Called from backend/device_assignments.py:271,176; backend/service_desk_access.py:195,145
- [read_stock_issues · 177:1](../../backend/stock_circulation.py#L177) · Called from backend/server.py:921; backend/stock_intake.py:194
- [issue_stock · 203:1](../../backend/stock_circulation.py#L203) — Keep the ordinary issue route's validation and commit boundary intact. · No resolved direct caller · Other refs backend/server.py:954
- [issue_stock_in_transaction · 215:1](../../backend/stock_circulation.py#L215) — Issue selected Ready stock without committing part of a combined save. · Called from backend/equipment_associations.py:207; L207
- [stock_unit_states · 266:1](../../backend/stock_circulation.py#L266) · Called from L285,556
- [registered_stock_devices · 277:1](../../backend/stock_circulation.py#L277) — Project only actual journalled Device units, using canonical identifiers. · Called from L197,496; backend/stock_reporting.py:53
- [legacy_device_issue · 294:1](../../backend/stock_circulation.py#L294) · Called from L191,395,600; backend/stock_reporting.py:64
- [preparation_requirements · 315:1](../../backend/stock_circulation.py#L315) — Use the approved checks without treating every reset as a factory reset. · Called from backend/device_handovers.py:52; L312,391,428,507,290
- [preparation_checks · 332:1](../../backend/stock_circulation.py#L332) · Called from backend/device_handovers.py:98; L445,522
- [require_stock_device_edit · 340:1](../../backend/stock_circulation.py#L340) · Called from backend/device_handovers.py:80; backend/device_stock.py:140; backend/equipment_associations.py:164; L377,397,425,499,593,642; backend/stock_corrections.py:32
- [return_stock · 349:1](../../backend/stock_circulation.py#L349) — Keep partial returns and every checked/damaged disposition in one transaction. · No resolved direct caller · Other refs backend/server.py:954
- [prepare_stock · 477:1](../../backend/stock_circulation.py#L477) — Confirm returned equipment ready without recording another physical receipt. · No resolved direct caller · Other refs backend/server.py:955
- [stock_state_balance · 539:1](../../backend/stock_circulation.py#L539) · Called from L509,659
- [canonical_device_choice · 547:1](../../backend/stock_circulation.py#L547) · Called from backend/device_assignments.py:150; backend/device_handovers.py:32; backend/device_stock.py:141,122; L193,378,594
- [write_off_stock · 568:1](../../backend/stock_circulation.py#L568) — Write off a real item once, preserving its identity and any original holder. · No resolved direct caller · Other refs backend/server.py:955
- [stock_movement_history · 684:1](../../backend/stock_circulation.py#L684) — Project real journal facts without request digests, private fields or hidden Devices. · Called from backend/device_assignments.py:165,179; backend/server.py:930; backend/stock_intake.py:195; backend/stock_reporting.py:95

## backend/stock_corrections.py

- [correction_source · 12:1](../../backend/stock_corrections.py#L12) — Resolve one original entry, keeping individual identities and linked rights intact. · Called from L110,132,175
- [correction_version · 41:1](../../backend/stock_corrections.py#L41) — Invalidate an open form when stock, Device custody or explicit links change. · Called from L133,126
- [replay_corrected_stock · 51:1](../../backend/stock_corrections.py#L51) — Check every later transfer in publication order without writing preview records. · Called from L136,145,127
- [lambda@53 · 53:26](../../backend/stock_corrections.py#L53) — Supplied to `defaultdict` at L53. · Owner: replay_corrected_stock@51
- [stock_correction_context · 108:1](../../backend/stock_corrections.py#L108) — Show original facts, the effective quantity and each attributed correction. · Called from backend/server.py:915
- [validate_stock_correction · 130:1](../../backend/stock_corrections.py#L130) — Use the same protected calculation for preview and the final atomic save. · Called from L180,161
- [preview_stock_correction · 153:1](../../backend/stock_corrections.py#L153) — Read a consistent preview without inserting entries, audit or operation records. · No resolved direct caller · Other refs backend/server.py:950
- [save_stock_correction · 166:1](../../backend/stock_corrections.py#L166) — Revalidate and append the compensating entry, immutable header and audit together. · No resolved direct caller · Other refs backend/server.py:951

## backend/stock_intake.py

- [stock_json · 20:1](../../backend/stock_intake.py#L20) — Keep saved specifications and request comparisons in a consistent form. · Called from backend/device_handovers.py:134; backend/device_stock.py:164; backend/stock_circulation.py:56,102,448,504,609,648; backend/stock_corrections.py:206; L246,263,257,324,87
- [stock_access · 25:1](../../backend/stock_intake.py#L25) — Require the independent feature and existing section/MFA permissions. · Called from backend/device_stock.py:20; backend/server.py:912; backend/stock_circulation.py:29,178,686; backend/stock_corrections.py:14; L186,270; backend/stock_reporting.py:27
- [stock_text · 31:1](../../backend/stock_intake.py#L31) · Called from backend/device_handovers.py:99; backend/device_stock.py:152; backend/stock_circulation.py:238,446,447,524,585,586; backend/stock_corrections.py:146; L299,295,310,311,334,335,391,67
- [stock_quantity · 44:1](../../backend/stock_intake.py#L44) · Called from backend/stock_circulation.py:232,431,432,433,491,583; backend/stock_corrections.py:139; L287,288,387,394
- [stock_checks · 50:1](../../backend/stock_intake.py#L50) · Called from L289,390
- [stock_specifications · 57:1](../../backend/stock_intake.py#L57) — Keep computer fields separate from individual identities and other equipment. · Called from L312
- [stock_configuration · 81:1](../../backend/stock_intake.py#L81) · Called from backend/stock_circulation.py:53; L145,246
- [stock_digest · 86:1](../../backend/stock_intake.py#L86) · Called from backend/device_handovers.py:51; backend/equipment_associations.py:153; backend/stock_circulation.py:311,565,127,290; backend/stock_corrections.py:48; L145,146,220
- [stock_item · 90:1](../../backend/stock_intake.py#L90) — Read genuine balances and identities from closed journal entries. · Called from backend/device_stock.py:36,80; backend/stock_circulation.py:229,506,652; L384,325,329,190,189; backend/stock_reporting.py:42
- [stock_history · 150:1](../../backend/stock_intake.py#L150) — Return original receipt facts and subsequent readiness facts separately. · Called from L192,189
- [read_stock · 185:1](../../backend/stock_intake.py#L185) · Called from backend/server.py:940
- [project_stock_details · 199:1](../../backend/stock_intake.py#L199) — Keep authorised stock totals but omit individual hidden Device units. · Called from L196,188
- [stock_operation · 214:1](../../backend/stock_intake.py#L214) · Called from backend/device_handovers.py:69; backend/device_stock.py:70,129; backend/equipment_associations.py:148; backend/equipment_suppliers.py:137; backend/stock_circulation.py:223,354,480,572; backend/stock_corrections.py:169; L277,374
- [stock_replay · 223:1](../../backend/stock_intake.py#L223) — Retry a completed request without recording the same delivery twice. · Called from backend/device_handovers.py:76; backend/device_stock.py:76,135; backend/equipment_associations.py:159; backend/equipment_suppliers.py:148; backend/stock_circulation.py:226,369,487,579; backend/stock_corrections.py:176; L283,380
- [append_stock_fact · 241:1](../../backend/stock_intake.py#L241) — Insert entries first; their permanent header closes the complete record. · Called from backend/device_stock.py:94; L352,358,447
- [stock_write_access · 267:1](../../backend/stock_intake.py#L267) · Called from backend/device_stock.py:74,133; backend/equipment_associations.py:156; backend/stock_circulation.py:225,366,486,578; backend/stock_corrections.py:160,173; L282,379
- [receive_stock · 273:1](../../backend/stock_intake.py#L273) — Save a delivery, its optional checked readiness and provenance atomically. · No resolved direct caller · Other refs backend/server.py:953
- [update_stock_readiness · 370:1](../../backend/stock_intake.py#L370) — Change checked readiness while retaining physical quantities and receipts. · No resolved direct caller · Other refs backend/server.py:953

## backend/stock_reporting.py

- [stock_report_counts · 12:1](../../backend/stock_reporting.py#L12) — Describe physical possession separately from issues and write-off movements. · Called from L80,56,37
- [read_stock_report · 20:1](../../backend/stock_reporting.py#L20) — Report real balances and effective business dates without changing the journal. Complete stock aggregates are authorised by IT Assets Read. Identifiable Device activity and the stock classification still need Devices Read. Counts travel as decimal text so large totals remain exact in the browser. · Called from backend/server.py:926
- [add_counts · 36:5](../../backend/stock_reporting.py#L36) · Owner: read_stock_report@20 · Called from L44,65,56
- [lambda@99 · 99:21](../../backend/stock_reporting.py#L99) · Owner: read_stock_report@20 · No resolved direct caller

## backend/stock_schema.py

- [stock_schema_statements · 490:1](../../backend/stock_schema.py#L490) — Keep each complete database instruction inside the caller's transaction. · Called from backend/assignment_closure.py:111,71; backend/equipment_associations.py:70,90; backend/equipment_lifecycle_schema.py:47; backend/equipment_supplier_schema.py:31; backend/handover_schema.py:121,127,181,132,152,153; backend/service_desk_schema.py:144; backend/shared_device_schema.py:237,234,104,206,136,158; L568,578,609,611,520; backend/supplier_issue_schema.py:85; backend/supplier_schema.py:112
- [normalise_schema_statement · 502:1](../../backend/stock_schema.py#L502) — Compare known table definitions without depending on indentation. · Called from backend/assignment_closure.py:59; backend/equipment_associations.py:62,72,77; backend/handover_schema.py:143,151; backend/shared_device_schema.py:103,132,206,209; L572,577,578,583,584,585,537
- [validate_feature_table · 516:1](../../backend/stock_schema.py#L516) — Stop if feature choices or their existing safeguards are unexpected. · Called from backend/equipment_lifecycle_schema.py:19,50; L566,604; backend/supplier_schema.py:95,110
- [validate_it_asset_stock · 564:1](../../backend/stock_schema.py#L564) — Check a completed upgrade without resetting choices or changing records. · Called from backend/handover_schema.py:162,172; backend/schema.py:265; L613
- [migrate_it_asset_stock · 600:1](../../backend/stock_schema.py#L600) — Add empty stock tables and an independent, disabled IT Assets choice. · Called from backend/schema.py:262

## backend/subnet_validation.py

- [parse_hierarchy_cidr · 9:1](../../backend/subnet_validation.py#L9) · Called from backend/history_permissions.py:52,53,58; L64,205
- [validate_subnet_hierarchy · 36:1](../../backend/subnet_validation.py#L36) — Published hierarchyValidate diagnostics, preserving source order. · Called from backend/application_integrity.py:21; backend/import_diagnostics.py:20; backend/normalisation_pipeline.py:69
- [ancestor · 109:5](../../backend/subnet_validation.py#L109) · Owner: validate_subnet_hierarchy@36 · Called from L136,137
- [independent_network_inside_block · 119:5](../../backend/subnet_validation.py#L119) · Owner: validate_subnet_hierarchy@36 · Called from L138,139
- [_js_number · 145:1](../../backend/subnet_validation.py#L145) — Number() coercion for published VLAN validation. · Called from L212
- [_js_string · 164:1](../../backend/subnet_validation.py#L164) · Called from L200,207,211
- [_ip_number · 174:1](../../backend/subnet_validation.py#L174) · Called from L217
- [validate_subnet_types · 189:1](../../backend/subnet_validation.py#L189) — Validate subnet types, including optional VLANs and purpose-aware gateways. · Called from backend/application_integrity.py:22; backend/import_diagnostics.py:21; backend/normalisation_pipeline.py:72
- [validate_subnet_mutation · 235:1](../../backend/subnet_validation.py#L235) — Require explicit choices for new networks without rewriting older records. The same rules protect both inventory save routes. Imports can still load historical networks which predate purposes; opening them never assigns one. · Called from backend/collection_saves.py:50,193

## backend/supplier_issue_schema.py

- [migrate_supplier_issues · 80:1](../../backend/supplier_issue_schema.py#L80) · Called from backend/schema.py:291

## backend/supplier_schema.py

- [migrate_suppliers · 93:1](../../backend/supplier_schema.py#L93) — Create empty records with the owner-approved catalogue, once per installation. · Called from backend/schema.py:288

## backend/suppliers.py

- [supplier_access · 14:1](../../backend/suppliers.py#L14) · Called from backend/server.py:838,855; L747,706
- [fields · 19:1](../../backend/suppliers.py#L19) · Called from L69,80,94,277,296,362,412,492,676,331,345,447,456,603,605,707 · Other refs interface/screens/device-details.html:62,81,107,192; interface/screens/settings.html:78,85,92,98,322; interface/screens/device-management.html:8,16,18,35,37,58,60,72,74,99,101,134,163,170,172,251; interface/screens/devices.html:127,265,267,269,271,273,275; interface/screens/audit-trail.html:61; interface/screens/users.html:48,69; interface/screens/my-account.html:37,113
- [cleaned · 25:1](../../backend/suppliers.py#L25) · Called from L39,70,71,81,278,280,363,417,606,607,625,686,65,332,95
- [web_address · 38:1](../../backend/suppliers.py#L38) · Called from L82,279
- [identities · 54:1](../../backend/suppliers.py#L54) · Called from L87,258,618 · Other refs interface/screens/device-management.html:271
- [text_list · 62:1](../../backend/suppliers.py#L62) · Called from L72,73
- [contact_values · 68:1](../../backend/suppliers.py#L68) · Called from L379
- [address · 93:1](../../backend/suppliers.py#L93) · Called from L281,364 · Other refs interface/screens/device-details.html:32,43,125,127,224; interface/screens/settings.html:79,101,110,186,213,214,215; interface/screens/dashboard.html:81; interface/screens/shared.html:23; interface/screens/audit-trail.html:27; interface/screens/ipam.html:73,74,90,96,98,102,117,122,124,125,127,128,187,206,262,263,272,322,325,359,384,428,455,475; interface/screens/my-account.html:42,66,101
- [directory_categories · 101:1](../../backend/suppliers.py#L101) · Called from L117,188,189,548,557,349,573
- [read_directory · 109:1](../../backend/suppliers.py#L109) · Called from backend/server.py:840; L349,733
- [get_supplier · 133:1](../../backend/suppliers.py#L133) · Called from L177,562,749,719
- [supply_sections · 144:1](../../backend/suppliers.py#L144) · Called from L178,444,750
- [supplier_delete_reason · 150:1](../../backend/suppliers.py#L150) · Called from L184,459
- [contact_delete_reason · 160:1](../../backend/suppliers.py#L160) · Called from L202,505
- [location_delete_reason · 168:1](../../backend/suppliers.py#L168) · Called from L193,503
- [read_supplier · 176:1](../../backend/suppliers.py#L176) · Called from backend/server.py:848; L717,736
- [log_change · 222:1](../../backend/suppliers.py#L222) · Called from L311,358,375,408,437,476,465,670,340,500,514,641,633
- [child_record · 236:1](../../backend/suppliers.py#L236) · Called from L561,677,414,486,601,623,398
- [confirmed · 247:1](../../backend/suppliers.py#L247) · Called from L493,346,448,457
- [require_revision · 252:1](../../backend/suppliers.py#L252) · Called from L329,720
- [save_categories · 257:1](../../backend/suppliers.py#L257) · Called from L310
- [save_company · 275:1](../../backend/suppliers.py#L275) · Called from L717,723
- [save_category · 316:1](../../backend/suppliers.py#L316) · Called from L715
- [set_archived · 352:1](../../backend/suppliers.py#L352) · Called from L347,517
- [save_location · 361:1](../../backend/suppliers.py#L361) · No resolved direct caller · Other refs L482
- [save_contact · 378:1](../../backend/suppliers.py#L378) · Called from L302 · Other refs L483
- [save_note · 411:1](../../backend/suppliers.py#L411) · No resolved direct caller · Other refs L484
- [log_note · 436:1](../../backend/suppliers.py#L436) · Called from L432,512
- [change_company_status · 442:1](../../backend/suppliers.py#L442) · Called from L725
- [change_child · 480:1](../../backend/suppliers.py#L480) · Called from L731
- [read_issue_rows · 520:1](../../backend/suppliers.py#L520) · Called from L190,548,556
- [read_issues · 547:1](../../backend/suppliers.py#L547) · No resolved direct caller · Other refs backend/server.py:813
- [read_purchasing_dashboard · 551:1](../../backend/suppliers.py#L551) · No resolved direct caller · Other refs backend/server.py:813
- [read_issue · 560:1](../../backend/suppliers.py#L560) · Called from backend/server.py:844; L738
- [issue_snapshot · 592:1](../../backend/suppliers.py#L592) · Called from L634,635,642
- [save_issue · 600:1](../../backend/suppliers.py#L600) · Called from L727
- [write_issue_update · 652:1](../../backend/suppliers.py#L652) · Called from L687,648
- [correct_issue_update · 675:1](../../backend/suppliers.py#L675) · Called from L729
- [save_supplier_operation · 700:1](../../backend/suppliers.py#L700) — Check permissions and the displayed revision under the same lock as the write. · Called from backend/server.py:867
- [read_supply_impact · 746:1](../../backend/suppliers.py#L746) · Called from backend/server.py:846

## backend/ticket_software.py

- [ticket_software_choices · 12:1](../../backend/ticket_software.py#L12) — Match the Device Details inventory flags, including older saved records. · Called from backend/service_desk.py:214,346
- [employee_installed_software · 24:1](../../backend/ticket_software.py#L24) — Return recorded names only for an already-authorised employee Device. · Called from backend/device_assignments.py:262
- [_recorded_choices · 33:1](../../backend/ticket_software.py#L33) · Called from L19,29
- [lambda@64 · 64:22](../../backend/ticket_software.py#L64) · Owner: _recorded_choices@33 · No resolved direct caller

## backend/tls.py

- [subject_alternative_names · 14:1](../../backend/tls.py#L14) · Called from L43
- [ensure_certificate · 35:1](../../backend/tls.py#L35) — Generate once; never silently replace an existing certificate or key. · Called from backend/server.py:2051
- [CaffootHttpsServer.__init__ · 64:5](../../backend/tls.py#L64) — Initialise the HTTPS listener and bounded handshake admission. · Constructed from backend/server.py:2052
- [CaffootHttpsServer.process_request · 69:5](../../backend/tls.py#L69) — Admit pending handshakes within capacity, then dispatch through the existing server. · Standard-library server callback
- [CaffootHttpsServer.process_request_thread · 79:5](../../backend/tls.py#L79) — Complete the bounded TLS handshake in a worker and release the permit before handling the HTTP request. · Standard-library server callback

## interface/application.js

Uses shared [`escapeHtml`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L40); the former local definition is no longer present.

- [publicDeviceTypeName · 17:9](../../interface/application.js#L17) · Called from L337,452,1927,1959,2288,2417,2514,2582,2594,2597,2652,2715,2722,2724,2734,2806,2944,2950,2960,2986,2992,2993,3020,4607,4717,4818,5168,5181,5185,5445,5649,5654,5849,5866,5945,7296
- [cloneDefaultData · 29:9](../../interface/application.js#L29) · Called from L268,276,278,490,524,9612,10703
- [isPlainObject · 33:9](../../interface/application.js#L33) · Called from L236,255,263,277,296,297,321,334,369,386,1814,2027,2706,5413,5421,5426
- [isValidIpv4 · 37:9](../../interface/application.js#L37) · Called from L48,304,338,369,440,1124,3657,4926,7689
- [parts.every argument 1 · 39:54](../../interface/application.js#L39) — Supplied to `parts.every` at L39. · Owner: isValidIpv4@37
- [parseIpv4AddressToNumber · 47:9](../../interface/application.js#L47) · Called from L57,64,3447,3448,3496
- [ip.split(…).reduce argument 1 · 49:41](../../interface/application.js#L49) — Supplied to `ip.split(…).reduce` at L49. · Owner: parseIpv4AddressToNumber@47
- [formatIpv4Address · 51:9](../../interface/application.js#L51) · Called from L3124,3303,3309,3328,3353,3384,3409,3435,3467,3468,3503,3506,3517,3858,3926,3928,4001,4961
- [\[24,16,8,0\].map argument 1 · 52:36](../../interface/application.js#L52) — Supplied to `[24,16,8,0].map` at L52. · Owner: formatIpv4Address@51
- [parseSupportedIpv4Subnet · 54:9](../../interface/application.js#L54) · Called from L64,67,3113,3296,3401,3433,3446,3466,3516,3908,3927,3952,4001,4947
- [isUsableHostAddressInSubnet · 63:9](../../interface/application.js#L63) · Called from L307,3109,3118,3661,3838,3965,4031,4927
- [isValidCidr24 · 67:9](../../interface/application.js#L67) · Called from L297,439,3645
- [hierarchyIpNumber · 71:1](../../interface/application.js#L71) · Called from L80,166
- [parts.every argument 1 · 73:39](../../interface/application.js#L73) — Supplied to `parts.every` at L73. · Owner: hierarchyIpNumber@71
- [parts.reduce argument 1 · 74:23](../../interface/application.js#L74) — Supplied to `parts.reduce` at L74. · Owner: hierarchyIpNumber@71
- [hierarchyIpString · 76:1](../../interface/application.js#L76) · Called from L83
- [\[24,16,8,0\].map argument 1 · 76:56](../../interface/application.js#L76) — Supplied to `[24,16,8,0].map` at L76. · Owner: hierarchyIpString@76
- [hierarchyParseCidr · 77:1](../../interface/application.js#L77) · Called from L96,159,3595,3857,3872,3898,3918,3932,3933,3953
- [hierarchyValidate · 85:1](../../interface/application.js#L85) · Called from L313,426,3611,3685,3937,3969
- [ancestor · 125:3](../../interface/application.js#L125) · Owner: hierarchyValidate@85 · Called from L143
- [independentNetworkInsideBlock · 135:3](../../interface/application.js#L135) · Owner: hierarchyValidate@85 · Called from L144
- [hierarchyValidateTypes · 150:1](../../interface/application.js#L150) · Called from L315,427,3611,3685
- [previewLegacyVlanOwnershipInApp · 181:9](../../interface/application.js#L181) · Called from L196,3192,3357
- [state.vlans.filter argument 1 · 182:39](../../interface/application.js#L182) — Supplied to `state.vlans.filter` at L182. · Owner: previewLegacyVlanOwnershipInApp@181
- [state.vlans.filter(…).map argument 1 · 182:66](../../interface/application.js#L182) — Supplied to `state.vlans.filter(…).map` at L182. · Owner: previewLegacyVlanOwnershipInApp@181
- [state.subnets.filter argument 1 · 183:54](../../interface/application.js#L183) — Supplied to `state.subnets.filter` at L183. · Owner: state.vlans.filter(…).map argument 1@182
- [reconcileLegacyVlanOwnership · 195:9](../../interface/application.js#L195) · Called from L9307
- [preview.filter argument 1 · 197:47](../../interface/application.js#L197) — Supplied to `preview.filter` at L197. · Owner: reconcileLegacyVlanOwnership@195
- [preview.some argument 1 · 202:30](../../interface/application.js#L202) — Supplied to `preview.some` at L202. · Owner: reconcileLegacyVlanOwnership@195
- [candidates.map argument 1 · 206:57](../../interface/application.js#L206) — Supplied to `candidates.map` at L206. · Owner: reconcileLegacyVlanOwnership@195
- [appState.vlans.map argument 1 · 207:49](../../interface/application.js#L207) — Supplied to `appState.vlans.map` at L207. · Owner: reconcileLegacyVlanOwnership@195
- [candidates.find argument 1 · 208:53](../../interface/application.js#L208) — Supplied to `candidates.find` at L208. · Owner: appState.vlans.map argument 1@207
- [migrateLegacyRackLocation · 233:9](../../interface/application.js#L233) · Called from L274
- [devices.map argument 1 · 235:32](../../interface/application.js#L235) — Supplied to `devices.map` at L235. · Owner: migrateLegacyRackLocation@233
- [normaliseLegacyRackAccessoryTypes · 247:9](../../interface/application.js#L247) · Called from L275
- [accessories.map argument 1 · 249:36](../../interface/application.js#L249) — Supplied to `accessories.map` at L249. · Owner: normaliseLegacyRackAccessoryTypes@247
- [normaliseState · 254:9](../../interface/application.js#L254) · Called from L8166,8494
- [state.devices.map argument 1 · 283:55](../../interface/application.js#L283) — Supplied to `state.devices.map` at L283. · Owner: normaliseState@254
- [state.devices.map argument 1 · 284:59](../../interface/application.js#L284) — Supplied to `state.devices.map` at L284. · Owner: normaliseState@254
- [\[...new Set(\[...state.deviceLocations, ...discoveredLocations, 'Unknown'\])\].filter argument 1 · 286:120](../../interface/application.js#L286) — Supplied to `[...new Set([...state.deviceLocations, ...discoveredLocations, 'Unknown'])].filter` at L286. · Owner: normaliseState@254
- [state.devices.forEach argument 1 · 289:35](../../interface/application.js#L289) — Supplied to `state.devices.forEach` at L289. · Owner: normaliseState@254
- [state.racks.some argument 1 · 345:61](../../interface/application.js#L345) — Supplied to `state.racks.some` at L345. · Owner: normaliseState@254
- [state.racks.find argument 1 · 350:51](../../interface/application.js#L350) — Supplied to `state.racks.find` at L350. · Owner: normaliseState@254
- [state.subnets.find argument 1 · 363:61](../../interface/application.js#L363) — Supplied to `state.subnets.find` at L363. · Owner: normaliseState@254
- [state.subnets.some argument 1 · 372:41](../../interface/application.js#L372) — Supplied to `state.subnets.some` at L372. · Owner: normaliseState@254
- [state.devices.find argument 1 · 408:54](../../interface/application.js#L408) — Supplied to `state.devices.find` at L408. · Owner: normaliseState@254
- [validateApplicationState · 423:9](../../interface/application.js#L423) · Called from L1910,8088,8335
- [appState.subnets.forEach argument 1 · 433:38](../../interface/application.js#L433) — Supplied to `appState.subnets.forEach` at L433. · Owner: validateApplicationState@423
- [appState.devices.forEach argument 1 · 449:38](../../interface/application.js#L449) — Supplied to `appState.devices.forEach` at L449. · Owner: validateApplicationState@423
- [appState.subnets.find argument 1 · 457:58](../../interface/application.js#L457) — Supplied to `appState.subnets.find` at L457. · Owner: appState.devices.forEach argument 1@449
- [appState.racks.find argument 1 · 466:54](../../interface/application.js#L466) — Supplied to `appState.racks.find` at L466. · Owner: appState.devices.forEach argument 1@449
- [Object.entries(…).forEach argument 1 · 473:60](../../interface/application.js#L473) — Supplied to `Object.entries(…).forEach` at L473. · Owner: validateApplicationState@423
- [appState.subnets.some argument 1 · 474:44](../../interface/application.js#L474) — Supplied to `appState.subnets.some` at L474. · Owner: Object.entries(…).forEach argument 1@473
- [loadStoredState · 490:9](../../interface/application.js#L490) · Called from L492
- [showStorageRecoveryBanner · 496:9](../../interface/application.js#L496) · Called from L8509
- [download.onclick · 511:32](../../interface/application.js#L511) · Owner: showStorageRecoveryBanner@496 · No resolved direct caller · Other refs interface/screens/migration.html:14; interface/screens/racks.html:14
- [setTimeout argument 1 · 515:28](../../interface/application.js#L515) — Supplied to `setTimeout` at L515. · Owner: download.onclick@511
- [reset.onclick · 520:29](../../interface/application.js#L520) · Owner: showStorageRecoveryBanner@496 · No resolved direct caller · Other refs interface/screens/migration.html:14; interface/screens/racks.html:14
- [caffootThemePreference · 561:9](../../interface/application.js#L561) · Called from L569,594,7885,11092
- [caffootApplyTheme · 568:9](../../interface/application.js#L568) · Called from L588,591,595
- [caffootSetTheme · 582:9](../../interface/application.js#L582) · Called from L603,9395
- [onSystemThemeChange · 593:41](../../interface/application.js#L593) · No resolved direct caller
- [toggleDarkMode · 602:9](../../interface/application.js#L602) · Called from L9394,9475
- [readAuditHistory · 609:9](../../interface/application.js#L609) · Called from L610
- [auditChanges · 613:9](../../interface/application.js#L613) · Called from L651
- [Array.isArray(before\[key\]) ? before\[key\] : \[\].map argument 1 · 622:90](../../interface/application.js#L622) — Supplied to `Array.isArray(before[key]) ? before[key] : [].map` at L622. · Owner: auditChanges@613
- [Array.isArray(after\[key\]) ? after\[key\] : \[\].map argument 1 · 623:89](../../interface/application.js#L623) — Supplied to `Array.isArray(after[key]) ? after[key] : [].map` at L623. · Owner: auditChanges@613
- [\[...new Set(\[...Object.keys(old),...Object.keys(item)\])\].filter argument 1 · 629:37](../../interface/application.js#L629) — Supplied to `[...new Set([...Object.keys(old),...Object.keys(item)])].filter` at L628. · Owner: auditChanges@613
- [\[...new Set(\[...Object.keys(oldIp\[ip\] || {}),...Object.keys(newIp\[ip\] || {})\])\].filter argument 1 · 642:33](../../interface/application.js#L642) — Supplied to `[...new Set([...Object.keys(oldIp[ip] &#124;&#124; {}),...Object.keys(newIp[ip] &#124;&#124; {})])].filter` at L641. · Owner: auditChanges@613
- [recordAudit · 650:9](../../interface/application.js#L650) · No resolved direct caller
- [restoreAuditAfterRolledBackOperation · 659:9](../../interface/application.js#L659) · Called from L8512
- [exportAuditHistory · 671:9](../../interface/application.js#L671) · Called from L9367
- [setTimeout argument 1 · 677:24](../../interface/application.js#L677) — Supplied to `setTimeout` at L677. · Owner: exportAuditHistory@671
- [auditRecordPresentation · 685:9](../../interface/application.js#L685) · Called from L757
- [safe · 688:22](../../interface/application.js#L688) · Owner: auditRecordPresentation@685 · Called from L698,699,701,704,707,708,715,720,711 · Other refs interface/screens/settings.html:46,61; interface/screens/migration.html:1,7; interface/screens/shared.html:53,61,161,169
- [recordedId · 711:28](../../interface/application.js#L711) · Owner: auditRecordPresentation@685 · Called from L714,719,723
- [auditVisibleRows · 741:9](../../interface/application.js#L741) · Called from L793,856,1045
- [change.fields.filter argument 1 · 759:74](../../interface/application.js#L759) — Supplied to `change.fields.filter` at L759. · Owner: auditVisibleRows@741
- [auditDate · 765:9](../../interface/application.js#L765) · Called from L788,796,1085
- [auditAssetPanels · 769:9](../../interface/application.js#L769) · Called from L804,856
- [\[...assetGroups.entries()\].filter argument 1 · 776:58](../../interface/application.js#L776) — Supplied to `[...assetGroups.entries()].filter` at L776. · Owner: auditAssetPanels@769
- [history.some argument 1 · 776:93](../../interface/application.js#L776) — Supplied to `history.some` at L776. · Owner: \[...assetGroups.entries()\].filter argument 1@776
- [\[...assetGroups.entries()\].filter(…).map argument 1 · 778:18](../../interface/application.js#L778) — Supplied to `[...assetGroups.entries()].filter(…).map` at L776. · Owner: auditAssetPanels@769
- [assets.some argument 1 · 779:27](../../interface/application.js#L779) — Supplied to `assets.some` at L779. · Owner: auditAssetPanels@769
- [assets.map argument 1 · 780:33](../../interface/application.js#L780) — Supplied to `assets.map` at L780. · Owner: auditAssetPanels@769
- [history.map argument 1 · 782:38](../../interface/application.js#L782) — Supplied to `history.map` at L782. · Owner: assets.map argument 1@780
- [assets.find argument 1 · 785:36](../../interface/application.js#L785) — Supplied to `assets.find` at L785. · Owner: auditAssetPanels@769
- [timeline.map argument 1 · 788:56](../../interface/application.js#L788) — Supplied to `timeline.map` at L788. · Owner: auditAssetPanels@769
- [renderAuditHTML · 792:9](../../interface/application.js#L792) · Called from L1598
- [rows.map argument 1 · 794:44](../../interface/application.js#L794) — Supplied to `rows.map` at L794. · Owner: renderAuditHTML@792
- [rows.map(…).filter argument 1 · 794:63](../../interface/application.js#L794) — Supplied to `rows.map(…).filter` at L794. · Owner: renderAuditHTML@792
- [rows.map argument 1 · 795:29](../../interface/application.js#L795) — Supplied to `rows.map` at L795. · Owner: renderAuditHTML@792
- [rows.map argument 1 · 806:64](../../interface/application.js#L806) — Supplied to `rows.map` at L806. · Owner: renderAuditHTML@792
- [\[...new Set(rows.map(r=&gt;r.area))\].sort(…).map argument 1 · 806:88](../../interface/application.js#L806) — Supplied to `[...new Set(rows.map(r=>r.area))].sort(…).map` at L806. · Owner: renderAuditHTML@792
- [rows.map argument 1 · 807:66](../../interface/application.js#L807) — Supplied to `rows.map` at L807. · Owner: renderAuditHTML@792
- [\[...new Set(rows.map(r=&gt;r.action))\].sort(…).map argument 1 · 807:92](../../interface/application.js#L807) — Supplied to `[...new Set(rows.map(r=>r.action))].sort(…).map` at L807. · Owner: renderAuditHTML@792
- [names.map argument 1 · 808:54](../../interface/application.js#L808) — Supplied to `names.map` at L808. · Owner: renderAuditHTML@792
- [rows.filter argument 1 · 813:81](../../interface/application.js#L813) — Supplied to `rows.filter` at L813. · Owner: renderAuditHTML@792
- [rows.filter argument 1 · 814:79](../../interface/application.js#L814) — Supplied to `rows.filter` at L814. · Owner: renderAuditHTML@792
- [hydrateAudit · 818:9](../../interface/application.js#L818) · Called from L1640
- [root.querySelectorAll(…).forEach argument 1 · 820:55](../../interface/application.js#L820) — Supplied to `root.querySelectorAll(…).forEach` at L820. · Owner: hydrateAudit@818
- [root.querySelectorAll(…).forEach argument 1 · 824:56](../../interface/application.js#L824) — Supplied to `root.querySelectorAll(…).forEach` at L824. · Owner: hydrateAudit@818
- [applyAuditFilters · 827:9](../../interface/application.js#L827) · Called from L846,850,9363
- [root.querySelectorAll(…).forEach argument 1 · 834:83](../../interface/application.js#L834) — Supplied to `root.querySelectorAll(…).forEach` at L834. · Owner: applyAuditFilters@827
- [document.addEventListener argument 2 · 844:43](../../interface/application.js#L844) — Supplied to `document.addEventListener` at [844](../../interface/application.js#L844) for `input`.
- [document.addEventListener argument 2 · 848:44](../../interface/application.js#L848) — Supplied to `document.addEventListener` at [848](../../interface/application.js#L848) for `change`.
- [document.addEventListener argument 2 · 852:43](../../interface/application.js#L852) — Supplied to `document.addEventListener` at [852](../../interface/application.js#L852) for `input`.
- [document.addEventListener argument 2 · 860:45](../../interface/application.js#L860) — Supplied to `document.addEventListener` at [860](../../interface/application.js#L860) for `keydown`.
- [closeAuditDetail · 866:9](../../interface/application.js#L866) · Called from L863,9354
- [auditFieldLabel · 896:9](../../interface/application.js#L896) · Called from L936,1066,1069,1077,1078
- [auditValueObject · 902:9](../../interface/application.js#L902) · Called from L903,923,929,952,968,979,988,1005,1008,989,994,1016,1035,1050,1052
- [auditOwnValue · 903:9](../../interface/application.js#L903) · Called from L1066,1078
- [auditValuesEqual · 904:9](../../interface/application.js#L904) · Called from L908,928,973,1022,1053
- [keys.every argument 1 · 908:70](../../interface/application.js#L908) — Supplied to `keys.every` at L908. · Owner: auditValuesEqual@904
- [auditReadableValue · 911:9](../../interface/application.js#L911) · Called from L946,1081
- [auditReadableRows · 927:9](../../interface/application.js#L927) · Called from L939,1066,1078,1079
- [shape · 929:23](../../interface/application.js#L929) · Owner: auditReadableRows@927 · Called from L930
- [children · 932:26](../../interface/application.js#L932) · Owner: auditReadableRows@927 · Called from L948,949 · Other refs interface/screens/navigation.html:18,23,29
- [keys.flatMap argument 1 · 935:33](../../interface/application.js#L935) — Supplied to `keys.flatMap` at L935. · Owner: children@932
- [auditSupplierValue · 951:9](../../interface/application.js#L951) · Called from L1062
- [auditDiffRow · 963:9](../../interface/application.js#L963) · Called from L946,973,1022,1032,1039,1062,1081
- [auditAccessDifferences · 966:9](../../interface/application.js#L966) · Called from L1066
- [own · 968:21](../../interface/application.js#L968) · Owner: auditAccessDifferences@966 · Called from L980,993,1003 · Other refs interface/screens/settings.html:66; interface/screens/migration.html:7; interface/screens/devices.html:116; interface/screens/users.html:48
- [text · 969:22](../../interface/application.js#L969) · Owner: auditAccessDifferences@966 · Called from L989 · Other refs interface/screens/device-details.html:2,3,5,6,16,30,32,34,36,40,43,59,60,63,64,66,69,74,75,82,83,85,87,92,94,102,103,104,106,107,109,111,112,113,116,118,119,120,121,125,127,130,139,148,149,151,154,159,160,161,162,165,172,173,175,179,180,186,187,189,190,192,201,202,203,204,205,212,213,215; interface/screens/navigation.html:9,11,12,15,19,20,23,26,30,33,35,36,48; interface/screens/settings.html:1,79,86,93,170,213,215,266,283,299; interface/screens/device-inventory.html:31; interface/screens/migration.html:10,11,12,13,14,17,21,23,25; interface/screens/dashboard.html:50,51,61,63,66,104,105,106,107; interface/screens/device-management.html:20,41,46,48,52,54,56,67,78,83,85,87,89,91,93,95,97,107,112,116,118,120,124,126,128,130,132,143,145,147,149,151,153,174,203,207,211,217,220,221,223,226,230,233,235,237,242,245,246,248,256,257,259,260,261,263; interface/screens/devices.html:9,11,12,14,17,55,139,146,175,253,265,269,271; interface/screens/racks.html:14,18,20,22,24,26,36,42,46,50,71,85,86,89,90,91,220,221,223,224,237,238,267,298,303,305; interface/screens/shared.html:1,3,5,6,7,8,43,47,49,51,53,60,61,63,66,69,76,83,89,90,93,100,101,106,110,115,159,161,162,168; interface/screens/ipam.html:4,5,10,12,14,16,47,54,55,58,59,60,64,71,73,74,78,79,83,84,90,92,93,102,104,105,107,108,128,132,134,136,138,146,151,153,157,159,167,168,178,181,187,189,191,193,204,206,208,221,222,224,226,227,229,231,233,239,245,246,252,253,262,263,265,266,288,289,298,299,322,325,387,390,399,409,425,451,454; interface/screens/users.html:59,65; interface/screens/my-account.html:1,3,5,7,9,45,82,84,114
- [add · 972:21](../../interface/application.js#L972) · Owner: auditAccessDifferences@966 · Called from L980,984,989,998,1001,1009,1012,1014,1015,1019,1021 · Other refs interface/screens/device-details.html:113; interface/screens/settings.html:172,264,282; interface/screens/device-management.html:52,87,126,147,177,221,235,246,271,273,275,277; interface/screens/devices.html:251; interface/screens/shared.html:157; interface/screens/users.html:9,32
- [level · 976:23](../../interface/application.js#L976) · Owner: auditAccessDifferences@966 · Called from L980,1012,1017
- [grants · 978:24](../../interface/application.js#L978) · Owner: auditAccessDifferences@966 · Called from L985 · Other refs interface/screens/shared.html:38; interface/screens/users.html:3; interface/screens/my-account.html:74,121
- [add argument 4 · 980:126](../../interface/application.js#L980) — Supplied to `add` at L980. · Owner: grants@978
- [roleFields · 983:28](../../interface/application.js#L983) · Owner: auditAccessDifferences@966 · Called from L992,999
- [add argument 4 · 989:46](../../interface/application.js#L989) — Supplied to `add` at [989](../../interface/application.js#L989) for `Recorded role`. · Owner: auditAccessDifferences@966
- [\[...before.roles,...after.roles\].every argument 1 · 994:112](../../interface/application.js#L994) — Supplied to `[...before.roles,...after.roles].every` at L994. · Owner: auditAccessDifferences@966
- [before.roles.map argument 1 · 995:51](../../interface/application.js#L995) — Supplied to `before.roles.map` at L995. · Owner: auditAccessDifferences@966
- [after.roles.map argument 1 · 995:95](../../interface/application.js#L995) — Supplied to `after.roles.map` at L995. · Owner: auditAccessDifferences@966
- [add argument 4 · 998:74](../../interface/application.js#L998) — Supplied to `add` at L998. · Owner: auditAccessDifferences@966
- [add argument 4 · 1001:66](../../interface/application.js#L1001) — Supplied to `add` at [1001](../../interface/application.js#L1001) for `Role membership`. · Owner: auditAccessDifferences@966
- [add argument 4 · 1009:39](../../interface/application.js#L1009) — Supplied to `add` at L1009. · Owner: auditAccessDifferences@966
- [add argument 4 · 1012:61](../../interface/application.js#L1012) — Supplied to `add` at L1012. · Owner: auditAccessDifferences@966
- [add argument 4 · 1015:80](../../interface/application.js#L1015) — Supplied to `add` at L1015. · Owner: auditAccessDifferences@966
- [v.every argument 1 · 1016:45](../../interface/application.js#L1016) — Supplied to `v.every` at L1016. · Owner: add argument 4@1015
- [v.map argument 1 · 1017:28](../../interface/application.js#L1017) — Supplied to `v.map` at L1017. · Owner: add argument 4@1015
- [add argument 4 · 1019:51](../../interface/application.js#L1019) — Supplied to `add` at [1019](../../interface/application.js#L1019) for `Section access`. · Owner: auditAccessDifferences@966
- [auditDepartmentDifferences · 1025:9](../../interface/application.js#L1025) · Called from L1058
- [ids.every argument 1 · 1031:48](../../interface/application.js#L1031) — Supplied to `ids.every` at L1031. · Owner: auditDepartmentDifferences@1025
- [names.filter argument 1 · 1035:85](../../interface/application.js#L1035) — Supplied to `names.filter` at L1035. · Owner: auditDepartmentDifferences@1025
- [showAuditDetail · 1044:9](../../interface/application.js#L1044) — Builds template markup using `"audit-trail/fields-1"`. · Called from L9352
- [changed · 1053:25](../../interface/application.js#L1053) · Owner: showAuditDetail@1044 · Called from L1061,1064 · Other refs interface/screens/device-management.html:97; interface/screens/racks.html:303; interface/screens/shared.html:124; interface/screens/audit-trail.html:2; interface/screens/my-account.html:44
- [keys.filter argument 1 · 1064:45](../../interface/application.js#L1064) — Supplied to `keys.filter` at L1064. · Owner: showAuditDetail@1044
- [keys.filter(…).flatMap argument 1 · 1065:24](../../interface/application.js#L1065) — Supplied to `keys.filter(…).flatMap` at L1064. · Owner: showAuditDetail@1044
- [row.fields.map argument 1 · 1069:142](../../interface/application.js#L1069) — Supplied to `row.fields.map` at L1069. · Owner: showAuditDetail@1044
- [\[\['Internal Record ID',row.canonicalId\],\['Record Name Source',row.labelSource\],\['Original recorded l.map argument 1 · 1076:20](../../interface/application.js#L1076) — Supplied to `[['Internal Record ID',row.canonicalId],['Record Name Source',row.labelSource],['Original recorded l.map` at L1075. · Owner: showAuditDetail@1044
- [row.fields.map argument 1 · 1077:126](../../interface/application.js#L1077) — Supplied to `row.fields.map` at L1077. · Owner: showAuditDetail@1044
- [keys.flatMap argument 1 · 1078:47](../../interface/application.js#L1078) — Supplied to `keys.flatMap` at L1078. · Owner: showAuditDetail@1044
- [nextRenderUsers · 1101:31](../../interface/application.js#L1101) · Called from L1599
- [nextRenderAccount · 1103:33](../../interface/application.js#L1103) · Called from L1612
- [hydrateAccount · 1104:30](../../interface/application.js#L1104) · Called from L1639
- [removeAccountPhoto · 1105:34](../../interface/application.js#L1105) · Called from L9397
- [saveState · 1108:9](../../interface/application.js#L1108) · Called from L8492
- [getDeviceById · 1111:9](../../interface/application.js#L1111) · Called from L476,3333,3413,4235,4276,4287,5265,7275,7625,7640,7653,7658,7659,7662,7679,7680,7681,7723,7737,7754,7660,7814,7823,7824,10167,10584
- [appState.devices.find argument 1 · 1112:42](../../interface/application.js#L1112) — Supplied to `appState.devices.find` at L1112. · Owner: getDeviceById@1111
- [findDeviceUsingIp · 1115:9](../../interface/application.js#L1115) · Called from L1124,1130,4228,4233,4249,7694
- [appState.devices.find argument 1 · 1117:42](../../interface/application.js#L1117) — Supplied to `appState.devices.find` at L1117. · Owner: findDeviceUsingIp@1115
- [setDevicePrimaryIp · 1120:9](../../interface/application.js#L1120) · Called from L7767,7774
- [appState.subnets.some argument 1 · 1140:44](../../interface/application.js#L1140) — Supplied to `appState.subnets.some` at L1140. · Owner: setDevicePrimaryIp@1120
- [syncDeviceIpamRecord · 1179:9](../../interface/application.js#L1179) · Called from L7767,7774
- [isRackMountedDevice · 1192:9](../../interface/application.js#L1192) · Called from L1324,1720,1822,1870,1942,2042,2071,2132,2239,5129,5269,8666
- [getDeviceShelfAssociationError · 1195:9](../../interface/application.js#L1195) · Called from L339,462,7712,8294
- [state.rackAccessories||\[\].find argument 1 · 1200:58](../../interface/application.js#L1200) — Supplied to `state.rackAccessories&#124;&#124;[].find` at L1200. · Owner: getDeviceShelfAssociationError@1195
- [state.racks.some argument 1 · 1203:34](../../interface/application.js#L1203) — Supplied to `state.racks.some` at L1203. · Owner: getDeviceShelfAssociationError@1195
- [\['face','rackUStart','rackUEnd','rackUHeight'\].some argument 1 · 1204:68](../../interface/application.js#L1204) — Supplied to `['face','rackUStart','rackUEnd','rackUHeight'].some` at L1204. · Owner: getDeviceShelfAssociationError@1195
- [getRackShelfLocation · 1207:9](../../interface/application.js#L1207) · Called from L1284,5178,5185
- [appState.rackAccessories||\[\].find argument 1 · 1209:61](../../interface/application.js#L1209) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L1209. · Owner: getRackShelfLocation@1207
- [appState.racks.find argument 1 · 1210:44](../../interface/application.js#L1210) — Supplied to `appState.racks.find` at L1210. · Owner: getRackShelfLocation@1207
- [initialiseDeviceShelfFields · 1213:9](../../interface/application.js#L1213) — Connects browser interaction callbacks and their local state. · Called from L7253
- [\[...rack.options\].some argument 1 · 1222:50](../../interface/application.js#L1222) — Supplied to `[...rack.options].some` at L1222. · Owner: initialiseDeviceShelfFields@1213
- [rack.addEventListener argument 2 · 1225:44](../../interface/application.js#L1225) — Supplied to `rack.addEventListener` at [1225](../../interface/application.js#L1225) for `change`. · Owner: initialiseDeviceShelfFields@1213
- [shelf.addEventListener argument 2 · 1226:45](../../interface/application.js#L1226) — Supplied to `shelf.addEventListener` at [1226](../../interface/application.js#L1226) for `change`. · Owner: initialiseDeviceShelfFields@1213
- [refreshDeviceShelfFields · 1229:9](../../interface/application.js#L1229) · Called from L1225,1227,1276,5073
- [\[...shelf.options\].some argument 1 · 1238:49](../../interface/application.js#L1238) — Supplied to `[...shelf.options].some` at L1238. · Owner: refreshDeviceShelfFields@1229
- [openRackShelfCreation · 1247:9](../../interface/application.js#L1247) · Called from L1276,1288
- [appState.racks.some argument 1 · 1249:37](../../interface/application.js#L1249) — Supplied to `appState.racks.some` at L1249. · Owner: openRackShelfCreation@1247
- [returnFromRackShelfCreation · 1261:9](../../interface/application.js#L1261) · Called from L4443,8770
- [createRackShelfFromDevice · 1271:9](../../interface/application.js#L1271) · Called from L9262
- [openRackShelfCreation argument 2 · 1276:42](../../interface/application.js#L1276) — Supplied to `openRackShelfCreation` at L1276. · Owner: createRackShelfFromDevice@1271
- [openRackShelfRemovalReview · 1278:9](../../interface/application.js#L1278) — Builds template markup using `"racks/shelf-removal-review-1"`. · Called from L8777
- [options · 1284:27](../../interface/application.js#L1284) · Owner: openRackShelfRemovalReview@1278 · Called from L1287,1289 · Other refs interface/screens/device-details.html:109,115; interface/screens/settings.html:3; interface/screens/device-management.html:29,106,284
- [appState.rackAccessories||\[\].filter argument 1 · 1284:186](../../interface/application.js#L1284) — Supplied to `appState.rackAccessories&#124;&#124;[].filter` at L1284. · Owner: options@1284
- [appState.rackAccessories||\[\].filter(…).map argument 1 · 1284:222](../../interface/application.js#L1284) — Supplied to `appState.rackAccessories&#124;&#124;[].filter(…).map` at L1284. · Owner: options@1284
- [appState.racks.map argument 1 · 1287:276](../../interface/application.js#L1287) — Supplied to `appState.racks.map` at L1287. · Owner: openRackShelfRemovalReview@1278
- [row.querySelector(…).addEventListener argument 2 · 1288:92](../../interface/application.js#L1288) — Supplied to `row.querySelector(…).addEventListener` at [1288](../../interface/application.js#L1288) for `click`. · Owner: openRackShelfRemovalReview@1278
- [openRackShelfCreation argument 2 · 1288:170](../../interface/application.js#L1288) — Supplied to `openRackShelfCreation` at L1288. · Owner: row.querySelector(…).addEventListener argument 2@1288
- [form.addEventListener argument 2 · 1293:45](../../interface/application.js#L1293) — Supplied to `form.addEventListener` at [1293](../../interface/application.js#L1293) for `invalid`. · Owner: openRackShelfRemovalReview@1278
- [form.addEventListener argument 2 · 1294:44](../../interface/application.js#L1294) — Supplied to `form.addEventListener` at [1294](../../interface/application.js#L1294) for `submit`. · Owner: openRackShelfRemovalReview@1278
- [review.devices.map argument 1 · 1296:50](../../interface/application.js#L1296) — Supplied to `review.devices.map` at L1296. · Owner: form.addEventListener argument 2@1294
- [\[...rows.querySelectorAll('\[data-shelf-device-choice\]')\].find argument 1 · 1296:128](../../interface/application.js#L1296) — Supplied to `[...rows.querySelectorAll('[data-shelf-device-choice]')].find` at L1296. · Owner: review.devices.map argument 1@1296
- [appState.rackAccessories||\[\].find argument 1 · 1298:69](../../interface/application.js#L1298) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L1298. · Owner: review.devices.map argument 1@1296
- [validateRackPlacement · 1305:9](../../interface/application.js#L1305) · Called from L2060,4758,4845,4883,5058,5289,7705,8826,9057,9289
- [appState.racks.find argument 1 · 1306:46](../../interface/application.js#L1306) — Supplied to `appState.racks.find` at L1306. · Owner: validateRackPlacement@1305
- [appState.devices.some argument 1 · 1323:52](../../interface/application.js#L1323) — Supplied to `appState.devices.some` at L1323. · Owner: validateRackPlacement@1305
- [appState.rackAccessories || \[\].some argument 1 · 1334:55](../../interface/application.js#L1334) — Supplied to `appState.rackAccessories &#124;&#124; [].some` at L1334. · Owner: validateRackPlacement@1305
- [showNotification · 1341:9](../../interface/application.js#L1341) · Called from L1301,1389,2449,2484,2485,2488,2664,2666,2671,3808,3982,4024,5811,5885,5960,8767,10549,10614,11246
- [setTimeout argument 1 · 1352:44](../../interface/application.js#L1352) — Supplied to `setTimeout` at L1352. · Owner: showNotification@1341
- [showToast · 1355:9](../../interface/application.js#L1355) · Called from L199,203,214,225,657,668,1108,1248,1249,1280,1409,2033,2066,2089,2118,2437,2461,2464,2491,2492,2631,2638,2639,2674,2675,2756,2757,2772,2775,2776,2782,2784,2785,2812,2816,2818,2848,2849,2856,2857,2862,2865,2866,3047,3048,3050,3052,3054,3058,3391,3434,3449,3455,3479,3482,3582,4086,4110,4116,4125,4161,4179,4187,4192,4211,4220,4229,4251,4259,4265,4278,4297,4622,4636,4642,4667,4688,4699,4707,4807,4810,4814,4867,4871,4877,4885,4900,4919,5126,5195,5201,5209,5215,5238,5253,5266,5364,5365,5374,5389,5393,5394,5464,5465,5472,5598,5599,5600,5607,5645,5916,6000,7434,7453,7494,7510,7514,7567,7569,7630,7631,7632,7642,7662,7663,7664,7673,7682,7684,7685,7686,7687,7688,7689,7690,7693,7694,7698,7703,7706,7767,7774,7787,7812,7815,7825,7843,7851,7948,8126,8217,8519,8683,8756,8760,8797,8809,8813,8822,8827,8838,8984,8989,9288,9397,9569,9988,10022,10058,10117,10161,10303,10340,10349,10412,10413,10418,10426,10436,10439,10442,10448,10458,10461,10464,10470,10480,10483,10486,10492,10510,10511,10570,10573,10600,10624,10625,10633,10642,10652,10662,10666,10668,10670,10684,10689,10697,10707,10713,10716,10724,10736,10748,10767,10774,10778,10793,10796,10799,10815,10824,10827,10830,10858,10861,10865,10873,10877,10881,10897,11054,11134,11251,11260,11448,11494,11512,11560,11577,11622,11624,11638,11649,11655,11659,11673,11678,11711,11737,11738,11759,11760,11769,11782,11812,11869,11870,11873,11892,11904,11905,11910,11944,11949,11953,11975,12021,12038,12045,12048,12057,12079
- [rules.find argument 1 · 1380:42](../../interface/application.js#L1380) — Supplied to `rules.find` at L1380. · Owner: showToast@1355
- [document.addEventListener argument 2 · 1394:46](../../interface/application.js#L1394) — Supplied to `document.addEventListener` at [1394](../../interface/application.js#L1394) for `invalid`.
- [queueMicrotask argument 1 · 1401:28](../../interface/application.js#L1401) — Supplied to `queueMicrotask` at L1401. · Owner: document.addEventListener argument 2@1394
- [\[...form.elements\].find argument 1 · 1403:53](../../interface/application.js#L1403) — Supplied to `[...form.elements].find` at L1403. · Owner: queueMicrotask argument 1@1401
- [document.addEventListener argument 2 · 1416:44](../../interface/application.js#L1416) — Supplied to `document.addEventListener` at [1416](../../interface/application.js#L1416) for `input`.
- [document.querySelectorAll(…).forEach argument 1 · 1420:90](../../interface/application.js#L1420) — Supplied to `document.querySelectorAll(…).forEach` at L1420. · Owner: document.addEventListener argument 2@1416
- [document.addEventListener argument 2 · 1430:44](../../interface/application.js#L1430) — Supplied to `document.addEventListener` at [1430](../../interface/application.js#L1430) for `input`.
- [toggleSidebar · 1439:9](../../interface/application.js#L1439) · Called from L9427
- [switchTab · 1458:9](../../interface/application.js#L1458) · Called from L2817,3786,4433,4675,5246,7445,7458,9154,9155,9157,9158,9159,9165,9167,9168,9169,9170,9171,9172,9173,9320,9321,9327,9338,9341,9342,9343,9344,9381,9382,9384,9387,9388,9389,9390,9391,9392,9406,9410,9412,9414,9431,9438,9446,9453,9457,9458,9459,9460,9461,9462,9465,9467,9468,9469,9470,9471,9472,9473,9474
- [document.querySelectorAll(…).forEach argument 1 · 1461:79](../../interface/application.js#L1461) — Supplied to `document.querySelectorAll(…).forEach` at L1461. · Owner: switchTab@1458
- [inlineJsArg · 1502:9](../../interface/application.js#L1502) · No resolved direct caller
- [browserStorageWarning · 1510:9](../../interface/application.js#L1510) — Builds template markup using `"shared/browser-storage-warning-3"`, `"shared/browser-storage-warning-1"`, `"shared/browser-storage-warning-2"`. · No resolved direct caller
- [acknowledgeBrowserStorageNotice · 1513:9](../../interface/application.js#L1513) · Called from L9373
- [renderSectionTabIcon · 1519:9](../../interface/application.js#L1519) · Called from L1527,2158,2296
- [renderSectionHeader · 1525:9](../../interface/application.js#L1525) — Builds template markup using `"shared/render-section-header-1"`, `"shared/render-section-header-2"`, `"shared/render-section-header-3"`, `"shared/render-section-header-4"`. · Called from L1616
- [tab · 1526:25](../../interface/application.js#L1526) · Owner: renderSectionHeader@1525 · Called from L1535,1539,1543,1547 · Other refs interface/screens/navigation.html:11,12,15,19,20,23,26,30,33,35,48; interface/screens/settings.html:5,24,25,26,27,28,29,123,136,142,143,145,191,224,232,233,234,236,260,278; interface/screens/dashboard.html:45,57,111,152,167,181,195,201,204,227,263; interface/screens/devices.html:91,92,93,94,95,162,169,175,179,195,203,206,212,217,277; interface/screens/audit-trail.html:5,6,7,15,26,31; interface/screens/ipam.html:117,245,246; interface/screens/users.html:48; interface/screens/service-desk.html:96,97,99; interface/screens/my-account.html:14,15,17,18,57,58
- [options.map argument 1 · 1535:94](../../interface/application.js#L1535) — Supplied to `options.map` at L1535. · Owner: renderSectionHeader@1525
- [options.map argument 1 · 1539:94](../../interface/application.js#L1539) — Supplied to `options.map` at L1539. · Owner: renderSectionHeader@1525
- [options.map argument 1 · 1543:94](../../interface/application.js#L1543) — Supplied to `options.map` at L1543. · Owner: renderSectionHeader@1525
- [options.map argument 1 · 1547:94](../../interface/application.js#L1547) — Supplied to `options.map` at L1547. · Owner: renderSectionHeader@1525
- [revealSectionTab · 1553:9](../../interface/application.js#L1553) · Called from L1564,1570,1576,5230
- [revealActiveSectionTabs · 1560:9](../../interface/application.js#L1560) · Called from L1568,1646
- [container.querySelectorAll(…).forEach argument 1 · 1561:97](../../interface/application.js#L1561) — Supplied to `container.querySelectorAll(…).forEach` at L1561. · Owner: revealActiveSectionTabs@1560
- [window.addEventListener argument 2 · 1567:42](../../interface/application.js#L1567) — Supplied to `window.addEventListener` at [1567](../../interface/application.js#L1567) for `resize`.
- [document.addEventListener argument 2 · 1572:45](../../interface/application.js#L1572) — Supplied to `document.addEventListener` at [1572](../../interface/application.js#L1572) for `focusin`.
- [renderContent · 1580:9](../../interface/application.js#L1580) — Connects browser interaction callbacks and their local state. · Called from L228,589,1300,1489,1517,1796,2035,2229,2301,2463,2492,2639,2675,2757,2776,2785,2857,2866,3396,3487,3624,3789,4027,4196,4219,4221,4269,4301,4679,4701,4801,4905,4921,5212,5394,5646,7806,7952,8518,8570,8578,8592,8595,8598,8603,8606,8607,8610,8771,8800,8870,9153,9156,9278,9279,9280,9281,9282,9284,9304,9312,9313,9314,9315,9316,9317,9318,9319,9348,9357,9394,9421,9466,9620,10569,10661,10683,10688,10706,10712,10745,10857,11051,11133,11523,11553,11710,11758,11900,11909,11943,12038,12045,12056,12079
- [\[...container.querySelectorAll('.subnav,.tabs,.audit-tabs,.intelligence-tabs')\].map argument 1 · 1587:103](../../interface/application.js#L1587) — Supplied to `[...container.querySelectorAll('.subnav,.tabs,.audit-tabs,.intelligence-tabs')].map` at L1587. · Owner: renderContent@1580
- [\[...container.children\].forEach argument 1 · 1622:49](../../interface/application.js#L1622) — Supplied to `[...container.children].forEach` at L1622. · Owner: renderContent@1580
- [window.caffootLifecycle.bindDashboard argument 3 · 1633:92](../../interface/application.js#L1633) — Supplied to `window.caffootLifecycle.bindDashboard` at L1632. · Owner: renderContent@1580
- [container.querySelectorAll(…).forEach argument 1 · 1643:96](../../interface/application.js#L1643) — Supplied to `container.querySelectorAll(…).forEach` at L1643. · Owner: renderContent@1580
- [updateScrollHint · 1649:42](../../interface/application.js#L1649) · Owner: renderContent@1580 · Called from L1653
- [planDeviceIpAllocationIntegrityRepairs · 1660:9](../../interface/application.js#L1660) · Called from L10659
- [state.subnets.some argument 1 · 1670:40](../../interface/application.js#L1670) — Supplied to `state.subnets.some` at L1670. · Owner: planDeviceIpAllocationIntegrityRepairs@1660
- [Object.entries(…).some argument 1 · 1680:63](../../interface/application.js#L1680) — Supplied to `Object.entries(…).some` at L1680. · Owner: planDeviceIpAllocationIntegrityRepairs@1660
- [state.devices.some argument 1 · 1686:55](../../interface/application.js#L1686) — Supplied to `state.devices.some` at L1686. · Owner: planDeviceIpAllocationIntegrityRepairs@1660
- [state.devices.some argument 1 · 1688:66](../../interface/application.js#L1688) — Supplied to `state.devices.some` at L1688. · Owner: planDeviceIpAllocationIntegrityRepairs@1660
- [state.racks.some argument 1 · 1691:76](../../interface/application.js#L1691) — Supplied to `state.racks.some` at L1691. · Owner: planDeviceIpAllocationIntegrityRepairs@1660
- [previewInventoryIntegrityRepairs · 1695:9](../../interface/application.js#L1695) · Called from L9398
- [applyPreviewedInventoryIntegrityRepairs · 1699:9](../../interface/application.js#L1699) · Called from L9399
- [renderIntegrityRepairPreviewHtml · 1703:9](../../interface/application.js#L1703) — Builds template markup using `"shared/render-integrity-repair-preview-html-7"`, `"shared/render-integrity-repair-preview-html-6"`, `"shared/render-integrity-repair-preview-html-2"`, `"shared/render-integrity-repair-preview-html-4"`, `"shared/render-integrity-repair-preview-html-5"`. · No resolved direct caller
- [preview.plan.fixes.map argument 1 · 1705:350](../../interface/application.js#L1705) — Supplied to `preview.plan.fixes.map` at L1705. · Owner: renderIntegrityRepairPreviewHtml@1703
- [preview.plan.blocked.map argument 1 · 1705:721](../../interface/application.js#L1705) — Supplied to `preview.plan.blocked.map` at L1705. · Owner: renderIntegrityRepairPreviewHtml@1703
- [buildInventoryReportData · 1709:9](../../interface/application.js#L1709) · Called from L1755,1781
- [racks.map argument 1 · 1718:38](../../interface/application.js#L1718) — Supplied to `racks.map` at L1718. · Owner: buildInventoryReportData@1709
- [devices.filter argument 1 · 1720:48](../../interface/application.js#L1720) — Supplied to `devices.filter` at L1720. · Owner: racks.map argument 1@1718
- [Array.isArray(appState.rackAccessories)?appState.rackAccessories:\[\].filter argument 1 · 1722:29](../../interface/application.js#L1722) — Supplied to `Array.isArray(appState.rackAccessories)?appState.rackAccessories:[].filter` at L1721. · Owner: racks.map argument 1@1718
- [occupancy · 1725:33](../../interface/application.js#L1725) · Owner: racks.map argument 1@1718 · Called from L1735 · Other refs interface/screens/dashboard.html:96
- [installed.filter argument 1 · 1726:52](../../interface/application.js#L1726) — Supplied to `installed.filter` at L1726. · Owner: occupancy@1725
- [installed.filter(…).reduce argument 1 · 1727:33](../../interface/application.js#L1727) — Supplied to `installed.filter(…).reduce` at L1726. · Owner: occupancy@1725
- [accessories.filter argument 1 · 1731:57](../../interface/application.js#L1731) — Supplied to `accessories.filter` at L1731. · Owner: occupancy@1725
- [accessories.filter(…).reduce argument 1 · 1732:33](../../interface/application.js#L1732) — Supplied to `accessories.filter(…).reduce` at L1731. · Owner: occupancy@1725
- [subnets.map argument 1 · 1739:42](../../interface/application.js#L1739) — Supplied to `subnets.map` at L1739. · Owner: buildInventoryReportData@1709
- [\[...locationCounts\].sort argument 1 · 1745:64](../../interface/application.js#L1745) — Supplied to `[...locationCounts].sort` at L1745. · Owner: buildInventoryReportData@1709
- [escapeCsvCellAndNeutraliseSpreadsheetFormula · 1748:9](../../interface/application.js#L1748) · No resolved direct caller
- [downloadInventoryReportCsv · 1754:9](../../interface/application.js#L1754) · Called from L9379
- [data.devices.map argument 1 · 1759:41](../../interface/application.js#L1759) — Supplied to `data.devices.map` at L1759. · Owner: downloadInventoryReportCsv@1754
- [appState.racks.find argument 1 · 1760:45](../../interface/application.js#L1760) — Supplied to `appState.racks.find` at L1760. · Owner: data.devices.map argument 1@1759
- [data.subnets.map argument 1 · 1764:41](../../interface/application.js#L1764) — Supplied to `data.subnets.map` at L1764. · Owner: downloadInventoryReportCsv@1754
- [data.racks.map argument 1 · 1769:39](../../interface/application.js#L1769) — Supplied to `data.racks.map` at L1769. · Owner: downloadInventoryReportCsv@1754
- [reports\[kind\].map argument 1 · 1773:50](../../interface/application.js#L1773) — Supplied to `reports[kind].map` at L1773. · Owner: downloadInventoryReportCsv@1754
- [setTimeout argument 1 · 1778:24](../../interface/application.js#L1778) — Supplied to `setTimeout` at L1778. · Owner: downloadInventoryReportCsv@1754
- [renderInventoryReportsHtml · 1780:9](../../interface/application.js#L1780) — Builds template markup using `"shared/render-inventory-reports-html-8"`, `"shared/render-inventory-reports-html-2"`, `"shared/render-inventory-reports-html-7"`. · Called from L9378
- [data.locations.map argument 1 · 1782:64](../../interface/application.js#L1782) — Supplied to `data.locations.map` at L1782. · Owner: renderInventoryReportsHtml@1780
- [data.subnets.filter argument 1 · 1783:51](../../interface/application.js#L1783) — Supplied to `data.subnets.filter` at L1783. · Owner: renderInventoryReportsHtml@1780
- [nextIntegrityRepairBridge?.canViewSection('Devices')?data.racks:\[\].filter argument 1 · 1784:105](../../interface/application.js#L1784) — Supplied to `nextIntegrityRepairBridge?.canViewSection('Devices')?data.racks:[].filter` at L1784. · Owner: renderInventoryReportsHtml@1780
- [\[\['devices','Devices CSV'\],\['subnets','Subnets CSV'\],\['racks','Racks CSV'\]\].map argument 1 · 1785:276](../../interface/application.js#L1785) — Supplied to `[['devices','Devices CSV'],['subnets','Subnets CSV'],['racks','Racks CSV']].map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [data.locations.map argument 1 · 1785:423](../../interface/application.js#L1785) — Supplied to `data.locations.map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [data.subnets.map argument 1 · 1785:684](../../interface/application.js#L1785) — Supplied to `data.subnets.map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [data.racks.map argument 1 · 1785:1334](../../interface/application.js#L1785) — Supplied to `data.racks.map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [warnSubnets.map argument 1 · 1785:1775](../../interface/application.js#L1785) — Supplied to `warnSubnets.map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [warnRacks.map argument 1 · 1785:1837](../../interface/application.js#L1785) — Supplied to `warnRacks.map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [\['Devices','IPAM','Racks'\].map argument 1 · 1785:2053](../../interface/application.js#L1785) — Supplied to `['Devices','IPAM','Racks'].map` at L1785. · Owner: renderInventoryReportsHtml@1780
- [document.addEventListener argument 2 · 1791:45](../../interface/application.js#L1791) — Supplied to `document.addEventListener` at [1791](../../interface/application.js#L1791) for `change`.
- [document.addEventListener argument 2 · 1799:45](../../interface/application.js#L1799) — Supplied to `document.addEventListener` at [1799](../../interface/application.js#L1799) for `keydown`.
- [renderDashboardHTML · 1809:9](../../interface/application.js#L1809) — Builds template markup using `"dashboard/dashboard-activity-filter-controls-html-1"`, `"dashboard/dashboard-alert-filter-controls-html-1"`, `"dashboard/network-snapshot-1"`, `"dashboard/quick-actions-1"`, `"devices/device-rows-2"`, `"dashboard/type-rows-2"`, `"ipam/subnet-rows-2"`, `"dashboard/network-insights-4"`, `"dashboard/render-dashboard-html-10"`, `"dashboard/render-dashboard-html-1"`, `"dashboard/render-dashboard-html-5"`, `"dashboard/render-dashboard-html-8"`, `"dashboard/render-dashboard-html-9"`. · Called from L1594
- [\['Devices','IPAM','Racks'\].map argument 1 · 1810:84](../../interface/application.js#L1810) — Supplied to `['Devices','IPAM','Racks'].map` at L1810. · Owner: renderDashboardHTML@1809
- [devices.filter argument 1 · 1816:50](../../interface/application.js#L1816) — Supplied to `devices.filter` at L1816. · Owner: renderDashboardHTML@1809
- [Object.values(…).filter argument 1 · 1818:67](../../interface/application.js#L1818) — Supplied to `Object.values(…).filter` at L1818. · Owner: renderDashboardHTML@1809
- [Object.values(…).filter argument 1 · 1819:67](../../interface/application.js#L1819) — Supplied to `Object.values(…).filter` at L1819. · Owner: renderDashboardHTML@1809
- [racks.map argument 1 · 1821:47](../../interface/application.js#L1821) — Supplied to `racks.map` at L1821. · Owner: renderDashboardHTML@1809
- [devices.filter argument 1 · 1822:50](../../interface/application.js#L1822) — Supplied to `devices.filter` at L1822. · Owner: renderDashboardHTML@1809
- [devices.reduce argument 1 · 1825:47](../../interface/application.js#L1825) — Supplied to `devices.reduce` at L1825. · Owner: renderDashboardHTML@1809
- [Object.entries(…).sort argument 1 · 1830:62](../../interface/application.js#L1830) — Supplied to `Object.entries(…).sort` at L1830. · Owner: renderDashboardHTML@1809
- [topTypes.map argument 1 · 1831:62](../../interface/application.js#L1831) — Supplied to `topTypes.map` at L1831. · Owner: renderDashboardHTML@1809
- [subnets.map argument 1 · 1834:45](../../interface/application.js#L1834) — Supplied to `subnets.map` at L1834. · Owner: renderDashboardHTML@1809
- [subnetStats.reduce argument 1 · 1841:60](../../interface/application.js#L1841) — Supplied to `subnetStats.reduce` at L1841. · Owner: renderDashboardHTML@1809
- [subnetStats.reduce argument 1 · 1842:55](../../interface/application.js#L1842) — Supplied to `subnetStats.reduce` at L1842. · Owner: renderDashboardHTML@1809
- [subnetStats.reduce argument 1 · 1843:55](../../interface/application.js#L1843) — Supplied to `subnetStats.reduce` at L1843. · Owner: renderDashboardHTML@1809
- [devices.filter argument 1 · 1845:56](../../interface/application.js#L1845) — Supplied to `devices.filter` at L1845. · Owner: renderDashboardHTML@1809
- [devices.map argument 1 · 1847:51](../../interface/application.js#L1847) — Supplied to `devices.map` at L1847. · Owner: renderDashboardHTML@1809
- [devices.forEach argument 1 · 1849:29](../../interface/application.js#L1849) — Supplied to `devices.forEach` at L1849. · Owner: renderDashboardHTML@1809
- [racks.some argument 1 · 1860:72](../../interface/application.js#L1860) — Supplied to `racks.some` at L1860. · Owner: devices.forEach argument 1@1849
- [Object.entries(…).forEach argument 1 · 1864:49](../../interface/application.js#L1864) — Supplied to `Object.entries(…).forEach` at L1864. · Owner: renderDashboardHTML@1809
- [racks.forEach argument 1 · 1869:51](../../interface/application.js#L1869) — Supplied to `racks.forEach` at L1869. · Owner: renderDashboardHTML@1809
- [devices.filter argument 1 · 1870:52](../../interface/application.js#L1870) — Supplied to `devices.filter` at L1870. · Owner: racks.forEach argument 1@1869
- [rackDevices.reduce argument 1 · 1871:49](../../interface/application.js#L1871) — Supplied to `rackDevices.reduce` at L1871. · Owner: racks.forEach argument 1@1869
- [alerts.filter argument 1 · 1880:59](../../interface/application.js#L1880) — Supplied to `alerts.filter` at L1880. · Owner: renderDashboardHTML@1809
- [Array.isArray(auditHistory) ? auditHistory : \[\].slice(…).reverse(…).filter argument 1 · 1883:126](../../interface/application.js#L1883) — Supplied to `Array.isArray(auditHistory) ? auditHistory : [].slice(…).reverse(…).filter` at L1883. · Owner: renderDashboardHTML@1809
- [changes.map argument 1 · 1886:69](../../interface/application.js#L1886) — Supplied to `changes.map` at L1886. · Owner: Array.isArray(auditHistory) ? auditHistory : \[\].slice(…).reverse(…).filter argument 1@1883
- [filteredDashboardAuditEntries.map argument 1 · 1893:51](../../interface/application.js#L1893) — Supplied to `filteredDashboardAuditEntries.map` at L1893. · Owner: renderDashboardHTML@1809
- [changes.slice(…).map argument 1 · 1897:60](../../interface/application.js#L1897) — Supplied to `changes.slice(…).map` at L1897. · Owner: filteredDashboardAuditEntries.map argument 1@1893
- [changes.map argument 1 · 1898:69](../../interface/application.js#L1898) — Supplied to `changes.map` at L1898. · Owner: filteredDashboardAuditEntries.map argument 1@1893
- [filteredDashboardAlerts.map argument 1 · 1903:74](../../interface/application.js#L1903) — Supplied to `filteredDashboardAlerts.map` at L1903. · Owner: renderDashboardHTML@1809
- [statusPill · 1915:32](../../interface/application.js#L1915) — Builds template markup using `"dashboard/status-pill-1"`. · Owner: renderDashboardHTML@1809 · No resolved direct caller
- [racks.map argument 1 · 1920:56](../../interface/application.js#L1920) — Supplied to `racks.map` at L1920. · Owner: renderDashboardHTML@1809
- [recentDevices.slice(…).map argument 1 · 1924:67](../../interface/application.js#L1924) — Supplied to `recentDevices.slice(…).map` at L1924. · Owner: renderDashboardHTML@1809
- [recentDevices.map argument 1 · 1925:73](../../interface/application.js#L1925) — Supplied to `recentDevices.map` at L1925. · Owner: renderDashboardHTML@1809
- [topTypes.map argument 1 · 1927:61](../../interface/application.js#L1927) — Supplied to `topTypes.map` at L1927. · Owner: renderDashboardHTML@1809
- [subnetStats.map argument 1 · 1929:69](../../interface/application.js#L1929) — Supplied to `subnetStats.map` at L1929. · Owner: renderDashboardHTML@1809
- [insightSegment · 1932:36](../../interface/application.js#L1932) — Builds template markup using `"dashboard/insight-segment-1"`. · Owner: renderDashboardHTML@1809 · No resolved direct caller
- [devices.reduce argument 1 · 1933:49](../../interface/application.js#L1933) — Supplied to `devices.reduce` at L1933. · Owner: renderDashboardHTML@1809
- [Object.entries(…).sort argument 1 · 1934:69](../../interface/application.js#L1934) — Supplied to `Object.entries(…).sort` at L1934. · Owner: renderDashboardHTML@1809
- [statusEntries.map argument 1 · 1936:113](../../interface/application.js#L1936) — Supplied to `statusEntries.map` at L1936. · Owner: renderDashboardHTML@1809
- [statusEntries.slice(…).reduce argument 1 · 1937:64](../../interface/application.js#L1937) — Supplied to `statusEntries.slice(…).reduce` at L1937. · Owner: statusEntries.map argument 1@1936
- [racks.map argument 1 · 1940:44](../../interface/application.js#L1940) — Supplied to `racks.map` at L1940. · Owner: renderDashboardHTML@1809
- [devices.filter argument 1 · 1942:52](../../interface/application.js#L1942) — Supplied to `devices.filter` at L1942. · Owner: racks.map argument 1@1940
- [appState.rackAccessories || \[\].filter argument 1 · 1943:77](../../interface/application.js#L1943) — Supplied to `appState.rackAccessories &#124;&#124; [].filter` at L1943. · Owner: racks.map argument 1@1940
- [\['front','rear'\].map argument 1 · 1944:52](../../interface/application.js#L1944) — Supplied to `['front','rear'].map` at L1944. · Owner: racks.map argument 1@1940
- [rackDevices.filter argument 1 · 1946:40](../../interface/application.js#L1946) — Supplied to `rackDevices.filter` at L1946. · Owner: \['front','rear'\].map argument 1@1944
- [rackDevices.filter(…).forEach argument 1 · 1946:107](../../interface/application.js#L1946) — Supplied to `rackDevices.filter(…).forEach` at L1946. · Owner: \['front','rear'\].map argument 1@1944
- [accessories.filter argument 1 · 1950:40](../../interface/application.js#L1950) — Supplied to `accessories.filter` at L1950. · Owner: \['front','rear'\].map argument 1@1944
- [accessories.filter(…).forEach argument 1 · 1950:158](../../interface/application.js#L1950) — Supplied to `accessories.filter(…).forEach` at L1950. · Owner: \['front','rear'\].map argument 1@1944
- [statusEntries.map argument 1 · 1959:281](../../interface/application.js#L1959) — Supplied to `statusEntries.map` at L1959. · Owner: renderDashboardHTML@1809
- [topTypes.map argument 1 · 1959:506](../../interface/application.js#L1959) — Supplied to `topTypes.map` at L1959. · Owner: renderDashboardHTML@1809
- [rackInsights.flatMap argument 1 · 1959:789](../../interface/application.js#L1959) — Supplied to `rackInsights.flatMap` at L1959. · Owner: renderDashboardHTML@1809
- [faces.map argument 1 · 1959:815](../../interface/application.js#L1959) — Supplied to `faces.map` at L1959. · Owner: rackInsights.flatMap argument 1@1959
- [tabs.map argument 1 · 1965:221](../../interface/application.js#L1965) — Supplied to `tabs.map` at L1965. · Owner: renderDashboardHTML@1809
- [\[ \['Devices', devices.length, `${activeDevices} active · ${inactiveDevices} other`, 'i-box', 'tab-de.map argument 1 · 1970:35](../../interface/application.js#L1970) — Supplied to `[ ['Devices', devices.length, &#96;${activeDevices} active · ${inactiveDevices} other&#96;, 'i-box', 'tab-de.map` at L1965. · Owner: renderDashboardHTML@1809
- [integrityPreview.map argument 1 · 1970:375](../../interface/application.js#L1970) — Supplied to `integrityPreview.map` at L1970. · Owner: renderDashboardHTML@1809
- [subnetStats.slice(…).map argument 1 · 1970:560](../../interface/application.js#L1970) — Supplied to `subnetStats.slice(…).map` at L1970. · Owner: renderDashboardHTML@1809
- [rackInsights.slice(…).map argument 1 · 1970:874](../../interface/application.js#L1970) — Supplied to `rackInsights.slice(…).map` at L1970. · Owner: renderDashboardHTML@1809
- [faces.map argument 1 · 1971:76](../../interface/application.js#L1971) — Supplied to `faces.map` at L1971. · Owner: rackInsights.slice(…).map argument 1@1970
- [filterDashboardReadAccess · 1978:9](../../interface/application.js#L1978) · Called from L1785,1965
- [node.dataset.dashboardSections.split(…).some argument 1 · 1981:67](../../interface/application.js#L1981) — Supplied to `node.dataset.dashboardSections.split(…).some` at L1981. · Owner: filterDashboardReadAccess@1978
- [getCategoryIcon · 1995:9](../../interface/application.js#L1995) · Called from L1925
- [getDefaultDeviceFasciaGraphic · 2010:9](../../interface/application.js#L2010) · No resolved direct caller
- [openDeviceTypeRackFasciaSettings · 2019:9](../../interface/application.js#L2019) — Builds template markup using `"settings/open-device-type-rack-fascia-settings-1"`. · Called from L9266
- [Object.entries(…).map argument 1 · 2022:163](../../interface/application.js#L2022) — Supplied to `Object.entries(…).map` at L2022. · Owner: openDeviceTypeRackFasciaSettings@2019
- [saveDeviceTypeRackFasciaSettings · 2024:9](../../interface/application.js#L2024) · Called from L9267
- [getOccupiedRackUnits · 2039:9](../../interface/application.js#L2039) · Called from L2069,2296
- [appState.devices.filter argument 1 · 2042:37](../../interface/application.js#L2042) — Supplied to `appState.devices.filter` at L2042. · Owner: getOccupiedRackUnits@2039
- [appState.devices.filter(…).forEach argument 1 · 2042:128](../../interface/application.js#L2042) — Supplied to `appState.devices.filter(…).forEach` at L2042. · Owner: getOccupiedRackUnits@2039
- [appState.rackAccessories || \[\].filter argument 1 · 2047:53](../../interface/application.js#L2047) — Supplied to `appState.rackAccessories &#124;&#124; [].filter` at L2047. · Owner: getOccupiedRackUnits@2039
- [appState.rackAccessories || \[\].filter(…).forEach argument 1 · 2047:162](../../interface/application.js#L2047) — Supplied to `appState.rackAccessories &#124;&#124; [].filter(…).forEach` at L2047. · Owner: getOccupiedRackUnits@2039
- [findAvailableRackUnitRanges · 2054:9](../../interface/application.js#L2054) · Called from L2296
- [printRackElevation · 2064:9](../../interface/application.js#L2064) — Builds template markup using `"racks/print-rack-elevation-1"`. · Called from L9283
- [appState.racks.find argument 1 · 2065:46](../../interface/application.js#L2065) — Supplied to `appState.racks.find` at L2065. · Owner: printRackElevation@2064
- [safe · 2067:26](../../interface/application.js#L2067) · Owner: printRackElevation@2064 · Called from L2077,2079,2082 · Other refs interface/screens/settings.html:46,61; interface/screens/migration.html:1,7; interface/screens/shared.html:53,61,161,169
- [\['front','rear'\].map argument 1 · 2068:46](../../interface/application.js#L2068) — Supplied to `['front','rear'].map` at L2068. · Owner: printRackElevation@2064
- [Array.from argument 2 · 2070:70](../../interface/application.js#L2070) — Supplied to `Array.from` at L2070. · Owner: \['front','rear'\].map argument 1@2068
- [Array.from(…).map argument 1 · 2070:105](../../interface/application.js#L2070) — Supplied to `Array.from(…).map` at L2070. · Owner: \['front','rear'\].map argument 1@2068
- [appState.devices.find argument 1 · 2071:51](../../interface/application.js#L2071) — Supplied to `appState.devices.find` at L2071. · Owner: Array.from(…).map argument 1@2070
- [appState.rackAccessories||\[\].find argument 1 · 2072:65](../../interface/application.js#L2072) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L2072. · Owner: Array.from(…).map argument 1@2070
- [appState.rackAccessories||\[\].filter argument 1 · 2079:67](../../interface/application.js#L2079) — Supplied to `appState.rackAccessories&#124;&#124;[].filter` at L2079. · Owner: \['front','rear'\].map argument 1@2068
- [appState.rackAccessories||\[\].filter(…).sort argument 1 · 2079:162](../../interface/application.js#L2079) — Supplied to `appState.rackAccessories&#124;&#124;[].filter(…).sort` at L2079. · Owner: \['front','rear'\].map argument 1@2068
- [appState.rackAccessories||\[\].filter(…).sort(…).map argument 1 · 2079:208](../../interface/application.js#L2079) — Supplied to `appState.rackAccessories&#124;&#124;[].filter(…).sort(…).map` at L2079. · Owner: \['front','rear'\].map argument 1@2068
- [printRackElevationInFrame · 2098:9](../../interface/application.js#L2098) · Called from L2085
- [frame.onload · 2108:28](../../interface/application.js#L2108) — Connects browser interaction callbacks and their local state. · Owner: printRackElevationInFrame@2098 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/loader.js:101,105,109,113,117,121,125,129
- [frame.contentWindow.addEventListener argument 2 · 2111:72](../../interface/application.js#L2111) — Supplied to `frame.contentWindow.addEventListener` at [2111](../../interface/application.js#L2111) for `afterprint`. · Owner: frame.onload@2108
- [renderRackHubV13 · 2129:9](../../interface/application.js#L2129) — Builds template markup using `"racks/panel-4"`, `"racks/panel-1"`, `"racks/panel-2"`, `"racks/panel-3"`, `"racks/panel-8"`, `"racks/panel-5"`, `"racks/panel-7"`, `"racks/panel-9"`, `"racks/panel-12"`, `"racks/panel-10"`, `"racks/panel-11"`, `"racks/panel-13"`, `"racks/estate-overview-panel"`, `"racks/inventory-panel"`, `"racks/accessories-panel"`, `"racks/render-rack-hub-v13-1"`. · Called from L1597
- [racks.reduce argument 1 · 2131:39](../../interface/application.js#L2131) — Supplied to `racks.reduce` at L2131. · Owner: renderRackHubV13@2129
- [devices.filter argument 1 · 2132:42](../../interface/application.js#L2132) — Supplied to `devices.filter` at L2132. · Owner: renderRackHubV13@2129
- [racks.some argument 1 · 2132:80](../../interface/application.js#L2132) — Supplied to `racks.some` at L2132. · Owner: devices.filter argument 1@2132
- [accessories.filter argument 1 · 2133:56](../../interface/application.js#L2133) — Supplied to `accessories.filter` at L2133. · Owner: renderRackHubV13@2129
- [racks.some argument 1 · 2133:70](../../interface/application.js#L2133) — Supplied to `racks.some` at L2133. · Owner: accessories.filter argument 1@2133
- [card · 2134:24](../../interface/application.js#L2134) — Builds template markup using `"racks/card-1"`. · Owner: renderRackHubV13@2129 · Called from L2186 · Other refs interface/screens/device-details.html:58,98,107,109,125,130; interface/screens/settings.html:34,35,52,53,55,60,61,63,66,73,74,107,108,113,114,120,121,122,123,239,240,247,256,262,263,270,271,280,281,287,288,295,298,311,318,319,327,328; interface/screens/device-inventory.html:31; interface/screens/dashboard.html:37,38,77,78,84,85,90,91,95,96,120,134,159,160,163,164,169,170,177,178,184,185,197,198,206,207,211,212,220,221,231,232,242,243,266,267; interface/screens/device-management.html:116,251,267,269,271,273,275,277,283; interface/screens/devices.html:25,31,70,71,108,109,111,115,116,121,122,124,127; interface/screens/racks.html:16,65,69,78,126,164,191,196,200,210; interface/screens/audit-trail.html:10,11,12,13,17,24,29,34,35,36,39,45; interface/screens/ipam.html:19,20,25,41,42,47,51,96,98,102,114,121; interface/screens/users.html:38; interface/screens/service-desk.html:12,34,35,36,37,42,73,130; interface/screens/my-account.html:22,23,52,56,57,58,59,64,65,66,69,82,84
- [racks.map argument 1 · 2137:42](../../interface/application.js#L2137) — Supplied to `racks.map` at L2137. · Owner: renderRackHubV13@2129
- [mounted.filter argument 1 · 2139:54](../../interface/application.js#L2139) — Supplied to `mounted.filter` at L2139. · Owner: racks.map argument 1@2137
- [linkedAccessories.filter argument 1 · 2140:68](../../interface/application.js#L2140) — Supplied to `linkedAccessories.filter` at L2140. · Owner: racks.map argument 1@2137
- [\['front','rear'\].map argument 1 · 2141:54](../../interface/application.js#L2141) — Supplied to `['front','rear'].map` at L2141. · Owner: racks.map argument 1@2137
- [mark · 2143:36](../../interface/application.js#L2143) · Owner: \['front','rear'\].map argument 1@2141 · Called from L2144,2145 · Other refs interface/screens/device-details.html:59,109,111,125; interface/screens/racks.html:305
- [rackDevices.filter argument 1 · 2144:44](../../interface/application.js#L2144) — Supplied to `rackDevices.filter` at L2144. · Owner: \['front','rear'\].map argument 1@2141
- [rackDevices.filter(…).forEach argument 1 · 2144:113](../../interface/application.js#L2144) — Supplied to `rackDevices.filter(…).forEach` at L2144. · Owner: \['front','rear'\].map argument 1@2141
- [rackAccessories.filter argument 1 · 2145:48](../../interface/application.js#L2145) — Supplied to `rackAccessories.filter` at L2145. · Owner: \['front','rear'\].map argument 1@2141
- [rackAccessories.filter(…).forEach argument 1 · 2145:183](../../interface/application.js#L2145) — Supplied to `rackAccessories.filter(…).forEach` at L2145. · Owner: \['front','rear'\].map argument 1@2141
- [insights.reduce argument 1 · 2152:57](../../interface/application.js#L2152) — Supplied to `insights.reduce` at L2152. · Owner: renderRackHubV13@2129
- [insights.reduce argument 1 · 2153:49](../../interface/application.js#L2153) — Supplied to `insights.reduce` at L2153. · Owner: renderRackHubV13@2129
- [insights.forEach argument 1 · 2156:34](../../interface/application.js#L2156) — Supplied to `insights.forEach` at L2156. · Owner: renderRackHubV13@2129
- [tabs.map argument 1 · 2158:39](../../interface/application.js#L2158) — Supplied to `tabs.map` at L2158. · Owner: renderRackHubV13@2129
- [bar · 2159:27](../../interface/application.js#L2159) · Owner: renderRackHubV13@2129 · Called from L2175 · Other refs interface/screens/navigation.html:45; interface/screens/dashboard.html:72,74,81,128,132; interface/screens/racks.html:53,63,69,80,111,141; interface/screens/ipam.html:115
- [chartBox · 2160:32](../../interface/application.js#L2160) — Builds template markup using `"racks/chart-box-1"`. · Owner: renderRackHubV13@2129 · Called from L2168,2175,2179,2180,2183,2184
- [chartRows · 2161:33](../../interface/application.js#L2161) · Owner: renderRackHubV13@2129 · Called from L2173,2174,2179,2183
- [entries.map argument 1 · 2161:68](../../interface/application.js#L2161) — Supplied to `entries.map` at L2161. · Owner: chartRows@2161
- [rackSpaceGuide · 2163:38](../../interface/application.js#L2163) — Builds template markup using `"racks/rack-space-guide-1"`. · Owner: renderRackHubV13@2129 · Called from L2175
- [Array.from argument 2 · 2164:56](../../interface/application.js#L2164) — Supplied to `Array.from` at L2164. · Owner: rackSpaceGuide@2163
- [insights.reduce argument 1 · 2172:49](../../interface/application.js#L2172) — Supplied to `insights.reduce` at L2172. · Owner: renderRackHubV13@2129
- [insights.reduce argument 1 · 2172:98](../../interface/application.js#L2172) — Supplied to `insights.reduce` at L2172. · Owner: renderRackHubV13@2129
- [insights.map argument 1 · 2174:60](../../interface/application.js#L2174) — Supplied to `insights.map` at L2174. · Owner: renderRackHubV13@2129
- [insights.map(…).sort argument 1 · 2174:131](../../interface/application.js#L2174) — Supplied to `insights.map(…).sort` at L2174. · Owner: renderRackHubV13@2129
- [insights.map argument 1 · 2174:176](../../interface/application.js#L2174) — Supplied to `insights.map` at L2174. · Owner: renderRackHubV13@2129
- [mounted.forEach argument 1 · 2177:60](../../interface/application.js#L2177) — Supplied to `mounted.forEach` at L2177. · Owner: renderRackHubV13@2129
- [\[...counts.entries()\].sort argument 1 · 2178:60](../../interface/application.js#L2178) — Supplied to `[...counts.entries()].sort` at L2178. · Owner: renderRackHubV13@2129
- [types.map argument 1 · 2179:297](../../interface/application.js#L2179) — Supplied to `types.map` at L2179. · Owner: renderRackHubV13@2129
- [insights.map argument 1 · 2179:527](../../interface/application.js#L2179) — Supplied to `insights.map` at L2179. · Owner: renderRackHubV13@2129
- [insights.map argument 1 · 2179:686](../../interface/application.js#L2179) — Supplied to `insights.map` at L2179. · Owner: insights.map argument 1@2179
- [\[...locations.entries()\].sort argument 1 · 2182:64](../../interface/application.js#L2182) — Supplied to `[...locations.entries()].sort` at L2182. · Owner: renderRackHubV13@2129
- [ranked.map argument 1 · 2183:239](../../interface/application.js#L2183) — Supplied to `ranked.map` at L2183. · Owner: renderRackHubV13@2129
- [ranked.map argument 1 · 2183:300](../../interface/application.js#L2183) — Supplied to `ranked.map` at L2183. · Owner: renderRackHubV13@2129
- [ranked.map argument 1 · 2183:515](../../interface/application.js#L2183) — Supplied to `ranked.map` at L2183. · Owner: renderRackHubV13@2129
- [ranked.map argument 1 · 2183:578](../../interface/application.js#L2183) — Supplied to `ranked.map` at L2183. · Owner: renderRackHubV13@2129
- [racks.some argument 1 · 2188:52](../../interface/application.js#L2188) — Supplied to `racks.some` at L2188. · Owner: renderRackHubV13@2129
- [racks.find argument 1 · 2189:47](../../interface/application.js#L2189) — Supplied to `racks.find` at L2189. · Owner: renderRackHubV13@2129
- [racks.map argument 1 · 2192:47](../../interface/application.js#L2192) — Supplied to `racks.map` at L2192. · Owner: renderRackHubV13@2129
- [mounted.filter argument 1 · 2193:58](../../interface/application.js#L2193) — Supplied to `mounted.filter` at L2193. · Owner: racks.map argument 1@2192
- [linkedAccessories.filter argument 1 · 2194:72](../../interface/application.js#L2194) — Supplied to `linkedAccessories.filter` at L2194. · Owner: racks.map argument 1@2192
- [rackDevices.forEach argument 1 · 2197:45](../../interface/application.js#L2197) — Supplied to `rackDevices.forEach` at L2197. · Owner: racks.map argument 1@2192
- [rackAccessories.filter argument 1 · 2204:48](../../interface/application.js#L2204) — Supplied to `rackAccessories.filter` at L2204. · Owner: racks.map argument 1@2192
- [rackAccessories.filter(…).forEach argument 1 · 2205:38](../../interface/application.js#L2205) — Supplied to `rackAccessories.filter(…).forEach` at L2204. · Owner: racks.map argument 1@2192
- [racks.map argument 1 · 2218:83](../../interface/application.js#L2218) — Supplied to `racks.map` at L2218. · Owner: renderRackHubV13@2129
- [linkedAccessories.filter argument 1 · 2218:124](../../interface/application.js#L2218) — Supplied to `linkedAccessories.filter` at L2218. · Owner: racks.map argument 1@2218
- [items.filter argument 1 · 2218:272](../../interface/application.js#L2218) — Supplied to `items.filter` at L2218. · Owner: racks.map argument 1@2218
- [document.addEventListener argument 2 · 2223:45](../../interface/application.js#L2223) — Supplied to `document.addEventListener` at [2223](../../interface/application.js#L2223) for `change`.
- [appState.racks.find argument 1 · 2225:46](../../interface/application.js#L2225) — Supplied to `appState.racks.find` at L2225. · Owner: document.addEventListener argument 2@2223
- [renderRacksHTML · 2232:9](../../interface/application.js#L2232) — Builds template markup using `"racks/render-racks-html-1"`, `"racks/rack-slots-html-1"`, `"racks/rack-slots-html-2"`, `"racks/rack-slots-html-3"`, `"racks/render-racks-html-11"`. · Called from L2190
- [appState.racks.find argument 1 · 2233:53](../../interface/application.js#L2233) — Supplied to `appState.racks.find` at L2233. · Owner: renderRacksHTML@2232
- [appState.devices.filter argument 1 · 2239:57](../../interface/application.js#L2239) — Supplied to `appState.devices.filter` at L2239. · Owner: renderRacksHTML@2232
- [rackDevices.filter argument 1 · 2240:52](../../interface/application.js#L2240) — Supplied to `rackDevices.filter` at L2240. · Owner: renderRacksHTML@2232
- [appState.rackAccessories||\[\].filter argument 1 · 2241:73](../../interface/application.js#L2241) — Supplied to `appState.rackAccessories&#124;&#124;[].filter` at L2241. · Owner: renderRacksHTML@2232
- [rackAccessories.filter argument 1 · 2242:58](../../interface/application.js#L2242) — Supplied to `rackAccessories.filter` at L2242. · Owner: renderRacksHTML@2232
- [rackAccessories.filter argument 1 · 2243:62](../../interface/application.js#L2243) — Supplied to `rackAccessories.filter` at L2243. · Owner: renderRacksHTML@2232
- [faceDevices.reduce argument 1 · 2245:50](../../interface/application.js#L2245) — Supplied to `faceDevices.reduce` at L2245. · Owner: renderRacksHTML@2232
- [faceAccessories.reduce argument 1 · 2249:57](../../interface/application.js#L2249) — Supplied to `faceAccessories.reduce` at L2249. · Owner: renderRacksHTML@2232
- [faceDevices.forEach argument 1 · 2253:33](../../interface/application.js#L2253) — Supplied to `faceDevices.forEach` at L2253. · Owner: renderRacksHTML@2232
- [faceAccessories.forEach argument 1 · 2263:37](../../interface/application.js#L2263) — Supplied to `faceAccessories.forEach` at L2263. · Owner: renderRacksHTML@2232
- [appState.racks.map argument 1 · 2296:396](../../interface/application.js#L2296) — Supplied to `appState.racks.map` at L2296. · Owner: renderRacksHTML@2232
- [\[\['view','Rack View','i-rack'\],\['equipment','Equipment','i-box'\],\['settings','Rack Settings','i-sett.map argument 1 · 2296:656](../../interface/application.js#L2296) — Supplied to `[['view','Rack View','i-rack'],['equipment','Equipment','i-box'],['settings','Rack Settings','i-sett.map` at L2296. · Owner: renderRacksHTML@2232
- [\['front','rear'\].map argument 1 · 2296:1638](../../interface/application.js#L2296) — Supplied to `['front','rear'].map` at L2296. · Owner: renderRacksHTML@2232
- [rackDevices.filter argument 1 · 2296:2009](../../interface/application.js#L2296) — Supplied to `rackDevices.filter` at L2296. · Owner: renderRacksHTML@2232
- [rackDevices.filter argument 1 · 2296:2092](../../interface/application.js#L2296) — Supplied to `rackDevices.filter` at L2296. · Owner: renderRacksHTML@2232
- [\[\['Location',currentRack.location||'Not recorded'\],\['Physical rack height',currentRack.heightU+'U'\],.map argument 1 · 2296:2253](../../interface/application.js#L2296) — Supplied to `[['Location',currentRack.location&#124;&#124;'Not recorded'],['Physical rack height',currentRack.heightU+'U'],.map` at L2296. · Owner: renderRacksHTML@2232
- [\[1,2,3,4\].map argument 1 · 2296:2419](../../interface/application.js#L2296) — Supplied to `[1,2,3,4].map` at L2296. · Owner: renderRacksHTML@2232
- [IIFE · 2296:2591](../../interface/application.js#L2296) — Supplied to `<immediately invoked function>` at L2296. · Owner: renderRacksHTML@2232
- [rackDevices.filter argument 1 · 2296:3121](../../interface/application.js#L2296) — Supplied to `rackDevices.filter` at L2296. · Owner: renderRacksHTML@2232
- [rackDevices.filter(…).map argument 1 · 2296:3164](../../interface/application.js#L2296) — Supplied to `rackDevices.filter(…).map` at L2296. · Owner: renderRacksHTML@2232
- [IIFE · 2296:3488](../../interface/application.js#L2296) — Supplied to `<immediately invoked function>` at L2296. · Owner: renderRacksHTML@2232
- [\[...faceDevices\].sort argument 1 · 2296:3524](../../interface/application.js#L2296) — Supplied to `[...faceDevices].sort` at L2296. · Owner: IIFE@2296
- [acc.map argument 1 · 2296:3898](../../interface/application.js#L2296) — Supplied to `acc.map` at L2296. · Owner: IIFE@2296
- [ds.map argument 1 · 2296:4432](../../interface/application.js#L2296) — Supplied to `ds.map` at L2296. · Owner: IIFE@2296
- [\[\['Rack name',currentRack.name\],\['Location',currentRack.location||'Not set'\],\['Rack type',currentRac.map argument 1 · 2296:5246](../../interface/application.js#L2296) — Supplied to `[['Rack name',currentRack.name],['Location',currentRack.location&#124;&#124;'Not set'],['Rack type',currentRac.map` at L2296. · Owner: renderRacksHTML@2232
- [changeRack · 2299:9](../../interface/application.js#L2299) · No resolved direct caller
- [getEffectiveDevicePlatform · 2318:9](../../interface/application.js#L2318) · Called from L2336,2907,5152,5182
- [getEffectiveDevicePlatformVersion · 2325:9](../../interface/application.js#L2325) · Called from L5152
- [getVisibleDevices · 2331:9](../../interface/application.js#L2331) · Called from L2950,2962
- [appState.racks.map argument 1 · 2334:81](../../interface/application.js#L2334) — Supplied to `appState.racks.map` at L2334. · Owner: getVisibleDevices@2331
- [appState.devices.filter argument 1 · 2335:54](../../interface/application.js#L2335) — Supplied to `appState.devices.filter` at L2335. · Owner: getVisibleDevices@2331
- [appState.subnets.some argument 1 · 2341:131](../../interface/application.js#L2341) — Supplied to `appState.subnets.some` at L2341. · Owner: appState.devices.filter argument 1@2335
- [appState.subnets.some argument 1 · 2341:254](../../interface/application.js#L2341) — Supplied to `appState.subnets.some` at L2341. · Owner: appState.devices.filter argument 1@2335
- [\[d.name, d.primaryIp, d.type, d.location, d.manufacturer, d.model, d.serialNumber\].some argument 1 · 2345:115](../../interface/application.js#L2345) — Supplied to `[d.name, d.primaryIp, d.type, d.location, d.manufacturer, d.model, d.serialNumber].some` at L2345. · Owner: appState.devices.filter argument 1@2335
- [filtered.sort argument 1 · 2349:34](../../interface/application.js#L2349) — Supplied to `filtered.sort` at L2349. · Owner: getVisibleDevices@2331
- [filterHardwareModels · 2356:9](../../interface/application.js#L2356) · Called from L2385,2388,9197
- [document.querySelectorAll(…).forEach argument 1 · 2363:67](../../interface/application.js#L2363) — Supplied to `document.querySelectorAll(…).forEach` at L2363. · Owner: filterHardwareModels@2356
- [document.addEventListener argument 2 · 2372:43](../../interface/application.js#L2372) — Supplied to `document.addEventListener` at [2372](../../interface/application.js#L2372) for `input`.
- [rows.forEach argument 1 · 2376:30](../../interface/application.js#L2376) — Supplied to `rows.forEach` at L2376. · Owner: document.addEventListener argument 2@2372
- [rows.filter argument 1 · 2378:56](../../interface/application.js#L2378) — Supplied to `rows.filter` at L2378. · Owner: document.addEventListener argument 2@2372
- [rows.forEach argument 1 · 2382:30](../../interface/application.js#L2382) — Supplied to `rows.forEach` at L2382. · Owner: document.addEventListener argument 2@2372
- [rows.filter argument 1 · 2384:56](../../interface/application.js#L2384) — Supplied to `rows.filter` at L2384. · Owner: document.addEventListener argument 2@2372
- [document.addEventListener argument 2 · 2387:44](../../interface/application.js#L2387) — Supplied to `document.addEventListener` at [2387](../../interface/application.js#L2387) for `change`.
- [openCatalogueModal · 2395:9](../../interface/application.js#L2395) — Builds template markup using `"device-management/open-catalogue-modal-1"`. · Called from L2422,2474,2600,2651,2738,2842,2996
- [openHardwareManufacturerManager · 2404:17](../../interface/application.js#L2404) — Builds template markup using `"device-management/fields-1"`, `"device-management/fields-2"`, `"device-management/actions-1"`. · Called from L9198,9201,9202
- [getConfiguredHardwareCatalogueEntries(…).find argument 1 · 2405:70](../../interface/application.js#L2405) — Supplied to `getConfiguredHardwareCatalogueEntries(…).find` at L2405. · Owner: openHardwareManufacturerManager@2404
- [Object.values(…).flatMap argument 1 · 2408:99](../../interface/application.js#L2408) — Supplied to `Object.values(…).flatMap` at L2408. · Owner: openHardwareManufacturerManager@2404
- [\[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),'Dell','HP','HP.find argument 1 · 2408:208](../../interface/application.js#L2408) — Supplied to `[...new Set([...Object.values(builtInHardwareSuggestions).flatMap(m=>Object.keys(m)),'Dell','HP','HP.find` at L2408. · Owner: openHardwareManufacturerManager@2404
- [\[n,String(getHardwareSeedPreferences()\['maker:'+n.toLowerCase()\]?.label||n)\].some argument 1 · 2408:293](../../interface/application.js#L2408) — Supplied to `[n,String(getHardwareSeedPreferences()['maker:'+n.toLowerCase()]?.label&#124;&#124;n)].some` at L2408. · Owner: \[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),'Dell','HP','HP.find argument 1@2408
- [Object.entries(…).filter argument 1 · 2409:79](../../interface/application.js#L2409) — Supplied to `Object.entries(…).filter` at L2409. · Owner: openHardwareManufacturerManager@2404
- [Object.keys(…).some argument 1 · 2409:111](../../interface/application.js#L2409) — Supplied to `Object.keys(…).some` at L2409. · Owner: Object.entries(…).filter argument 1@2409
- [Object.entries(…).filter(…).map argument 1 · 2409:178](../../interface/application.js#L2409) — Supplied to `Object.entries(…).filter(…).map` at L2409. · Owner: openHardwareManufacturerManager@2404
- [globalDefaults.some argument 1 · 2411:69](../../interface/application.js#L2411) — Supplied to `globalDefaults.some` at L2411. · Owner: openHardwareManufacturerManager@2404
- [getConfiguredHardwareCatalogueEntries(…).filter argument 1 · 2413:84](../../interface/application.js#L2413) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter` at L2413. · Owner: openHardwareManufacturerManager@2404
- [matches.map argument 1 · 2414:52](../../interface/application.js#L2414) — Supplied to `matches.map` at L2414. · Owner: openHardwareManufacturerManager@2404
- [\[...new Set(\[...(appState.deviceTypes||\[\]),...Object.keys(builtInHardwareSuggestions),...selected\])\].filter argument 1 · 2415:133](../../interface/application.js#L2415) — Supplied to `[...new Set([...(appState.deviceTypes&#124;&#124;[]),...Object.keys(builtInHardwareSuggestions),...selected])].filter` at L2415. · Owner: openHardwareManufacturerManager@2404
- [appState.devices.filter argument 1 · 2416:62](../../interface/application.js#L2416) — Supplied to `appState.devices.filter` at L2416. · Owner: openHardwareManufacturerManager@2404
- [types.map argument 1 · 2417:36](../../interface/application.js#L2417) — Supplied to `types.map` at L2417. · Owner: openHardwareManufacturerManager@2404
- [saveHardwareManufacturer · 2428:9](../../interface/application.js#L2428) · Called from L9205,9206
- [getConfiguredHardwareCatalogueEntries(…).map argument 1 · 2429:69](../../interface/application.js#L2429) — Supplied to `getConfiguredHardwareCatalogueEntries(…).map` at L2429. · Owner: saveHardwareManufacturer@2428
- [items.find argument 1 · 2430:36](../../interface/application.js#L2430) — Supplied to `items.find` at L2430. · Owner: saveHardwareManufacturer@2428
- [Object.values(…).flatMap argument 1 · 2433:99](../../interface/application.js#L2433) — Supplied to `Object.values(…).flatMap` at L2433. · Owner: saveHardwareManufacturer@2428
- [\[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),'Dell','HP','HP.find argument 1 · 2433:208](../../interface/application.js#L2433) — Supplied to `[...new Set([...Object.values(builtInHardwareSuggestions).flatMap(m=>Object.keys(m)),'Dell','HP','HP.find` at L2433. · Owner: saveHardwareManufacturer@2428
- [\[n,String(getHardwareSeedPreferences()\['maker:'+n.toLowerCase()\]?.label||n)\].some argument 1 · 2433:293](../../interface/application.js#L2433) — Supplied to `[n,String(getHardwareSeedPreferences()['maker:'+n.toLowerCase()]?.label&#124;&#124;n)].some` at L2433. · Owner: \[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),'Dell','HP','HP.find argument 1@2433
- [Object.entries(…).filter argument 1 · 2434:79](../../interface/application.js#L2434) — Supplied to `Object.entries(…).filter` at L2434. · Owner: saveHardwareManufacturer@2428
- [Object.keys(…).some argument 1 · 2434:111](../../interface/application.js#L2434) — Supplied to `Object.keys(…).some` at L2434. · Owner: Object.entries(…).filter argument 1@2434
- [Object.entries(…).filter(…).map argument 1 · 2434:178](../../interface/application.js#L2434) — Supplied to `Object.entries(…).filter(…).map` at L2434. · Owner: saveHardwareManufacturer@2428
- [\['Dell','HP','HPE','Lenovo','ASUS','Apple','Cisco','Samsung','Microsoft','Toshiba'\].some argument 1 · 2435:136](../../interface/application.js#L2435) — Supplied to `['Dell','HP','HPE','Lenovo','ASUS','Apple','Cisco','Samsung','Microsoft','Toshiba'].some` at L2435. · Owner: saveHardwareManufacturer@2428
- [items.filter argument 1 · 2439:54](../../interface/application.js#L2439) — Supplied to `items.filter` at L2439. · Owner: saveHardwareManufacturer@2428
- [\[...document.querySelectorAll('input\[name="catalogue-manufacturer-device-type"\]:checked')\].map argument 1 · 2445:118](../../interface/application.js#L2445) — Supplied to `[...document.querySelectorAll('input[name="catalogue-manufacturer-device-type"]:checked')].map` at L2445. · Owner: saveHardwareManufacturer@2428
- [types.some argument 1 · 2448:298](../../interface/application.js#L2448) — Supplied to `types.some` at L2448. · Owner: saveHardwareManufacturer@2428
- [items.some argument 1 · 2448:312](../../interface/application.js#L2448) — Supplied to `items.some` at L2448. · Owner: types.some argument 1@2448
- [items.filter argument 1 · 2452:37](../../interface/application.js#L2452) — Supplied to `items.filter` at L2452. · Owner: saveHardwareManufacturer@2428
- [types.filter argument 1 · 2454:30](../../interface/application.js#L2454) — Supplied to `types.filter` at L2454. · Owner: saveHardwareManufacturer@2428
- [types.filter(…).forEach argument 1 · 2454:71](../../interface/application.js#L2454) — Supplied to `types.filter(…).forEach` at L2454. · Owner: saveHardwareManufacturer@2428
- [existing.find argument 1 · 2455:45](../../interface/application.js#L2455) — Supplied to `existing.find` at L2455. · Owner: types.filter(…).forEach argument 1@2454
- [openBuiltInManufacturerEditor · 2466:9](../../interface/application.js#L2466) — Builds template markup using `"device-management/fields-4"`, `"device-management/fields-3"`, `"device-management/actions-2"`. · Called from L9199
- [Object.values(…).some argument 1 · 2468:101](../../interface/application.js#L2468) — Supplied to `Object.values(…).some` at L2468. · Owner: openBuiltInManufacturerEditor@2466
- [appState.devices.filter argument 1 · 2471:52](../../interface/application.js#L2471) — Supplied to `appState.devices.filter` at L2471. · Owner: openBuiltInManufacturerEditor@2466
- [\[original,String(pref.label||original)\].some argument 1 · 2471:100](../../interface/application.js#L2471) — Supplied to `[original,String(pref.label&#124;&#124;original)].some` at L2471. · Owner: appState.devices.filter argument 1@2471
- [assigned.slice(…).map argument 1 · 2472:262](../../interface/application.js#L2472) — Supplied to `assigned.slice(…).map` at L2472. · Owner: openBuiltInManufacturerEditor@2466
- [saveBuiltInManufacturerOverride · 2478:9](../../interface/application.js#L2478) · Called from L9200
- [Object.values(…).some argument 1 · 2480:94](../../interface/application.js#L2480) — Supplied to `Object.values(…).some` at L2480. · Owner: saveBuiltInManufacturerOverride@2478
- [appState.devices.some argument 1 · 2485:46](../../interface/application.js#L2485) — Supplied to `appState.devices.some` at L2485. · Owner: saveBuiltInManufacturerOverride@2478
- [\[original,String(getHardwareSeedPreferences()\['maker:'+original.toLowerCase()\]?.label||original)\].some argument 1 · 2485:152](../../interface/application.js#L2485) — Supplied to `[original,String(getHardwareSeedPreferences()['maker:'+original.toLowerCase()]?.label&#124;&#124;original)].some` at L2485. · Owner: appState.devices.some argument 1@2485
- [Object.values(…).flatMap argument 1 · 2487:96](../../interface/application.js#L2487) — Supplied to `Object.values(…).flatMap` at L2487. · Owner: saveBuiltInManufacturerOverride@2478
- [getConfiguredHardwareCatalogueEntries(…).map argument 1 · 2487:174](../../interface/application.js#L2487) — Supplied to `getConfiguredHardwareCatalogueEntries(…).map` at L2487. · Owner: saveBuiltInManufacturerOverride@2478
- [\[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),...defaults,....filter argument 1 · 2487:203](../../interface/application.js#L2487) — Supplied to `[...new Set([...Object.values(builtInHardwareSuggestions).flatMap(m=>Object.keys(m)),...defaults,....filter` at L2487. · Owner: saveBuiltInManufacturerOverride@2478
- [duplicates.some argument 1 · 2488:32](../../interface/application.js#L2488) — Supplied to `duplicates.some` at L2488. · Owner: saveBuiltInManufacturerOverride@2478
- [renderCatalogueButton · 2495:9](../../interface/application.js#L2495) — Builds template markup using `"device-management/source-button"`. · Called from L2519,2557,2558,2559,2560,2564,2717,2718,2720,2724,2801,2802,2803,2805,2875,2877
- [renderCatalogueRecord · 2499:9](../../interface/application.js#L2499) — Builds template markup using `"device-management/source-record"`. · Called from L2516,2561,2564,2722,2724,2798,2804,2874,2877
- [renderDeviceCategoryCatalogue · 2504:9](../../interface/application.js#L2504) — Builds template markup using `isType?"device-management/source-types":"device-management/source-locations"`. · Called from L2881
- [appState.devices.forEach argument 1 · 2508:38](../../interface/application.js#L2508) — Supplied to `appState.devices.forEach` at L2508. · Owner: renderDeviceCategoryCatalogue@2504
- [values.filter argument 1 · 2513:54](../../interface/application.js#L2513) — Supplied to `values.filter` at L2513. · Owner: renderDeviceCategoryCatalogue@2504
- [\[...new Set(\[...values.filter(value=&gt;value&&value!=='Unknown'),'Not Recorded'\])\].map argument 1 · 2514:22](../../interface/application.js#L2514) — Supplied to `[...new Set([...values.filter(value=>value&&value!=='Unknown'),'Not Recorded'])].map` at L2513. · Owner: renderDeviceCategoryCatalogue@2504
- [\[...new Set(\[...values.filter(value=&gt;value&&value!=='Unknown'),'Not Recorded'\])\].map(…).filter argument 1 · 2515:25](../../interface/application.js#L2515) — Supplied to `[...new Set([...values.filter(value=>value&&value!=='Unknown'),'Not Recorded'])].map(…).filter` at L2513. · Owner: renderDeviceCategoryCatalogue@2504
- [\[...new Set(\[...values.filter(value=&gt;value&&value!=='Unknown'),'Not Recorded'\])\].map(…).filter(…).sort argument 1 · 2515:73](../../interface/application.js#L2515) — Supplied to `[...new Set([...values.filter(value=>value&&value!=='Unknown'),'Not Recorded'])].map(…).filter(…).sort` at L2513. · Owner: renderDeviceCategoryCatalogue@2504
- [rows.map argument 1 · 2516:35](../../interface/application.js#L2516) — Supplied to `rows.map` at L2516. · Owner: renderDeviceCategoryCatalogue@2504
- [renderHardwareManufacturersHtml · 2523:9](../../interface/application.js#L2523) — Builds template markup using `"device-management/source-hidden"`, `"device-management/source-manufacturers"`. · Called from L2882,2940
- [add · 2525:13](../../interface/application.js#L2525) · Owner: renderHardwareManufacturersHtml@2523 · Called from L2535,2539,2547,2549 · Other refs interface/screens/device-details.html:113; interface/screens/settings.html:172,264,282; interface/screens/device-management.html:52,87,126,147,177,221,235,246,271,273,275,277; interface/screens/devices.html:251; interface/screens/shared.html:157; interface/screens/users.html:9,32
- [Object.entries(…).forEach argument 1 · 2535:76](../../interface/application.js#L2535) — Supplied to `Object.entries(…).forEach` at L2535. · Owner: renderHardwareManufacturersHtml@2523
- [Object.keys(…).forEach argument 1 · 2535:111](../../interface/application.js#L2535) — Supplied to `Object.keys(…).forEach` at L2535. · Owner: Object.entries(…).forEach argument 1@2535
- [defaultMakers.forEach argument 1 · 2537:35](../../interface/application.js#L2537) — Supplied to `defaultMakers.forEach` at L2537. · Owner: renderHardwareManufacturersHtml@2523
- [Object.values(…).flatMap argument 1 · 2542:79](../../interface/application.js#L2542) — Supplied to `Object.values(…).flatMap` at L2542. · Owner: renderHardwareManufacturersHtml@2523
- [\[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),...defaultMaker.forEach argument 1 · 2542:126](../../interface/application.js#L2542) — Supplied to `[...new Set([...Object.values(builtInHardwareSuggestions).flatMap(m=>Object.keys(m)),...defaultMaker.forEach` at L2542. · Owner: renderHardwareManufacturersHtml@2523
- [Object.values(…).flatMap argument 1 · 2546:98](../../interface/application.js#L2546) — Supplied to `Object.values(…).flatMap` at L2546. · Owner: renderHardwareManufacturersHtml@2523
- [\[...new Set(\[...Object.values(builtInHardwareSuggestions).flatMap(m=&gt;Object.keys(m)),...defaultMaker.filter argument 1 · 2546:144](../../interface/application.js#L2546) — Supplied to `[...new Set([...Object.values(builtInHardwareSuggestions).flatMap(m=>Object.keys(m)),...defaultMaker.filter` at L2546. · Owner: renderHardwareManufacturersHtml@2523
- [getConfiguredHardwareCatalogueEntries(…).forEach argument 1 · 2547:61](../../interface/application.js#L2547) — Supplied to `getConfiguredHardwareCatalogueEntries(…).forEach` at L2547. · Owner: renderHardwareManufacturersHtml@2523
- [appState.devices.forEach argument 1 · 2548:38](../../interface/application.js#L2548) — Supplied to `appState.devices.forEach` at L2548. · Owner: renderHardwareManufacturersHtml@2523
- [\[...map.values()\].sort argument 1 · 2553:48](../../interface/application.js#L2553) — Supplied to `[...map.values()].sort` at L2553. · Owner: renderHardwareManufacturersHtml@2523
- [items.filter argument 1 · 2554:93](../../interface/application.js#L2554) — Supplied to `items.filter` at L2554. · Owner: renderHardwareManufacturersHtml@2523
- [items.filter argument 1 · 2554:152](../../interface/application.js#L2554) — Supplied to `items.filter` at L2554. · Owner: renderHardwareManufacturersHtml@2523
- [items.map argument 1 · 2555:34](../../interface/application.js#L2555) — Supplied to `items.map` at L2555. · Owner: renderHardwareManufacturersHtml@2523
- [getConfiguredHardwareCatalogueEntries(…).find argument 1 · 2556:72](../../interface/application.js#L2556) — Supplied to `getConfiguredHardwareCatalogueEntries(…).find` at L2556. · Owner: items.map argument 1@2555
- [hiddenMakers.map argument 1 · 2564:47](../../interface/application.js#L2564) — Supplied to `hiddenMakers.map` at L2564. · Owner: renderHardwareManufacturersHtml@2523
- [summary.map argument 1 · 2566:101](../../interface/application.js#L2566) — Supplied to `summary.map` at L2566. · Owner: renderHardwareManufacturersHtml@2523
- [getNonVirtualDeviceTypesAssociatedWithManufacturer · 2570:9](../../interface/application.js#L2570) · Called from L2580,2593,2624,5977
- [Object.entries(…).filter argument 1 · 2573:89](../../interface/application.js#L2573) — Supplied to `Object.entries(…).filter` at L2573. · Owner: getNonVirtualDeviceTypesAssociatedWithManufacturer@2570
- [Object.keys(…).some argument 1 · 2573:158](../../interface/application.js#L2573) — Supplied to `Object.keys(…).some` at L2573. · Owner: Object.entries(…).filter argument 1@2573
- [Object.entries(…).filter(…).map argument 1 · 2573:189](../../interface/application.js#L2573) — Supplied to `Object.entries(…).filter(…).map` at L2573. · Owner: getNonVirtualDeviceTypesAssociatedWithManufacturer@2570
- [getConfiguredHardwareCatalogueEntries(…).filter argument 1 · 2574:73](../../interface/application.js#L2574) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter` at L2574. · Owner: getNonVirtualDeviceTypesAssociatedWithManufacturer@2570
- [getConfiguredHardwareCatalogueEntries(…).filter(…).map argument 1 · 2574:155](../../interface/application.js#L2574) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter(…).map` at L2574. · Owner: getNonVirtualDeviceTypesAssociatedWithManufacturer@2570
- [\[...new Set(\[...builtin,...custom\])\].sort argument 1 · 2575:62](../../interface/application.js#L2575) — Supplied to `[...new Set([...builtin,...custom])].sort` at L2575. · Owner: getNonVirtualDeviceTypesAssociatedWithManufacturer@2570
- [refreshModelDeviceTypeChoices · 2577:9](../../interface/application.js#L2577) · Called from L2588,2608
- [allowed.map argument 1 · 2582:136](../../interface/application.js#L2582) — Supplied to `allowed.map` at L2582. · Owner: refreshModelDeviceTypeChoices@2577
- [\[...field.options\].some argument 1 · 2584:49](../../interface/application.js#L2584) — Supplied to `[...field.options].some` at L2584. · Owner: refreshModelDeviceTypeChoices@2577
- [document.addEventListener argument 2 · 2588:44](../../interface/application.js#L2588) — Supplied to `document.addEventListener` at [2588](../../interface/application.js#L2588) for `change`.
- [openHardwareModelManager · 2589:9](../../interface/application.js#L2589) — Builds template markup using `"device-management/fields-5"`, `"device-management/fields-6"`, `"device-management/actions-3"`. · Called from L9188,9191,9192
- [getConfiguredHardwareCatalogueEntries(…).find argument 1 · 2590:69](../../interface/application.js#L2590) — Supplied to `getConfiguredHardwareCatalogueEntries(…).find` at L2590. · Owner: openHardwareModelManager@2589
- [Object.values(…).flatMap argument 1 · 2592:100](../../interface/application.js#L2592) — Supplied to `Object.values(…).flatMap` at L2592. · Owner: openHardwareModelManager@2589
- [getConfiguredHardwareCatalogueEntries(…).map argument 1 · 2592:166](../../interface/application.js#L2592) — Supplied to `getConfiguredHardwareCatalogueEntries(…).map` at L2592. · Owner: openHardwareModelManager@2589
- [appState.devices.map argument 1 · 2592:209](../../interface/application.js#L2592) — Supplied to `appState.devices.map` at L2592. · Owner: openHardwareModelManager@2589
- [opts · 2594:24](../../interface/application.js#L2594) · Owner: openHardwareModelManager@2589 · Called from L2598
- [\[...values\].sort argument 1 · 2594:75](../../interface/application.js#L2594) — Supplied to `[...values].sort` at L2594. · Owner: opts@2594
- [\[...values\].sort(…).map argument 1 · 2594:106](../../interface/application.js#L2594) — Supplied to `[...values].sort(…).map` at L2594. · Owner: opts@2594
- [appState.devices.filter argument 1 · 2595:53](../../interface/application.js#L2595) — Supplied to `appState.devices.filter` at L2595. · Owner: openHardwareModelManager@2589
- [saveHardwareModel · 2612:9](../../interface/application.js#L2612) · Called from L9193,9194
- [getConfiguredHardwareCatalogueEntries(…).map argument 1 · 2613:69](../../interface/application.js#L2613) — Supplied to `getConfiguredHardwareCatalogueEntries(…).map` at L2613. · Owner: saveHardwareModel@2612
- [items.find argument 1 · 2614:35](../../interface/application.js#L2614) — Supplied to `items.find` at L2614. · Owner: saveHardwareModel@2612
- [Object.entries(…).some argument 1 · 2622:59](../../interface/application.js#L2622) — Supplied to `Object.entries(…).some` at L2622. · Owner: saveHardwareModel@2612
- [models.some argument 1 · 2622:131](../../interface/application.js#L2622) — Supplied to `models.some` at L2622. · Owner: Object.entries(…).some argument 1@2622
- [items.some argument 1 · 2623:44](../../interface/application.js#L2623) — Supplied to `items.some` at L2623. · Owner: saveHardwareModel@2612
- [appState.devices.some argument 1 · 2630:50](../../interface/application.js#L2630) — Supplied to `appState.devices.some` at L2630. · Owner: saveHardwareModel@2612
- [items.findIndex argument 1 · 2632:46](../../interface/application.js#L2632) — Supplied to `items.findIndex` at L2632. · Owner: saveHardwareModel@2612
- [openBuiltInHardwareModelEditor · 2641:9](../../interface/application.js#L2641) — Builds template markup using `"device-management/fields-8"`, `"device-management/fields-7"`, `"device-management/actions-4"`. · Called from L9189
- [appState.devices.filter argument 1 · 2648:49](../../interface/application.js#L2648) — Supplied to `appState.devices.filter` at L2648. · Owner: openBuiltInHardwareModelEditor@2641
- [\[maker,String(getHardwareSeedPreferences()\['maker:'+maker.toLowerCase()\]?.label||maker)\].some argument 1 · 2648:161](../../interface/application.js#L2648) — Supplied to `[maker,String(getHardwareSeedPreferences()['maker:'+maker.toLowerCase()]?.label&#124;&#124;maker)].some` at L2648. · Owner: appState.devices.filter argument 1@2648
- [\[model,String(getHardwareSeedPreferences()\['model:'+key\]?.label||model)\].some argument 1 · 2648:323](../../interface/application.js#L2648) — Supplied to `[model,String(getHardwareSeedPreferences()['model:'+key]?.label&#124;&#124;model)].some` at L2648. · Owner: appState.devices.filter argument 1@2648
- [users.slice(…).map argument 1 · 2649:250](../../interface/application.js#L2649) — Supplied to `users.slice(…).map` at L2649. · Owner: openBuiltInHardwareModelEditor@2641
- [saveBuiltInHardwareModelOverride · 2655:9](../../interface/application.js#L2655) · Called from L9190
- [appState.devices.filter argument 1 · 2665:49](../../interface/application.js#L2665) — Supplied to `appState.devices.filter` at L2665. · Owner: saveBuiltInHardwareModelOverride@2655
- [\[maker,String(getHardwareSeedPreferences()\['maker:'+maker.toLowerCase()\]?.label||maker)\].some argument 1 · 2665:161](../../interface/application.js#L2665) — Supplied to `[maker,String(getHardwareSeedPreferences()['maker:'+maker.toLowerCase()]?.label&#124;&#124;maker)].some` at L2665. · Owner: appState.devices.filter argument 1@2665
- [\[model,String(getHardwareSeedPreferences()\['model:'+key\]?.label||model)\].some argument 1 · 2665:323](../../interface/application.js#L2665) — Supplied to `[model,String(getHardwareSeedPreferences()['model:'+key]?.label&#124;&#124;model)].some` at L2665. · Owner: appState.devices.filter argument 1@2665
- [effective\[displayMaker\]||\[\].filter argument 1 · 2670:66](../../interface/application.js#L2670) — Supplied to `effective[displayMaker]&#124;&#124;[].filter` at L2670. · Owner: saveBuiltInHardwareModelOverride@2655
- [getConfiguredHardwareCatalogueEntries(…).filter argument 1 · 2670:194](../../interface/application.js#L2670) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter` at L2670. · Owner: saveBuiltInHardwareModelOverride@2655
- [getConfiguredHardwareCatalogueEntries(…).filter(…).map argument 1 · 2670:275](../../interface/application.js#L2670) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter(…).map` at L2670. · Owner: saveBuiltInHardwareModelOverride@2655
- [other.some argument 1 · 2671:27](../../interface/application.js#L2671) — Supplied to `other.some` at L2671. · Owner: saveBuiltInHardwareModelOverride@2655
- [renderHardwareModelsHtml · 2677:9](../../interface/application.js#L2677) — Builds template markup using `"device-management/source-hidden"`, `"device-management/source-models"`. · Called from L2883,2940
- [add · 2679:13](../../interface/application.js#L2679) · Owner: renderHardwareModelsHtml@2677 · Called from L2696,2700,2702 · Other refs interface/screens/device-details.html:113; interface/screens/settings.html:172,264,282; interface/screens/device-management.html:52,87,126,147,177,221,235,246,271,273,275,277; interface/screens/devices.html:251; interface/screens/shared.html:157; interface/screens/users.html:9,32
- [\[model,manufacturer,type\].map argument 1 · 2682:57](../../interface/application.js#L2682) — Supplied to `[model,manufacturer,type].map` at L2682. · Owner: add@2679
- [Object.entries(…).forEach argument 1 · 2687:64](../../interface/application.js#L2687) — Supplied to `Object.entries(…).forEach` at L2687. · Owner: renderHardwareModelsHtml@2677
- [Object.entries(…).forEach argument 1 · 2687:112](../../interface/application.js#L2687) — Supplied to `Object.entries(…).forEach` at L2687. · Owner: Object.entries(…).forEach argument 1@2687
- [models.forEach argument 1 · 2691:32](../../interface/application.js#L2691) — Supplied to `models.forEach` at L2691. · Owner: Object.entries(…).forEach argument 1@2687
- [\[model,manufacturer,type\].map argument 1 · 2697:75](../../interface/application.js#L2697) — Supplied to `[model,manufacturer,type].map` at L2697. · Owner: models.forEach argument 1@2691
- [getConfiguredHardwareCatalogueEntries(…).forEach argument 1 · 2700:61](../../interface/application.js#L2700) — Supplied to `getConfiguredHardwareCatalogueEntries(…).forEach` at L2700. · Owner: renderHardwareModelsHtml@2677
- [appState.devices.forEach argument 1 · 2701:38](../../interface/application.js#L2701) — Supplied to `appState.devices.forEach` at L2701. · Owner: renderHardwareModelsHtml@2677
- [\[d.model,d.manufacturer,d.type\].map argument 1 · 2703:63](../../interface/application.js#L2703) — Supplied to `[d.model,d.manufacturer,d.type].map` at L2703. · Owner: appState.devices.forEach argument 1@2701
- [Object.entries(…).filter argument 1 · 2706:86](../../interface/application.js#L2706) — Supplied to `Object.entries(…).filter` at L2706. · Owner: renderHardwareModelsHtml@2677
- [Object.entries(…).filter(…).flatMap argument 1 · 2706:171](../../interface/application.js#L2706) — Supplied to `Object.entries(…).filter(…).flatMap` at L2706. · Owner: renderHardwareModelsHtml@2677
- [\[...map.values()\].sort argument 1 · 2712:48](../../interface/application.js#L2712) — Supplied to `[...map.values()].sort` at L2712. · Owner: renderHardwareModelsHtml@2677
- [items.map argument 1 · 2713:48](../../interface/application.js#L2713) — Supplied to `items.map` at L2713. · Owner: renderHardwareModelsHtml@2677
- [\[...new Set(items.map(item=&gt;item.manufacturer))\].sort argument 1 · 2713:80](../../interface/application.js#L2713) — Supplied to `[...new Set(items.map(item=>item.manufacturer))].sort` at L2713. · Owner: renderHardwareModelsHtml@2677
- [items.map argument 1 · 2714:47](../../interface/application.js#L2714) — Supplied to `items.map` at L2714. · Owner: renderHardwareModelsHtml@2677
- [\[...new Set(items.map(item=&gt;item.type).filter(Boolean))\].sort argument 1 · 2714:87](../../interface/application.js#L2714) — Supplied to `[...new Set(items.map(item=>item.type).filter(Boolean))].sort` at L2714. · Owner: renderHardwareModelsHtml@2677
- [options · 2715:27](../../interface/application.js#L2715) · Owner: renderHardwareModelsHtml@2677 · Called from L2726 · Other refs interface/screens/device-details.html:109,115; interface/screens/settings.html:3; interface/screens/device-management.html:29,106,284
- [values.map argument 1 · 2715:64](../../interface/application.js#L2715) — Supplied to `values.map` at L2715. · Owner: options@2715
- [items.map argument 1 · 2716:34](../../interface/application.js#L2716) — Supplied to `items.map` at L2716. · Owner: renderHardwareModelsHtml@2677
- [\[item.model,item.manufacturer,item.type\].map argument 1 · 2718:217](../../interface/application.js#L2718) — Supplied to `[item.model,item.manufacturer,item.type].map` at L2718. · Owner: items.map argument 1@2716
- [getConfiguredHardwareCatalogueEntries(…).filter argument 1 · 2719:88](../../interface/application.js#L2719) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter` at L2719. · Owner: items.map argument 1@2716
- [hiddenBuiltins.map argument 1 · 2724:49](../../interface/application.js#L2724) — Supplied to `hiddenBuiltins.map` at L2724. · Owner: renderHardwareModelsHtml@2677
- [items.filter argument 1 · 2726:105](../../interface/application.js#L2726) — Supplied to `items.filter` at L2726. · Owner: renderHardwareModelsHtml@2677
- [items.filter argument 1 · 2726:147](../../interface/application.js#L2726) — Supplied to `items.filter` at L2726. · Owner: renderHardwareModelsHtml@2677
- [openSoftwareCatalogueEditor · 2729:9](../../interface/application.js#L2729) — Builds template markup using `"device-management/fields-10"`, `"device-management/source-availability"`, `"device-management/actions-5"`. · Called from L9181,9182
- [getConfiguredSoftwareCatalogueEntries(…).find argument 1 · 2730:70](../../interface/application.js#L2730) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).find` at L2730. · Owner: openSoftwareCatalogueEditor@2729
- [builtInSoftwareSuggestions.filter argument 1 · 2730:121](../../interface/application.js#L2730) — Supplied to `builtInSoftwareSuggestions.filter` at L2730. · Owner: openSoftwareCatalogueEditor@2729
- [builtInSoftwareSuggestions.filter(…).map argument 1 · 2730:177](../../interface/application.js#L2730) — Supplied to `builtInSoftwareSuggestions.filter(…).map` at L2730. · Owner: openSoftwareCatalogueEditor@2729
- [builtInSoftwareSuggestions.flatMap argument 1 · 2732:106](../../interface/application.js#L2732) — Supplied to `builtInSoftwareSuggestions.flatMap` at L2732. · Owner: openSoftwareCatalogueEditor@2729
- [getConfiguredSoftwareCatalogueEntries(…).flatMap argument 1 · 2732:169](../../interface/application.js#L2732) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).flatMap` at L2732. · Owner: openSoftwareCatalogueEditor@2729
- [types.map argument 1 · 2734:118](../../interface/application.js#L2734) — Supplied to `types.map` at L2734. · Owner: openSoftwareCatalogueEditor@2729
- [builtInSoftwareSuggestions.find argument 1 · 2735:59](../../interface/application.js#L2735) — Supplied to `builtInSoftwareSuggestions.find` at L2735. · Owner: openSoftwareCatalogueEditor@2729
- [saveCustomSoftwareEntry · 2744:9](../../interface/application.js#L2744) · Called from L9185
- [\[...document.querySelectorAll('input\[name="software-custom-type"\]:checked')\].map argument 1 · 2746:106](../../interface/application.js#L2746) — Supplied to `[...document.querySelectorAll('input[name="software-custom-type"]:checked')].map` at L2746. · Owner: saveCustomSoftwareEntry@2744
- [getConfiguredSoftwareCatalogueEntries(…).map argument 1 · 2747:71](../../interface/application.js#L2747) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).map` at L2747. · Owner: saveCustomSoftwareEntry@2744
- [entries.find argument 1 · 2748:40](../../interface/application.js#L2748) — Supplied to `entries.find` at L2748. · Owner: saveCustomSoftwareEntry@2744
- [entries.some argument 1 · 2749:42](../../interface/application.js#L2749) — Supplied to `entries.some` at L2749. · Owner: saveCustomSoftwareEntry@2744
- [builtInSoftwareSuggestions.some argument 1 · 2749:154](../../interface/application.js#L2749) — Supplied to `builtInSoftwareSuggestions.some` at L2749. · Owner: saveCustomSoftwareEntry@2744
- [builtInSoftwareSuggestions.find argument 1 · 2753:72](../../interface/application.js#L2753) — Supplied to `builtInSoftwareSuggestions.find` at L2753. · Owner: saveCustomSoftwareEntry@2744
- [confirmSoftwareCatalogueRemoval · 2759:9](../../interface/application.js#L2759) — Builds template markup using `"device-management/confirm-software-catalogue-removal-1"`, `"device-management/confirm-software-catalogue-removal-2"`. · Called from L9183
- [getConfiguredSoftwareCatalogueEntries(…).find argument 1 · 2760:70](../../interface/application.js#L2760) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).find` at L2760. · Owner: confirmSoftwareCatalogueRemoval@2759
- [builtInSoftwareSuggestions.filter argument 1 · 2760:134](../../interface/application.js#L2760) — Supplied to `builtInSoftwareSuggestions.filter` at L2760. · Owner: confirmSoftwareCatalogueRemoval@2759
- [builtInSoftwareSuggestions.filter(…).map argument 1 · 2760:190](../../interface/application.js#L2760) — Supplied to `builtInSoftwareSuggestions.filter(…).map` at L2760. · Owner: confirmSoftwareCatalogueRemoval@2759
- [appState.devices.filter argument 1 · 2762:49](../../interface/application.js#L2762) — Supplied to `appState.devices.filter` at L2762. · Owner: confirmSoftwareCatalogueRemoval@2759
- [users.slice(…).map argument 1 · 2764:46](../../interface/application.js#L2764) — Supplied to `users.slice(…).map` at L2764. · Owner: confirmSoftwareCatalogueRemoval@2759
- [archiveSoftwareCatalogueEntry · 2767:9](../../interface/application.js#L2767) · Called from L9184
- [getConfiguredSoftwareCatalogueEntries(…).find argument 1 · 2769:70](../../interface/application.js#L2769) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).find` at L2769. · Owner: archiveSoftwareCatalogueEntry@2767
- [builtInSoftwareSuggestions.filter argument 1 · 2769:134](../../interface/application.js#L2769) — Supplied to `builtInSoftwareSuggestions.filter` at L2769. · Owner: archiveSoftwareCatalogueEntry@2767
- [builtInSoftwareSuggestions.filter(…).map argument 1 · 2769:190](../../interface/application.js#L2769) — Supplied to `builtInSoftwareSuggestions.filter(…).map` at L2769. · Owner: archiveSoftwareCatalogueEntry@2767
- [appState.devices.filter argument 1 · 2771:52](../../interface/application.js#L2771) — Supplied to `appState.devices.filter` at L2771. · Owner: archiveSoftwareCatalogueEntry@2767
- [assigned.slice(…).map argument 1 · 2772:94](../../interface/application.js#L2772) — Supplied to `assigned.slice(…).map` at L2772. · Owner: archiveSoftwareCatalogueEntry@2767
- [saved.some argument 1 · 2774:51](../../interface/application.js#L2774) — Supplied to `saved.some` at L2774. · Owner: archiveSoftwareCatalogueEntry@2767
- [saved.map argument 1 · 2774:77](../../interface/application.js#L2774) — Supplied to `saved.map` at L2774. · Owner: archiveSoftwareCatalogueEntry@2767
- [restoreArchivedSoftwareEntry · 2778:9](../../interface/application.js#L2778) · Called from L9186
- [getConfiguredSoftwareCatalogueEntries(…).find argument 1 · 2780:70](../../interface/application.js#L2780) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).find` at L2780. · Owner: restoreArchivedSoftwareEntry@2778
- [getAvailableSoftwareCatalogueEntries(…).some argument 1 · 2782:60](../../interface/application.js#L2782) — Supplied to `getAvailableSoftwareCatalogueEntries(…).some` at L2782. · Owner: restoreArchivedSoftwareEntry@2778
- [getConfiguredSoftwareCatalogueEntries(…).map argument 1 · 2783:84](../../interface/application.js#L2783) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).map` at L2783. · Owner: restoreArchivedSoftwareEntry@2778
- [renderSoftwareCatalogueHtml · 2787:9](../../interface/application.js#L2787) — Builds template markup using `"device-management/source-software"`. · Called from L2884,2940
- [builtInSoftwareSuggestions.map argument 1 · 2789:59](../../interface/application.js#L2789) — Supplied to `builtInSoftwareSuggestions.map` at L2789. · Owner: renderSoftwareCatalogueHtml@2787
- [configured.find argument 1 · 2789:146](../../interface/application.js#L2789) — Supplied to `configured.find` at L2789. · Owner: builtInSoftwareSuggestions.map argument 1@2789
- [builtins.map argument 1 · 2790:46](../../interface/application.js#L2790) — Supplied to `builtins.map` at L2790. · Owner: renderSoftwareCatalogueHtml@2787
- [configured.filter argument 1 · 2791:44](../../interface/application.js#L2791) — Supplied to `configured.filter` at L2791. · Owner: renderSoftwareCatalogueHtml@2787
- [builtInSoftwareSuggestions.some argument 1 · 2791:93](../../interface/application.js#L2791) — Supplied to `builtInSoftwareSuggestions.some` at L2791. · Owner: configured.filter argument 1@2791
- [configured.filter(…).map argument 1 · 2791:199](../../interface/application.js#L2791) — Supplied to `configured.filter(…).map` at L2791. · Owner: renderSoftwareCatalogueHtml@2787
- [appState.devices.filter argument 1 · 2791:329](../../interface/application.js#L2791) — Supplied to `appState.devices.filter` at L2791. · Owner: configured.filter(…).map argument 1@2791
- [configured.filter argument 1 · 2792:46](../../interface/application.js#L2792) — Supplied to `configured.filter` at L2792. · Owner: renderSoftwareCatalogueHtml@2787
- [builtins.filter argument 1 · 2793:45](../../interface/application.js#L2793) — Supplied to `builtins.filter` at L2793. · Owner: renderSoftwareCatalogueHtml@2787
- [\[...builtins.filter(x=&gt;!x.archived),...custom\].map argument 1 · 2793:76](../../interface/application.js#L2793) — Supplied to `[...builtins.filter(x=>!x.archived),...custom].map` at L2793. · Owner: renderSoftwareCatalogueHtml@2787
- [getAvailableSoftwareCatalogueEntries(…).find argument 1 · 2794:74](../../interface/application.js#L2794) — Supplied to `getAvailableSoftwareCatalogueEntries(…).find` at L2794. · Owner: \[...builtins.filter(x=&gt;!x.archived),...custom\].map argument 1@2793
- [appState.devices.filter argument 1 · 2795:87](../../interface/application.js#L2795) — Supplied to `appState.devices.filter` at L2795. · Owner: \[...builtins.filter(x=&gt;!x.archived),...custom\].map argument 1@2793
- [\[...builtins.filter(x=&gt;!x.archived),...custom\].map(…).sort argument 1 · 2796:21](../../interface/application.js#L2796) — Supplied to `[...builtins.filter(x=>!x.archived),...custom].map(…).sort` at L2793. · Owner: renderSoftwareCatalogueHtml@2787
- [items.flatMap argument 1 · 2797:55](../../interface/application.js#L2797) — Supplied to `items.flatMap` at L2797. · Owner: renderSoftwareCatalogueHtml@2787
- [\[...new Set(\[...items.flatMap(x=&gt;x.types),...(appState.deviceTypes||\[\])\])\].sort argument 1 · 2797:105](../../interface/application.js#L2797) — Supplied to `[...new Set([...items.flatMap(x=>x.types),...(appState.deviceTypes&#124;&#124;[])])].sort` at L2797. · Owner: renderSoftwareCatalogueHtml@2787
- [items.map argument 1 · 2798:34](../../interface/application.js#L2798) — Supplied to `items.map` at L2798. · Owner: renderSoftwareCatalogueHtml@2787
- [archived.map argument 1 · 2804:45](../../interface/application.js#L2804) — Supplied to `archived.map` at L2804. · Owner: renderSoftwareCatalogueHtml@2787
- [types.map argument 1 · 2806:41](../../interface/application.js#L2806) — Supplied to `types.map` at L2806. · Owner: renderSoftwareCatalogueHtml@2787
- [items.filter argument 1 · 2807:107](../../interface/application.js#L2807) — Supplied to `items.filter` at L2807. · Owner: renderSoftwareCatalogueHtml@2787
- [enableSuggestedSoftware · 2809:9](../../interface/application.js#L2809) · Called from L9179
- [builtInSoftwareSuggestions.find argument 1 · 2810:62](../../interface/application.js#L2810) — Supplied to `builtInSoftwareSuggestions.find` at L2810. · Owner: enableSuggestedSoftware@2809
- [getConfiguredSoftwareCatalogueEntries(…).some argument 1 · 2812:61](../../interface/application.js#L2812) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).some` at L2812. · Owner: enableSuggestedSoftware@2809
- [Object.keys(…).forEach argument 1 · 2816:135](../../interface/application.js#L2816) — Supplied to `Object.keys(…).forEach` at L2816. · Owner: enableSuggestedSoftware@2809
- [filterSoftwareCatalogue · 2820:9](../../interface/application.js#L2820) · Called from L2835,2836,9187
- [document.querySelectorAll(…).forEach argument 1 · 2826:70](../../interface/application.js#L2826) — Supplied to `document.querySelectorAll(…).forEach` at L2826. · Owner: filterSoftwareCatalogue@2820
- [document.addEventListener argument 2 · 2835:43](../../interface/application.js#L2835) — Supplied to `document.addEventListener` at [2835](../../interface/application.js#L2835) for `input`.
- [document.addEventListener argument 2 · 2836:44](../../interface/application.js#L2836) — Supplied to `document.addEventListener` at [2836](../../interface/application.js#L2836) for `change`.
- [openServerServiceEditor · 2837:9](../../interface/application.js#L2837) — Builds template markup using `"device-management/fields-11"`, `"device-management/actions-6"`. · Called from L9174,9175
- [getAvailableServerServiceCatalogueEntries(…).find argument 1 · 2838:73](../../interface/application.js#L2838) — Supplied to `getAvailableServerServiceCatalogueEntries(…).find` at L2838. · Owner: openServerServiceEditor@2837
- [saveServerServiceEntry · 2846:9](../../interface/application.js#L2846) · Called from L9176
- [\[...getConfiguredServerServiceCatalogueEntries(),...builtInServerServiceSuggestions\].some argument 1 · 2849:106](../../interface/application.js#L2849) — Supplied to `[...getConfiguredServerServiceCatalogueEntries(),...builtInServerServiceSuggestions].some` at L2849. · Owner: saveServerServiceEntry@2846
- [getConfiguredServerServiceCatalogueEntries(…).map argument 1 · 2851:74](../../interface/application.js#L2851) — Supplied to `getConfiguredServerServiceCatalogueEntries(…).map` at L2851. · Owner: saveServerServiceEntry@2846
- [items.find argument 1 · 2852:44](../../interface/application.js#L2852) — Supplied to `items.find` at L2852. · Owner: saveServerServiceEntry@2846
- [builtInServerServiceSuggestions.find argument 1 · 2853:74](../../interface/application.js#L2853) — Supplied to `builtInServerServiceSuggestions.find` at L2853. · Owner: saveServerServiceEntry@2846
- [restoreArchivedServerService · 2859:9](../../interface/application.js#L2859) · Called from L9178
- [getConfiguredServerServiceCatalogueEntries(…).find argument 1 · 2860:75](../../interface/application.js#L2860) — Supplied to `getConfiguredServerServiceCatalogueEntries(…).find` at L2860. · Owner: restoreArchivedServerService@2859
- [getAvailableServerServiceCatalogueEntries(…).some argument 1 · 2862:65](../../interface/application.js#L2862) — Supplied to `getAvailableServerServiceCatalogueEntries(…).some` at L2862. · Owner: restoreArchivedServerService@2859
- [previous.map argument 1 · 2864:51](../../interface/application.js#L2864) — Supplied to `previous.map` at L2864. · Owner: restoreArchivedServerService@2859
- [renderServerServicesCatalogueHtml · 2868:9](../../interface/application.js#L2868) — Builds template markup using `"device-management/source-services"`. · Called from L2885
- [saved.filter argument 1 · 2871:41](../../interface/application.js#L2871) — Supplied to `saved.filter` at L2871. · Owner: renderServerServicesCatalogueHtml@2868
- [saved.filter(…).sort argument 1 · 2871:61](../../interface/application.js#L2871) — Supplied to `saved.filter(…).sort` at L2871. · Owner: renderServerServicesCatalogueHtml@2868
- [active.map argument 1 · 2872:35](../../interface/application.js#L2872) — Supplied to `active.map` at L2872. · Owner: renderServerServicesCatalogueHtml@2868
- [appState.devices.filter argument 1 · 2873:53](../../interface/application.js#L2873) — Supplied to `appState.devices.filter` at L2873. · Owner: active.map argument 1@2872
- [saved.some argument 1 · 2874:129](../../interface/application.js#L2874) — Supplied to `saved.some` at L2874. · Owner: active.map argument 1@2872
- [archived.map argument 1 · 2877:45](../../interface/application.js#L2877) — Supplied to `archived.map` at L2877. · Owner: renderServerServicesCatalogueHtml@2868
- [active.filter argument 1 · 2878:109](../../interface/application.js#L2878) — Supplied to `active.filter` at L2878. · Owner: renderServerServicesCatalogueHtml@2868
- [appState.devices.some argument 1 · 2878:137](../../interface/application.js#L2878) — Supplied to `appState.devices.some` at L2878. · Owner: active.filter argument 1@2878
- [renderDevicesHTML · 2880:9](../../interface/application.js#L2880) — Builds template markup using `"devices/render-devices-html-9"`, `"devices/render-devices-html-5"`. · Called from L1596
- [renderHardwareMetric · 2888:40](../../interface/application.js#L2888) — Builds template markup using `"devices/render-hardware-metric-1"`. · Owner: renderDevicesHTML@2880 · Called from L2950
- [appState.devices.filter argument 1 · 2889:53](../../interface/application.js#L2889) — Supplied to `appState.devices.filter` at L2889. · Owner: renderHardwareMetric@2888
- [renderHardwareChart · 2893:39](../../interface/application.js#L2893) · Owner: renderDevicesHTML@2880 · Called from L2950
- [appState.devices.forEach argument 1 · 2895:42](../../interface/application.js#L2895) — Supplied to `appState.devices.forEach` at L2895. · Owner: renderHardwareChart@2893
- [\[...counts.entries()\].sort argument 1 · 2896:57](../../interface/application.js#L2896) — Supplied to `[...counts.entries()].sort` at L2896. · Owner: renderHardwareChart@2893
- [groups.map argument 1 · 2897:52](../../interface/application.js#L2897) — Supplied to `groups.map` at L2897. · Owner: renderHardwareChart@2893
- [groups.map argument 1 · 2898:49](../../interface/application.js#L2898) — Supplied to `groups.map` at L2898. · Owner: renderHardwareChart@2893
- [renderDeviceInsightChart · 2903:44](../../interface/application.js#L2903) · Owner: renderDevicesHTML@2880 · Called from L2950
- [appState.devices.forEach argument 1 · 2905:42](../../interface/application.js#L2905) — Supplied to `appState.devices.forEach` at L2905. · Owner: renderDeviceInsightChart@2903
- [Object.entries(…).filter argument 1 · 2908:56](../../interface/application.js#L2908) — Supplied to `Object.entries(…).filter` at L2908. · Owner: appState.devices.forEach argument 1@2905
- [Object.entries(…).filter(…).map argument 1 · 2908:130](../../interface/application.js#L2908) — Supplied to `Object.entries(…).filter(…).map` at L2908. · Owner: appState.devices.forEach argument 1@2905
- [values.forEach argument 1 · 2910:36](../../interface/application.js#L2910) — Supplied to `values.forEach` at L2910. · Owner: appState.devices.forEach argument 1@2905
- [\[...counts.entries()\].sort argument 1 · 2912:57](../../interface/application.js#L2912) — Supplied to `[...counts.entries()].sort` at L2912. · Owner: renderDeviceInsightChart@2903
- [groups.map argument 1 · 2913:52](../../interface/application.js#L2913) — Supplied to `groups.map` at L2913. · Owner: renderDeviceInsightChart@2903
- [groups.map argument 1 · 2914:49](../../interface/application.js#L2914) — Supplied to `groups.map` at L2914. · Owner: renderDeviceInsightChart@2903
- [builtInServerServiceSuggestions.find argument 1 · 2915:87](../../interface/application.js#L2915) — Supplied to `builtInServerServiceSuggestions.find` at L2915. · Owner: groups.map argument 1@2914
- [renderDeviceQualityCards · 2922:44](../../interface/application.js#L2922) · Owner: renderDevicesHTML@2880 · Called from L2950
- [callback · 2923:44](../../interface/application.js#L2923) · Owner: renderDeviceQualityCards@2922 · No resolved direct caller
- [callback · 2924:47](../../interface/application.js#L2924) · Owner: renderDeviceQualityCards@2922 · No resolved direct caller
- [callback · 2925:48](../../interface/application.js#L2925) · Owner: renderDeviceQualityCards@2922 · No resolved direct caller
- [\[ \['Missing Primary IP','ip',device=&gt;!String(device.primaryIp||'').trim()\], \['Missing Device Type','.map argument 1 · 2926:19](../../interface/application.js#L2926) — Supplied to `[ ['Missing Primary IP','ip',device=>!String(device.primaryIp&#124;&#124;'').trim()], ['Missing Device Type','.map` at L2922. · Owner: renderDeviceQualityCards@2922
- [renderArchivedSoftware · 2930:42](../../interface/application.js#L2930) — Builds template markup using `"device-management/render-archived-software-2"`. · Owner: renderDevicesHTML@2880 · Called from L2950
- [getConfiguredSoftwareCatalogueEntries(…).filter argument 1 · 2931:79](../../interface/application.js#L2931) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).filter` at L2931. · Owner: renderArchivedSoftware@2930
- [appState.devices.map argument 1 · 2932:53](../../interface/application.js#L2932) — Supplied to `appState.devices.map` at L2932. · Owner: renderArchivedSoftware@2930
- [archived.filter argument 1 · 2934:46](../../interface/application.js#L2934) — Supplied to `archived.filter` at L2934. · Owner: appState.devices.map argument 1@2932
- [appState.devices.map(…).filter argument 1 · 2935:28](../../interface/application.js#L2935) — Supplied to `appState.devices.map(…).filter` at L2932. · Owner: renderArchivedSoftware@2930
- [affected.sort argument 1 · 2937:110](../../interface/application.js#L2937) — Supplied to `affected.sort` at L2937. · Owner: renderArchivedSoftware@2930
- [affected.sort(…).map argument 1 · 2937:189](../../interface/application.js#L2937) — Supplied to `affected.sort(…).map` at L2937. · Owner: renderArchivedSoftware@2930
- [x.software.map argument 1 · 2937:363](../../interface/application.js#L2937) — Supplied to `x.software.map` at L2937. · Owner: affected.sort(…).map argument 1@2937
- [appState.devices.filter argument 1 · 2940:906](../../interface/application.js#L2940) — Supplied to `appState.devices.filter` at L2940. · Owner: renderDevicesHTML@2880
- [appState.devices.filter argument 1 · 2940:1043](../../interface/application.js#L2940) — Supplied to `appState.devices.filter` at L2940. · Owner: renderDevicesHTML@2880
- [appState.devices.map argument 1 · 2940:1194](../../interface/application.js#L2940) — Supplied to `appState.devices.map` at L2940. · Owner: renderDevicesHTML@2880
- [\[\['Total Devices',appState.devices.length,'i-box','orange','Recorded in inventory'\],\['With Primary I.map argument 1 · 2940:1292](../../interface/application.js#L2940) — Supplied to `[['Total Devices',appState.devices.length,'i-box','orange','Recorded in inventory'],['With Primary I.map` at L2940. · Owner: renderDevicesHTML@2880
- [\[\['Devices by Type','type'\],\['Devices by Location','location'\]\].map argument 1 · 2940:1494](../../interface/application.js#L2940) — Supplied to `[['Devices by Type','type'],['Devices by Location','location']].map` at L2940. · Owner: renderDevicesHTML@2880
- [appState.devices.forEach argument 1 · 2942:58](../../interface/application.js#L2942) — Supplied to `appState.devices.forEach` at L2942. · Owner: \[\['Devices by Type','type'\],\['Devices by Location','location'\]\].map argument 1@2940
- [\[...counts.entries()\].sort argument 1 · 2947:73](../../interface/application.js#L2947) — Supplied to `[...counts.entries()].sort` at L2947. · Owner: \[\['Devices by Type','type'\],\['Devices by Location','location'\]\].map argument 1@2940
- [groups.map argument 1 · 2948:68](../../interface/application.js#L2948) — Supplied to `groups.map` at L2948. · Owner: \[\['Devices by Type','type'\],\['Devices by Location','location'\]\].map argument 1@2940
- [groups.map argument 1 · 2949:306](../../interface/application.js#L2949) — Supplied to `groups.map` at L2949. · Owner: \[\['Devices by Type','type'\],\['Devices by Location','location'\]\].map argument 1@2940
- [\[\['Manufacturers','manufacturer','i-box','orange'\],\['Models','model','i-grid',''\],\['Mounting Methods.map argument 1 · 2950:220](../../interface/application.js#L2950) — Supplied to `[['Manufacturers','manufacturer','i-box','orange'],['Models','model','i-grid',''],['Mounting Methods.map` at L2950. · Owner: renderDevicesHTML@2880
- [getUniqueDeviceTypes(…).sort argument 1 · 2950:920](../../interface/application.js#L2950) — Supplied to `getUniqueDeviceTypes(…).sort` at L2950. · Owner: renderDevicesHTML@2880
- [getUniqueDeviceTypes(…).sort(…).map argument 1 · 2950:951](../../interface/application.js#L2950) — Supplied to `getUniqueDeviceTypes(…).sort(…).map` at L2950. · Owner: renderDevicesHTML@2880
- [\['Active','Maintenance','Retired'\].map argument 1 · 2950:1130](../../interface/application.js#L2950) — Supplied to `['Active','Maintenance','Retired'].map` at L2950. · Owner: renderDevicesHTML@2880
- [appState.devices.map argument 1 · 2950:1253](../../interface/application.js#L2950) — Supplied to `appState.devices.map` at L2950. · Owner: renderDevicesHTML@2880
- [\[...new Set(appState.devices.map(d=&gt;d.location||'Unknown'))\].sort argument 1 · 2950:1286](../../interface/application.js#L2950) — Supplied to `[...new Set(appState.devices.map(d=>d.location&#124;&#124;'Unknown'))].sort` at L2950. · Owner: renderDevicesHTML@2880
- [\[...new Set(appState.devices.map(d=&gt;d.location||'Unknown'))\].sort(…).map argument 1 · 2950:1317](../../interface/application.js#L2950) — Supplied to `[...new Set(appState.devices.map(d=>d.location&#124;&#124;'Unknown'))].sort(…).map` at L2950. · Owner: renderDevicesHTML@2880
- [\[\['name-asc','Name A–Z'\],\['name-desc','Name Z–A'\],\['type-asc','Type A–Z'\],\['type-desc','Type Z–A'\],\[.map argument 1 · 2950:2329](../../interface/application.js#L2950) — Supplied to `[['name-asc','Name A–Z'],['name-desc','Name Z–A'],['type-asc','Type A–Z'],['type-desc','Type Z–A'],[.map` at L2950. · Owner: renderDevicesHTML@2880
- [getVisibleDevices(…).map argument 1 · 2950:2467](../../interface/application.js#L2950) — Supplied to `getVisibleDevices(…).map` at L2950. · Owner: renderDevicesHTML@2880
- [appState.racks.find argument 1 · 2951:70](../../interface/application.js#L2951) — Supplied to `appState.racks.find` at L2951. · Owner: getVisibleDevices(…).map argument 1@2950
- [getManagedDeviceTypeOrLocationNames · 2969:9](../../interface/application.js#L2969) · Called from L2976,2977,2984,3008,3044
- [appState.devices.map argument 1 · 2973:65](../../interface/application.js#L2973) — Supplied to `appState.devices.map` at L2973. · Owner: getManagedDeviceTypeOrLocationNames@2969
- [\[...new Set(\[...list,...appState.devices.map(d=&gt;d\[prop\])\].filter(Boolean))\].sort argument 1 · 2974:23](../../interface/application.js#L2974) — Supplied to `[...new Set([...list,...appState.devices.map(d=>d[prop])].filter(Boolean))].sort` at L2973. · Owner: getManagedDeviceTypeOrLocationNames@2969
- [getUniqueDeviceTypes · 2976:9](../../interface/application.js#L2976) · Called from L2020,2026,2506,2950,5847,5866,5891,5943,5967,7264
- [defaultData.deviceTypes.filter argument 1 · 2976:145](../../interface/application.js#L2976) — Supplied to `defaultData.deviceTypes.filter` at L2976. · Owner: getUniqueDeviceTypes@2976
- [\[...new Set(\[...getManagedDeviceTypeOrLocationNames('type'), ...defaultData.deviceTypes.filter(name=.sort argument 1 · 2976:207](../../interface/application.js#L2976) — Supplied to `[...new Set([...getManagedDeviceTypeOrLocationNames('type'), ...defaultData.deviceTypes.filter(name=.sort` at L2976. · Owner: getUniqueDeviceTypes@2976
- [getUniqueDeviceLocations · 2977:9](../../interface/application.js#L2977) · Called from L2506,2952,7265
- [isProtectedDeviceTypeOrLocation · 2978:9](../../interface/application.js#L2978) · Called from L2989,3008,3054
- [openDeviceCatalogueManager · 2981:17](../../interface/application.js#L2981) — Builds template markup using `"device-management/fields-14"`, `"device-management/fields-13"`, `"device-management/actions-7"`. · Called from L3001,3002,9239,10739
- [all.filter argument 1 · 2985:38](../../interface/application.js#L2985) — Supplied to `all.filter` at L2985. · Owner: openDeviceCatalogueManager@2981
- [entries.map argument 1 · 2987:385](../../interface/application.js#L2987) — Supplied to `entries.map` at L2987. · Owner: openDeviceCatalogueManager@2981
- [appState.devices.filter argument 1 · 2988:55](../../interface/application.js#L2988) — Supplied to `appState.devices.filter` at L2988. · Owner: entries.map argument 1@2987
- [openManageTypesModal · 3001:9](../../interface/application.js#L3001) · Called from L2035,9256
- [openManageLocationsModal · 3002:9](../../interface/application.js#L3002) · Called from L9257
- [requestDeviceCatalogueEntryDeletion · 3005:17](../../interface/application.js#L3005) — Builds template markup using `"device-management/request-device-catalogue-entry-deletion-1"`. · Called from L3057,9253
- [appState.devices.filter argument 1 · 3009:52](../../interface/application.js#L3009) — Supplied to `appState.devices.filter` at L3009. · Owner: requestDeviceCatalogueEntryDeletion@3005
- [cancelDeviceCatalogueEntryDeletion · 3027:9](../../interface/application.js#L3027) · Called from L3037,4548,9254
- [applyConfirmedDeviceCatalogueEntryDeletion · 3034:9](../../interface/application.js#L3034) · Called from L9255
- [applyDeviceCatalogueChange · 3042:9](../../interface/application.js#L3042) · Called from L3039,3099,3100,9238,9244
- [list.some argument 1 · 3052:30](../../interface/application.js#L3052) — Supplied to `list.some` at L3052. · Owner: applyDeviceCatalogueChange@3042
- [appState.devices.filter argument 1 · 3056:52](../../interface/application.js#L3056) — Supplied to `appState.devices.filter` at L3056. · Owner: applyDeviceCatalogueChange@3042
- [editDeviceTypePrompt · 3062:9](../../interface/application.js#L3062) · Called from L9265
- [editDeviceLocationPrompt · 3063:9](../../interface/application.js#L3063) · Called from L9269
- [openDeviceTypeOrLocationRename · 3064:17](../../interface/application.js#L3064) — Builds template markup using `"devices/open-device-type-or-location-rename-1"`. · Called from L3062,3063,9252
- [cancelDeviceCatalogueEntryRename · 3079:17](../../interface/application.js#L3079) · Called from L3083,4553,9245
- [confirmDiscardDeviceFormChanges argument 1 · 3083:47](../../interface/application.js#L3083) — Supplied to `confirmDiscardDeviceFormChanges` at L3083. · Owner: cancelDeviceCatalogueEntryRename@3079
- [\[...manager.querySelectorAll('\[data-action="rename-device-catalogue-entry"\]')\].find argument 1 · 3092:112](../../interface/application.js#L3092) — Supplied to `[...manager.querySelectorAll('[data-action="rename-device-catalogue-entry"]')].find` at L3092. · Owner: cancelDeviceCatalogueEntryRename@3079
- [deleteDeviceType · 3099:9](../../interface/application.js#L3099) · Called from L9264
- [deleteDeviceLocation · 3100:9](../../interface/application.js#L3100) · Called from L9268
- [findSubnetUsingGatewayAddress · 3108:9](../../interface/application.js#L3108) · Called from L1136,4226,4250
- [appState.subnets.find argument 1 · 3109:42](../../interface/application.js#L3109) — Supplied to `appState.subnets.find` at L3109. · Owner: findSubnetUsingGatewayAddress@3108
- [calculateSubnetUtilisationSummary · 3112:9](../../interface/application.js#L3112) · Called from L1740,1835,3235,3283
- [appState.devices.filter argument 1 · 3116:60](../../interface/application.js#L3116) — Supplied to `appState.devices.filter` at L3116. · Owner: calculateSubnetUtilisationSummary@3112
- [appState.devices.filter(…).map argument 1 · 3116:94](../../interface/application.js#L3116) — Supplied to `appState.devices.filter(…).map` at L3116. · Owner: calculateSubnetUtilisationSummary@3112
- [\[...owners\].filter argument 1 · 3121:49](../../interface/application.js#L3121) — Supplied to `[...owners].filter` at L3121. · Owner: calculateSubnetUtilisationSummary@3112
- [\[...owners\].filter(…).map argument 1 · 3121:73](../../interface/application.js#L3121) — Supplied to `[...owners].filter(…).map` at L3121. · Owner: calculateSubnetUtilisationSummary@3112
- [renderSubnetHierarchyPreview · 3139:9](../../interface/application.js#L3139) — Builds template markup using `"ipam/render-subnet-hierarchy-preview-1"`. · Called from L3264,3277
- [subnets.map argument 1 · 3141:45](../../interface/application.js#L3141) — Supplied to `subnets.map` at L3141. · Owner: renderSubnetHierarchyPreview@3139
- [nodes · 3149:13](../../interface/application.js#L3149) · Owner: renderSubnetHierarchyPreview@3139 · Called from L3156,3169 · Other refs interface/screens/ipam.html:12,14
- [byParent.get(parent) || \[\].map argument 1 · 3150:57](../../interface/application.js#L3150) — Supplied to `byParent.get(parent) &#124;&#124; [].map` at L3150. · Owner: nodes@3149
- [subnets.filter argument 1 · 3170:45](../../interface/application.js#L3170) — Supplied to `subnets.filter` at L3170. · Owner: renderSubnetHierarchyPreview@3139
- [renderIpamManage · 3175:9](../../interface/application.js#L3175) — Builds template markup using `"ipam/render-ipam-manage-1"`. · Called from L3227
- [appState.subnets.filter argument 1 · 3176:50](../../interface/application.js#L3176) — Supplied to `appState.subnets.filter` at L3176. · Owner: renderIpamManage@3175
- [appState.subnets.filter argument 1 · 3177:52](../../interface/application.js#L3177) — Supplied to `appState.subnets.filter` at L3177. · Owner: renderIpamManage@3175
- [blocks.map argument 1 · 3179:37](../../interface/application.js#L3179) — Supplied to `blocks.map` at L3179. · Owner: renderIpamManage@3175
- [networks.filter argument 1 · 3181:54](../../interface/application.js#L3181) — Supplied to `networks.filter` at L3181. · Owner: blocks.map argument 1@3179
- [vlans.filter argument 1 · 3182:36](../../interface/application.js#L3182) — Supplied to `vlans.filter` at L3182. · Owner: blocks.map argument 1@3179
- [networks.filter argument 1 · 3184:41](../../interface/application.js#L3184) — Supplied to `networks.filter` at L3184. · Owner: renderIpamManage@3175
- [blocks.some argument 1 · 3184:57](../../interface/application.js#L3184) — Supplied to `blocks.some` at L3184. · Owner: networks.filter argument 1@3184
- [vlans.filter argument 1 · 3185:43](../../interface/application.js#L3185) — Supplied to `vlans.filter` at L3185. · Owner: renderIpamManage@3175
- [blocks.some argument 1 · 3185:59](../../interface/application.js#L3185) — Supplied to `blocks.some` at L3185. · Owner: vlans.filter argument 1@3185
- [groups.filter argument 1 · 3189:79](../../interface/application.js#L3189) — Supplied to `groups.filter` at L3189. · Owner: renderIpamManage@3175
- [displayed.flatMap argument 1 · 3190:52](../../interface/application.js#L3190) — Supplied to `displayed.flatMap` at L3190. · Owner: renderIpamManage@3175
- [scopedNetworks.find argument 1 · 3191:53](../../interface/application.js#L3191) — Supplied to `scopedNetworks.find` at L3191. · Owner: renderIpamManage@3175
- [legacy.filter argument 1 · 3193:40](../../interface/application.js#L3193) — Supplied to `legacy.filter` at L3193. · Owner: renderIpamManage@3175
- [legacy.filter argument 1 · 3194:43](../../interface/application.js#L3194) — Supplied to `legacy.filter` at L3194. · Owner: renderIpamManage@3175
- [legacy.filter argument 1 · 3195:42](../../interface/application.js#L3195) — Supplied to `legacy.filter` at L3195. · Owner: renderIpamManage@3175
- [legacy.filter argument 1 · 3196:44](../../interface/application.js#L3196) — Supplied to `legacy.filter` at L3196. · Owner: renderIpamManage@3175
- [displayed.map argument 1 · 3198:47](../../interface/application.js#L3198) — Supplied to `displayed.map` at L3198. · Owner: renderIpamManage@3175
- [group.list.map argument 1 · 3201:50](../../interface/application.js#L3201) — Supplied to `group.list.map` at L3201. · Owner: displayed.map argument 1@3198
- [group.vlans.filter argument 1 · 3212:52](../../interface/application.js#L3212) — Supplied to `group.vlans.filter` at L3212. · Owner: displayed.map argument 1@3198
- [group.list.filter argument 1 · 3212:73](../../interface/application.js#L3212) — Supplied to `group.list.filter` at L3212. · Owner: group.vlans.filter argument 1@3212
- [group.vlans.filter(…).map argument 1 · 3213:26](../../interface/application.js#L3213) — Supplied to `group.vlans.filter(…).map` at L3212. · Owner: displayed.map argument 1@3198
- [renderIpamHTML · 3226:9](../../interface/application.js#L3226) — Builds template markup using `"ipam/render-ipam-html-2"`, `"ipam/render-ipam-html-3"`, `"ipam/render-ipam-html-4"`, `"ipam/block-summary-2"`, `"ipam/render-ipam-html-5"`, `"ipam/network-information-panel-2"`, `"ipam/ipam-status-legend-1"`, `"ipam/ipam-overview-cards-1"`, `"ipam/ip-list-html-1"`, `"ipam/render-ipam-html-6"`, `"ipam/render-ipam-html-24"`, `"ipam/render-ipam-html-7"`, `"ipam/render-ipam-html-14"`, `"ipam/render-ipam-html-23"`, `"ipam/render-ipam-html-15"`, `"ipam/render-ipam-html-19"`, `"ipam/render-ipam-html-17"`, `"ipam/render-ipam-html-18"`, `"ipam/render-ipam-html-20"`, `"ipam/render-ipam-html-21"`, `"ipam/render-ipam-html-22"`. · Called from L1595
- [appState.subnets.filter argument 1 · 3231:56](../../interface/application.js#L3231) — Supplied to `appState.subnets.filter` at L3231. · Owner: renderIpamHTML@3226
- [appState.subnets.filter argument 1 · 3232:58](../../interface/application.js#L3232) — Supplied to `appState.subnets.filter` at L3232. · Owner: renderIpamHTML@3226
- [blocks.map argument 1 · 3248:43](../../interface/application.js#L3248) — Supplied to `blocks.map` at L3248. · Owner: renderIpamHTML@3226
- [networks.filter argument 1 · 3248:87](../../interface/application.js#L3248) — Supplied to `networks.filter` at L3248. · Owner: blocks.map argument 1@3248
- [networks.filter argument 1 · 3249:51](../../interface/application.js#L3249) — Supplied to `networks.filter` at L3249. · Owner: renderIpamHTML@3226
- [blocks.some argument 1 · 3249:69](../../interface/application.js#L3249) — Supplied to `blocks.some` at L3249. · Owner: networks.filter argument 1@3249
- [groups.map argument 1 · 3251:50](../../interface/application.js#L3251) — Supplied to `groups.map` at L3251. · Owner: renderIpamHTML@3226
- [list.flatMap argument 1 · 3254:64](../../interface/application.js#L3254) — Supplied to `list.flatMap` at L3254. · Owner: groups.map argument 1@3251
- [overviewStats.map argument 1 · 3257:93](../../interface/application.js#L3257) — Supplied to `overviewStats.map` at L3257. · Owner: renderIpamHTML@3226
- [appState.subnets.filter argument 1 · 3259:63](../../interface/application.js#L3259) — Supplied to `appState.subnets.filter` at L3259. · Owner: renderIpamHTML@3226
- [availableNetworks.find argument 1 · 3262:51](../../interface/application.js#L3262) — Supplied to `availableNetworks.find` at L3262. · Owner: renderIpamHTML@3226
- [appState.subnets.filter argument 1 · 3278:56](../../interface/application.js#L3278) — Supplied to `appState.subnets.filter` at L3278. · Owner: renderIpamHTML@3226
- [\[\['IP Address Blocks', blocks.length\], \['Network / VLAN Subnets', 0\], \['Host Allocations', 0\]\].map argument 1 · 3280:216](../../interface/application.js#L3280) — Supplied to `[['IP Address Blocks', blocks.length], ['Network / VLAN Subnets', 0], ['Host Allocations', 0]].map` at L3280. · Owner: renderIpamHTML@3226
- [appState.subnets.find argument 1 · 3302:57](../../interface/application.js#L3302) — Supplied to `appState.subnets.find` at L3302. · Owner: renderIpamHTML@3226
- [networkInfoItems.map argument 1 · 3318:126](../../interface/application.js#L3318) — Supplied to `networkInfoItems.map` at L3318. · Owner: renderIpamHTML@3226
- [appState.devices.some argument 1 · 3331:122](../../interface/application.js#L3331) — Supplied to `appState.devices.some` at L3331. · Owner: renderIpamHTML@3226
- [appState.devices.some argument 1 · 3331:244](../../interface/application.js#L3331) — Supplied to `appState.devices.some` at L3331. · Owner: renderIpamHTML@3226
- [\[ip, alloc?.hostname, reservedDevice?.name\].some argument 1 · 3341:103](../../interface/application.js#L3341) — Supplied to `[ip, alloc?.hostname, reservedDevice?.name].some` at L3341. · Owner: renderIpamHTML@3226
- [availableNetworks.map argument 1 · 3353:97](../../interface/application.js#L3353) — Supplied to `availableNetworks.map` at L3353. · Owner: renderIpamHTML@3226
- [activeSubnetUtilisationSummary.duplicates.map argument 1 · 3353:1366](../../interface/application.js#L3353) — Supplied to `activeSubnetUtilisationSummary.duplicates.map` at L3353. · Owner: renderIpamHTML@3226
- [\[\['1-32','.1–.32'\],\['33-64','.33–.64'\],\['65-128','.65–.128'\],\['129-192','.129–.192'\],\['193-254','.19.map argument 1 · 3353:2171](../../interface/application.js#L3353) — Supplied to `[['1-32','.1–.32'],['33-64','.33–.64'],['65-128','.65–.128'],['129-192','.129–.192'],['193-254','.19.map` at L3353. · Owner: renderIpamHTML@3226
- [\['All','Available','Assigned','Reserved'\].map argument 1 · 3353:2425](../../interface/application.js#L3353) — Supplied to `['All','Available','Assigned','Reserved'].map` at L3353. · Owner: renderIpamHTML@3226
- [appState.subnets.find argument 1 · 3356:282](../../interface/application.js#L3356) — Supplied to `appState.subnets.find` at L3356. · Owner: renderIpamHTML@3226
- [IIFE · 3356:382](../../interface/application.js#L3356) — Supplied to `<immediately invoked function>` at L3356. · Owner: renderIpamHTML@3226
- [legacy.filter argument 1 · 3358:54](../../interface/application.js#L3358) — Supplied to `legacy.filter` at L3358. · Owner: IIFE@3356
- [legacy.filter argument 1 · 3359:57](../../interface/application.js#L3359) — Supplied to `legacy.filter` at L3359. · Owner: IIFE@3356
- [legacy.filter argument 1 · 3360:56](../../interface/application.js#L3360) — Supplied to `legacy.filter` at L3360. · Owner: IIFE@3356
- [legacy.filter argument 1 · 3361:58](../../interface/application.js#L3361) — Supplied to `legacy.filter` at L3361. · Owner: IIFE@3356
- [IIFE · 3365:27](../../interface/application.js#L3365) — Supplied to `<immediately invoked function>` at L3365. · Owner: renderIpamHTML@3226
- [appState.subnets.filter argument 1 · 3366:68](../../interface/application.js#L3366) — Supplied to `appState.subnets.filter` at L3366. · Owner: IIFE@3365
- [blocks.map argument 1 · 3367:55](../../interface/application.js#L3367) — Supplied to `blocks.map` at L3367. · Owner: IIFE@3365
- [appState.vlans.filter argument 1 · 3369:62](../../interface/application.js#L3369) — Supplied to `appState.vlans.filter` at L3369. · Owner: blocks.map argument 1@3367
- [appState.vlans.filter argument 1 · 3373:62](../../interface/application.js#L3373) — Supplied to `appState.vlans.filter` at L3373. · Owner: IIFE@3365
- [blocks.some argument 1 · 3373:95](../../interface/application.js#L3373) — Supplied to `blocks.some` at L3373. · Owner: appState.vlans.filter argument 1@3373
- [groups.filter argument 1 · 3375:50](../../interface/application.js#L3375) — Supplied to `groups.filter` at L3375. · Owner: IIFE@3365
- [groups.filter(…).map argument 1 · 3375:305](../../interface/application.js#L3375) — Supplied to `groups.filter(…).map` at L3375. · Owner: IIFE@3365
- [group.vlans.slice(…).sort argument 1 · 3375:728](../../interface/application.js#L3375) — Supplied to `group.vlans.slice(…).sort` at L3375. · Owner: groups.filter(…).map argument 1@3375
- [group.vlans.slice(…).sort(…).map argument 1 · 3375:776](../../interface/application.js#L3375) — Supplied to `group.vlans.slice(…).sort(…).map` at L3375. · Owner: groups.filter(…).map argument 1@3375
- [appState.subnets.filter argument 1 · 3376:85](../../interface/application.js#L3376) — Supplied to `appState.subnets.filter` at L3376. · Owner: group.vlans.slice(…).sort(…).map argument 1@3375
- [availableNetworks.map argument 1 · 3382:52](../../interface/application.js#L3382) — Supplied to `availableNetworks.map` at L3382. · Owner: renderIpamHTML@3226
- [\[\['Assigned',activeSubnetUtilisationSummary.assigned,'text-blue-800 dark:text-sky-200'\],\['Reserved',.map argument 1 · 3384:1278](../../interface/application.js#L3384) — Supplied to `[['Assigned',activeSubnetUtilisationSummary.assigned,'text-blue-800 dark:text-sky-200'],['Reserved',.map` at L3384. · Owner: renderIpamHTML@3226
- [activeSubnetUtilisationSummary.duplicates.map argument 1 · 3384:1727](../../interface/application.js#L3384) — Supplied to `activeSubnetUtilisationSummary.duplicates.map` at L3384. · Owner: renderIpamHTML@3226
- [\['All','Available','Assigned','Reserved'\].map argument 1 · 3384:3272](../../interface/application.js#L3384) — Supplied to `['All','Available','Assigned','Reserved'].map` at L3384. · Owner: renderIpamHTML@3226
- [changeSubnet · 3387:9](../../interface/application.js#L3387) · Called from L8587 · Other refs interface/screens/ipam.html:299
- [appState.subnets.some argument 1 · 3389:40](../../interface/application.js#L3389) — Supplied to `appState.subnets.some` at L3389. · Owner: changeSubnet@3387
- [planBulkSubnetAddressAssignment · 3400:9](../../interface/application.js#L3400) · Called from L3454,3481
- [appState.devices.filter argument 1 · 3411:54](../../interface/application.js#L3411) — Supplied to `appState.devices.filter` at L3411. · Owner: planBulkSubnetAddressAssignment@3400
- [openIpamModal · 3426:9](../../interface/application.js#L3426) · Called from L3435,3439,3539,3845,3991,4063,4067,4236
- [openBulkIpModal · 3431:9](../../interface/application.js#L3431) — Builds template markup using `"ipam/open-bulk-ip-modal-1"`. · Called from L3465,9303
- [appState.subnets.find argument 1 · 3432:42](../../interface/application.js#L3432) — Supplied to `appState.subnets.find` at L3432. · Owner: openBulkIpModal@3431
- [appState.subnets.find argument 1 · 3435:220](../../interface/application.js#L3435) — Supplied to `appState.subnets.find` at L3435. · Owner: openBulkIpModal@3431
- [confirmIpamBulkAssignment · 3438:9](../../interface/application.js#L3438) — Builds template markup using `"ipam/confirm-ipam-bulk-assignment-2"`, `"ipam/confirm-ipam-bulk-assignment-1"`. · Called from L3457
- [handleBulkIpSubmit · 3442:9](../../interface/application.js#L3442) · Called from L8536
- [appState.subnets.find argument 1 · 3444:48](../../interface/application.js#L3444) — Supplied to `appState.subnets.find` at L3444. · Owner: handleBulkIpSubmit@3442
- [plan.changes.slice(…).map argument 1 · 3456:54](../../interface/application.js#L3456) — Supplied to `plan.changes.slice(…).map` at L3456. · Owner: handleBulkIpSubmit@3442
- [returnToBulkIpAddressEditor · 3461:9](../../interface/application.js#L3461) · Called from L9478
- [appState.subnets.find argument 1 · 3466:72](../../interface/application.js#L3466) — Supplied to `appState.subnets.find` at L3466. · Owner: returnToBulkIpAddressEditor@3461
- [Object.entries(…).forEach argument 1 · 3470:44](../../interface/application.js#L3470) — Supplied to `Object.entries(…).forEach` at L3470. · Owner: returnToBulkIpAddressEditor@3461
- [applyBulkIpChanges · 3477:9](../../interface/application.js#L3477) · Called from L9305
- [appState.subnets.find argument 1 · 3480:48](../../interface/application.js#L3480) — Supplied to `appState.subnets.find` at L3480. · Owner: applyBulkIpChanges@3477
- [subnetCidrFeedback · 3491:9](../../interface/application.js#L3491) · Called from L3524
- [suggestSubnetGateway · 3509:9](../../interface/application.js#L3509) · Called from L3562,8560
- [openSubnetModal · 3537:1](../../interface/application.js#L3537) — Builds template markup using `"ipam/open-subnet-modal-1"`. · Called from L3581,7459,9298,9300,9308
- [appState.subnets.find argument 1 · 3538:53](../../interface/application.js#L3538) — Supplied to `appState.subnets.find` at L3538. · Owner: openSubnetModal@3537
- [appState.subnets.filter argument 1 · 3539:508](../../interface/application.js#L3539) — Supplied to `appState.subnets.filter` at L3539. · Owner: openSubnetModal@3537
- [appState.subnets.filter(…).map argument 1 · 3539:562](../../interface/application.js#L3539) — Supplied to `appState.subnets.filter(…).map` at L3539. · Owner: openSubnetModal@3537
- [\['LAN','Management','VPN'\].map argument 1 · 3539:1137](../../interface/application.js#L3539) — Supplied to `['LAN','Management','VPN'].map` at L3539. · Owner: openSubnetModal@3537
- [updateSubnetTypePreview · 3541:37](../../interface/application.js#L3541) · Owner: openSubnetModal@3537 · Called from L3560,3561
- [document.querySelectorAll(…).forEach argument 1 · 3544:81](../../interface/application.js#L3544) — Supplied to `document.querySelectorAll(…).forEach` at L3544. · Owner: updateSubnetTypePreview@3541
- [document.getElementById(…).addEventListener argument 2 · 3560:70](../../interface/application.js#L3560) — Supplied to `document.getElementById(…).addEventListener` at [3560](../../interface/application.js#L3560) for `change`. · Owner: openSubnetModal@3537
- [openSubnetModalByVlanId · 3567:9](../../interface/application.js#L3567) · Called from L9306
- [appState.vlans.find argument 1 · 3568:46](../../interface/application.js#L3568) — Supplied to `appState.vlans.find` at L3568. · Owner: openSubnetModalByVlanId@3567
- [appState.subnets.filter argument 1 · 3571:53](../../interface/application.js#L3571) — Supplied to `appState.subnets.filter` at L3571. · Owner: openSubnetModalByVlanId@3567
- [matches.filter argument 1 · 3578:43](../../interface/application.js#L3578) — Supplied to `matches.filter` at L3578. · Owner: openSubnetModalByVlanId@3567
- [handleSubnetSubmit · 3587:9](../../interface/application.js#L3587) · Called from L8537
- [appState.subnets.find argument 1 · 3602:67](../../interface/application.js#L3602) — Supplied to `appState.subnets.find` at L3602. · Owner: handleSubnetSubmit@3587
- [appState.subnets.map argument 1 · 3609:56](../../interface/application.js#L3609) — Supplied to `appState.subnets.map` at L3609. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3633:53](../../interface/application.js#L3633) — Supplied to `appState.subnets.find` at L3633. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3638:56](../../interface/application.js#L3638) — Supplied to `appState.subnets.find` at L3638. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3666:59](../../interface/application.js#L3666) — Supplied to `appState.subnets.find` at L3666. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3674:69](../../interface/application.js#L3674) — Supplied to `appState.subnets.find` at L3674. · Owner: handleSubnetSubmit@3587
- [appState.subnets.filter argument 1 · 3684:61](../../interface/application.js#L3684) — Supplied to `appState.subnets.filter` at L3684. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3690:85](../../interface/application.js#L3690) — Supplied to `appState.subnets.find` at L3690. · Owner: handleSubnetSubmit@3587
- [appState.vlans.find argument 1 · 3696:73](../../interface/application.js#L3696) — Supplied to `appState.vlans.find` at L3696. · Owner: handleSubnetSubmit@3587
- [appState.subnets.some argument 1 · 3697:80](../../interface/application.js#L3697) — Supplied to `appState.subnets.some` at L3697. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3704:76](../../interface/application.js#L3704) — Supplied to `appState.subnets.find` at L3704. · Owner: handleSubnetSubmit@3587
- [appState.devices.filter argument 1 · 3705:67](../../interface/application.js#L3705) — Supplied to `appState.devices.filter` at L3705. · Owner: handleSubnetSubmit@3587
- [appState.subnets.find argument 1 · 3722:51](../../interface/application.js#L3722) — Supplied to `appState.subnets.find` at L3722. · Owner: handleSubnetSubmit@3587
- [appState.devices.filter argument 1 · 3730:70](../../interface/application.js#L3730) — Supplied to `appState.devices.filter` at L3730. · Owner: handleSubnetSubmit@3587
- [Object.keys(…).filter argument 1 · 3731:85](../../interface/application.js#L3731) — Supplied to `Object.keys(…).filter` at L3731. · Owner: handleSubnetSubmit@3587
- [appState.subnets.some argument 1 · 3746:44](../../interface/application.js#L3746) — Supplied to `appState.subnets.some` at L3746. · Owner: handleSubnetSubmit@3587
- [appState.vlans.filter argument 1 · 3747:60](../../interface/application.js#L3747) — Supplied to `appState.vlans.filter` at L3747. · Owner: handleSubnetSubmit@3587
- [appState.vlans.find argument 1 · 3757:52](../../interface/application.js#L3757) — Supplied to `appState.vlans.find` at L3757. · Owner: handleSubnetSubmit@3587
- [setTimeout argument 1 · 3787:28](../../interface/application.js#L3787) — Supplied to `setTimeout` at L3787. · Owner: handleSubnetSubmit@3587
- [showSubnetFormError · 3794:9](../../interface/application.js#L3794) · Called from L1408,3597,3604,3613,3620,3628,3639,3640,3646,3650,3654,3658,3662,3668,3687,3692,3698,3713,3724,3733,3779,3868,10519
- [formatSubnetValidationMessage · 3810:9](../../interface/application.js#L3810) · Called from L3613,3687,3797,3938,3972,10516
- [all.find argument 1 · 3814:38](../../interface/application.js#L3814) — Supplied to `all.find` at L3814. · Owner: formatSubnetValidationMessage@3810
- [all.find argument 1 · 3814:93](../../interface/application.js#L3814) — Supplied to `all.find` at L3814. · Owner: formatSubnetValidationMessage@3810
- [subnetNameConflicts · 3824:9](../../interface/application.js#L3824) · Called from L3640,3951
- [records.some argument 1 · 3827:41](../../interface/application.js#L3827) — Supplied to `records.some` at L3827. · Owner: subnetNameConflicts@3824
- [subnetHasVlan · 3831:9](../../interface/application.js#L3831) · Called from L3956,4105,4184,4186,5012,5023
- [validateSubnetGatewayField · 3834:9](../../interface/application.js#L3834) · Called from L3560,8560,8564
- [openMultipleSubnets · 3842:9](../../interface/application.js#L3842) — Builds template markup using `"ipam/multiple-subnets-generator"`. · Called from L3996,9299
- [option · 3844:49](../../interface/application.js#L3844) · Owner: openMultipleSubnets@3842 · Called from L3845 · Other refs interface/screens/device-details.html:20,60,69,83,88,90,109,112,118,119,120,125,140,141,142,206; interface/screens/settings.html:81,167; interface/screens/device-inventory.html:7,8,9,12,16,20,24; interface/screens/dashboard.html:21,22,23,24,31,32,33,272,273; interface/screens/device-management.html:14,39,63,65,76,89,91,93,99,128,130,245,256,259,273,275; interface/screens/devices.html:265,269; interface/screens/racks.html:240,263,264,265,270,289,292,293; interface/screens/audit-trail.html:19,20,21; interface/screens/ipam.html:329,330,379,380,381,382,404,445,446,447,471,472,475,480; interface/screens/users.html:35,36,42; interface/screens/service-desk.html:22,23,24,63,64,65,66,71,122,123,128
- [\['none','existing','new'\].map argument 1 · 3845:119](../../interface/application.js#L3845) — Supplied to `['none','existing','new'].map` at L3845. · Owner: openMultipleSubnets@3842
- [appState.subnets.filter argument 1 · 3845:184](../../interface/application.js#L3845) — Supplied to `appState.subnets.filter` at L3845. · Owner: openMultipleSubnets@3842
- [appState.subnets.filter(…).map argument 1 · 3845:213](../../interface/application.js#L3845) — Supplied to `appState.subnets.filter(…).map` at L3845. · Owner: openMultipleSubnets@3842
- [\['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'\].map argument 1 · 3845:326](../../interface/application.js#L3845) — Supplied to `['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'].map` at L3845. · Owner: openMultipleSubnets@3842
- [\[23,24,25,26,27,28,29,30\].map argument 1 · 3845:474](../../interface/application.js#L3845) — Supplied to `[23,24,25,26,27,28,29,30].map` at L3845. · Owner: openMultipleSubnets@3842
- [\['First usable IP','Last usable IP'\].map argument 1 · 3845:589](../../interface/application.js#L3845) — Supplied to `['First usable IP','Last usable IP'].map` at L3845. · Owner: openMultipleSubnets@3842
- [\[\['consecutive','Consecutive'\],\['tenth','Every 10th Subnet'\],\['custom','Custom CIDRs'\]\].map argument 1 · 3845:723](../../interface/application.js#L3845) — Supplied to `[['consecutive','Consecutive'],['tenth','Every 10th Subnet'],['custom','Custom CIDRs']].map` at L3845. · Owner: openMultipleSubnets@3842
- [visibility · 3849:30](../../interface/application.js#L3849) · Owner: openMultipleSubnets@3842 · Called from L3853 · Other refs interface/screens/device-management.html:271
- [form.querySelectorAll(…).forEach argument 1 · 3850:198](../../interface/application.js#L3850) — Supplied to `form.querySelectorAll(…).forEach` at L3850. · Owner: visibility@3849
- [planningVisibility · 3853:38](../../interface/application.js#L3853) · Owner: openMultipleSubnets@3842 · Called from L3854
- [planning.querySelectorAll(…).forEach argument 1 · 3853:106](../../interface/application.js#L3853) — Supplied to `planning.querySelectorAll(…).forEach` at L3853. · Owner: planningVisibility@3853
- [document.getElementById(…).addEventListener argument 2 · 3855:84](../../interface/application.js#L3855) — Supplied to `document.getElementById(…).addEventListener` at [3855](../../interface/application.js#L3855) for `change`. · Owner: openMultipleSubnets@3842
- [form.addEventListener argument 2 · 3865:44](../../interface/application.js#L3865) — Supplied to `form.addEventListener` at [3865](../../interface/application.js#L3865) for `submit`. · Owner: openMultipleSubnets@3842
- [calculateSubnetCapacity · 3871:9](../../interface/application.js#L3871) · Called from L3890
- [\[23,24,25,26,27,28,29,30\].find argument 1 · 3878:77](../../interface/application.js#L3878) — Supplied to `[23,24,25,26,27,28,29,30].find` at L3878. · Owner: calculateSubnetCapacity@3871
- [updateSubnetCapacityGuidance · 3883:9](../../interface/application.js#L3883) · Called from L3860,3864
- [read · 3885:24](../../interface/application.js#L3885) · Owner: updateSubnetCapacityGuidance@3883 · Called from L3886,3887,3898 · Other refs interface/screens/users.html:3
- [appState.subnets.find argument 1 · 3887:97](../../interface/application.js#L3887) — Supplied to `appState.subnets.find` at L3887. · Owner: updateSubnetCapacityGuidance@3883
- [generateSubnetBatchPreview · 3903:9](../../interface/application.js#L3903) · Called from L3868
- [reject · 3905:26](../../interface/application.js#L3905) · Owner: generateSubnetBatchPreview@3903 · Called from L3906,3907,3909,3911,3912,3916,3919,3920,3934,3935,3938
- [appState.subnets.find argument 1 · 3915:46](../../interface/application.js#L3915) — Supplied to `appState.subnets.find` at L3915. · Owner: generateSubnetBatchPreview@3903
- [Array.from argument 2 · 3924:50](../../interface/application.js#L3924) — Supplied to `Array.from` at L3924. · Owner: generateSubnetBatchPreview@3903
- [draft.rows.map argument 1 · 3931:42](../../interface/application.js#L3931) — Supplied to `draft.rows.map` at L3931. · Owner: generateSubnetBatchPreview@3903
- [getSubnetBatchIssues(…).filter argument 1 · 3940:110](../../interface/application.js#L3940) — Supplied to `getSubnetBatchIssues(…).filter` at L3940. · Owner: generateSubnetBatchPreview@3903
- [getSubnetBatchRecords · 3942:9](../../interface/application.js#L3942) · Called from L3940,4003,4007
- [draft.rows.map argument 1 · 3944:35](../../interface/application.js#L3944) — Supplied to `draft.rows.map` at L3944. · Owner: getSubnetBatchRecords@3942
- [getSubnetBatchIssues · 3946:9](../../interface/application.js#L3946) · Called from L3940,4003,4007
- [appState.subnets.filter(…).map argument 1 · 3947:109](../../interface/application.js#L3947) — Supplied to `appState.subnets.filter(…).map` at L3947. · Owner: getSubnetBatchIssues@3946
- [records.forEach argument 1 · 3948:29](../../interface/application.js#L3948) — Supplied to `records.forEach` at L3948. · Owner: getSubnetBatchIssues@3946
- [add · 3949:27](../../interface/application.js#L3949) · Owner: records.forEach argument 1@3948 · Called from L3950,3951,3952,3954,3955,3958,3959,3962,3965,3966 · Other refs interface/screens/device-details.html:113; interface/screens/settings.html:172,264,282; interface/screens/device-management.html:52,87,126,147,177,221,235,246,271,273,275,277; interface/screens/devices.html:251; interface/screens/shared.html:157; interface/screens/users.html:9,32
- [appState.vlans.find argument 1 · 3961:57](../../interface/application.js#L3961) — Supplied to `appState.vlans.find` at L3961. · Owner: records.forEach argument 1@3948
- [appState.devices.some argument 1 · 3966:91](../../interface/application.js#L3966) — Supplied to `appState.devices.some` at L3966. · Owner: records.forEach argument 1@3948
- [hierarchy.forEach argument 1 · 3970:31](../../interface/application.js#L3970) — Supplied to `hierarchy.forEach` at L3970. · Owner: getSubnetBatchIssues@3946
- [records.map argument 1 · 3971:44](../../interface/application.js#L3971) — Supplied to `records.map` at L3971. · Owner: hierarchy.forEach argument 1@3970
- [records.map(…).filter argument 1 · 3971:136](../../interface/application.js#L3971) — Supplied to `records.map(…).filter` at L3971. · Owner: hierarchy.forEach argument 1@3970
- [showSubnetBatchIssues · 3976:9](../../interface/application.js#L3976) · Called from L3940,4003,4008,10517
- [form.querySelectorAll(…).forEach argument 1 · 3978:66](../../interface/application.js#L3978) — Supplied to `form.querySelectorAll(…).forEach` at L3978. · Owner: showSubnetBatchIssues@3976
- [form.querySelectorAll(…).forEach argument 1 · 3979:61](../../interface/application.js#L3979) — Supplied to `form.querySelectorAll(…).forEach` at L3979. · Owner: showSubnetBatchIssues@3976
- [renderSubnetBatchPreview · 3984:9](../../interface/application.js#L3984) — Builds template markup using `"ipam/multiple-subnets-preview"`. · Called from L3939
- [rows.map argument 1 · 3986:37](../../interface/application.js#L3986) — Supplied to `rows.map` at L3986. · Owner: renderSubnetBatchPreview@3984
- [field · 3987:29](../../interface/application.js#L3987) · Owner: rows.map argument 1@3986 · Called from L3988 · Other refs interface/screens/device-details.html:16,20,21,36,39,59,60,69,92,94,102,103,104,109,118,119,120,121,125,130,222,224,251,252,254; interface/screens/settings.html:1,79,80,81,86,87,93,94,99,110,197,199,200,202,203,265,266,283,299,323,324,340; interface/screens/device-management.html:18,22,37,60,62,64,74,101,103,134,173,179,209,255,258,284; interface/screens/devices.html:21,138,148,231,243,251,265,267,269,271; interface/screens/racks.html:137,237,238,239,240,242,243,263,264,265,266,267,268,269,270,288,289,290,292,293,294,295; interface/screens/shared.html:126,127,128,129,136,145,146,148; interface/screens/audit-trail.html:18,19,20,21,28,61; interface/screens/ipam.html:321,324,327,334,338,377,386,389,392,395,398,402,408,430,443,450,453,471,472,473,474,475,477,478,479,480,481; interface/screens/users.html:11,13,34,35,36,59,70,71; interface/screens/service-desk.html:29,30; interface/screens/my-account.html:1,3,38,39,40,41,42,64,92,96,110,114,121
- [\['LAN','Management','VPN'\].map argument 1 · 3988:718](../../interface/application.js#L3988) — Supplied to `['LAN','Management','VPN'].map` at L3988. · Owner: rows.map argument 1@3986
- [form.querySelectorAll(…).forEach argument 1 · 3995:54](../../interface/application.js#L3995) — Supplied to `form.querySelectorAll(…).forEach` at L3995. · Owner: renderSubnetBatchPreview@3984
- [details.addEventListener argument 2 · 3995:97](../../interface/application.js#L3995) — Supplied to `details.addEventListener` at [3995](../../interface/application.js#L3995) for `toggle`. · Owner: form.querySelectorAll(…).forEach argument 1@3995
- [document.getElementById(…).addEventListener argument 2 · 3996:83](../../interface/application.js#L3996) — Supplied to `document.getElementById(…).addEventListener` at [3996](../../interface/application.js#L3996) for `click`. · Owner: renderSubnetBatchPreview@3984
- [capture · 3997:27](../../interface/application.js#L3997) · Owner: renderSubnetBatchPreview@3984 · No resolved direct caller · Other refs interface/screens/audit-trail.html:35
- [form.addEventListener argument 2 · 4006:44](../../interface/application.js#L4006) — Supplied to `form.addEventListener` at [4006](../../interface/application.js#L4006) for `submit`. · Owner: renderSubnetBatchPreview@3984
- [appState.vlans.find argument 1 · 4014:56](../../interface/application.js#L4014) — Supplied to `appState.vlans.find` at L4014. · Owner: form.addEventListener argument 2@4006
- [controls.map argument 1 · 4018:149](../../interface/application.js#L4018) — Supplied to `controls.map` at L4018. · Owner: form.addEventListener argument 2@4006
- [controls.forEach argument 1 · 4019:34](../../interface/application.js#L4019) — Supplied to `controls.forEach` at L4019. · Owner: form.addEventListener argument 2@4006
- [controls.forEach argument 1 · 4023:66](../../interface/application.js#L4023) — Supplied to `controls.forEach` at L4023. · Owner: form.addEventListener argument 2@4006
- [ipBelongsToSubnet · 4031:9](../../interface/application.js#L4031) · Called from L363,372,440,457,474,1140,1670,2341,3730,3731,4037,4038,10586
- [getDevicesAndIpAllocationsInSubnet · 4035:9](../../interface/application.js#L4035) · Called from L4089,4147,4172
- [state.devices.filter argument 1 · 4037:48](../../interface/application.js#L4037) — Supplied to `state.devices.filter` at L4037. · Owner: getDevicesAndIpAllocationsInSubnet@4035
- [Object.keys(…).filter argument 1 · 4038:71](../../interface/application.js#L4038) — Supplied to `Object.keys(…).filter` at L4038. · Owner: getDevicesAndIpAllocationsInSubnet@4035
- [findInventoryIntegrityIssues · 4041:9](../../interface/application.js#L4041) · No resolved direct caller
- [state.racks.map argument 1 · 4044:51](../../interface/application.js#L4044) — Supplied to `state.racks.map` at L4044. · Owner: findInventoryIntegrityIssues@4041
- [state.devices.map argument 1 · 4055:55](../../interface/application.js#L4055) — Supplied to `state.devices.map` at L4055. · Owner: findInventoryIntegrityIssues@4041
- [showDeletionBlockedNotice · 4062:9](../../interface/application.js#L4062) — Builds template markup using `"shared/show-deletion-blocked-notice-1"`. · Called from L4078
- [confirmInventoryDeletion · 4066:9](../../interface/application.js#L4066) — Builds template markup using `"shared/confirm-inventory-deletion-3"`, `"shared/confirm-inventory-deletion-1"`, `"shared/confirm-inventory-deletion-2"`. · Called from L4137
- [showSubnetDeletionBlocked · 4070:9](../../interface/application.js#L4070) · Called from L4100
- [appState.subnets.find argument 1 · 4071:49](../../interface/application.js#L4071) — Supplied to `appState.subnets.find` at L4071. · Owner: showSubnetDeletionBlocked@4070
- [blockedIps.map argument 1 · 4072:41](../../interface/application.js#L4072) — Supplied to `blockedIps.map` at L4072. · Owner: showSubnetDeletionBlocked@4070
- [deleteSubnet · 4081:9](../../interface/application.js#L4081) · Called from L9301
- [appState.subnets.find argument 1 · 4082:50](../../interface/application.js#L4082) — Supplied to `appState.subnets.find` at L4082. · Owner: deleteSubnet@4081
- [appState.subnets.filter argument 1 · 4084:54](../../interface/application.js#L4084) — Supplied to `appState.subnets.filter` at L4084. · Owner: deleteSubnet@4081
- [deps.devices.map argument 1 · 4092:55](../../interface/application.js#L4092) — Supplied to `deps.devices.map` at L4092. · Owner: deleteSubnet@4081
- [deps.allocations.filter argument 1 · 4093:55](../../interface/application.js#L4093) — Supplied to `deps.allocations.filter` at L4093. · Owner: deleteSubnet@4081
- [deps.devices.find argument 1 · 4095:49](../../interface/application.js#L4095) — Supplied to `deps.devices.find` at L4095. · Owner: deps.allocations.filter argument 1@4093
- [deps.devices.some argument 1 · 4098:55](../../interface/application.js#L4098) — Supplied to `deps.devices.some` at L4098. · Owner: deleteSubnet@4081
- [deps.devices.filter argument 1 · 4099:53](../../interface/application.js#L4099) — Supplied to `deps.devices.filter` at L4099. · Owner: deleteSubnet@4081
- [deps.devices.filter(…).map argument 1 · 4099:100](../../interface/application.js#L4099) — Supplied to `deps.devices.filter(…).map` at L4099. · Owner: deleteSubnet@4081
- [appState.vlans.filter argument 1 · 4105:85](../../interface/application.js#L4105) — Supplied to `appState.vlans.filter` at L4105. · Owner: deleteSubnet@4081
- [appState.vlans.some argument 1 · 4113:73](../../interface/application.js#L4113) — Supplied to `appState.vlans.some` at L4113. · Owner: deleteSubnet@4081
- [appState.subnets.filter argument 1 · 4119:72](../../interface/application.js#L4119) — Supplied to `appState.subnets.filter` at L4119. · Owner: deleteSubnet@4081
- [appState.subnets.find argument 1 · 4128:49](../../interface/application.js#L4128) — Supplied to `appState.subnets.find` at L4128. · Owner: deleteSubnet@4081
- [deps.devices.map argument 1 · 4129:49](../../interface/application.js#L4129) — Supplied to `deps.devices.map` at L4129. · Owner: deleteSubnet@4081
- [deps.devices.map argument 1 · 4132:43](../../interface/application.js#L4132) — Supplied to `deps.devices.map` at L4132. · Owner: deleteSubnet@4081
- [deps.devices.map(…).sort argument 1 · 4132:74](../../interface/application.js#L4132) — Supplied to `deps.devices.map(…).sort` at L4132. · Owner: deleteSubnet@4081
- [deps.allocations.map argument 1 · 4133:51](../../interface/application.js#L4133) — Supplied to `deps.allocations.map` at L4133. · Owner: deleteSubnet@4081
- [deps.allocations.map(…).sort argument 1 · 4133:96](../../interface/application.js#L4133) — Supplied to `deps.allocations.map(…).sort` at L4133. · Owner: deleteSubnet@4081
- [linked.map argument 1 · 4134:36](../../interface/application.js#L4134) — Supplied to `linked.map` at L4134. · Owner: deleteSubnet@4081
- [confirmDeleteSubnet · 4141:9](../../interface/application.js#L4141) · Called from L9302
- [appState.subnets.find argument 1 · 4143:50](../../interface/application.js#L4143) — Supplied to `appState.subnets.find` at L4143. · Owner: confirmDeleteSubnet@4141
- [appState.vlans.filter argument 1 · 4149:96](../../interface/application.js#L4149) — Supplied to `appState.vlans.filter` at L4149. · Owner: confirmDeleteSubnet@4141
- [deps.devices.map argument 1 · 4154:43](../../interface/application.js#L4154) — Supplied to `deps.devices.map` at L4154. · Owner: confirmDeleteSubnet@4141
- [deps.devices.map(…).sort argument 1 · 4154:74](../../interface/application.js#L4154) — Supplied to `deps.devices.map(…).sort` at L4154. · Owner: confirmDeleteSubnet@4141
- [deps.allocations.map argument 1 · 4155:51](../../interface/application.js#L4155) — Supplied to `deps.allocations.map` at L4155. · Owner: confirmDeleteSubnet@4141
- [deps.allocations.map(…).sort argument 1 · 4155:96](../../interface/application.js#L4155) — Supplied to `deps.allocations.map(…).sort` at L4155. · Owner: confirmDeleteSubnet@4141
- [linked.map argument 1 · 4156:36](../../interface/application.js#L4156) — Supplied to `linked.map` at L4156. · Owner: confirmDeleteSubnet@4141
- [deleteSubnetCommit · 4169:9](../../interface/application.js#L4169) · Called from L4166
- [appState.subnets.find argument 1 · 4170:50](../../interface/application.js#L4170) — Supplied to `appState.subnets.find` at L4170. · Owner: deleteSubnetCommit@4169
- [deps.allocations.filter argument 1 · 4173:57](../../interface/application.js#L4173) — Supplied to `deps.allocations.filter` at L4173. · Owner: deleteSubnetCommit@4169
- [deps.devices.find argument 1 · 4174:49](../../interface/application.js#L4174) — Supplied to `deps.devices.find` at L4174. · Owner: deps.allocations.filter argument 1@4173
- [appState.subnets.some argument 1 · 4178:61](../../interface/application.js#L4178) — Supplied to `appState.subnets.some` at L4178. · Owner: deleteSubnetCommit@4169
- [appState.vlans.filter argument 1 · 4184:85](../../interface/application.js#L4184) — Supplied to `appState.vlans.filter` at L4184. · Owner: deleteSubnetCommit@4169
- [appState.vlans.some argument 1 · 4185:95](../../interface/application.js#L4185) — Supplied to `appState.vlans.some` at L4185. · Owner: deleteSubnetCommit@4169
- [appState.subnets.some argument 1 · 4186:39](../../interface/application.js#L4186) — Supplied to `appState.subnets.some` at L4186. · Owner: deleteSubnetCommit@4169
- [deps.devices.map argument 1 · 4190:54](../../interface/application.js#L4190) — Supplied to `deps.devices.map` at L4190. · Owner: deleteSubnetCommit@4169
- [deleteVlan · 4199:9](../../interface/application.js#L4199) · Called from L9309
- [appState.vlans.find argument 1 · 4200:46](../../interface/application.js#L4200) — Supplied to `appState.vlans.find` at L4200. · Owner: deleteVlan@4199
- [appState.subnets.filter argument 1 · 4205:59](../../interface/application.js#L4205) — Supplied to `appState.subnets.filter` at L4205. · Owner: deleteVlan@4199
- [appState.vlans.filter argument 1 · 4216:56](../../interface/application.js#L4216) — Supplied to `appState.vlans.filter` at L4216. · Owner: deleteVlan@4199
- [openIpModal · 4225:1](../../interface/application.js#L4225) — Builds template markup using `"ipam/open-ip-modal-3"`, `"ipam/open-ip-modal-1"`, `"ipam/open-ip-modal-2"`. · Called from L9310,9311,9413
- [document.querySelectorAll(…).forEach argument 1 · 4238:212](../../interface/application.js#L4238) — Supplied to `document.querySelectorAll(…).forEach` at L4238. · Owner: openIpModal@4225
- [handleIpSubmit · 4242:17](../../interface/application.js#L4242) · Called from L8538
- [openEquipmentSupplierModal · 4307:9](../../interface/application.js#L4307) · No resolved direct caller
- [preserveDeviceFormDuringOptionsDialog · 4321:9](../../interface/application.js#L4321) · Called from L5346,5442,5580
- [modalFormSnapshot · 4331:9](../../interface/application.js#L4331) · Called from L4352,4356,4456,11838,11849,12067
- [Array.from(…).filter argument 1 · 4333:25](../../interface/application.js#L4333) — Supplied to `Array.from(…).filter` at L4332. · Owner: modalFormSnapshot@4331
- [Array.from(…).filter(…).map argument 1 · 4337:22](../../interface/application.js#L4337) — Supplied to `Array.from(…).filter(…).map` at L4332. · Owner: modalFormSnapshot@4331
- [stockFormHasChanges · 4350:9](../../interface/application.js#L4350) · Called from L12074
- [rememberModalForm · 4354:9](../../interface/application.js#L4354) · Called from L2426,2609,2742,3474,4531,7370,10245
- [confirmDiscardDeviceFormChanges · 4359:9](../../interface/application.js#L4359) — Builds template markup using `"device-details/confirm-discard-device-form-changes-1"`. · Called from L3083,4457,12074
- [overlay.addEventListener argument 2 · 4373:61](../../interface/application.js#L4373) — Supplied to `overlay.addEventListener` at [4373](../../interface/application.js#L4373) for `keydown`. · Owner: confirmDiscardDeviceFormChanges@4359
- [confirmRackPlacementCorrection · 4389:9](../../interface/application.js#L4389) · Called from L4643
- [callback · 4391:32](../../interface/application.js#L4391) — Builds template markup using `"racks/confirm-rack-placement-correction-1"`. · Owner: confirmRackPlacementCorrection@4389 · No resolved direct caller
- [resolveRackPlacementCorrection · 4408:9](../../interface/application.js#L4408) · Called from L4550,9240,9241
- [keepEditingDeviceForm · 4417:9](../../interface/application.js#L4417) · Called from L4375,4551,9242
- [discardDeviceFormChanges · 4423:9](../../interface/application.js#L4423) · Called from L9243
- [returnToDeviceFormFromSubnet · 4429:9](../../interface/application.js#L4429) · Called from L4557,9477
- [closeModal argument 2 · 4431:31](../../interface/application.js#L4431) — Supplied to `closeModal` at [4431](../../interface/application.js#L4431) for `False`. · Owner: returnToDeviceFormFromSubnet@4429
- [setTimeout argument 1 · 4434:32](../../interface/application.js#L4434) — Supplied to `setTimeout` at L4434. · Owner: closeModal argument 2@4431
- [closeModal · 4438:9](../../interface/application.js#L4438) · Called from L1300,2462,2492,2639,2675,2757,2776,2857,3464,3486,3623,3783,4027,4144,4160,4165,4268,4300,4431,4457,4469,4560,4674,4678,4801,4903,5211,5244,5394,7437,7441,7443,7457,7806,8368,8409,8771,8800,9211,9217,9218,9377,9479 · Other refs interface/screens/migration.html:14
- [confirmDiscardDeviceFormChanges argument 1 · 4457:50](../../interface/application.js#L4457) — Supplied to `confirmDiscardDeviceFormChanges` at L4457. · Owner: closeModal@4438
- [containModalScrolling · 4492:9](../../interface/application.js#L4492) · Called from L4510,4518,8702
- [openModal · 4500:9](../../interface/application.js#L4500) · Called from L1282,2022,2397,2765,3427,4317,4607,4717,4818,5120,5196,5348,5383,5445,5582,7872,8043,8047,8349,8356,8397,9378
- [document.addEventListener argument 2 · 4534:46](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4534) — Shared key handling, including [Tab and Shift+Tab in the Rack accessory removal confirmation](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4544-L4565). · Supplied to `document.addEventListener` at [4534](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4534) for `keydown`.
- [Array.from(…).filter argument 1 · 4565:246](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4565) — Supplied to `Array.from(…).filter` at L4565. · Owner: document.addEventListener argument 2@4534
- [readRackDimension · 4579:9](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4579) · Called from L4587,4595,4596
- [formatRackDimension · 4586:9](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4586) · Called from L2296
- [rackPhysicalDetails · 4591:9](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4591) · Called from L4603
- [openRackModal · 4600:9](https://github.com/Caffoot/Caffoot-Lite/blob/25eb4780ad7162659d832915146984fb0bb49443/interface/application.js#L4600) — Builds template markup using `"racks/open-rack-modal-2"`, `"racks/open-rack-modal-1"`. · Called from L7438,9270,9271,9272
- [appState.racks.find argument 1 · 4601:55](../../interface/application.js#L4601) — Supplied to `appState.racks.find` at L4601. · Owner: openRackModal@4600
- [Array.from(…).filter argument 1 · 4606:96](../../interface/application.js#L4606) — Supplied to `Array.from(…).filter` at L4606. · Owner: openRackModal@4600
- [Array.from(…).filter(…).sort argument 1 · 4606:136](../../interface/application.js#L4606) — Supplied to `Array.from(…).filter(…).sort` at L4606. · Owner: openRackModal@4600
- [types.map argument 1 · 4607:581](../../interface/application.js#L4607) — Supplied to `types.map` at L4607. · Owner: openRackModal@4600
- [heights.map argument 1 · 4607:766](../../interface/application.js#L4607) — Supplied to `heights.map` at L4607. · Owner: openRackModal@4600
- [heightSelect.addEventListener argument 2 · 4609:91](../../interface/application.js#L4609) — Supplied to `heightSelect.addEventListener` at [4609](../../interface/application.js#L4609) for `change`. · Owner: openRackModal@4600
- [handleRackSubmit · 4616:9](../../interface/application.js#L4616) · Called from L8539
- [appState.racks.find argument 1 · 4619:55](../../interface/application.js#L4619) — Supplied to `appState.racks.find` at L4619. · Owner: handleRackSubmit@4616
- [appState.devices.find argument 1 · 4640:58](../../interface/application.js#L4640) — Supplied to `appState.devices.find` at L4640. · Owner: handleRackSubmit@4616
- [appState.rackAccessories || \[\].find argument 1 · 4641:77](../../interface/application.js#L4641) — Supplied to `appState.rackAccessories &#124;&#124; [].find` at L4641. · Owner: handleRackSubmit@4616
- [appState.racks.find argument 1 · 4662:51](../../interface/application.js#L4662) — Supplied to `appState.racks.find` at L4662. · Owner: handleRackSubmit@4616
- [setTimeout argument 1 · 4676:28](../../interface/application.js#L4676) — Supplied to `setTimeout` at L4676. · Owner: handleRackSubmit@4616
- [deleteRack · 4683:9](../../interface/application.js#L4683) · Called from L9273
- [appState.racks.find argument 1 · 4684:44](../../interface/application.js#L4684) — Supplied to `appState.racks.find` at L4684. · Owner: deleteRack@4683
- [appState.devices.filter argument 1 · 4686:51](../../interface/application.js#L4686) — Supplied to `appState.devices.filter` at L4686. · Owner: deleteRack@4683
- [appState.rackAccessories||\[\].some argument 1 · 4687:70](../../interface/application.js#L4687) — Supplied to `appState.rackAccessories&#124;&#124;[].some` at L4687. · Owner: deleteRack@4683
- [appState.racks.filter argument 1 · 4694:50](../../interface/application.js#L4694) — Supplied to `appState.racks.filter` at L4694. · Owner: deleteRack@4683
- [openRackSlotPlacementDialog · 4705:9](../../interface/application.js#L4705) — Builds template markup using `"racks/open-rack-slot-placement-dialog-1"`. · Called from L9293,9294,9295
- [appState.racks.find argument 1 · 4709:46](../../interface/application.js#L4709) — Supplied to `appState.racks.find` at L4709. · Owner: openRackSlotPlacementDialog@4705
- [appState.devices.filter argument 1 · 4712:53](../../interface/application.js#L4712) — Supplied to `appState.devices.filter` at L4712. · Owner: openRackSlotPlacementDialog@4705
- [Object.entries(…).filter argument 1 · 4714:79](../../interface/application.js#L4714) — Supplied to `Object.entries(…).filter` at L4714. · Owner: openRackSlotPlacementDialog@4705
- [devices.map argument 1 · 4717:335](../../interface/application.js#L4717) — Supplied to `devices.map` at L4717. · Owner: openRackSlotPlacementDialog@4705
- [types.map argument 1 · 4717:473](../../interface/application.js#L4717) — Supplied to `types.map` at L4717. · Owner: openRackSlotPlacementDialog@4705
- [refresh · 4728:13](../../interface/application.js#L4728) · Owner: openRackSlotPlacementDialog@4705 · Called from L4776
- [label.querySelectorAll(…).forEach argument 1 · 4733:68](../../interface/application.js#L4733) — Supplied to `label.querySelectorAll(…).forEach` at L4733. · Owner: refresh@4728
- [appState.devices.find argument 1 · 4738:54](../../interface/application.js#L4738) — Supplied to `appState.devices.find` at L4738. · Owner: refresh@4728
- [form.addEventListener argument 2 · 4777:44](../../interface/application.js#L4777) — Supplied to `form.addEventListener` at [4777](../../interface/application.js#L4777) for `submit`. · Owner: openRackSlotPlacementDialog@4705
- [openAssignDeviceModal · 4805:9](../../interface/application.js#L4805) — Builds template markup using `"device-details/open-assign-device-modal-1"`. · Called from L9285,9290,9296
- [appState.racks.find argument 1 · 4809:46](../../interface/application.js#L4809) — Supplied to `appState.racks.find` at L4809. · Owner: openAssignDeviceModal@4805
- [appState.devices.find argument 1 · 4811:52](../../interface/application.js#L4811) — Supplied to `appState.devices.find` at L4811. · Owner: openAssignDeviceModal@4805
- [appState.devices.find argument 1 · 4813:72](../../interface/application.js#L4813) — Supplied to `appState.devices.find` at L4813. · Owner: openAssignDeviceModal@4805
- [appState.devices.filter argument 1 · 4815:63](../../interface/application.js#L4815) — Supplied to `appState.devices.filter` at L4815. · Owner: openAssignDeviceModal@4805
- [unassignedDevices.sort argument 1 · 4816:50](../../interface/application.js#L4816) — Supplied to `unassignedDevices.sort` at L4816. · Owner: openAssignDeviceModal@4805
- [unassignedDevices.map argument 1 · 4818:420](../../interface/application.js#L4818) — Supplied to `unassignedDevices.map` at L4818. · Owner: openAssignDeviceModal@4805
- [refresh · 4822:29](../../interface/application.js#L4822) · Owner: openAssignDeviceModal@4805 · No resolved direct caller
- [refreshAssignStartPositions · 4829:9](../../interface/application.js#L4829) · Called from L4822,4825
- [appState.devices.find argument 1 · 4833:50](../../interface/application.js#L4833) — Supplied to `appState.devices.find` at L4833. · Owner: refreshAssignStartPositions@4829
- [appState.racks.find argument 1 · 4834:46](../../interface/application.js#L4834) — Supplied to `appState.racks.find` at L4834. · Owner: refreshAssignStartPositions@4829
- [available.reduce argument 1 · 4859:34](../../interface/application.js#L4859) — Supplied to `available.reduce` at L4859. · Owner: refreshAssignStartPositions@4829
- [handleAssignSubmit · 4863:9](../../interface/application.js#L4863) · Called from L8540
- [appState.devices.find argument 1 · 4875:50](../../interface/application.js#L4875) — Supplied to `appState.devices.find` at L4875. · Owner: handleAssignSubmit@4863
- [unassignDevice · 4908:9](../../interface/application.js#L4908) · Called from L9297
- [appState.devices.find argument 1 · 4909:50](../../interface/application.js#L4909) — Supplied to `appState.devices.find` at L4909. · Owner: unassignDevice@4908
- [getSubnetForIp · 4925:9](../../interface/application.js#L4925) · Called from L5022,5128,5267,7291,7646,7692
- [appState.subnets.find argument 1 · 4927:42](../../interface/application.js#L4927) — Supplied to `appState.subnets.find` at L4927. · Owner: getSubnetForIp@4925
- [refreshDeviceIpOptions · 4929:9](../../interface/application.js#L4929) · Called from L5025,7356
- [appState.subnets.find argument 1 · 4938:50](../../interface/application.js#L4938) — Supplied to `appState.subnets.find` at L4938. · Owner: refreshDeviceIpOptions@4929
- [appState.devices.forEach argument 1 · 4957:38](../../interface/application.js#L4957) — Supplied to `appState.devices.forEach` at L4957. · Owner: refreshDeviceIpOptions@4929
- [appState.devices.some argument 1 · 4963:81](../../interface/application.js#L4963) — Supplied to `appState.devices.some` at L4963. · Owner: refreshDeviceIpOptions@4929
- [available.map argument 1 · 4969:31](../../interface/application.js#L4969) — Supplied to `available.map` at L4969. · Owner: refreshDeviceIpOptions@4929
- [handleDeviceIpSelection · 4976:9](../../interface/application.js#L4976) · Called from L8627
- [getDeviceSubnetTopLevelBlock · 4985:9](../../interface/application.js#L4985) · Called from L5000,7296
- [appState.subnets.find argument 1 · 4990:49](../../interface/application.js#L4990) — Supplied to `appState.subnets.find` at L4990. · Owner: getDeviceSubnetTopLevelBlock@4985
- [refreshDeviceSubnetSelectionCascade · 4994:9](../../interface/application.js#L4994) · Called from L7355,8629
- [appState.subnets.find argument 1 · 4998:50](../../interface/application.js#L4998) — Supplied to `appState.subnets.find` at L4998. · Owner: refreshDeviceSubnetSelectionCascade@4994
- [inside · 5001:26](../../interface/application.js#L5001) · Owner: refreshDeviceSubnetSelectionCascade@4994 · Called from L5008 · Other refs interface/screens/settings.html:250; interface/screens/racks.html:14; interface/screens/shared.html:7; interface/screens/ipam.html:384
- [appState.subnets.find argument 1 · 5005:132](../../interface/application.js#L5005) — Supplied to `appState.subnets.find` at L5005. · Owner: inside@5001
- [appState.subnets.filter argument 1 · 5008:52](../../interface/application.js#L5008) — Supplied to `appState.subnets.filter` at L5008. · Owner: refreshDeviceSubnetSelectionCascade@4994
- [networks.map argument 1 · 5009:90](../../interface/application.js#L5009) — Supplied to `networks.map` at L5009. · Owner: refreshDeviceSubnetSelectionCascade@4994
- [networks.some argument 1 · 5010:30](../../interface/application.js#L5010) — Supplied to `networks.some` at L5010. · Owner: refreshDeviceSubnetSelectionCascade@4994
- [appState.subnets.find argument 1 · 5011:49](../../interface/application.js#L5011) — Supplied to `appState.subnets.find` at L5011. · Owner: refreshDeviceSubnetSelectionCascade@4994
- [handleDeviceSubnetChange · 5019:9](../../interface/application.js#L5019) · Called from L5013,8631
- [appState.subnets.find argument 1 · 5022:48](../../interface/application.js#L5022) — Supplied to `appState.subnets.find` at L5022. · Owner: handleDeviceSubnetChange@5019
- [updateDeviceRackLimits · 5028:9](../../interface/application.js#L5028) · Called from L7364
- [appState.racks.find argument 1 · 5036:46](../../interface/application.js#L5036) — Supplied to `appState.racks.find` at L5036. · Owner: updateDeviceRackLimits@5028
- [available.map argument 1 · 5060:93](../../interface/application.js#L5060) — Supplied to `available.map` at L5060. · Owner: updateDeviceRackLimits@5028
- [toggleDeviceMountType · 5072:9](../../interface/application.js#L5072) · Called from L6728,8624
- [getDeviceDetailFieldLabel · 5096:9](../../interface/application.js#L5096) · Called from L5113,5154
- [\[...getConfiguredServerServiceCatalogueEntries(), ...builtInServerServiceSuggestions, ...getAvailabl.find argument 1 · 5098:163](../../interface/application.js#L5098) — Supplied to `[...getConfiguredServerServiceCatalogueEntries(), ...builtInServerServiceSuggestions, ...getAvailabl.find` at L5098. · Owner: getDeviceDetailFieldLabel@5096
- [buildDeviceDetailRows · 5101:9](../../interface/application.js#L5101) · Called from L5142
- [getAvailableSoftwareCatalogueEntries(…).map argument 1 · 5107:153](../../interface/application.js#L5107) — Supplied to `getAvailableSoftwareCatalogueEntries(…).map` at L5107. · Owner: buildDeviceDetailRows@5101
- [\[...builtInServerServiceSuggestions,...getConfiguredServerServiceCatalogueEntries()\].map argument 1 · 5108:128](../../interface/application.js#L5108) — Supplied to `[...builtInServerServiceSuggestions,...getConfiguredServerServiceCatalogueEntries()].map` at L5108. · Owner: buildDeviceDetailRows@5101
- [allKeys.filter argument 1 · 5109:41](../../interface/application.js#L5109) — Supplied to `allKeys.filter` at L5109. · Owner: buildDeviceDetailRows@5101
- [\[...getAvailableSoftwareCatalogueEntries(),...getConfiguredSoftwareCatalogueEntries()\].some argument 1 · 5109:240](../../interface/application.js#L5109) — Supplied to `[...getAvailableSoftwareCatalogueEntries(),...getConfiguredSoftwareCatalogueEntries()].some` at L5109. · Owner: allKeys.filter argument 1@5109
- [allKeys.filter(…).map argument 1 · 5110:22](../../interface/application.js#L5110) — Supplied to `allKeys.filter(…).map` at L5109. · Owner: buildDeviceDetailRows@5101
- [openDeviceReviewModal · 5119:9](../../interface/application.js#L5119) · Called from L5181,7296,10588
- [openDeviceDetailView · 5124:9](../../interface/application.js#L5124) — Builds template markup using `"device-details/hypervisor-notice-1"`, `"devices/hosting-section-2"`, `"devices/open-device-detail-view-7"`, `"devices/open-device-detail-view-1"`, `"devices/open-device-detail-view-3"`, `"devices/open-device-detail-view-2"`, `"device-details/link-ipam-action"`, `"devices/open-device-detail-view-4"`, `"devices/open-device-detail-view-5"`, `"devices/open-device-detail-view-6"`, `"devices/device-tickets-panel"`, `"devices/device-assigned-panel"`. · Called from L1635,5213,9210,9215,9408,9211
- [appState.devices.find argument 1 · 5125:45](../../interface/application.js#L5125) — Supplied to `appState.devices.find` at L5125. · Owner: openDeviceDetailView@5124
- [appState.racks.find argument 1 · 5127:46](../../interface/application.js#L5127) — Supplied to `appState.racks.find` at L5127. · Owner: openDeviceDetailView@5124
- [safe · 5134:26](../../interface/application.js#L5134) · Owner: openDeviceDetailView@5124 · Called from L5135,5139,5171,5181,5185,5146,5150,5154,5168 · Other refs interface/screens/settings.html:46,61; interface/screens/migration.html:1,7; interface/screens/shared.html:53,61,161,169
- [field · 5135:27](../../interface/application.js#L5135) — Builds template markup using `"devices/field-1"`. · Owner: openDeviceDetailView@5124 · Called from L5137,5175,5176,5177,5178,5182,5184,5185,5152,5154 · Other refs interface/screens/device-details.html:16,20,21,36,39,59,60,69,92,94,102,103,104,109,118,119,120,121,125,130,222,224,251,252,254; interface/screens/settings.html:1,79,80,81,86,87,93,94,99,110,197,199,200,202,203,265,266,283,299,323,324,340; interface/screens/device-management.html:18,22,37,60,62,64,74,101,103,134,173,179,209,255,258,284; interface/screens/devices.html:21,138,148,231,243,251,265,267,269,271; interface/screens/racks.html:137,237,238,239,240,242,243,263,264,265,266,267,268,269,270,288,289,290,292,293,294,295; interface/screens/shared.html:126,127,128,129,136,145,146,148; interface/screens/audit-trail.html:18,19,20,21,28,61; interface/screens/ipam.html:321,324,327,334,338,377,386,389,392,395,398,402,408,430,443,450,453,471,472,473,474,475,477,478,479,480,481; interface/screens/users.html:11,13,34,35,36,59,70,71; interface/screens/service-desk.html:29,30; interface/screens/my-account.html:1,3,38,39,40,41,42,64,92,96,110,114,121
- [section · 5140:29](../../interface/application.js#L5140) — Builds template markup using `"devices/section-3"`, `"devices/section-1"`, `"devices/section-2"`. · Owner: openDeviceDetailView@5124 · Called from L5167,5171,5174,5181,5183,5185 · Other refs interface/screens/device-details.html:58,98,99,107,109,125,130,184,197,211,220,224,227,232,236,248; interface/screens/navigation.html:7; interface/screens/settings.html:3,5,31,69,70,77,91,97,117,118,125,126,130,131,134,136,145,154,176,190,191,194,206,209,222,224,236,259,260,277,278,294,307,318,326,327,332; interface/screens/device-inventory.html:1,35; interface/screens/migration.html:1,3,5; interface/screens/dashboard.html:13,102,107,109,113,120,124,134,136,152,195,197,202,204,242,265,266,279; interface/screens/device-management.html:50,52,87,97,126,132,147,251; interface/screens/devices.html:88,111,124,130,132,134,150,152,154,158,160,173,175,199; interface/screens/racks.html:12,14,52,58,68,76,80,162,191,195,196,199,200,202,205,206,208,209,215; interface/screens/shared.html:5,13,15,22,29,36,59,67,98,119,131,138; interface/screens/audit-trail.html:5,6,7,9,14,15,16,25,26,27,30,31,32,36,54,61; interface/screens/ipam.html:16,18,26,37,49,70,75,82,88,113,130,237,243; interface/screens/users.html:1,3,5,7,15,21,31,32,40,42,48,59; interface/screens/service-desk.html:10,16,17,48,49,83,101,107,108,140,145,156; interface/screens/my-account.html:14,15,17,18,20,22,51,54,59,62,63,67,69,83,84,99,106,117
- [getDeviceSoftwareSuggestions(…).map argument 1 · 5144:104](../../interface/application.js#L5144) — Supplied to `getDeviceSoftwareSuggestions(…).map` at L5144. · Owner: openDeviceDetailView@5124
- [getDeviceSoftwareCatalogueEntries(…).filter argument 1 · 5145:97](../../interface/application.js#L5145) — Supplied to `getDeviceSoftwareCatalogueEntries(…).filter` at L5145. · Owner: openDeviceDetailView@5124
- [softwareEntries.sort argument 1 · 5146:58](../../interface/application.js#L5146) — Supplied to `softwareEntries.sort` at L5146. · Owner: openDeviceDetailView@5124
- [softwareEntries.sort(…).map argument 1 · 5146:156](../../interface/application.js#L5146) — Supplied to `softwareEntries.sort(…).map` at L5146. · Owner: openDeviceDetailView@5124
- [getConfiguredServerServiceCatalogueEntries(…).filter argument 1 · 5149:143](../../interface/application.js#L5149) — Supplied to `getConfiguredServerServiceCatalogueEntries(…).filter` at L5149. · Owner: openDeviceDetailView@5124
- [\[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter argument 1 · 5149:166](../../interface/application.js#L5149) — Supplied to `[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter` at L5149. · Owner: openDeviceDetailView@5124
- [all.findIndex argument 1 · 5149:191](../../interface/application.js#L5149) — Supplied to `all.findIndex` at L5149. · Owner: \[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter argument 1@5149
- [\[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter(…).filter argument 1 · 5149:221](../../interface/application.js#L5149) — Supplied to `[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter(…).filter` at L5149. · Owner: openDeviceDetailView@5124
- [\[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter(…).filter(…).sort argument 1 · 5149:318](../../interface/application.js#L5149) — Supplied to `[...getAvailableServerServiceCatalogueEntries(),...getConfiguredServerServiceCatalogueEntries().filt.filter(…).filter(…).sort` at L5149. · Owner: openDeviceDetailView@5124
- [serverServiceEntries.map argument 1 · 5150:59](../../interface/application.js#L5150) — Supplied to `serverServiceEntries.map` at L5150. · Owner: openDeviceDetailView@5124
- [\[\['Operating System',getEffectiveDevicePlatform(d)\],\['OS Version',getEffectiveDevicePlatformVersion(.filter argument 1 · 5152:223](../../interface/application.js#L5152) — Supplied to `[['Operating System',getEffectiveDevicePlatform(d)],['OS Version',getEffectiveDevicePlatformVersion(.filter` at L5152. · Owner: openDeviceDetailView@5124
- [\[\['Operating System',getEffectiveDevicePlatform(d)\],\['OS Version',getEffectiveDevicePlatformVersion(.filter(…).filter argument 1 · 5152:394](../../interface/application.js#L5152) — Supplied to `[['Operating System',getEffectiveDevicePlatform(d)],['OS Version',getEffectiveDevicePlatformVersion(.filter(…).filter` at L5152. · Owner: openDeviceDetailView@5124
- [\[\['Operating System',getEffectiveDevicePlatform(d)\],\['OS Version',getEffectiveDevicePlatformVersion(.filter(…).filter(…).map argument 1 · 5152:455](../../interface/application.js#L5152) — Supplied to `[['Operating System',getEffectiveDevicePlatform(d)],['OS Version',getEffectiveDevicePlatformVersion(.filter(…).filter(…).map` at L5152. · Owner: openDeviceDetailView@5124
- [historicalSnapshots.map argument 1 · 5154:57](../../interface/application.js#L5154) — Supplied to `historicalSnapshots.map` at L5154. · Owner: openDeviceDetailView@5124
- [Object.entries(…).map argument 1 · 5154:211](../../interface/application.js#L5154) — Supplied to `Object.entries(…).map` at L5154. · Owner: historicalSnapshots.map argument 1@5154
- [appState.devices.filter argument 1 · 5157:43](../../interface/application.js#L5157) — Supplied to `appState.devices.filter` at L5157. · Owner: openDeviceDetailView@5124
- [hostedGuests.map argument 1 · 5168:40](../../interface/application.js#L5168) — Supplied to `hostedGuests.map` at L5168. · Owner: openDeviceDetailView@5124
- [appState.devices.find argument 1 · 5171:160](../../interface/application.js#L5171) — Supplied to `appState.devices.find` at L5171. · Owner: openDeviceDetailView@5124
- [appState.devices.some argument 1 · 5171:325](../../interface/application.js#L5171) — Supplied to `appState.devices.some` at L5171. · Owner: openDeviceDetailView@5124
- [\[\['overview','Overview'\],...(showVirtualMachinesTab ? \[\['virtual-machines','Virtual Machines'\]\] : \[\].map argument 1 · 5181:649](../../interface/application.js#L5181) — Supplied to `[['overview','Overview'],...(showVirtualMachinesTab ? [['virtual-machines','Virtual Machines']] : [].map` at L5181. · Owner: openDeviceDetailView@5124
- [appState.devices.find argument 1 · 5185:2264](../../interface/application.js#L5185) — Supplied to `appState.devices.find` at L5185. · Owner: openDeviceDetailView@5124
- [confirmUninstallOfArchivedSoftware · 5192:9](../../interface/application.js#L5192) — Builds template markup using `"device-management/confirm-uninstall-of-archived-software-1"`, `"device-management/confirm-uninstall-of-archived-software-2"`. · Called from L9213
- [appState.devices.find argument 1 · 5193:48](../../interface/application.js#L5193) — Supplied to `appState.devices.find` at L5193. · Owner: confirmUninstallOfArchivedSoftware@5192
- [getConfiguredSoftwareCatalogueEntries(…).find argument 1 · 5194:73](../../interface/application.js#L5194) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).find` at L5194. · Owner: confirmUninstallOfArchivedSoftware@5192
- [recordUninstallOfArchivedSoftware · 5198:9](../../interface/application.js#L5198) · Called from L9214
- [appState.devices.find argument 1 · 5199:48](../../interface/application.js#L5199) — Supplied to `appState.devices.find` at L5199. · Owner: recordUninstallOfArchivedSoftware@5198
- [getConfiguredSoftwareCatalogueEntries(…).find argument 1 · 5200:73](../../interface/application.js#L5200) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).find` at L5200. · Owner: recordUninstallOfArchivedSoftware@5198
- [selectDeviceDetailsTab · 5217:9](../../interface/application.js#L5217) · Called from L1636,5214,9212,10593,10623,12027,12037,12062,12063,12064
- [root.querySelectorAll(…).forEach argument 1 · 5222:68](../../interface/application.js#L5222) — Supplied to `root.querySelectorAll(…).forEach` at L5222. · Owner: selectDeviceDetailsTab@5217
- [root.querySelectorAll(…).forEach argument 1 · 5223:66](../../interface/application.js#L5223) — Supplied to `root.querySelectorAll(…).forEach` at L5223. · Owner: selectDeviceDetailsTab@5217
- [navigateToDeviceRack · 5236:9](../../interface/application.js#L5236) · Called from L9219
- [appState.devices.find argument 1 · 5237:45](../../interface/application.js#L5237) — Supplied to `appState.devices.find` at L5237. · Owner: navigateToDeviceRack@5236
- [appState.racks.some argument 1 · 5238:52](../../interface/application.js#L5238) — Supplied to `appState.racks.some` at L5238. · Owner: navigateToDeviceRack@5236
- [appState.racks.find argument 1 · 5239:50](../../interface/application.js#L5239) — Supplied to `appState.racks.find` at L5239. · Owner: navigateToDeviceRack@5236
- [requestAnimationFrame argument 1 · 5249:35](../../interface/application.js#L5249) — Supplied to `requestAnimationFrame` at L5249. · Owner: navigateToDeviceRack@5236
- [requestAnimationFrame argument 1 · 5249:63](../../interface/application.js#L5249) — Supplied to `requestAnimationFrame` at L5249. · Owner: requestAnimationFrame argument 1@5249
- [Array.from(…).find argument 1 · 5251:27](../../interface/application.js#L5251) — Supplied to `Array.from(…).find` at L5250. · Owner: requestAnimationFrame argument 1@5249
- [target.addEventListener argument 2 · 5260:57](../../interface/application.js#L5260) — Supplied to `target.addEventListener` at [5260](../../interface/application.js#L5260) for `animationend`. · Owner: requestAnimationFrame argument 1@5249
- [duplicateDevice · 5264:9](../../interface/application.js#L5264) · Called from L9217,9220
- [appState.racks.find argument 1 · 5285:50](../../interface/application.js#L5285) — Supplied to `appState.racks.find` at L5285. · Owner: duplicateDevice@5264
- [getConfiguredServerServiceCatalogueEntries · 5334:9](../../interface/application.js#L5334) · Called from L2849,2851,2860,2869,5098,5108,5149,5340,5347,5358,5391,5897
- [getAvailableServerServiceCatalogueEntries · 5339:9](../../interface/application.js#L5339) · Called from L2838,2862,2870,5149,5344,5378,5386,5845,6082,6085
- [saved.map argument 1 · 5341:44](../../interface/application.js#L5341) — Supplied to `saved.map` at L5341. · Owner: getAvailableServerServiceCatalogueEntries@5339
- [saved.filter argument 1 · 5342:37](../../interface/application.js#L5342) — Supplied to `saved.filter` at L5342. · Owner: getAvailableServerServiceCatalogueEntries@5339
- [builtInServerServiceSuggestions.filter argument 1 · 5342:102](../../interface/application.js#L5342) — Supplied to `builtInServerServiceSuggestions.filter` at L5342. · Owner: getAvailableServerServiceCatalogueEntries@5339
- [\[...saved.filter(item=&gt;!item.archived), ...builtInServerServiceSuggestions.filter(item =&gt; !keys.has(.sort argument 1 · 5342:137](../../interface/application.js#L5342) — Supplied to `[...saved.filter(item=>!item.archived), ...builtInServerServiceSuggestions.filter(item => !keys.has(.sort` at L5342. · Owner: getAvailableServerServiceCatalogueEntries@5339
- [getAvailableServerServiceFieldKeys · 5344:9](../../interface/application.js#L5344) · Called from L5107,5735,5742,6081,6087,7531
- [getAvailableServerServiceCatalogueEntries(…).map argument 1 · 5344:112](../../interface/application.js#L5344) — Supplied to `getAvailableServerServiceCatalogueEntries(…).map` at L5344. · Owner: getAvailableServerServiceFieldKeys@5344
- [openServerServiceManager · 5345:9](../../interface/application.js#L5345) — Builds template markup using `"device-management/open-server-service-manager-3"`. · Called from L5375,9233
- [getConfiguredServerServiceCatalogueEntries(…).filter argument 1 · 5347:77](../../interface/application.js#L5347) — Supplied to `getConfiguredServerServiceCatalogueEntries(…).filter` at L5347. · Owner: openServerServiceManager@5345
- [items.map argument 1 · 5348:108](../../interface/application.js#L5348) — Supplied to `items.map` at L5348. · Owner: openServerServiceManager@5345
- [captureServerServiceSelections · 5350:9](../../interface/application.js#L5350) · Called from L4446,5357
- [document.querySelectorAll(…).forEach argument 1 · 5352:79](../../interface/application.js#L5352) — Supplied to `document.querySelectorAll(…).forEach` at L5352. · Owner: captureServerServiceSelections@5350
- [updateServerServiceCatalogue · 5356:9](../../interface/application.js#L5356) · Called from L9234,9235,9236
- [getConfiguredServerServiceCatalogueEntries(…).map argument 1 · 5358:74](../../interface/application.js#L5358) — Supplied to `getConfiguredServerServiceCatalogueEntries(…).map` at L5358. · Owner: updateServerServiceCatalogue@5356
- [items.find argument 1 · 5359:34](../../interface/application.js#L5359) — Supplied to `items.find` at L5359. · Owner: updateServerServiceCatalogue@5356
- [items.some argument 1 · 5365:48](../../interface/application.js#L5365) — Supplied to `items.some` at L5365. · Owner: updateServerServiceCatalogue@5356
- [Object.keys(…).forEach argument 1 · 5374:130](../../interface/application.js#L5374) — Supplied to `Object.keys(…).forEach` at L5374. · Owner: updateServerServiceCatalogue@5356
- [confirmServerServiceArchive · 5377:9](../../interface/application.js#L5377) — Builds template markup using `"device-management/confirm-server-service-archive-1"`, `"device-management/confirm-server-service-archive-2"`. · Called from L5366,9177
- [getAvailableServerServiceCatalogueEntries(…).find argument 1 · 5378:74](../../interface/application.js#L5378) — Supplied to `getAvailableServerServiceCatalogueEntries(…).find` at L5378. · Owner: confirmServerServiceArchive@5377
- [appState.devices.filter argument 1 · 5380:49](../../interface/application.js#L5380) — Supplied to `appState.devices.filter` at L5380. · Owner: confirmServerServiceArchive@5377
- [users.slice(…).map argument 1 · 5382:46](../../interface/application.js#L5382) — Supplied to `users.slice(…).map` at L5382. · Owner: confirmServerServiceArchive@5377
- [archiveServerService · 5385:9](../../interface/application.js#L5385) · Called from L9237
- [getAvailableServerServiceCatalogueEntries(…).find argument 1 · 5386:74](../../interface/application.js#L5386) — Supplied to `getAvailableServerServiceCatalogueEntries(…).find` at L5386. · Owner: archiveServerService@5385
- [appState.devices.filter argument 1 · 5388:52](../../interface/application.js#L5388) — Supplied to `appState.devices.filter` at L5388. · Owner: archiveServerService@5385
- [assigned.slice(…).map argument 1 · 5389:93](../../interface/application.js#L5389) — Supplied to `assigned.slice(…).map` at L5389. · Owner: archiveServerService@5385
- [saved.some argument 1 · 5392:49](../../interface/application.js#L5392) — Supplied to `saved.some` at L5392. · Owner: archiveServerService@5385
- [saved.map argument 1 · 5392:75](../../interface/application.js#L5392) — Supplied to `saved.map` at L5392. · Owner: archiveServerService@5385
- [getHardwareSeedPreferences · 5411:9](../../interface/application.js#L5411) · Called from L2408,2433,2470,2485,2486,2538,2543,2546,2647,2648,2665,2667,2688,2693,2706,5416,5538,5971
- [getVisibleBuiltInHardwareSuggestions · 5415:9](../../interface/application.js#L5415) · Called from L2535,2573,2592,2621,2669,5534,5971,5979
- [Object.entries(…).forEach argument 1 · 5417:64](../../interface/application.js#L5417) — Supplied to `Object.entries(…).forEach` at L5417. · Owner: getVisibleBuiltInHardwareSuggestions@5415
- [Object.entries(…).forEach argument 1 · 5419:48](../../interface/application.js#L5419) — Supplied to `Object.entries(…).forEach` at L5419. · Owner: Object.entries(…).forEach argument 1@5417
- [models.flatMap argument 1 · 5424:56](../../interface/application.js#L5424) — Supplied to `models.flatMap` at L5424. · Owner: Object.entries(…).forEach argument 1@5419
- [getConfiguredHardwareCatalogueEntries · 5433:9](../../interface/application.js#L5433) · Called from L2405,2413,2429,2487,2547,2556,2574,2590,2592,2613,2670,2700,2719,5444,5449,5536,5964
- [getSelectedHardwareCatalogueDeviceType · 5437:9](../../interface/application.js#L5437) · Called from L5441,5443,5448
- [openHardwareCatalogueManager · 5440:9](../../interface/application.js#L5440) — Builds template markup using `"device-management/open-hardware-catalogue-manager-2"`. · Called from L5473,9222
- [getConfiguredHardwareCatalogueEntries(…).filter argument 1 · 5444:72](../../interface/application.js#L5444) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter` at L5444. · Owner: openHardwareCatalogueManager@5440
- [items.map argument 1 · 5445:164](../../interface/application.js#L5445) — Supplied to `items.map` at L5445. · Owner: openHardwareCatalogueManager@5440
- [updateHardwareCatalogue · 5447:9](../../interface/application.js#L5447) · Called from L9223,9224,9225
- [getConfiguredHardwareCatalogueEntries(…).map argument 1 · 5449:69](../../interface/application.js#L5449) — Supplied to `getConfiguredHardwareCatalogueEntries(…).map` at L5449. · Owner: updateHardwareCatalogue@5447
- [items.find argument 1 · 5450:36](../../interface/application.js#L5450) — Supplied to `items.find` at L5450. · Owner: updateHardwareCatalogue@5447
- [items.some argument 1 · 5465:31](../../interface/application.js#L5465) — Supplied to `items.some` at L5465. · Owner: updateHardwareCatalogue@5447
- [items.findIndex argument 1 · 5469:47](../../interface/application.js#L5469) — Supplied to `items.findIndex` at L5469. · Owner: updateHardwareCatalogue@5447
- [isVirtualDeviceForm · 5475:9](../../interface/application.js#L5475) · Called from L1232,5079,5481,5963,6518,6720,6721,6722,6789,7406,7624
- [updateVirtualHardwareFieldVisibility · 5479:9](../../interface/application.js#L5479) · Called from L5526,6682,7366
- [document.querySelectorAll(…).forEach argument 1 · 5495:100](../../interface/application.js#L5495) — Supplied to `document.querySelectorAll(…).forEach` at L5495. · Owner: updateVirtualHardwareFieldVisibility@5479
- [\['physical-manufacturer','physical-model'\].forEach argument 1 · 5519:64](../../interface/application.js#L5519) — Supplied to `['physical-manufacturer','physical-model'].forEach` at L5519. · Owner: updateVirtualHardwareFieldVisibility@5479
- [refreshHardwareSuggestions · 5524:9](../../interface/application.js#L5524) · Called from L5569,5997,6509,7329,7332,10285
- [appState.devices.filter argument 1 · 5535:51](../../interface/application.js#L5535) — Supplied to `appState.devices.filter` at L5535. · Owner: refreshHardwareSuggestions@5524
- [getConfiguredHardwareCatalogueEntries(…).filter argument 1 · 5536:74](../../interface/application.js#L5536) — Supplied to `getConfiguredHardwareCatalogueEntries(…).filter` at L5536. · Owner: refreshHardwareSuggestions@5524
- [related.map argument 1 · 5537:72](../../interface/application.js#L5537) — Supplied to `related.map` at L5537. · Owner: refreshHardwareSuggestions@5524
- [catalog.map argument 1 · 5537:141](../../interface/application.js#L5537) — Supplied to `catalog.map` at L5537. · Owner: refreshHardwareSuggestions@5524
- [\['Dell','HP','HPE','Lenovo','ASUS','Apple','Cisco','Samsung','Microsoft','Toshiba'\].forEach argument 1 · 5538:105](../../interface/application.js#L5538) — Supplied to `['Dell','HP','HPE','Lenovo','ASUS','Apple','Cisco','Samsung','Microsoft','Toshiba'].forEach` at L5538. · Owner: refreshHardwareSuggestions@5524
- [\[...makers\].sort argument 1 · 5540:48](../../interface/application.js#L5540) — Supplied to `[...makers].sort` at L5540. · Owner: refreshHardwareSuggestions@5524
- [makerValues.map argument 1 · 5541:100](../../interface/application.js#L5541) — Supplied to `makerValues.map` at L5541. · Owner: refreshHardwareSuggestions@5524
- [makerValues.find argument 1 · 5542:50](../../interface/application.js#L5542) — Supplied to `makerValues.find` at L5542. · Owner: refreshHardwareSuggestions@5524
- [catalog.filter argument 1 · 5546:49](../../interface/application.js#L5546) — Supplied to `catalog.filter` at L5546. · Owner: refreshHardwareSuggestions@5524
- [catalog.filter(…).map argument 1 · 5546:115](../../interface/application.js#L5546) — Supplied to `catalog.filter(…).map` at L5546. · Owner: refreshHardwareSuggestions@5524
- [Object.entries(…).forEach argument 1 · 5547:43](../../interface/application.js#L5547) — Supplied to `Object.entries(…).forEach` at L5547. · Owner: refreshHardwareSuggestions@5524
- [values.forEach argument 1 · 5547:127](../../interface/application.js#L5547) — Supplied to `values.forEach` at L5547. · Owner: Object.entries(…).forEach argument 1@5547
- [related.forEach argument 1 · 5548:29](../../interface/application.js#L5548) — Supplied to `related.forEach` at L5548. · Owner: refreshHardwareSuggestions@5524
- [\[...models\].sort argument 1 · 5550:48](../../interface/application.js#L5550) — Supplied to `[...models].sort` at L5550. · Owner: refreshHardwareSuggestions@5524
- [modelValues.map argument 1 · 5551:93](../../interface/application.js#L5551) — Supplied to `modelValues.map` at L5551. · Owner: refreshHardwareSuggestions@5524
- [modelValues.find argument 1 · 5552:50](../../interface/application.js#L5552) — Supplied to `modelValues.find` at L5552. · Owner: refreshHardwareSuggestions@5524
- [handleHardwareSelectionChange · 5558:9](../../interface/application.js#L5558) · Called from L7326
- [getConfiguredSoftwareCatalogueEntries · 5575:9](../../interface/application.js#L5575) · Called from L2730,2732,2747,2760,2769,2773,2780,2783,2788,2812,2815,2931,5109,5194,5200,5578,5581,5592,5630,5701,5895
- [getConfiguredSoftwareCatalogueFieldKeys · 5578:9](../../interface/application.js#L5578) · Called from L7532
- [getConfiguredSoftwareCatalogueEntries(…).map argument 1 · 5578:111](../../interface/application.js#L5578) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).map` at L5578. · Owner: getConfiguredSoftwareCatalogueFieldKeys@5578
- [openConfiguredSoftwareCatalogueManager · 5579:9](../../interface/application.js#L5579) — Builds template markup using `"device-management/open-configured-software-catalogue-manager-3"`. · Called from L5608,9229
- [getConfiguredSoftwareCatalogueEntries(…).filter argument 1 · 5581:72](../../interface/application.js#L5581) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).filter` at L5581. · Owner: openConfiguredSoftwareCatalogueManager@5579
- [items.map argument 1 · 5582:123](../../interface/application.js#L5582) — Supplied to `items.map` at L5582. · Owner: openConfiguredSoftwareCatalogueManager@5579
- [captureInstalledSoftwareSelections · 5584:9](../../interface/application.js#L5584) · Called from L4445,5591
- [document.querySelectorAll(…).forEach argument 1 · 5586:83](../../interface/application.js#L5586) — Supplied to `document.querySelectorAll(…).forEach` at L5586. · Owner: captureInstalledSoftwareSelections@5584
- [updateConfiguredSoftwareCatalogue · 5590:9](../../interface/application.js#L5590) · Called from L9230,9231,9232
- [getConfiguredSoftwareCatalogueEntries(…).map argument 1 · 5592:69](../../interface/application.js#L5592) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).map` at L5592. · Owner: updateConfiguredSoftwareCatalogue@5590
- [items.find argument 1 · 5593:34](../../interface/application.js#L5593) — Supplied to `items.find` at L5593. · Owner: updateConfiguredSoftwareCatalogue@5590
- [items.some argument 1 · 5600:46](../../interface/application.js#L5600) — Supplied to `items.some` at L5600. · Owner: updateConfiguredSoftwareCatalogue@5590
- [items.findIndex argument 1 · 5605:47](../../interface/application.js#L5605) — Supplied to `items.findIndex` at L5605. · Owner: updateConfiguredSoftwareCatalogue@5590
- [Object.keys(…).forEach argument 1 · 5607:132](../../interface/application.js#L5607) — Supplied to `Object.keys(…).forEach` at L5607. · Owner: updateConfiguredSoftwareCatalogue@5590
- [createBuiltInSoftwareCatalogueKey · 5628:9](../../interface/application.js#L5628) · Called from L2730,2735,2749,2753,2760,2769,2789,2791,5634,5685,5702,5754
- [getAvailableSoftwareCatalogueEntries · 5629:9](../../interface/application.js#L5629) · Called from L2782,2794,5098,5107,5109,5683,5730,5741,6081,6082,6085,6087,7532
- [configured.filter argument 1 · 5631:44](../../interface/application.js#L5631) — Supplied to `configured.filter` at L5631. · Owner: getAvailableSoftwareCatalogueEntries@5629
- [configured.map argument 1 · 5632:48](../../interface/application.js#L5632) — Supplied to `configured.map` at L5632. · Owner: getAvailableSoftwareCatalogueEntries@5629
- [configured.map argument 1 · 5633:57](../../interface/application.js#L5633) — Supplied to `configured.map` at L5633. · Owner: getAvailableSoftwareCatalogueEntries@5629
- [builtInSoftwareSuggestions.filter argument 1 · 5634:68](../../interface/application.js#L5634) — Supplied to `builtInSoftwareSuggestions.filter` at L5634. · Owner: getAvailableSoftwareCatalogueEntries@5629
- [builtInSoftwareSuggestions.filter(…).map argument 1 · 5634:173](../../interface/application.js#L5634) — Supplied to `builtInSoftwareSuggestions.filter(…).map` at L5634. · Owner: getAvailableSoftwareCatalogueEntries@5629
- [\[...active,...builtInSoftwareSuggestions.filter(x=&gt;!overriddenKeys.has(createBuiltInSoftwareCatalogu.sort argument 1 · 5634:279](../../interface/application.js#L5634) — Supplied to `[...active,...builtInSoftwareSuggestions.filter(x=>!overriddenKeys.has(createBuiltInSoftwareCatalogu.sort` at L5634. · Owner: getAvailableSoftwareCatalogueEntries@5629
- [isSoftwareHiddenForDeviceType · 5636:9](../../interface/application.js#L5636) · Called from L5649,5654,5694,5730
- [toggleSoftwareForDeviceType · 5637:9](../../interface/application.js#L5637) · Called from L9180
- [builtInSoftwareSuggestions.find argument 1 · 5638:57](../../interface/application.js#L5638) — Supplied to `builtInSoftwareSuggestions.find` at L5638. · Owner: toggleSoftwareForDeviceType@5637
- [document.querySelectorAll(…).forEach argument 1 · 5647:99](../../interface/application.js#L5647) — Supplied to `document.querySelectorAll(…).forEach` at L5647. · Owner: toggleSoftwareForDeviceType@5637
- [renderSoftwareDeviceTypeControls · 5652:9](../../interface/application.js#L5652) · Called from L2736
- [builtInSoftwareSuggestions.find argument 1 · 5653:57](../../interface/application.js#L5653) — Supplied to `builtInSoftwareSuggestions.find` at L5653. · Owner: renderSoftwareDeviceTypeControls@5652
- [entry.types.map argument 1 · 5654:42](../../interface/application.js#L5654) — Supplied to `entry.types.map` at L5654. · Owner: renderSoftwareDeviceTypeControls@5652
- [getDeviceSoftwareContext · 5658:9](../../interface/application.js#L5658) · Called from L5682
- [getDeviceSoftwareSuggestions · 5681:9](../../interface/application.js#L5681) · Called from L5144,5757,5844
- [getAvailableSoftwareCatalogueEntries(…).filter argument 1 · 5683:66](../../interface/application.js#L5683) — Supplied to `getAvailableSoftwareCatalogueEntries(…).filter` at L5683. · Owner: getDeviceSoftwareSuggestions@5681
- [builtInSoftwareSuggestions.find argument 1 · 5685:60](../../interface/application.js#L5685) — Supplied to `builtInSoftwareSuggestions.find` at L5685. · Owner: getAvailableSoftwareCatalogueEntries(…).filter argument 1@5683
- [platformNames.some argument 1 · 5690:43](../../interface/application.js#L5690) — Supplied to `platformNames.some` at L5690. · Owner: getAvailableSoftwareCatalogueEntries(…).filter argument 1@5683
- [builtInSoftwareSuggestions.find argument 1 · 5691:70](../../interface/application.js#L5691) — Supplied to `builtInSoftwareSuggestions.find` at L5691. · Owner: getAvailableSoftwareCatalogueEntries(…).filter argument 1@5683
- [isDeviceSoftwareSelected · 5697:9](../../interface/application.js#L5697) · Called from L5145,5725,5758,5846,5848
- [getDeviceSoftwareCatalogueEntries · 5700:9](../../interface/application.js#L5700) · Called from L5145,5723,5758
- [getConfiguredSoftwareCatalogueEntries(…).map argument 1 · 5701:71](../../interface/application.js#L5701) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).map` at L5701. · Owner: getDeviceSoftwareCatalogueEntries@5700
- [entries.some argument 1 · 5702:131](../../interface/application.js#L5702) — Supplied to `entries.some` at L5702. · Owner: getDeviceSoftwareCatalogueEntries@5700
- [entries.some argument 1 · 5703:71](../../interface/application.js#L5703) — Supplied to `entries.some` at L5703. · Owner: getDeviceSoftwareCatalogueEntries@5700
- [entries.some argument 1 · 5705:83](../../interface/application.js#L5705) — Supplied to `entries.some` at L5705. · Owner: getDeviceSoftwareCatalogueEntries@5700
- [refreshDeviceSoftwareSuggestions · 5709:9](../../interface/application.js#L5709) · Called from L6581,6596,6636,7343,7351
- [fields.querySelectorAll(…).forEach argument 1 · 5712:75](../../interface/application.js#L5712) — Supplied to `fields.querySelectorAll(…).forEach` at L5712. · Owner: refreshDeviceSoftwareSuggestions@5709
- [preserveLegacyDeviceSoftwareFlags · 5720:9](../../interface/application.js#L5720) · Called from L7761,7772
- [getSoftwareFieldsForDeviceType · 5729:9](../../interface/application.js#L5729) · Called from L5682,5734,5735,5736
- [getAvailableSoftwareCatalogueEntries(…).filter argument 1 · 5730:66](../../interface/application.js#L5730) — Supplied to `getAvailableSoftwareCatalogueEntries(…).filter` at L5730. · Owner: getSoftwareFieldsForDeviceType@5729
- [x.deviceTypes.some argument 1 · 5730:143](../../interface/application.js#L5730) — Supplied to `x.deviceTypes.some` at L5730. · Owner: getAvailableSoftwareCatalogueEntries(…).filter argument 1@5730
- [getAvailableSoftwareCatalogueEntries(…).filter(…).map argument 1 · 5730:262](../../interface/application.js#L5730) — Supplied to `getAvailableSoftwareCatalogueEntries(…).filter(…).map` at L5730. · Owner: getSoftwareFieldsForDeviceType@5729
- [getDetailFieldsForDeviceType · 5732:9](../../interface/application.js#L5732) · Called from L5103,5143,6080,6673,7175,7296,7534
- [deviceDetailFieldProfiles.computer.filter argument 1 · 5734:148](../../interface/application.js#L5734) — Supplied to `deviceDetailFieldProfiles.computer.filter` at L5734. · Owner: getDetailFieldsForDeviceType@5732
- [deviceDetailFieldProfiles.server.filter argument 1 · 5735:135](../../interface/application.js#L5735) — Supplied to `deviceDetailFieldProfiles.server.filter` at L5735. · Owner: getDetailFieldsForDeviceType@5732
- [isSoftwareDetailField · 5739:9](../../interface/application.js#L5739) · Called from L6081,6673,7175
- [getAvailableSoftwareCatalogueEntries(…).some argument 1 · 5741:61](../../interface/application.js#L5741) — Supplied to `getAvailableSoftwareCatalogueEntries(…).some` at L5741. · Owner: isSoftwareDetailField@5739
- [isDeviceEditorHypervisorProduct · 5747:9](../../interface/application.js#L5747) · Called from L5581,5598,5684,5830,5889,6499,6500,6541,6542
- [appState.devices.filter argument 1 · 5750:25](../../interface/application.js#L5750) — Supplied to `appState.devices.filter` at L5749. · Owner: isDeviceEditorHypervisorProduct@5747
- [appState.devices.filter(…).map argument 1 · 5751:22](../../interface/application.js#L5751) — Supplied to `appState.devices.filter(…).map` at L5749. · Owner: isDeviceEditorHypervisorProduct@5747
- [products.some argument 1 · 5753:34](../../interface/application.js#L5753) — Supplied to `products.some` at L5753. · Owner: isDeviceEditorHypervisorProduct@5747
- [renderDeviceEditorRetainedSoftware · 5756:9](../../interface/application.js#L5756) · Called from L5849
- [getDeviceSoftwareSuggestions(…).map argument 1 · 5757:85](../../interface/application.js#L5757) — Supplied to `getDeviceSoftwareSuggestions(…).map` at L5757. · Owner: renderDeviceEditorRetainedSoftware@5756
- [getDeviceSoftwareCatalogueEntries(…).filter argument 1 · 5758:104](../../interface/application.js#L5758) — Supplied to `getDeviceSoftwareCatalogueEntries(…).filter` at L5758. · Owner: renderDeviceEditorRetainedSoftware@5756
- [retained.map argument 1 · 5759:393](../../interface/application.js#L5759) — Supplied to `retained.map` at L5759. · Owner: renderDeviceEditorRetainedSoftware@5756
- [refreshDeviceEditorHostVersionChoices · 5762:9](../../interface/application.js#L5762) · Called from L7134,7345,7351
- [choices.map argument 1 · 5767:89](../../interface/application.js#L5767) — Supplied to `choices.map` at L5767. · Owner: refreshDeviceEditorHostVersionChoices@5762
- [showDeviceEditorFeedback · 5774:9](../../interface/application.js#L5774) · Called from L1273,1275,1356,5824,5832,5889,7357,7700,7701,7713
- [rules.find argument 1 · 5800:75](../../interface/application.js#L5800) — Supplied to `rules.find` at L5800. · Owner: showDeviceEditorFeedback@5774
- [requestAnimationFrame argument 1 · 5805:39](../../interface/application.js#L5805) — Supplied to `requestAnimationFrame` at L5805. · Owner: showDeviceEditorFeedback@5774
- [bindDeviceEditorValidation · 5814:9](../../interface/application.js#L5814) — Connects browser interaction callbacks and their local state. · Called from L7254
- [form.addEventListener argument 2 · 5815:46](../../interface/application.js#L5815) — Supplied to `form.addEventListener` at [5815](../../interface/application.js#L5815) for `invalid`. · Owner: bindDeviceEditorValidation@5814
- [queueMicrotask argument 1 · 5819:32](../../interface/application.js#L5819) — Supplied to `queueMicrotask` at L5819. · Owner: form.addEventListener argument 2@5815
- [\[...form.elements\].find argument 1 · 5821:59](../../interface/application.js#L5821) — Supplied to `[...form.elements].find` at L5821. · Owner: queueMicrotask argument 1@5819
- [form.addEventListener argument 2 · 5828:45](../../interface/application.js#L5828) — Supplied to `form.addEventListener` at [5828](../../interface/application.js#L5828) for `submit`. · Owner: bindDeviceEditorValidation@5814
- [form.addEventListener argument 2 · 5835:44](../../interface/application.js#L5835) — Supplied to `form.addEventListener` at [5835](../../interface/application.js#L5835) for `input`. · Owner: bindDeviceEditorValidation@5814
- [renderInlineDevicePicker · 5842:9](../../interface/application.js#L5842) — Builds template markup using `"devices/render-inline-device-picker-3"`, `"devices/render-inline-device-picker-2"`. · Called from L5718,6667,6672,7171,7172
- [getAvailableServerServiceCatalogueEntries(…).filter argument 1 · 5845:66](../../interface/application.js#L5845) — Supplied to `getAvailableServerServiceCatalogueEntries(…).filter` at L5845. · Owner: renderInlineDevicePicker@5842
- [entries.filter argument 1 · 5846:43](../../interface/application.js#L5846) — Supplied to `entries.filter` at L5846. · Owner: renderInlineDevicePicker@5842
- [entries.map argument 1 · 5848:39](../../interface/application.js#L5848) — Supplied to `entries.map` at L5848. · Owner: renderInlineDevicePicker@5842
- [deviceTypes.map argument 1 · 5849:682](../../interface/application.js#L5849) — Supplied to `deviceTypes.map` at L5849. · Owner: renderInlineDevicePicker@5842
- [updateInlinePickerCount · 5851:17](../../interface/application.js#L5851) · Called from L5935,6644
- [inputs.filter argument 1 · 5855:54](../../interface/application.js#L5855) — Supplied to `inputs.filter` at L5855. · Owner: updateInlinePickerCount@5851
- [openInlineDeviceQuickAdd · 5857:17](../../interface/application.js#L5857) · Called from L9226
- [getUniqueDeviceTypes(…).filter argument 1 · 5866:72](../../interface/application.js#L5866) — Supplied to `getUniqueDeviceTypes(…).filter` at L5866. · Owner: openInlineDeviceQuickAdd@5857
- [getUniqueDeviceTypes(…).filter(…).map argument 1 · 5866:106](../../interface/application.js#L5866) — Supplied to `getUniqueDeviceTypes(…).filter(…).map` at L5866. · Owner: openInlineDeviceQuickAdd@5857
- [cancelInlineDeviceQuickAdd · 5870:17](../../interface/application.js#L5870) · Called from L9227
- [saveInlineDeviceQuickAdd · 5879:17](../../interface/application.js#L5879) · Called from L9228
- [fail · 5885:24](../../interface/application.js#L5885) · Owner: saveInlineDeviceQuickAdd@5879 · Called from L5887,5893,5898,5912,5919
- [\[...panel.querySelectorAll('\[data-review-associated-types="software"\] input:checked')\].map argument 1 · 5892:125](../../interface/application.js#L5892) — Supplied to `[...panel.querySelectorAll('[data-review-associated-types="software"] input:checked')].map` at L5892. · Owner: saveInlineDeviceQuickAdd@5879
- [\[...panel.querySelectorAll('\[data-review-associated-types="software"\] input:checked')\].map(…).filter argument 1 · 5892:144](../../interface/application.js#L5892) — Supplied to `[...panel.querySelectorAll('[data-review-associated-types="software"] input:checked')].map(…).filter` at L5892. · Owner: saveInlineDeviceQuickAdd@5879
- [getConfiguredSoftwareCatalogueEntries(…).map argument 1 · 5895:62](../../interface/application.js#L5895) — Supplied to `getConfiguredSoftwareCatalogueEntries(…).map` at L5895. · Owner: saveInlineDeviceQuickAdd@5879
- [builtInSoftwareSuggestions.map argument 1 · 5896:49](../../interface/application.js#L5896) — Supplied to `builtInSoftwareSuggestions.map` at L5896. · Owner: saveInlineDeviceQuickAdd@5879
- [\[...getConfiguredServerServiceCatalogueEntries(),...builtInServerServiceSuggestions\].map argument 1 · 5897:104](../../interface/application.js#L5897) — Supplied to `[...getConfiguredServerServiceCatalogueEntries(),...builtInServerServiceSuggestions].map` at L5897. · Owner: saveInlineDeviceQuickAdd@5879
- [duplicates.some argument 1 · 5898:32](../../interface/application.js#L5898) — Supplied to `duplicates.some` at L5898. · Owner: saveInlineDeviceQuickAdd@5879
- [document.addEventListener argument 2 · 5924:43](../../interface/application.js#L5924) — Supplied to `document.addEventListener` at [5924](../../interface/application.js#L5924) for `input`.
- [picker.querySelectorAll(…).forEach argument 1 · 5928:72](../../interface/application.js#L5928) — Supplied to `picker.querySelectorAll(…).forEach` at L5928. · Owner: document.addEventListener argument 2@5924
- [document.addEventListener argument 2 · 5930:44](../../interface/application.js#L5930) — Supplied to `document.addEventListener` at [5930](../../interface/application.js#L5930) for `change`.
- [renderInlineHardwareQuickAdd · 5939:9](../../interface/application.js#L5939) — Builds template markup using `"shared/associations-1"`, `"shared/render-inline-hardware-quick-add-1"`. · Called from L7296
- [getUniqueDeviceTypes(…).filter argument 1 · 5943:77](../../interface/application.js#L5943) — Supplied to `getUniqueDeviceTypes(…).filter` at L5943. · Owner: renderInlineHardwareQuickAdd@5939
- [types.map argument 1 · 5945:81](../../interface/application.js#L5945) — Supplied to `types.map` at L5945. · Owner: renderInlineHardwareQuickAdd@5939
- [saveInlineHardwareQuickAdd · 5955:9](../../interface/application.js#L5955) · Called from L5880
- [fail · 5960:24](../../interface/application.js#L5960) · Owner: saveInlineHardwareQuickAdd@5955 · Called from L5962,5963,5969,5972,5976,5977,5980,5991,6003
- [\[...panel.querySelectorAll('\[data-review-associated-types="manufacturer"\] input:checked')\].map argument 1 · 5968:124](../../interface/application.js#L5968) — Supplied to `[...panel.querySelectorAll('[data-review-associated-types="manufacturer"] input:checked')].map` at L5968. · Owner: saveInlineHardwareQuickAdd@5955
- [\[...panel.querySelectorAll('\[data-review-associated-types="manufacturer"\] input:checked')\].map(…).filter argument 1 · 5968:143](../../interface/application.js#L5968) — Supplied to `[...panel.querySelectorAll('[data-review-associated-types="manufacturer"] input:checked')].map(…).filter` at L5968. · Owner: saveInlineHardwareQuickAdd@5955
- [Object.values(…).flatMap argument 1 · 5971:95](../../interface/application.js#L5971) — Supplied to `Object.values(…).flatMap` at L5971. · Owner: saveInlineHardwareQuickAdd@5955
- [defaults.map argument 1 · 5971:130](../../interface/application.js#L5971) — Supplied to `defaults.map` at L5971. · Owner: saveInlineHardwareQuickAdd@5955
- [items.map argument 1 · 5971:212](../../interface/application.js#L5971) — Supplied to `items.map` at L5971. · Owner: saveInlineHardwareQuickAdd@5955
- [appState.devices.map argument 1 · 5971:255](../../interface/application.js#L5971) — Supplied to `appState.devices.map` at L5971. · Owner: saveInlineHardwareQuickAdd@5955
- [known.some argument 1 · 5972:31](../../interface/application.js#L5972) — Supplied to `known.some` at L5972. · Owner: saveInlineHardwareQuickAdd@5955
- [types.map argument 1 · 5973:32](../../interface/application.js#L5973) — Supplied to `types.map` at L5973. · Owner: saveInlineHardwareQuickAdd@5955
- [items.some argument 1 · 5978:44](../../interface/application.js#L5978) — Supplied to `items.some` at L5978. · Owner: saveInlineHardwareQuickAdd@5955
- [Object.entries(…).some argument 1 · 5979:101](../../interface/application.js#L5979) — Supplied to `Object.entries(…).some` at L5979. · Owner: saveInlineHardwareQuickAdd@5955
- [models.some argument 1 · 5979:166](../../interface/application.js#L5979) — Supplied to `models.some` at L5979. · Owner: Object.entries(…).some argument 1@5979
- [serverStorageField · 6007:9](../../interface/application.js#L6007) · Called from L6018,6020,6021,6023
- [options.map argument 1 · 6010:257](../../interface/application.js#L6010) — Supplied to `options.map` at L6010. · Owner: serverStorageField@6007
- [deviceDetailFormValues.zfsPools||\[\].find argument 1 · 6010:553](../../interface/application.js#L6010) — Supplied to `deviceDetailFormValues.zfsPools&#124;&#124;[].find` at L6010. · Owner: options.map argument 1@6010
- [renderServerStorageFields · 6012:9](../../interface/application.js#L6012) · Called from L6050,6094
- [action · 6015:26](../../interface/application.js#L6015) · Owner: renderServerStorageFields@6012 · Called from L6023,6024 · Other refs interface/screens/device-details.html:5,6,12,14,25,54,106,107,109,112,113,118,125,133,140,153,154,164,165,217,218,222,224; interface/screens/navigation.html:11,12,15,16,19,20,23,26,27,30,33,35,36,40,48; interface/screens/settings.html:1,24,25,26,27,28,29,41,45,57,64,102,111,120,122,123,174,315,334; interface/screens/device-inventory.html:3; interface/screens/migration.html:19,27; interface/screens/dashboard.html:7,45,55,56,57,107,111,113,167,181,201,227,248,249,250,251,260; interface/screens/device-management.html:4,26,27,32,33,43,44,52,56,69,70,80,81,87,95,109,110,114,124,126,130,138,139,147,156,165,167,177,183,191,199,200,203,213,217,220,221,223,228,230,233,235,237,242,245,246,248,267,269,271,273,275,277,286; interface/screens/devices.html:21,25,29,36,44,51,57,65,74,91,92,93,94,95,116,128,142,143,158,173,177,188,221,222,224,225,226,245,258,259; interface/screens/racks.html:1,60,65,78,91,95,101,106,117,119,121,123,126,143,156,165,194,212,223,224,233,235,249,259,261,275,280,285,299,305; interface/screens/shared.html:1,3,17,24,31,51,63,69,122,133,141,143,152,157,159,161,169,170; interface/screens/audit-trail.html:2,5,6,7,20,22,58; interface/screens/ipam.html:20,28,60,97,102,117,132,136,141,153,178,181,187,206,208,209,210,211,212,213,245,246,315,317,347,356,365,372,374,417,436,438,444,461,468,483,488,489; interface/screens/users.html:28,32,48; interface/screens/my-account.html:14,15,17,18,34,54,56,57,58,59,71,72,73,74,75,76,77,78,79,80,81,84
- [pools.map argument 1 · 6020:163](../../interface/application.js#L6020) — Supplied to `pools.map` at L6020. · Owner: renderServerStorageFields@6012
- [pools.map argument 1 · 6023:40](../../interface/application.js#L6023) — Supplied to `pools.map` at L6023. · Owner: renderServerStorageFields@6012
- [pool.vdevs.map argument 1 · 6023:350](../../interface/application.js#L6023) — Supplied to `pool.vdevs.map` at L6023. · Owner: pools.map argument 1@6023
- [captureServerStorageValues · 6027:9](../../interface/application.js#L6027) · Called from L6649
- [refreshServerStorageControls · 6047:9](../../interface/application.js#L6047) · Called from L6067,6077
- [Array.from(…).find argument 1 · 6054:117](../../interface/application.js#L6054) — Supplied to `Array.from(…).find` at L6054. · Owner: refreshServerStorageControls@6047
- [updateServerStorage · 6057:9](../../interface/application.js#L6057) · Called from L9207
- [pools.find argument 1 · 6060:35](../../interface/application.js#L6060) — Supplied to `pools.find` at L6060. · Owner: updateServerStorage@6057
- [vdev · 6061:24](../../interface/application.js#L6061) · Owner: updateServerStorage@6057 · Called from L6062,6064
- [pools.findIndex argument 1 · 6063:68](../../interface/application.js#L6063) — Supplied to `pools.findIndex` at L6063. · Owner: updateServerStorage@6057
- [pool.vdevs.filter argument 1 · 6065:74](../../interface/application.js#L6065) — Supplied to `pool.vdevs.filter` at L6065. · Owner: updateServerStorage@6057
- [serverStorageDetailRows · 6069:9](../../interface/application.js#L6069) · Called from L5115
- [pools.find argument 1 · 6072:99](../../interface/application.js#L6072) — Supplied to `pools.find` at L6072. · Owner: serverStorageDetailRows@6069
- [document.addEventListener argument 2 · 6077:44](../../interface/application.js#L6077) — Supplied to `document.addEventListener` at [6077](../../interface/application.js#L6077) for `change`.
- [renderDeviceDetailFields · 6079:9](../../interface/application.js#L6079) · Called from L6665,7296,10289
- [getDetailFieldsForDeviceType(…).filter argument 1 · 6080:66](../../interface/application.js#L6080) — Supplied to `getDetailFieldsForDeviceType(…).filter` at L6080. · Owner: renderDeviceDetailFields@6079
- [getAvailableSoftwareCatalogueEntries(…).some argument 1 · 6081:395](../../interface/application.js#L6081) — Supplied to `getAvailableSoftwareCatalogueEntries(…).some` at L6081. · Owner: getDetailFieldsForDeviceType(…).filter argument 1@6080
- [keys.sort argument 1 · 6082:92](../../interface/application.js#L6082) — Supplied to `keys.sort` at L6082. · Owner: renderDeviceDetailFields@6079
- [getAvailableServerServiceCatalogueEntries(…).find argument 1 · 6082:155](../../interface/application.js#L6082) — Supplied to `getAvailableServerServiceCatalogueEntries(…).find` at L6082. · Owner: keys.sort argument 1@6082
- [getAvailableSoftwareCatalogueEntries(…).find argument 1 · 6082:221](../../interface/application.js#L6082) — Supplied to `getAvailableSoftwareCatalogueEntries(…).find` at L6082. · Owner: keys.sort argument 1@6082
- [getAvailableServerServiceCatalogueEntries(…).find argument 1 · 6082:344](../../interface/application.js#L6082) — Supplied to `getAvailableServerServiceCatalogueEntries(…).find` at L6082. · Owner: keys.sort argument 1@6082
- [getAvailableSoftwareCatalogueEntries(…).find argument 1 · 6082:410](../../interface/application.js#L6082) — Supplied to `getAvailableSoftwareCatalogueEntries(…).find` at L6082. · Owner: keys.sort argument 1@6082
- [keys.map argument 1 · 6084:69](../../interface/application.js#L6084) — Supplied to `keys.map` at L6084. · Owner: renderDeviceDetailFields@6079
- [getAvailableServerServiceCatalogueEntries(…).find argument 1 · 6085:205](../../interface/application.js#L6085) — Supplied to `getAvailableServerServiceCatalogueEntries(…).find` at L6085. · Owner: keys.map argument 1@6084
- [getAvailableSoftwareCatalogueEntries(…).find argument 1 · 6085:273](../../interface/application.js#L6085) — Supplied to `getAvailableSoftwareCatalogueEntries(…).find` at L6085. · Owner: keys.map argument 1@6084
- [getAvailableSoftwareCatalogueEntries(…).some argument 1 · 6087:152](../../interface/application.js#L6087) — Supplied to `getAvailableSoftwareCatalogueEntries(…).some` at L6087. · Owner: keys.map argument 1@6084
- [choices.map argument 1 · 6092:179](../../interface/application.js#L6092) — Supplied to `choices.map` at L6092. · Owner: keys.map argument 1@6084
- [getPlatformGroupForDeviceType · 6109:9](../../interface/application.js#L6109) · Called from L5661,6116,6537
- [getPlatformOptionsForDeviceType · 6115:9](../../interface/application.js#L6115) · Called from L6499,6542
- [choices.filter argument 1 · 6120:39](../../interface/application.js#L6120) — Supplied to `choices.filter` at L6120. · Owner: getPlatformOptionsForDeviceType@6115
- [getPlatformVersionOptions · 6481:9](../../interface/application.js#L6481) · Called from L5766,6544,6546,6593
- [isWindowsPlatform · 6484:9](../../interface/application.js#L6484) · Called from L6544
- [refreshDeviceEditorDropdowns · 6488:9](../../interface/application.js#L6488) · Called from L5017,5025,5556,5771,6510,6534,6596,6683,7486,7519
- [document.querySelectorAll(…).forEach argument 1 · 6489:77](../../interface/application.js#L6489) — Supplied to `document.querySelectorAll(…).forEach` at L6489. · Owner: refreshDeviceEditorDropdowns@6488
- [getRecordedDevicePlatform · 6491:9](../../interface/application.js#L6491) · Called from L6503,6544,6545
- [refreshDeviceEditorContext · 6495:9](../../interface/application.js#L6495) · Called from L7317
- [getPlatformOptionsForDeviceType(…).filter argument 1 · 6499:72](../../interface/application.js#L6499) — Supplied to `getPlatformOptionsForDeviceType(…).filter` at L6499. · Owner: refreshDeviceEditorContext@6495
- [clearDeviceDraftPlatformVersion · 6512:9](../../interface/application.js#L6512) · Called from L6578,6591
- [defaultDeviceLocationFromRack · 6516:9](../../interface/application.js#L6516) · Called from L1225,1226,7305,7362
- [appState.racks.find argument 1 · 6521:44](../../interface/application.js#L6521) — Supplied to `appState.racks.find` at L6521. · Owner: defaultDeviceLocationFromRack@6516
- [\[...location.options\].find argument 1 · 6526:51](../../interface/application.js#L6526) — Supplied to `[...location.options].find` at L6526. · Owner: defaultDeviceLocationFromRack@6516
- [renderSoftwarePlatformFields · 6536:9](../../interface/application.js#L6536) — Builds template markup using `"device-management/render-software-platform-fields-1"`. · Called from L6625,7107
- [getPlatformOptionsForDeviceType(…).filter argument 1 · 6542:74](../../interface/application.js#L6542) — Supplied to `getPlatformOptionsForDeviceType(…).filter` at L6542. · Owner: renderSoftwarePlatformFields@6536
- [options.map argument 1 · 6544:156](../../interface/application.js#L6544) — Supplied to `options.map` at L6544. · Owner: renderSoftwarePlatformFields@6536
- [getPlatformVersionOptions(…).map argument 1 · 6544:493](../../interface/application.js#L6544) — Supplied to `getPlatformVersionOptions(…).map` at L6544. · Owner: renderSoftwarePlatformFields@6536
- [bindSoftwarePlatformFields · 6563:9](../../interface/application.js#L6563) — Connects browser interaction callbacks and their local state. · Called from L6626,7136
- [select.addEventListener argument 2 · 6567:47](../../interface/application.js#L6567) — Supplied to `select.addEventListener` at [6567](../../interface/application.js#L6567) for `change`. · Owner: bindSoftwarePlatformFields@6563
- [custom.addEventListener argument 2 · 6589:45](../../interface/application.js#L6589) — Supplied to `custom.addEventListener` at [6589](../../interface/application.js#L6589) for `input`. · Owner: bindSoftwarePlatformFields@6563
- [getPlatformVersionOptions(…).map argument 1 · 6593:129](../../interface/application.js#L6593) — Supplied to `getPlatformVersionOptions(…).map` at L6593. · Owner: custom.addEventListener argument 2@6589
- [versionSelect.addEventListener argument 2 · 6600:55](../../interface/application.js#L6600) — Supplied to `versionSelect.addEventListener` at [6600](../../interface/application.js#L6600) for `change`. · Owner: bindSoftwarePlatformFields@6563
- [captureSoftwarePlatformFields · 6612:9](../../interface/application.js#L6612) · Called from L6579,6596,6609,6621,6648,6660
- [refreshSoftwarePlatformFields · 6620:9](../../interface/application.js#L6620) · Called from L6580,6662
- [isHypervisorHostingEnabledInDeviceForm · 6631:9](../../interface/application.js#L6631) · Called from L5830,6637,6655
- [syncHostingFieldVisibility · 6635:9](../../interface/application.js#L6635) · Called from L5522,5934,6627,6670,7137,7353
- [captureDeviceDetailFieldValues · 6647:9](../../interface/application.js#L6647) · Called from L4325,5902,6048,6058,6496,6661,7426,7666,7739,10286
- [document.querySelectorAll(…).forEach argument 1 · 6650:77](../../interface/application.js#L6650) — Supplied to `document.querySelectorAll(…).forEach` at L6650. · Owner: captureDeviceDetailFieldValues@6647
- [refreshDeviceDetailFields · 6659:9](../../interface/application.js#L6659) · Called from L4450,5915,6508
- [getDetailFieldsForDeviceType(…).some argument 1 · 6673:124](../../interface/application.js#L6673) — Supplied to `getDetailFieldsForDeviceType(…).some` at L6673. · Owner: refreshDeviceDetailFields@6659
- [isWirelessAccessPointDeviceType · 6686:9](../../interface/application.js#L6686) · Called from L6698,8384,8431
- [getRecognisedDeviceMountTypes · 6690:9](../../interface/application.js#L6690) · Called from L337,452,4713,4815,4876,6712,6721,7290,7687,8231,8267,8385,8431
- [getSuggestedMountTypes · 6694:9](../../interface/application.js#L6694) · Called from L6708,6711,6720
- [getDefaultMountType · 6707:9](../../interface/application.js#L6707) · Called from L6721,7289,7290
- [renderDeviceMountOptions · 6710:9](../../interface/application.js#L6710) · Called from L6722,7296
- [opts.map argument 1 · 6713:29](../../interface/application.js#L6713) — Supplied to `opts.map` at L6713. · Owner: renderDeviceMountOptions@6710
- [updateDeviceMountChoices · 6715:9](../../interface/application.js#L6715) · Called from L6681,7365
- [\[...mount.options\].filter argument 1 · 6725:43](../../interface/application.js#L6725) — Supplied to `[...mount.options].filter` at L6725. · Owner: updateDeviceMountChoices@6715
- [\[...mount.options\].filter(…).forEach argument 1 · 6725:90](../../interface/application.js#L6725) — Supplied to `[...mount.options].filter(…).forEach` at L6725. · Owner: updateDeviceMountChoices@6715
- [\[...mount.options\].find argument 1 · 6726:69](../../interface/application.js#L6726) — Supplied to `[...mount.options].find` at L6726. · Owner: updateDeviceMountChoices@6715
- [initialiseNotesEditor · 6732:9](../../interface/application.js#L6732) — Connects browser interaction callbacks and their local state. · Called from L7102
- [inlineMarkdown · 6737:13](../../interface/application.js#L6737) · Owner: initialiseNotesEditor@6732 · Called from L6757
- [render · 6750:13](../../interface/application.js#L6750) · Owner: initialiseNotesEditor@6732 · Called from L6774,6781 · Other refs interface/screens/dashboard.html:102,111,113,118,120,126,131,134,138,140; interface/screens/device-management.html:52,54,56,87,89,91,93,95,97,126,128,130,132,147,149,151,153,155,161,251; interface/screens/devices.html:19,21,23,25,27,29,31,33,51,53,55,60,83,234,238,241,265,267,269,271; interface/screens/racks.html:82,84,111,113,115,117,119,121,123,125,137,139; interface/screens/shared.html:15,22,29,36,43,45,47,49,51,53,59,69,71,75,80,82,88,93,98,157; interface/screens/ipam.html:16,18,35,37,51,53,70,113,132,134,136,138,146,148,163,177,187,189,191,193,195,204,206,208,215,279; interface/screens/users.html:7,9,11,13,15,17,19,21; interface/screens/my-account.html:88,90,92,94,96
- [form.querySelectorAll(…).forEach argument 1 · 6761:66](../../interface/application.js#L6761) — Supplied to `form.querySelectorAll(…).forEach` at L6761. · Owner: initialiseNotesEditor@6732
- [button.addEventListener argument 2 · 6761:109](../../interface/application.js#L6761) — Supplied to `button.addEventListener` at [6761](../../interface/application.js#L6761) for `click`. · Owner: form.querySelectorAll(…).forEach argument 1@6761
- [toggle.addEventListener argument 2 · 6772:46](../../interface/application.js#L6772) — Supplied to `toggle.addEventListener` at [6772](../../interface/application.js#L6772) for `click`. · Owner: initialiseNotesEditor@6732
- [editor.addEventListener argument 2 · 6781:46](../../interface/application.js#L6781) — Supplied to `editor.addEventListener` at [6781](../../interface/application.js#L6781) for `input`. · Owner: initialiseNotesEditor@6732
- [initialiseDeviceTabs · 6784:9](../../interface/application.js#L6784) — Builds template markup using `"devices/initialise-device-tabs-1"`, `"devices/initialise-device-tabs-2"`. · Called from L7303
- [Array.from(…).filter argument 1 · 6786:63](../../interface/application.js#L6786) — Supplied to `Array.from(…).filter` at L6786. · Owner: initialiseDeviceTabs@6784
- [sections.forEach argument 1 · 6788:30](../../interface/application.js#L6788) — Supplied to `sections.forEach` at L6788. · Owner: initialiseDeviceTabs@6784
- [labels.forEach argument 1 · 6804:28](../../interface/application.js#L6804) — Supplied to `labels.forEach` at L6804. · Owner: initialiseDeviceTabs@6784
- [labels.forEach argument 1 · 6823:28](../../interface/application.js#L6823) — Supplied to `labels.forEach` at L6823. · Owner: initialiseDeviceTabs@6784
- [\[...networkIdentity.querySelectorAll('.device-help')\].find argument 1 · 6892:17](../../interface/application.js#L6892) — Supplied to `[...networkIdentity.querySelectorAll('.device-help')].find` at L6891. · Owner: initialiseDeviceTabs@6784
- [oldNetworkGrid.querySelectorAll(…).forEach argument 1 · 6920:90](../../interface/application.js#L6920) — Supplied to `oldNetworkGrid.querySelectorAll(…).forEach` at L6920. · Owner: initialiseDeviceTabs@6784
- [networkIdentity.querySelectorAll(…).forEach argument 1 · 6922:75](../../interface/application.js#L6922) — Supplied to `networkIdentity.querySelectorAll(…).forEach` at L6922. · Owner: initialiseDeviceTabs@6784
- [addLocation.addEventListener argument 2 · 6974:55](../../interface/application.js#L6974) — Supplied to `addLocation.addEventListener` at [6974](../../interface/application.js#L6974) for `click`. · Owner: initialiseDeviceTabs@6784
- [Array.from(…).forEach argument 1 · 6993:54](../../interface/application.js#L6993) — Supplied to `Array.from(…).forEach` at L6993. · Owner: initialiseDeviceTabs@6784
- [identityFields.querySelectorAll(…).forEach argument 1 · 7014:86](../../interface/application.js#L7014) — Supplied to `identityFields.querySelectorAll(…).forEach` at L7014. · Owner: initialiseDeviceTabs@6784
- [buttons.forEach argument 1 · 7044:33](../../interface/application.js#L7044) — Supplied to `buttons.forEach` at L7044. · Owner: initialiseDeviceTabs@6784
- [Array.from(…).forEach argument 1 · 7063:54](../../interface/application.js#L7063) — Supplied to `Array.from(…).forEach` at L7063. · Owner: initialiseDeviceTabs@6784
- [select.addEventListener argument 2 · 7130:58](../../interface/application.js#L7130) — Supplied to `select.addEventListener` at [7130](../../interface/application.js#L7130) for `change`. · Owner: initialiseDeviceTabs@6784
- [getDetailFieldsForDeviceType(…).some argument 1 · 7175:101](../../interface/application.js#L7175) — Supplied to `getDetailFieldsForDeviceType(…).some` at L7175. · Owner: initialiseDeviceTabs@6784
- [activate · 7178:13](../../interface/application.js#L7178) · Owner: initialiseDeviceTabs@6784 · Called from L7195,7207,7216,7222
- [labels.forEach argument 1 · 7185:32](../../interface/application.js#L7185) — Supplied to `labels.forEach` at L7185. · Owner: activate@7178
- [labels.forEach argument 1 · 7193:28](../../interface/application.js#L7193) — Supplied to `labels.forEach` at L7193. · Owner: initialiseDeviceTabs@6784
- [button.addEventListener argument 2 · 7195:50](../../interface/application.js#L7195) — Supplied to `button.addEventListener` at [7195](../../interface/application.js#L7195) for `click`. · Owner: labels.forEach argument 1@7193
- [button.addEventListener argument 2 · 7196:52](../../interface/application.js#L7196) — Supplied to `button.addEventListener` at [7196](../../interface/application.js#L7196) for `keydown`. · Owner: labels.forEach argument 1@7193
- [labels.map argument 1 · 7200:52](../../interface/application.js#L7200) — Supplied to `labels.map` at L7200. · Owner: button.addEventListener argument 2@7196
- [labels.map(…).filter argument 1 · 7200:75](../../interface/application.js#L7200) — Supplied to `labels.map(…).filter` at L7200. · Owner: button.addEventListener argument 2@7196
- [form.addEventListener argument 2 · 7211:46](../../interface/application.js#L7211) — Supplied to `form.addEventListener` at [7211](../../interface/application.js#L7211) for `invalid`. · Owner: initialiseDeviceTabs@6784
- [labels.find argument 1 · 7215:44](../../interface/application.js#L7215) — Supplied to `labels.find` at L7215. · Owner: form.addEventListener argument 2@7211
- [form.querySelectorAll(…).forEach argument 1 · 7220:106](../../interface/application.js#L7220) — Supplied to `form.querySelectorAll(…).forEach` at L7220. · Owner: initialiseDeviceTabs@6784
- [openDeviceModal · 7259:9](../../interface/application.js#L7259) — Builds template markup using `"device-details/open-device-modal-5"`, `"device-details/open-device-modal-2"`, `"device-details/open-device-modal-4"`. · Called from L3787,4434,4676,5305,7446,9208,9209,9216
- [appState.devices.find argument 1 · 7260:61](../../interface/application.js#L7260) — Supplied to `appState.devices.find` at L7260. · Owner: openDeviceModal@7259
- [selectableType · 7267:36](../../interface/application.js#L7267) · Owner: openDeviceModal@7259 · Called from L7268,7271,7273
- [appState.devices.some argument 1 · 7269:67](../../interface/application.js#L7269) — Supplied to `appState.devices.some` at L7269. · Owner: openDeviceModal@7259
- [types.filter argument 1 · 7271:53](../../interface/application.js#L7271) — Supplied to `types.filter` at L7271. · Owner: openDeviceModal@7259
- [\[\['Server','Server - Virtual'\],\['Desktop','Desktop'\],\['Firewall','Firewall'\],\['Router','Router'\],\['N.filter argument 1 · 7273:205](../../interface/application.js#L7273) — Supplied to `[['Server','Server - Virtual'],['Desktop','Desktop'],['Firewall','Firewall'],['Router','Router'],['N.filter` at L7273. · Owner: openDeviceModal@7259
- [appState.subnets.find argument 1 · 7291:75](../../interface/application.js#L7291) — Supplied to `appState.subnets.find` at L7291. · Owner: openDeviceModal@7259
- [appState.devices.some argument 1 · 7295:40](../../interface/application.js#L7295) — Supplied to `appState.devices.some` at L7295. · Owner: openDeviceModal@7259
- [availableFormTypes.map argument 1 · 7296:782](../../interface/application.js#L7296) — Supplied to `availableFormTypes.map` at L7296. · Owner: openDeviceModal@7259
- [vmPurposes.map argument 1 · 7296:1026](../../interface/application.js#L7296) — Supplied to `vmPurposes.map` at L7296. · Owner: openDeviceModal@7259
- [\['','VMware ESXi','Proxmox VE','Microsoft Hyper-V','KVM','XCP-ng','Other'\].map argument 1 · 7296:1547](../../interface/application.js#L7296) — Supplied to `['','VMware ESXi','Proxmox VE','Microsoft Hyper-V','KVM','XCP-ng','Other'].map` at L7296. · Owner: openDeviceModal@7259
- [appState.devices.filter argument 1 · 7296:1837](../../interface/application.js#L7296) — Supplied to `appState.devices.filter` at L7296. · Owner: openDeviceModal@7259
- [appState.devices.filter(…).map argument 1 · 7296:2068](../../interface/application.js#L7296) — Supplied to `appState.devices.filter(…).map` at L7296. · Owner: openDeviceModal@7259
- [\[\['vmVcpu','vCPU count'\],\['vmRamGb','Allocated RAM (GB)'\],\['vmDiskGb','Virtual disk (GB)'\],\['vmNicCo.map argument 1 · 7296:2639](../../interface/application.js#L7296) — Supplied to `[['vmVcpu','vCPU count'],['vmRamGb','Allocated RAM (GB)'],['vmDiskGb','Virtual disk (GB)'],['vmNicCo.map` at L7296. · Owner: openDeviceModal@7259
- [\['VMware ESXi','Proxmox VE','Microsoft Hyper-V','KVM','XCP-ng'\].map argument 1 · 7296:3007](../../interface/application.js#L7296) — Supplied to `['VMware ESXi','Proxmox VE','Microsoft Hyper-V','KVM','XCP-ng'].map` at L7296. · Owner: openDeviceModal@7259
- [\['Active','Maintenance','Retired'\].map argument 1 · 7296:3717](../../interface/application.js#L7296) — Supplied to `['Active','Maintenance','Retired'].map` at L7296. · Owner: openDeviceModal@7259
- [locations.map argument 1 · 7296:4611](../../interface/application.js#L7296) — Supplied to `locations.map` at L7296. · Owner: openDeviceModal@7259
- [appState.racks.map argument 1 · 7296:4959](../../interface/application.js#L7296) — Supplied to `appState.racks.map` at L7296. · Owner: openDeviceModal@7259
- [appState.subnets.filter argument 1 · 7296:5328](../../interface/application.js#L7296) — Supplied to `appState.subnets.filter` at L7296. · Owner: openDeviceModal@7259
- [appState.subnets.filter(…).map argument 1 · 7296:5361](../../interface/application.js#L7296) — Supplied to `appState.subnets.filter(…).map` at L7296. · Owner: openDeviceModal@7259
- [document.getElementById(…).addEventListener argument 2 · 7304:80](../../interface/application.js#L7304) — Supplied to `document.getElementById(…).addEventListener` at [7304](../../interface/application.js#L7304) for `change`. · Owner: openDeviceModal@7259
- [syncVmPurpose · 7309:33](../../interface/application.js#L7309) · Owner: openDeviceModal@7259 · No resolved direct caller
- [\['manufacturer','model'\].forEach argument 1 · 7325:46](../../interface/application.js#L7325) — Supplied to `['manufacturer','model'].forEach` at L7325. · Owner: openDeviceModal@7259
- [document.getElementById(…).addEventListener argument 2 · 7326:91](../../interface/application.js#L7326) — Supplied to `document.getElementById(…).addEventListener` at [7326](../../interface/application.js#L7326) for `change`. · Owner: \['manufacturer','model'\].forEach argument 1@7325
- [document.getElementById(…).addEventListener argument 2 · 7327:90](../../interface/application.js#L7327) — Supplied to `document.getElementById(…).addEventListener` at [7327](../../interface/application.js#L7327) for `input`. · Owner: \['manufacturer','model'\].forEach argument 1@7325
- [document.getElementById(…).addEventListener argument 2 · 7334:89](../../interface/application.js#L7334) — Supplied to `document.getElementById(…).addEventListener` at [7334](../../interface/application.js#L7334) for `change`. · Owner: openDeviceModal@7259
- [document.getElementById(…).addEventListener argument 2 · 7347:80](../../interface/application.js#L7347) — Supplied to `document.getElementById(…).addEventListener` at [7347](../../interface/application.js#L7347) for `input`. · Owner: openDeviceModal@7259
- [\['dev-rack-id', 'dev-rack-height', 'dev-rack-face'\].forEach argument 1 · 7358:73](../../interface/application.js#L7358) — Supplied to `['dev-rack-id', 'dev-rack-height', 'dev-rack-face'].forEach` at L7358. · Owner: openDeviceModal@7259
- [field.addEventListener argument 2 · 7362:72](../../interface/application.js#L7362) — Supplied to `field.addEventListener` at [7362](../../interface/application.js#L7362) for `change`. · Owner: \['dev-rack-id', 'dev-rack-height', 'dev-rack-face'\].forEach argument 1@7358
- [clearFieldError · 7373:41](../../interface/application.js#L7373) · Owner: openDeviceModal@7259 · No resolved direct caller
- [deviceForm.addEventListener argument 2 · 7384:56](../../interface/application.js#L7384) — Supplied to `deviceForm.addEventListener` at [7384](../../interface/application.js#L7384) for `invalid`. · Owner: openDeviceModal@7259
- [captureDeviceFormDraft · 7394:9](../../interface/application.js#L7394) · Called from L1274,7433,7451
- [createRackFromDevice · 7432:9](../../interface/application.js#L7432) · Called from L9261
- [cancelRackFromDevice · 7440:9](../../interface/application.js#L7440) · Called from L4559,9263,9479
- [closeModal argument 2 · 7443:31](../../interface/application.js#L7443) — Supplied to `closeModal` at [7443](../../interface/application.js#L7443) for `False`. · Owner: cancelRackFromDevice@7440
- [setTimeout argument 1 · 7446:28](../../interface/application.js#L7446) — Supplied to `setTimeout` at L7446. · Owner: closeModal argument 2@7443
- [createSubnetFromDevice · 7450:9](../../interface/application.js#L7450) · Called from L9260
- [setTimeout argument 1 · 7459:24](../../interface/application.js#L7459) — Supplied to `setTimeout` at L7459. · Owner: createSubnetFromDevice@7450
- [handleDeviceLocationSelectionChange · 7463:9](../../interface/application.js#L7463) · Called from L8621
- [cancelCustomDeviceLocation · 7477:9](../../interface/application.js#L7477) · Called from L9259
- [Array.from(…).some argument 1 · 7481:95](../../interface/application.js#L7481) — Supplied to `Array.from(…).some` at L7481. · Owner: cancelCustomDeviceLocation@7477
- [addCustomLocationOption · 7489:9](../../interface/application.js#L7489) · Called from L4540,9258
- [Array.from(…).find argument 1 · 7495:62](../../interface/application.js#L7495) — Supplied to `Array.from(…).find` at L7495. · Owner: addCustomLocationOption@7489
- [appState.deviceLocations.some argument 1 · 7505:52](../../interface/application.js#L7505) — Supplied to `appState.deviceLocations.some` at L7505. · Owner: addCustomLocationOption@7489
- [findObsoleteDeviceFieldsForTypeChange · 7529:9](../../interface/application.js#L7529) · No resolved direct caller
- [getAvailableSoftwareCatalogueEntries(…).map argument 1 · 7532:109](../../interface/application.js#L7532) — Supplied to `getAvailableSoftwareCatalogueEntries(…).map` at L7532. · Owner: findObsoleteDeviceFieldsForTypeChange@7529
- [Object.keys(…).filter argument 1 · 7538:52](../../interface/application.js#L7538) — Supplied to `Object.keys(…).filter` at L7538. · Owner: findObsoleteDeviceFieldsForTypeChange@7529
- [requestHypervisorGuestReassignment · 7541:9](../../interface/application.js#L7541) · Called from L7735,7821
- [callback · 7543:32](../../interface/application.js#L7543) — Builds template markup using `"device-details/request-hypervisor-guest-reassignment-2"`. · Owner: requestHypervisorGuestReassignment@7541 · No resolved direct caller
- [appState.devices.filter argument 1 · 7544:60](../../interface/application.js#L7544) — Supplied to `appState.devices.filter` at L7544. · Owner: callback@7543
- [guests.map argument 1 · 7553:151](../../interface/application.js#L7553) — Supplied to `guests.map` at L7553. · Owner: callback@7543
- [candidates.map argument 1 · 7553:314](../../interface/application.js#L7553) — Supplied to `candidates.map` at L7553. · Owner: guests.map argument 1@7553
- [finish · 7561:32](../../interface/application.js#L7561) · Owner: callback@7543 · Called from L7564,7570,7573
- [overlay.addEventListener argument 2 · 7562:51](../../interface/application.js#L7562) — Supplied to `overlay.addEventListener` at [7562](../../interface/application.js#L7562) for `click`. · Owner: callback@7543
- [\[...overlay.querySelectorAll('\[data-m005-guest\]')\].map argument 1 · 7566:92](../../interface/application.js#L7566) — Supplied to `[...overlay.querySelectorAll('[data-m005-guest]')].map` at L7566. · Owner: overlay.addEventListener argument 2@7562
- [choices.some argument 1 · 7567:38](../../interface/application.js#L7567) — Supplied to `choices.some` at L7567. · Owner: overlay.addEventListener argument 2@7562
- [choices.some argument 1 · 7568:38](../../interface/application.js#L7568) — Supplied to `choices.some` at L7568. · Owner: overlay.addEventListener argument 2@7562
- [candidates.some argument 1 · 7568:91](../../interface/application.js#L7568) — Supplied to `candidates.some` at L7568. · Owner: choices.some argument 1@7568
- [overlay.addEventListener argument 2 · 7572:53](../../interface/application.js#L7572) — Supplied to `overlay.addEventListener` at [7572](../../interface/application.js#L7572) for `keydown`. · Owner: callback@7543
- [confirmHypervisorPlatformChangeForGuests · 7586:9](../../interface/application.js#L7586) · Called from L7753
- [callback · 7588:32](../../interface/application.js#L7588) — Builds template markup using `"device-details/confirm-hypervisor-platform-change-for-guests-1"`. · Owner: confirmHypervisorPlatformChangeForGuests@7586 · No resolved direct caller
- [guests.map argument 1 · 7595:245](../../interface/application.js#L7595) — Supplied to `guests.map` at L7595. · Owner: callback@7588
- [finish · 7600:32](../../interface/application.js#L7600) · Owner: callback@7588 · Called from L7603,7604,7607
- [overlay.addEventListener argument 2 · 7601:51](../../interface/application.js#L7601) — Supplied to `overlay.addEventListener` at [7601](../../interface/application.js#L7601) for `click`. · Owner: callback@7588
- [overlay.addEventListener argument 2 · 7606:53](../../interface/application.js#L7606) — Supplied to `overlay.addEventListener` at [7606](../../interface/application.js#L7606) for `keydown`. · Owner: callback@7588
- [handleDeviceSubmit · 7620:9](../../interface/application.js#L7620) · Called from L8534
- [appState.devices.find argument 1 · 7634:56](../../interface/application.js#L7634) — Supplied to `appState.devices.find` at L7634. · Owner: handleDeviceSubmit@7620
- [appState.devices.find argument 1 · 7656:55](../../interface/application.js#L7656) — Supplied to `appState.devices.find` at L7656. · Owner: handleDeviceSubmit@7620
- [existingDeviceHostIsUnchanged · 7660:51](../../interface/application.js#L7660) · Owner: handleDeviceSubmit@7620 · Called from L7663
- [appState.devices.some argument 1 · 7663:107](../../interface/application.js#L7663) — Supplied to `appState.devices.some` at L7663. · Owner: handleDeviceSubmit@7620
- [appState.devices.some argument 1 · 7685:39](../../interface/application.js#L7685) — Supplied to `appState.devices.some` at L7685. · Owner: handleDeviceSubmit@7620
- [appState.subnets.find argument 1 · 7691:50](../../interface/application.js#L7691) — Supplied to `appState.subnets.find` at L7691. · Owner: handleDeviceSubmit@7620
- [appState.racks.some argument 1 · 7701:41](../../interface/application.js#L7701) — Supplied to `appState.racks.some` at L7701. · Owner: handleDeviceSubmit@7620
- [appState.devices.filter argument 1 · 7733:66](../../interface/application.js#L7733) — Supplied to `appState.devices.filter` at L7733. · Owner: handleDeviceSubmit@7620
- [appState.devices.filter argument 1 · 7751:58](../../interface/application.js#L7751) — Supplied to `appState.devices.filter` at L7751. · Owner: handleDeviceSubmit@7620
- [appState.devices.find argument 1 · 7784:63](../../interface/application.js#L7784) — Supplied to `appState.devices.find` at L7784. · Owner: handleDeviceSubmit@7620
- [deleteDevice · 7809:9](../../interface/application.js#L7809) · Called from L9218,9221
- [appState.devices.filter argument 1 · 7816:60](../../interface/application.js#L7816) — Supplied to `appState.devices.filter` at L7816. · Owner: deleteDevice@7809
- [hostedDependants.some argument 1 · 7824:43](../../interface/application.js#L7824) — Supplied to `hostedDependants.some` at L7824. · Owner: deleteDevice@7809
- [Object.keys(…).filter argument 1 · 7828:70](../../interface/application.js#L7828) — Supplied to `Object.keys(…).filter` at L7828. · Owner: deleteDevice@7809
- [Object.keys(…).filter argument 1 · 7829:71](../../interface/application.js#L7829) — Supplied to `Object.keys(…).filter` at L7829. · Owner: deleteDevice@7809
- [appState.devices.find argument 1 · 7840:61](../../interface/application.js#L7840) — Supplied to `appState.devices.find` at L7840. · Owner: deleteDevice@7809
- [appState.devices.filter argument 1 · 7858:54](../../interface/application.js#L7858) — Supplied to `appState.devices.filter` at L7858. · Owner: deleteDevice@7809
- [personalSafeStorageGet · 7866:9](../../interface/application.js#L7866) · No resolved direct caller
- [openBackupExplanationDialog · 7871:9](../../interface/application.js#L7871) — Builds template markup using `"migration/open-backup-explanation-dialog-1"`, `"migration/open-backup-explanation-dialog-2"`, `"migration/open-backup-explanation-dialog-3"`, `"migration/open-backup-explanation-dialog-4"`. · Called from L9376
- [renderPersonalSettingsBody · 7881:9](../../interface/application.js#L7881) — Builds template markup using `"settings/appearance-panel"`, `"settings/help-guides-panel"`, `"settings/about-summary"`, `"settings/repository-link"`, `"settings/user-guides-link"`, `"settings/installation-link"`, `"settings/releases-link"`, `"settings/about-offline-note"`. · No resolved direct caller
- [button · 7882:28](../../interface/application.js#L7882) · Owner: renderPersonalSettingsBody@7881 · Called from L7927 · Other refs interface/screens/device-details.html:5,6,12,25,54,106,107,113,118,125,130,133,153,154,164,165,194,195,217,218,222,224,242,246; interface/screens/navigation.html:11,12,15,16,19,20,23,26,27,30,33,35,36,48; interface/screens/settings.html:1,24,25,26,27,28,29,41,45,57,64,102,110,120,122,123,138,142,143,160,161,162,164,165,174,186,202,204,218,219,232,233,234,244,267,284,301,302,315,334; interface/screens/device-inventory.html:3; interface/screens/migration.html:14,19,27; interface/screens/dashboard.html:7,15,45,55,56,57,107,111,113,116,167,181,201,227,248,249,250,251,260,275,284,287,297; interface/screens/device-management.html:4,26,27,32,33,43,44,52,56,69,70,80,81,87,95,109,110,114,124,126,130,138,139,147,156,159,165,167,177,183,191,199,200,203,213,217,220,221,223,228,230,233,235,237,242,245,246,248,267,269,271,273,275,277,281,286; interface/screens/devices.html:21,23,25,29,36,44,51,57,65,74,91,92,93,94,95,116,128,142,143,158,173,177,188,222,224,225,226,245,258,259; interface/screens/racks.html:1,14,60,66,78,91,95,101,106,108,117,119,121,123,126,143,156,165,194,212,223,224,233,249,250,259,275,280,282,285,299,303,305; interface/screens/shared.html:1,3,17,24,31,51,63,69,122,133,141,152,157,159,161,169; interface/screens/audit-trail.html:2,5,6,7,22,58; interface/screens/ipam.html:20,28,33,60,96,99,102,110,117,132,136,153,178,180,181,183,187,206,208,209,210,211,212,213,245,246,315,347,348,356,365,372,417,418,436,461,462,468,483,488,489; interface/screens/users.html:21,28,32,48; interface/screens/service-desk.html:8,53,80,81,93,96,97,112,137,138,149,155; interface/screens/my-account.html:12,14,15,17,18,34,42,47,54,56,57,58,59,64,71,72,73,74,75,76,77,78,79,80,81,84,92,96,102,111,116,121
- [themeChoice · 7886:37](../../interface/application.js#L7886) · Owner: renderPersonalSettingsBody@7881 · Called from L7888,7889,7890
- [guideLinks · 7908:36](../../interface/application.js#L7908) · Owner: renderPersonalSettingsBody@7881 · Called from L7912
- [guides.map argument 1 · 7908:116](../../interface/application.js#L7908) — Supplied to `guides.map` at L7908. · Owner: guideLinks@7908
- [helpTopics.map argument 1 · 7912:75](../../interface/application.js#L7912) — Supplied to `helpTopics.map` at L7912. · Owner: renderPersonalSettingsBody@7881
- [loadSmtpSettings · 7940:9](../../interface/application.js#L7940) — Coordinates the request calls and response handling listed below. · Called from L8014
- [renderApplicationSettings · 7955:9](../../interface/application.js#L7955) · Called from L1613
- [syncSmtpForm · 7959:9](../../interface/application.js#L7959) · Called from L8013
- [form.querySelectorAll(…).forEach argument 1 · 7979:76](../../interface/application.js#L7979) — Supplied to `form.querySelectorAll(…).forEach` at L7979. · Owner: syncSmtpForm@7959
- [updateSmtpFields · 7981:9](../../interface/application.js#L7981) · Called from L7978,11917
- [authFields.querySelectorAll(…).forEach argument 1 · 7987:58](../../interface/application.js#L7987) — Supplied to `authFields.querySelectorAll(…).forEach` at L7987. · Owner: updateSmtpFields@7981
- [hydrateSettings · 7994:9](../../interface/application.js#L7994) · Called from L1641
- [root.querySelectorAll(…).forEach argument 1 · 7997:59](../../interface/application.js#L7997) — Supplied to `root.querySelectorAll(…).forEach` at L7997. · Owner: hydrateSettings@7994
- [root.querySelectorAll(…).forEach argument 1 · 8002:88](../../interface/application.js#L8002) — Supplied to `root.querySelectorAll(…).forEach` at L8002. · Owner: hydrateSettings@7994
- [caffootCompareVersions · 8018:9](../../interface/application.js#L8018) · Called from L8072
- [parse · 8019:27](../../interface/application.js#L8019) · Owner: caffootCompareVersions@8018 · Called from L8026
- [pre.some argument 1 · 8023:30](../../interface/application.js#L8023) — Supplied to `pre.some` at L8023. · Owner: parse@8019
- [caffootShowLicences · 8041:9](../../interface/application.js#L8041) — Builds template markup using `"shared/caffoot-show-licences-1"`. · Called from L9369
- [caffootUpdateGuide · 8046:9](../../interface/application.js#L8046) — Builds template markup using `"shared/caffoot-update-guide-1"`. · Called from L9371
- [caffootCheckUpdates · 8051:9](../../interface/application.js#L8051) — Coordinates the request calls and response handling listed below. · Called from L9370
- [setTimeout argument 1 · 8062:40](../../interface/application.js#L8062) — Supplied to `setTimeout` at L8062. · Owner: caffootCheckUpdates@8051
- [checkInventorySafety · 8082:9](../../interface/application.js#L8082) · Called from L9368
- [\['Devices','IPAM','Racks'\].every argument 1 · 8086:55](../../interface/application.js#L8086) — Supplied to `['Devices','IPAM','Racks'].every` at L8086. · Owner: checkInventorySafety@8082
- [issues.slice(…).map argument 1 · 8091:49](../../interface/application.js#L8091) — Supplied to `issues.slice(…).map` at L8091. · Owner: checkInventorySafety@8082
- [requestInventoryReset · 8105:9](../../interface/application.js#L8105) · Called from L9374
- [createInventoryBackup · 8135:9](../../interface/application.js#L8135) · Called from L8171
- [validateBackupVersion · 8147:9](../../interface/application.js#L8147) · Called from L8163,8327,8458
- [normaliseImportedBackupAndPlanLegacyMountRepairs · 8162:9](../../interface/application.js#L8162) · Called from L8328
- [exportData · 8170:9](../../interface/application.js#L8170) · Called from L9372,9476
- [rejectUnsafeBackupKeys · 8183:9](../../interface/application.js#L8183) · Called from L8323,8456
- [validateBackupStructure · 8198:9](../../interface/application.js#L8198) · Called from L8324,8457
- [raw\[key\].some argument 1 · 8210:35](../../interface/application.js#L8210) — Supplied to `raw[key].some` at L8210. · Owner: validateBackupStructure@8198
- [downloadPreRestoreSafetySnapshot · 8215:9](../../interface/application.js#L8215) · Called from L9375
- [setTimeout argument 1 · 8222:24](../../interface/application.js#L8222) — Supplied to `setTimeout` at L8222. · Owner: downloadPreRestoreSafetySnapshot@8215
- [planLegacyComputerMountingCorrections · 8227:9](../../interface/application.js#L8227) · Called from L8165
- [candidate.racks.find argument 1 · 8253:48](../../interface/application.js#L8253) — Supplied to `candidate.racks.find` at L8253. · Owner: planLegacyComputerMountingCorrections@8227
- [findInvalidDeviceMounts · 8266:17](../../interface/application.js#L8266) · Called from L8329
- [state.devices.filter argument 1 · 8267:41](../../interface/application.js#L8267) — Supplied to `state.devices.filter` at L8267. · Owner: findInvalidDeviceMounts@8266
- [findRackImportConflicts · 8270:9](../../interface/application.js#L8270) · Called from L8339
- [candidate.racks.map argument 1 · 8275:55](../../interface/application.js#L8275) — Supplied to `candidate.racks.map` at L8275. · Owner: findRackImportConflicts@8270
- [place · 8276:27](../../interface/application.js#L8276) · Owner: findRackImportConflicts@8270 · Called from L8299,8316 · Other refs interface/screens/racks.html:106,263,265,266,267,269,270; interface/screens/my-account.html:12
- [positions.find argument 1 · 8288:50](../../interface/application.js#L8288) — Supplied to `positions.find` at L8288. · Owner: place@8276
- [validateAndNormaliseBackupForImport · 8322:9](../../interface/application.js#L8322) · Called from L8466
- [invalidMounts.slice(…).map argument 1 · 8330:141](../../interface/application.js#L8330) — Supplied to `invalidMounts.slice(…).map` at L8330. · Owner: validateAndNormaliseBackupForImport@8322
- [parseBackupJsonWithHelpfulError · 8343:9](../../interface/application.js#L8343) · Called from L8455
- [showBackupImportError · 8348:9](../../interface/application.js#L8348) — Builds template markup using `"migration/show-backup-import-error-1"`. · Called from L8448,8522,8527,11632,11677
- [reviewLegacyDeviceMountingRepairs · 8352:9](../../interface/application.js#L8352) · Called from L8468
- [callback · 8353:32](../../interface/application.js#L8353) — Builds template markup using `"device-details/review-legacy-device-mounting-repairs-1"`. · Owner: reviewLegacyDeviceMountingRepairs@8352 · No resolved direct caller
- [repairs.map argument 1 · 8355:42](../../interface/application.js#L8355) — Supplied to `repairs.map` at L8355. · Owner: callback@8353
- [callback · 8359:55](../../interface/application.js#L8359) · Owner: callback@8353 · No resolved direct caller
- [finish · 8362:32](../../interface/application.js#L8362) · Owner: callback@8353 · Called from L8360,8374
- [onClick · 8371:33](../../interface/application.js#L8371) · Owner: callback@8353 · No resolved direct caller
- [findAccessPointMountConflictsInBackup · 8381:9](../../interface/application.js#L8381) · Called from L8459
- [raw.devices.filter argument 1 · 8384:39](../../interface/application.js#L8384) — Supplied to `raw.devices.filter` at L8384. · Owner: findAccessPointMountConflictsInBackup@8381
- [raw.devices.filter(…).map argument 1 · 8386:46](../../interface/application.js#L8386) — Supplied to `raw.devices.filter(…).map` at L8384. · Owner: findAccessPointMountConflictsInBackup@8381
- [raw.racks.find argument 1 · 8389:42](../../interface/application.js#L8389) — Supplied to `raw.racks.find` at L8389. · Owner: raw.devices.filter(…).map argument 1@8386
- [chooseAccessPointMountingCorrections · 8392:9](../../interface/application.js#L8392) · Called from L8462
- [callback · 8393:32](../../interface/application.js#L8393) — Builds template markup using `"device-details/choose-access-point-mounting-corrections-1"`. · Owner: chooseAccessPointMountingCorrections@8392 · No resolved direct caller
- [conflicts.map argument 1 · 8396:44](../../interface/application.js#L8396) — Supplied to `conflicts.map` at L8396. · Owner: callback@8393
- [options.map argument 1 · 8396:265](../../interface/application.js#L8396) — Supplied to `options.map` at L8396. · Owner: conflicts.map argument 1@8396
- [callback · 8400:55](../../interface/application.js#L8400) · Owner: callback@8393 · No resolved direct caller
- [finish · 8403:32](../../interface/application.js#L8403) · Owner: callback@8393 · Called from L8401,8415,8421
- [onClick · 8412:33](../../interface/application.js#L8412) · Owner: callback@8393 · No resolved direct caller
- [\[...container.querySelectorAll('\[data-ap-choice\]')\].map argument 1 · 8416:96](../../interface/application.js#L8416) — Supplied to `[...container.querySelectorAll('[data-ap-choice]')].map` at L8416. · Owner: onClick@8412
- [selections.some argument 1 · 8417:83](../../interface/application.js#L8417) — Supplied to `selections.some` at L8417. · Owner: onClick@8412
- [applyAccessPointMountingCorrectionsToBackup · 8427:9](../../interface/application.js#L8427) · Called from L8464
- [copy.devices.find argument 1 · 8430:50](../../interface/application.js#L8430) — Supplied to `copy.devices.find` at L8430. · Owner: applyAccessPointMountingCorrectionsToBackup@8427
- [importData · 8443:9](../../interface/application.js#L8443) · Called from L8618
- [reader.onload · 8453:29](../../interface/application.js#L8453) · Owner: importData@8443 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/loader.js:101,105,109,113,117,121,125,129
- [reader.onerror · 8527:30](../../interface/application.js#L8527) · Owner: importData@8443 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/loader.js:100,104,108,112,116,120,124,128,143
- [document.addEventListener argument 2 · 8531:45](../../interface/application.js#L8531) — Supplied to `document.addEventListener` at [8531](../../interface/application.js#L8531) for `submit`.
- [document.addEventListener argument 2 · 8545:46](../../interface/application.js#L8545) — Supplied to `document.addEventListener` at [8545](../../interface/application.js#L8545) for `keydown`.
- [openMenus.forEach argument 1 · 8549:31](../../interface/application.js#L8549) — Supplied to `openMenus.forEach` at L8549. · Owner: document.addEventListener argument 2@8545
- [document.addEventListener argument 2 · 8554:44](../../interface/application.js#L8554) — Supplied to `document.addEventListener` at [8554](../../interface/application.js#L8554) for `click`.
- [document.querySelectorAll(…).forEach argument 1 · 8556:69](../../interface/application.js#L8556) — Supplied to `document.querySelectorAll(…).forEach` at L8556. · Owner: document.addEventListener argument 2@8554
- [document.addEventListener argument 2 · 8558:44](../../interface/application.js#L8558) — Supplied to `document.addEventListener` at [8558](../../interface/application.js#L8558) for `input`.
- [document.addEventListener argument 2 · 8585:45](../../interface/application.js#L8585) — Supplied to `document.addEventListener` at [8585](../../interface/application.js#L8585) for `change`.
- [validateRackAccessoryPlacement · 8654:9](../../interface/application.js#L8654) · Called from L4759,4791,8730,8759,8808,8933,9057
- [appState.racks.find argument 1 · 8655:46](../../interface/application.js#L8655) — Supplied to `appState.racks.find` at L8655. · Owner: validateRackAccessoryPlacement@8654
- [appState.rackAccessories||\[\].some argument 1 · 8663:56](../../interface/application.js#L8663) — Supplied to `appState.rackAccessories&#124;&#124;[].some` at L8663. · Owner: validateRackAccessoryPlacement@8654
- [appState.devices.some argument 1 · 8666:39](../../interface/application.js#L8666) — Supplied to `appState.devices.some` at L8666. · Owner: validateRackAccessoryPlacement@8654
- [appState.rackAccessories||\[\].some argument 1 · 8667:53](../../interface/application.js#L8667) — Supplied to `appState.rackAccessories&#124;&#124;[].some` at L8667. · Owner: validateRackAccessoryPlacement@8654
- [renderRackVerticalAccessoryRail · 8670:9](../../interface/application.js#L8670) · Called from L2296
- [accessories.filter argument 1 · 8672:44](../../interface/application.js#L8672) — Supplied to `accessories.filter` at L8672. · Owner: renderRackVerticalAccessoryRail@8670
- [items.map argument 1 · 8673:36](../../interface/application.js#L8673) — Supplied to `items.map` at L8673. · Owner: renderRackVerticalAccessoryRail@8670
- [openRackAccessoryEditor · 8681:9](../../interface/application.js#L8681) — Builds template markup using `"racks/open-rack-accessory-editor-2"`, `"racks/open-rack-accessory-editor-1"`. · Called from L1257,9274,9275,9276
- [appState.racks.find argument 1 · 8686:44](../../interface/application.js#L8686) — Supplied to `appState.racks.find` at L8686. · Owner: openRackAccessoryEditor@8681
- [appState.rackAccessories||\[\].find argument 1 · 8688:64](../../interface/application.js#L8688) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L8688. · Owner: openRackAccessoryEditor@8681
- [Object.entries(…).filter argument 1 · 8701:600](../../interface/application.js#L8701) — Supplied to `Object.entries(…).filter` at L8701. · Owner: openRackAccessoryEditor@8681
- [Object.entries(…).filter(…).map argument 1 · 8701:654](../../interface/application.js#L8701) — Supplied to `Object.entries(…).filter(…).map` at L8701. · Owner: openRackAccessoryEditor@8681
- [modal.querySelector(…).addEventListener argument 2 · 8706:92](../../interface/application.js#L8706) — Supplied to `modal.querySelector(…).addEventListener` at [8706](../../interface/application.js#L8706) for `click`. · Owner: openRackAccessoryEditor@8681
- [refreshAccessoryOptions · 8716:13](../../interface/application.js#L8716) · Owner: openRackAccessoryEditor@8681 · Called from L8753
- [modal.querySelector(…).addEventListener argument 2 · 8754:83](../../interface/application.js#L8754) — Supplied to `modal.querySelector(…).addEventListener` at [8754](../../interface/application.js#L8754) for `submit`. · Owner: openRackAccessoryEditor@8681
- [requestRackAccessoryDeletion · 8774:9](../../interface/application.js#L8774) — Builds template markup using `"racks/request-rack-accessory-deletion-1"`. · Called from L1281,8706,9277
- [appState.rackAccessories||\[\].find argument 1 · 8775:65](../../interface/application.js#L8775) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L8775. · Owner: requestRackAccessoryDeletion@8774
- [appState.devices.some argument 1 · 8777:64](../../interface/application.js#L8777) — Supplied to `appState.devices.some` at L8777. · Owner: requestRackAccessoryDeletion@8774
- [cancel · 8787:26](../../interface/application.js#L8787) · Owner: requestRackAccessoryDeletion@8774 · Called from L8789 · Other refs interface/screens/device-details.html:113,153,164,194,217,224; interface/screens/settings.html:1,218,301; interface/screens/migration.html:19,27; interface/screens/device-management.html:114,199,213,228; interface/screens/devices.html:142,259; interface/screens/racks.html:223,249,303,305; interface/screens/ipam.html:372,417; interface/screens/my-account.html:111
- [overlay.addEventListener argument 2 · 8789:48](../../interface/application.js#L8789) — Supplied to `overlay.addEventListener` at [8789](../../interface/application.js#L8789) for `keydown`. · Owner: requestRackAccessoryDeletion@8774
- [overlay.querySelector(…).addEventListener argument 2 · 8791:78](../../interface/application.js#L8791) — Supplied to `overlay.querySelector(…).addEventListener` at [8791](../../interface/application.js#L8791) for `click`. · Owner: requestRackAccessoryDeletion@8774
- [appState.rackAccessories.filter argument 1 · 8794:70](../../interface/application.js#L8794) — Supplied to `appState.rackAccessories.filter` at L8794. · Owner: overlay.querySelector(…).addEventListener argument 2@8791
- [moveRackAccessoryToPosition · 8803:9](../../interface/application.js#L8803) · Called from L9098
- [appState.rackAccessories||\[\].find argument 1 · 8804:57](../../interface/application.js#L8804) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L8804. · Owner: moveRackAccessoryToPosition@8803
- [moveDeviceToRackPosition · 8820:9](../../interface/application.js#L8820) · Called from L9099
- [appState.devices.find argument 1 · 8821:50](../../interface/application.js#L8821) — Supplied to `appState.devices.find` at L8821. · Owner: moveDeviceToRackPosition@8820
- [updateRackDragPointerLabel · 8845:9](../../interface/application.js#L8845) · Called from L8973,9075
- [clearRackDragPointerLabel · 8859:9](../../interface/application.js#L8859) · Called from L8863,8936
- [document.querySelectorAll(…).forEach argument 1 · 8860:65](../../interface/application.js#L8860) — Supplied to `document.querySelectorAll(…).forEach` at L8860. · Owner: clearRackDragPointerLabel@8859
- [clearRackDropPreview · 8862:9](../../interface/application.js#L8862) · Called from L9055,9060,9082,9088,9094,9097,9105
- [document.querySelectorAll(…).forEach argument 1 · 8864:69](../../interface/application.js#L8864) — Supplied to `document.querySelectorAll(…).forEach` at L8864. · Owner: clearRackDropPreview@8862
- [document.querySelectorAll(…).forEach argument 1 · 8865:68](../../interface/application.js#L8865) — Supplied to `document.querySelectorAll(…).forEach` at L8865. · Owner: clearRackDropPreview@8862
- [renderRackViewPreservingScrollPosition · 8867:9](../../interface/application.js#L8867) · Called from L8816,8842,8992
- [stopRackDragAutoScroll · 8879:9](../../interface/application.js#L8879) · Called from L8886,8888,8891,8906,8909,8919,9085,9102
- [tickRackDragAutoScroll · 8885:9](../../interface/application.js#L8885) · No resolved direct caller
- [trackRackDrag · 8894:9](../../interface/application.js#L8894) · No resolved direct caller
- [getVerticalRackAccessoryDropTarget · 8925:9](../../interface/application.js#L8925) · Called from L8956,8981
- [appState.racks.find argument 1 · 8926:44](../../interface/application.js#L8926) — Supplied to `appState.racks.find` at L8926. · Owner: getVerticalRackAccessoryDropTarget@8925
- [clearVerticalRackAccessoryDragPreview · 8935:9](../../interface/application.js#L8935) · Called from L8952,8957,8983,8995
- [document.querySelectorAll(…).forEach argument 1 · 8937:78](../../interface/application.js#L8937) — Supplied to `document.querySelectorAll(…).forEach` at L8937. · Owner: clearVerticalRackAccessoryDragPreview@8935
- [document.querySelectorAll(…).forEach argument 1 · 8938:80](../../interface/application.js#L8938) — Supplied to `document.querySelectorAll(…).forEach` at L8938. · Owner: clearVerticalRackAccessoryDragPreview@8935
- [document.addEventListener argument 2 · 8940:47](../../interface/application.js#L8940) — Supplied to `document.addEventListener` at [8940](../../interface/application.js#L8940) for `dragstart`.
- [document.addEventListener argument 2 · 8949:46](../../interface/application.js#L8949) — Supplied to `document.addEventListener` at [8949](../../interface/application.js#L8949) for `dragover`.
- [appState.rackAccessories||\[\].find argument 1 · 8954:57](../../interface/application.js#L8954) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L8954. · Owner: document.addEventListener argument 2@8949
- [document.addEventListener argument 2 · 8976:42](../../interface/application.js#L8976) — Supplied to `document.addEventListener` at [8976](../../interface/application.js#L8976) for `drop`.
- [appState.rackAccessories||\[\].find argument 1 · 8980:57](../../interface/application.js#L8980) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L8980. · Owner: document.addEventListener argument 2@8976
- [document.addEventListener argument 2 · 8994:45](../../interface/application.js#L8994) — Supplied to `document.addEventListener` at [8994](../../interface/application.js#L8994) for `dragend`.
- [document.addEventListener argument 2 · 8998:48](../../interface/application.js#L8998) — Supplied to `document.addEventListener` at [8998](../../interface/application.js#L8998) for `dragstart`.
- [appState.rackAccessories||\[\].find argument 1 · 9007:86](../../interface/application.js#L9007) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L9007. · Owner: document.addEventListener argument 2@8998
- [appState.devices.find argument 1 · 9008:57](../../interface/application.js#L9008) — Supplied to `appState.devices.find` at L9008. · Owner: document.addEventListener argument 2@8998
- [requestAnimationFrame argument 1 · 9024:39](../../interface/application.js#L9024) — Supplied to `requestAnimationFrame` at L9024. · Owner: document.addEventListener argument 2@8998
- [getRackDropPosition · 9028:9](../../interface/application.js#L9028) · Called from L9054,9093
- [rows.find argument 1 · 9034:33](../../interface/application.js#L9034) — Supplied to `rows.find` at L9034. · Owner: getRackDropPosition@9028
- [document.addEventListener argument 2 · 9044:47](../../interface/application.js#L9044) — Supplied to `document.addEventListener` at [9044](../../interface/application.js#L9044) for `dragover`.
- [appState.devices.find argument 1 · 9050:50](../../interface/application.js#L9050) — Supplied to `appState.devices.find` at L9050. · Owner: document.addEventListener argument 2@9044
- [appState.rackAccessories||\[\].find argument 1 · 9051:65](../../interface/application.js#L9051) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L9051. · Owner: document.addEventListener argument 2@9044
- [document.addEventListener argument 2 · 9080:47](../../interface/application.js#L9080) — Supplied to `document.addEventListener` at [9080](../../interface/application.js#L9080) for `dragover`.
- [document.addEventListener argument 2 · 9084:43](../../interface/application.js#L9084) — Supplied to `document.addEventListener` at [9084](../../interface/application.js#L9084) for `drop`.
- [document.addEventListener argument 2 · 9101:46](../../interface/application.js#L9101) — Supplied to `document.addEventListener` at [9101](../../interface/application.js#L9101) for `dragend`.
- [document.addEventListener argument 2 · 9109:44](../../interface/application.js#L9109) — Supplied to `document.addEventListener` at [9109](../../interface/application.js#L9109) for `input`.
- [items.forEach argument 1 · 9119:27](../../interface/application.js#L9119) — Supplied to `items.forEach` at L9119. · Owner: document.addEventListener argument 2@9109
- [document.addEventListener argument 2 · 9131:44](../../interface/application.js#L9131) — Supplied to `document.addEventListener` at [9131](../../interface/application.js#L9131) for `click`.
- [\['software-search','software-source','software-type'\].forEach argument 1 · 9187:102](../../interface/application.js#L9187) — Supplied to `['software-search','software-source','software-type'].forEach` at L9187. · Owner: document.addEventListener argument 2@9131
- [\['model-search','hardware-model-manufacturer-filter','model-type','model-source'\].forEach argument 1 · 9197:127](../../interface/application.js#L9197) — Supplied to `['model-search','hardware-model-manufacturer-filter','model-type','model-source'].forEach` at L9197. · Owner: document.addEventListener argument 2@9131
- [document.querySelectorAll(…).forEach argument 1 · 9203:143](../../interface/application.js#L9203) — Supplied to `document.querySelectorAll(…).forEach` at L9203. · Owner: document.addEventListener argument 2@9131
- [document.querySelectorAll(…).forEach argument 1 · 9204:144](../../interface/application.js#L9204) — Supplied to `document.querySelectorAll(…).forEach` at L9204. · Owner: document.addEventListener argument 2@9131
- [closeModal argument 2 · 9211:61](../../interface/application.js#L9211) — Supplied to `closeModal` at [9211](../../interface/application.js#L9211) for `False`. · Owner: document.addEventListener argument 2@9131
- [appState.rackAccessories||\[\].find argument 1 · 9276:90](../../interface/application.js#L9276) — Supplied to `appState.rackAccessories&#124;&#124;[].find` at L9276. · Owner: document.addEventListener argument 2@9131
- [appState.racks.find argument 1 · 9287:54](../../interface/application.js#L9287) — Supplied to `appState.racks.find` at L9287. · Owner: document.addEventListener argument 2@9131
- [Array.from argument 2 · 9289:82](../../interface/application.js#L9289) — Supplied to `Array.from` at L9289. · Owner: document.addEventListener argument 2@9131
- [Array.from(…).find argument 1 · 9289:104](../../interface/application.js#L9289) — Supplied to `Array.from(…).find` at L9289. · Owner: document.addEventListener argument 2@9131
- [appState.subnets.some argument 1 · 9324:59](../../interface/application.js#L9324) — Supplied to `appState.subnets.some` at L9324. · Owner: document.addEventListener argument 2@9131
- [tree.forEach argument 1 · 9329:34](../../interface/application.js#L9329) — Supplied to `tree.forEach` at L9329. · Owner: document.addEventListener argument 2@9131
- [\[...tree\].find argument 1 · 9332:68](../../interface/application.js#L9332) — Supplied to `[...tree].find` at L9332. · Owner: document.addEventListener argument 2@9131
- [appState.subnets.find argument 1 · 9337:57](../../interface/application.js#L9337) — Supplied to `appState.subnets.find` at L9337. · Owner: document.addEventListener argument 2@9131
- [removeAccountPhoto(…).catch argument 1 · 9397:78](../../interface/application.js#L9397) — Supplied to `removeAccountPhoto(…).catch` at L9397. · Owner: document.addEventListener argument 2@9131
- [appState.devices.some argument 1 · 9408:63](../../interface/application.js#L9408) — Supplied to `appState.devices.some` at L9408. · Owner: document.addEventListener argument 2@9131
- [appState.racks.find argument 1 · 9471:72](../../interface/application.js#L9471) — Supplied to `appState.racks.find` at L9471. · Owner: document.addEventListener argument 2@9131
- [appState.racks.find argument 1 · 9472:84](../../interface/application.js#L9472) — Supplied to `appState.racks.find` at L9472. · Owner: document.addEventListener argument 2@9131
- [document.addEventListener argument 2 · 9485:44](../../interface/application.js#L9485) — Supplied to `document.addEventListener` at [9485](../../interface/application.js#L9485) for `input`.
- [document.querySelectorAll(…).forEach argument 1 · 9489:70](../../interface/application.js#L9489) — Supplied to `document.querySelectorAll(…).forEach` at L9489. · Owner: document.addEventListener argument 2@9485
- [window.onload · 9498:25](../../interface/application.js#L9498) · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/loader.js:101,105,109,113,117,121,125,129
- [IIFE · 9501:7](../../interface/application.js#L9501) — Supplied to `<immediately invoked function>` at L9501.
- [inventorySectionAccess · 9523:34](../../interface/application.js#L9523) · Owner: IIFE@9501 · Called from L9722,9730,10011,10043,10056,12043
- [\['Devices','IPAM','Racks'\].some argument 1 · 9523:72](../../interface/application.js#L9523) — Supplied to `['Devices','IPAM','Racks'].some` at L9523. · Owner: inventorySectionAccess@9523
- [addDirectoryAccess · 9524:3](../../interface/application.js#L9524) · Owner: IIFE@9501 · Called from L9584,9599,12008
- [canAssignEquipmentSupplier · 9536:3](../../interface/application.js#L9536) · Owner: IIFE@9501 · Called from L9550,9560,10907
- [canSubmitServiceDeskForm · 9540:3](../../interface/application.js#L9540) · Owner: IIFE@9501 · Called from L9783,11971,11984
- [canSubmitSupplierForm · 9547:3](../../interface/application.js#L9547) · Owner: IIFE@9501 · Called from L9783,11971,11984
- [document.addEventListener argument 2 · 9552:39](../../interface/application.js#L9552) — Supplied to `document.addEventListener` at [9552](../../interface/application.js#L9552) for `change`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 9558:38](../../interface/application.js#L9558) — Supplied to `document.addEventListener` at [9558](../../interface/application.js#L9558) for `click`. · Owner: IIFE@9501
- [\[...trigger.closest('\[data-device-panel="inventory"\]').querySelectorAll('\[data-select-device-supplie.map argument 1 · 9562:12](../../interface/application.js#L9562) — Supplied to `[...trigger.closest('[data-device-panel="inventory"]').querySelectorAll('[data-select-device-supplie.map` at L9561. · Owner: document.addEventListener argument 2@9558
- [refresh · 9567:25](../../interface/application.js#L9567) · Owner: document.addEventListener argument 2@9558 · No resolved direct caller
- [refreshCentralInventory(…).then argument 1 · 9567:69](../../interface/application.js#L9567) — Supplied to `refreshCentralInventory(…).then` at L9567. · Owner: refresh@9567
- [refreshCentralInventory(…).then(…).catch argument 1 · 9569:16](../../interface/application.js#L9569) — Supplied to `refreshCentralInventory(…).then(…).catch` at L9567. · Owner: refresh@9567
- [refreshStockAccess · 9572:3](../../interface/application.js#L9572) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L10566
- [refreshCentralInventory · 9590:3](../../interface/application.js#L9590) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L9567,9978,10109,10160,10323,10411,10434,10456,10478,10510,10567,10583,10622,10639,10648,10656,10675,10682,10704,10735,10756,10767,10791,10822,10837,10855,10894,11672,11869,12083
- [\['Devices','IPAM','Racks'\].every argument 1 · 9602:58](../../interface/application.js#L9602) — Supplied to `['Devices','IPAM','Racks'].every` at L9602. · Owner: refreshCentralInventory@9590
- [equipmentLifecycle?.devices || \[\].map argument 1 · 9606:76](../../interface/application.js#L9606) — Supplied to `equipmentLifecycle?.devices &#124;&#124; [].map` at L9606. · Owner: refreshCentralInventory@9590
- [postInventory · 9625:3](../../interface/application.js#L9625) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L10318,10320,10332,10349,10407,10409,10431,10454,10475,10509,10565,10620,10638,10678,10702,10732,10766,10782,10787,10803,10820,10840,10850,10872,10885,10890,10901,11027,11047,11131,11377,11490,11557,11577,11667,11707,11714,11719,11723,11732,11765,11867,11929,11946
- [isBlockedAction · 9681:3](../../interface/application.js#L9681) · Owner: IIFE@9501 · Called from L9775,9969,11963
- [\['Devices','IPAM','Racks'\].every argument 1 · 9697:48](../../interface/application.js#L9697) — Supplied to `['Devices','IPAM','Racks'].every` at L9697. · Owner: isBlockedAction@9681
- [\['Devices','IPAM','Racks'\].every argument 1 · 9703:48](../../interface/application.js#L9703) — Supplied to `['Devices','IPAM','Racks'].every` at L9703. · Owner: isBlockedAction@9681
- [applyNavigationVisibility · 9715:3](../../interface/application.js#L9715) · Owner: IIFE@9501 · Called from L9621,9743,12090
- [document.querySelectorAll(…).forEach argument 1 · 9718:62](../../interface/application.js#L9718) — Supplied to `document.querySelectorAll(…).forEach` at L9718. · Owner: applyNavigationVisibility@9715
- [document.querySelectorAll(…).forEach argument 1 · 9724:68](../../interface/application.js#L9724) — Supplied to `document.querySelectorAll(…).forEach` at L9724. · Owner: applyNavigationVisibility@9715
- [\[...group.querySelectorAll('.preview-group-children \[data-tab\]')\].some argument 1 · 9726:15](../../interface/application.js#L9726) — Supplied to `[...group.querySelectorAll('.preview-group-children [data-tab]')].some` at L9725. · Owner: document.querySelectorAll(…).forEach argument 1@9724
- [applyAllowedControls · 9735:3](../../interface/application.js#L9735) · Owner: IIFE@9501 · Called from L9586,10091
- [document.querySelectorAll(…).forEach argument 1 · 9747:113](../../interface/application.js#L9747) — Supplied to `document.querySelectorAll(…).forEach` at L9747. · Owner: applyAllowedControls@9735
- [root.querySelectorAll(…).forEach argument 1 · 9755:112](../../interface/application.js#L9755) — Supplied to `root.querySelectorAll(…).forEach` at L9755. · Owner: applyAllowedControls@9735
- [root.querySelectorAll(…).forEach argument 1 · 9769:83](../../interface/application.js#L9769) — Supplied to `root.querySelectorAll(…).forEach` at L9769. · Owner: applyAllowedControls@9735
- [root.querySelectorAll(…).forEach argument 1 · 9774:47](../../interface/application.js#L9774) — Supplied to `root.querySelectorAll(…).forEach` at L9774. · Owner: applyAllowedControls@9735
- [enhanceLongSelects · 9803:3](../../interface/application.js#L9803) — Connects browser interaction callbacks and their local state. · Owner: IIFE@9501 · Called from L9945
- [\[...select.options\].filter argument 1 · 9812:37](../../interface/application.js#L9812) — Supplied to `[...select.options].filter` at L9812. · Owner: enhanceLongSelects@9803
- [\['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing', 'color','backgroundColor','borde.map argument 1 · 9817:14](../../interface/application.js#L9817) — Supplied to `['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing', 'color','backgroundColor','borde.map` at L9815. · Owner: enhanceLongSelects@9803
- [sync · 9855:7](../../interface/application.js#L9855) · Owner: enhanceLongSelects@9803 · Called from L9868,9890,9924,9926
- [close · 9861:7](../../interface/application.js#L9861) · Owner: enhanceLongSelects@9803 · Called from L9868,9906,9910,9915 · Other refs interface/screens/device-details.html:12,25,54,133,224; interface/screens/settings.html:1,315,334; interface/screens/dashboard.html:260; interface/screens/device-management.html:4,32,43,69,80,109,114,138,191,213,220,223,228,233,237,245,248; interface/screens/devices.html:188,226; interface/screens/racks.html:14,233,259,275,285,299,305; interface/screens/shared.html:122,133,141,152,159,161,169; interface/screens/audit-trail.html:58; interface/screens/ipam.html:315,347,356,372,436,461,468,483,488,489; interface/screens/users.html:48; interface/screens/service-desk.html:149
- [choose · 9865:7](../../interface/application.js#L9865) · Owner: enhanceLongSelects@9803 · Called from L9878 · Other refs interface/screens/device-details.html:85,125,149,211; interface/screens/settings.html:202; interface/screens/users.html:74; interface/screens/my-account.html:71,79
- [draw · 9870:7](../../interface/application.js#L9870) — Connects browser interaction callbacks and their local state. · Owner: enhanceLongSelects@9803 · Called from L9890,9924
- [\[...select.options\].filter argument 1 · 9873:50](../../interface/application.js#L9873) — Supplied to `[...select.options].filter` at L9873. · Owner: draw@9870
- [row.addEventListener argument 2 · 9878:40](../../interface/application.js#L9878) — Supplied to `row.addEventListener` at [9878](../../interface/application.js#L9878) for `click`. · Owner: draw@9870
- [open · 9888:7](../../interface/application.js#L9888) · Owner: enhanceLongSelects@9803 · Called from L9906,9907 · Other refs interface/screens/device-details.html:10,32,34,36,38,47,106,222; interface/screens/settings.html:1,5,11,38,240; interface/screens/migration.html:1,3,5,7; interface/screens/dashboard.html:7,55,56,251; interface/screens/device-management.html:1,215,217,219,230,232,240,242,244,267,269; interface/screens/devices.html:57,71,138,162,167,169,173,175,177,183,245; interface/screens/racks.html:60,78,91,228,230,256,282,284; interface/screens/shared.html:17,24,31; interface/screens/ipam.html:12,20,28,42,60,97,102,153,164,312,368,428,430,432; interface/screens/users.html:28; interface/screens/my-account.html:42,70,71
- [trigger.addEventListener argument 2 · 9906:40](../../interface/application.js#L9906) — Supplied to `trigger.addEventListener` at [9906](../../interface/application.js#L9906) for `click`. · Owner: enhanceLongSelects@9803
- [label.addEventListener argument 2 · 9907:47](../../interface/application.js#L9907) — Supplied to `label.addEventListener` at [9907](../../interface/application.js#L9907) for `click`. · Owner: enhanceLongSelects@9803
- [search.addEventListener argument 2 · 9909:41](../../interface/application.js#L9909) — Supplied to `search.addEventListener` at [9909](../../interface/application.js#L9909) for `keydown`. · Owner: enhanceLongSelects@9803
- [results.addEventListener argument 2 · 9914:42](../../interface/application.js#L9914) — Supplied to `results.addEventListener` at [9914](../../interface/application.js#L9914) for `keydown`. · Owner: enhanceLongSelects@9803
- [select.addEventListener argument 2 · 9924:57](../../interface/application.js#L9924) — Supplied to `select.addEventListener` at [9924](../../interface/application.js#L9924) for `device-dropdown-refresh`. · Owner: enhanceLongSelects@9803
- [document.addEventListener argument 2 · 9929:37](../../interface/application.js#L9929) — Supplied to `document.addEventListener` at [9929](../../interface/application.js#L9929) for `click`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 9932:39](../../interface/application.js#L9932) — Supplied to `document.addEventListener` at [9932](../../interface/application.js#L9932) for `keydown`. · Owner: IIFE@9501
- [\[...popupSources.keys()\].find argument 1 · 9934:49](../../interface/application.js#L9934) — Supplied to `[...popupSources.keys()].find` at L9934. · Owner: document.addEventListener argument 2@9932
- [document.addEventListener argument 2 · 9941:38](../../interface/application.js#L9941) — Supplied to `document.addEventListener` at [9941](../../interface/application.js#L9941) for `scroll`. · Owner: IIFE@9501
- [window.addEventListener argument 2 · 9944:36](../../interface/application.js#L9944) — Supplied to `window.addEventListener` at [9944](../../interface/application.js#L9944) for `resize`. · Owner: IIFE@9501
- [enhanceSelects · 9945:24](../../interface/application.js#L9945) · Owner: IIFE@9501 · No resolved direct caller
- [document.addEventListener argument 2 · 9962:38](../../interface/application.js#L9962) — Supplied to `document.addEventListener` at [9962](../../interface/application.js#L9962) for `click`. · Owner: IIFE@9501
- [refreshCentralInventory(…).then argument 1 · 9978:46](../../interface/application.js#L9978) — Supplied to `refreshCentralInventory(…).then` at L9978. · Owner: document.addEventListener argument 2@9962
- [refreshCentralInventory(…).then(…).catch argument 1 · 9988:14](../../interface/application.js#L9988) — Supplied to `refreshCentralInventory(…).then(…).catch` at L9978. · Owner: document.addEventListener argument 2@9962
- [setDepartmentExpanded · 9990:3](../../interface/application.js#L9990) · Owner: IIFE@9501 · Called from L10003,10070,10078,10081,10082
- [document.addEventListener argument 2 · 9999:37](../../interface/application.js#L9999) — Supplied to `document.addEventListener` at [9999](../../interface/application.js#L9999) for `click`. · Owner: IIFE@9501
- [isSupplierPage · 10006:26](../../interface/application.js#L10006) · Owner: IIFE@9501 · Called from L10062,10090,10095,10110,12056
- [landingTab · 10010:3](../../interface/application.js#L10010) · Owner: IIFE@9501 · Called from L10095,12089
- [openEmailTicket · 10015:3](../../interface/application.js#L10015) · Owner: IIFE@9501 · Called from L12089
- [workspaceHashTab · 10030:3](../../interface/application.js#L10030) · Owner: IIFE@9501 · Called from L10095,12089
- [\['Devices','IPAM','Racks'\].some argument 1 · 10050:73](../../interface/application.js#L10050) — Supplied to `['Devices','IPAM','Racks'].some` at L10050. · Owner: workspaceHashTab@10030
- [switchTab · 10054:15](../../interface/application.js#L10054) · Owner: IIFE@9501 · Called from L10026,10097,10107,10113,10155,11530,12043,12055,12061,12062,12063,12064,12078,12089
- [window.addEventListener argument 2 · 10094:39](../../interface/application.js#L10094) — Supplied to `window.addEventListener` at [10094](../../interface/application.js#L10094) for `popstate`. · Owner: IIFE@9501
- [navigate · 10097:22](../../interface/application.js#L10097) · Owner: window.addEventListener argument 2@10094 · Called from L10101 · Other refs interface/screens/devices.html:173,177
- [viewSupplierEquipment · 10104:3](../../interface/application.js#L10104) · Owner: IIFE@9501 · No resolved direct caller
- [refreshCentralInventory(…).then argument 1 · 10109:48](../../interface/application.js#L10109) — Supplied to `refreshCentralInventory(…).then` at L10109. · Owner: viewSupplierEquipment@10104
- [appState.devices.some argument 1 · 10110:91](../../interface/application.js#L10110) — Supplied to `appState.devices.some` at L10110. · Owner: refreshCentralInventory(…).then argument 1@10109
- [refreshCentralInventory(…).then(…).catch argument 1 · 10117:16](../../interface/application.js#L10117) — Supplied to `refreshCentralInventory(…).then(…).catch` at L10109. · Owner: viewSupplierEquipment@10104
- [updateDeviceEditorNotice · 10122:3](../../interface/application.js#L10122) · Owner: IIFE@9501 · Called from L10150,10160,10338
- [openDeviceDetailView · 10148:26](../../interface/application.js#L10148) — Connects browser interaction callbacks and their local state. · Owner: IIFE@9501 · Called from L10114,10593,10623,12023,12037,12061,12062,12063,12064
- [document.querySelector(…).addEventListener argument 2 · 10151:86](../../interface/application.js#L10151) — Supplied to `document.querySelector(…).addEventListener` at [10151](../../interface/application.js#L10151) for `click`. · Owner: openDeviceDetailView@10148
- [refreshCentralInventory(…).then argument 1 · 10160:46](../../interface/application.js#L10160) — Supplied to `refreshCentralInventory(…).then` at L10160. · Owner: openDeviceDetailView@10148
- [refreshCentralInventory(…).then(…).catch argument 1 · 10161:14](../../interface/application.js#L10161) — Supplied to `refreshCentralInventory(…).then(…).catch` at L10160. · Owner: openDeviceDetailView@10148
- [applyDeviceFormSectionPermissions · 10164:3](../../interface/application.js#L10164) · Owner: IIFE@9501 · Called from L10310,10328
- [form.querySelectorAll(…).forEach argument 1 · 10207:126](../../interface/application.js#L10207) — Supplied to `form.querySelectorAll(…).forEach` at L10207. · Owner: applyDeviceFormSectionPermissions@10164
- [appState.devices.find argument 1 · 10218:57](../../interface/application.js#L10218) — Supplied to `appState.devices.find` at L10218. · Owner: applyDeviceFormSectionPermissions@10164
- [forbidRackMount · 10223:33](../../interface/application.js#L10223) · Owner: applyDeviceFormSectionPermissions@10164 · Called from L10228
- [installDeviceSupplier · 10233:3](../../interface/application.js#L10233) · Owner: IIFE@9501 · Called from L10311,10329
- [installDeviceStockControls · 10247:3](../../interface/application.js#L10247) · Owner: IIFE@9501 · Called from L10312
- [controls.querySelector('#device-get-from-stock').onclick · 10259:62](../../interface/application.js#L10259) · Owner: installDeviceStockControls@10247 · No resolved direct caller · Other refs interface/screens/migration.html:14; interface/screens/racks.html:14
- [controls.querySelector('#device-clear-stock').onclick · 10260:59](../../interface/application.js#L10260) · Owner: installDeviceStockControls@10247 · No resolved direct caller · Other refs interface/screens/migration.html:14; interface/screens/racks.html:14
- [loadDeviceStockSources · 10262:3](../../interface/application.js#L10262) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L10259,12078
- [result.sources.map argument 1 · 10272:85](../../interface/application.js#L10272) — Supplied to `result.sources.map` at L10272. · Owner: loadDeviceStockSources@10262
- [select.onchange · 10275:23](../../interface/application.js#L10275) · Owner: loadDeviceStockSources@10262 · Called from L10297 · Other refs interface/screens/ipam.html:299
- [result.sources.find argument 1 · 10276:42](../../interface/application.js#L10276) — Supplied to `result.sources.find` at L10276. · Owner: select.onchange@10275
- [Array.from(…).some argument 1 · 10279:43](../../interface/application.js#L10279) — Supplied to `Array.from(…).some` at L10279. · Owner: select.onchange@10275
- [result.sources.some argument 1 · 10296:33](../../interface/application.js#L10296) — Supplied to `result.sources.some` at L10296. · Owner: loadDeviceStockSources@10262
- [openDeviceModal · 10301:21](../../interface/application.js#L10301) · Owner: IIFE@9501 · Called from L12078
- [IIFE · 10315:6](../../interface/application.js#L10315) — Supplied to `<immediately invoked function>` at L10315. · Owner: openDeviceModal@10301
- [appState.devices.some argument 1 · 10324:36](../../interface/application.js#L10324) — Supplied to `appState.devices.some` at L10324. · Owner: IIFE@10315
- [postInventory(…).catch argument 1 · 10332:77](../../interface/application.js#L10332) — Supplied to `postInventory(…).catch` at L10332. · Owner: IIFE@10315
- [nextDeviceModalClosed · 10345:27](../../interface/application.js#L10345) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [postInventory(…).catch argument 1 · 10349:64](../../interface/application.js#L10349) — Supplied to `postInventory(…).catch` at L10349. · Owner: nextDeviceModalClosed@10345
- [relatedChanges · 10351:3](../../interface/application.js#L10351) · Owner: IIFE@9501 · Called from L10371,10852
- [before.devices.map argument 1 · 10352:48](../../interface/application.js#L10352) — Supplied to `before.devices.map` at L10352. · Owner: relatedChanges@10351
- [saveDevice · 10362:3](../../interface/application.js#L10362) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [appState.devices.find argument 1 · 10368:33](../../interface/application.js#L10368) — Supplied to `appState.devices.find` at L10368. · Owner: saveDevice@10362
- [appState.devices.find argument 1 · 10369:33](../../interface/application.js#L10369) — Supplied to `appState.devices.find` at L10369. · Owner: saveDevice@10362
- [before.devices.some argument 1 · 10369:62](../../interface/application.js#L10369) — Supplied to `before.devices.some` at L10369. · Owner: appState.devices.find argument 1@10369
- [before.devices.find argument 1 · 10375:42](../../interface/application.js#L10375) — Supplied to `before.devices.find` at L10375. · Owner: saveDevice@10362
- [canEdit · 10423:14](../../interface/application.js#L10423) · Owner: IIFE@9501 · No resolved direct caller
- [saveBulk · 10424:19](../../interface/application.js#L10424) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [changes.map argument 1 · 10432:31](../../interface/application.js#L10432) — Supplied to `changes.map` at L10432. · Owner: saveBulk@10424
- [save · 10446:15](../../interface/application.js#L10446) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:149; interface/screens/settings.html:1,174,204,253; interface/screens/device-management.html:44,81,110,139; interface/screens/devices.html:143,258; interface/screens/shared.html:157; interface/screens/users.html:48
- [deleteSubnet · 10468:23](../../interface/application.js#L10468) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [saveSubnet · 10490:21](../../interface/application.js#L10490) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [old\[collection\].map argument 1 · 10498:52](../../interface/application.js#L10498) — Supplied to `old[collection].map` at L10498. · Owner: saveSubnet@10490
- [appState\[collection\].map argument 1 · 10499:56](../../interface/application.js#L10499) — Supplied to `appState[collection].map` at L10499. · Owner: saveSubnet@10490
- [subnetBatchDraft.rows.findIndex argument 1 · 10516:130](../../interface/application.js#L10516) — Supplied to `subnetBatchDraft.rows.findIndex` at L10516. · Owner: saveSubnet@10490
- [hydrateOptionalFeatureSettings · 10533:3](../../interface/application.js#L10533) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L10572
- [optionalFeatureDescriptions.map argument 1 · 10542:51](../../interface/application.js#L10542) — Supplied to `optionalFeatureDescriptions.map` at L10542. · Owner: hydrateOptionalFeatureSettings@10533
- [document.addEventListener argument 2 · 10553:38](../../interface/application.js#L10553) — Supplied to `document.addEventListener` at [10553](../../interface/application.js#L10553) for `change`. · Owner: IIFE@9501
- [optionalFeatureDescriptions.find argument 1 · 10557:71](../../interface/application.js#L10557) — Supplied to `optionalFeatureDescriptions.find` at L10557. · Owner: document.addEventListener argument 2@10553
- [root.querySelectorAll(…).forEach argument 1 · 10562:62](../../interface/application.js#L10562) — Supplied to `root.querySelectorAll(…).forEach` at L10562. · Owner: document.addEventListener argument 2@10553
- [IIFE · 10563:10](../../interface/application.js#L10563) — Supplied to `<immediately invoked function>` at L10563. · Owner: document.addEventListener argument 2@10553
- [canLinkDeviceToIpam · 10578:3](../../interface/application.js#L10578) · Owner: IIFE@9501 · Called from L10585
- [openDeviceIpamLink · 10582:3](../../interface/application.js#L10582) — Builds template markup using `'device-details/link-ipam-dialog'`. · Owner: IIFE@9501 · Called from L10600
- [appState.subnets.filter argument 1 · 10586:43](../../interface/application.js#L10586) — Supplied to `appState.subnets.filter` at L10586. · Owner: openDeviceIpamLink@10582
- [subnets.map argument 1 · 10588:235](../../interface/application.js#L10588) — Supplied to `subnets.map` at L10588. · Owner: openDeviceIpamLink@10582
- [cancelDeviceIpamLink · 10590:3](../../interface/application.js#L10590) · Owner: IIFE@9501 · Called from L10602
- [document.addEventListener argument 2 · 10596:37](../../interface/application.js#L10596) — Supplied to `document.addEventListener` at [10596](../../interface/application.js#L10596) for `click`. · Owner: IIFE@9501
- [openDeviceIpamLink(…).catch argument 1 · 10600:56](../../interface/application.js#L10600) — Supplied to `openDeviceIpamLink(…).catch` at L10600. · Owner: document.addEventListener argument 2@10596
- [document.addEventListener argument 2 · 10605:39](../../interface/application.js#L10605) — Supplied to `document.addEventListener` at [10605](../../interface/application.js#L10605) for `keydown`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 10608:38](../../interface/application.js#L10608) — Supplied to `document.addEventListener` at [10608](../../interface/application.js#L10608) for `submit`. · Owner: IIFE@9501
- [document.querySelectorAll(…).forEach argument 1 · 10617:64](../../interface/application.js#L10617) — Supplied to `document.querySelectorAll(…).forEach` at L10617. · Owner: document.addEventListener argument 2@10608
- [IIFE · 10618:10](../../interface/application.js#L10618) — Supplied to `<immediately invoked function>` at L10618. · Owner: document.addEventListener argument 2@10608
- [document.querySelectorAll(…).forEach argument 1 · 10626:112](../../interface/application.js#L10626) — Supplied to `document.querySelectorAll(…).forEach` at L10626. · Owner: IIFE@10618
- [save · 10631:15](../../interface/application.js#L10631) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:149; interface/screens/settings.html:1,174,204,253; interface/screens/device-management.html:44,81,110,139; interface/screens/devices.html:143,258; interface/screens/shared.html:157; interface/screens/users.html:48
- [reload · 10648:13](../../interface/application.js#L10648) · Owner: IIFE@9501 · No resolved direct caller
- [canViewSection · 10649:21](../../interface/application.js#L10649) · Owner: IIFE@9501 · No resolved direct caller
- [preview · 10650:18](../../interface/application.js#L10650) · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:130; interface/screens/navigation.html:13,16,18,23,24,27,29; interface/screens/settings.html:153,177,180,181,182,183,185,204,207; interface/screens/migration.html:21; interface/screens/device-management.html:205; interface/screens/devices.html:158,160,199; interface/screens/racks.html:173; interface/screens/shared.html:43,45,47,49,51,53,59,63; interface/screens/audit-trail.html:16; interface/screens/ipam.html:16,481,487,489; interface/screens/users.html:59; interface/screens/my-account.html:28,30
- [apply · 10664:16](../../interface/application.js#L10664) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:64; interface/screens/settings.html:253; interface/screens/device-management.html:24,105; interface/screens/shared.html:51; interface/screens/ipam.html:365
- [preview.plan.fixes.map argument 1 · 10679:48](../../interface/application.js#L10679) — Supplied to `preview.plan.fixes.map` at L10679. · Owner: apply@10664
- [reset · 10695:16](../../interface/application.js#L10695) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:246; interface/screens/settings.html:102,207,244; interface/screens/dashboard.html:275; interface/screens/device-management.html:56,95,130,271,273,275,277; interface/screens/audit-trail.html:22; interface/screens/users.html:21,67,68,69,71,73; interface/screens/service-desk.html:53,112; interface/screens/my-account.html:108
- [\['Devices','IPAM','Racks'\].every argument 1 · 10696:45](../../interface/application.js#L10696) — Supplied to `['Devices','IPAM','Racks'].every` at L10696. · Owner: reset@10695
- [change · 10722:17](../../interface/application.js#L10722) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:109,112,125,158,162,192; interface/screens/settings.html:63,128,146,276,293; interface/screens/dashboard.html:222; interface/screens/device-management.html:286; interface/screens/devices.html:81; interface/screens/racks.html:228; interface/screens/shared.html:66,165; interface/screens/audit-trail.html:3,39; interface/screens/ipam.html:359,428,444; interface/screens/users.html:5,32; interface/screens/my-account.html:56
- [appState.devices.filter argument 1 · 10729:33](../../interface/application.js#L10729) — Supplied to `appState.devices.filter` at L10729. · Owner: change@10722
- [appState.devices.filter(…).map argument 1 · 10729:70](../../interface/application.js#L10729) — Supplied to `appState.devices.filter(…).map` at L10729. · Owner: change@10722
- [\[...document.querySelectorAll('\[data-action="change-device-type-availability"\]')\].find argument 1 · 10742:19](../../interface/application.js#L10742) — Supplied to `[...document.querySelectorAll('[data-action="change-device-type-availability"]')].find` at L10741. · Owner: change@10722
- [reviewShelf · 10754:22](../../interface/application.js#L10754) · Owner: IIFE@9501 · No resolved direct caller
- [appState.rackAccessories.find argument 1 · 10758:49](../../interface/application.js#L10758) — Supplied to `appState.rackAccessories.find` at L10758. · Owner: reviewShelf@10754
- [appState.devices.filter argument 1 · 10760:87](../../interface/application.js#L10760) — Supplied to `appState.devices.filter` at L10760. · Owner: reviewShelf@10754
- [appState.devices.filter(…).map argument 1 · 10760:123](../../interface/application.js#L10760) — Supplied to `appState.devices.filter(…).map` at L10760. · Owner: reviewShelf@10754
- [removeShelf · 10762:22](../../interface/application.js#L10762) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [canEdit · 10771:14](../../interface/application.js#L10771) · Owner: IIFE@9501 · No resolved direct caller
- [savePlacement · 10772:24](../../interface/application.js#L10772) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [appState.devices.find argument 1 · 10777:42](../../interface/application.js#L10777) — Supplied to `appState.devices.find` at L10777. · Owner: savePlacement@10772
- [postInventory(…).catch argument 1 · 10803:92](../../interface/application.js#L10803) — Supplied to `postInventory(…).catch` at L10803. · Owner: savePlacement@10772
- [save · 10807:15](../../interface/application.js#L10807) · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/device-details.html:149; interface/screens/settings.html:1,174,204,253; interface/screens/device-management.html:44,81,110,139; interface/screens/devices.html:143,258; interface/screens/shared.html:157; interface/screens/users.html:48
- [saveAccessory · 10810:24](../../interface/application.js#L10810) · Owner: IIFE@9501 · No resolved direct caller
- [persist · 10813:18](../../interface/application.js#L10813) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [reserveForDelete · 10835:3](../../interface/application.js#L10835) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [appState.devices.some argument 1 · 10838:32](../../interface/application.js#L10838) — Supplied to `appState.devices.some` at L10838. · Owner: reserveForDelete@10835
- [removeDevice · 10843:3](../../interface/application.js#L10843) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [cancelDelete · 10869:3](../../interface/application.js#L10869) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [saveArchivedInstallation · 10875:3](../../interface/application.js#L10875) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [appState.devices.find argument 1 · 10880:40](../../interface/application.js#L10880) — Supplied to `appState.devices.find` at L10880. · Owner: saveArchivedInstallation@10875
- [postInventory(…).catch argument 1 · 10901:74](../../interface/application.js#L10901) — Supplied to `postInventory(…).catch` at L10901. · Owner: saveArchivedInstallation@10875
- [canReadSuppliers · 10906:23](../../interface/application.js#L10906) · Owner: IIFE@9501 · No resolved direct caller
- [canAssignSupplier · 10907:24](../../interface/application.js#L10907) · Owner: IIFE@9501 · No resolved direct caller
- [renderAccountSections · 10914:3](../../interface/application.js#L10914) — Builds template markup using `"my-account/current-password-field"`, `"my-account/new-password-field"`, `"my-account/mfa-enrolment-request"`, `"my-account/mfa-setup-key"`, `"my-account/mfa-enrolment-confirmation"`. · Owner: IIFE@9501 · No resolved direct caller
- [renderAccountMfaPanel · 10942:3](../../interface/application.js#L10942) — Builds template markup using `"my-account/render-account-mfa-panel-1"`, `"my-account/optional-mfa-removal"`, `"my-account/render-account-mfa-panel-2"`, `"my-account/render-account-mfa-panel-3"`, `"my-account/render-account-mfa-panel-4"`, `"my-account/render-account-mfa-panel-5"`. · Owner: IIFE@9501 · Called from L10961
- [nextRenderAccount · 10953:21](../../interface/application.js#L10953) · Owner: IIFE@9501 · No resolved direct caller
- [sessionAssignedRoles.map argument 1 · 10957:94](../../interface/application.js#L10957) — Supplied to `sessionAssignedRoles.map` at L10957. · Owner: nextRenderAccount@10953
- [initialiseAccountEmailVerification · 10963:3](../../interface/application.js#L10963) — Builds template markup using `'my-account/email-verification-1'`. · Owner: IIFE@9501 · Called from L11091
- [form.elements.token.addEventListener argument 2 · 10979:50](../../interface/application.js#L10979) — Supplied to `form.elements.token.addEventListener` at [10979](../../interface/application.js#L10979) for `paste`. · Owner: initialiseAccountEmailVerification@10963
- [closeEmailVerification · 10988:5](../../interface/application.js#L10988) · Owner: initialiseAccountEmailVerification@10963 · Called from L11006,11014,11017
- [form.querySelectorAll(…).forEach argument 1 · 10990:47](../../interface/application.js#L10990) — Supplied to `form.querySelectorAll(…).forEach` at L10990. · Owner: closeEmailVerification@10988
- [updateEmailVerificationStatus · 10995:5](../../interface/application.js#L10995) · Owner: initialiseAccountEmailVerification@10963 · Called from L11019
- [showEmailVerificationFeedback · 11008:5](../../interface/application.js#L11008) · Owner: initialiseAccountEmailVerification@10963 · Called from L11025,11032,11034,11045,11056
- [action.addEventListener argument 2 · 11013:37](../../interface/application.js#L11013) — Supplied to `action.addEventListener` at [11013](../../interface/application.js#L11013) for `click`. · Owner: initialiseAccountEmailVerification@10963
- [cancel.addEventListener argument 2 · 11017:37](../../interface/application.js#L11017) — Supplied to `cancel.addEventListener` at [11017](../../interface/application.js#L11017) for `click`. · Owner: initialiseAccountEmailVerification@10963
- [send.addEventListener argument 2 · 11020:35](../../interface/application.js#L11020) — Supplied to `send.addEventListener` at [11020](../../interface/application.js#L11020) for `click`. · Owner: initialiseAccountEmailVerification@10963
- [form.addEventListener argument 2 · 11039:36](../../interface/application.js#L11039) — Supplied to `form.addEventListener` at [11039](../../interface/application.js#L11039) for `submit`. · Owner: initialiseAccountEmailVerification@10963
- [hydrateAccount · 11062:18](../../interface/application.js#L11062) · Owner: IIFE@9501 · No resolved direct caller
- [root.querySelectorAll(…).forEach argument 1 · 11065:53](../../interface/application.js#L11065) — Supplied to `root.querySelectorAll(…).forEach` at L11065. · Owner: hydrateAccount@11062
- [root.querySelectorAll(…).forEach argument 1 · 11070:85](../../interface/application.js#L11070) — Supplied to `root.querySelectorAll(…).forEach` at L11070. · Owner: hydrateAccount@11062
- [root.querySelectorAll(…).forEach argument 1 · 11095:71](../../interface/application.js#L11095) — Supplied to `root.querySelectorAll(…).forEach` at L11095. · Owner: hydrateAccount@11062
- [updateAccountHeaderPhoto · 11101:3](../../interface/application.js#L11101) · Owner: IIFE@9501 · Called from L11127,11709
- [loadAccountProfile · 11114:3](../../interface/application.js#L11114) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11049,11132,11757,12080
- [removeAccountPhoto · 11130:22](../../interface/application.js#L11130) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · No resolved direct caller
- [permissionLabel · 11142:3](../../interface/application.js#L11142) · Owner: IIFE@9501 · Called from L11156,11178,11187,11190,11322
- [accountMfaLabel · 11145:3](../../interface/application.js#L11145) · Owner: IIFE@9501 · Called from L11332
- [renderRoleMemberships · 11148:3](../../interface/application.js#L11148) · Owner: IIFE@9501 · Called from L11355
- [user.accessDetails.roles.map argument 1 · 11149:57](../../interface/application.js#L11149) — Supplied to `user.accessDetails.roles.map` at L11149. · Owner: renderRoleMemberships@11148
- [roleCatalogue.map argument 1 · 11150:288](../../interface/application.js#L11150) — Supplied to `roleCatalogue.map` at L11150. · Owner: renderRoleMemberships@11148
- [renderRoleCatalogue · 11154:3](../../interface/application.js#L11154) · Owner: IIFE@9501 · Called from L11315
- [roleCatalogue.map argument 1 · 11155:342](../../interface/application.js#L11155) — Supplied to `roleCatalogue.map` at L11155. · Owner: renderRoleCatalogue@11154
- [roleSections.map argument 1 · 11156:368](../../interface/application.js#L11156) — Supplied to `roleSections.map` at L11156. · Owner: roleCatalogue.map argument 1@11155
- [openRoleLayer · 11159:3](../../interface/application.js#L11159) · Owner: IIFE@9501 · Called from L11207,11215,11359,11469
- [\[...host.children,document.getElementById('sidebar'),document.querySelector('.topbar')\].filter(…).map argument 1 · 11162:128](../../interface/application.js#L11162) — Supplied to `[...host.children,document.getElementById('sidebar'),document.querySelector('.topbar')].filter(…).map` at L11162. · Owner: openRoleLayer@11159
- [previous.forEach argument 1 · 11163:22](../../interface/application.js#L11163) — Supplied to `previous.forEach` at L11163. · Owner: openRoleLayer@11159
- [closeRoleLayer · 11170:3](../../interface/application.js#L11170) · Owner: IIFE@9501 · Called from L11233,11249,11267,11382,11516
- [state.previous.forEach argument 1 · 11172:49](../../interface/application.js#L11172) — Supplied to `state.previous.forEach` at L11172. · Owner: closeRoleLayer@11170
- [renderRoleDefinition · 11176:3](../../interface/application.js#L11176) · Owner: IIFE@9501 · Called from L11183
- [roleSections.map argument 1 · 11178:99](../../interface/application.js#L11178) — Supplied to `roleSections.map` at L11178. · Owner: renderRoleDefinition@11176
- [renderRoleImpact · 11180:3](../../interface/application.js#L11180) · Owner: IIFE@9501 · Called from L11207,11245
- [preview.users.map argument 1 · 11184:62](../../interface/application.js#L11184) — Supplied to `preview.users.map` at L11184. · Owner: renderRoleImpact@11180
- [access · 11185:20](../../interface/application.js#L11185) · Owner: preview.users.map argument 1@11184 · Called from L11189 · Other refs interface/screens/device-details.html:211; interface/screens/settings.html:121,128; interface/screens/dashboard.html:106; interface/screens/shared.html:37,38,165,168; interface/screens/audit-trail.html:46,49; interface/screens/users.html:1,3,5,7,9,17,19,42,46,48; interface/screens/my-account.html:42,71,75,79,82,84,121
- [roleSections.map argument 1 · 11185:44](../../interface/application.js#L11185) — Supplied to `roleSections.map` at L11185. · Owner: access@11185
- [state · 11189:19](../../interface/application.js#L11189) · Owner: preview.users.map argument 1@11184 · Called from L11190 · Other refs interface/screens/racks.html:106; interface/screens/users.html:32
- [details.roles.map argument 1 · 11189:70](../../interface/application.js#L11189) — Supplied to `details.roles.map` at L11189. · Owner: state@11189
- [Object.entries(…).map argument 1 · 11190:251](../../interface/application.js#L11190) — Supplied to `Object.entries(…).map` at L11190. · Owner: preview.users.map argument 1@11184
- [requestRoleChange · 11194:3](../../interface/application.js#L11194) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11206,11241
- [roleNotificationMessage · 11201:3](../../interface/application.js#L11201) · Owner: IIFE@9501 · Called from L11251
- [previewRoleAction · 11205:3](../../interface/application.js#L11205) · Owner: IIFE@9501 · Called from L11227,11236,11260,11782
- [openRoleEditor · 11210:3](../../interface/application.js#L11210) · Owner: IIFE@9501 · Called from L11234
- [roleCatalogue.find argument 1 · 11211:35](../../interface/application.js#L11211) — Supplied to `roleCatalogue.find` at L11211. · Owner: openRoleEditor@11210
- [roleSections.map argument 1 · 11214:587](../../interface/application.js#L11214) — Supplied to `roleSections.map` at L11214. · Owner: openRoleEditor@11210
- [\[\['','No Access'\],\['read','Read'\],\['edit','Edit'\]\].map argument 1 · 11214:889](../../interface/application.js#L11214) — Supplied to `[['','No Access'],['read','Read'],['edit','Edit']].map` at L11214. · Owner: roleSections.map argument 1@11214
- [document.addEventListener argument 2 · 11219:38](../../interface/application.js#L11219) — Supplied to `document.addEventListener` at [11219](../../interface/application.js#L11219) for `submit`. · Owner: IIFE@9501
- [roleSections.forEach argument 1 · 11223:26](../../interface/application.js#L11223) — Supplied to `roleSections.forEach` at L11223. · Owner: document.addEventListener argument 2@11219
- [previewRoleAction(…).catch argument 1 · 11227:42](../../interface/application.js#L11227) — Supplied to `previewRoleAction(…).catch` at L11227. · Owner: document.addEventListener argument 2@11219
- [document.addEventListener argument 2 · 11229:37](../../interface/application.js#L11229) — Supplied to `document.addEventListener` at [11229](../../interface/application.js#L11229) for `click`. · Owner: IIFE@9501
- [previewRoleAction(…).catch argument 1 · 11236:95](../../interface/application.js#L11236) — Supplied to `previewRoleAction(…).catch` at L11236. · Owner: document.addEventListener argument 2@11229
- [requestRoleChange(…).then argument 1 · 11241:90](../../interface/application.js#L11241) — Supplied to `requestRoleChange(…).then` at L11241. · Owner: document.addEventListener argument 2@11229
- [requestRoleChange(…).then(…).catch argument 1 · 11253:16](../../interface/application.js#L11253) — Supplied to `requestRoleChange(…).then(…).catch` at L11241. · Owner: document.addEventListener argument 2@11229
- [document.addEventListener argument 2 · 11256:38](../../interface/application.js#L11256) — Supplied to `document.addEventListener` at [11256](../../interface/application.js#L11256) for `change`. · Owner: IIFE@9501
- [previewRoleAction(…).catch argument 1 · 11260:42](../../interface/application.js#L11260) — Supplied to `previewRoleAction(…).catch` at L11260. · Owner: document.addEventListener argument 2@11256
- [document.addEventListener argument 2 · 11262:39](../../interface/application.js#L11262) — Supplied to `document.addEventListener` at [11262](../../interface/application.js#L11262) for `keydown`. · Owner: IIFE@9501
- [\[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),\[tabin.filter argument 1 · 11271:139](../../interface/application.js#L11271) — Supplied to `[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabin.filter` at L11271. · Owner: document.addEventListener argument 2@11262
- [nextRenderUsers · 11277:21](../../interface/application.js#L11277) — Builds template markup using `"users/overview-summary"`, `"users/read-access-guide"`, `"users/edit-access-guide"`. · Owner: IIFE@9501 · No resolved direct caller
- [users.filter argument 1 · 11282:52](../../interface/application.js#L11282) — Supplied to `users.filter` at L11282. · Owner: nextRenderUsers@11277
- [users.filter argument 1 · 11283:33](../../interface/application.js#L11283) — Supplied to `users.filter` at L11283. · Owner: nextRenderUsers@11277
- [users.filter argument 1 · 11283:75](../../interface/application.js#L11283) — Supplied to `users.filter` at L11283. · Owner: nextRenderUsers@11277
- [stat · 11290:18](../../interface/application.js#L11290) — Builds template markup using `'users/icon-'+icon`. · Owner: nextRenderUsers@11277 · No resolved direct caller · Other refs interface/screens/dashboard.html:80,87,209,214; interface/screens/racks.html:16; interface/screens/audit-trail.html:10,11,12,13; interface/screens/ipam.html:35; interface/screens/service-desk.html:34,35,36,37
- [bars · 11293:18](../../interface/application.js#L11293) · Owner: nextRenderUsers@11277 · Called from L11302,11306
- [items.map argument 1 · 11293:37](../../interface/application.js#L11293) — Supplied to `items.map` at L11293. · Owner: bars@11293
- [renderUserWorkspace · 11317:3](../../interface/application.js#L11317) — Builds template markup using `"users/source-profile"`, `"users/source-user-meta"`, `"users/source-account-status-control"`, `'users/source-account-control'`, `"users/account-management-dialog"`, `"users/access-summary"`, `"users/source-delete-control"`. · Owner: IIFE@9501 · Called from L11432
- [roleSections.map argument 1 · 11319:49](../../interface/application.js#L11319) — Supplied to `roleSections.map` at L11319. · Owner: renderUserWorkspace@11317
- [\[\[null,'Inherit'\],\['deny','No Access'\],\['read','Read'\],\['edit','Edit'\]\].map argument 1 · 11322:237](../../interface/application.js#L11322) — Supplied to `[[null,'Inherit'],['deny','No Access'],['read','Read'],['edit','Edit']].map` at L11322. · Owner: roleSections.map argument 1@11319
- [operation · 11324:23](../../interface/application.js#L11324) · Owner: renderUserWorkspace@11317 · Called from L11338,11349,11353,11355 · Other refs interface/screens/settings.html:122; interface/screens/migration.html:7; interface/screens/device-management.html:286; interface/screens/racks.html:213,228; interface/screens/ipam.html:319,479
- [statusBadge · 11328:25](../../interface/application.js#L11328) · Owner: renderUserWorkspace@11317 · Called from L11329,11346
- [\['firstName','lastName','displayName','email'\].map argument 1 · 11331:142](../../interface/application.js#L11331) — Supplied to `['firstName','lastName','displayName','email'].map` at L11331. · Owner: renderUserWorkspace@11317
- [openStaffPasswordReset · 11357:3](../../interface/application.js#L11357) — Builds template markup using `'users/password-reset-form'`. · Owner: IIFE@9501 · Called from L11809
- [clearFeedback · 11365:5](../../interface/application.js#L11365) · Owner: openStaffPasswordReset@11357 · Called from L11370
- [form.addEventListener argument 2 · 11367:36](../../interface/application.js#L11367) — Supplied to `form.addEventListener` at [11367](../../interface/application.js#L11367) for `submit`. · Owner: openStaffPasswordReset@11357
- [buttons.forEach argument 1 · 11375:61](../../interface/application.js#L11375) — Supplied to `buttons.forEach` at L11375. · Owner: form.addEventListener argument 2@11367
- [buttons.forEach argument 1 · 11396:59](../../interface/application.js#L11396) — Supplied to `buttons.forEach` at L11396. · Owner: form.addEventListener argument 2@11367
- [selectAccountTab · 11401:3](../../interface/application.js#L11401) · Owner: IIFE@9501 · Called from L11415,11421,11441,11480,11493
- [layer.querySelectorAll(…).forEach argument 1 · 11405:58](../../interface/application.js#L11405) — Supplied to `layer.querySelectorAll(…).forEach` at L11405. · Owner: selectAccountTab@11401
- [document.addEventListener argument 2 · 11413:37](../../interface/application.js#L11413) — Supplied to `document.addEventListener` at [11413](../../interface/application.js#L11413) for `click`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11417:39](../../interface/application.js#L11417) — Supplied to `document.addEventListener` at [11417](../../interface/application.js#L11417) for `keydown`. · Owner: IIFE@9501
- [updateUserWorkspace · 11423:3](../../interface/application.js#L11423) · Owner: IIFE@9501 · Called from L11384,11459,11554
- [users.find argument 1 · 11426:27](../../interface/application.js#L11426) — Supplied to `users.find` at L11426. · Owner: updateUserWorkspace@11423
- [openUserWorkspace · 11445:3](../../interface/application.js#L11445) · Owner: IIFE@9501 · Called from L12048
- [users.some argument 1 · 11447:20](../../interface/application.js#L11447) — Supplied to `users.some` at L11447. · Owner: openUserWorkspace@11445
- [\[...host.children,document.getElementById('sidebar'),document.querySelector('.topbar')\].filter(…).map argument 1 · 11455:28](../../interface/application.js#L11455) — Supplied to `[...host.children,document.getElementById('sidebar'),document.querySelector('.topbar')].filter(…).map` at L11454. · Owner: openUserWorkspace@11445
- [background.forEach argument 1 · 11457:24](../../interface/application.js#L11457) — Supplied to `background.forEach` at L11457. · Owner: openUserWorkspace@11445
- [userProfileChanged · 11461:3](../../interface/application.js#L11461) · Owner: IIFE@9501 · Called from L11468,11477
- [\[...new FormData(form)\].some argument 1 · 11464:41](../../interface/application.js#L11464) — Supplied to `[...new FormData(form)].some` at L11464. · Owner: userProfileChanged@11461
- [requestUserWorkspaceClose · 11466:3](../../interface/application.js#L11466) · Owner: IIFE@9501 · Called from L11539,11546
- [saveUserWorkspace · 11474:3](../../interface/application.js#L11474) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11540,11774
- [\[...editor.layer.querySelectorAll('button,input,select')\].map argument 1 · 11487:82](../../interface/application.js#L11487) — Supplied to `[...editor.layer.querySelectorAll('button,input,select')].map` at L11487. · Owner: saveUserWorkspace@11474
- [controls.forEach argument 1 · 11488:22](../../interface/application.js#L11488) — Supplied to `controls.forEach` at L11488. · Owner: saveUserWorkspace@11474
- [controls.forEach argument 1 · 11499:24](../../interface/application.js#L11499) — Supplied to `controls.forEach` at L11499. · Owner: saveUserWorkspace@11474
- [closeUserWorkspace · 11514:3](../../interface/application.js#L11514) · Owner: IIFE@9501 · Called from L10087,11427,11468,11477,11511,11541
- [background.forEach argument 1 · 11520:24](../../interface/application.js#L11520) — Supplied to `background.forEach` at L11520. · Owner: closeUserWorkspace@11514
- [\[...document.querySelectorAll('\[data-staff-action="manage-login"\],\[data-staff-action="staff-create-l.find argument 1 · 11525:13](../../interface/application.js#L11525) — Supplied to `[...document.querySelectorAll('[data-staff-action="manage-login"],[data-staff-action="staff-create-l.find` at L11524. · Owner: closeUserWorkspace@11514
- [openStaffAdministration · 11528:3](../../interface/application.js#L11528) · Owner: IIFE@9501 · Called from L11542,11543
- [document.addEventListener argument 2 · 11533:37](../../interface/application.js#L11533) — Supplied to `document.addEventListener` at [11533](../../interface/application.js#L11533) for `click`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11545:39](../../interface/application.js#L11545) — Supplied to `document.addEventListener` at [11545](../../interface/application.js#L11545) for `keydown`. · Owner: IIFE@9501
- [loadCentralUsers · 11549:3](../../interface/application.js#L11549) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L10568,11250,11509,11559,12044,12048,12082
- [changeCentralUser · 11556:3](../../interface/application.js#L11556) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11812
- [importPanel · 11569:3](../../interface/application.js#L11569) · Owner: IIFE@9501 · Called from L11593,11618
- [cancelImport · 11573:3](../../interface/application.js#L11573) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11579,11623,11642
- [postInventory(…).catch argument 1 · 11577:66](../../interface/application.js#L11577) — Supplied to `postInventory(…).catch` at L11577. · Owner: cancelImport@11573
- [nextImportModalClosed · 11579:25](../../interface/application.js#L11579) · Owner: IIFE@9501 · No resolved direct caller
- [showImportReview · 11580:3](../../interface/application.js#L11580) — Builds template markup using `"migration/rows-1"`, `"migration/show-import-review-1"`, `"migration/inventory-preview-table"`, `"migration/legacy-mounting-approval"`, `"migration/inventory-replacement-approval"`, `"migration/review-actions"`. · Owner: IIFE@9501 · Called from L11637,11668
- [chooseImportFile · 11620:3](../../interface/application.js#L11620) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11686
- [actOnImport · 11641:3](../../interface/application.js#L11641) — Coordinates the request calls and response handling listed below. · Owner: IIFE@9501 · Called from L11793
- [selectors.map argument 1 · 11647:35](../../interface/application.js#L11647) — Supplied to `selectors.map` at L11647. · Owner: actOnImport@11641
- [choices.some argument 1 · 11648:24](../../interface/application.js#L11648) — Supplied to `choices.some` at L11648. · Owner: actOnImport@11641
- [document.getElementById(…).addEventListener argument 2 · 11682:68](../../interface/application.js#L11682) — Supplied to `document.getElementById(…).addEventListener` at [11682](../../interface/application.js#L11682) for `change`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11689:38](../../interface/application.js#L11689) — Supplied to `document.addEventListener` at [11689](../../interface/application.js#L11689) for `submit`. · Owner: IIFE@9501
- [Array.from(…).find argument 1 · 11694:49](../../interface/application.js#L11694) — Supplied to `Array.from(…).find` at L11694. · Owner: document.addEventListener argument 2@11689
- [IIFE · 11698:11](../../interface/application.js#L11698) — Supplied to `<immediately invoked function>` at L11698. · Owner: document.addEventListener argument 2@11689
- [&lt;immediately invoked function&gt;(…).catch argument 1 · 11735:16](../../interface/application.js#L11735) — Supplied to `<immediately invoked function>(…).catch` at L11698. · Owner: document.addEventListener argument 2@11689
- [&lt;immediately invoked function&gt;(…).catch(…).finally argument 1 · 11739:16](../../interface/application.js#L11739) — Supplied to `<immediately invoked function>(…).catch(…).finally` at L11698. · Owner: document.addEventListener argument 2@11689
- [document.addEventListener argument 2 · 11741:38](../../interface/application.js#L11741) — Supplied to `document.addEventListener` at [11741](../../interface/application.js#L11741) for `change`. · Owner: IIFE@9501
- [IIFE · 11747:11](../../interface/application.js#L11747) — Supplied to `<immediately invoked function>` at L11747. · Owner: document.addEventListener argument 2@11741
- [response.json(…).catch argument 1 · 11754:49](../../interface/application.js#L11754) — Supplied to `response.json(…).catch` at L11754. · Owner: IIFE@11747
- [&lt;immediately invoked function&gt;(…).catch argument 1 · 11760:16](../../interface/application.js#L11760) — Supplied to `<immediately invoked function>(…).catch` at L11747. · Owner: document.addEventListener argument 2@11741
- [document.addEventListener argument 2 · 11762:37](../../interface/application.js#L11762) — Supplied to `document.addEventListener` at [11762](../../interface/application.js#L11762) for `click`. · Owner: IIFE@9501
- [postInventory(…).then argument 1 · 11765:47](../../interface/application.js#L11765) — Supplied to `postInventory(…).then` at L11765. · Owner: document.addEventListener argument 2@11762
- [postInventory(…).then(…).catch argument 1 · 11769:14](../../interface/application.js#L11769) — Supplied to `postInventory(…).then(…).catch` at L11765. · Owner: document.addEventListener argument 2@11762
- [document.addEventListener argument 2 · 11771:38](../../interface/application.js#L11771) — Supplied to `document.addEventListener` at [11771](../../interface/application.js#L11771) for `submit`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11776:38](../../interface/application.js#L11776) — Supplied to `document.addEventListener` at [11776](../../interface/application.js#L11776) for `change`. · Owner: IIFE@9501
- [users.find argument 1 · 11779:27](../../interface/application.js#L11779) — Supplied to `users.find` at L11779. · Owner: document.addEventListener argument 2@11776
- [previewRoleAction(…).catch argument 1 · 11782:42](../../interface/application.js#L11782) — Supplied to `previewRoleAction(…).catch` at L11782. · Owner: document.addEventListener argument 2@11776
- [document.addEventListener argument 2 · 11784:37](../../interface/application.js#L11784) — Supplied to `document.addEventListener` at [11784](../../interface/application.js#L11784) for `click`. · Owner: IIFE@9501
- [users||\[\].find argument 1 · 11797:33](../../interface/application.js#L11797) — Supplied to `users&#124;&#124;[].find` at L11797. · Owner: document.addEventListener argument 2@11784
- [changeCentralUser(…).catch argument 1 · 11812:48](../../interface/application.js#L11812) — Supplied to `changeCentralUser(…).catch` at L11812. · Owner: document.addEventListener argument 2@11784
- [canSubmitLifecycleSettings · 11815:3](../../interface/application.js#L11815) · Owner: IIFE@9501 · Called from L9779,11855,11962,11980
- [canSubmitPasswordReset · 11818:3](../../interface/application.js#L11818) · Owner: IIFE@9501 · Called from L11962,11980
- [openLifecycleSettings · 11821:3](../../interface/application.js#L11821) — Builds template markup using `'settings/lifecycle-settings'`. · Owner: IIFE@9501 · Called from L11892
- [overview.forEach argument 1 · 11829:22](../../interface/application.js#L11829) — Supplied to `overview.forEach` at L11829. · Owner: openLifecycleSettings@11821
- [config.types.map argument 1 · 11831:67](../../interface/application.js#L11831) — Supplied to `config.types.map` at L11831. · Owner: openLifecycleSettings@11821
- [close · 11840:17](../../interface/application.js#L11840) · Owner: openLifecycleSettings@11821 · Called from L11850,11868 · Other refs interface/screens/device-details.html:12,25,54,133,224; interface/screens/settings.html:1,315,334; interface/screens/dashboard.html:260; interface/screens/device-management.html:4,32,43,69,80,109,114,138,191,213,220,223,228,233,237,245,248; interface/screens/devices.html:188,226; interface/screens/racks.html:14,233,259,275,285,299,305; interface/screens/shared.html:122,133,141,152,159,161,169; interface/screens/audit-trail.html:58; interface/screens/ipam.html:315,347,356,372,436,461,468,483,488,489; interface/screens/users.html:48; interface/screens/service-desk.html:149
- [overview.forEach argument 1 · 11842:24](../../interface/application.js#L11842) — Supplied to `overview.forEach` at L11842. · Owner: close@11840
- [leaveLifecycleSettings · 11846:28](../../interface/application.js#L11846) · Owner: openLifecycleSettings@11821 · No resolved direct caller
- [form.addEventListener argument 2 · 11853:36](../../interface/application.js#L11853) — Supplied to `form.addEventListener` at [11853](../../interface/application.js#L11853) for `submit`. · Owner: openLifecycleSettings@11821
- [\[...form.querySelectorAll('\[data-type-name\]')\].map argument 1 · 11859:66](../../interface/application.js#L11859) — Supplied to `[...form.querySelectorAll('[data-type-name]')].map` at L11859. · Owner: form.addEventListener argument 2@11853
- [refreshCentralInventory(…).catch argument 1 · 11869:51](../../interface/application.js#L11869) — Supplied to `refreshCentralInventory(…).catch` at L11869. · Owner: form.addEventListener argument 2@11853
- [document.addEventListener argument 2 · 11879:39](../../interface/application.js#L11879) — Supplied to `document.addEventListener` at [11879](../../interface/application.js#L11879) for `keydown`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11887:37](../../interface/application.js#L11887) — Supplied to `document.addEventListener` at [11887](../../interface/application.js#L11887) for `click`. · Owner: IIFE@9501
- [openLifecycleSettings(…).catch argument 1 · 11892:48](../../interface/application.js#L11892) — Supplied to `openLifecycleSettings(…).catch` at L11892. · Owner: document.addEventListener argument 2@11887
- [navigator.clipboard.writeText(…).then argument 1 · 11904:15](../../interface/application.js#L11904) — Supplied to `navigator.clipboard.writeText(…).then` at L11903. · Owner: document.addEventListener argument 2@11887
- [navigator.clipboard.writeText(…).then(…).catch argument 1 · 11905:16](../../interface/application.js#L11905) — Supplied to `navigator.clipboard.writeText(…).then(…).catch` at L11903. · Owner: document.addEventListener argument 2@11887
- [document.addEventListener argument 2 · 11913:38](../../interface/application.js#L11913) — Supplied to `document.addEventListener` at [11913](../../interface/application.js#L11913) for `change`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11920:38](../../interface/application.js#L11920) — Supplied to `document.addEventListener` at [11920](../../interface/application.js#L11920) for `submit`. · Owner: IIFE@9501
- [IIFE · 11926:11](../../interface/application.js#L11926) — Supplied to `<immediately invoked function>` at L11926. · Owner: document.addEventListener argument 2@11920
- [&lt;immediately invoked function&gt;(…).catch argument 1 · 11952:16](../../interface/application.js#L11952) — Supplied to `<immediately invoked function>(…).catch` at L11926. · Owner: document.addEventListener argument 2@11920
- [document.addEventListener argument 2 · 11957:38](../../interface/application.js#L11957) — Supplied to `document.addEventListener` at [11957](../../interface/application.js#L11957) for `click`. · Owner: IIFE@9501
- [document.addEventListener argument 2 · 11978:38](../../interface/application.js#L11978) — Supplied to `document.addEventListener` at [11978](../../interface/application.js#L11978) for `submit`. · Owner: IIFE@9501
- [canRead · 12018:30](../../interface/application.js#L12018) · Owner: IIFE@9501 · No resolved direct caller
- [canEdit · 12018:72](../../interface/application.js#L12018) · Owner: IIFE@9501 · No resolved direct caller
- [canUseEmployee · 12019:22](../../interface/application.js#L12019) · Owner: IIFE@9501 · No resolved direct caller
- [closeModal · 12020:50](../../interface/application.js#L12020) · Owner: IIFE@9501 · No resolved direct caller · Other refs L10098,10100,10153,10594,11642,11671,12020,12036,12054,12061,12062,12063,12064,12078; interface/screens/migration.html:14
- [notify · 12021:14](../../interface/application.js#L12021) · Owner: IIFE@9501 · No resolved direct caller
- [restoreDevice · 12022:21](../../interface/application.js#L12022) · Owner: IIFE@9501 · No resolved direct caller
- [equipmentChanged · 12032:24](../../interface/application.js#L12032) · Owner: IIFE@9501 · No resolved direct caller
- [canRead · 12033:30](../../interface/application.js#L12033) · Owner: IIFE@9501 · No resolved direct caller
- [canEdit · 12033:92](../../interface/application.js#L12033) · Owner: IIFE@9501 · No resolved direct caller
- [canReadAssociations · 12034:27](../../interface/application.js#L12034) · Owner: IIFE@9501 · No resolved direct caller
- [canIssueStock · 12035:21](../../interface/application.js#L12035) · Owner: IIFE@9501 · No resolved direct caller
- [openModal · 12036:17](../../interface/application.js#L12036) · Owner: IIFE@9501 · No resolved direct caller · Other refs L11570,12036,12053,12063
- [closeModal · 12036:50](../../interface/application.js#L12036) · Owner: IIFE@9501 · No resolved direct caller · Other refs L10098,10100,10153,10594,11642,11671,12020,12036,12054,12061,12062,12063,12064,12078; interface/screens/migration.html:14
- [viewDevice · 12037:18](../../interface/application.js#L12037) · Owner: IIFE@9501 · No resolved direct caller
- [selectAssignedTab · 12037:65](../../interface/application.js#L12037) · Owner: IIFE@9501 · No resolved direct caller
- [redraw · 12038:14](../../interface/application.js#L12038) · Owner: IIFE@9501 · No resolved direct caller
- [notify · 12038:41](../../interface/application.js#L12038) · Owner: IIFE@9501 · No resolved direct caller
- [isActive · 12041:16](../../interface/application.js#L12041) · Owner: IIFE@9501 · No resolved direct caller
- [canReadDevices · 12042:22](../../interface/application.js#L12042) · Owner: IIFE@9501 · No resolved direct caller
- [canReadAssets · 12042:62](../../interface/application.js#L12042) · Owner: IIFE@9501 · No resolved direct caller
- [canEditAssets · 12042:107](../../interface/application.js#L12042) · Owner: IIFE@9501 · No resolved direct caller
- [canReadHistory · 12043:22](../../interface/application.js#L12043) · Owner: IIFE@9501 · No resolved direct caller
- [openStaff · 12043:61](../../interface/application.js#L12043) · Owner: IIFE@9501 · No resolved direct caller
- [accountList · 12044:19](../../interface/application.js#L12044) · Owner: IIFE@9501 · No resolved direct caller
- [reloadAccounts · 12044:64](../../interface/application.js#L12044) · Owner: IIFE@9501 · No resolved direct caller
- [redraw · 12045:14](../../interface/application.js#L12045) · Owner: IIFE@9501 · No resolved direct caller
- [notify · 12045:41](../../interface/application.js#L12045) · Owner: IIFE@9501 · No resolved direct caller
- [manageLogin · 12046:19](../../interface/application.js#L12046) · Owner: IIFE@9501 · No resolved direct caller
- [loadCentralUsers(…).then argument 1 · 12048:38](../../interface/application.js#L12048) — Supplied to `loadCentralUsers(…).then` at L12048. · Owner: manageLogin@12046
- [loadCentralUsers(…).then(…).catch argument 1 · 12048:86](../../interface/application.js#L12048) — Supplied to `loadCentralUsers(…).then(…).catch` at L12048. · Owner: manageLogin@12046
- [canEdit · 12052:30](../../interface/application.js#L12052) · Owner: IIFE@9501 · No resolved direct caller
- [openModal · 12053:61](../../interface/application.js#L12053) · Owner: IIFE@9501 · No resolved direct caller · Other refs L11570,12036,12053,12063
- [closeModal · 12054:18](../../interface/application.js#L12054) · Owner: IIFE@9501 · No resolved direct caller · Other refs L10098,10100,10153,10594,11642,11671,12020,12036,12054,12061,12062,12063,12064,12078; interface/screens/migration.html:14
- [navigate · 12055:16](../../interface/application.js#L12055) · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/devices.html:173,177
- [redraw · 12056:14](../../interface/application.js#L12056) · Owner: IIFE@9501 · No resolved direct caller
- [notify · 12057:14](../../interface/application.js#L12057) · Owner: IIFE@9501 · No resolved direct caller
- [equipmentChanged · 12059:59](../../interface/application.js#L12059) · Owner: IIFE@9501 · No resolved direct caller
- [canRead · 12059:134](../../interface/application.js#L12059) · Owner: IIFE@9501 · No resolved direct caller
- [canEdit · 12060:15](../../interface/application.js#L12060) · Owner: IIFE@9501 · No resolved direct caller
- [suppliersEnabled · 12060:67](../../interface/application.js#L12060) · Owner: IIFE@9501 · No resolved direct caller
- [canEditDevices · 12060:103](../../interface/application.js#L12060) · Owner: IIFE@9501 · No resolved direct caller
- [navigate · 12061:16](../../interface/application.js#L12061) · Owner: IIFE@9501 · No resolved direct caller · Other refs interface/screens/devices.html:173,177
- [viewDevice · 12061:74](../../interface/application.js#L12061) · Owner: IIFE@9501 · No resolved direct caller
- [viewAssociations · 12062:24](../../interface/application.js#L12062) · Owner: IIFE@9501 · No resolved direct caller
- [openModal · 12063:17](../../interface/application.js#L12063) · Owner: IIFE@9501 · No resolved direct caller · Other refs L11570,12036,12053,12063
- [viewAssigned · 12063:52](../../interface/application.js#L12063) · Owner: IIFE@9501 · No resolved direct caller
- [cancelHandover · 12064:22](../../interface/application.js#L12064) · Owner: IIFE@9501 · No resolved direct caller
- [closeModal argument 2 · 12064:55](../../interface/application.js#L12064) — Supplied to `closeModal` at [12064](../../interface/application.js#L12064) for `False`. · Owner: cancelHandover@12064
- [rememberStockForm · 12065:25](../../interface/application.js#L12065) · Owner: IIFE@9501 · No resolved direct caller
- [cancelStockForm · 12072:23](../../interface/application.js#L12072) · Owner: IIFE@9501 · No resolved direct caller
- [registerDevice · 12078:22](../../interface/application.js#L12078) · Owner: IIFE@9501 · No resolved direct caller
- [redraw · 12079:14](../../interface/application.js#L12079) · Owner: IIFE@9501 · No resolved direct caller
- [notify · 12079:72](../../interface/application.js#L12079) · Owner: IIFE@9501 · No resolved direct caller
- [document.querySelectorAll(…).forEach argument 1 · 12087:132](../../interface/application.js#L12087) — Supplied to `document.querySelectorAll(…).forEach` at L12087. · Owner: IIFE@9501

## interface/email-templates.js

- [IIFE · 2:33](../../interface/email-templates.js#L2) — Supplied to `<immediately invoked function>` at L2.
- [requestEmailSettings · 10:5](../../interface/email-templates.js#L10) — Coordinates the request calls and response handling listed below. · Owner: IIFE@2 · Called from L306,332,357,396,451,611
- [emailElement · 24:5](../../interface/email-templates.js#L24) · Owner: IIFE@2 · Called from L54,173,176,180,181,182,252,253,254,255,256,258
- [setEmailFeedback · 31:5](../../interface/email-templates.js#L31) · Owner: IIFE@2 · Called from L219,238,240,285,286,313,316,336,344,376,382,394,399,401,420,430,433,459,463,494,548,590,608,614,616
- [renderEmailPreview · 37:5](../../interface/email-templates.js#L37) · Owner: IIFE@2 · Called from L312,334
- [readCompanyLogo · 59:5](../../interface/email-templates.js#L59) · Owner: IIFE@2 · Called from L427
- [callback · 60:28](../../interface/email-templates.js#L60) · Owner: readCompanyLogo@59 · No resolved direct caller
- [reader.onerror · 62:30](../../interface/email-templates.js#L62) · Owner: callback@60 · No resolved direct caller · Other refs interface/service-desk.js:1333; interface/loader.js:100,104,108,112,116,120,124,128,143; interface/application.js:8527
- [reader.onload · 63:29](../../interface/email-templates.js#L63) · Owner: callback@60 · No resolved direct caller · Other refs interface/service-desk.js:1332; interface/loader.js:101,105,109,113,117,121,125,129; interface/application.js:2108,8453,9498
- [mountEmailEditor · 79:5](../../interface/email-templates.js#L79) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · Called from L613
- [find · 80:22](../../interface/email-templates.js#L80) · Owner: mountEmailEditor@79 · Called from L81,89,530,288 · Other refs interface/screens/settings.html:40
- [byId · 81:22](../../interface/email-templates.js#L81) · Owner: mountEmailEditor@79 · Called from L82,83,84,85,86,87,88,90,91,92,93,94,95,96,97,98,99,100,540,555,556,596,144,149,161,165,166,170,245,246,267,280,281,282,301,302,311,312,334,390,478,479,494,548
- [settings.templates.map argument 1 · 101:58](../../interface/email-templates.js#L101) — Supplied to `settings.templates.map` at L101. · Owner: mountEmailEditor@79
- [currentWording · 119:9](../../interface/email-templates.js#L119) · Owner: mountEmailEditor@79 · Called from L277,299,350,358,397
- [templateEdited · 123:9](../../interface/email-templates.js#L123) · Owner: mountEmailEditor@79 · Called from L139,143,272
- [readBrandingFields · 127:9](../../interface/email-templates.js#L127) · Owner: mountEmailEditor@79 · Called from L133,326,445,454
- [Object.entries(…).map argument 1 · 128:74](../../interface/email-templates.js#L128) — Supplied to `Object.entries(…).map` at L128. · Owner: readBrandingFields@127
- [brandingEdited · 131:9](../../interface/email-templates.js#L131) · Owner: mountEmailEditor@79 · Called from L139
- [Object.entries(…).some argument 1 · 133:59](../../interface/email-templates.js#L133) — Supplied to `Object.entries(…).some` at L133. · Owner: brandingEdited@131
- [canLeaveEmailEditor · 136:9](../../interface/email-templates.js#L136) · Owner: mountEmailEditor@79 · No resolved direct caller
- [syncTemplateStatus · 142:9](../../interface/email-templates.js#L142) · Owner: mountEmailEditor@79 · Called from L290,342,355,385,393,404
- [syncBrandingControls · 159:9](../../interface/email-templates.js#L159) · Owner: mountEmailEditor@79 · Called from L412,425,437,449,466,579,589
- [renderTemplateChoices · 169:9](../../interface/email-templates.js#L169) — Connects browser interaction callbacks and their local state. · Owner: mountEmailEditor@79 · Called from L287,374
- [button.addEventListener argument 2 · 183:54](../../interface/email-templates.js#L183) — Supplied to `button.addEventListener` at [183](../../interface/email-templates.js#L183) for `click`. · Owner: renderTemplateChoices@169
- [rememberEmailCaret · 189:9](../../interface/email-templates.js#L189) · Owner: mountEmailEditor@79 · Called from L230,511,536
- [restoreEmailCaret · 201:9](../../interface/email-templates.js#L201) · Owner: mountEmailEditor@79 · Called from L224,498,533
- [insertEmailToken · 214:9](../../interface/email-templates.js#L214) · Owner: mountEmailEditor@79 · Called from L542
- [copyEmailToken · 235:9](../../interface/email-templates.js#L235) · Owner: mountEmailEditor@79 · No resolved direct caller
- [renderEmailVariables · 244:9](../../interface/email-templates.js#L244) — Connects browser interaction callbacks and their local state. · Owner: mountEmailEditor@79 · Called from L289
- [button.addEventListener argument 2 · 261:54](../../interface/email-templates.js#L261) — Supplied to `button.addEventListener` at [261](../../interface/email-templates.js#L261) for `click`. · Owner: renderEmailVariables@244
- [chooseEmailTemplate · 270:9](../../interface/email-templates.js#L270) · Owner: mountEmailEditor@79 · Called from L183,595
- [updateEmailPreview · 294:9](../../interface/email-templates.js#L294) · Owner: mountEmailEditor@79 · Called from L291,343,375,461
- [setTimeout argument 1 · 303:39](../../interface/email-templates.js#L303) — Supplied to `setTimeout` at L303. · Owner: updateEmailPreview@294
- [updateBrandingPreview · 321:9](../../interface/email-templates.js#L321) · Owner: mountEmailEditor@79 · Called from L431,460,480,580,591
- [setTimeout argument 1 · 329:40](../../interface/email-templates.js#L329) — Supplied to `setTimeout` at L329. · Owner: updateBrandingPreview@321
- [editEmailWording · 341:9](../../interface/email-templates.js#L341) · Owner: mountEmailEditor@79 · Called from L232,512,537
- [changeEmailTemplate · 347:9](../../interface/email-templates.js#L347) · Owner: mountEmailEditor@79 · Called from L563,564,565
- [sendTemplateTest · 389:9](../../interface/email-templates.js#L389) · Owner: mountEmailEditor@79 · Called from L566
- [applySavedBranding · 408:9](../../interface/email-templates.js#L408) · Owner: mountEmailEditor@79 · Called from L455,594
- [chooseCompanyLogo · 415:9](../../interface/email-templates.js#L415) · Owner: mountEmailEditor@79 · Called from L583
- [saveCompanyBranding · 442:9](../../interface/email-templates.js#L442) · Owner: mountEmailEditor@79 · Called from L593
- [Object.entries(…).every argument 1 · 454:64](../../interface/email-templates.js#L454) — Supplied to `Object.entries(…).every` at L454. · Owner: saveCompanyBranding@442
- [showEmailSettingsTab · 470:9](../../interface/email-templates.js#L470) · Owner: mountEmailEditor@79 · Called from L568,574
- [insertEmailLink · 483:9](../../interface/email-templates.js#L483) · Owner: mountEmailEditor@79 · Called from L560
- [selected.variables.some argument 1 · 485:89](../../interface/email-templates.js#L485) — Supplied to `selected.variables.some` at L485. · Owner: insertEmailLink@483
- [editor.addEventListener argument 2 · 522:42](../../interface/email-templates.js#L522) — Supplied to `editor.addEventListener` at [522](../../interface/email-templates.js#L522) for `paste`. · Owner: mountEmailEditor@79
- [editor.addEventListener argument 2 · 526:41](../../interface/email-templates.js#L526) — Supplied to `editor.addEventListener` at [526](../../interface/email-templates.js#L526) for `drop`. · Owner: mountEmailEditor@79
- [editor.addEventListener argument 2 · 527:42](../../interface/email-templates.js#L527) — Supplied to `editor.addEventListener` at [527](../../interface/email-templates.js#L527) for `click`. · Owner: mountEmailEditor@79
- [button.addEventListener argument 2 · 532:46](../../interface/email-templates.js#L532) — Supplied to `button.addEventListener` at [532](../../interface/email-templates.js#L532) for `click`. · Owner: mountEmailEditor@79
- [insertMenu.addEventListener argument 2 · 541:47](../../interface/email-templates.js#L541) — Supplied to `insertMenu.addEventListener` at [541](../../interface/email-templates.js#L541) for `change`. · Owner: mountEmailEditor@79
- [linkButton.addEventListener argument 2 · 545:46](../../interface/email-templates.js#L545) — Supplied to `linkButton.addEventListener` at [545](../../interface/email-templates.js#L545) for `click`. · Owner: mountEmailEditor@79
- [linkDialog.addEventListener argument 2 · 552:46](../../interface/email-templates.js#L552) — Supplied to `linkDialog.addEventListener` at [552](../../interface/email-templates.js#L552) for `close`. · Owner: mountEmailEditor@79
- [byId(…).addEventListener argument 2 · 555:61](../../interface/email-templates.js#L555) — Supplied to `byId(…).addEventListener` at [555](../../interface/email-templates.js#L555) for `click`. · Owner: mountEmailEditor@79
- [linkAddress.addEventListener argument 2 · 557:49](../../interface/email-templates.js#L557) — Supplied to `linkAddress.addEventListener` at [557](../../interface/email-templates.js#L557) for `keydown`. · Owner: mountEmailEditor@79
- [draftButton.addEventListener argument 2 · 563:47](../../interface/email-templates.js#L563) — Supplied to `draftButton.addEventListener` at [563](../../interface/email-templates.js#L563) for `click`. · Owner: mountEmailEditor@79
- [publishButton.addEventListener argument 2 · 564:49](../../interface/email-templates.js#L564) — Supplied to `publishButton.addEventListener` at [564](../../interface/email-templates.js#L564) for `click`. · Owner: mountEmailEditor@79
- [restoreButton.addEventListener argument 2 · 565:49](../../interface/email-templates.js#L565) — Supplied to `restoreButton.addEventListener` at [565](../../interface/email-templates.js#L565) for `click`. · Owner: mountEmailEditor@79
- [sendButton.addEventListener argument 2 · 566:46](../../interface/email-templates.js#L566) — Supplied to `sendButton.addEventListener` at [566](../../interface/email-templates.js#L566) for `click`. · Owner: mountEmailEditor@79
- [button.addEventListener argument 2 · 568:46](../../interface/email-templates.js#L568) — Supplied to `button.addEventListener` at [568](../../interface/email-templates.js#L568) for `click`. · Owner: mountEmailEditor@79
- [button.addEventListener argument 2 · 569:48](../../interface/email-templates.js#L569) — Supplied to `button.addEventListener` at [569](../../interface/email-templates.js#L569) for `keydown`. · Owner: mountEmailEditor@79
- [Object.values(…).forEach argument 1 · 578:47](../../interface/email-templates.js#L578) — Supplied to `Object.values(…).forEach` at L578. · Owner: mountEmailEditor@79
- [input.addEventListener argument 2 · 578:88](../../interface/email-templates.js#L578) — Supplied to `input.addEventListener` at [578](../../interface/email-templates.js#L578) for `input`. · Owner: Object.values(…).forEach argument 1@578
- [logoButton.addEventListener argument 2 · 582:46](../../interface/email-templates.js#L582) — Supplied to `logoButton.addEventListener` at [582](../../interface/email-templates.js#L582) for `click`. · Owner: mountEmailEditor@79
- [fileInput.addEventListener argument 2 · 583:46](../../interface/email-templates.js#L583) — Supplied to `fileInput.addEventListener` at [583](../../interface/email-templates.js#L583) for `change`. · Owner: mountEmailEditor@79
- [removeButton.addEventListener argument 2 · 584:48](../../interface/email-templates.js#L584) — Supplied to `removeButton.addEventListener` at [584](../../interface/email-templates.js#L584) for `click`. · Owner: mountEmailEditor@79
- [brandButton.addEventListener argument 2 · 593:47](../../interface/email-templates.js#L593) — Supplied to `brandButton.addEventListener` at [593](../../interface/email-templates.js#L593) for `click`. · Owner: mountEmailEditor@79
- [hydrateEmailTemplates · 600:5](../../interface/email-templates.js#L600) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · No resolved direct caller
- [loadEmailTemplates · 607:9](../../interface/email-templates.js#L607) · Owner: hydrateEmailTemplates@600 · Called from L620,621
- [retry.addEventListener argument 2 · 620:41](../../interface/email-templates.js#L620) — Supplied to `retry.addEventListener` at [620](../../interface/email-templates.js#L620) for `click`. · Owner: hydrateEmailTemplates@600
- [configure · 625:20](../../interface/email-templates.js#L625) · Owner: IIFE@2 · No resolved direct caller · Other refs interface/screens/settings.html:21; interface/screens/my-account.html:78
- [canLeave · 627:19](../../interface/email-templates.js#L627) · Owner: IIFE@2 · No resolved direct caller

## interface/equipment.js

Uses shared [`escapeHtml`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L40).

- [IIFE · 3:2](../../interface/equipment.js#L3) — Supplied to `<immediately invoked function>` at L3.
- [displayDeviceType · 6:27](../../interface/equipment.js#L6) · Owner: IIFE@3 · Called from L164,283
- [dateLabel · 7:19](../../interface/equipment.js#L7) · Owner: IIFE@3 · Called from L86,87,91,92,103,115,127,131,166
- [button · 8:16](../../interface/equipment.js#L8) · Owner: IIFE@3 · Called from L103,104,115,127,130,132,256 · Other refs interface/screens/device-details.html:5,6,12,25,54,106,107,113,118,125,130,133,153,154,164,165,194,195,217,218,222,224,242,246; interface/screens/navigation.html:11,12,15,16,19,20,23,26,27,30,33,35,36,48; interface/screens/settings.html:1,24,25,26,27,28,29,41,45,57,64,102,110,120,122,123,138,142,143,160,161,162,164,165,174,186,202,204,218,219,232,233,234,244,267,284,301,302,315,334; interface/screens/device-inventory.html:3; interface/screens/migration.html:14,19,27; interface/screens/dashboard.html:7,15,45,55,56,57,107,111,113,116,167,181,201,227,248,249,250,251,260,275,284,287,297; interface/screens/device-management.html:4,26,27,32,33,43,44,52,56,69,70,80,81,87,95,109,110,114,124,126,130,138,139,147,156,159,165,167,177,183,191,199,200,203,213,217,220,221,223,228,230,233,235,237,242,245,246,248,267,269,271,273,275,277,281,286; interface/screens/devices.html:21,23,25,29,36,44,51,57,65,74,91,92,93,94,95,116,128,142,143,158,173,177,188,222,224,225,226,245,258,259; interface/screens/racks.html:1,14,60,66,78,91,95,101,106,108,117,119,121,123,126,143,156,165,194,212,223,224,233,249,250,259,275,280,282,285,299,303,305; interface/screens/shared.html:1,3,17,24,31,51,63,69,122,133,141,152,157,159,161,169; interface/screens/audit-trail.html:2,5,6,7,22,58; interface/screens/ipam.html:20,28,33,60,96,99,102,110,117,132,136,153,178,180,181,183,187,206,208,209,210,211,212,213,245,246,315,347,348,356,365,372,417,418,436,461,462,468,483,488,489; interface/screens/users.html:21,28,32,48; interface/screens/service-desk.html:8,53,80,81,93,96,97,112,137,138,149,155; interface/screens/my-account.html:12,14,15,17,18,34,42,47,54,56,57,58,59,64,71,72,73,74,75,76,77,78,79,80,81,84,92,96,102,111,116,121
- [canReadAssociations · 9:3](../../interface/equipment.js#L9) · Owner: IIFE@3 · No resolved direct caller
- [request · 10:3](../../interface/equipment.js#L10) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L47,101,112,125,138,183,273,281,304,320,329 · Other refs interface/screens/device-details.html:137,147; interface/screens/device-management.html:193; interface/screens/racks.html:303; interface/screens/my-account.html:5,78,108,111
- [departmentPickerMarkup · 16:3](../../interface/equipment.js#L16) · Owner: IIFE@3 · Called from L256
- [departmentPicker · 26:3](../../interface/equipment.js#L26) — Connects browser interaction callbacks and their local state. · Owner: IIFE@3 · Called from L258,271,296
- [callback · 26:55](../../interface/equipment.js#L26) · Owner: departmentPicker@26 · No resolved direct caller
- [initial.map argument 1 · 32:40](../../interface/equipment.js#L32) — Supplied to `initial.map` at L32. · Owner: departmentPicker@26
- [initial.filter argument 1 · 33:43](../../interface/equipment.js#L33) — Supplied to `initial.filter` at L33. · Owner: departmentPicker@26
- [render · 35:18](../../interface/equipment.js#L35) · Owner: departmentPicker@26 · Called from L52,64,70 · Other refs interface/screens/dashboard.html:102,111,113,118,120,126,131,134,138,140; interface/screens/device-management.html:52,54,56,87,89,91,93,95,97,126,128,130,132,147,149,151,153,155,161,251; interface/screens/devices.html:19,21,23,25,27,29,31,33,51,53,55,60,83,234,238,241,265,267,269,271; interface/screens/racks.html:82,84,111,113,115,117,119,121,123,125,137,139; interface/screens/shared.html:15,22,29,36,43,45,47,49,51,53,59,69,71,75,80,82,88,93,98,157; interface/screens/ipam.html:16,18,35,37,51,53,70,113,132,134,136,138,146,148,163,177,187,189,191,193,195,204,206,208,215,279; interface/screens/users.html:7,9,11,13,15,17,19,21; interface/screens/my-account.html:88,90,92,94,96
- [\[...retainedArchived,...matches\].map argument 1 · 36:85](../../interface/equipment.js#L36) — Supplied to `[...retainedArchived,...matches].map` at L36. · Owner: render@35
- [\[...candidates.values()\].map argument 1 · 39:54](../../interface/equipment.js#L39) — Supplied to `[...candidates.values()].map` at L39. · Owner: render@35
- [find · 43:16](../../interface/equipment.js#L43) — Coordinates the request calls and response handling listed below. · Owner: departmentPicker@26 · Called from L71 · Other refs interface/screens/settings.html:40
- [search.addEventListener argument 2 · 55:37](../../interface/equipment.js#L55) — Supplied to `search.addEventListener` at [55](../../interface/equipment.js#L55) for `input`. · Owner: departmentPicker@26
- [choices.addEventListener argument 2 · 56:39](../../interface/equipment.js#L56) — Supplied to `choices.addEventListener` at [56](../../interface/equipment.js#L56) for `change`. · Owner: departmentPicker@26
- [\[...retainedArchived,...matches\].find argument 1 · 60:58](../../interface/equipment.js#L60) — Supplied to `[...retainedArchived,...matches].find` at L60. · Owner: choices.addEventListener argument 2@56
- [\[...choices.querySelectorAll('\[data-department-choice\]')\].find argument 1 · 65:70](../../interface/equipment.js#L65) — Supplied to `[...choices.querySelectorAll('[data-department-choice]')].find` at L65. · Owner: choices.addEventListener argument 2@56
- [values · 68:26](../../interface/equipment.js#L68) · Owner: departmentPicker@26 · No resolved direct caller · Other refs interface/screens/device-details.html:64,75,85; interface/screens/settings.html:179,186; interface/screens/device-management.html:97,220; interface/screens/devices.html:108; interface/screens/audit-trail.html:3
- [departmentHistory · 74:3](../../interface/equipment.js#L74) · Owner: IIFE@3 · Called from L115
- [changes.flatMap argument 1 · 77:32](../../interface/equipment.js#L77) — Supplied to `changes.flatMap` at L77. · Owner: departmentHistory@74
- [changes.flatMap(…).sort argument 1 · 80:15](../../interface/equipment.js#L80) — Supplied to `changes.flatMap(…).sort` at L77. · Owner: departmentHistory@74
- [changes.flatMap(…).sort(…).map argument 1 · 80:52](../../interface/equipment.js#L80) — Supplied to `changes.flatMap(…).sort(…).map` at L77. · Owner: departmentHistory@74
- [assignmentHistory · 84:3](../../interface/equipment.js#L84) · Owner: IIFE@3 · Called from L104,115
- [history.map argument 1 · 86:83](../../interface/equipment.js#L86) — Supplied to `history.map` at L86. · Owner: assignmentHistory@84
- [history.map argument 1 · 87:283](../../interface/equipment.js#L87) — Supplied to `history.map` at L87. · Owner: assignmentHistory@84
- [assetMovementHistory · 89:3](../../interface/equipment.js#L89) · Owner: IIFE@3 · Called from L104,115
- [history.some argument 1 · 91:34](../../interface/equipment.js#L91) — Supplied to `history.some` at L91. · Owner: assetMovementHistory@89
- [history.map argument 1 · 91:226](../../interface/equipment.js#L91) — Supplied to `history.map` at L91. · Owner: assetMovementHistory@89
- [history.map argument 1 · 92:84](../../interface/equipment.js#L92) — Supplied to `history.map` at L92. · Owner: assetMovementHistory@89
- [staffPlaceholder · 94:3](../../interface/equipment.js#L94) · Owner: IIFE@3 · No resolved direct caller
- [loadStaffEquipment · 98:3](../../interface/equipment.js#L98) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L245
- [result.current.map argument 1 · 103:37](../../interface/equipment.js#L103) — Supplied to `result.current.map` at L103. · Owner: loadStaffEquipment@98
- [result.assetCurrent||\[\].map argument 1 · 103:260](../../interface/equipment.js#L103) — Supplied to `result.assetCurrent&#124;&#124;[].map` at L103. · Owner: loadStaffEquipment@98
- [loadDeviceEquipment · 107:3](../../interface/equipment.js#L107) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · No resolved direct caller
- [loadAssociatedEquipment · 119:3](../../interface/equipment.js#L119) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · No resolved direct caller
- [result.current.map argument 1 · 127:40](../../interface/equipment.js#L127) — Supplied to `result.current.map` at L127. · Owner: loadAssociatedEquipment@119
- [result.history.map argument 1 · 128:40](../../interface/equipment.js#L128) — Supplied to `result.history.map` at L128. · Owner: loadAssociatedEquipment@119
- [record.movements.map argument 1 · 131:496](../../interface/equipment.js#L131) — Supplied to `record.movements.map` at L131. · Owner: result.history.map argument 1@128
- [openAssociatedEquipment · 135:3](../../interface/equipment.js#L135) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L315
- [renderMyEquipment · 144:3](../../interface/equipment.js#L144) · Owner: IIFE@3 · No resolved direct caller
- [section · 145:19](../../interface/equipment.js#L145) · Owner: renderMyEquipment@144 · Called from L155 · Other refs interface/screens/device-details.html:58,98,99,107,109,125,130,184,197,211,220,224,227,232,236,248; interface/screens/navigation.html:7; interface/screens/settings.html:3,5,31,69,70,77,91,97,117,118,125,126,130,131,134,136,145,154,176,190,191,194,206,209,222,224,236,259,260,277,278,294,307,318,326,327,332; interface/screens/device-inventory.html:1,35; interface/screens/migration.html:1,3,5; interface/screens/dashboard.html:13,102,107,109,113,120,124,134,136,152,195,197,202,204,242,265,266,279; interface/screens/device-management.html:50,52,87,97,126,132,147,251; interface/screens/devices.html:88,111,124,130,132,134,150,152,154,158,160,173,175,199; interface/screens/racks.html:12,14,52,58,68,76,80,162,191,195,196,199,200,202,205,206,208,209,215; interface/screens/shared.html:5,13,15,22,29,36,59,67,98,119,131,138; interface/screens/audit-trail.html:5,6,7,9,14,15,16,25,26,27,30,31,32,36,54,61; interface/screens/ipam.html:16,18,26,37,49,70,75,82,88,113,130,237,243; interface/screens/users.html:1,3,5,7,15,21,31,32,40,42,48,59; interface/screens/service-desk.html:10,16,17,48,49,83,101,107,108,140,145,156; interface/screens/my-account.html:14,15,17,18,20,22,51,54,59,62,63,67,69,83,84,99,106,117
- [equipmentKind · 163:23](../../interface/equipment.js#L163) · Owner: IIFE@3 · Called from L165,169,184,188,218,219,223
- [equipmentType · 164:23](../../interface/equipment.js#L164) · Owner: IIFE@3 · Called from L184,188,218
- [equipmentOS · 165:21](../../interface/equipment.js#L165) · Owner: IIFE@3 · Called from L184,220
- [equipmentDate · 166:23](../../interface/equipment.js#L166) · Owner: IIFE@3 · Called from L184,220
- [equipmentReport · 167:3](../../interface/equipment.js#L167) · Owner: IIFE@3 · Called from L184,224
- [loadMyEquipment · 172:3](../../interface/equipment.js#L172) — Connects browser interaction callbacks and their local state. · Owner: IIFE@3 · Called from L246
- [heading · 180:19](../../interface/equipment.js#L180) · Owner: loadMyEquipment@172 · Called from L191,211 · Other refs interface/screens/device-details.html:49,58,99,107,109,125,130,227,228,236,237; interface/screens/settings.html:35,74,120,127,171,202,225,237,241,261,279,316; interface/screens/dashboard.html:264,266,268; interface/screens/devices.html:89; interface/screens/audit-trail.html:16,27,32; interface/screens/ipam.html:82,83; interface/screens/users.html:1,7,32; interface/screens/service-desk.html:10,11,12,17,18,19,39,40,43,101,102,103,127; interface/screens/my-account.html:22,25,106,107
- [empty · 181:17](../../interface/equipment.js#L181) · Owner: loadMyEquipment@172 · Called from L191 · Other refs interface/screens/dashboard.html:138,226,237; interface/screens/device-management.html:97,132; interface/screens/devices.html:51; interface/screens/racks.html:14,24,106,107; interface/screens/ipam.html:51
- [controls · 182:20](../../interface/equipment.js#L182) · Owner: loadMyEquipment@172 · Called from L196,203 · Other refs interface/screens/device-details.html:130; interface/screens/navigation.html:16,23,27; interface/screens/settings.html:142,143,186,232,233,234; interface/screens/dashboard.html:18,28,111; interface/screens/device-management.html:256,259,279; interface/screens/devices.html:57; interface/screens/racks.html:150; interface/screens/ipam.html:125,261; interface/screens/users.html:42,48; interface/screens/service-desk.html:96,97; interface/screens/my-account.html:42
- [\[search,type,kind,clear\].forEach argument 1 · 182:63](../../interface/equipment.js#L182) — Supplied to `[search,type,kind,clear].forEach` at L182. · Owner: controls@182
- [read · 183:16](../../interface/equipment.js#L183) — Coordinates the request calls and response handling listed below. · Owner: loadMyEquipment@172 · Called from L198,214 · Other refs interface/screens/users.html:3
- [rows · 184:16](../../interface/equipment.js#L184) · Owner: loadMyEquipment@172 · Called from L191 · Other refs interface/screens/device-details.html:169,199; interface/screens/settings.html:203; interface/screens/migration.html:17; interface/screens/dashboard.html:6,59,66; interface/screens/device-management.html:48,85,118,120,122,124,141,143,145; interface/screens/devices.html:1,7,17,146,156; interface/screens/racks.html:20; interface/screens/ipam.html:1,10,423,489; interface/screens/users.html:23,38; interface/screens/service-desk.html:76,133
- [items.map argument 1 · 184:41](../../interface/equipment.js#L184) — Supplied to `items.map` at L184. · Owner: rows@184
- [render · 185:5](../../interface/equipment.js#L185) · Owner: loadMyEquipment@172 · Called from L203,228 · Other refs interface/screens/dashboard.html:102,111,113,118,120,126,131,134,138,140; interface/screens/device-management.html:52,54,56,87,89,91,93,95,97,126,128,130,132,147,149,151,153,155,161,251; interface/screens/devices.html:19,21,23,25,27,29,31,33,51,53,55,60,83,234,238,241,265,267,269,271; interface/screens/racks.html:82,84,111,113,115,117,119,121,123,125,137,139; interface/screens/shared.html:15,22,29,36,43,45,47,49,51,53,59,69,71,75,80,82,88,93,98,157; interface/screens/ipam.html:16,18,35,37,51,53,70,113,132,134,136,138,146,148,163,177,187,189,191,193,195,204,206,208,215,279; interface/screens/users.html:7,9,11,13,15,17,19,21; interface/screens/my-account.html:88,90,92,94,96
- [all.filter argument 1 · 188:50](../../interface/equipment.js#L188) — Supplied to `all.filter` at L188. · Owner: render@185
- [refresh · 194:5](../../interface/equipment.js#L194) · Owner: loadMyEquipment@172 · Called from L242
- [types.map argument 1 · 201:72](../../interface/equipment.js#L201) — Supplied to `types.map` at L201. · Owner: refresh@194
- [Object.values(…).forEach argument 1 · 204:102](../../interface/equipment.js#L204) — Supplied to `Object.values(…).forEach` at L204. · Owner: refresh@194
- [closeDetails · 207:5](../../interface/equipment.js#L207) · Owner: loadMyEquipment@172 · Called from L233,241
- [openDetails · 208:5](../../interface/equipment.js#L208) · Owner: loadMyEquipment@172 · Called from L232
- [next\[scope\].find argument 1 · 215:37](../../interface/equipment.js#L215) — Supplied to `next[scope].find` at L215. · Owner: openDetails@208
- [fields.map argument 1 · 223:69](../../interface/equipment.js#L223) — Supplied to `fields.map` at L223. · Owner: openDetails@208
- [apps.map argument 1 · 223:484](../../interface/equipment.js#L223) — Supplied to `apps.map` at L223. · Owner: openDetails@208
- [clear.addEventListener argument 2 · 228:36](../../interface/equipment.js#L228) — Supplied to `clear.addEventListener` at [228](../../interface/equipment.js#L228) for `click`. · Owner: loadMyEquipment@172
- [root.addEventListener argument 2 · 230:35](../../interface/equipment.js#L230) — Supplied to `root.addEventListener` at [230](../../interface/equipment.js#L230) for `click`. · Owner: loadMyEquipment@172
- [dialog.addEventListener argument 2 · 241:38](../../interface/equipment.js#L241) — Supplied to `dialog.addEventListener` at [241](../../interface/equipment.js#L241) for `cancel`. · Owner: loadMyEquipment@172
- [hydrate · 244:3](../../interface/equipment.js#L244) · Owner: IIFE@3 · No resolved direct caller
- [container.querySelectorAll(…).forEach argument 1 · 245:66](../../interface/equipment.js#L245) — Supplied to `container.querySelectorAll(…).forEach` at L245. · Owner: hydrate@244
- [showAssignmentDialog · 248:3](../../interface/equipment.js#L248) · Owner: IIFE@3 · Called from L323,341,342
- [searchRecipients · 263:3](../../interface/equipment.js#L263) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L260,351,356
- [result.recipients.map argument 1 · 275:97](../../interface/equipment.js#L275) — Supplied to `result.recipients.map` at L275. · Owner: searchRecipients@263
- [searchDevices · 277:3](../../interface/equipment.js#L277) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L260,356
- [result.devices.map argument 1 · 283:39](../../interface/equipment.js#L283) — Supplied to `result.devices.map` at L283. · Owner: searchDevices@277
- [leaveAssignmentDialog · 285:3](../../interface/equipment.js#L285) · Owner: IIFE@3 · Called from L307,340
- [saveAssignment · 291:3](../../interface/equipment.js#L291) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L362
- [controls.forEach argument 1 · 302:111](../../interface/equipment.js#L302) — Supplied to `controls.forEach` at L302. · Owner: saveAssignment@291
- [controls.forEach argument 1 · 308:58](../../interface/equipment.js#L308) — Supplied to `controls.forEach` at L308. · Owner: saveAssignment@291
- [document.addEventListener argument 2 · 310:37](../../interface/equipment.js#L310) — Supplied to `document.addEventListener` at [310](../../interface/equipment.js#L310) for `click`. · Owner: IIFE@3
- [request(…).then argument 1 · 320:88](../../interface/equipment.js#L320) — Supplied to `request(…).then` at L320. · Owner: document.addEventListener argument 2@310
- [request(…).then(…).catch argument 1 · 325:16](../../interface/equipment.js#L325) — Supplied to `request(…).then(…).catch` at L320. · Owner: document.addEventListener argument 2@310
- [request(…).then argument 1 · 329:88](../../interface/equipment.js#L329) — Supplied to `request(…).then` at L329. · Owner: document.addEventListener argument 2@310
- [result.current.find argument 1 · 331:52](../../interface/equipment.js#L331) — Supplied to `result.current.find` at L331. · Owner: request(…).then argument 1@329
- [request(…).then(…).catch argument 1 · 334:16](../../interface/equipment.js#L334) — Supplied to `request(…).then(…).catch` at L329. · Owner: document.addEventListener argument 2@310
- [document.addEventListener argument 2 · 344:38](../../interface/equipment.js#L344) — Supplied to `document.addEventListener` at [344](../../interface/equipment.js#L344) for `change`. · Owner: IIFE@3
- [searchRecipients(…).catch argument 1 · 351:78](../../interface/equipment.js#L351) — Supplied to `searchRecipients(…).catch` at L351. · Owner: document.addEventListener argument 2@344
- [document.addEventListener argument 2 · 354:37](../../interface/equipment.js#L354) — Supplied to `document.addEventListener` at [354](../../interface/equipment.js#L354) for `input`. · Owner: IIFE@3
- [setTimeout argument 1 · 356:54](../../interface/equipment.js#L356) — Supplied to `setTimeout` at L356. · Owner: document.addEventListener argument 2@354
- [id==='equipment-device-search'?searchDevices():searchRecipients().catch argument 1 · 356:137](../../interface/equipment.js#L356) — Supplied to `id==='equipment-device-search'?searchDevices():searchRecipients().catch` at L356. · Owner: setTimeout argument 1@356
- [document.addEventListener argument 2 · 358:38](../../interface/equipment.js#L358) — Supplied to `document.addEventListener` at [358](../../interface/equipment.js#L358) for `submit`. · Owner: IIFE@3
- [saveAssignment(…).catch argument 1 · 362:45](../../interface/equipment.js#L362) — Supplied to `saveAssignment(…).catch` at L362. · Owner: document.addEventListener argument 2@358
- [configure · 367:37](../../interface/equipment.js#L367) · Owner: IIFE@3 · No resolved direct caller · Other refs interface/screens/settings.html:21; interface/screens/my-account.html:78

## interface/lifecycle.js

[`esc`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/lifecycle.js#L16) is a local alias for shared [`escapeHtml`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L40), not a separate definition.

- [IIFE · 2:2](../../interface/lifecycle.js#L2) — Supplied to `<immediately invoked function>` at L2.
- [asDate · 13:18](../../interface/lifecycle.js#L13) · Owner: IIFE@2 · Called from L22,167
- [dateLabel · 14:21](../../interface/lifecycle.js#L14) · Owner: IIFE@2 · Called from L32,71,74,182
- [typeLabel · 15:21](../../interface/lifecycle.js#L15) · Owner: IIFE@2 · Called from L35,71,144,151,177,181
- [yearsLabel · 18:22](../../interface/lifecycle.js#L18) · Owner: IIFE@2 · Called from L35,71
- [addYears · 20:3](../../interface/lifecycle.js#L20) · Owner: IIFE@2 · Called from L60,61
- [renderDetails · 30:3](../../interface/lifecycle.js#L30) — Builds template markup using `'device-details/lifecycle-details'`. · Owner: IIFE@2 · No resolved direct caller
- [dates.map argument 1 · 32:17](../../interface/lifecycle.js#L32) — Supplied to `dates.map` at L32. · Owner: renderDetails@30
- [bindEditor · 39:3](../../interface/lifecycle.js#L39) — Builds template markup using `'device-details/lifecycle-editor'`. · Owner: IIFE@2 · No resolved direct caller
- [dates.map argument 1 · 43:17](../../interface/lifecycle.js#L43) — Supplied to `dates.map` at L43. · Owner: bindEditor@39
- [input · 50:19](../../interface/lifecycle.js#L50) · Owner: bindEditor@39 · Called from L51,79,57,58,59,87,89,90,99,107 · Other refs interface/screens/device-details.html:36,59,83,92,94,102,103,104,113,121,125,126,239,254; interface/screens/navigation.html:39,40; interface/screens/settings.html:79,80,83,84,86,87,93,94,99,110,157,186,197,199,200,202,215,265,266,283,299,311,323,324,341; interface/screens/device-inventory.html:4; interface/screens/migration.html:23,25; interface/screens/dashboard.html:271,274; interface/screens/device-management.html:14,19,38,39,54,61,75,76,89,93,99,102,128,130,134,135,151,173,174,179,180,215,221,234,240,246,257,260,261,267,269,271,273,275,277; interface/screens/devices.html:73,139,231,235,244,253,265,267,271; interface/screens/racks.html:71,237,238,241,242,243,267,269,290,295; interface/screens/audit-trail.html:18,19,20,21,28; interface/screens/ipam.html:44,125,263,322,325,335,339,387,390,393,399,409,430,451,454,473,474,477,479; interface/screens/users.html:11,13,34,35,36,42,59,70,71; interface/screens/service-desk.html:29,30,59,118; interface/screens/my-account.html:1,3,5,9,32,33,39,40,41,42,45,64,92,96,110,114,121
- [update · 56:20](../../interface/lifecycle.js#L56) · Owner: bindEditor@39 · Called from L84,88,94,114 · Other refs interface/screens/device-details.html:160; interface/screens/racks.html:46; interface/screens/shared.html:161,169; interface/screens/audit-trail.html:40; interface/screens/ipam.html:16
- [section.addEventListener argument 2 · 81:38](../../interface/lifecycle.js#L81) — Supplied to `section.addEventListener` at [81](../../interface/lifecycle.js#L81) for `input`. · Owner: bindEditor@39
- [accept.addEventListener argument 2 · 86:37](../../interface/lifecycle.js#L86) — Supplied to `accept.addEventListener` at [86](../../interface/lifecycle.js#L86) for `click`. · Owner: bindEditor@39
- [reset.addEventListener argument 2 · 92:36](../../interface/lifecycle.js#L92) — Supplied to `reset.addEventListener` at [92](../../interface/lifecycle.js#L92) for `click`. · Owner: bindEditor@39
- [form.lifecycleDraft · 98:27](../../interface/lifecycle.js#L98) · Owner: bindEditor@39 · Called from L112 · Other refs interface/application.js:7402
- [dates.map argument 1 · 98:62](../../interface/lifecycle.js#L98) — Supplied to `dates.map` at L98. · Owner: form.lifecycleDraft@98
- [form.lifecycleChanges · 101:29](../../interface/lifecycle.js#L101) · Owner: bindEditor@39 · No resolved direct caller · Other refs interface/application.js:10394,10395
- [Object.entries(…).filter argument 1 · 112:78](../../interface/lifecycle.js#L112) — Supplied to `Object.entries(…).filter` at L112. · Owner: form.lifecycleChanges@101
- [renderDashboard · 124:3](../../interface/lifecycle.js#L124) — Builds template markup using `'dashboard/lifecycle-panel'`. · Owner: IIFE@2 · No resolved direct caller
- [devices.map argument 1 · 125:38](../../interface/lifecycle.js#L125) — Supplied to `devices.map` at L125. · Owner: renderDashboard@124
- [values.devices.flatMap argument 1 · 126:41](../../interface/lifecycle.js#L126) — Supplied to `values.devices.flatMap` at L126. · Owner: renderDashboard@124
- [conditions.map argument 1 · 137:43](../../interface/lifecycle.js#L137) — Supplied to `conditions.map` at L137. · Owner: renderDashboard@124
- [rows.map argument 1 · 144:46](../../interface/lifecycle.js#L144) — Supplied to `rows.map` at L144. · Owner: renderDashboard@124
- [\[...new Set(rows.map(row=&gt;row.type))\].sort argument 1 · 144:68](../../interface/lifecycle.js#L144) — Supplied to `[...new Set(rows.map(row=>row.type))].sort` at L144. · Owner: renderDashboard@124
- [conditions.map argument 1 · 147:22](../../interface/lifecycle.js#L147) — Supplied to `conditions.map` at L147. · Owner: renderDashboard@124
- [conditions.map argument 1 · 150:22](../../interface/lifecycle.js#L150) — Supplied to `conditions.map` at L150. · Owner: renderDashboard@124
- [typeChoices.map argument 1 · 151:23](../../interface/lifecycle.js#L151) — Supplied to `typeChoices.map` at L151. · Owner: renderDashboard@124
- [bindDashboard · 156:3](../../interface/lifecycle.js#L156) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · No resolved direct caller
- [closest · 166:21](../../interface/lifecycle.js#L166) · Owner: bindDashboard@156 · Called from L168
- [\[row.warrantyExpiry,row.plannedReplacementDate\].filter(…).map argument 1 · 167:28](../../interface/lifecycle.js#L167) — Supplied to `[row.warrantyExpiry,row.plannedReplacementDate].filter(…).map` at L166. · Owner: closest@166
- [\[...dashboard.rows\].sort argument 1 · 168:46](../../interface/lifecycle.js#L168) — Supplied to `[...dashboard.rows].sort` at L168. · Owner: bindDashboard@156
- [render · 169:20](../../interface/lifecycle.js#L169) — Builds template markup using `'dashboard/lifecycle-table'`. · Owner: bindDashboard@156 · Called from L192,204,206 · Other refs interface/screens/dashboard.html:102,111,113,118,120,126,131,134,138,140; interface/screens/device-management.html:52,54,56,87,89,91,93,95,97,126,128,130,132,147,149,151,153,155,161,251; interface/screens/devices.html:19,21,23,25,27,29,31,33,51,53,55,60,83,234,238,241,265,267,269,271; interface/screens/racks.html:82,84,111,113,115,117,119,121,123,125,137,139; interface/screens/shared.html:15,22,29,36,43,45,47,49,51,53,59,69,71,75,80,82,88,93,98,157; interface/screens/ipam.html:16,18,35,37,51,53,70,113,132,134,136,138,146,148,163,177,187,189,191,193,195,204,206,208,215,279; interface/screens/users.html:7,9,11,13,15,17,19,21; interface/screens/my-account.html:88,90,92,94,96
- [ordered.filter argument 1 · 171:33](../../interface/lifecycle.js#L171) — Supplied to `ordered.filter` at L171. · Owner: render@169
- [rows.map argument 1 · 180:18](../../interface/lifecycle.js#L180) — Supplied to `rows.map` at L180. · Owner: render@169
- [row.categories.map argument 1 · 184:32](../../interface/lifecycle.js#L184) — Supplied to `row.categories.map` at L184. · Owner: rows.map argument 1@180
- [conditions.find argument 1 · 184:128](../../interface/lifecycle.js#L184) — Supplied to `conditions.find` at L184. · Owner: row.categories.map argument 1@184
- [buttons.forEach argument 1 · 188:23](../../interface/lifecycle.js#L188) — Supplied to `buttons.forEach` at L188. · Owner: render@169
- [buttons.forEach argument 1 · 190:21](../../interface/lifecycle.js#L190) — Supplied to `buttons.forEach` at L190. · Owner: bindDashboard@156
- [button.addEventListener argument 2 · 190:61](../../interface/lifecycle.js#L190) — Supplied to `button.addEventListener` at [190](../../interface/lifecycle.js#L190) for `click`. · Owner: buttons.forEach argument 1@190
- [result.addEventListener argument 2 · 194:37](../../interface/lifecycle.js#L194) — Supplied to `result.addEventListener` at [194](../../interface/lifecycle.js#L194) for `click`. · Owner: bindDashboard@156
- [filters.addEventListener argument 2 · 198:39](../../interface/lifecycle.js#L198) — Supplied to `filters.addEventListener` at [198](../../interface/lifecycle.js#L198) for `submit`. · Owner: bindDashboard@156
- [filters.addEventListener argument 2 · 202:38](../../interface/lifecycle.js#L202) — Supplied to `filters.addEventListener` at [202](../../interface/lifecycle.js#L202) for `reset`. · Owner: bindDashboard@156
- [setTimeout argument 1 · 202:53](../../interface/lifecycle.js#L202) — Supplied to `setTimeout` at L202. · Owner: filters.addEventListener argument 2@202

## interface/loader.js

- [escapeHtml · 40:1](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L40) — Shared HTML text and quoted-attribute escaping. Used by Application, Equipment and Staff Directory and through the Stock Intake, Lifecycle and Supplier bindings; not JavaScript-argument serialisation.

- [returnToExistingSignIn · 8:1](../../interface/loader.js#L8) · Called from L25,34
- [window.fetch · 14:16](../../interface/loader.js#L14) · No resolved direct caller · Other refs interface/email-templates.js:11; interface/service-desk.js:20; interface/staff-directory.js:191; interface/suppliers.js:351; interface/application.js:7944,8064,9575,9593,9626,10267,10538,11115,11120,11195,11550,11627,11750,11822,11998; interface/sign-in.js:41,56,105; interface/equipment.js:11; interface/stock-intake.js:237
- [originalApplicationFetch(…).then argument 1 · 30:19](../../interface/loader.js#L30) — Supplied to `originalApplicationFetch(…).then` at L29. · Owner: window.fetch@14
- [originalApplicationFetch(…).then(…).catch argument 1 · 31:20](../../interface/loader.js#L31) — Supplied to `originalApplicationFetch(…).then(…).catch` at L29. · Owner: window.fetch@14
- [originalApplicationFetch(…).then(…).catch(…).finally argument 1 · 32:22](../../interface/loader.js#L32) — Supplied to `originalApplicationFetch(…).then(…).catch(…).finally` at L29. · Owner: window.fetch@14
- [renderInterfaceTemplate · 39:1](../../interface/loader.js#L39) · No resolved direct caller
- [interfaceTemplates.get(…).replace argument 2 · 41:98](../../interface/loader.js#L41) — Supplied to `interfaceTemplates.get(…).replace` at [41](../../interface/loader.js#L41) for `{}`. · Owner: renderInterfaceTemplate@39
- [template.replace argument 2 · 45:52](../../interface/loader.js#L45) — Supplied to `template.replace` at [45](../../interface/loader.js#L45) for `{}`. · Owner: renderInterfaceTemplate@39
- [loadInterfaceText · 47:1](../../interface/loader.js#L47) — Coordinates the request calls and response handling listed below. · Called from L56,96,57,68
- [initialiseInterface · 53:1](../../interface/loader.js#L53) · Called from L162
- [screenNames.map argument 1 · 57:28](../../interface/loader.js#L57) — Supplied to `screenNames.map` at L57. · Owner: initialiseInterface@53
- [designs.map argument 1 · 67:35](../../interface/loader.js#L67) — Supplied to `designs.map` at L67. · Owner: initialiseInterface@53
- [staffScript.onerror · 100:27](../../interface/loader.js#L100) · Owner: initialiseInterface@53 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [staffScript.onload · 101:26](../../interface/loader.js#L101) · Owner: initialiseInterface@53 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [script.onerror · 104:26](../../interface/loader.js#L104) · Owner: staffScript.onload@101 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [script.onload · 105:25](../../interface/loader.js#L105) · Owner: staffScript.onload@101 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [stockScript.onerror · 108:35](../../interface/loader.js#L108) · Owner: script.onload@105 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [stockScript.onload · 109:34](../../interface/loader.js#L109) · Owner: script.onload@105 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [supplierScript.onerror · 112:42](../../interface/loader.js#L112) · Owner: stockScript.onload@109 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [supplierScript.onload · 113:41](../../interface/loader.js#L113) · Owner: stockScript.onload@109 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [lifecycleScript.onerror · 116:47](../../interface/loader.js#L116) · Owner: supplierScript.onload@113 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [lifecycleScript.onload · 117:46](../../interface/loader.js#L117) · Owner: supplierScript.onload@113 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [ukDatesScript.onerror · 120:49](../../interface/loader.js#L120) · Owner: lifecycleScript.onload@117 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [ukDatesScript.onload · 121:48](../../interface/loader.js#L121) · Owner: lifecycleScript.onload@117 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [serviceDeskScript.onload · 125:56](../../interface/loader.js#L125) · Owner: ukDatesScript.onload@121 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/service-desk.js:1332; interface/application.js:2108,8453,9498
- [loadApplication · 140:13](../../interface/loader.js#L140) · Owner: script.onload@105 · No resolved direct caller
- [applicationScript.onerror · 143:45](../../interface/loader.js#L143) · Owner: loadApplication@140 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/service-desk.js:1333; interface/application.js:8527
- [showInterfaceLoadError · 152:1](../../interface/loader.js#L152) · Called from L100,104,108,112,116,120,143

## interface/service-desk.js

- [IIFE · 2:30](../../interface/service-desk.js#L2) — Supplied to `<immediately invoked function>` at L2.
- [requestServiceDesk · 19:5](../../interface/service-desk.js#L19) — Coordinates the request calls and response handling listed below. · Owner: IIFE@2 · Called from L39,304,328
- [response.json(…).catch argument 1 · 27:56](../../interface/service-desk.js#L27) — Supplied to `response.json(…).catch` at L27. · Owner: requestServiceDesk@19
- [requestTickets · 38:5](../../interface/service-desk.js#L38) · Owner: IIFE@2 · Called from L101,446,613,763,812,864,865,866,950,970,1175,1178,1185,1210,1251,1306,1373
- [unreadLabel · 42:5](../../interface/service-desk.js#L42) · Owner: IIFE@2 · Called from L49,56,67
- [unreadBadge · 47:5](../../interface/service-desk.js#L47) · Owner: IIFE@2 · Called from L186,1151
- [setUnreadBadge · 53:5](../../interface/service-desk.js#L53) · Owner: IIFE@2 · Called from L66,75,82,86,1214
- [setNavigationUnread · 63:5](../../interface/service-desk.js#L63) · Owner: IIFE@2 · Called from L73,78
- [applyUnread · 70:5](../../interface/service-desk.js#L70) · Owner: IIFE@2 · Called from L99,103,106,121,122,145,146
- [refreshUnread · 91:5](../../interface/service-desk.js#L91) · Owner: IIFE@2 · Called from L128,137,150,645,1216,1220,1374
- [\['personal','it'\].map argument 1 · 97:49](../../interface/service-desk.js#L97) — Supplied to `['personal','it'].map` at L97. · Owner: refreshUnread@91
- [allowed · 98:29](../../interface/service-desk.js#L98) · Owner: \['personal','it'\].map argument 1@97 · Called from L99,103 · Other refs interface/screens/ipam.html:141
- [stopQueue · 111:5](../../interface/service-desk.js#L111) · Owner: IIFE@2 · Called from L117,512
- [stopUnread · 116:5](../../interface/service-desk.js#L116) · Owner: IIFE@2 · Called from L1464
- [startUnread · 125:5](../../interface/service-desk.js#L125) · Owner: IIFE@2 · Called from L1464
- [setInterval argument 1 · 128:35](../../interface/service-desk.js#L128) — Supplied to `setInterval` at L128. · Owner: startUnread@125
- [document.addEventListener argument 2 · 131:51](../../interface/service-desk.js#L131) — Supplied to `document.addEventListener` at [131](../../interface/service-desk.js#L131) for `visibilitychange`. · Owner: IIFE@2
- [window.addEventListener argument 2 · 142:41](../../interface/service-desk.js#L142) — Supplied to `window.addEventListener` at [142](../../interface/service-desk.js#L142) for `pagehide`. · Owner: IIFE@2
- [window.addEventListener argument 2 · 148:41](../../interface/service-desk.js#L148) — Supplied to `window.addEventListener` at [148](../../interface/service-desk.js#L148) for `pageshow`. · Owner: IIFE@2
- [ticketNumber · 153:5](../../interface/service-desk.js#L153) · Owner: IIFE@2 · Called from L186,191,815,962,973,1008,1032,1384
- [ticketOptions · 157:5](../../interface/service-desk.js#L157) · Owner: IIFE@2 · Called from L174,179,554,629,757,776,876,878,944,952,1233,1312
- [choices.map argument 1 · 158:28](../../interface/service-desk.js#L158) — Supplied to `choices.map` at L158. · Owner: ticketOptions@157
- [ticketDate · 164:5](../../interface/service-desk.js#L164) · Owner: IIFE@2 · Called from L190,1012,1040,1063,1127
- [ticketTag · 168:5](../../interface/service-desk.js#L168) · Owner: IIFE@2 · Called from L189,816
- [renderTicketQueue · 172:5](../../interface/service-desk.js#L172) — Builds template markup using `'service-desk/queue'`. · Owner: IIFE@2 · No resolved direct caller
- [renderEmployeeTicketQueue · 178:5](../../interface/service-desk.js#L178) — Builds template markup using `'service-desk/employee-queue'`. · Owner: IIFE@2 · No resolved direct caller
- [renderTicketRows · 182:5](../../interface/service-desk.js#L182) · Owner: IIFE@2 · Called from L644
- [tickets.map argument 1 · 185:28](../../interface/service-desk.js#L185) — Supplied to `tickets.map` at L185. · Owner: renderTicketRows@182
- [renderSupportWeek · 197:5](../../interface/service-desk.js#L197) · Owner: IIFE@2 · Called from L292
- [hours.map argument 1 · 198:73](../../interface/service-desk.js#L198) — Supplied to `hours.map` at L198. · Owner: renderSupportWeek@197
- [readSupportWeek · 212:5](../../interface/service-desk.js#L212) · Owner: IIFE@2 · Called from L293,344,357
- [\[...form.querySelectorAll('\[data-support-day\]')\].map argument 1 · 213:79](../../interface/service-desk.js#L213) — Supplied to `[...form.querySelectorAll('[data-support-day]')].map` at L213. · Owner: readSupportWeek@212
- [schedule.map argument 1 · 223:42](../../interface/service-desk.js#L223) — Supplied to `schedule.map` at L223. · Owner: readSupportWeek@212
- [renderSupportLists · 228:5](../../interface/service-desk.js#L228) · Owner: IIFE@2 · Called from L310,339
- [settings.excludedDates.map argument 1 · 230:59](../../interface/service-desk.js#L230) — Supplied to `settings.excludedDates.map` at L230. · Owner: renderSupportLists@228
- [settings.categories.map argument 1 · 236:96](../../interface/service-desk.js#L236) — Supplied to `settings.categories.map` at L236. · Owner: renderSupportLists@228
- [bindSupportTabs · 248:5](../../interface/service-desk.js#L248) · Owner: IIFE@2 · Called from L340
- [selectSupportTab · 250:9](../../interface/service-desk.js#L250) · Owner: bindSupportTabs@248 · Called from L261,267
- [tabs.forEach argument 1 · 251:26](../../interface/service-desk.js#L251) — Supplied to `tabs.forEach` at L251. · Owner: selectSupportTab@250
- [tabs.forEach argument 1 · 260:22](../../interface/service-desk.js#L260) — Supplied to `tabs.forEach` at L260. · Owner: bindSupportTabs@248
- [tab.addEventListener argument 2 · 261:43](../../interface/service-desk.js#L261) — Supplied to `tab.addEventListener` at [261](../../interface/service-desk.js#L261) for `click`. · Owner: tabs.forEach argument 1@260
- [tab.addEventListener argument 2 · 262:45](../../interface/service-desk.js#L262) — Supplied to `tab.addEventListener` at [262](../../interface/service-desk.js#L262) for `keydown`. · Owner: tabs.forEach argument 1@260
- [hydrateServiceDeskSettings · 272:5](../../interface/service-desk.js#L272) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · No resolved direct caller
- [showSupportFeedback · 285:9](../../interface/service-desk.js#L285) · Owner: hydrateServiceDeskSettings@272 · Called from L301,311,318,330,341,349
- [updateSupportHours · 291:9](../../interface/service-desk.js#L291) · Owner: hydrateServiceDeskSettings@272 · Called from L309,338,348
- [saveSupportSettings · 297:9](../../interface/service-desk.js#L297) · Owner: hydrateServiceDeskSettings@272 · Called from L359,364,399
- [hoursForm.addEventListener argument 2 · 344:45](../../interface/service-desk.js#L344) — Supplied to `hoursForm.addEventListener` at [344](../../interface/service-desk.js#L344) for `input`. · Owner: hydrateServiceDeskSettings@272
- [hoursForm.addEventListener argument 2 · 345:45](../../interface/service-desk.js#L345) — Supplied to `hoursForm.addEventListener` at [345](../../interface/service-desk.js#L345) for `reset`. · Owner: hydrateServiceDeskSettings@272
- [section.addEventListener argument 2 · 351:44](../../interface/service-desk.js#L351) — Supplied to `section.addEventListener` at [351](../../interface/service-desk.js#L351) for `submit`. · Owner: hydrateServiceDeskSettings@272
- [section.addEventListener argument 2 · 368:43](../../interface/service-desk.js#L368) — Supplied to `section.addEventListener` at [368](../../interface/service-desk.js#L368) for `click`. · Owner: hydrateServiceDeskSettings@272
- [settings.categories.find argument 1 · 372:55](../../interface/service-desk.js#L372) — Supplied to `settings.categories.find` at L372. · Owner: section.addEventListener argument 2@368
- [dialog.addEventListener argument 2 · 392:43](../../interface/service-desk.js#L392) — Supplied to `dialog.addEventListener` at [392](../../interface/service-desk.js#L392) for `cancel`. · Owner: hydrateServiceDeskSettings@272
- [dialog.querySelector(…).addEventListener argument 2 · 393:81](../../interface/service-desk.js#L393) — Supplied to `dialog.querySelector(…).addEventListener` at [393](../../interface/service-desk.js#L393) for `click`. · Owner: hydrateServiceDeskSettings@272
- [dialog.querySelector(…).addEventListener argument 2 · 394:65](../../interface/service-desk.js#L394) — Supplied to `dialog.querySelector(…).addEventListener` at [394](../../interface/service-desk.js#L394) for `submit`. · Owner: hydrateServiceDeskSettings@272
- [renderReportActivity · 408:5](../../interface/service-desk.js#L408) · Owner: IIFE@2 · Called from L457,460,484,506
- [report.technicians.map argument 1 · 422:38](../../interface/service-desk.js#L422) — Supplied to `report.technicians.map` at L422. · Owner: renderReportActivity@408
- [hydrateTicketReporting · 427:5](../../interface/service-desk.js#L427) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · Called from L722
- [\[...panel.querySelectorAll('\[data-report-metric\]')\].map argument 1 · 436:18](../../interface/service-desk.js#L436) — Supplied to `[...panel.querySelectorAll('[data-report-metric]')].map` at L435. · Owner: hydrateTicketReporting@427
- [requestReport · 439:9](../../interface/service-desk.js#L439) · Owner: hydrateTicketReporting@427 · Called from L475,487,492,495
- [pending.then argument 1 · 443:36](../../interface/service-desk.js#L443) — Supplied to `pending.then` at L443. · Owner: requestReport@439
- [selectReportPeriod · 471:9](../../interface/service-desk.js#L471) · Owner: hydrateTicketReporting@427 · No resolved direct caller
- [refresh · 494:20](../../interface/service-desk.js#L494) · Owner: hydrateTicketReporting@427 · No resolved direct caller
- [stop · 497:17](../../interface/service-desk.js#L497) · Owner: hydrateTicketReporting@427 · No resolved direct caller
- [hydrateTicketQueue · 511:5](../../interface/service-desk.js#L511) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · No resolved direct caller
- [pause · 526:9](../../interface/service-desk.js#L526) · Owner: hydrateTicketQueue@511 · Called from L538
- [stop · 536:9](../../interface/service-desk.js#L536) · Owner: hydrateTicketQueue@511 · Called from L549,581,724
- [deny · 548:9](../../interface/service-desk.js#L548) · Owner: hydrateTicketQueue@511 · Called from L560,564,657
- [accessLost · 558:9](../../interface/service-desk.js#L558) · Owner: hydrateTicketQueue@511 · Called from L582,593,615
- [safeToRefresh · 570:9](../../interface/service-desk.js#L570) · Owner: hydrateTicketQueue@511 · Called from L583,616,659
- [autoRefresh · 579:9](../../interface/service-desk.js#L579) · Owner: hydrateTicketQueue@511 · Called from L589
- [resume · 586:9](../../interface/service-desk.js#L586) · Owner: hydrateTicketQueue@511 · Called from L727
- [refreshQueue · 592:9](../../interface/service-desk.js#L592) · Owner: hydrateTicketQueue@511 · Called from L583,619,680,718,726
- [data.technicians.map argument 1 · 625:58](../../interface/service-desk.js#L625) — Supplied to `data.technicians.map` at L625. · Owner: refreshQueue@592
- [choices.some argument 1 · 626:51](../../interface/service-desk.js#L626) — Supplied to `choices.some` at L626. · Owner: refreshQueue@592
- [statuses.slice(…).map argument 1 · 637:68](../../interface/service-desk.js#L637) — Supplied to `statuses.slice(…).map` at L637. · Owner: refreshQueue@592
- [Object.values(…).reduce argument 1 · 647:73](../../interface/service-desk.js#L647) — Supplied to `Object.values(…).reduce` at L647. · Owner: refreshQueue@592
- [changeTicketFilters · 678:9](../../interface/service-desk.js#L678) · Owner: hydrateTicketQueue@511 · Called from L684,691,698,711
- [filters.addEventListener argument 2 · 682:44](../../interface/service-desk.js#L682) — Supplied to `filters.addEventListener` at [682](../../interface/service-desk.js#L682) for `submit`. · Owner: hydrateTicketQueue@511
- [resetTicketFilters · 686:9](../../interface/service-desk.js#L686) · Owner: hydrateTicketQueue@511 · Called from L695,758
- [filters.addEventListener argument 2 · 693:43](../../interface/service-desk.js#L693) — Supplied to `filters.addEventListener` at [693](../../interface/service-desk.js#L693) for `reset`. · Owner: hydrateTicketQueue@511
- [page.addEventListener argument 2 · 697:41](../../interface/service-desk.js#L697) — Supplied to `page.addEventListener` at [697](../../interface/service-desk.js#L697) for `change`. · Owner: hydrateTicketQueue@511
- [filters.elements.search.addEventListener argument 2 · 700:59](../../interface/service-desk.js#L700) — Supplied to `filters.elements.search.addEventListener` at [700](../../interface/service-desk.js#L700) for `input`. · Owner: hydrateTicketQueue@511
- [page.addEventListener argument 2 · 705:40](../../interface/service-desk.js#L705) — Supplied to `page.addEventListener` at [705](../../interface/service-desk.js#L705) for `click`. · Owner: hydrateTicketQueue@511
- [callback · 724:45](../../interface/service-desk.js#L724) · Owner: hydrateTicketQueue@511 · No resolved direct caller
- [selectEmployeeScope · 735:9](../../interface/service-desk.js#L735) · Owner: hydrateTicketQueue@511 · Called from L782,787,791
- [tab.addEventListener argument 2 · 782:43](../../interface/service-desk.js#L782) — Supplied to `tab.addEventListener` at [782](../../interface/service-desk.js#L782) for `click`. · Owner: hydrateTicketQueue@511
- [tab.addEventListener argument 2 · 783:45](../../interface/service-desk.js#L783) — Supplied to `tab.addEventListener` at [783](../../interface/service-desk.js#L783) for `keydown`. · Owner: hydrateTicketQueue@511
- [renderTicketEquipmentPanel · 794:5](../../interface/service-desk.js#L794) · Owner: IIFE@2 · No resolved direct caller
- [hydrateTicketEquipment · 802:5](../../interface/service-desk.js#L802) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · No resolved direct caller
- [refreshEquipmentTickets · 809:13](../../interface/service-desk.js#L809) · Owner: hydrateTicketEquipment@802 · Called from L831,833,834
- [tickets.map argument 1 · 814:76](../../interface/service-desk.js#L814) — Supplied to `tickets.map` at L814. · Owner: refreshEquipmentTickets@809
- [panel.addEventListener argument 2 · 826:45](../../interface/service-desk.js#L826) — Supplied to `panel.addEventListener` at [826](../../interface/service-desk.js#L826) for `click`. · Owner: hydrateTicketEquipment@802
- [panel.addEventListener argument 2 · 833:54](../../interface/service-desk.js#L833) — Supplied to `panel.addEventListener` at [833](../../interface/service-desk.js#L833) for `ticket-refresh`. · Owner: hydrateTicketEquipment@802
- [openTicketWindow · 838:5](../../interface/service-desk.js#L838) — Builds template markup using `'service-desk/dialog'`. · Owner: IIFE@2 · Called from L859,962
- [showTicketError · 845:5](../../interface/service-desk.js#L845) · Owner: IIFE@2 · Called from L905,929,994,1147,1197,1219,1243,1263,1303,1317,1347,1395
- [ticketDialogActive · 851:5](../../interface/service-desk.js#L851) · Owner: IIFE@2 · Called from L84,867,927,951,956,971,990,1181,1186,1195,1204,1212,1218,1252,1261,1307,1317,1376,1393
- [openCreateTicket · 855:5](../../interface/service-desk.js#L855) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · Called from L1406,1407,1408
- [equipment.map argument 1 · 869:34](../../interface/service-desk.js#L869) — Supplied to `equipment.map` at L869. · Owner: openCreateTicket@855
- [shared.equipment.map argument 1 · 870:41](../../interface/service-desk.js#L870) — Supplied to `shared.equipment.map` at L870. · Owner: openCreateTicket@855
- [choices.findIndex argument 1 · 873:66](../../interface/service-desk.js#L873) — Supplied to `choices.findIndex` at L873. · Owner: openCreateTicket@855
- [choices.map argument 1 · 876:82](../../interface/service-desk.js#L876) — Supplied to `choices.map` at L876. · Owner: openCreateTicket@855
- [categories.map argument 1 · 878:79](../../interface/service-desk.js#L878) — Supplied to `categories.map` at L878. · Owner: openCreateTicket@855
- [updateConfidentiality · 908:47](../../interface/service-desk.js#L908) · Owner: openCreateTicket@855 · Called from L919,921
- [form.addEventListener argument 2 · 920:49](../../interface/service-desk.js#L920) — Supplied to `form.addEventListener` at [920](../../interface/service-desk.js#L920) for `change`. · Owner: openCreateTicket@855
- [updateTicketSoftware · 934:5](../../interface/service-desk.js#L934) · Owner: IIFE@2 · Called from L923
- [software.map argument 1 · 952:88](../../interface/service-desk.js#L952) — Supplied to `software.map` at L952. · Owner: updateTicketSoftware@934
- [openTicketDetails · 960:5](../../interface/service-desk.js#L960) · Owner: IIFE@2 · Called from L1411,1473
- [refreshTicketDetails · 968:5](../../interface/service-desk.js#L968) · Owner: IIFE@2 · Called from L965,1390,1394
- [ticketFact · 999:5](../../interface/service-desk.js#L999) · Owner: IIFE@2 · Called from L1008,1009,1010,1011,1012,1015,1016,1017,1032,1033,1034,1035,1038,1039,1040
- [renderTicketOverview · 1003:5](../../interface/service-desk.js#L1003) · Owner: IIFE@2 · Called from L1164
- [edit · 1004:22](../../interface/service-desk.js#L1004) · Owner: renderTicketOverview@1003 · Called from L1009,1011 · Other refs interface/screens/device-details.html:57,236,237; interface/screens/settings.html:146; interface/screens/device-management.html:230,277; interface/screens/devices.html:224; interface/screens/racks.html:95,121,212,280; interface/screens/ipam.html:128,181,481; interface/screens/users.html:5
- [renderEmployeeTicketOverview · 1022:5](../../interface/service-desk.js#L1022) · Owner: IIFE@2 · Called from L1182
- [ticketFileInput · 1046:5](../../interface/service-desk.js#L1046) · Owner: IIFE@2 · Called from L899,1081,1094
- [renderTicketUpdates · 1051:5](../../interface/service-desk.js#L1051) · Owner: IIFE@2 · Called from L1188
- [\['author','body','createdAt'\].some argument 1 · 1053:82](../../interface/service-desk.js#L1053) — Supplied to `['author','body','createdAt'].some` at L1053. · Owner: renderTicketUpdates@1051
- [conversation.map argument 1 · 1058:42](../../interface/service-desk.js#L1058) — Supplied to `conversation.map` at L1058. · Owner: renderTicketUpdates@1051
- [attachments.filter argument 1 · 1059:46](../../interface/service-desk.js#L1059) — Supplied to `attachments.filter` at L1059. · Owner: conversation.map argument 1@1058
- [files.map argument 1 · 1067:76](../../interface/service-desk.js#L1067) — Supplied to `files.map` at L1067. · Owner: conversation.map argument 1@1058
- [ticketHistoryText · 1099:5](../../interface/service-desk.js#L1099) · Owner: IIFE@2 · Called from L1126
- [renderTicketHistory · 1122:5](../../interface/service-desk.js#L1122) · Owner: IIFE@2 · Called from L1189
- [history.map argument 1 · 1126:59](../../interface/service-desk.js#L1126) — Supplied to `history.map` at L1126. · Owner: renderTicketHistory@1122
- [ticketActions · 1132:5](../../interface/service-desk.js#L1132) · Owner: IIFE@2 · Called from L1158,1240
- [showTicketTab · 1139:5](../../interface/service-desk.js#L1139) · Owner: IIFE@2 · Called from L988,1418,1422,1427,1449
- [tabs.map argument 1 · 1149:34](../../interface/service-desk.js#L1149) — Supplied to `tabs.map` at L1149. · Owner: showTicketTab@1139
- [ticketActions(…).map argument 1 · 1158:41](../../interface/service-desk.js#L1158) — Supplied to `ticketActions(…).map` at L1158. · Owner: showTicketTab@1139
- [history.findLast argument 1 · 1176:54](../../interface/service-desk.js#L1176) — Supplied to `history.findLast` at L1176. · Owner: showTicketTab@1139
- [messages.findLast argument 1 · 1179:55](../../interface/service-desk.js#L1179) — Supplied to `messages.findLast` at L1179. · Owner: showTicketTab@1139
- [acknowledgeDisplayed · 1202:5](../../interface/service-desk.js#L1202) · Owner: IIFE@2 · Called from L139,1192
- [ticketActionForm · 1224:5](../../interface/service-desk.js#L1224) · Owner: IIFE@2 · Called from L1287
- [ticketSelect · 1231:5](../../interface/service-desk.js#L1231) · Owner: IIFE@2 · Called from L1253,1256,1268
- [openTicketAction · 1236:5](../../interface/service-desk.js#L1236) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · Called from L1423,1424,1425
- [ticketActions(…).find argument 1 · 1240:50](../../interface/service-desk.js#L1240) — Supplied to `ticketActions(…).find` at L1240. · Owner: openTicketAction@1236
- [technicians.map argument 1 · 1254:37](../../interface/service-desk.js#L1254) — Supplied to `technicians.map` at L1254. · Owner: openTicketAction@1236
- [dialog.updates.messages.find argument 1 · 1277:58](../../interface/service-desk.js#L1277) — Supplied to `dialog.updates.messages.find` at L1277. · Owner: openTicketAction@1236
- [dialog.updates.attachments.find argument 1 · 1282:58](../../interface/service-desk.js#L1282) — Supplied to `dialog.updates.attachments.find` at L1282. · Owner: openTicketAction@1236
- [checkAssignment · 1292:37](../../interface/service-desk.js#L1292) · Owner: openTicketAction@1236 · Called from L1294
- [editTicketClassification · 1299:5](../../interface/service-desk.js#L1299) · Owner: IIFE@2 · Called from L1426
- [await requestTickets('categories').categories.map argument 1 · 1306:105](../../interface/service-desk.js#L1306) — Supplied to `await requestTickets('categories').categories.map` at L1306. · Owner: editTicketClassification@1299
- [choices.some argument 1 · 1310:44](../../interface/service-desk.js#L1310) — Supplied to `choices.some` at L1310. · Owner: editTicketClassification@1299
- [ticketAttachmentPayload · 1321:5](../../interface/service-desk.js#L1321) · Owner: IIFE@2 · Called from L1356,1370
- [files.some argument 1 · 1324:24](../../interface/service-desk.js#L1324) — Supplied to `files.some` at L1324. · Owner: ticketAttachmentPayload@1321
- [files.reduce argument 1 · 1326:26](../../interface/service-desk.js#L1326) — Supplied to `files.reduce` at L1326. · Owner: ticketAttachmentPayload@1321
- [callback · 1330:48](../../interface/service-desk.js#L1330) · Owner: ticketAttachmentPayload@1321 · No resolved direct caller
- [reader.onload · 1332:33](../../interface/service-desk.js#L1332) · Owner: callback@1330 · No resolved direct caller · Other refs interface/email-templates.js:63; interface/loader.js:101,105,109,113,117,121,125,129; interface/application.js:2108,8453,9498
- [reader.onerror · 1333:34](../../interface/service-desk.js#L1333) · Owner: callback@1330 · No resolved direct caller · Other refs interface/email-templates.js:62; interface/loader.js:100,104,108,112,116,120,124,128,143; interface/application.js:8527
- [saveTicketForm · 1341:5](../../interface/service-desk.js#L1341) · Owner: IIFE@2 · Called from L1438
- [buttons.forEach argument 1 · 1346:25](../../interface/service-desk.js#L1346) — Supplied to `buttons.forEach` at L1346. · Owner: saveTicketForm@1341
- [buttons.forEach argument 1 · 1399:29](../../interface/service-desk.js#L1399) — Supplied to `buttons.forEach` at L1399. · Owner: saveTicketForm@1341
- [document.addEventListener argument 2 · 1403:40](../../interface/service-desk.js#L1403) — Supplied to `document.addEventListener` at [1403](../../interface/service-desk.js#L1403) for `click`. · Owner: IIFE@2
- [document.addEventListener argument 2 · 1434:41](../../interface/service-desk.js#L1434) — Supplied to `document.addEventListener` at [1434](../../interface/service-desk.js#L1434) for `submit`. · Owner: IIFE@2
- [document.addEventListener argument 2 · 1441:42](../../interface/service-desk.js#L1441) — Supplied to `document.addEventListener` at [1441](../../interface/service-desk.js#L1441) for `keydown`. · Owner: IIFE@2
- [closeTicketDialog · 1452:5](../../interface/service-desk.js#L1452) · Owner: IIFE@2 · No resolved direct caller
- [configure · 1464:20](../../interface/service-desk.js#L1464) · Owner: IIFE@2 · No resolved direct caller · Other refs interface/screens/settings.html:21; interface/screens/my-account.html:78
- [canRead · 1466:18](../../interface/service-desk.js#L1466) · Owner: IIFE@2 · No resolved direct caller
- [canUseEmployee · 1467:25](../../interface/service-desk.js#L1467) · Owner: IIFE@2 · No resolved direct caller
- [openLinkedTicket · 1471:27](../../interface/service-desk.js#L1471) · Owner: IIFE@2 · No resolved direct caller

## interface/sign-in.js

- [$ · 2:9](../../interface/sign-in.js#L2) · Called from L25,32,62,63,68,69,70,72,73,74,75,76,77,78,79,80,81,82,83,84,85,91,93,94,95,96,97,98,99,100,101,110,114,118,121,122,125,135,139,211,237,244,247,253,303,304,123,126,130,136,137,141,142,143,146,147,149,151,153,154,156,157,160,161,166,167,170,171,174,178,179,181,183,189,193,195,204,205,207,221,228,230,231,232,233,234,238,239,245,248,249,250,270,283,284,285,286,287,288,290,291,292,293,296,298,305,310
- [applySignInTheme · 5:1](../../interface/sign-in.js#L5) · Called from L15
- [clearPasswordField · 24:1](../../interface/sign-in.js#L24) · Called from L29,126,152,177,181,188,193,312
- [clearPasswordChange · 28:1](../../interface/sign-in.js#L28) · Called from L126,166,170,312
- [showMfaQr · 31:1](../../interface/sign-in.js#L31) · Called from L147,149,179
- [showSession · 40:1](../../interface/sign-in.js#L40) — Coordinates the request calls and response handling listed below. · Called from L104,185
- [request · 55:1](../../interface/sign-in.js#L55) — Coordinates the request calls and response handling listed below. · Called from L147,149,151,156,163,174,176,278 · Other refs interface/screens/device-details.html:137,147; interface/screens/device-management.html:193; interface/screens/racks.html:303; interface/screens/my-account.html:5,78,108,111
- [display · 61:1](../../interface/sign-in.js#L61) · Called from L106,123,126,147,149,152,158,166,170,178,183,189,303,305 · Other refs interface/screens/settings.html:202; interface/screens/device-inventory.html:28; interface/screens/device-management.html:271; interface/screens/racks.html:14; interface/screens/ipam.html:119; interface/screens/users.html:59; interface/screens/my-account.html:21,54,55,63,66,69,82,84
- [$(…).querySelectorAll(…).forEach argument 1 · 74:68](../../interface/sign-in.js#L74) — Supplied to `$(…).querySelectorAll(…).forEach` at L74. · Owner: display@61
- [IIFE · 103:2](../../interface/sign-in.js#L103) — Supplied to `<immediately invoked function>` at L103.
- [$(…).addEventListener argument 2 · 122:43](../../interface/sign-in.js#L122) — Supplied to `$(…).addEventListener` at [122](../../interface/sign-in.js#L122) for `click`.
- [$(…).addEventListener argument 2 · 125:45](../../interface/sign-in.js#L125) — Supplied to `$(…).addEventListener` at [125](../../interface/sign-in.js#L125) for `click`.
- [document.querySelectorAll(…).forEach argument 1 · 128:52](../../interface/sign-in.js#L128) — Supplied to `document.querySelectorAll(…).forEach` at L128.
- [button.addEventListener argument 2 · 129:34](../../interface/sign-in.js#L129) — Supplied to `button.addEventListener` at [129](../../interface/sign-in.js#L129) for `click`. · Owner: document.querySelectorAll(…).forEach argument 1@128
- [$(…).addEventListener argument 2 · 135:36](../../interface/sign-in.js#L135) — Supplied to `$(…).addEventListener` at [135](../../interface/sign-in.js#L135) for `input`.
- [$(…).addEventListener argument 2 · 139:37](../../interface/sign-in.js#L139) — Supplied to `$(…).addEventListener` at [139](../../interface/sign-in.js#L139) for `submit`.
- [$(…).elements.token.addEventListener argument 2 · 211:68](../../interface/sign-in.js#L211) — Supplied to `$(…).elements.token.addEventListener` at [211](../../interface/sign-in.js#L211) for `paste`.
- [showRecoveryFeedback · 220:1](../../interface/sign-in.js#L220) · Called from L250,261,265,271,288,293,296
- [resetRecoveryFlow · 225:1](../../interface/sign-in.js#L225) · Called from L63,241,245,249
- [$(…).addEventListener argument 2 · 237:50](../../interface/sign-in.js#L237) — Supplied to `$(…).addEventListener` at [237](../../interface/sign-in.js#L237) for `toggle`.
- [$(…).addEventListener argument 2 · 244:45](../../interface/sign-in.js#L244) — Supplied to `$(…).addEventListener` at [244](../../interface/sign-in.js#L244) for `click`.
- [$(…).addEventListener argument 2 · 247:47](../../interface/sign-in.js#L247) — Supplied to `$(…).addEventListener` at [247](../../interface/sign-in.js#L247) for `click`.
- [$(…).addEventListener argument 2 · 253:34](../../interface/sign-in.js#L253) — Supplied to `$(…).addEventListener` at [253](../../interface/sign-in.js#L253) for `submit`.
- [$(…).addEventListener argument 2 · 303:47](../../interface/sign-in.js#L303) — Supplied to `$(…).addEventListener` at [303](../../interface/sign-in.js#L303) for `click`.
- [$(…).addEventListener argument 2 · 304:54](../../interface/sign-in.js#L304) — Supplied to `$(…).addEventListener` at [304](../../interface/sign-in.js#L304) for `click`.
- [clearRequiredMfaDisplay · 309:1](../../interface/sign-in.js#L309) · Called from L126,152,312
- [window.addEventListener argument 2 · 312:36](../../interface/sign-in.js#L312) — Supplied to `window.addEventListener` at [312](../../interface/sign-in.js#L312) for `pagehide`.

## interface/staff-directory.js

Uses shared [`escapeHtml`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L40).

- [IIFE · 4:2](../../interface/staff-directory.js#L4) — Supplied to `<immediately invoked function>` at L4.
- [displayDeviceType · 11:27](../../interface/staff-directory.js#L11) · Owner: IIFE@4 · Called from L137
- [displayName · 12:21](../../interface/staff-directory.js#L12) · Owner: IIFE@4 · Called from L28,34,129,402 · Other refs interface/screens/users.html:59; interface/screens/my-account.html:41
- [departmentName · 13:24](../../interface/staff-directory.js#L13) · Owner: IIFE@4 · Called from L27,28,34
- [departments.find argument 1 · 13:45](../../interface/staff-directory.js#L13) — Supplied to `departments.find` at L13. · Owner: departmentName@13
- [isAdministrator · 14:25](../../interface/staff-directory.js#L14) · Owner: IIFE@4 · Called from L27,28,29,34,48,79,260,324,389,398,399,403
- [canReadStaff · 15:22](../../interface/staff-directory.js#L15) · Owner: IIFE@4 · Called from L171,215,216,234,260,378
- [canEditStaff · 16:22](../../interface/staff-directory.js#L16) · Owner: IIFE@4 · Called from L28,29,34,221,260,372,373,384,398,400,498
- [canReadDepartments · 17:28](../../interface/staff-directory.js#L17) · Owner: IIFE@4 · Called from L217,220,221,231,282,287,370
- [canEditDepartments · 18:28](../../interface/staff-directory.js#L18) · Owner: IIFE@4 · Called from L95,155,329,413,415,419,428,433
- [icon · 19:3](../../interface/staff-directory.js#L19) · Owner: IIFE@4 · Called from L68,100 · Other refs interface/screens/device-details.html:224; interface/screens/settings.html:140,202; interface/screens/device-management.html:252; interface/screens/devices.html:154,173,199,273,275; interface/screens/audit-trail.html:5,6,7; interface/screens/users.html:50,52,54,56
- [button · 20:3](../../interface/staff-directory.js#L20) · Owner: IIFE@4 · Called from L28,29,34,42,43,91,95,129,139,152,155,274,499 · Other refs interface/screens/device-details.html:5,6,12,25,54,106,107,113,118,125,130,133,153,154,164,165,194,195,217,218,222,224,242,246; interface/screens/navigation.html:11,12,15,16,19,20,23,26,27,30,33,35,36,48; interface/screens/settings.html:1,24,25,26,27,28,29,41,45,57,64,102,110,120,122,123,138,142,143,160,161,162,164,165,174,186,202,204,218,219,232,233,234,244,267,284,301,302,315,334; interface/screens/device-inventory.html:3; interface/screens/migration.html:14,19,27; interface/screens/dashboard.html:7,15,45,55,56,57,107,111,113,116,167,181,201,227,248,249,250,251,260,275,284,287,297; interface/screens/device-management.html:4,26,27,32,33,43,44,52,56,69,70,80,81,87,95,109,110,114,124,126,130,138,139,147,156,159,165,167,177,183,191,199,200,203,213,217,220,221,223,228,230,233,235,237,242,245,246,248,267,269,271,273,275,277,281,286; interface/screens/devices.html:21,23,25,29,36,44,51,57,65,74,91,92,93,94,95,116,128,142,143,158,173,177,188,222,224,225,226,245,258,259; interface/screens/racks.html:1,14,60,66,78,91,95,101,106,108,117,119,121,123,126,143,156,165,194,212,223,224,233,249,250,259,275,280,282,285,299,303,305; interface/screens/shared.html:1,3,17,24,31,51,63,69,122,133,141,152,157,159,161,169; interface/screens/audit-trail.html:2,5,6,7,22,58; interface/screens/ipam.html:20,28,33,60,96,99,102,110,117,132,136,153,178,180,181,183,187,206,208,209,210,211,212,213,245,246,315,347,348,356,365,372,417,418,436,461,462,468,483,488,489; interface/screens/users.html:21,28,32,48; interface/screens/service-desk.html:8,53,80,81,93,96,97,112,137,138,149,155; interface/screens/my-account.html:12,14,15,17,18,34,42,47,54,56,57,58,59,64,71,72,73,74,75,76,77,78,79,80,81,84,92,96,102,111,116,121
- [badge · 21:3](../../interface/staff-directory.js#L21) · Owner: IIFE@4 · Called from L28,34,79,80,95,129,155 · Other refs interface/screens/dashboard.html:3,14,187,188,189; interface/screens/devices.html:4; interface/screens/racks.html:3; interface/screens/users.html:25,26,78
- [header · 22:3](../../interface/staff-directory.js#L22) · Owner: IIFE@4 · Called from L29,34,91,95,152,155 · Other refs interface/screens/device-details.html:49,55,185,188,224; interface/screens/navigation.html:46,48,49; interface/screens/settings.html:20; interface/screens/dashboard.html:142; interface/screens/device-management.html:267,269,271,273,275,277; interface/screens/devices.html:60,184,193; interface/screens/racks.html:14; interface/screens/shared.html:15,16,17,22,23,24,29,30,31,36,37; interface/screens/audit-trail.html:2; interface/screens/ipam.html:122; interface/screens/users.html:38; interface/screens/service-desk.html:3,9,88,94,146,152; interface/screens/my-account.html:12
- [renderStaffDirectory · 25:1](../../interface/staff-directory.js#L25) · Owner: IIFE@4 · Called from L248,471
- [staff.filter argument 1 · 27:30](../../interface/staff-directory.js#L27) — Supplied to `staff.filter` at L27. · Owner: renderStaffDirectory@25
- [visible.map argument 1 · 28:26](../../interface/staff-directory.js#L28) — Supplied to `visible.map` at L28. · Owner: renderStaffDirectory@25
- [departments.find argument 1 · 28:596](../../interface/staff-directory.js#L28) — Supplied to `departments.find` at L28. · Owner: visible.map argument 1@28
- [detailRow · 31:1](../../interface/staff-directory.js#L31) · Owner: IIFE@4 · Called from L34,41,42,122,123
- [renderStaffDetails · 32:1](../../interface/staff-directory.js#L32) · Owner: IIFE@4 · Called from L236
- [staff.find argument 1 · 33:27](../../interface/staff-directory.js#L33) — Supplied to `staff.find` at L33. · Owner: renderStaffDetails@32
- [renderStaffLogin · 36:1](../../interface/staff-directory.js#L36) · Owner: IIFE@4 · Called from L34
- [config.accountList(…).find argument 1 · 37:43](../../interface/staff-directory.js#L37) — Supplied to `config.accountList(…).find` at L37. · Owner: renderStaffLogin@36
- [account.accessDetails.roles.map argument 1 · 39:49](../../interface/staff-directory.js#L39) — Supplied to `account.accessDetails.roles.map` at L39. · Owner: renderStaffLogin@36
- [field · 46:1](../../interface/staff-directory.js#L46) · Owner: IIFE@4 · Called from L49,73,83,85,86 · Other refs interface/screens/device-details.html:16,20,21,36,39,59,60,69,92,94,102,103,104,109,118,119,120,121,125,130,222,224,251,252,254; interface/screens/settings.html:1,79,80,81,86,87,93,94,99,110,197,199,200,202,203,265,266,283,299,323,324,340; interface/screens/device-management.html:18,22,37,60,62,64,74,101,103,134,173,179,209,255,258,284; interface/screens/devices.html:21,138,148,231,243,251,265,267,269,271; interface/screens/racks.html:137,237,238,239,240,242,243,263,264,265,266,267,268,269,270,288,289,290,292,293,294,295; interface/screens/shared.html:126,127,128,129,136,145,146,148; interface/screens/audit-trail.html:18,19,20,21,28,61; interface/screens/ipam.html:321,324,327,334,338,377,386,389,392,395,398,402,408,430,443,450,453,471,472,473,474,475,477,478,479,480,481; interface/screens/users.html:11,13,34,35,36,59,70,71; interface/screens/service-desk.html:29,30; interface/screens/my-account.html:1,3,38,39,40,41,42,64,92,96,110,114,121
- [sharedStaffField · 47:1](../../interface/staff-directory.js#L47) · Owner: IIFE@4 · Called from L70,71
- [equipmentAccessGuidance · 57:1](../../interface/staff-directory.js#L57) · Owner: IIFE@4 · Called from L90,481
- [renderStaffForm · 60:1](../../interface/staff-directory.js#L60) · Owner: IIFE@4 · Called from L245
- [departments.filter argument 1 · 67:36](../../interface/staff-directory.js#L67) — Supplied to `departments.filter` at L67. · Owner: renderStaffForm@60
- [departments.filter(…).map argument 1 · 67:93](../../interface/staff-directory.js#L67) — Supplied to `departments.filter(…).map` at L67. · Owner: renderStaffForm@60
- [cardHeading · 68:21](../../interface/staff-directory.js#L68) · Owner: renderStaffForm@60 · Called from L69,89
- [renderDepartments · 94:1](../../interface/staff-directory.js#L94) · Owner: IIFE@4 · Called from L232
- [departments.map argument 1 · 95:433](../../interface/staff-directory.js#L95) — Supplied to `departments.map` at L95. · Owner: renderDepartments@94
- [departmentCard · 99:3](../../interface/staff-directory.js#L99) · Owner: IIFE@4 · Called from L125,139,148
- [departmentNotice · 102:3](../../interface/staff-directory.js#L102) · Owner: IIFE@4 · Called from L128,130,134,139,148,152
- [departmentDate · 105:3](../../interface/staff-directory.js#L105) · Owner: IIFE@4 · Called from L114,137,138,147
- [departmentTable · 109:3](../../interface/staff-directory.js#L109) · Owner: IIFE@4 · Called from L130,139,148
- [headings.map argument 1 · 110:97](../../interface/staff-directory.js#L110) — Supplied to `headings.map` at L110. · Owner: departmentTable@109
- [departmentAssignmentRows · 112:3](../../interface/staff-directory.js#L112) · Owner: IIFE@4 · Called from L139
- [departmentDetails.assignments?.history||\[\].flatMap argument 1 · 114:65](../../interface/staff-directory.js#L114) — Supplied to `departmentDetails.assignments?.history&#124;&#124;[].flatMap` at L114. · Owner: departmentAssignmentRows@112
- [departmentDetails.assignments?.assetMovements||\[\].map argument 1 · 114:479](../../interface/staff-directory.js#L114) — Supplied to `departmentDetails.assignments?.assetMovements&#124;&#124;[].map` at L114. · Owner: departmentAssignmentRows@112
- [departmentDetails.assignments?.history||\[\].flatMap(…).concat(…).map argument 1 · 114:618](../../interface/staff-directory.js#L114) — Supplied to `departmentDetails.assignments?.history&#124;&#124;[].flatMap(…).concat(…).map` at L114. · Owner: departmentAssignmentRows@112
- [renderDepartmentOverview · 116:3](../../interface/staff-directory.js#L116) · Owner: IIFE@4 · Called from L154
- [assignments.assetCurrent||\[\].reduce argument 1 · 120:103](../../interface/staff-directory.js#L120) — Supplied to `assignments.assetCurrent&#124;&#124;[].reduce` at L120. · Owner: renderDepartmentOverview@116
- [metrics.map argument 1 · 125:286](../../interface/staff-directory.js#L125) — Supplied to `metrics.map` at L125. · Owner: renderDepartmentOverview@116
- [renderDepartmentStaff · 127:3](../../interface/staff-directory.js#L127) · Owner: IIFE@4 · Called from L154
- [departmentDetails.people.map argument 1 · 129:45](../../interface/staff-directory.js#L129) — Supplied to `departmentDetails.people.map` at L129. · Owner: renderDepartmentStaff@127
- [renderDepartmentEquipment · 132:3](../../interface/staff-directory.js#L132) · Owner: IIFE@4 · Called from L154
- [data.current.map argument 1 · 135:33](../../interface/staff-directory.js#L135) — Supplied to `data.current.map` at L135. · Owner: renderDepartmentEquipment@132
- [departmentDetails.devices.find argument 1 · 136:51](../../interface/staff-directory.js#L136) — Supplied to `departmentDetails.devices.find` at L136. · Owner: data.current.map argument 1@135
- [data.assetCurrent||\[\].map argument 1 · 138:45](../../interface/staff-directory.js#L138) — Supplied to `data.assetCurrent&#124;&#124;[].map` at L138. · Owner: renderDepartmentEquipment@132
- [renderDepartmentHistory · 141:3](../../interface/staff-directory.js#L141) · Owner: IIFE@4 · Called from L154
- [departmentDetails.history||\[\].flatMap argument 1 · 142:65](../../interface/staff-directory.js#L142) — Supplied to `departmentDetails.history&#124;&#124;[].flatMap` at L142. · Owner: renderDepartmentHistory@141
- [event.changes||\[\].filter argument 1 · 142:99](../../interface/staff-directory.js#L142) — Supplied to `event.changes&#124;&#124;[].filter` at L142. · Owner: departmentDetails.history&#124;&#124;\[\].flatMap argument 1@142
- [event.changes||\[\].filter(…).map argument 1 · 142:175](../../interface/staff-directory.js#L142) — Supplied to `event.changes&#124;&#124;[].filter(…).map` at L142. · Owner: departmentDetails.history&#124;&#124;\[\].flatMap argument 1@142
- [directoryRows.map argument 1 · 143:38](../../interface/staff-directory.js#L143) — Supplied to `directoryRows.map` at L143. · Owner: renderDepartmentHistory@141
- [departmentDetails.assignments?.history||\[\].flatMap argument 1 · 143:171](../../interface/staff-directory.js#L143) — Supplied to `departmentDetails.assignments?.history&#124;&#124;[].flatMap` at L143. · Owner: renderDepartmentHistory@141
- [departmentDetails.assignments?.assetMovements||\[\].map argument 1 · 145:78](../../interface/staff-directory.js#L145) — Supplied to `departmentDetails.assignments?.assetMovements&#124;&#124;[].map` at L145. · Owner: renderDepartmentHistory@141
- [activity.sort argument 1 · 146:19](../../interface/staff-directory.js#L146) — Supplied to `activity.sort` at L146. · Owner: renderDepartmentHistory@141
- [activity.map argument 1 · 147:29](../../interface/staff-directory.js#L147) — Supplied to `activity.map` at L147. · Owner: renderDepartmentHistory@141
- [renderDepartmentDetails · 150:3](../../interface/staff-directory.js#L150) · Owner: IIFE@4 · Called from L232
- [tabs.map argument 1 · 155:621](../../interface/staff-directory.js#L155) — Supplied to `tabs.map` at L155. · Owner: renderDepartmentDetails@150
- [tabs.map argument 1 · 155:965](../../interface/staff-directory.js#L155) — Supplied to `tabs.map` at L155. · Owner: renderDepartmentDetails@150
- [selectDepartmentTab · 157:3](../../interface/staff-directory.js#L157) · Owner: IIFE@4 · Called from L369,493
- [loadDepartmentDetails · 163:3](../../interface/staff-directory.js#L163) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L257,354,370,431,503
- [people.value.filter argument 1 · 177:78](../../interface/staff-directory.js#L177) — Supplied to `people.value.filter` at L177. · Owner: loadDepartmentDetails@163
- [request · 189:3](../../interface/staff-directory.js#L189) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L169,172,173,203,216,281,282,320,353,391,403,418,431,435 · Other refs interface/screens/device-details.html:137,147; interface/screens/device-management.html:193; interface/screens/racks.html:303; interface/screens/my-account.html:5,78,108,111
- [readAll · 200:3](../../interface/staff-directory.js#L200) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L171,215,217,282
- [refresh · 210:3](../../interface/staff-directory.js#L210) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L256,325,354,403,431,435
- [render · 228:3](../../interface/staff-directory.js#L228) · Owner: IIFE@4 · No resolved direct caller · Other refs interface/screens/dashboard.html:102,111,113,118,120,126,131,134,138,140; interface/screens/device-management.html:52,54,56,87,89,91,93,95,97,126,128,130,132,147,149,151,153,155,161,251; interface/screens/devices.html:19,21,23,25,27,29,31,33,51,53,55,60,83,234,238,241,265,267,269,271; interface/screens/racks.html:82,84,111,113,115,117,119,121,123,125,137,139; interface/screens/shared.html:15,22,29,36,43,45,47,49,51,53,59,69,71,75,80,82,88,93,98,157; interface/screens/ipam.html:16,18,35,37,51,53,70,113,132,134,136,138,146,148,163,177,187,189,191,193,195,204,206,208,215,279; interface/screens/users.html:7,9,11,13,15,17,19,21; interface/screens/my-account.html:88,90,92,94,96
- [staff.find argument 1 · 235:29](../../interface/staff-directory.js#L235) — Supplied to `staff.find` at L235. · Owner: render@228
- [enter · 250:3](../../interface/staff-directory.js#L250) · Owner: IIFE@4 · No resolved direct caller · Other refs interface/screens/settings.html:213,240; interface/screens/users.html:71; interface/screens/my-account.html:115
- [openStaffWorkspace · 259:3](../../interface/staff-directory.js#L259) · Owner: IIFE@4 · No resolved direct caller
- [staff.find argument 1 · 261:47](../../interface/staff-directory.js#L261) — Supplied to `staff.find` at L261. · Owner: openStaffWorkspace@259
- [redraw · 268:3](../../interface/staff-directory.js#L268) · Owner: IIFE@4 · Called from L159,165,186,265,290,325,368,371,372,381,398,386,403,478
- [showStaffConflict · 269:3](../../interface/staff-directory.js#L269) · Owner: IIFE@4 · Called from L408,453
- [refreshStaffRecord · 277:3](../../interface/staff-directory.js#L277) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L375
- [readAll(…).then argument 1 · 282:75](../../interface/staff-directory.js#L282) — Supplied to `readAll(…).then` at L282. · Owner: refreshStaffRecord@277
- [staff.map argument 1 · 285:21](../../interface/staff-directory.js#L285) — Supplied to `staff.map` at L285. · Owner: refreshStaffRecord@277
- [saveStaff · 293:3](../../interface/staff-directory.js#L293) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L443
- [\['firstName','lastName','email'\].filter argument 1 · 299:15](../../interface/staff-directory.js#L299) — Supplied to `['firstName','lastName','email'].filter` at L298. · Owner: saveStaff@293
- [\['firstName','lastName','email'\].filter(…).map argument 1 · 299:58](../../interface/staff-directory.js#L299) — Supplied to `['firstName','lastName','email'].filter(…).map` at L298. · Owner: saveStaff@293
- [staff.find argument 1 · 301:31](../../interface/staff-directory.js#L301) — Supplied to `staff.find` at L301. · Owner: saveStaff@293
- [staff.find argument 1 · 309:31](../../interface/staff-directory.js#L309) — Supplied to `staff.find` at L309. · Owner: saveStaff@293
- [staff.map argument 1 · 322:24](../../interface/staff-directory.js#L322) — Supplied to `staff.map` at L322. · Owner: saveStaff@293
- [config.reloadAccounts(…).catch argument 1 · 324:79](../../interface/staff-directory.js#L324) — Supplied to `config.reloadAccounts(…).catch` at L324. · Owner: saveStaff@293
- [openDepartmentDialog · 328:3](../../interface/staff-directory.js#L328) · Owner: IIFE@4 · Called from L413,423
- [closeDepartmentDialog · 339:3](../../interface/staff-directory.js#L339) · Owner: IIFE@4 · Called from L354,427,431,435,495
- [\[...document.querySelectorAll('#main-content \[data-staff-action\]')\].find argument 1 · 346:96](../../interface/staff-directory.js#L346) — Supplied to `[...document.querySelectorAll('#main-content [data-staff-action]')].find` at L346. · Owner: closeDepartmentDialog@339
- [saveDepartment · 350:3](../../interface/staff-directory.js#L350) — Coordinates the request calls and response handling listed below. · Owner: IIFE@4 · Called from L443
- [configure · 357:3](../../interface/staff-directory.js#L357) · Owner: IIFE@4 · No resolved direct caller · Other refs interface/screens/settings.html:21; interface/screens/my-account.html:78
- [document.addEventListener argument 2 · 362:37](../../interface/staff-directory.js#L362) — Supplied to `document.addEventListener` at [362](../../interface/staff-directory.js#L362) for `click`. · Owner: IIFE@4
- [refreshStaffRecord(…).catch argument 1 · 375:41](../../interface/staff-directory.js#L375) — Supplied to `refreshStaffRecord(…).catch` at L375. · Owner: document.addEventListener argument 2@362
- [refreshStaffRecord(…).catch(…).finally argument 1 · 375:94](../../interface/staff-directory.js#L375) — Supplied to `refreshStaffRecord(…).catch(…).finally` at L375. · Owner: document.addEventListener argument 2@362
- [staff.find argument 1 · 377:29](../../interface/staff-directory.js#L377) — Supplied to `staff.find` at L377. · Owner: document.addEventListener argument 2@362
- [showForm · 385:22](../../interface/staff-directory.js#L385) · Owner: document.addEventListener argument 2@362 · Called from L389,394
- [request(…).then argument 1 · 391:71](../../interface/staff-directory.js#L391) — Supplied to `request(…).then` at L391. · Owner: document.addEventListener argument 2@362
- [staff.map argument 1 · 393:25](../../interface/staff-directory.js#L393) — Supplied to `staff.map` at L393. · Owner: request(…).then argument 1@391
- [request(…).then(…).catch argument 1 · 395:16](../../interface/staff-directory.js#L395) — Supplied to `request(…).then(…).catch` at L391. · Owner: document.addEventListener argument 2@362
- [request(…).then(…).catch(…).finally argument 1 · 395:69](../../interface/staff-directory.js#L395) — Supplied to `request(…).then(…).catch(…).finally` at L391. · Owner: document.addEventListener argument 2@362
- [request(…).then argument 1 · 403:110](../../interface/staff-directory.js#L403) — Supplied to `request(…).then` at L403. · Owner: document.addEventListener argument 2@362
- [request(…).then(…).catch argument 1 · 403:304](../../interface/staff-directory.js#L403) — Supplied to `request(…).then(…).catch` at L403. · Owner: document.addEventListener argument 2@362
- [managedDepartments.find argument 1 · 414:46](../../interface/staff-directory.js#L414) — Supplied to `managedDepartments.find` at L414. · Owner: document.addEventListener argument 2@362
- [request(…).then argument 1 · 418:69](../../interface/staff-directory.js#L418) — Refresh the Department record before opening its management dialogue. · Supplied to `request(…).then` at L418. · Owner: document.addEventListener argument 2@362
- [managedDepartments.find argument 1 · 420:46](../../interface/staff-directory.js#L420) — Supplied to `managedDepartments.find` at L420. · Owner: request(…).then argument 1@418
- [request(…).then(…).catch argument 1 · 424:16](../../interface/staff-directory.js#L424) — Supplied to `request(…).then(…).catch` at L418. · Owner: document.addEventListener argument 2@362
- [request(…).then(…).catch(…).finally argument 1 · 424:69](../../interface/staff-directory.js#L424) — Supplied to `request(…).then(…).catch(…).finally` at L418. · Owner: document.addEventListener argument 2@362
- [request(…).then argument 1 · 431:80](../../interface/staff-directory.js#L431) — Supplied to `request(…).then` at L431. · Owner: document.addEventListener argument 2@362
- [request(…).then(…).catch argument 1 · 431:241](../../interface/staff-directory.js#L431) — Supplied to `request(…).then(…).catch` at L431. · Owner: document.addEventListener argument 2@362
- [request(…).then argument 1 · 435:82](../../interface/staff-directory.js#L435) — Supplied to `request(…).then` at L435. · Owner: document.addEventListener argument 2@362
- [request(…).then(…).catch argument 1 · 435:283](../../interface/staff-directory.js#L435) — Supplied to `request(…).then(…).catch` at L435. · Owner: document.addEventListener argument 2@362
- [document.addEventListener argument 2 · 438:38](../../interface/staff-directory.js#L438) — Supplied to `document.addEventListener` at [438](../../interface/staff-directory.js#L438) for `submit`. · Owner: IIFE@4
- [form.id==='staff-record-form'?saveStaff(form):saveDepartment(form).catch argument 1 · 443:85](../../interface/staff-directory.js#L443) — Supplied to `form.id==='staff-record-form'?saveStaff(form):saveDepartment(form).catch` at L443. · Owner: document.addEventListener argument 2@438
- [form.id==='staff-record-form'?saveStaff(form):saveDepartment(form).catch(…).finally argument 1 · 455:16](../../interface/staff-directory.js#L455) — Supplied to `form.id==='staff-record-form'?saveStaff(form):saveDepartment(form).catch(…).finally` at L443. · Owner: document.addEventListener argument 2@438
- [document.addEventListener argument 2 · 457:37](../../interface/staff-directory.js#L457) — Supplied to `document.addEventListener` at [457](../../interface/staff-directory.js#L457) for `input`. · Owner: IIFE@4
- [document.addEventListener argument 2 · 477:38](../../interface/staff-directory.js#L477) — Supplied to `document.addEventListener` at [477](../../interface/staff-directory.js#L477) for `change`. · Owner: IIFE@4
- [fields.querySelectorAll(…).forEach argument 1 · 485:137](../../interface/staff-directory.js#L485) — Supplied to `fields.querySelectorAll(…).forEach` at L485. · Owner: document.addEventListener argument 2@477
- [document.addEventListener argument 2 · 488:39](../../interface/staff-directory.js#L488) — Supplied to `document.addEventListener` at [488](../../interface/staff-directory.js#L488) for `keydown`. · Owner: IIFE@4
- [getStaffMember · 496:3](../../interface/staff-directory.js#L496) · Owner: IIFE@4 · No resolved direct caller
- [staff.find argument 1 · 496:49](../../interface/staff-directory.js#L496) — Supplied to `staff.find` at L496. · Owner: getStaffMember@496
- [employmentControl · 497:3](../../interface/staff-directory.js#L497) · Owner: IIFE@4 · No resolved direct caller
- [equipmentChanged · 501:3](../../interface/staff-directory.js#L501) · Owner: IIFE@4 · No resolved direct caller

## interface/stock-intake.js

[`safe`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/stock-intake.js#L10) is a local alias for shared [`escapeHtml`](https://github.com/Caffoot/Caffoot-Lite/blob/0df8f83f475b7ab659e5bb14c007c7be8bbb2fa8/interface/loader.js#L40), not a separate definition.

- [IIFE · 3:2](../../interface/stock-intake.js#L3) — Supplied to `<immediately invoked function>` at L3.
- [displayStockType · 12:26](../../interface/stock-intake.js#L12) · Owner: IIFE@3 · Called from L45,81,102,103,127,128,130,555,615,618
- [canRead · 13:3](../../interface/stock-intake.js#L13) · Owner: IIFE@3 · Called from L246,250,258,264,324
- [canEdit · 14:3](../../interface/stock-intake.js#L14) · Owner: IIFE@3 · Called from L44,84,97,99,102,145,223,259,263,268,329,373,401,405,430,431,504,523,572,583,605,618,623,624,674,714,905,975
- [stockTodayIso · 16:3](../../interface/stock-intake.js#L16) · Owner: IIFE@3 · Called from L67,511,531,575,589,609
- [stockLabel · 22:3](../../interface/stock-intake.js#L22) · Owner: IIFE@3 · Called from L45,96,102,225,226,297,527,555,584,815,859
- [stockNotice · 23:3](../../interface/stock-intake.js#L23) · Owner: IIFE@3 · Called from L33,44,119,264,271,504,523,524,572,583,632
- [stockButton · 24:3](../../interface/stock-intake.js#L24) · Owner: IIFE@3 · Called from L76,95,96,97,102,103,144,145,219,220,271,497,498,560,574,611,615,618,623,624,633
- [stockCard · 25:3](../../interface/stock-intake.js#L25) · Owner: IIFE@3 · Called from L74,76,98,99,131,135,137,144,147,149,150,176,499,560,612,617,633
- [stockField · 26:3](../../interface/stock-intake.js#L26) · Owner: IIFE@3 · Called from L54,55,57,58,60,64,65,66,67,68,73,87,88,505,509,511,528,530,531,575,576,578,589,590,609,633
- [stockSelect · 29:3](../../interface/stock-intake.js#L29) · Owner: IIFE@3 · Called from L50,52,53,59,61,62,121,122,505,508,509,528,529,530,574,588
- [options.map argument 1 · 30:167](../../interface/stock-intake.js#L30) — Supplied to `options.map` at L30. · Owner: stockSelect@29
- [stockTable · 32:3](../../interface/stock-intake.js#L32) · Owner: IIFE@3 · Called from L86,99,103,112,149,176,229,619,624
- [headings.map argument 1 · 33:97](../../interface/stock-intake.js#L33) — Supplied to `headings.map` at L33. · Owner: stockTable@32
- [stockMetrics · 35:3](../../interface/stock-intake.js#L35) · Owner: IIFE@3 · Called from L96,271
- [\[\['Physically Held','physicallyHeld'\],\['Ready To Issue','readyToIssue'\],\['Awaiting Checks','awaiting.map argument 1 · 36:163](../../interface/stock-intake.js#L36) — Supplied to `[['Physically Held','physicallyHeld'],['Ready To Issue','readyToIssue'],['Awaiting Checks','awaiting.map` at L36. · Owner: stockMetrics@35
- [stockSpecText · 38:3](../../interface/stock-intake.js#L38) · Owner: IIFE@3 · Called from L83,102,225,226,297
- [renderStockReceipt · 43:3](../../interface/stock-intake.js#L43) · Owner: IIFE@3 · Called from L271
- [items.map argument 1 · 45:29](../../interface/stock-intake.js#L45) — Supplied to `items.map` at L45. · Owner: renderStockReceipt@43
- [renderStockDetails · 78:3](../../interface/stock-intake.js#L78) · Owner: IIFE@3 · Called from L103
- [item.units.map argument 1 · 84:32](../../interface/stock-intake.js#L84) — Supplied to `item.units.map` at L84. · Owner: renderStockDetails@78
- [item.units.filter argument 1 · 87:196](../../interface/stock-intake.js#L87) — Supplied to `item.units.filter` at L87. · Owner: renderStockDetails@78
- [information.map argument 1 · 98:137](../../interface/stock-intake.js#L98) — Supplied to `information.map` at L98. · Owner: renderStockDetails@78
- [renderStockInventory · 101:3](../../interface/stock-intake.js#L101) · Owner: IIFE@3 · Called from L271
- [items.filter(…).map argument 1 · 102:56](../../interface/stock-intake.js#L102) — Supplied to `items.filter(…).map` at L102. · Owner: renderStockInventory@101
- [stockReportNumber · 105:3](../../interface/stock-intake.js#L105) · Owner: IIFE@3 · Called from L108,127,130,133,134,146,137,142,145,148
- [stockReportMetric · 106:3](../../interface/stock-intake.js#L106) · Owner: IIFE@3 · Called from L124
- [stockReportTable · 111:3](../../interface/stock-intake.js#L111) · Owner: IIFE@3 · Called from L130,134,143
- [stockReportBar · 114:3](../../interface/stock-intake.js#L114) · Owner: IIFE@3 · Called from L127
- [renderStockOverview · 118:3](../../interface/stock-intake.js#L118) · Owner: IIFE@3 · Called from L271
- [report.categories.map argument 1 · 121:127](../../interface/stock-intake.js#L121) — Supplied to `report.categories.map` at L121. · Owner: renderStockOverview@118
- [report.distribution.reduce argument 1 · 125:42](../../interface/stock-intake.js#L125) — Supplied to `report.distribution.reduce` at L125. · Owner: renderStockOverview@118
- [report.distribution.map argument 1 · 126:48](../../interface/stock-intake.js#L126) — Supplied to `report.distribution.map` at L126. · Owner: renderStockOverview@118
- [report.distribution.map argument 1 · 130:145](../../interface/stock-intake.js#L130) — Supplied to `report.distribution.map` at L130. · Owner: renderStockOverview@118
- [Object.entries(…).map argument 1 · 137:249](../../interface/stock-intake.js#L137) — Supplied to `Object.entries(…).map` at L137. · Owner: renderStockOverview@118
- [report.movements.reduce argument 1 · 140:47](../../interface/stock-intake.js#L140) — Supplied to `report.movements.reduce` at L140. · Owner: renderStockOverview@118
- [Object.values(…).reduce argument 1 · 140:97](../../interface/stock-intake.js#L140) — Supplied to `Object.values(…).reduce` at L140. · Owner: report.movements.reduce argument 1@140
- [report.movements.map argument 1 · 141:203](../../interface/stock-intake.js#L141) — Supplied to `report.movements.map` at L141. · Owner: renderStockOverview@118
- [Object.entries(…).map argument 1 · 141:316](../../interface/stock-intake.js#L141) — Supplied to `Object.entries(…).map` at L141. · Owner: report.movements.map argument 1@141
- [Object.entries(…).map argument 1 · 141:669](../../interface/stock-intake.js#L141) — Supplied to `Object.entries(…).map` at L141. · Owner: renderStockOverview@118
- [report.movements.map argument 1 · 142:45](../../interface/stock-intake.js#L142) — Supplied to `report.movements.map` at L142. · Owner: renderStockOverview@118
- [Object.values(…).map argument 1 · 142:167](../../interface/stock-intake.js#L142) — Supplied to `Object.values(…).map` at L142. · Owner: report.movements.map argument 1@142
- [report.items.filter argument 1 · 145:40](../../interface/stock-intake.js#L145) — Supplied to `report.items.filter` at L145. · Owner: renderStockOverview@118
- [report.items.filter(…).map argument 1 · 145:63](../../interface/stock-intake.js#L145) — Supplied to `report.items.filter(…).map` at L145. · Owner: renderStockOverview@118
- [report.recentActivity.map argument 1 · 148:50](../../interface/stock-intake.js#L148) — Supplied to `report.recentActivity.map` at L148. · Owner: renderStockOverview@118
- [stockInventoryMatches · 152:3](../../interface/stock-intake.js#L152) · Owner: IIFE@3 · No resolved direct caller
- [Object.entries(…).some argument 1 · 159:119](../../interface/stock-intake.js#L159) — Supplied to `Object.entries(…).some` at L159. · Owner: stockInventoryMatches@152
- [item.units.some argument 1 · 160:87](../../interface/stock-intake.js#L160) — Supplied to `item.units.some` at L160. · Owner: stockInventoryMatches@152
- [stockRegisteredMatches · 163:3](../../interface/stock-intake.js#L163) · Owner: IIFE@3 · No resolved direct caller
- [\['ready','awaiting_checks','awaiting_preparation'\].some argument 1 · 168:110](../../interface/stock-intake.js#L168) — Supplied to `['ready','awaiting_checks','awaiting_preparation'].some` at L168. · Owner: stockRegisteredMatches@163
- [renderStockAssignments · 173:3](../../interface/stock-intake.js#L173) · Owner: IIFE@3 · Called from L103
- [issues.filter argument 1 · 175:34](../../interface/stock-intake.js#L175) — Supplied to `issues.filter` at L175. · Owner: renderStockAssignments@173
- [deviceAssignments.filter argument 1 · 175:144](../../interface/stock-intake.js#L175) — Supplied to `deviceAssignments.filter` at L175. · Owner: renderStockAssignments@173
- [rows.map argument 1 · 176:159](../../interface/stock-intake.js#L176) — Supplied to `rows.map` at L176. · Owner: renderStockAssignments@173
- [stockMovementMatches · 178:3](../../interface/stock-intake.js#L178) · Owner: IIFE@3 · No resolved direct caller
- [items.find argument 1 · 184:29](../../interface/stock-intake.js#L184) — Supplied to `items.find` at L184. · Owner: stockMovementMatches@178
- [registeredDevices.find argument 1 · 184:94](../../interface/stock-intake.js#L184) — Supplied to `registeredDevices.find` at L184. · Owner: stockMovementMatches@178
- [drillStockReport · 189:3](../../interface/stock-intake.js#L189) · Owner: IIFE@3 · Called from L390
- [stockDateText · 200:3](../../interface/stock-intake.js#L200) · Owner: IIFE@3 · Called from L205,630
- [stockDate · 204:3](../../interface/stock-intake.js#L204) · Owner: IIFE@3 · Called from L123,142,148,176,225,226,623
- [stockRecordedDate · 206:3](../../interface/stock-intake.js#L206) · Owner: IIFE@3 · Called from L225,623,630,632
- [stockCheckLabel · 213:3](../../interface/stock-intake.js#L213) · Owner: IIFE@3 · Called from L225,226,623
- [receiptSupplierCell · 214:3](../../interface/stock-intake.js#L214) · Owner: IIFE@3 · Called from L225
- [renderStockHistory · 222:3](../../interface/stock-intake.js#L222) · Owner: IIFE@3 · Called from L271
- [receipts.map argument 1 · 224:36](../../interface/stock-intake.js#L224) — Supplied to `receipts.map` at L224. · Owner: renderStockHistory@222
- [row.units||\[\].map argument 1 · 225:796](../../interface/stock-intake.js#L225) — Supplied to `row.units&#124;&#124;[].map` at L225. · Owner: receipts.map argument 1@224
- [changes.map argument 1 · 226:31](../../interface/stock-intake.js#L226) — Supplied to `changes.map` at L226. · Owner: renderStockHistory@222
- [clearStock · 231:3](../../interface/stock-intake.js#L231) · Owner: IIFE@3 · Called from L240,246,258
- [stockRequest · 236:3](../../interface/stock-intake.js#L236) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L249,253,323,363,673,688,721,871,895,971
- [refreshStock · 245:3](../../interface/stock-intake.js#L245) · Owner: IIFE@3 · Called from L260,364,383,410,429,412,471,725,729,971,979
- [enterStock · 257:3](../../interface/stock-intake.js#L257) · Owner: IIFE@3 · No resolved direct caller
- [renderStock · 262:3](../../interface/stock-intake.js#L262) · Owner: IIFE@3 · No resolved direct caller
- [items.reduce argument 1 · 266:30](../../interface/stock-intake.js#L266) — Supplied to `items.reduce` at L266. · Owner: renderStock@262
- [registeredDevices.filter argument 1 · 267:50](../../interface/stock-intake.js#L267) — Supplied to `registeredDevices.filter` at L267. · Owner: renderStock@262
- [\['ready','awaiting_checks','awaiting_preparation'\].reduce argument 1 · 267:167](../../interface/stock-intake.js#L267) — Supplied to `['ready','awaiting_checks','awaiting_preparation'].reduce` at L267. · Owner: renderStock@262
- [tabs.map argument 1 · 270:74](../../interface/stock-intake.js#L270) — Supplied to `tabs.map` at L270. · Owner: renderStock@262
- [receiptTracking · 273:3](../../interface/stock-intake.js#L273) · Owner: IIFE@3 · Called from L280,359
- [items.find argument 1 · 274:76](../../interface/stock-intake.js#L274) — Supplied to `items.find` at L274. · Owner: receiptTracking@273
- [hydrateStock · 276:3](../../interface/stock-intake.js#L276) · Owner: IIFE@3 · Called from L451,462,473,1009
- [items.find argument 1 · 296:29](../../interface/stock-intake.js#L296) — Supplied to `items.find` at L296. · Owner: hydrateStock@276
- [\[...readiness.querySelectorAll('\[name="readyUnitIds"\]:checked')\].map argument 1 · 302:91](../../interface/stock-intake.js#L302) — Supplied to `[...readiness.querySelectorAll('[name="readyUnitIds"]:checked')].map` at L302. · Owner: hydrateStock@276
- [item.units.some argument 1 · 312:51](../../interface/stock-intake.js#L312) — Supplied to `item.units.some` at L312. · Owner: hydrateStock@276
- [item.units.some argument 1 · 313:51](../../interface/stock-intake.js#L313) — Supplied to `item.units.some` at L313. · Owner: hydrateStock@276
- [openStockDetails · 320:3](../../interface/stock-intake.js#L320) · Owner: IIFE@3 · Called from L438
- [submitStock · 328:3](../../interface/stock-intake.js#L328) · Owner: IIFE@3 · Called from L460
- [items.find argument 1 · 345:31](../../interface/stock-intake.js#L345) — Supplied to `items.find` at L345. · Owner: submitStock@328
- [document.addEventListener argument 2 · 369:37](../../interface/stock-intake.js#L369) — Supplied to `document.addEventListener` at [369](../../interface/stock-intake.js#L369) for `click`. · Owner: IIFE@3
- [\[...document.querySelectorAll('\[data-select-receipt-supplier\]:checked')\].map argument 1 · 375:88](../../interface/stock-intake.js#L375) — Supplied to `[...document.querySelectorAll('[data-select-receipt-supplier]:checked')].map` at L375. · Owner: document.addEventListener argument 2@369
- [receipts.filter argument 1 · 377:39](../../interface/stock-intake.js#L377) — Supplied to `receipts.filter` at L377. · Owner: document.addEventListener argument 2@369
- [receipts.filter(…).map argument 1 · 378:14](../../interface/stock-intake.js#L378) — Supplied to `receipts.filter(…).map` at L377. · Owner: document.addEventListener argument 2@369
- [refresh · 382:50](../../interface/stock-intake.js#L382) · Owner: document.addEventListener argument 2@369 · No resolved direct caller
- [openStockCorrection(…).catch argument 1 · 402:54](../../interface/stock-intake.js#L402) — Supplied to `openStockCorrection(…).catch` at L402. · Owner: document.addEventListener argument 2@369
- [leaveStockCorrection argument 1 · 406:28](../../interface/stock-intake.js#L406) — Supplied to `leaveStockCorrection` at L406. · Owner: document.addEventListener argument 2@369
- [openStockCorrection(…).catch argument 1 · 406:91](../../interface/stock-intake.js#L406) — Supplied to `openStockCorrection(…).catch` at L406. · Owner: leaveStockCorrection argument 1@406
- [leaveStockCorrection argument 1 · 412:28](../../interface/stock-intake.js#L412) — Supplied to `leaveStockCorrection` at L412. · Owner: document.addEventListener argument 2@369
- [config.cancelHandover argument 2 · 414:149](../../interface/stock-intake.js#L414) — Supplied to `config.cancelHandover` at L414. · Owner: document.addEventListener argument 2@369
- [config.cancelStockForm argument 2 · 420:35](../../interface/stock-intake.js#L420) — Supplied to `config.cancelStockForm` at L420. · Owner: document.addEventListener argument 2@369
- [openStockDetails(…).catch argument 1 · 438:180](../../interface/stock-intake.js#L438) — Supplied to `openStockDetails(…).catch` at L438. · Owner: document.addEventListener argument 2@369
- [document.addEventListener argument 2 · 454:38](../../interface/stock-intake.js#L454) — Supplied to `document.addEventListener` at [454](../../interface/stock-intake.js#L454) for `submit`. · Owner: IIFE@3
- [submitStockCorrection(…).catch argument 1 · 456:77](../../interface/stock-intake.js#L456) — Supplied to `submitStockCorrection(…).catch` at L456. · Owner: document.addEventListener argument 2@454
- [form.matches('#stock-receipt-form,#stock-readiness-form')?submitStock(form):submitStockCirculation(f.catch argument 1 · 460:200](../../interface/stock-intake.js#L460) — Supplied to `form.matches('#stock-receipt-form,#stock-readiness-form')?submitStock(form):submitStockCirculation(f.catch` at L460. · Owner: document.addEventListener argument 2@454
- [document.addEventListener argument 2 · 462:37](../../interface/stock-intake.js#L462) — Supplied to `document.addEventListener` at [462](../../interface/stock-intake.js#L462) for `input`. · Owner: IIFE@3
- [document.addEventListener argument 2 · 463:38](../../interface/stock-intake.js#L463) — Supplied to `document.addEventListener` at [463](../../interface/stock-intake.js#L463) for `change`. · Owner: IIFE@3
- [document.addEventListener argument 2 · 474:37](../../interface/stock-intake.js#L474) — Supplied to `document.addEventListener` at [474](../../interface/stock-intake.js#L474) for `reset`. · Owner: IIFE@3
- [document.addEventListener argument 2 · 478:39](../../interface/stock-intake.js#L478) — Supplied to `document.addEventListener` at [478](../../interface/stock-intake.js#L478) for `keydown`. · Owner: IIFE@3
- [leaveStockCorrection argument 1 · 488:26](../../interface/stock-intake.js#L488) — Supplied to `leaveStockCorrection` at L488. · Owner: document.addEventListener argument 2@478
- [stockStateLabel · 490:5](../../interface/stock-intake.js#L490) · Owner: IIFE@3 · Called from L84,623,849
- [stockUnitState · 491:3](../../interface/stock-intake.js#L491) · Owner: IIFE@3 · Called from L84
- [\['written_off','issued','ready','awaiting_preparation','awaiting_checks'\].find argument 1 · 491:119](../../interface/stock-intake.js#L491) — Supplied to `['written_off','issued','ready','awaiting_preparation','awaiting_checks'].find` at L491. · Owner: stockUnitState@491
- [stockNote · 492:3](../../interface/stock-intake.js#L492) · Owner: IIFE@3 · Called from L511,532,578,590,611
- [stockWorkflowForm · 493:3](../../interface/stock-intake.js#L493) · Owner: IIFE@3 · Called from L512,533,579,592
- [stockIssueReady · 501:3](../../interface/stock-intake.js#L501) · Owner: IIFE@3 · Called from L527,546,810
- [item.units.filter argument 1 · 501:136](../../interface/stock-intake.js#L501) — Supplied to `item.units.filter` at L501. · Owner: stockIssueReady@501
- [renderDeviceReissue · 502:3](../../interface/stock-intake.js#L502) · Owner: IIFE@3 · Called from L271,984
- [reissueDevices.map argument 1 · 505:197](../../interface/stock-intake.js#L505) — Supplied to `reissueDevices.map` at L505. · Owner: renderDeviceReissue@502
- [stockExistingIssueLabel · 515:3](../../interface/stock-intake.js#L515) · Owner: IIFE@3 · Called from L529,818
- [renderStockIssue · 522:3](../../interface/stock-intake.js#L522) · Owner: IIFE@3 · Called from L271
- [items.map argument 1 · 527:29](../../interface/stock-intake.js#L527) — Supplied to `items.map` at L527. · Owner: renderStockIssue@522
- [stockContext.existingIssues||\[\].map argument 1 · 529:335](../../interface/stock-intake.js#L529) — Supplied to `stockContext.existingIssues&#124;&#124;[].map` at L529. · Owner: renderStockIssue@522
- [editStockIssue · 536:3](../../interface/stock-intake.js#L536) · Owner: IIFE@3 · Called from L396,911
- [showStockIssueConfirmation · 542:3](../../interface/stock-intake.js#L542) · Owner: IIFE@3 · Called from L908
- [items.find argument 1 · 544:27](../../interface/stock-intake.js#L544) — Supplied to `items.find` at L544. · Owner: showStockIssueConfirmation@542
- [\[...form.querySelectorAll('\[name="issueUnitIds"\]:checked')\].map argument 1 · 548:84](../../interface/stock-intake.js#L548) — Supplied to `[...form.querySelectorAll('[name="issueUnitIds"]:checked')].map` at L548. · Owner: showStockIssueConfirmation@542
- [item.units.filter argument 1 · 549:35](../../interface/stock-intake.js#L549) — Supplied to `item.units.filter` at L549. · Owner: showStockIssueConfirmation@542
- [units.some argument 1 · 550:79](../../interface/stock-intake.js#L550) — Supplied to `units.some` at L550. · Owner: showStockIssueConfirmation@542
- [units.map argument 1 · 554:30](../../interface/stock-intake.js#L554) — Supplied to `units.map` at L554. · Owner: showStockIssueConfirmation@542
- [stockReturnSources · 564:3](../../interface/stock-intake.js#L564) · Owner: IIFE@3 · Called from L573,646,756
- [deviceChoices.find argument 1 · 566:39](../../interface/stock-intake.js#L566) — Supplied to `deviceChoices.find` at L566. · Owner: stockReturnSources@564
- [issues.filter argument 1 · 569:30](../../interface/stock-intake.js#L569) — Supplied to `issues.filter` at L569. · Owner: stockReturnSources@564
- [issues.filter(…).map argument 1 · 569:62](../../interface/stock-intake.js#L569) — Supplied to `issues.filter(…).map` at L569. · Owner: stockReturnSources@564
- [deviceAssignments.map argument 1 · 569:130](../../interface/stock-intake.js#L569) — Supplied to `deviceAssignments.map` at L569. · Owner: stockReturnSources@564
- [renderStockReturn · 571:3](../../interface/stock-intake.js#L571) · Owner: IIFE@3 · Called from L271
- [sources.map argument 1 · 573:131](../../interface/stock-intake.js#L573) — Supplied to `sources.map` at L573. · Owner: renderStockReturn@571
- [renderStockWriteOff · 582:3](../../interface/stock-intake.js#L582) · Owner: IIFE@3 · Called from L271
- [items.map argument 1 · 584:33](../../interface/stock-intake.js#L584) — Supplied to `items.map` at L584. · Owner: renderStockWriteOff@582
- [issues.filter argument 1 · 585:24](../../interface/stock-intake.js#L585) — Supplied to `issues.filter` at L585. · Owner: renderStockWriteOff@582
- [issues.filter(…).map argument 1 · 585:83](../../interface/stock-intake.js#L585) — Supplied to `issues.filter(…).map` at L585. · Owner: renderStockWriteOff@582
- [deviceChoices.filter argument 1 · 586:56](../../interface/stock-intake.js#L586) — Supplied to `deviceChoices.filter` at L586. · Owner: renderStockWriteOff@582
- [deviceChoices.filter(…).map argument 1 · 586:96](../../interface/stock-intake.js#L586) — Supplied to `deviceChoices.filter(…).map` at L586. · Owner: renderStockWriteOff@582
- [stockPreparationRequirement · 595:3](../../interface/stock-intake.js#L595) · Owner: IIFE@3 · Called from L606,827
- [renderStockPreparation · 602:3](../../interface/stock-intake.js#L602) · Owner: IIFE@3 · Called from L99,618
- [item.units.filter argument 1 · 603:49](../../interface/stock-intake.js#L603) — Supplied to `item.units.filter` at L603. · Owner: renderStockPreparation@602
- [units.map argument 1 · 607:51](../../interface/stock-intake.js#L607) — Supplied to `units.map` at L607. · Owner: renderStockPreparation@602
- [renderRegisteredStock · 614:3](../../interface/stock-intake.js#L614) · Owner: IIFE@3 · Called from L103
- [registeredDevices.filter(…).map argument 1 · 615:69](../../interface/stock-intake.js#L615) — Supplied to `registeredDevices.filter(…).map` at L615. · Owner: renderRegisteredStock@614
- [\['ready','awaiting_checks','awaiting_preparation'\].reduce argument 1 · 615:293](../../interface/stock-intake.js#L615) — Supplied to `['ready','awaiting_checks','awaiting_preparation'].reduce` at L615. · Owner: registeredDevices.filter(…).map argument 1@615
- [registeredDevices.find argument 1 · 616:41](../../interface/stock-intake.js#L616) — Supplied to `registeredDevices.find` at L616. · Owner: renderRegisteredStock@614
- [reissueDevices.some argument 1 · 618:474](../../interface/stock-intake.js#L618) — Supplied to `reissueDevices.some` at L618. · Owner: renderRegisteredStock@614
- [renderStockMovements · 621:3](../../interface/stock-intake.js#L621) · Owner: IIFE@3 · Called from L271
- [movements.filter(…).map argument 1 · 623:59](../../interface/stock-intake.js#L623) — Supplied to `movements.filter(…).map` at L623. · Owner: renderStockMovements@621
- [Object.entries(…).filter argument 1 · 623:1110](../../interface/stock-intake.js#L623) — Supplied to `Object.entries(…).filter` at L623. · Owner: movements.filter(…).map argument 1@623
- [Object.entries(…).filter(…).map argument 1 · 623:1228](../../interface/stock-intake.js#L623) — Supplied to `Object.entries(…).filter(…).map` at L623. · Owner: movements.filter(…).map argument 1@623
- [renderStockCorrection · 626:3](../../interface/stock-intake.js#L626) · Owner: IIFE@3 · Called from L624
- [details.map argument 1 · 631:32](../../interface/stock-intake.js#L631) — Supplied to `details.map` at L631. · Owner: renderStockCorrection@626
- [selected.history.map argument 1 · 632:104](../../interface/stock-intake.js#L632) — Supplied to `selected.history.map` at L632. · Owner: renderStockCorrection@626
- [renderCorrectionImpact · 635:3](../../interface/stock-intake.js#L635) · Owner: IIFE@3 · Called from L633,691,708
- [labels.map argument 1 · 637:27](../../interface/stock-intake.js#L637) — Supplied to `labels.map` at L637. · Owner: renderCorrectionImpact@635
- [stockReturnCorrectionEntry · 640:3](../../interface/stock-intake.js#L640) · Owner: IIFE@3 · Called from L401,835
- [movements.find argument 1 · 641:61](../../interface/stock-intake.js#L641) — Supplied to `movements.find` at L641. · Owner: stockReturnCorrectionEntry@640
- [restoreStockReturn · 643:3](../../interface/stock-intake.js#L643) · Owner: IIFE@3 · Called from L999
- [sources.some argument 1 · 647:33](../../interface/stock-intake.js#L647) — Supplied to `sources.some` at L647. · Owner: restoreStockReturn@643
- [sources.map argument 1 · 648:108](../../interface/stock-intake.js#L648) — Supplied to `sources.map` at L648. · Owner: restoreStockReturn@643
- [closeStockCorrection · 655:3](../../interface/stock-intake.js#L655) · Owner: IIFE@3 · No resolved direct caller
- [leaveStockCorrection · 661:3](../../interface/stock-intake.js#L661) · Owner: IIFE@3 · Called from L406,408,411,412,480,487,488,750
- [proceed · 663:19](../../interface/stock-intake.js#L663) · Owner: leaveStockCorrection@661 · Called from L668
- [config.cancelStockForm argument 2 · 664:85](../../interface/stock-intake.js#L664) — Supplied to `config.cancelStockForm` at L664. · Owner: proceed@663
- [openStockCorrection · 670:3](../../interface/stock-intake.js#L670) · Owner: IIFE@3 · Called from L402,406,730
- [stockCorrectionValues · 680:3](../../interface/stock-intake.js#L680) · Owner: IIFE@3 · Called from L685,715,1016
- [previewStockCorrection · 683:3](../../interface/stock-intake.js#L683) · Owner: IIFE@3 · Called from L711
- [scheduleStockCorrection · 703:3](../../interface/stock-intake.js#L703) · Owner: IIFE@3 · Called from L716,744,1021
- [setTimeout argument 1 · 711:32](../../interface/stock-intake.js#L711) — Supplied to `setTimeout` at L711. · Owner: scheduleStockCorrection@703
- [submitStockCorrection · 713:3](../../interface/stock-intake.js#L713) · Owner: IIFE@3 · Called from L456
- [\[...form.elements\].map argument 1 · 719:43](../../interface/stock-intake.js#L719) — Supplied to `[...form.elements].map` at L719. · Owner: submitStockCorrection@713
- [controls.forEach argument 1 · 719:97](../../interface/stock-intake.js#L719) — Supplied to `controls.forEach` at L719. · Owner: submitStockCorrection@713
- [controls.forEach argument 1 · 740:65](../../interface/stock-intake.js#L740) — Supplied to `controls.forEach` at L740. · Owner: submitStockCorrection@713
- [document.addEventListener argument 2 · 744:37](../../interface/stock-intake.js#L744) — Supplied to `document.addEventListener` at [744](../../interface/stock-intake.js#L744) for `input`. · Owner: IIFE@3
- [document.addEventListener argument 2 · 745:37](../../interface/stock-intake.js#L745) — Supplied to `document.addEventListener` at [745](../../interface/stock-intake.js#L745) for `click`. · Owner: IIFE@3
- [leaveStockCorrection argument 1 · 750:26](../../interface/stock-intake.js#L750) — Supplied to `leaveStockCorrection` at L750. · Owner: document.addEventListener argument 2@745
- [window.addEventListener argument 2 · 752:42](../../interface/stock-intake.js#L752) — Supplied to `window.addEventListener` at [752](../../interface/stock-intake.js#L752) for `beforeunload`. · Owner: IIFE@3
- [stockSelectedReturn · 756:3](../../interface/stock-intake.js#L756) · Owner: IIFE@3 · Called from L400,824,948
- [stockReturnSources(…).find argument 1 · 756:71](../../interface/stock-intake.js#L756) — Supplied to `stockReturnSources(…).find` at L756. · Owner: stockSelectedReturn@756
- [stockSelectedWriteOff · 757:3](../../interface/stock-intake.js#L757) · Owner: IIFE@3 · Called from L843,953
- [items.find argument 1 · 759:48](../../interface/stock-intake.js#L759) — Supplied to `items.find` at L759. · Owner: stockSelectedWriteOff@757
- [issues.find argument 1 · 759:95](../../interface/stock-intake.js#L759) — Supplied to `issues.find` at L759. · Owner: stockSelectedWriteOff@757
- [deviceChoices.find argument 1 · 759:144](../../interface/stock-intake.js#L759) — Supplied to `deviceChoices.find` at L759. · Owner: stockSelectedWriteOff@757
- [hydrateStockCirculation · 761:3](../../interface/stock-intake.js#L761) · Owner: IIFE@3 · Called from L277,883,889,900,986
- [reissueDevices.find argument 1 · 765:50](../../interface/stock-intake.js#L765) — Supplied to `reissueDevices.find` at L765. · Owner: hydrateStockCirculation@761
- [items.find argument 1 · 810:29](../../interface/stock-intake.js#L810) — Supplied to `items.find` at L810. · Owner: hydrateStockCirculation@761
- [item.units.filter argument 1 · 811:169](../../interface/stock-intake.js#L811) — Supplied to `item.units.filter` at L811. · Owner: hydrateStockCirculation@761
- [item.units.filter(…).map argument 1 · 811:211](../../interface/stock-intake.js#L811) — Supplied to `item.units.filter(…).map` at L811. · Owner: hydrateStockCirculation@761
- [stockContext.existingIssues||\[\].find argument 1 · 818:74](../../interface/stock-intake.js#L818) — Supplied to `stockContext.existingIssues&#124;&#124;[].find` at L818. · Owner: hydrateStockCirculation@761
- [\['ready','awaiting_checks','awaiting_preparation'\].map argument 1 · 844:168](../../interface/stock-intake.js#L844) — Supplied to `['ready','awaiting_checks','awaiting_preparation'].map` at L844. · Owner: hydrateStockCirculation@761
- [item.units.filter argument 1 · 844:201](../../interface/stock-intake.js#L844) — Supplied to `item.units.filter` at L844. · Owner: \['ready','awaiting_checks','awaiting_preparation'\].map argument 1@844
- [Object.entries(…).filter argument 1 · 847:53](../../interface/stock-intake.js#L847) — Supplied to `Object.entries(…).filter` at L847. · Owner: hydrateStockCirculation@761
- [options.map argument 1 · 849:63](../../interface/stock-intake.js#L849) — Supplied to `options.map` at L849. · Owner: hydrateStockCirculation@761
- [item.units.filter argument 1 · 852:63](../../interface/stock-intake.js#L852) — Supplied to `item.units.filter` at L852. · Owner: hydrateStockCirculation@761
- [units.map argument 1 · 854:166](../../interface/stock-intake.js#L854) — Supplied to `units.map` at L854. · Owner: hydrateStockCirculation@761
- [loadHandoverRecipients · 865:3](../../interface/stock-intake.js#L865) · Owner: IIFE@3 · Called from L796
- [recipients.filter argument 1 · 879:27](../../interface/stock-intake.js#L879) — Supplied to `recipients.filter` at L879. · Owner: loadHandoverRecipients@865
- [recipients.filter(…).map argument 1 · 880:16](../../interface/stock-intake.js#L880) — Supplied to `recipients.filter(…).map` at L879. · Owner: loadHandoverRecipients@865
- [loadStockRecipients · 892:3](../../interface/stock-intake.js#L892) · Owner: IIFE@3 · Called from L799,820
- [result.recipients.map argument 1 · 898:122](../../interface/stock-intake.js#L898) — Supplied to `result.recipients.map` at L898. · Owner: loadStockRecipients@892
- [result.recipients.some argument 1 · 899:33](../../interface/stock-intake.js#L899) — Supplied to `result.recipients.some` at L899. · Owner: loadStockRecipients@892
- [submitStockCirculation · 903:3](../../interface/stock-intake.js#L903) · Owner: IIFE@3 · Called from L460
- [reissueDevices.find argument 1 · 928:42](../../interface/stock-intake.js#L928) — Supplied to `reissueDevices.find` at L928. · Owner: submitStockCirculation@903
- [stockContext.existingIssues||\[\].find argument 1 · 935:63](../../interface/stock-intake.js#L935) — Supplied to `stockContext.existingIssues&#124;&#124;[].find` at L935. · Owner: submitStockCirculation@903
- [items.find argument 1 · 939:29](../../interface/stock-intake.js#L939) — Supplied to `items.find` at L939. · Owner: submitStockCirculation@903
- [\[...form.elements\].map argument 1 · 970:95](../../interface/stock-intake.js#L970) — Supplied to `[...form.elements].map` at L970. · Owner: submitStockCirculation@903
- [controls.forEach argument 1 · 970:149](../../interface/stock-intake.js#L970) — Supplied to `controls.forEach` at L970. · Owner: submitStockCirculation@903
- [controls.forEach argument 1 · 972:71](../../interface/stock-intake.js#L972) — Supplied to `controls.forEach` at L972. · Owner: submitStockCirculation@903
- [openStockWorkflow · 974:3](../../interface/stock-intake.js#L974) · Owner: IIFE@3 · Called from L430,432,433,434
- [openDirectHandover · 981:3](../../interface/stock-intake.js#L981) · Owner: IIFE@3 · No resolved direct caller
- [prepareReceipt · 989:3](../../interface/stock-intake.js#L989) · Owner: IIFE@3 · No resolved direct caller
- [hydrateStockPage · 996:3](../../interface/stock-intake.js#L996) · Owner: IIFE@3 · No resolved direct caller
- [document.querySelectorAll(…).forEach argument 1 · 1010:91](../../interface/stock-intake.js#L1010) — Supplied to `document.querySelectorAll(…).forEach` at L1010. · Owner: hydrateStockPage@996
- [dismissHandover · 1024:3](../../interface/stock-intake.js#L1024) · Owner: IIFE@3 · No resolved direct caller
- [configureStock · 1025:3](../../interface/stock-intake.js#L1025) · Owner: IIFE@3 · No resolved direct caller

## interface/suppliers.js

- [IIFE · 3:2](../../interface/suppliers.js#L3) — Supplied to `<immediately invoked function>` at L3.
- [supplierTabs · 13:24](../../interface/suppliers.js#L13) · Owner: IIFE@3 · Called from L333,1110
- [tabs.filter argument 1 · 13:42](../../interface/suppliers.js#L13) — Supplied to `tabs.filter` at L13. · Owner: supplierTabs@13
- [safe · 18:16](../../interface/suppliers.js#L18) · Owner: IIFE@3 · Called from L30,33,36,40,42,49,54,58,59,69,82,84,88,95,136,140,141,161,163,181,182,197,201,202,205,206,220,223,227,232,234,262,279,307,308,309,342,581,586,608,707,711,734,735,737,743,748,751,746,857,944 · Other refs interface/screens/settings.html:46,61; interface/screens/migration.html:1,7; interface/screens/shared.html:53,61,161,169
- [icon · 19:16](../../interface/suppliers.js#L19) · Owner: IIFE@3 · Called from L68,106,259,336 · Other refs interface/screens/device-details.html:224; interface/screens/settings.html:140,202; interface/screens/device-management.html:252; interface/screens/devices.html:154,173,199,273,275; interface/screens/audit-trail.html:5,6,7; interface/screens/users.html:50,52,54,56
- [displayEquipmentType · 20:32](../../interface/suppliers.js#L20) · Owner: IIFE@3 · Called from L308,317
- [editable · 21:20](../../interface/suppliers.js#L21) · Owner: IIFE@3 · Called from L104,121,154,167,169,172,188,204,246,250,255,330,522,532,708,713,715,736,744,1006,1056
- [list · 22:16](../../interface/suppliers.js#L22) · Owner: IIFE@3 · Called from L23,710 · Other refs interface/screens/device-details.html:106,107,130,161; interface/screens/settings.html:41,148,149,150,151,173,225,270,279,287; interface/screens/device-inventory.html:3; interface/screens/device-management.html:185,267,269,271,273,275,277,283; interface/screens/devices.html:74,76,248; interface/screens/racks.html:10; interface/screens/shared.html:162; interface/screens/audit-trail.html:29; interface/screens/ipam.html:46,101,179; interface/screens/users.html:31,38,39; interface/screens/service-desk.html:52,103,108,127
- [locationAddress · 23:27](../../interface/suppliers.js#L23) · Owner: IIFE@3 · Called from L142,165
- [labelStatus · 24:23](../../interface/suppliers.js#L24) · Owner: IIFE@3 · Called from L25
- [badge · 25:17](../../interface/suppliers.js#L25) · Owner: IIFE@3 · Called from L97,161,164,180,332,707,858 · Other refs interface/screens/dashboard.html:3,14,187,188,189; interface/screens/devices.html:4; interface/screens/racks.html:3; interface/screens/users.html:25,26,78
- [findContact · 26:23](../../interface/suppliers.js#L26) · Owner: IIFE@3 · Called from L200,719,910,922,972,1004,1010
- [supplier.contacts.find argument 1 · 26:52](../../interface/suppliers.js#L26) — Supplied to `supplier.contacts.find` at L26. · Owner: findContact@26
- [findLocation · 27:24](../../interface/suppliers.js#L27) · Owner: IIFE@3 · Called from L116,891,910,1009
- [supplier.locations.find argument 1 · 27:54](../../interface/suppliers.js#L27) — Supplied to `supplier.locations.find` at L27. · Owner: findLocation@27
- [findNote · 28:20](../../interface/suppliers.js#L28) · Owner: IIFE@3 · Called from L911,1013
- [supplier.notes.find argument 1 · 28:46](../../interface/suppliers.js#L28) — Supplied to `supplier.notes.find` at L28. · Owner: findNote@28
- [options · 29:19](../../interface/suppliers.js#L29) · Owner: IIFE@3 · Called from L64,756,762,826 · Other refs interface/screens/device-details.html:109,115; interface/screens/settings.html:3; interface/screens/device-management.html:29,106,284
- [entries.map argument 1 · 29:54](../../interface/suppliers.js#L29) — Supplied to `entries.map` at L29. · Owner: options@29
- [button · 32:3](../../interface/suppliers.js#L32) · Owner: IIFE@3 · Called from L97,104,123,125,130,154,162,167,169,172,182,188,203,204,246,250,255,285,298,310,330,331,341,342,617,639,708,713,736,757,759,760,859,860,864 · Other refs interface/screens/device-details.html:5,6,12,25,54,106,107,113,118,125,130,133,153,154,164,165,194,195,217,218,222,224,242,246; interface/screens/navigation.html:11,12,15,16,19,20,23,26,27,30,33,35,36,48; interface/screens/settings.html:1,24,25,26,27,28,29,41,45,57,64,102,110,120,122,123,138,142,143,160,161,162,164,165,174,186,202,204,218,219,232,233,234,244,267,284,301,302,315,334; interface/screens/device-inventory.html:3; interface/screens/migration.html:14,19,27; interface/screens/dashboard.html:7,15,45,55,56,57,107,111,113,116,167,181,201,227,248,249,250,251,260,275,284,287,297; interface/screens/device-management.html:4,26,27,32,33,43,44,52,56,69,70,80,81,87,95,109,110,114,124,126,130,138,139,147,156,159,165,167,177,183,191,199,200,203,213,217,220,221,223,228,230,233,235,237,242,245,246,248,267,269,271,273,275,277,281,286; interface/screens/devices.html:21,23,25,29,36,44,51,57,65,74,91,92,93,94,95,116,128,142,143,158,173,177,188,222,224,225,226,245,258,259; interface/screens/racks.html:1,14,60,66,78,91,95,101,106,108,117,119,121,123,126,143,156,165,194,212,223,224,233,249,250,259,275,280,282,285,299,303,305; interface/screens/shared.html:1,3,17,24,31,51,63,69,122,133,141,152,157,159,161,169; interface/screens/audit-trail.html:2,5,6,7,22,58; interface/screens/ipam.html:20,28,33,60,96,99,102,110,117,132,136,153,178,180,181,183,187,206,208,209,210,211,212,213,245,246,315,347,348,356,365,372,417,418,436,461,462,468,483,488,489; interface/screens/users.html:21,28,32,48; interface/screens/service-desk.html:8,53,80,81,93,96,97,112,137,138,149,155; interface/screens/my-account.html:12,14,15,17,18,34,42,47,54,56,57,58,59,64,71,72,73,74,75,76,77,78,79,80,81,84,92,96,102,111,116,121
- [nameButton · 35:3](../../interface/suppliers.js#L35) · Owner: IIFE@3 · Called from L95,160,180
- [header · 38:3](../../interface/suppliers.js#L38) · Owner: IIFE@3 · Called from L103,254,293,331,341 · Other refs interface/screens/device-details.html:49,55,185,188,224; interface/screens/navigation.html:46,48,49; interface/screens/settings.html:20; interface/screens/dashboard.html:142; interface/screens/device-management.html:267,269,271,273,275,277; interface/screens/devices.html:60,184,193; interface/screens/racks.html:14; interface/screens/shared.html:15,16,17,22,23,24,29,30,31,36,37; interface/screens/audit-trail.html:2; interface/screens/ipam.html:122; interface/screens/users.html:38; interface/screens/service-desk.html:3,9,88,94,146,152; interface/screens/my-account.html:12
- [sectionHeading · 45:3](../../interface/suppliers.js#L45) · Owner: IIFE@3 · Called from L152,171,187,245,318
- [table · 48:3](../../interface/suppliers.js#L48) · Owner: IIFE@3 · Called from L112,166,191,242,284,320,863 · Other refs interface/screens/settings.html:272,274,289,291; interface/screens/device-inventory.html:31,34; interface/screens/migration.html:21; interface/screens/dashboard.html:290,291,292; interface/screens/racks.html:12,14,128,130,132,134; interface/screens/audit-trail.html:24; interface/screens/ipam.html:489; interface/screens/users.html:38; interface/screens/service-desk.html:42,43,46,73,74,77,130,131,134
- [headings.map argument 1 · 50:101](../../interface/suppliers.js#L50) — Supplied to `headings.map` at L50. · Owner: table@48
- [emptyRow · 53:3](../../interface/suppliers.js#L53) · Owner: IIFE@3 · Called from L51,956,961,963,1093
- [field · 56:3](../../interface/suppliers.js#L56) · Owner: IIFE@3 · Called from L557,597,598,599,600,618,619,620,621,630,631,632,659,674,675,676,677,678,721,758,764,766,770,808,868 · Other refs interface/screens/device-details.html:16,20,21,36,39,59,60,69,92,94,102,103,104,109,118,119,120,121,125,130,222,224,251,252,254; interface/screens/settings.html:1,79,80,81,86,87,93,94,99,110,197,199,200,202,203,265,266,283,299,323,324,340; interface/screens/device-management.html:18,22,37,60,62,64,74,101,103,134,173,179,209,255,258,284; interface/screens/devices.html:21,138,148,231,243,251,265,267,269,271; interface/screens/racks.html:137,237,238,239,240,242,243,263,264,265,266,267,268,269,270,288,289,290,292,293,294,295; interface/screens/shared.html:126,127,128,129,136,145,146,148; interface/screens/audit-trail.html:18,19,20,21,28,61; interface/screens/ipam.html:321,324,327,334,338,377,386,389,392,395,398,402,408,430,443,450,453,471,472,473,474,475,477,478,479,480,481; interface/screens/users.html:11,13,34,35,36,59,70,71; interface/screens/service-desk.html:29,30; interface/screens/my-account.html:1,3,38,39,40,41,42,64,92,96,110,114,121
- [select · 62:3](../../interface/suppliers.js#L62) · Owner: IIFE@3 · Called from L109,189,211,240,241,317,622 · Other refs interface/screens/device-details.html:16,19,20,21,40,42,60,66,68,69,71,87,91,102,103,109,112,118,119,120,125,128,139,144,205,208,224; interface/screens/settings.html:1,24,25,26,27,28,29,81,123,167; interface/screens/device-inventory.html:6,10,11,14,15,18,19,22,23,25,28,30; interface/screens/dashboard.html:20,25,30,34,107,272,273; interface/screens/device-management.html:62,63,65,89,91,93,128,130,215,240,255,256,258,259,273,275; interface/screens/devices.html:269; interface/screens/racks.html:1,151,152,154,239,240,263,264,265,266,268,270,288,289,292,293,294; interface/screens/audit-trail.html:19,20,21; interface/screens/ipam.html:116,117,125,187,245,246,266,268,299,301,328,331,378,383,396,403,406,444,448,471,472,475,478,480,481; interface/screens/users.html:35,36,42,44; interface/screens/service-desk.html:21,25,63,64,65,66,71,122,123,128; interface/screens/my-account.html:14,15,17,18,54,59
- [toolSearch · 66:3](../../interface/suppliers.js#L66) · Owner: IIFE@3 · Called from L108,189
- [card · 72:3](../../interface/suppliers.js#L72) · Owner: IIFE@3 · Called from L153,155,163,213,710,712,714,751,752 · Other refs interface/screens/device-details.html:58,98,107,109,125,130; interface/screens/settings.html:34,35,52,53,55,60,61,63,66,73,74,107,108,113,114,120,121,122,123,239,240,247,256,262,263,270,271,280,281,287,288,295,298,311,318,319,327,328; interface/screens/device-inventory.html:31; interface/screens/dashboard.html:37,38,77,78,84,85,90,91,95,96,120,134,159,160,163,164,169,170,177,178,184,185,197,198,206,207,211,212,220,221,231,232,242,243,266,267; interface/screens/device-management.html:116,251,267,269,271,273,275,277,283; interface/screens/devices.html:25,31,70,71,108,109,111,115,116,121,122,124,127; interface/screens/racks.html:16,65,69,78,126,164,191,196,200,210; interface/screens/audit-trail.html:10,11,12,13,17,24,29,34,35,36,39,45; interface/screens/ipam.html:19,20,25,41,42,47,51,96,98,102,114,121; interface/screens/users.html:38; interface/screens/service-desk.html:12,34,35,36,37,42,73,130; interface/screens/my-account.html:22,23,52,56,57,58,59,64,65,66,69,82,84
- [info · 75:3](../../interface/suppliers.js#L75) · Owner: IIFE@3 · Called from L140,141,142,143,710,711,748,749,750 · Other refs interface/screens/device-details.html:23,58; interface/screens/navigation.html:4; interface/screens/settings.html:13,48,66,113,114,121,140,174,226; interface/screens/dashboard.html:185; interface/screens/device-management.html:9,267,269,271,275,277; interface/screens/devices.html:116,122,124,140; interface/screens/racks.html:228,246,272,273,297,305; interface/screens/my-account.html:17,59,66,82,84
- [webLink · 78:3](../../interface/suppliers.js#L78) · Owner: IIFE@3 · Called from L142,711
- [categoryTags · 86:3](../../interface/suppliers.js#L86) · Owner: IIFE@3 · Called from L96,143
- [catalogue.filter argument 1 · 87:29](../../interface/suppliers.js#L87) — Supplied to `catalogue.filter` at L87. · Owner: categoryTags@86
- [catalogue.filter(…).map argument 1 · 87:64](../../interface/suppliers.js#L87) — Supplied to `catalogue.filter(…).map` at L87. · Owner: categoryTags@86
- [directoryResults · 90:3](../../interface/suppliers.js#L90) · Owner: IIFE@3 · Called from L101,955
- [directory.suppliers.filter argument 1 · 92:48](../../interface/suppliers.js#L92) — Supplied to `directory.suppliers.filter` at L92. · Owner: directoryResults@90
- [matches.map argument 1 · 95:30](../../interface/suppliers.js#L95) — Supplied to `matches.map` at L95. · Owner: directoryResults@90
- [renderDirectory · 100:3](../../interface/suppliers.js#L100) · Owner: IIFE@3 · Called from L345
- [directory.categories.filter argument 1 · 102:58](../../interface/suppliers.js#L102) — Supplied to `directory.categories.filter` at L102. · Owner: renderDirectory@100
- [activeCategories.map argument 1 · 109:106](../../interface/suppliers.js#L109) — Supplied to `activeCategories.map` at L109. · Owner: renderDirectory@100
- [contactScope · 114:3](../../interface/suppliers.js#L114) · Owner: IIFE@3 · Called from L161,181,711
- [contact.locationIds.map argument 1 · 115:75](../../interface/suppliers.js#L115) — Supplied to `contact.locationIds.map` at L115. · Owner: contactScope@114
- [lifecycleActions · 120:3](../../interface/suppliers.js#L120) · Owner: IIFE@3 · Called from L135,329
- [lifecycleButtons · 134:3](../../interface/suppliers.js#L134) · Owner: IIFE@3 · Called from L168,715
- [renderOverview · 138:3](../../interface/suppliers.js#L138) · Owner: IIFE@3 · No resolved direct caller
- [supplier.locations.find argument 1 · 139:46](../../interface/suppliers.js#L139) — Supplied to `supplier.locations.find` at L139. · Owner: renderOverview@138
- [supplier.locations.filter argument 1 · 145:60](../../interface/suppliers.js#L145) — Supplied to `supplier.locations.filter` at L145. · Owner: renderOverview@138
- [supplier.contacts.filter argument 1 · 146:57](../../interface/suppliers.js#L146) — Supplied to `supplier.contacts.filter` at L146. · Owner: renderOverview@138
- [supplier.issues.filter argument 1 · 147:58](../../interface/suppliers.js#L147) — Supplied to `supplier.issues.filter` at L147. · Owner: renderOverview@138
- [\[ \['Locations', 'locations', supplier.locations.filter(item =&gt; !item.archived).length\], \['Contacts',.map argument 1 · 149:11](../../interface/suppliers.js#L149) — Supplied to `[ ['Locations', 'locations', supplier.locations.filter(item => !item.archived).length], ['Contacts',.map` at L144. · Owner: renderOverview@138
- [renderLocations · 157:3](../../interface/suppliers.js#L157) · Owner: IIFE@3 · No resolved direct caller
- [supplier.locations.map argument 1 · 158:44](../../interface/suppliers.js#L158) — Supplied to `supplier.locations.map` at L158. · Owner: renderLocations@157
- [supplier.contacts.filter argument 1 · 159:49](../../interface/suppliers.js#L159) — Supplied to `supplier.contacts.filter` at L159. · Owner: supplier.locations.map argument 1@158
- [contacts.map argument 1 · 160:33](../../interface/suppliers.js#L160) — Supplied to `contacts.map` at L160. · Owner: supplier.locations.map argument 1@158
- [contactRows · 175:3](../../interface/suppliers.js#L175) · Owner: IIFE@3 · Called from L192,963
- [supplier.contacts.filter argument 1 · 177:37](../../interface/suppliers.js#L177) — Supplied to `supplier.contacts.filter` at L177. · Owner: contactRows@175
- [supplier.contacts.filter(…).map argument 1 · 180:12](../../interface/suppliers.js#L180) — Supplied to `supplier.contacts.filter(…).map` at L177. · Owner: contactRows@175
- [renderContacts · 184:3](../../interface/suppliers.js#L184) · Owner: IIFE@3 · No resolved direct caller
- [supplier.locations.map argument 1 · 185:46](../../interface/suppliers.js#L185) — Supplied to `supplier.locations.map` at L185. · Owner: renderContacts@184
- [formatDate · 194:3](../../interface/suppliers.js#L194) · Owner: IIFE@3 · Called from L197,201,202,807
- [time · 197:16](../../interface/suppliers.js#L197) · Owner: IIFE@3 · Called from L233,282,705,734,735,743 · Other refs interface/screens/settings.html:227,250,252,253,261,276; interface/screens/my-account.html:9,73,78,96,114,121
- [noteCards · 198:3](../../interface/suppliers.js#L198) · Owner: IIFE@3 · Called from L213,712
- [notes.map argument 1 · 199:22](../../interface/suppliers.js#L199) — Supplied to `notes.map` at L199. · Owner: noteCards@198
- [renderNotes · 209:3](../../interface/suppliers.js#L209) · Owner: IIFE@3 · Called from L250
- [supplier.notes.filter argument 1 · 210:41](../../interface/suppliers.js#L210) — Supplied to `supplier.notes.filter` at L210. · Owner: renderNotes@209
- [issueCategoryName · 215:3](../../interface/suppliers.js#L215) · Owner: IIFE@3 · Called from L220,241,730
- [issueCategoryLabel · 218:3](../../interface/suppliers.js#L218) · Owner: IIFE@3 · Called from L233,280,749
- [catalogue.find argument 1 · 219:33](../../interface/suppliers.js#L219) — Supplied to `catalogue.find` at L219. · Owner: issueCategoryLabel@218
- [issueStatusBadge · 222:3](../../interface/suppliers.js#L222) · Owner: IIFE@3 · Called from L235,281,705,748
- [issueButton · 225:3](../../interface/suppliers.js#L225) · Owner: IIFE@3 · Called from L232,235,278,704,705
- [issueRows · 229:3](../../interface/suppliers.js#L229) · Owner: IIFE@3 · Called from L242,960
- [source.issues.filter argument 1 · 230:33](../../interface/suppliers.js#L230) — Supplied to `source.issues.filter` at L230. · Owner: issueRows@229
- [source.issues.filter(…).map argument 1 · 231:87](../../interface/suppliers.js#L231) — Supplied to `source.issues.filter(…).map` at L230. · Owner: issueRows@229
- [issue.contacts.map argument 1 · 234:32](../../interface/suppliers.js#L234) — Supplied to `issue.contacts.map` at L234. · Owner: source.issues.filter(…).map argument 1@231
- [issuesList · 237:3](../../interface/suppliers.js#L237) · Owner: IIFE@3 · Called from L251,256
- [issueStatuses.map argument 1 · 240:110](../../interface/suppliers.js#L240) — Supplied to `issueStatuses.map` at L240. · Owner: issuesList@237
- [source.issueCategories.map argument 1 · 241:125](../../interface/suppliers.js#L241) — Supplied to `source.issueCategories.map` at L241. · Owner: issuesList@237
- [renderNotesIssues · 244:3](../../interface/suppliers.js#L244) · Owner: IIFE@3 · No resolved direct caller
- [\['notes', 'issues'\].map argument 1 · 247:88](../../interface/suppliers.js#L247) — Supplied to `['notes', 'issues'].map` at L247. · Owner: renderNotesIssues@244
- [renderAllIssues · 253:3](../../interface/suppliers.js#L253) · Owner: IIFE@3 · Called from L344
- [dashboardIcon · 258:3](../../interface/suppliers.js#L258) · Owner: IIFE@3 · Called from L263,266
- [dashboardMetric · 261:3](../../interface/suppliers.js#L261) · Owner: IIFE@3 · Called from L272,273,274,275
- [dashboardCard · 265:3](../../interface/suppliers.js#L265) · Owner: IIFE@3 · Called from L283,296,297
- [renderPurchasing · 269:3](../../interface/suppliers.js#L269) · Owner: IIFE@3 · Called from L344
- [Object.values(…).reduce argument 1 · 271:60](../../interface/suppliers.js#L271) — Supplied to `Object.values(…).reduce` at L271. · Owner: renderPurchasing@269
- [recentCell · 276:24](../../interface/suppliers.js#L276) · Owner: renderPurchasing@269 · Called from L279,280,281,282
- [recentIssues.map argument 1 · 278:35](../../interface/suppliers.js#L278) — Supplied to `recentIssues.map` at L278. · Owner: renderPurchasing@269
- [issueStatuses.map argument 1 · 286:41](../../interface/suppliers.js#L286) — Supplied to `issueStatuses.map` at L286. · Owner: renderPurchasing@269
- [equipmentRows · 302:3](../../interface/suppliers.js#L302) · Owner: IIFE@3 · Called from L321,1093
- [supplier.equipment.records.filter argument 1 · 303:46](../../interface/suppliers.js#L303) — Supplied to `supplier.equipment.records.filter` at L303. · Owner: equipmentRows@302
- [supplier.equipment.records.filter(…).map argument 1 · 303:109](../../interface/suppliers.js#L303) — Supplied to `supplier.equipment.records.filter(…).map` at L303. · Owner: equipmentRows@302
- [renderEquipment · 313:3](../../interface/suppliers.js#L313) · Owner: IIFE@3 · No resolved direct caller
- [records.map argument 1 · 315:43](../../interface/suppliers.js#L315) — Supplied to `records.map` at L315. · Owner: renderEquipment@313
- [\[...new Set(records.map(record =&gt; record.type))\].sort argument 1 · 315:73](../../interface/suppliers.js#L315) — Supplied to `[...new Set(records.map(record => record.type))].sort` at L315. · Owner: renderEquipment@313
- [types.map argument 1 · 317:108](../../interface/suppliers.js#L317) — Supplied to `types.map` at L317. · Owner: renderEquipment@313
- [renderDetails · 325:3](../../interface/suppliers.js#L325) · Owner: IIFE@3 · Called from L343
- [supplierTabs(…).map argument 1 · 333:96](../../interface/suppliers.js#L333) — Supplied to `supplierTabs(…).map` at L333. · Owner: renderDetails@325
- [render · 339:3](../../interface/suppliers.js#L339) · Owner: IIFE@3 · No resolved direct caller · Other refs interface/screens/dashboard.html:102,111,113,118,120,126,131,134,138,140; interface/screens/device-management.html:52,54,56,87,89,91,93,95,97,126,128,130,132,147,149,151,153,155,161,251; interface/screens/devices.html:19,21,23,25,27,29,31,33,51,53,55,60,83,234,238,241,265,267,269,271; interface/screens/racks.html:82,84,111,113,115,117,119,121,123,125,137,139; interface/screens/shared.html:15,22,29,36,43,45,47,49,51,53,59,69,71,75,80,82,88,93,98,157; interface/screens/ipam.html:16,18,35,37,51,53,70,113,132,134,136,138,146,148,163,177,187,189,191,193,195,204,206,208,215,279; interface/screens/users.html:7,9,11,13,15,17,19,21; interface/screens/my-account.html:88,90,92,94,96
- [request · 350:3](../../interface/suppliers.js#L350) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L393,485,531,790,824,938,1063 · Other refs interface/screens/device-details.html:137,147; interface/screens/device-management.html:193; interface/screens/racks.html:303; interface/screens/my-account.html:5,78,108,111
- [readRoute · 359:3](../../interface/suppliers.js#L359) · Owner: IIFE@3 · Called from L1124
- [writeRoute · 365:3](../../interface/suppliers.js#L365) · Owner: IIFE@3 · Called from L371,889
- [show · 370:3](../../interface/suppliers.js#L370) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L798,928,976,982,984,987,991,1001,1115,1124 · Other refs interface/screens/migration.html:9,19; interface/screens/shared.html:121,159; interface/screens/ipam.html:132,206
- [data.categories.some argument 1 · 405:53](../../interface/suppliers.js#L405) — Supplied to `data.categories.some` at L405. · Owner: show@370
- [data.issueCategories.some argument 1 · 407:62](../../interface/suppliers.js#L407) — Supplied to `data.issueCategories.some` at L407. · Owner: show@370
- [mountEquipmentChooser · 419:3](../../interface/suppliers.js#L419) — Connects browser interaction callbacks and their local state. · Owner: IIFE@3 · Called from L571
- [value · 445:19](../../interface/suppliers.js#L445) · Owner: mountEquipmentChooser@419 · No resolved direct caller · Other refs interface/screens/device-details.html:20,36,59,60,69,88,90,92,94,102,103,104,109,112,118,119,120,121,125,140,141,142,206; interface/screens/settings.html:81,167,199,200,323,324,341; interface/screens/device-inventory.html:4,7,8,9,12,16,20,24; interface/screens/dashboard.html:21,22,23,24,31,32,33,272,273; interface/screens/device-management.html:14,19,38,61,63,65,75,89,91,93,99,102,128,130,135,151,180,256,257,259,260,261,273,275; interface/screens/devices.html:21,25,29,138,139,235,269,271; interface/screens/racks.html:237,238,240,242,243,263,264,265,269,270,289,290,292,293,295; interface/screens/audit-trail.html:10,11,12,13,19,20,21,61; interface/screens/ipam.html:125,263,299,322,325,329,330,379,380,381,382,387,390,393,399,404,409,445,446,447,451,454,471,472,473,474,475,477,479,480; interface/screens/users.html:35,36,59; interface/screens/service-desk.html:22,23,24,63,64,65,66,71,122,123,128; interface/screens/my-account.html:45
- [describe · 446:5](../../interface/suppliers.js#L446) · Owner: mountEquipmentChooser@419 · Called from L462,497,540
- [close · 450:5](../../interface/suppliers.js#L450) · Owner: mountEquipmentChooser@419 · Called from L461,504 · Other refs interface/screens/device-details.html:12,25,54,133,224; interface/screens/settings.html:1,315,334; interface/screens/dashboard.html:260; interface/screens/device-management.html:4,32,43,69,80,109,114,138,191,213,220,223,228,233,237,245,248; interface/screens/devices.html:188,226; interface/screens/racks.html:14,233,259,275,285,299,305; interface/screens/shared.html:122,133,141,152,159,161,169; interface/screens/audit-trail.html:58; interface/screens/ipam.html:315,347,356,372,436,461,468,483,488,489; interface/screens/users.html:48; interface/screens/service-desk.html:149
- [choose · 457:5](../../interface/suppliers.js#L457) · Owner: mountEquipmentChooser@419 · Called from L474 · Other refs interface/screens/device-details.html:85,125,149,211; interface/screens/settings.html:202; interface/screens/users.html:74; interface/screens/my-account.html:71,79
- [show · 464:5](../../interface/suppliers.js#L464) · Owner: mountEquipmentChooser@419 · Called from L488,498,509 · Other refs interface/screens/migration.html:9,19; interface/screens/shared.html:121,159; interface/screens/ipam.html:132,206
- [choices.filter argument 1 · 466:38](../../interface/suppliers.js#L466) — Supplied to `choices.filter` at L466. · Owner: show@464
- [matches.map argument 1 · 467:46](../../interface/suppliers.js#L467) — Supplied to `matches.map` at L467. · Owner: show@464
- [option.addEventListener argument 2 · 473:48](../../interface/suppliers.js#L473) — Supplied to `option.addEventListener` at [473](../../interface/suppliers.js#L473) for `pointerdown`. · Owner: matches.map argument 1@467
- [option.addEventListener argument 2 · 474:42](../../interface/suppliers.js#L474) — Supplied to `option.addEventListener` at [474](../../interface/suppliers.js#L474) for `click`. · Owner: matches.map argument 1@467
- [loadChoices · 482:5](../../interface/suppliers.js#L482) — Coordinates the request calls and response handling listed below. · Owner: mountEquipmentChooser@419 · Called from L493,541
- [input.addEventListener argument 2 · 493:37](../../interface/suppliers.js#L493) — Supplied to `input.addEventListener` at [493](../../interface/suppliers.js#L493) for `focus`. · Owner: mountEquipmentChooser@419
- [input.addEventListener argument 2 · 495:37](../../interface/suppliers.js#L495) — Supplied to `input.addEventListener` at [495](../../interface/suppliers.js#L495) for `input`. · Owner: mountEquipmentChooser@419
- [input.addEventListener argument 2 · 500:39](../../interface/suppliers.js#L500) — Supplied to `input.addEventListener` at [500](../../interface/suppliers.js#L500) for `keydown`. · Owner: mountEquipmentChooser@419
- [\[...listbox.children\].forEach argument 1 · 515:39](../../interface/suppliers.js#L515) — Supplied to `[...listbox.children].forEach` at L515. · Owner: input.addEventListener argument 2@500
- [add.addEventListener argument 2 · 528:37](../../interface/suppliers.js#L528) — Supplied to `add.addEventListener` at [528](../../interface/suppliers.js#L528) for `click`. · Owner: mountEquipmentChooser@419
- [openEquipmentAssignment · 545:3](../../interface/suppliers.js#L545) · Owner: IIFE@3 · No resolved direct caller
- [records.some argument 1 · 548:36](../../interface/suppliers.js#L548) — Supplied to `records.some` at L548. · Owner: openEquipmentAssignment@545
- [build · 560:12](../../interface/suppliers.js#L560) · Owner: openEquipmentAssignment@545 · No resolved direct caller
- [records.map argument 1 · 566:32](../../interface/suppliers.js#L566) — Supplied to `records.map` at L566. · Owner: build@560
- [dialog · 577:3](../../interface/suppliers.js#L577) · Owner: IIFE@3 · Called from L556,640,658,683,716,720,747,763,807,861,867,922,944 · Other refs interface/screens/device-details.html:11,48,54,224; interface/screens/settings.html:165,211,221,295,297,305; interface/screens/migration.html:1,3,5,7; interface/screens/dashboard.html:260; interface/screens/device-management.html:4; interface/screens/devices.html:183; interface/screens/racks.html:231,233,256,257,284,305; interface/screens/shared.html:122,141; interface/screens/audit-trail.html:57; interface/screens/ipam.html:315,372,436,468,488; interface/screens/users.html:48; interface/screens/service-desk.html:144,145
- [lines · 593:17](../../interface/suppliers.js#L593) · Owner: IIFE@3 · Called from L649,688,695
- [String(…).split(…).map argument 1 · 593:65](../../interface/suppliers.js#L593) — Supplied to `String(…).split(…).map` at L593. · Owner: lines@593
- [valueOf · 594:19](../../interface/suppliers.js#L594) · Owner: IIFE@3 · Called from L603,644,645,648,664,694,723,776,778,810,870
- [selectedIds · 595:23](../../interface/suppliers.js#L595) · Owner: IIFE@3 · Called from L645,696,777
- [addressFields · 596:3](../../interface/suppliers.js#L596) · Owner: IIFE@3 · Called from L636,660
- [readAddress · 602:3](../../interface/suppliers.js#L602) · Owner: IIFE@3 · Called from L645,664
- [\['address', 'city', 'postcode', 'country'\].map argument 1 · 603:78](../../interface/suppliers.js#L603) — Supplied to `['address', 'city', 'postcode', 'country'].map` at L603. · Owner: readAddress@602
- [checkList · 605:3](../../interface/suppliers.js#L605) · Owner: IIFE@3 · Called from L628,682,768
- [values.map argument 1 · 606:59](../../interface/suppliers.js#L606) — Supplied to `values.map` at L606. · Owner: checkList@605
- [formSection · 610:3](../../interface/suppliers.js#L610) · Owner: IIFE@3 · Called from L635,637,638,680,767,769
- [contactEntry · 614:3](../../interface/suppliers.js#L614) · Owner: IIFE@3 · Called from L639,1030
- [supplierForm · 624:3](../../interface/suppliers.js#L624) · Owner: IIFE@3 · Called from L532,1008
- [catalogue.filter argument 1 · 628:66](../../interface/suppliers.js#L628) — Supplied to `catalogue.filter` at L628. · Owner: supplierForm@624
- [existing.locations.find argument 1 · 633:47](../../interface/suppliers.js#L633) — Supplied to `existing.locations.find` at L633. · Owner: supplierForm@624
- [build · 642:12](../../interface/suppliers.js#L642) · Owner: supplierForm@624 · No resolved direct caller
- [\[...form.querySelectorAll('\[data-supplier-contact-entry\]')\].map argument 1 · 646:107](../../interface/suppliers.js#L646) — Supplied to `[...form.querySelectorAll('[data-supplier-contact-entry]')].map` at L646. · Owner: build@642
- [callback · 654:30](../../interface/suppliers.js#L654) · Owner: supplierForm@624 · No resolved direct caller
- [locationForm · 657:3](../../interface/suppliers.js#L657) · Owner: IIFE@3 · Called from L1009
- [build · 662:12](../../interface/suppliers.js#L662) · Owner: locationForm@657 · No resolved direct caller
- [contactForm · 669:3](../../interface/suppliers.js#L669) · Owner: IIFE@3 · Called from L1010
- [supplier.locations.filter argument 1 · 671:47](../../interface/suppliers.js#L671) — Supplied to `supplier.locations.filter` at L671. · Owner: contactForm@669
- [contact.profiles.map argument 1 · 678:80](../../interface/suppliers.js#L678) — Supplied to `contact.profiles.map` at L678. · Owner: contactForm@669
- [build · 685:12](../../interface/suppliers.js#L685) · Owner: contactForm@669 · No resolved direct caller
- [lines(…).map argument 1 · 688:58](../../interface/suppliers.js#L688) — Supplied to `lines(…).map` at L688. · Owner: build@685
- [success · 698:16](../../interface/suppliers.js#L698) · Owner: contactForm@669 · No resolved direct caller
- [contactDetails · 701:3](../../interface/suppliers.js#L701) · Owner: IIFE@3 · Called from L972,1004
- [supplier.issues.filter argument 1 · 703:44](../../interface/suppliers.js#L703) — Supplied to `supplier.issues.filter` at L703. · Owner: contactDetails@701
- [issue.contacts.some argument 1 · 703:73](../../interface/suppliers.js#L703) — Supplied to `issue.contacts.some` at L703. · Owner: supplier.issues.filter argument 1@703
- [related.map argument 1 · 704:38](../../interface/suppliers.js#L704) — Supplied to `related.map` at L704. · Owner: contactDetails@701
- [contact.profiles.map argument 1 · 711:108](../../interface/suppliers.js#L711) — Supplied to `contact.profiles.map` at L711. · Owner: contactDetails@701
- [supplier.notes.filter argument 1 · 712:115](../../interface/suppliers.js#L712) — Supplied to `supplier.notes.filter` at L712. · Owner: contactDetails@701
- [noteForm · 718:3](../../interface/suppliers.js#L718) · Owner: IIFE@3 · Called from L1011,1014
- [build · 723:16](../../interface/suppliers.js#L723) · Owner: noteForm@718 · No resolved direct caller
- [success · 724:18](../../interface/suppliers.js#L724) · Owner: noteForm@718 · No resolved direct caller
- [issueCategoryOptions · 728:3](../../interface/suppliers.js#L728) · Owner: IIFE@3 · Called from L756,826
- [company.issueCategories.filter argument 1 · 729:68](../../interface/suppliers.js#L729) — Supplied to `company.issueCategories.filter` at L729. · Owner: issueCategoryOptions@728
- [company.issueCategories.filter(…).map argument 1 · 730:12](../../interface/suppliers.js#L730) — Supplied to `company.issueCategories.filter(…).map` at L729. · Owner: issueCategoryOptions@728
- [issueUpdates · 732:3](../../interface/suppliers.js#L732) · Owner: IIFE@3 · Called from L752,769
- [issue.updates.map argument 1 · 733:31](../../interface/suppliers.js#L733) — Supplied to `issue.updates.map` at L733. · Owner: issueUpdates@732
- [issueDialog · 740:3](../../interface/suppliers.js#L740) · Owner: IIFE@3 · Called from L791,806,813,1017
- [company.contacts.filter argument 1 · 742:46](../../interface/suppliers.js#L742) — Supplied to `company.contacts.filter` at L742. · Owner: issueDialog@740
- [company.contacts.filter argument 1 · 745:46](../../interface/suppliers.js#L745) — Supplied to `company.contacts.filter` at L745. · Owner: issueDialog@740
- [company.contacts.filter(…).map argument 1 · 746:14](../../interface/suppliers.js#L746) — Supplied to `company.contacts.filter(…).map` at L745. · Owner: issueDialog@740
- [issueStatuses.map argument 1 · 762:104](../../interface/suppliers.js#L762) — Supplied to `issueStatuses.map` at L762. · Owner: issueDialog@740
- [build · 772:12](../../interface/suppliers.js#L772) · Owner: issueDialog@740 · No resolved direct caller
- [success · 781:14](../../interface/suppliers.js#L781) · Owner: issueDialog@740 · No resolved direct caller
- [openIssue · 787:3](../../interface/suppliers.js#L787) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L990
- [refreshAfterIssueSave · 796:3](../../interface/suppliers.js#L796) · Owner: IIFE@3 · Called from L782,812
- [correctIssueUpdate · 800:3](../../interface/suppliers.js#L800) · Owner: IIFE@3 · Called from L1018
- [issue.updates.find argument 1 · 803:39](../../interface/suppliers.js#L803) — Supplied to `issue.updates.find` at L803. · Owner: correctIssueUpdate@800
- [config.closeModal argument 2 · 805:30](../../interface/suppliers.js#L805) — Supplied to `config.closeModal` at [805](../../interface/suppliers.js#L805) for `False`. · Owner: correctIssueUpdate@800
- [backToIssue · 806:27](../../interface/suppliers.js#L806) · Owner: config.closeModal argument 2@805 · No resolved direct caller
- [build · 810:16](../../interface/suppliers.js#L810) · Owner: config.closeModal argument 2@805 · No resolved direct caller
- [success · 811:16](../../interface/suppliers.js#L811) · Owner: config.closeModal argument 2@805 · No resolved direct caller
- [addInlineIssueCategory · 818:3](../../interface/suppliers.js#L818) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L1025
- [toggleInlineCategory · 840:3](../../interface/suppliers.js#L840) · Owner: IIFE@3 · Called from L829,1023,1024
- [applyIssueCategories · 847:3](../../interface/suppliers.js#L847) · Owner: IIFE@3 · Called from L828,897
- [categoriesDialog · 854:3](../../interface/suppliers.js#L854) · Owner: IIFE@3 · Called from L869,898,904,924,1019,1026
- [catalogue.map argument 1 · 857:32](../../interface/suppliers.js#L857) — Supplied to `catalogue.map` at L857. · Owner: categoriesDialog@854
- [categoryForm · 866:3](../../interface/suppliers.js#L866) · Owner: IIFE@3 · Called from L1021,1027
- [restore · 869:71](../../interface/suppliers.js#L869) · Owner: categoryForm@866 · No resolved direct caller · Other refs interface/screens/device-details.html:192,213; interface/screens/navigation.html:39; interface/screens/settings.html:174,288; interface/screens/migration.html:1,5; interface/screens/device-management.html:124,277
- [build · 870:16](../../interface/suppliers.js#L870) · Owner: categoryForm@866 · No resolved direct caller
- [success · 871:18](../../interface/suppliers.js#L871) · Owner: categoryForm@866 · No resolved direct caller
- [command · 875:3](../../interface/suppliers.js#L875) · Owner: IIFE@3 · Called from L652,664,694,723,779,810,824,870,925,948 · Other refs interface/screens/settings.html:41,42,45,48
- [updateSupplier · 884:3](../../interface/suppliers.js#L884) · Owner: IIFE@3 · Called from L654,698,724,797,930
- [updateCategories · 895:3](../../interface/suppliers.js#L895) · Owner: IIFE@3 · Called from L871,927
- [data.categories.some argument 1 · 902:49](../../interface/suppliers.js#L902) — Supplied to `data.categories.some` at L902. · Owner: updateCategories@895
- [statusConfirmation · 906:3](../../interface/suppliers.js#L906) · Owner: IIFE@3 · Called from L1046
- [directory.categories.find argument 1 · 911:82](../../interface/suppliers.js#L911) — Supplied to `directory.categories.find` at L911. · Owner: statusConfirmation@906
- [supplier || purchasing.issueCategories.find argument 1 · 912:73](../../interface/suppliers.js#L912) — Supplied to `supplier &#124;&#124; purchasing.issueCategories.find` at L912. · Owner: statusConfirmation@906
- [callback · 924:82](../../interface/suppliers.js#L924) · Owner: statusConfirmation@906 · No resolved direct caller
- [build · 925:16](../../interface/suppliers.js#L925) · Owner: statusConfirmation@906 · No resolved direct caller
- [success · 926:16](../../interface/suppliers.js#L926) · Owner: statusConfirmation@906 · No resolved direct caller
- [supplyConfirmation · 936:3](../../interface/suppliers.js#L936) — Coordinates the request calls and response handling listed below. · Owner: IIFE@3 · Called from L1044
- [build · 948:16](../../interface/suppliers.js#L948) · Owner: supplyConfirmation@936 · No resolved direct caller
- [refreshRows · 952:3](../../interface/suppliers.js#L952) · Owner: IIFE@3 · Called from L1081,1104
- [document.addEventListener argument 2 · 966:38](../../interface/suppliers.js#L966) — Supplied to `document.addEventListener` at [966](../../interface/suppliers.js#L966) for `click`. · Owner: IIFE@3
- [callback · 972:33](../../interface/suppliers.js#L972) · Owner: document.addEventListener argument 2@966 · No resolved direct caller
- [supplier.equipment.records.find argument 1 · 994:58](../../interface/suppliers.js#L994) — Supplied to `supplier.equipment.records.find` at L994. · Owner: document.addEventListener argument 2@966
- [supplier || purchasing.issueCategories.find argument 1 · 1021:72](../../interface/suppliers.js#L1021) — Supplied to `supplier &#124;&#124; purchasing.issueCategories.find` at L1021. · Owner: document.addEventListener argument 2@966
- [directory.categories.find argument 1 · 1027:72](../../interface/suppliers.js#L1027) — Supplied to `directory.categories.find` at L1027. · Owner: document.addEventListener argument 2@966
- [\[...document.getElementById('supplier-contact-entries').children\].forEach argument 1 · 1036:87](../../interface/suppliers.js#L1036) — Supplied to `[...document.getElementById('supplier-contact-entries').children].forEach` at L1036. · Owner: document.addEventListener argument 2@966
- [supplyConfirmation(…).catch argument 1 · 1044:51](../../interface/suppliers.js#L1044) — Supplied to `supplyConfirmation(…).catch` at L1044. · Owner: document.addEventListener argument 2@966
- [document.addEventListener argument 2 · 1050:39](../../interface/suppliers.js#L1050) — Supplied to `document.addEventListener` at [1050](../../interface/suppliers.js#L1050) for `submit`. · Owner: IIFE@3
- [IIFE · 1061:11](../../interface/suppliers.js#L1061) — Supplied to `<immediately invoked function>` at L1061. · Owner: document.addEventListener argument 2@1050
- [document.addEventListener argument 2 · 1076:38](../../interface/suppliers.js#L1076) — Supplied to `document.addEventListener` at [1076](../../interface/suppliers.js#L1076) for `input`. · Owner: IIFE@3
- [document.addEventListener argument 2 · 1083:39](../../interface/suppliers.js#L1083) — Supplied to `document.addEventListener` at [1083](../../interface/suppliers.js#L1083) for `change`. · Owner: IIFE@3
- [document.addEventListener argument 2 · 1106:40](../../interface/suppliers.js#L1106) — Supplied to `document.addEventListener` at [1106](../../interface/suppliers.js#L1106) for `keydown`. · Owner: IIFE@3
- [visible.findIndex argument 1 · 1111:37](../../interface/suppliers.js#L1111) — Supplied to `visible.findIndex` at L1111. · Owner: document.addEventListener argument 2@1106
- [configure · 1119:14](../../interface/suppliers.js#L1119) · Owner: IIFE@3 · No resolved direct caller · Other refs interface/screens/settings.html:21; interface/screens/my-account.html:78
- [enter · 1122:10](../../interface/suppliers.js#L1122) · Owner: IIFE@3 · No resolved direct caller · Other refs interface/screens/settings.html:213,240; interface/screens/users.html:71; interface/screens/my-account.html:115
- [leave · 1126:10](../../interface/suppliers.js#L1126) · Owner: IIFE@3 · No resolved direct caller
- [closed · 1133:11](../../interface/suppliers.js#L1133) · Owner: IIFE@3 · No resolved direct caller · Other refs interface/screens/settings.html:251; interface/screens/service-desk.html:35

## interface/uk-date-controls.js

- [IIFE · 2:2](../../interface/uk-date-controls.js#L2) — Supplied to `<immediately invoked function>` at L2.
- [validIso · 13:3](../../interface/uk-date-controls.js#L13) · Owner: IIFE@2 · Called from L26,33,84,86,193,258,259,218,328
- [toUk · 25:3](../../interface/uk-date-controls.js#L25) · Owner: IIFE@2 · Called from L85,87,121,262,351
- [toIso · 29:3](../../interface/uk-date-controls.js#L29) · Owner: IIFE@2 · Called from L81,102,287
- [dateFromIso · 36:3](../../interface/uk-date-controls.js#L36) · Owner: IIFE@2 · Called from L60,186,288,317,318,320,331
- [isoFromDate · 43:3](../../interface/uk-date-controls.js#L43) · Owner: IIFE@2 · Called from L62,223,245,326
- [todayIso · 52:3](../../interface/uk-date-controls.js#L52) · Owner: IIFE@2 · Called from L241,287
- [shiftDate · 59:3](../../interface/uk-date-controls.js#L59) · Owner: IIFE@2 · Called from L313,314,315,316,317,318
- [monthDate · 65:3](../../interface/uk-date-controls.js#L65) · Owner: IIFE@2 · Called from L194,196,244,217,221,223,324
- [fieldLabel · 72:3](../../interface/uk-date-controls.js#L72) · Owner: IIFE@2 · Called from L294,355,368
- [errorFor · 78:3](../../interface/uk-date-controls.js#L78) · Owner: IIFE@2 · Called from L98
- [applyText · 91:3](../../interface/uk-date-controls.js#L91) · Owner: IIFE@2 · Called from L146,263,386,388,391
- [syncOne · 112:3](../../interface/uk-date-controls.js#L112) · Owner: IIFE@2 · Called from L133,392,393,395,413
- [sync · 127:3](../../interface/uk-date-controls.js#L127) · Owner: IIFE@2 · Called from L138,418
- [validate · 137:3](../../interface/uk-date-controls.js#L137) · Owner: IIFE@2 · Called from L405
- [focus · 155:3](../../interface/uk-date-controls.js#L155) · Owner: IIFE@2 · No resolved direct caller · Other refs interface/screens/device-management.html:95,130; interface/screens/shared.html:1,3; interface/screens/ipam.html:102,299
- [closePicker · 160:3](../../interface/uk-date-controls.js#L160) · Owner: IIFE@2 · Called from L265,283,286,422,430,434,447
- [positionPicker · 170:3](../../interface/uk-date-controls.js#L170) · Owner: IIFE@2 · Called from L277
- [calendarLabel · 183:3](../../interface/uk-date-controls.js#L183) · Owner: IIFE@2 · Called from L251
- [drawCalendar · 189:3](../../interface/uk-date-controls.js#L189) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · Called from L223,300,334
- [stepMonth · 216:5](../../interface/uk-date-controls.js#L216) · Owner: drawCalendar@189 · Called from L225,226
- [previous.addEventListener argument 2 · 225:40](../../interface/uk-date-controls.js#L225) — Supplied to `previous.addEventListener` at [225](../../interface/uk-date-controls.js#L225) for `click`. · Owner: drawCalendar@189
- [next.addEventListener argument 2 · 226:36](../../interface/uk-date-controls.js#L226) — Supplied to `next.addEventListener` at [226](../../interface/uk-date-controls.js#L226) for `click`. · Owner: drawCalendar@189
- [WEEKDAYS.forEach argument 1 · 232:22](../../interface/uk-date-controls.js#L232) — Supplied to `WEEKDAYS.forEach` at L232. · Owner: drawCalendar@189
- [button.addEventListener argument 2 · 261:39](../../interface/uk-date-controls.js#L261) — Supplied to `button.addEventListener` at [261](../../interface/uk-date-controls.js#L261) for `click`. · Owner: drawCalendar@189
- [openPicker · 280:3](../../interface/uk-date-controls.js#L280) · Owner: IIFE@2 · Called from L394
- [navigateDate · 306:3](../../interface/uk-date-controls.js#L306) · Owner: IIFE@2 · Called from L439
- [enhance · 337:3](../../interface/uk-date-controls.js#L337) — Connects browser interaction callbacks and their local state. · Owner: IIFE@2 · Called from L400
- [\[...document.querySelectorAll('label')\].find argument 1 · 362:76](../../interface/uk-date-controls.js#L362) — Supplied to `[...document.querySelectorAll('label')].find` at L362. · Owner: enhance@337
- [text.addEventListener argument 2 · 386:35](../../interface/uk-date-controls.js#L386) — Supplied to `text.addEventListener` at [386](../../interface/uk-date-controls.js#L386) for `input`. · Owner: enhance@337
- [text.addEventListener argument 2 · 387:36](../../interface/uk-date-controls.js#L387) — Supplied to `text.addEventListener` at [387](../../interface/uk-date-controls.js#L387) for `change`. · Owner: enhance@337
- [text.addEventListener argument 2 · 391:34](../../interface/uk-date-controls.js#L391) — Supplied to `text.addEventListener` at [391](../../interface/uk-date-controls.js#L391) for `blur`. · Owner: enhance@337
- [native.addEventListener argument 2 · 392:37](../../interface/uk-date-controls.js#L392) — Supplied to `native.addEventListener` at [392](../../interface/uk-date-controls.js#L392) for `input`. · Owner: enhance@337
- [native.addEventListener argument 2 · 393:38](../../interface/uk-date-controls.js#L393) — Supplied to `native.addEventListener` at [393](../../interface/uk-date-controls.js#L393) for `change`. · Owner: enhance@337
- [button.addEventListener argument 2 · 394:37](../../interface/uk-date-controls.js#L394) — Supplied to `button.addEventListener` at [394](../../interface/uk-date-controls.js#L394) for `click`. · Owner: enhance@337
- [scan · 398:3](../../interface/uk-date-controls.js#L398) · Owner: IIFE@2 · Called from L445,450 · Other refs interface/screens/my-account.html:7
- [document.addEventListener argument 2 · 404:39](../../interface/uk-date-controls.js#L404) — Supplied to `document.addEventListener` at [404](../../interface/uk-date-controls.js#L404) for `submit`. · Owner: IIFE@2
- [document.addEventListener argument 2 · 410:38](../../interface/uk-date-controls.js#L410) — Supplied to `document.addEventListener` at [410](../../interface/uk-date-controls.js#L410) for `reset`. · Owner: IIFE@2
- [queueMicrotask argument 1 · 412:20](../../interface/uk-date-controls.js#L412) — Supplied to `queueMicrotask` at L412. · Owner: document.addEventListener argument 2@410
- [document.addEventListener argument 2 · 416:38](../../interface/uk-date-controls.js#L416) — Supplied to `document.addEventListener` at [416](../../interface/uk-date-controls.js#L416) for `click`. · Owner: IIFE@2
- [requestAnimationFrame argument 1 · 418:27](../../interface/uk-date-controls.js#L418) — Supplied to `requestAnimationFrame` at L418. · Owner: document.addEventListener argument 2@416
- [document.addEventListener argument 2 · 420:43](../../interface/uk-date-controls.js#L420) — Supplied to `document.addEventListener` at [420](../../interface/uk-date-controls.js#L420) for `pointerdown`. · Owner: IIFE@2
- [document.addEventListener argument 2 · 424:39](../../interface/uk-date-controls.js#L424) — Supplied to `document.addEventListener` at [424](../../interface/uk-date-controls.js#L424) for `keydown`. · Owner: IIFE@2
- [callback · 444:41](../../interface/uk-date-controls.js#L444) · Owner: IIFE@2 · No resolved direct caller

## HTML Action Attributes

These six event entry points are not additional runtime function definitions.

| Template and line | Attribute | Action |
| --- | --- | --- |
| [Device management:7](../../interface/screens/device-management.html#L7) | form.onsubmit | Prevent form submission |
| [Device management:151](../../interface/screens/device-management.html#L151) | input#service-search.oninput | Filter service rows by the search value |
| [IPAM:299](../../interface/screens/ipam.html#L299) | select#subnet-selector.onchange | Change selected subnet |
| [Migration:14](../../interface/screens/migration.html#L14) | button.onclick | Close modal |
| [Racks:14](../../interface/screens/racks.html#L14) | button.onclick | Print |
| [Racks:14](../../interface/screens/racks.html#L14) | button.onclick | Close window |

## Definitions Without A Resolved Direct Caller

The 306 entries marked “No resolved direct caller” have no direct call or inline registration resolved by the saved analysis. This includes exported functions, framework methods, property callbacks and other indirect bindings. Follow their owners and references; this is not evidence of unused code or a deletion proposal.
