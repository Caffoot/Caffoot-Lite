"""Caffoot Lite HTTPS routes for accounts, shared inventory and protected resources."""
import json
import logging
import re
import secrets
import os
import sqlite3
import time
import smtplib
import ssl
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, quote

from .device_saves import UNCHANGED_SUPPLIER, DeviceIdentityConflict, create_device, delete_reserved_device, save_reserved_device
from .ipam_linking import link_device_to_ipam, unique_link_fields
from .dhcp_claims import reviewed_pool_rows
from .network_groups import change_network_group
from .ipam_saves import change_independent_allocation, change_bulk_allocations
from .rack_connection_review import StaleRackConnectionReview, rack_connection_review
from .connected_infrastructure import (CONNECTED_READ_ROUTES, CONNECTED_WRITE_ROUTES,
                                       change_connected_inventory, read_connected_inventory)
from .topology_inventory import read_topology_inventory
from .collection_saves import (StaleIpamReview, change_inventory_record, remove_linked_rack_shelf,
                               change_ipam_subnet_and_vlan_records,
                               delete_subnet_with_dependencies)
from .settings_saves import save_inventory_setting
from .inventory import ProtectedDeviceConflict, reconstruct_inventory
from .device_inventory_views import (read_inventory_views, save_inventory_view,
                                      unique_view_fields, InventoryViewConflict, InventoryViewInputError)
from .inventory_projection import project_inventory_response
from .device_duplication import (preview_duplication, duplicate_devices,
                                 DuplicationConflict, DuplicationRowError)
from .equipment_lifecycle import UNCHANGED_LIFECYCLE, read_lifecycle_settings, save_lifecycle_settings
from .equipment_suppliers import assign_equipment_supplier, read_supplier_choices
from .feature_settings import (read_feature_settings, save_feature_setting, unique_feature_fields,
                               read_onboarding_settings, save_onboarding_settings)
from .stock_reporting import read_stock_report
from .stock_intake import stock_access, read_stock, receive_stock, update_stock_readiness
from .stock_corrections import stock_correction_context, preview_stock_correction, save_stock_correction
from .device_stock import (device_stock_sources, register_stock_device,
                           reissue_device_choices, reissue_stock_device)
from .stock_circulation import (issue_stock, read_stock_issues, stock_recipients,
                              return_stock, prepare_stock, write_off_stock, stock_movement_history)
from .email_template_catalogue import TEMPLATES, account_security_text
from .email_templates import (MAX_BRANDING_REQUEST_BYTES, mutate_email_templates, read_email_templates,
                              sample_email, sample_email_branding)
from .permissions import _admin
from .smtp_settings import (config_path as smtp_config_path, public_settings as smtp_public_settings,
                            save_settings as save_smtp_settings, send_test_email)
from .device_catalogue import change_device_catalogue
from .infrastructure_dependencies import (DEPENDENCY_REQUEST_BYTES, change_dependency, project_dependencies,
                                          StaleDependency, unique_dependency_fields)
from .reset_inventory import reset_inventory
from .service_desk import (read_ticket, read_ticket_assignment_choices, read_ticket_attachment,
                           read_ticket_categories, read_ticket_equipment_choices, read_ticket_list,
                           read_ticket_software_choices, read_ticket_photo, require_ticket, save_ticket_request)
from .service_desk_access import linked_ticket_staff, ticket_scope_filter
from .service_desk_reads import (acknowledge_conversation, conversation_read_proof,
                                 read_unread_counts)
from .service_desk_email import queue_ticket_email, snapshot_department_notice
from .service_desk_calendar import activate_deployment_timezone
from .service_desk_settings import read_service_desk_settings, save_service_desk_settings
from .service_desk_reporting import read_service_desk_report, save_report_period
from .service_desk_attachments import MAX_RETAINED_TICKET_BYTES, validate_ticket_attachments
from .ipam_repair import apply_ipam_repairs
from .audit_events import record_actor_event, record_credential_observation
from .account_email import (MAIL_REQUESTS, REQUEST_MESSAGE, issue_email_proof,
                            confirm_email_proof, queue_email, security_recipients,
                            notify_security_change, record_blocked_sign_in,
                            role_change_notifications, TemporaryPasswordReuse)
from .profiles import (read_profile, save_profile, read_profile_photo,
                       save_profile_photo, remove_profile_photo, reconcile_saved_staff_profiles,
                       StaleProfileEdit, MAX_PHOTO_BYTES)
from .schema import initialise_database as migrate_database
from .accounts import ReservedAccountName, bootstrap_first_admin, confirm_admin_mfa, verify_password, hash_password
from .authentication import MFACodeRequired, MFAEnrolmentRequired
from .account_security import (begin_mfa_enrolment, complete_mfa_enrolment,
                               start_required_mfa_enrolment, confirm_required_mfa_enrolment, remove_own_mfa)
from .mfa import provisioning_uri
from .import_drafts import ImportDrafts
from .request_auth import authenticated_account, csrf_for_session
from .http_security import read_session_cookie, session_cookie, clear_session_cookie
from .request_auth import login, logout, sign_in_throttle_feedback, THROTTLE
from .permissions import (can_access, feature_enabled, create_user,
                          set_account_active, set_administrator, delete_user,
                          reset_user_password)
from .sessions import (APPLICATION_RELEASE, PasswordChangeRequired, activate_application_release,
                       complete_password_change)
from .role_policy import evaluate_role_policy
from .roles import (preview_role_change, confirm_role_change, role_catalogue,
                    account_access_details)
from .history_permissions import visible_change_history
from .suppliers import (read_directory as read_supplier_directory, read_supplier,
                        read_issue, read_issues, read_purchasing_dashboard, read_supply_impact,
                        save_supplier_operation, supplier_access)
from .request_auth import authorised_mutation
from .http_security import check_csrf, require_same_origin
from .tls import CaffootHttpsServer, ensure_certificate
from .deployment_settings import validate_published_port
from .shared_devices import manage_departments
from .device_assignments import (assignment_recipients, assignment_device_choices,
    read_assignments, assign_devices, my_equipment)
from .equipment_associations import read_equipment_associations, add_associated_equipment
from .device_handovers import reassign_device
from .staff_directory import (require_directory_access, list_directory,
                               read_staff_member, read_staff_photo, read_department,
                               save_staff_member, save_department, unique_directory_fields,
                               DuplicateStaffLoginUsername, StaleStaffEdit,
                               list_staff_department_choices)

DB_PATH = Path(os.environ.get("CAFFOOT_DB_PATH", "/data/caffoot.sqlite3"))
HOST = os.environ.get("CAFFOOT_HOST", "0.0.0.0")
PORT = 8080  # Fixed internal port; Compose publishes the configurable host port.
PUBLIC_ORIGIN = os.environ.get("CAFFOOT_WEB_ADDRESS", "")
MAX_LOGIN_BYTES = 4096
MAX_TICKET_REQUEST_BYTES = 128 * 1024
MAX_TICKET_UPLOAD_REQUEST_BYTES = (MAX_RETAINED_TICKET_BYTES * 4 // 3) + 2_000_000
TICKET_ROUTE = re.compile(
    r'/api/service-desk/(personal|department|it)/(tickets|categories|equipment|software|report|unread)'
    r'(?:/([1-9][0-9]{0,18})(?:/([a-z]+)(?:/([1-9][0-9]{0,18}))?)?)?'
)
TICKET_EMAIL_QUERY = re.compile(r'ticket=(it|personal|department)-([1-9][0-9]{0,18})')
MAX_IMPORT_BYTES = 10 * 1024 * 1024
ASSET_ROOT = Path(__file__).resolve().parent.parent / "assets"
PUBLIC_ASSETS = {"favicon.ico": "image/x-icon",
                 "apple-touch-icon.png": "image/png",
                 "caffoot-icon-1024.png": "image/png",
                 "caffoot-logo-256.png": "image/png",
                 "qrcode.min.js": "application/javascript; charset=utf-8",
                     "tailwind.css": "text/css; charset=utf-8"}
# Only these packaged presentation files can be requested; source and data stay private.
INTERFACE_ROOT = Path(__file__).resolve().parent.parent / "interface"
INTERFACE_FILES = {
    "/interface/" + str(path.relative_to(INTERFACE_ROOT)): path
    for path in INTERFACE_ROOT.rglob("*")
    if path.is_file() and (path.suffix in (".html", ".css", ".js")
                           or path == INTERFACE_ROOT / "installed-software-catalogue.json")
}

IMPORT_DRAFTS = ImportDrafts()
IMPORT_ROUTES = frozenset(("/api/import/preview", "/api/import/access-point-choices",
                           "/api/import/confirm", "/api/import/cancel"))
TLS_DIR = Path(os.environ.get("CAFFOOT_TLS_DIR", "/data/tls"))
TLS_NAMES = os.environ.get("CAFFOOT_SERVER_ADDRESS", "")


def validate_public_origin(value):
    """Accept only an explicit canonical HTTPS browser origin."""
    if not isinstance(value, str) or not value or value != value.strip():
        raise ValueError("CAFFOOT_WEB_ADDRESS is required")
    try:
        parsed = urlsplit(value)
        port = parsed.port
    except ValueError as exc:
        raise ValueError("invalid HTTPS origin") from exc
    if (parsed.scheme != "https" or not parsed.hostname or
            parsed.username is not None or parsed.password is not None or
            parsed.path or parsed.query or parsed.fragment or
            parsed.netloc.endswith(":") or
            value != "https://" + parsed.netloc):
        raise ValueError("CAFFOOT_WEB_ADDRESS must be an HTTPS origin without path or credentials")
    return value


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.execute("PRAGMA foreign_keys=ON")
    connection.execute("PRAGMA busy_timeout=10000")
    return connection


def initialise_database():
    with connect() as connection:
        migrate_database(connection)
        reconcile_saved_staff_profiles(connection)
        activate_application_release(connection, APPLICATION_RELEASE)


def profile_email_notice_recipients(connection, account_id):
    return security_recipients(connection, account_id) | security_recipients(connection, administrators=True)


class Handler(BaseHTTPRequestHandler):
    def end_headers(self):
        # Block framing without restricting the established inline inventory scripts.
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def do_GET(self):
        parsed = urlsplit(self.path)
        path = parsed.path
        ticket_link = TICKET_EMAIL_QUERY.fullmatch(parsed.query)
        if ticket_link and int(ticket_link[2]) > 2**63 - 1:
            ticket_link = None
        if path.startswith('/api/service-desk/'):
            self.handle_service_desk_request()
            return
        if path == "/api/suppliers" or path.startswith("/api/suppliers/"):
            self.handle_supplier_request()
            return
        if urlsplit(self.path).path.startswith('/api/it-assets/'):
            self.handle_stock_request()
            return
        if self.path.startswith(("/api/equipment/", "/api/my-equipment")):
            self.handle_equipment_request()
            return
        if self.path.startswith(("/api/staff-members", "/api/departments")):
            self.handle_directory_request()
            return
        if self.path == "/api/settings/email-templates":
            self.handle_email_templates()
            return
        if self.path in ("/api/settings/features", "/api/settings/lifecycle", "/api/settings/service-desk", "/api/settings/onboarding"):
            self.handle_feature_settings()
            return
        if self.path in ("/interface/account-names.js", "/interface/sign-in.js", "/interface/styles/sign-in.css",
                         "/interface/styles/sign-in-controls.css"):
            path = INTERFACE_FILES[self.path]
            body = path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ("application/javascript" if path.suffix == ".js"
                                             else "text/css") + "; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path in INTERFACE_FILES:
            with connect() as connection:
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                # These packaged files contain interface code and templates only.
                # Staff accounts need them for their own approved My Account screen;
                # inventory and administrator data retain their separate API checks.
            path = INTERFACE_FILES[self.path]
            body = path.read_bytes()
            content_type = {".html": "text/html", ".css": "text/css",
                            ".js": "application/javascript", ".json": "application/json"}[path.suffix]
            self.send_response(200)
            self.send_header("Content-Type", content_type + "; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "private, no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path.startswith("/assets/") and self.path[8:] in PUBLIC_ASSETS:
            name = self.path[8:]
            try:
                data = (ASSET_ROOT / name).read_bytes()
            except OSError:
                self.respond(503, {"error": "branding asset unavailable"})
                return
            self.send_response(200)
            self.send_header("Content-Type", PUBLIC_ASSETS[name])
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(data)
            return
        if self.path in ("/", "/setup") or (path == "/setup" and ticket_link):
            body = (Path(__file__).resolve().parent.parent / "setup.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        ticket_page = ticket_link and path == ("/inventory" if ticket_link[1] == "it" else "/account")
        if self.path in ("/inventory", "/inventory?rack-print=same-tab", "/account") or ticket_page:
            with connect() as connection:
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    # Only protected browser documents navigate to the existing
                    # sign-in screen. API clients retain their JSON 401/403.
                    sign_in = "session-ended" if self.headers.get("Cookie") else "sign-in-required"
                    query = "?" + parsed.query if ticket_page else ""
                    destination = f"/setup{query}#{sign_in}"
                    self.send_response(303)
                    self.send_header("Location", destination)
                    self.send_header("Content-Length", "0")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("X-Content-Type-Options", "nosniff")
                    self.end_headers()
                    return
                if path != "/account" and not evaluate_role_policy(connection, account_id).is_admin and not any(can_access(connection, account_id, section)
                           for section in ("Devices", "IPAM", "Racks", "Staff Members", "Departments", "IT Assets", "Suppliers")):
                    self.respond(403, {"error": "forbidden"})
                    return
            body = (Path(__file__).resolve().parent.parent / "inventory.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/health":
            try:
                with connect() as connection:
                    connection.execute("SELECT 1").fetchone()
                self.respond(200, {"status": "ok"})
            except sqlite3.Error:
                self.respond(503, {"status": "unavailable"})
        elif self.path == "/api/setup/status":
            with connect() as connection:
                configured = connection.execute("SELECT 1 FROM accounts LIMIT 1").fetchone() is not None
                pending = configured and connection.execute("SELECT 1 FROM accounts WHERE is_admin=1 AND mfa_confirmed=1 LIMIT 1").fetchone() is None
            self.respond(200, {"setupRequired": not configured, "enrollmentPending": pending})
        elif self.path in ("/api/account/profile", "/api/account/photo"):
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                if self.path == "/api/account/profile":
                    self.respond(200, read_profile(connection, account_id))
                    return
                photo = read_profile_photo(connection, account_id)
                if not photo or photo[1] is None:
                    self.respond(404, {"error": "photo not found"})
                    return
                mime, data = photo
                self.send_response(200)
                self.send_header("Content-Type", mime)
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "private, no-store")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.end_headers()
                self.wfile.write(data)
                return
        elif self.path == "/api/settings/email":
            with connect() as connection:
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                admin = connection.execute(
                    "SELECT active,is_admin,mfa_confirmed FROM accounts WHERE id=?",
                    (account_id,),
                ).fetchone()
                if admin != (1, 1, 1):
                    self.respond(403, {"error": "forbidden"})
                    return
                try:
                    safe_settings = smtp_public_settings(smtp_config_path(DB_PATH))
                except (OSError, ValueError, json.JSONDecodeError):
                    self.respond(503, {"error": "Email settings cannot be read safely"})
                    return
                self.respond(200, safe_settings)
        elif self.path == "/api/users":
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                administrator = connection.execute(
                    "SELECT is_admin,active,mfa_confirmed FROM accounts WHERE id=?",
                    (account_id,),
                ).fetchone()
                if administrator != (1, 1, 1):
                    self.respond(403, {"error": "forbidden"})
                    return
                users = []
                for user_id, username, is_admin, active, mfa_confirmed, must_change in connection.execute(
                    "SELECT id,username,is_admin,active,mfa_confirmed,must_change_password FROM accounts ORDER BY id"
                ):
                    permissions = evaluate_role_policy(connection, user_id).permissions
                    users.append({
                        "id": user_id, "username": username,
                        "isAdmin": bool(is_admin), "active": bool(active),
                        "mfaEnrolled": bool(mfa_confirmed),
                        "mustChangePassword": bool(must_change),
                        "permissions": permissions,
                        "accessDetails": account_access_details(connection, user_id),
                        "profile": read_profile(connection, account_id, user_id),
                    })
                self.respond(200, {"users": users, "roles": role_catalogue(connection)})
        elif self.path == "/api/inventory/sections":
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                permissions = {}
                for section in ("Devices", "IPAM", "Racks"):
                    permissions[section] = {
                        "read": can_access(connection, account_id, section),
                        "edit": can_access(connection, account_id, section, edit=True),
                    }
                self.respond(200, {"sections": permissions})
        elif self.path in ("/api/inventory/devices", "/api/inventory/ipam", "/api/inventory/racks"):
            section = {
                "/api/inventory/devices": "Devices",
                "/api/inventory/ipam": "IPAM",
                "/api/inventory/racks": "Racks",
            }[self.path]
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                if not can_access(connection, account_id, section):
                    self.respond(403, {"error": "forbidden"})
                    return
                if section == "Devices":
                    result = {"devices": [json.loads(raw) for (raw,) in connection.execute(
                        "SELECT record_json FROM inventory_devices ORDER BY ordinal"
                    )]}
                elif section == "IPAM":
                    result = {
                        "subnets": [json.loads(raw) for (raw,) in connection.execute(
                            "SELECT record_json FROM inventory_subnets ORDER BY ordinal"
                        )],
                        "networkGroups": [json.loads(raw) for (raw,) in connection.execute("SELECT record_json FROM inventory_network_groups ORDER BY ordinal")],
                        "vlans": [json.loads(raw) for (raw,) in connection.execute(
                            "SELECT record_json FROM inventory_vlans ORDER BY ordinal"
                        )],
                        "ipAllocations": {ip: json.loads(raw) for ip, raw in connection.execute(
                            "SELECT ip,record_json FROM inventory_ip_allocations ORDER BY rowid"
                        )},
                    }
                else:
                    result = {
                        "racks": [json.loads(raw) for (raw,) in connection.execute(
                            "SELECT record_json FROM inventory_racks ORDER BY ordinal"
                        )],
                        "rackAccessories": [json.loads(raw) for (raw,) in connection.execute(
                            "SELECT record_json FROM inventory_rack_accessories ORDER BY ordinal"
                        )],
                    }
                self.respond(200, project_inventory_response(connection, account_id, result))
        elif self.path == "/api/devices/dependencies":
            with connect() as connection:
                connection.execute("BEGIN")
                actor = authenticated_account(connection, self.headers.get("Cookie"))
                if actor is None:
                    self.respond(401, {"error": "unauthorised"})
                elif not can_access(connection, actor, "Devices"):
                    self.respond(403, {"error": "forbidden"})
                else:
                    self.respond(200, {"dependencies": project_dependencies(connection, actor)})
        elif self.path == "/api/devices/views":
            with connect() as connection:
                actor = authenticated_account(connection, self.headers.get("Cookie"))
                if actor is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                try:
                    self.respond(200, read_inventory_views(connection, actor, read_session_cookie(self.headers.get("Cookie"))))
                except PermissionError:
                    self.respond(403, {"error": "forbidden"})
                except InventoryViewConflict as exc:
                    self.respond(409, {"error": str(exc), "code": "inventory_views_conflict"})
        elif path == "/api/inventory/rack-connection-review":
            with connect() as connection:
                connection.execute("BEGIN")
                actor = authenticated_account(connection, self.headers.get("Cookie"))
                if actor is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                try:
                    values = parse_qs(parsed.query, keep_blank_values=True, max_num_fields=2)
                    if set(values) != {"deviceId", "destinationRackId"} or any(len(rows) != 1 for rows in values.values()):
                        raise ValueError("Choose a Device and destination rack")
                    self.respond(200, rack_connection_review(
                        connection, actor, values["deviceId"][0], values["destinationRackId"][0]))
                except PermissionError:
                    self.respond(403, {"error": "forbidden"})
                except ValueError as error:
                    self.respond(400, {"error": str(error)})
        elif self.path in CONNECTED_READ_ROUTES or self.path == "/api/inventory/topology":
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                try:
                    result = (read_topology_inventory(connection, account_id) if self.path == "/api/inventory/topology"
                              else read_connected_inventory(connection, account_id, self.path))
                except PermissionError:
                    self.respond(403, {"error": "forbidden"})
                    return
                self.respond(200, result)
        elif self.path == "/api/inventory/state":
            """Return one permission-filtered SQLite snapshot for the inventory UI."""
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                sections = {section: can_access(connection, account_id, section)
                            for section in ("Devices", "IPAM", "Racks")}
                if not any(sections.values()) and not evaluate_role_policy(connection, account_id).is_admin:
                    self.respond(403, {"error": "forbidden"})
                    return
                result = {"sections": sections}
                if sections["Devices"]:
                    result["ipamEnabled"] = feature_enabled(connection, "IPAM")
                    result["racksEnabled"] = feature_enabled(connection, "Racks")
                # The published device records remain unchanged. Revisions and
                # edit permissions are separate backend metadata for the shared
                # edit-reservation workflow.
                result["editPermissions"] = {
                    section: can_access(connection, account_id, section, edit=True)
                    for section in ("Devices", "IPAM", "Racks")
                }
                # Only expose revisions for records the caller can actually
                # view. IPAM/Racks editors still need revisions to reserve a
                # device whose placement or primary allocation they change.
                result["deviceRevisions"] = {
                    device_id: revision for device_id, revision in connection.execute(
                        "SELECT id,revision FROM inventory_devices ORDER BY ordinal"
                    )
                } if sections["Devices"] and any(result["editPermissions"].values()) else {}
                if sections["Devices"]:
                    result["deviceEditors"] = {device_id: username for device_id, username in connection.execute(
                        "SELECT reservation.device_id, account.username "
                        "FROM device_edit_reservations AS reservation "
                        "JOIN accounts AS account ON account.id=reservation.account_id "
                        "WHERE reservation.expires_at>?", (int(time.time()),)
                    )}
                    result["devices"] = [json.loads(raw) for (raw,) in connection.execute(
                        "SELECT record_json FROM inventory_devices ORDER BY ordinal"
                    )]
                if sections["IPAM"]:
                    result["networkGroups"] = [json.loads(raw) for (raw,) in connection.execute("SELECT record_json FROM inventory_network_groups ORDER BY ordinal")]
                    result["subnets"] = [json.loads(raw) for (raw,) in connection.execute(
                        "SELECT record_json FROM inventory_subnets ORDER BY ordinal"
                    )]
                    result["vlans"] = [json.loads(raw) for (raw,) in connection.execute(
                        "SELECT record_json FROM inventory_vlans ORDER BY ordinal"
                    )]
                    result["ipAllocations"] = {ip: json.loads(raw) for ip, raw in connection.execute(
                        "SELECT ip,record_json FROM inventory_ip_allocations ORDER BY rowid"
                    )}
                if sections["Racks"]:
                    result["racks"] = [json.loads(raw) for (raw,) in connection.execute(
                        "SELECT record_json FROM inventory_racks ORDER BY ordinal"
                    )]
                    result["rackAccessories"] = [json.loads(raw) for (raw,) in connection.execute(
                        "SELECT record_json FROM inventory_rack_accessories ORDER BY ordinal"
                    )]
                result["settings"] = {key: json.loads(raw) for key, raw in connection.execute(
                    "SELECT key,value_json FROM inventory_settings"
                )}
                result["changeHistory"] = visible_change_history(connection, account_id)
                self.respond(200, project_inventory_response(connection, account_id, result))
        elif self.path == "/api/inventory/settings":
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                if not evaluate_role_policy(connection, account_id).is_admin and not any(can_access(connection, account_id, section)
                           for section in ("Devices", "IPAM", "Racks")):
                    self.respond(403, {"error": "forbidden"})
                    return
                settings = {key: json.loads(raw) for key, raw in connection.execute(
                    "SELECT key,value_json FROM inventory_settings"
                )}
                self.respond(200, project_inventory_response(connection, account_id, {"settings": settings}))
        elif self.path == "/api/inventory/history":
            with connect() as connection:
                connection.execute("BEGIN")
                account_id = authenticated_account(connection, self.headers.get("Cookie"))
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                if not evaluate_role_policy(connection, account_id).is_admin and not any(can_access(connection, account_id, section)
                           for section in ("Devices", "IPAM", "Racks")):
                    self.respond(403, {"error": "forbidden"})
                    return
                history = visible_change_history(connection, account_id)
                self.respond(200, {"changeHistory": history})
        elif self.path == "/api/session":
            with connect() as connection:
                cookie = self.headers.get("Cookie")
                account_id = authenticated_account(connection, cookie)
                if account_id is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                account = connection.execute(
                    "SELECT username,is_admin,mfa_confirmed FROM accounts WHERE id=?",
                    (account_id,),
                ).fetchone()
                if account is None:
                    self.respond(401, {"error": "unauthorised"})
                    return
                self.respond(200, {
                    "username": account[0],
                    "is_admin": bool(account[1]),
                    "assigned_roles": [{"name": role["name"], "enabled": role["enabled"]}
                                       for role in account_access_details(connection, account_id)["roles"]],
                    "mfa_enrolled": bool(account[2]),
                    "mfa_removal_eligible": bool(account[2]) and not evaluate_role_policy(
                        connection, account_id).mfa_mandatory,
                    "can_enter_inventory": bool(account[1]) or any(
                        can_access(connection, account_id, section)
                        for section in ("Devices", "IPAM", "Racks")
                    ),
                    "can_enter_workspace": bool(account[1]) or any(
                        can_access(connection, account_id, section)
                        for section in ("Devices", "IPAM", "Racks", "Staff Members", "Departments", "IT Assets", "Suppliers")
                    ),
                    "service_desk_permissions": {
                        access: can_access(connection, account_id, "Service Desk", edit=access == 'edit')
                        for access in ('read', 'edit')
                    },
                    "can_use_my_tickets": linked_ticket_staff(connection, account_id) is not None,
                    "can_use_my_equipment": linked_ticket_staff(connection, account_id) is not None
                    and any(feature_enabled(connection, section) for section in ("Devices", "IT Assets")),
                    "onboarding_pending": bool(account[1]) and not read_onboarding_settings(connection, account_id)['complete'],
                    "suppliers_enabled": feature_enabled(connection, "Suppliers"),
                    "supplier_permissions": {"read": can_access(connection, account_id, "Suppliers"),
                                             "edit": can_access(connection, account_id, "Suppliers", edit=True)},
                    "stock_permissions": {"read": can_access(connection, account_id, "IT Assets"),
                                          "edit": can_access(connection, account_id, "IT Assets", edit=True)},
                    "directory_permissions": {
                        "staffMembers": {"read": can_access(connection, account_id, "Staff Members"),
                                         "edit": can_access(connection, account_id, "Staff Members", edit=True)},
                        "departments": {"read": can_access(connection, account_id, "Departments"),
                                        "edit": can_access(connection, account_id, "Departments", edit=True)}
                    },
                    "csrf_token": csrf_for_session(read_session_cookie(cookie)),
                })
        else:
            self.respond(404, {"error": "not found"})

    def do_POST(self):
        path = urlsplit(self.path).path
        if path.startswith('/api/service-desk/'):
            self.handle_service_desk_request()
            return
        if path == "/api/suppliers" or path.startswith("/api/suppliers/"):
            self.handle_supplier_request()
            return
        if urlsplit(self.path).path.startswith('/api/it-assets/'):
            self.handle_stock_request()
            return
        if self.path.startswith(("/api/equipment/", "/api/my-equipment")):
            self.handle_equipment_request()
            return
        if self.path.startswith(("/api/staff-members", "/api/departments")):
            self.handle_directory_request()
            return
        if self.path == "/api/settings/email-templates":
            self.handle_email_templates()
            return
        if self.path in ("/api/settings/features", "/api/settings/lifecycle", "/api/settings/service-desk", "/api/settings/onboarding"):
            self.handle_feature_settings()
            return
        if self.path in ("/api/users/roles/preview", "/api/users/roles/confirm",
                         "/api/users/permission"):
            self.handle_role_change()
            return
        if self.path in ("/api/account/email/request", "/api/account/email/confirm",
                         "/api/recovery/request", "/api/recovery/confirm"):
            self.handle_account_email()
            return
        if self.path == "/api/account/photo":
            self.handle_profile_photo()
            return
        if self.path in CONNECTED_WRITE_ROUTES or self.path in ("/api/account/profile", "/api/account/photo/remove",
                         "/api/users/create", "/api/users/profile", "/api/users/active",
                         "/api/users/admin", "/api/users/delete", "/api/users/reset-password", "/api/settings/email",
                         "/api/settings/email/test", "/api/account/password",
                         "/api/account/mfa/start", "/api/account/mfa/confirm", "/api/account/mfa/remove",
                         "/api/devices/edit/start", "/api/devices/edit/cancel",
                         "/api/devices/edit/save", "/api/devices/create",
                         "/api/devices/duplicate/preview", "/api/devices/duplicate", "/api/devices/views",
                         "/api/devices/delete", "/api/devices/ipam/link", "/api/devices/dependencies",
                         "/api/ipam/allocation/save",
                         "/api/ipam/allocation/delete", "/api/ipam/allocation/bulk",
                         "/api/ipam/network-groups/save", "/api/ipam/subnets/save", "/api/ipam/subnets/delete", "/api/ipam/pools/review",
                         "/api/inventory/rack-shelves/remove", "/api/inventory/record/save",
                         "/api/inventory/record/delete", "/api/inventory/settings/save",
                         "/api/inventory/device-catalogue/change", "/api/inventory/reset",
                         "/api/inventory/ipam/repair"):
            self.handle_user_mutation()
            return
        if self.path in IMPORT_ROUTES:
            self.handle_import()
            return
        if self.path not in ("/api/login", "/api/login/mfa/start", "/api/login/mfa/confirm", "/api/login/change-password",
                             "/api/logout", "/api/setup", "/api/setup/mfa", "/api/setup/mfa-secret"):
            self.respond(404, {"error": "not found"})
            return
        origin = self.headers.get("Origin")
        if not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN):
            self.respond(403, {"error": "forbidden"})
            return
        if self.path == "/api/logout":
            with connect() as connection:
                ok = logout(
                    connection, self.headers.get("Cookie"), origin, PUBLIC_ORIGIN,
                    self.headers.get("X-CSRF-Token"),
                )
            if not ok:
                self.respond(403, {"error": "forbidden"})
                return
            self.respond(200, {"status": "signed out"},
                         cookie=clear_session_cookie())
            return
        length = self.headers.get("Content-Length")
        if length is None or not length.isdecimal() or not 0 < int(length) <= MAX_LOGIN_BYTES:
            self.respond(400, {"error": "invalid request"})
            return
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
            self.respond(415, {"error": "JSON required"})
            return
        try:
            duplicate_check = unique_directory_fields if self.path == "/api/login/change-password" else None
            payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=duplicate_check)
        except (UnicodeDecodeError, ValueError):
            self.respond(400, {"error": "invalid JSON"})
            return
        if self.path == "/api/login/change-password":
            if (not isinstance(payload, dict) or set(payload) != {"proof", "password", "confirmation"}
                    or not all(isinstance(value, str) for value in payload.values())):
                self.respond(400, {"error": "invalid request"})
                return
            try:
                with connect() as connection:
                    complete_password_change(connection, payload["proof"], payload["password"], payload["confirmation"])
            except PermissionError:
                self.respond(401, {"error": "Sign in again to change your temporary password.",
                                   "code": "password_change_expired"})
            except ValueError as exc:
                self.respond(400, {"error": str(exc)})
            except sqlite3.Error:
                self.respond(503, {"error": "database unavailable"})
            else:
                self.respond(200, {"status": "password changed"})
            return
        if not isinstance(payload, dict) or not isinstance(payload.get("username"), str) or not isinstance(payload.get("password"), str):
            self.respond(400, {"error": "invalid credentials"})
            return
        if len(payload["username"]) > 256 or len(payload["password"]) > 4096 or not isinstance(payload.get("mfa_code"), (str, type(None))):
            self.respond(400, {"error": "invalid credentials"})
            return
        if self.path in ("/api/login/mfa/start", "/api/login/mfa/confirm"):
            expected = {"username", "password"}
            if self.path.endswith("/confirm"):
                expected.add("mfa_code")
            if set(payload) != expected:
                self.respond(400, {"error": "invalid request"})
                return
            peer, username = self.client_address[0], payload["username"]
            feedback = sign_in_throttle_feedback(peer, username)
            if feedback is not None:
                try:
                    with connect() as connection:
                        record_blocked_sign_in(connection, peer, username, operation='required_mfa_blocked')
                except sqlite3.Error:
                    logging.getLogger(__name__).warning('Credential audit observation could not be stored')
                self.respond(401, feedback)
                return
            with connect() as connection:
                try:
                    if self.path.endswith("/start"):
                        account_name, secret = start_required_mfa_enrolment(
                            connection, username, payload["password"],
                        )
                        # Showing a pending key must not reset failed code attempts.
                        self.respond(200, {"mfaSecret": secret,
                                           "mfaUri": provisioning_uri(account_name, secret)})
                        return
                    account_id = confirm_required_mfa_enrolment(
                        connection, username, payload["password"], payload["mfa_code"],
                    )
                    recipients = security_recipients(connection, account_id)
                    recipients.update(security_recipients(connection, administrators=True))
                except (PermissionError, ValueError):
                    THROTTLE.failed(peer, username)
                    feedback = sign_in_throttle_feedback(peer, username)
                    if feedback is not None:
                        record_blocked_sign_in(connection, peer, username, operation='required_mfa_blocked')
                    self.respond(401, feedback if feedback is not None else
                                 {"error": "invalid credentials or MFA request"})
                    return
                except sqlite3.Error:
                    self.respond(503, {'error': 'database unavailable'})
                    return
            THROTTLE.succeeded(peer, username)
            notify_security_change(smtp_config_path(DB_PATH), recipients, database_path=DB_PATH)
            self.respond(200, {"status": "mfa enrolled"})
            return
        if self.path in ("/api/setup", "/api/setup/mfa", "/api/setup/mfa-secret"):
            if set(payload) - ({"username", "password"} if self.path == "/api/setup" else {"username", "password", "mfa_code"} if self.path == "/api/setup/mfa" else {"username", "password"}):
                self.respond(400, {"error": "unexpected setup fields"})
                return
            # Pending administrator password/MFA checks are public until first setup finishes.
            # Apply the existing per-peer/account throttle to these credential proofs too.
            if self.path != "/api/setup" and not THROTTLE.allowed(
                self.client_address[0], payload["username"]
            ):
                try:
                    with connect() as connection:
                        record_blocked_sign_in(connection, self.client_address[0], payload['username'], operation='setup_blocked')
                except sqlite3.Error:
                    logging.getLogger(__name__).warning('Credential audit observation could not be stored')
                self.respond(400, {"error": "Invalid administrator credentials"})
                return
            with connect() as connection:
                try:
                    if self.path == "/api/setup":
                        account_id, secret = bootstrap_first_admin(
                            connection, payload["username"], payload["password"]
                        )
                        self.respond(200, {"accountId": account_id, "mfaSecret": secret,
                                           "mfaUri": provisioning_uri(payload["username"].strip(), secret)})
                    else:
                        from .accounts import verify_password
                        row = connection.execute(
                            "SELECT id,password_hash,username FROM accounts WHERE username=? AND is_admin=1",
                            (payload["username"],)
                        ).fetchone()
                        if row is None or not verify_password(payload["password"], row[1]):
                            THROTTLE.failed(self.client_address[0], payload["username"])
                            record_credential_observation(connection, 'setup_password_failed')
                            if not THROTTLE.allowed(self.client_address[0], payload['username']):
                                record_blocked_sign_in(connection, self.client_address[0], payload['username'], operation='setup_blocked')
                            raise ValueError("Invalid administrator credentials")
                        if self.path == "/api/setup/mfa-secret":
                            pending = connection.execute("SELECT mfa_secret FROM accounts WHERE id=? AND mfa_confirmed=0", (row[0],)).fetchone()
                            if pending is None:
                                raise ValueError("MFA already enrolled")
                            THROTTLE.succeeded(self.client_address[0], payload["username"])
                            self.respond(200, {"mfaSecret": pending[0],
                                               "mfaUri": provisioning_uri(row[2], pending[0])})
                        else:
                            try:
                                confirm_admin_mfa(connection, row[0], payload.get("mfa_code"))
                            except ValueError:
                                THROTTLE.failed(self.client_address[0], payload["username"])
                                if not THROTTLE.allowed(self.client_address[0], payload['username']):
                                    record_blocked_sign_in(connection, self.client_address[0], payload['username'], operation='setup_blocked')
                                raise
                            THROTTLE.succeeded(self.client_address[0], payload["username"])
                            self.respond(200, {"status": "mfa enrolled"})
                except ValueError as exc:
                    self.respond(400, {"error": str(exc)})
                except sqlite3.IntegrityError:
                    self.respond(400, {"error": "administrator already exists"})
                except sqlite3.Error:
                    self.respond(503, {'error': 'database unavailable'})
            return
        try:
            with connect() as connection:
                token = login(
                    connection, self.client_address[0], payload["username"],
                    payload["password"], mfa_code=payload.get("mfa_code"),
                )
        except MFAEnrolmentRequired:
            self.respond(200, {"status": "mfa enrolment required"})
            return
        except MFACodeRequired:
            self.respond(401, {"error": "invalid credentials", "code": "mfa_required"})
            return
        except PasswordChangeRequired as exc:
            self.respond(200, {"status": "password change required", "proof": exc.proof})
            return
        except sqlite3.Error:
            self.respond(503, {'error': 'database unavailable'})
            return
        if token is None:
            feedback = sign_in_throttle_feedback(self.client_address[0], payload["username"])
            if feedback is not None:
                with connect() as connection:
                    if record_blocked_sign_in(connection, self.client_address[0], payload["username"]):
                        notify_security_change(smtp_config_path(DB_PATH), security_recipients(connection, administrators=True),
                                               database_path=DB_PATH)
                self.respond(401, feedback)
                return
            self.respond(401, {"error": "invalid credentials"})
            return
        self.respond(200, {"status": "signed in"}, cookie=session_cookie(token))

    def handle_supplier_request(self):
        """Use the authenticated request boundary for every Supplier operation."""
        url = urlsplit(self.path)
        parts = url.path.split("/")
        root = url.path == "/api/suppliers"
        detail = len(parts) in (4, 5) and re.fullmatch(r"[1-9][0-9]{0,18}", parts[3])
        impact = detail and len(parts) == 5 and parts[4] == "impact"
        reading = self.command == "GET"
        issue_detail = (len(parts) == 6 and parts[4] == "issues"
                        and all(re.fullmatch(r"[1-9][0-9]{0,18}", value) for value in (parts[3], parts[5])))
        choices = {"/api/suppliers/choices/devices": "Devices",
                   "/api/suppliers/choices/it-assets": "IT Assets"}.get(url.path)
        assignment = {"/api/suppliers/assign/devices": "Devices",
                      "/api/suppliers/assign/receipts": "IT Assets"}.get(url.path)
        collection = {"/api/suppliers/issues": read_issues, "/api/suppliers/dashboard": read_purchasing_dashboard}.get(url.path)
        if url.query or not (root or assignment and not reading
                             or reading and (choices or collection or issue_detail or impact
                                             or detail and len(parts) == 4)):
            self.respond(404, {"error": "not found"})
            return
        origin = self.headers.get("Origin")
        if (self.headers.get("Sec-Fetch-Site") == "cross-site"
                or (origin is not None or not reading)
                and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN))):
            self.respond(403, {"error": "forbidden"})
            return
        try:
            with connect() as connection:
                cookie = self.headers.get("Cookie")
                if reading:
                    connection.execute("BEGIN")
                    actor = authenticated_account(connection, cookie)
                    if actor is None:
                        self.respond(401, {"error": "unauthorised"})
                        return
                    if choices:
                        result = read_supplier_choices(connection, actor, choices)
                        self.respond(200, result)
                        return
                    supplier_access(connection, actor)
                    if root:
                        result = read_supplier_directory(connection)
                    elif collection:
                        result = collection(connection)
                    elif issue_detail:
                        result = read_issue(connection, int(parts[3]), int(parts[5]))
                    elif impact:
                        result = read_supply_impact(connection, actor, int(parts[3]))
                    else:
                        result = read_supplier(connection, int(parts[3]), actor)
                else:
                    actor = authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN,
                                                self.headers.get("X-CSRF-Token"))
                    if actor is None:
                        raise PermissionError()
                    if not assignment:
                        supplier_access(connection, actor, edit=True)
                    length = self.headers.get("Content-Length", "")
                    if not length.isdecimal() or not 0 < int(length) <= 65536:
                        raise ValueError("Invalid Supplier request size")
                    if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
                        self.respond(415, {"error": "JSON required"})
                        return
                    payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=unique_directory_fields)
                    token = read_session_cookie(cookie)
                    if assignment:
                        result = assign_equipment_supplier(connection, actor, token, assignment, payload)
                    else:
                        result = save_supplier_operation(connection, actor, token, payload)
            self.respond(200, result)
        except PermissionError:
            self.respond(403, {"error": "forbidden"})
        except LookupError as exc:
            self.respond(404, {"error": str(exc)})
        except FileExistsError as exc:
            self.respond(409, {"error": str(exc)})
        except sqlite3.IntegrityError:
            self.respond(409, {"error": "A protected Supplier relationship prevented this change."})
        except (ValueError, TypeError, UnicodeError, RecursionError) as exc:
            self.respond(400, {"error": str(exc)})

    def handle_stock_request(self):
        """Protect stock reads and saves with the existing session and request checks."""
        parsed = urlsplit(self.path)
        parts = parsed.path.strip('/').split('/')
        route = parsed.path
        reading = self.command == 'GET'
        valid = (route in ('/api/it-assets/report','/api/it-assets/stock','/api/it-assets/issues','/api/it-assets/recipients','/api/it-assets/history','/api/it-assets/device-sources','/api/it-assets/reissue-devices') and reading or
                 len(parts) == 4 and parts[:3] == ['api', 'it-assets', 'stock'] and reading or
                 len(parts) == 4 and parts[:3] == ['api', 'it-assets', 'corrections'] and parts[3].isdecimal() and reading or
                 route in ('/api/it-assets/receive', '/api/it-assets/readiness','/api/it-assets/issue',
                           '/api/it-assets/return','/api/it-assets/preparation','/api/it-assets/write-off','/api/it-assets/register-device','/api/it-assets/reissue-device',
                           '/api/it-assets/corrections/preview','/api/it-assets/corrections') and not reading)
        if not valid or (parsed.query and route not in ('/api/it-assets/recipients','/api/it-assets/report')) or route.endswith('/'):
            self.respond(404, {'error': 'not found'})
            return
        origin = self.headers.get('Origin')
        if (self.headers.get('Sec-Fetch-Site') == 'cross-site'
                or origin is not None and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN))
                or not reading and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN))):
            self.respond(403, {'error': 'forbidden'})
            return
        try:
            with connect() as connection:
                cookie = self.headers.get('Cookie')
                if reading:
                    connection.execute('BEGIN')
                actor = (authenticated_account(connection, cookie) if reading else
                         authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN,
                                             self.headers.get('X-CSRF-Token')))
                if actor is None:
                    self.respond(401 if reading else 403, {'error': 'unauthorised'})
                    return
                stock_access(connection, actor, edit=not reading)
                if reading:
                    if parts[:3] == ['api', 'it-assets', 'corrections']:
                        result=stock_correction_context(connection,actor,int(parts[3]))
                    elif route=='/api/it-assets/reissue-devices':
                        result=reissue_device_choices(connection,actor)
                    elif route=='/api/it-assets/device-sources':
                        result=device_stock_sources(connection,actor)
                    elif route=='/api/it-assets/issues':
                        result=read_stock_issues(connection,actor)
                    elif route=='/api/it-assets/report':
                        parameters=parse_qs(parsed.query,keep_blank_values=True)
                        if set(parameters)-{'days','category'} or any(len(value)!=1 for value in parameters.values()):
                            raise ValueError('Invalid stock reporting filter')
                        result=read_stock_report(connection,actor,
                            days=int(parameters.get('days',['30'])[0]),
                            category=parameters.get('category',[None])[0])
                    elif route=='/api/it-assets/history':
                        result={'movements':stock_movement_history(connection,actor)}
                    elif route=='/api/it-assets/recipients':
                        parameters=parse_qs(parsed.query,keep_blank_values=True)
                        if set(parameters)-{'query','kind','limit','recipientId'} or any(len(v)!=1 for v in parameters.values()):
                            raise ValueError('Invalid recipient search')
                        result={'recipients':stock_recipients(connection,actor,
                            query=parameters.get('query',[''])[0],kind=parameters.get('kind',['staff'])[0],
                            limit=int(parameters.get('limit',['50'])[0]),
                            identity=parameters.get('recipientId',[None])[0])}
                    else:
                        result = read_stock(connection, actor, parts[3] if len(parts) == 4 else None)
                else:
                    length = self.headers.get('Content-Length', '')
                    if not length.isdecimal() or not 0 < int(length) <= 65536:
                        raise ValueError('Invalid stock request size')
                    if self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                        self.respond(415, {'error': 'JSON required'})
                        return
                    payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=unique_directory_fields)
                    writer = {'/api/it-assets/reissue-device':reissue_stock_device,
                              '/api/it-assets/corrections/preview':preview_stock_correction,
                              '/api/it-assets/corrections':save_stock_correction,
                              '/api/it-assets/register-device':register_stock_device,
                              '/api/it-assets/receive':receive_stock,'/api/it-assets/readiness':update_stock_readiness,
                              '/api/it-assets/issue':issue_stock,'/api/it-assets/return':return_stock,
                              '/api/it-assets/preparation':prepare_stock,'/api/it-assets/write-off':write_off_stock}[route]
                    result = writer(connection, actor, read_session_cookie(cookie), payload)
            self.respond(200, result)
        except PermissionError:
            self.respond(403, {'error': 'forbidden'})
        except LookupError as exc:
            self.respond(404, {'error': str(exc)})
        except FileExistsError as exc:
            self.respond(409, {'error': str(exc)})
        except sqlite3.IntegrityError:
            self.respond(409, {'error': 'Stock balance or identity conflict; reload the item before retrying'})
        except (ValueError, TypeError, UnicodeError) as exc:
            self.respond(400, {'error': str(exc)})

    def handle_service_desk_request(self):
        """Keep every ticket route behind one session and audience check."""
        parsed = urlsplit(self.path)
        match = TICKET_ROUTE.fullmatch(parsed.path)
        if not match:
            self.respond(404, {'error': 'not found'})
            return
        scope, collection, ticket_id, resource, child_id = match.groups()
        ticket_id = int(ticket_id) if ticket_id else None
        child_id = int(child_id) if child_id else None
        reading = self.command == 'GET'
        if (max(ticket_id or 0, child_id or 0) > 2**63 - 1
                or (collection != 'tickets' and ticket_id)
                or (collection not in ('tickets', 'report') and not reading)
                or (collection == 'report' and scope != 'it')
                or (collection == 'software' and scope == 'it')
                or (reading and resource not in (None, 'messages', 'history', 'attachments', 'technicians', 'creatorphoto', 'messagephoto'))
                or (resource == 'technicians' and scope != 'it')
                or (reading and bool(child_id) != (resource in ('attachments', 'messagephoto')))
                or (not reading and ticket_id and resource not in
                    ('messages', 'assign', 'hold', 'resume', 'close', 'reopen', 'priority', 'category', 'attachments', 'read'))
                or (not reading and child_id and resource not in ('messages', 'attachments'))
                or (resource == 'attachments' and (child_id is None or (not reading and scope != 'it')))):
            self.respond(404, {'error': 'not found'})
            return
        origin = self.headers.get('Origin')
        if (self.headers.get('Sec-Fetch-Site') == 'cross-site'
                or ((origin is not None or not reading)
                    and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN)))):
            self.respond(403, {'error': 'forbidden'})
            return
        try:
            cookie = self.headers.get('Cookie')
            csrf = self.headers.get('X-CSRF-Token')
            attachments = ()
            if not reading:
                # Check access before receiving a potentially large upload. Repeat
                # the checks under the write lock in case access changed meanwhile.
                with connect() as connection:
                    connection.execute('BEGIN')
                    actor_id = authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN, csrf)
                    if actor_id is None:
                        raise PermissionError()
                    if ticket_id:
                        ticket = require_ticket(connection, actor_id, scope, ticket_id, edit=resource != 'read')
                        if scope != 'it' and resource == 'messages' and child_id is None and ticket[1] == 'Closed':
                            raise FileExistsError('Reopen the ticket before adding an employee-visible reply.')
                    else:
                        ticket_scope_filter(connection, actor_id, scope, edit=collection != 'report')
                        if scope != 'it':
                            staff = linked_ticket_staff(connection, actor_id)
                            if not staff or (scope == 'department' and staff[1] is None):
                                raise LookupError('Equipment not found.')
                accepts_files = collection == 'tickets' and (
                    ticket_id is None or (resource == 'messages' and child_id is None))
                maximum = MAX_TICKET_UPLOAD_REQUEST_BYTES if accepts_files else MAX_TICKET_REQUEST_BYTES
                length = self.headers.get('Content-Length', '')
                if not re.fullmatch(r'[0-9]{1,9}', length) or not 0 < int(length) <= maximum:
                    raise ValueError('Invalid ticket request size.')
                if self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                    self.respond(415, {'error': 'JSON required'})
                    return
                self.connection.settimeout(30)
                raw = self.rfile.read(int(length))
                if len(raw) != int(length):
                    raise ValueError('Incomplete ticket request.')
                payload = json.loads(raw.decode('utf-8'), object_pairs_hook=unique_directory_fields)
                del raw
                if not isinstance(payload, dict):
                    raise ValueError('Send a JSON object.')
                if accepts_files and 'attachments' in payload:
                    attachments = validate_ticket_attachments(payload.pop('attachments'))
                elif int(length) > MAX_TICKET_REQUEST_BYTES:
                    raise ValueError('Invalid ticket request size.')
            with connect() as connection:
                connection.execute('BEGIN' if reading else 'BEGIN IMMEDIATE')
                actor_id = (authenticated_account(connection, cookie) if reading else
                            authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN, csrf))
                if actor_id is None:
                    self.respond(401 if reading else 403, {'error': 'unauthorised'})
                    return
                if reading and collection == 'tickets' and ticket_id is None:
                    parameters = parse_qs(parsed.query, keep_blank_values=True, max_num_fields=10)
                    fields = {'status', 'search', 'limit', 'offset', 'sort', 'equipmentKind', 'equipmentId'}
                    if scope == 'it':
                        fields.update(('priority', 'assignment', 'technician'))
                    if set(parameters) - fields or any(len(value) != 1 for value in parameters.values()):
                        raise ValueError('Invalid ticket list parameters.')
                    filters = {key: value[0] for key, value in parameters.items()}
                    for key in ('limit', 'offset', 'technician'):
                        if key in filters:
                            if not re.fullmatch(r'[0-9]{1,19}', filters[key]) or int(filters[key]) > 2**63 - 1:
                                raise ValueError('Invalid ticket page or technician.')
                            filters[key] = int(filters[key])
                    for source, target in (('equipmentKind', 'equipment_kind'), ('equipmentId', 'equipment_id')):
                        if source in filters:
                            filters[target] = filters.pop(source)
                    result = read_ticket_list(connection, actor_id, scope, **filters)
                elif collection == 'software':
                    parameters = parse_qs(parsed.query, keep_blank_values=True, max_num_fields=1)
                    if set(parameters) != {'deviceId'} or len(parameters['deviceId']) != 1:
                        raise ValueError('Select a Device.')
                    result = read_ticket_software_choices(connection, actor_id, scope, parameters['deviceId'][0])
                elif parsed.query:
                    raise ValueError('This ticket request does not accept query parameters.')
                elif collection == 'report':
                    if not reading:
                        save_report_period(connection, actor_id, payload)
                    result = read_service_desk_report(connection, actor_id)
                elif collection == 'unread':
                    # A stale application tab must not display counts for a different session.
                    if not check_csrf(csrf_for_session(read_session_cookie(cookie)), csrf):
                        raise PermissionError()
                    result = read_unread_counts(connection, actor_id, scope)
                elif collection == 'categories':
                    result = read_ticket_categories(connection, actor_id, scope)
                elif collection == 'equipment':
                    result = read_ticket_equipment_choices(connection, actor_id, scope)
                elif reading and resource == 'technicians':
                    result = read_ticket_assignment_choices(connection, actor_id, ticket_id)
                elif reading and resource == 'attachments':
                    result = read_ticket_attachment(connection, actor_id, scope, ticket_id, child_id)
                elif reading and resource in ('creatorphoto', 'messagephoto'):
                    result = read_ticket_photo(connection, actor_id, scope, ticket_id, child_id)
                elif reading:
                    result = read_ticket(connection, actor_id, scope, ticket_id, resource)
                    if resource == 'messages':
                        result['readProof'] = conversation_read_proof(
                            connection, actor_id, scope, ticket_id, read_session_cookie(cookie), result['messages'],
                            original_request=result.get('originalRequest'))
                elif resource == 'read':
                    require_ticket(connection, actor_id, scope, ticket_id)
                    result = acknowledge_conversation(connection, actor_id, scope, ticket_id,
                                                      read_session_cookie(cookie), payload)
                else:
                    result = save_ticket_request(connection, actor_id, scope, payload, ticket_id=ticket_id,
                                                 action=resource, message_id=child_id, attachments=attachments)
                    if 'notification' in result:
                        result['notification'] = snapshot_department_notice(
                            connection, ticket_id or result['id'], result['notification'])
        except TimeoutError:
            self.close_connection = True
            self.respond(408, {'error': 'The ticket upload timed out.'})
        except PermissionError:
            self.respond(403, {'error': 'forbidden'})
        except LookupError as exc:
            self.respond(404, {'error': str(exc)})
        except FileExistsError as exc:
            self.respond(409, {'error': str(exc)})
        except (UnicodeError, json.JSONDecodeError):
            self.respond(400, {'error': 'Invalid JSON request.'})
        except (ValueError, TypeError, RecursionError) as exc:
            self.respond(400, {'error': str(exc)})
        except sqlite3.Error:
            self.respond(503, {'error': 'Cannot save or retrieve the ticket.'})
        else:
            if not reading and collection == 'tickets':
                # The transaction context has committed before any notification can run.
                notification = result.pop('notification', None)
                if notification is not None:
                    queue_ticket_email(DB_PATH, PUBLIC_ORIGIN, ticket_id or result['id'], notification)
            if reading and resource in ('creatorphoto', 'messagephoto'):
                self.send_context_photo(result)
            elif reading and resource == 'attachments':
                filename, contents = result
                self.send_response(200)
                self.send_header('Content-Type', 'application/octet-stream')
                self.send_header('Content-Disposition', "attachment; filename*=UTF-8''" + quote(filename, safe=''))
                self.send_header('Content-Length', str(len(contents)))
                self.send_header('Cache-Control', 'no-store')
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.end_headers()
                self.wfile.write(contents)
            else:
                self.respond(200 if reading or ticket_id or collection == 'report' else 201, result)

    def handle_equipment_request(self):
        """Show only permitted equipment and verify the signed-in user before saving."""
        parsed = urlsplit(self.path)
        origin = self.headers.get('Origin')
        if (self.headers.get('Sec-Fetch-Site') == 'cross-site'
                or (origin is not None and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN)))
                or (self.command == 'POST' and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN)))):
            self.respond(403, {'error': 'forbidden'})
            return
        try:
            with connect() as connection:
                cookie = self.headers.get('Cookie')
                if self.command == 'GET':
                    connection.execute('BEGIN')
                actor = (authenticated_account(connection, cookie) if self.command == 'GET' else
                         authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN, self.headers.get('X-CSRF-Token')))
                if actor is None:
                    self.respond(401 if self.command == 'GET' else 403, {'error': 'unauthorised'})
                    return
                parameters = parse_qs(parsed.query, keep_blank_values=True)
                if any(len(values) != 1 for values in parameters.values()):
                    raise ValueError('Duplicate equipment parameter')
                parameters = {key: values[0] for key, values in parameters.items()}
                if self.command == 'GET' and parsed.path == '/api/my-equipment':
                    if parameters:
                        raise ValueError('My Equipment does not accept identity parameters')
                    result = my_equipment(connection, actor)
                elif self.command == 'GET' and parsed.path == '/api/equipment/recipients':
                    if set(parameters) - {'query', 'kind', 'offset'}:
                        raise ValueError('Invalid recipient parameters')
                    if 'offset' in parameters:
                        parameters['offset'] = int(parameters['offset'])
                    result = {'recipients': assignment_recipients(connection, actor, **parameters)}
                elif self.command == 'GET' and parsed.path == '/api/equipment/available-devices':
                    if set(parameters) - {'query', 'limit', 'offset'}:
                        raise ValueError('Invalid Device parameters')
                    for key in ('limit', 'offset'):
                        if key in parameters:
                            parameters[key] = int(parameters[key])
                    result = {'devices': assignment_device_choices(connection, actor, **parameters)}
                elif self.command == 'GET' and parsed.path == '/api/equipment/associations':
                    if set(parameters) != {'deviceId'}:
                        raise ValueError('One Device is required')
                    result = read_equipment_associations(connection, actor, parameters['deviceId'])
                elif self.command == 'GET' and parsed.path == '/api/equipment/assignments':
                    names = {'deviceId': 'device_id', 'staffId': 'staff_id', 'departmentId': 'department_id'}
                    if len(parameters) != 1 or set(parameters) - names.keys():
                        raise ValueError('One assignment subject is required')
                    result = read_assignments(connection, actor, **{names[key]: value for key, value in parameters.items()})
                elif self.command == 'POST' and parsed.path in (
                        '/api/equipment/assignments', '/api/equipment/associations',
                        '/api/equipment/issue-and-associate', '/api/equipment/reassign',
                        '/api/equipment/manage-departments') and not parameters:
                    length = self.headers.get('Content-Length', '')
                    if not length.isdecimal() or not 0 < int(length) <= MAX_LOGIN_BYTES:
                        raise ValueError('Invalid request size')
                    if self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                        self.respond(415, {'error': 'JSON required'})
                        return
                    payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=unique_directory_fields)
                    if parsed.path == '/api/equipment/assignments':
                        result = assign_devices(connection, actor, read_session_cookie(cookie), payload)
                    elif parsed.path == '/api/equipment/manage-departments':
                        result = manage_departments(connection, actor, read_session_cookie(cookie), payload)
                    elif parsed.path == '/api/equipment/reassign':
                        result = reassign_device(connection, actor, read_session_cookie(cookie), payload)
                    else:
                        result = add_associated_equipment(connection, actor, read_session_cookie(cookie), payload,
                            issue_new=parsed.path == '/api/equipment/issue-and-associate')
                else:
                    self.respond(404, {'error': 'not found'})
                    return
            self.respond(200, result)
        except PermissionError:
            self.respond(403, {'error': 'forbidden'})
        except LookupError as exc:
            self.respond(404, {'error': str(exc)})
        except FileExistsError as exc:
            self.respond(409, {'error': str(exc)})
        except sqlite3.IntegrityError:
            self.respond(409, {'error': 'Equipment relationship conflict'})
        except (ValueError, TypeError) as exc:
            self.respond(400, {'error': str(exc)})

    def send_context_photo(self, photo):
        """Send an already authorised contextual profile image without caching."""
        mime, data = photo
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(data)

    def handle_directory_request(self):
        """Protect directory reads and saves with the established request checks."""
        parsed = urlsplit(self.path)
        parts = parsed.path.strip('/').split('/')
        section = {'staff-members': 'Staff Members', 'departments': 'Departments'}.get(parts[1] if len(parts) > 1 else '')
        action = parts[3] if len(parts) == 4 else None
        photo = self.command == 'GET' and section == 'Staff Members' and action == 'photo'
        if (section is None or len(parts) not in (2, 3, 4)
                or (len(parts) == 4 and not photo and (self.command != 'POST' or action !=
                    ('login' if section == 'Staff Members' else 'delete')))
                or parsed.path.endswith('/') or (self.command == 'POST' and parsed.query)):
            self.respond(404, {'error': 'not found'})
            return
        record_id = parts[2] if len(parts) >= 3 else None
        choices = section == 'Staff Members' and record_id == 'department-choices'
        if choices and self.command != 'GET':
            self.respond(404, {'error': 'not found'})
            return
        origin = self.headers.get('Origin')
        if (self.headers.get('Sec-Fetch-Site') == 'cross-site'
                or (origin is not None and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN)))
                or (self.command == 'POST' and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN)))):
            self.respond(403, {'error': 'forbidden'})
            return
        notice_recipients = set()
        try:
            with connect() as connection:
                cookie = self.headers.get('Cookie')
                if self.command == 'GET':
                    connection.execute('BEGIN')
                actor = (authenticated_account(connection, cookie) if self.command == 'GET' else
                         authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN, self.headers.get('X-CSRF-Token')))
                if actor is None:
                    self.respond(401 if self.command == 'GET' else 403, {'error': 'unauthorised'})
                    return
                require_directory_access(connection, actor, section, edit=self.command == 'POST')
                if self.command == 'GET':
                    parameters = parse_qs(parsed.query, keep_blank_values=True)
                    if set(parameters) - {'query', 'limit', 'offset'} or any(len(value) != 1 for value in parameters.values()):
                        raise ValueError('Invalid search parameters')
                    if photo:
                        if parameters or choices:
                            raise ValueError('Invalid photo request')
                        self.send_context_photo(read_staff_photo(connection, actor, record_id))
                        return
                    if choices:
                        if parameters:
                            raise ValueError('No search parameters for Department choices')
                        result = list_staff_department_choices(connection, actor)
                    elif record_id:
                        result = (read_staff_member(connection, actor, record_id) if section == 'Staff Members'
                                  else read_department(connection, actor, record_id))
                    else:
                        result = list_directory(connection, actor, section,
                            query=parameters.get('query', [''])[0],
                            limit=int(parameters.get('limit', ['100'])[0]),
                            offset=int(parameters.get('offset', ['0'])[0]))
                else:
                    length = self.headers.get('Content-Length', '')
                    if not length.isdecimal() or not 0 < int(length) <= MAX_LOGIN_BYTES:
                        raise ValueError('Invalid request size')
                    if self.headers.get('Content-Type', '').split(';')[0].strip().lower() != 'application/json':
                        self.respond(415, {'error': 'JSON required'})
                        return
                    payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=unique_directory_fields)
                    if section == 'Staff Members':
                        result = save_staff_member(connection, actor, read_session_cookie(cookie), payload,
                            staff_id=record_id, login_only=action == 'login',
                            on_email_change=lambda db, target: notice_recipients.update(profile_email_notice_recipients(db, target)))
                    else:
                        result = save_department(connection, actor, read_session_cookie(cookie), payload,
                            department_id=record_id, delete=action == 'delete')
            key = ('departments' if choices else ('staffMembers' if section == 'Staff Members' else 'departments')) if isinstance(result, list) else ('staffMember' if section == 'Staff Members' else 'department')
            if notice_recipients:
                notify_security_change(smtp_config_path(DB_PATH), notice_recipients, database_path=DB_PATH)
            self.respond(200, {key: result})
        except PermissionError:
            self.respond(403, {'error': 'forbidden'})
        except LookupError as exc:
            self.respond(404, {'error': str(exc)})
        except StaleStaffEdit as exc:
            self.respond(409, {'error': str(exc), 'code': 'stale_staff_edit'})
        except ReservedAccountName as exc:
            self.respond(400, {'error': str(exc), 'code': 'reserved_name'})
        except DuplicateStaffLoginUsername as exc:
            self.respond(409, {'error': str(exc), 'code': 'duplicate_username'})
        except (FileExistsError, sqlite3.IntegrityError):
            self.respond(409, {'error': 'Directory record conflict'})
        except (ValueError, TypeError) as exc:
            self.respond(400, {'error': str(exc)})

    def handle_feature_settings(self):
        """Use existing session and request proofs for organisation settings."""
        settings = self.path.rsplit("/", 1)[-1]
        read, save, key, limit = {
            "onboarding": (read_onboarding_settings, save_onboarding_settings, "onboarding", MAX_LOGIN_BYTES),
            "features": (read_feature_settings, save_feature_setting, "features", MAX_LOGIN_BYTES),
            "lifecycle": (read_lifecycle_settings, save_lifecycle_settings, "lifecycle", MAX_IMPORT_BYTES),
            "service-desk": (read_service_desk_settings, save_service_desk_settings, "serviceDesk", MAX_LOGIN_BYTES),
        }[settings]
        origin = self.headers.get("Origin")
        if (self.headers.get("Sec-Fetch-Site") == "cross-site"
                or (origin is not None and (not PUBLIC_ORIGIN
                    or not require_same_origin(origin, PUBLIC_ORIGIN)))
                or (self.command == "POST" and (not PUBLIC_ORIGIN
                    or not require_same_origin(origin, PUBLIC_ORIGIN)))):
            self.respond(403, {"error": "forbidden"})
            return
        try:
            with connect() as connection:
                cookie = self.headers.get("Cookie")
                if self.command == "GET":
                    actor = authenticated_account(connection, cookie)
                    if actor is None:
                        self.respond(401, {"error": "unauthorised"})
                        return
                    self.respond(200, {key: read(connection, actor)})
                    return
                actor = authorised_mutation(
                    connection, cookie, origin, PUBLIC_ORIGIN,
                    self.headers.get("X-CSRF-Token"),
                )
                if actor is None:
                    raise PermissionError("Verified session required")
                read_feature_settings(connection, actor)
                length = self.headers.get("Content-Length", "")
                if not length.isdecimal() or not 0 < int(length) <= limit:
                    raise ValueError("Invalid request size")
                if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
                    self.respond(415, {"error": "JSON required"})
                    return
                payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=unique_feature_fields)
                result = save(connection, actor, read_session_cookie(cookie), payload)
            self.respond(200, {key: result})
        except PermissionError:
            self.respond(403, {"error": "forbidden"})
        except FileExistsError as exc:
            self.respond(409, {"error": str(exc)})
        except (ValueError, TypeError, sqlite3.IntegrityError) as exc:
            self.respond(400, {"error": str(exc)})

    def handle_email_templates(self):
        """Protect template administration with the existing settings request proofs."""
        origin = self.headers.get("Origin")
        if (self.headers.get("Sec-Fetch-Site") == "cross-site"
                or ((origin is not None or self.command == "POST")
                    and (not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN)))):
            self.respond(403, {"error": "forbidden"})
            return
        try:
            cookie = self.headers.get("Cookie")
            with connect() as connection:
                if self.command == "GET":
                    connection.execute("BEGIN")
                    actor = authenticated_account(connection, cookie)
                    if actor is None:
                        self.respond(401, {"error": "unauthorised"})
                        return
                    self.respond(200, read_email_templates(connection, actor))
                    return
                actor = authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN, self.headers.get("X-CSRF-Token"))
                if actor is None:
                    raise PermissionError("Verified administrator session required")
                _admin(connection, actor)
                length = self.headers.get("Content-Length", "")
                if len(length) > 8 or not length.isdecimal() or not 0 < int(length) <= MAX_BRANDING_REQUEST_BYTES:
                    raise ValueError("Invalid request size")
                if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
                    self.respond(415, {"error": "JSON required"})
                    return
                payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=unique_feature_fields)
                action = payload.get("action") if isinstance(payload, dict) else None
                if action in ("preview", "test", "branding-preview"):
                    connection.execute("BEGIN")
                    if authorised_mutation(connection, cookie, origin, PUBLIC_ORIGIN,
                                           self.headers.get("X-CSRF-Token")) != actor:
                        raise PermissionError("Verified administrator session required")
                    if action == "branding-preview":
                        result = sample_email_branding(connection, actor, payload)
                    else:
                        result, logo = sample_email(connection, actor, payload, complete=action == "test")
                else:
                    result = mutate_email_templates(connection, actor, read_session_cookie(cookie), payload)
            if action == "test":
                result = send_test_email(smtp_config_path(DB_PATH), payload["recipient"],
                                         subject="[Test] " + result["subject"], body=result["text"],
                                         html=result["html"], logo=logo)
            self.respond(200, result)
        except PermissionError:
            self.respond(403, {"error": "forbidden"})
        except FileExistsError as exc:
            self.respond(409, {"error": str(exc)})
        except (ValueError, TypeError, RecursionError) as exc:
            self.respond(400, {"error": str(exc)})
        except (OSError, smtplib.SMTPException, sqlite3.Error):
            self.respond(503, {"error": "Email settings or delivery are temporarily unavailable. Check Email Settings."})

    def handle_role_change(self):
        """Require the existing request safeguards before preview or confirmation."""
        if not PUBLIC_ORIGIN or not require_same_origin(self.headers.get("Origin"), PUBLIC_ORIGIN):
            self.respond(403, {"error": "forbidden"})
            return
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal() or not 0 < int(length) <= MAX_LOGIN_BYTES:
            self.respond(400, {"error": "invalid request size"})
            return
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
            self.respond(415, {"error": "JSON required"})
            return
        try:
            payload = json.loads(self.rfile.read(int(length)))
            expected = {"action", "proof"} if self.path.endswith("/confirm") else {"action"}
            with connect() as connection:
                actor = authorised_mutation(connection, self.headers.get("Cookie"),
                    self.headers.get("Origin"), PUBLIC_ORIGIN, self.headers.get("X-CSRF-Token"))
                if actor is None or connection.execute(
                        "SELECT is_admin,active,mfa_confirmed FROM accounts WHERE id=?", (actor,)).fetchone() != (1, 1, 1):
                    raise PermissionError("Verified active administrator required")
                if self.path == "/api/users/permission":
                    self.respond(410, {"error": "Permission changes require a role preview and confirmation.",
                                       "previewEndpoint": "/api/users/roles/preview"})
                    return
                if not isinstance(payload, dict) or set(payload) != expected:
                    raise ValueError("Invalid role request fields")
                token = read_session_cookie(self.headers.get("Cookie"))
                if self.path.endswith("/preview"):
                    result = preview_role_change(connection, actor, token, payload["action"])
                else:
                    result = confirm_role_change(connection, actor, token, payload["action"], payload["proof"])
                    if result["status"] == "updated":
                        account_ids = result.pop("notificationAccountIds")
                        result["notifications"] = role_change_notifications(
                            connection, smtp_config_path(DB_PATH), account_ids)
                self.respond(409 if result.get("status") == "confirmation required" else 200, result)
        except PermissionError:
            self.respond(403, {"error": "forbidden"})
        except (ValueError, TypeError, sqlite3.IntegrityError) as exc:
            self.respond(400, {"error": str(exc)})

    def handle_user_mutation(self):
        """Administrator-only account creation and section permission changes."""
        origin = self.headers.get("Origin")
        if not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN):
            self.respond(403, {"error": "forbidden"})
            return
        length = self.headers.get("Content-Length")
        inventory_path = self.path.startswith(("/api/devices/", "/api/ipam/", "/api/inventory/"))
        if self.path == "/api/devices/dependencies":
            request_limit = DEPENDENCY_REQUEST_BYTES
        elif inventory_path and self.path != "/api/devices/ipam/link":
            request_limit = MAX_IMPORT_BYTES
        else:
            request_limit = MAX_LOGIN_BYTES
        if length is None or not length.isdecimal() or not 0 < int(length) <= request_limit:
            self.respond(400, {"error": "invalid request size"})
            return
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
            self.respond(415, {"error": "JSON required"})
            return
        notice_recipients = set()
        security_change = self.path in (
            "/api/account/password", "/api/account/mfa/confirm", "/api/account/mfa/remove",
            "/api/users/active",
            "/api/users/admin", "/api/users/create", "/api/users/delete")
        try:
            duplicate_check = {"/api/devices/ipam/link": unique_link_fields,
                               "/api/devices/edit/save": unique_feature_fields,
                               "/api/devices/create": unique_feature_fields,
                               "/api/devices/duplicate/preview": unique_feature_fields,
                               "/api/devices/duplicate": unique_feature_fields,
                               "/api/devices/views": unique_view_fields,
                               "/api/devices/dependencies": unique_dependency_fields,
                               "/api/devices/delete": unique_feature_fields,
                               "/api/inventory/record/save": unique_feature_fields,
                               "/api/ipam/subnets/save": unique_feature_fields,
                               "/api/ipam/allocation/save": unique_feature_fields,
                               "/api/ipam/allocation/bulk": unique_feature_fields,
                               "/api/users/reset-password": unique_directory_fields}.get(self.path)
            if self.path in CONNECTED_WRITE_ROUTES:
                duplicate_check = unique_feature_fields
            payload = json.loads(self.rfile.read(int(length)), object_pairs_hook=duplicate_check)
            if not isinstance(payload, dict):
                raise ValueError("Invalid user request")
            with connect() as connection:
                actor = authorised_mutation(
                    connection, self.headers.get("Cookie"), origin, PUBLIC_ORIGIN,
                    self.headers.get("X-CSRF-Token"),
                )
                if actor is None:
                    self.respond(403, {"error": "forbidden"})
                    return
                if security_change:
                    target = payload.get("userId", actor)
                    if type(target) is not int:
                        raise ValueError("Invalid user identifier")
                    notice_recipients = profile_email_notice_recipients(connection, target)
                if self.path == "/api/inventory/reset" and not connection.execute(
                    "SELECT 1 FROM accounts WHERE id=? AND is_admin=1", (actor,)
                ).fetchone():
                    self.respond(403, {"error": "forbidden"})
                    return
                if self.path == "/api/account/profile":
                    result = save_profile(connection, actor, payload,
                        on_email_change=lambda db, target: notice_recipients.update(profile_email_notice_recipients(db, target)))
                elif self.path == "/api/account/photo/remove":
                    if payload != {"remove": True}:
                        raise ValueError("Invalid photo removal request")
                    remove_profile_photo(connection, actor)
                    result = {"status": "removed"}
                elif self.path == "/api/inventory/settings/save":
                    if set(payload) != {"key", "value"}:
                        raise ValueError("Invalid inventory settings request")
                    save_inventory_setting(connection, actor, payload["key"], payload["value"])
                    result = {"status": "saved"}
                elif self.path == "/api/inventory/ipam/repair":
                    if set(payload) != {"expectedFixes"}:
                        raise ValueError("Invalid IPAM repair request")
                    repaired = apply_ipam_repairs(connection, actor, payload["expectedFixes"])
                    result = {"status": "repaired", "count": repaired}
                elif self.path in CONNECTED_WRITE_ROUTES:
                    result = change_connected_inventory(connection, actor, self.path, payload)
                elif self.path == "/api/inventory/reset":
                    if payload != {"confirmed": True}:
                        raise ValueError("Clean Start confirmation required")
                    reset_inventory(connection, actor,
                                    session_token=read_session_cookie(self.headers.get("Cookie")))
                    result = {"status": "reset"}
                elif self.path == "/api/inventory/device-catalogue/change":
                    required = {"kind", "operation", "oldName", "newName", "expectedDevices"}
                    if set(payload) != required and not (payload.get("kind") == "location" and
                            set(payload) == required | {"expectedRacks"}):
                        raise ValueError("Invalid managed catalogue request")
                    affected = change_device_catalogue(
                        connection, actor, payload["kind"], payload["operation"],
                        payload["oldName"], payload["newName"], payload["expectedDevices"], payload.get("expectedRacks")
                    )
                    result = {"status": "saved", "affectedDevices": affected}
                elif self.path == "/api/inventory/rack-shelves/remove":
                    if set(payload) != {"shelfId", "expectedShelf", "devices"}:
                        raise ValueError("Invalid rack shelf removal request")
                    count = remove_linked_rack_shelf(connection, actor, payload["shelfId"],
                                                    payload["expectedShelf"], payload["devices"])
                    result = {"status": "deleted", "affectedDevices": count}
                elif self.path in ("/api/inventory/record/save", "/api/inventory/record/delete"):
                    expected = ({"collection", "id", "record"}
                                if self.path.endswith("/save") else {"collection", "id"})
                    rack_location_review = (self.path.endswith("/save") and payload.get("collection") == "racks"
                                            and set(payload) == expected | {"expectedLocation", "newLocation"})
                    if payload.get("collection") in ("subnets", "vlans"):
                        expected |= {"expectedRecord"}
                        if payload["collection"] == "subnets":
                            expected |= {"expectedVlans"}
                    if set(payload) - ({"poolReview", "gatewayReview", "serviceEdit"} if payload.get("collection") == "subnets" else set()) != expected and not rack_location_review:
                        raise ValueError("Invalid inventory request")
                    if rack_location_review and (not isinstance(payload["expectedLocation"], str) or
                                                 type(payload["newLocation"]) is not bool):
                        raise ValueError("Invalid rack location review")
                    change_inventory_record(
                        connection, actor, payload["collection"], payload["id"],
                        payload["record"] if self.path.endswith("/save") else None,
                        **({"expected_location": payload["expectedLocation"], "new_location": payload["newLocation"]}
                           if rack_location_review else {}),
                        expected_record=payload.get("expectedRecord"), expected_vlans=payload.get("expectedVlans"),
                        pool_review=payload.get("poolReview"), gateway_review=payload.get("gatewayReview"),
                        service_edit=payload.get("serviceEdit"),
                    )
                    result = {"status": "saved"}
                elif self.path in ("/api/ipam/allocation/save", "/api/ipam/allocation/delete"):
                    expected = ({"ip", "record"} if self.path.endswith("/save") else {"ip"})
                    optional = {"expected", "confirmation"} if "honeypot" not in payload else {"expected", "honeypot"}
                    if set(payload) not in (expected, expected | optional):
                        raise ValueError("Invalid IPAM request")
                    change_independent_allocation(
                        connection, actor, payload["ip"],
                        payload["record"] if self.path.endswith("/save") else None,
                        expected=payload.get("expected"), confirmation=payload.get("confirmation"),
                        designation=payload.get("honeypot"),
                    )
                    result = {"status": "saved"}
                elif self.path == "/api/ipam/subnets/delete":
                    if set(payload) != {"subnetId", "expectedDevices", "expectedIps",
                                        "expectedSubnet", "expectedVlans", "expectedAllocations"}:
                        raise ValueError("Invalid subnet deletion request")
                    delete_subnet_with_dependencies(
                        connection, actor, payload["subnetId"],
                        payload["expectedDevices"], payload["expectedIps"],
                        expected_subnet=payload["expectedSubnet"], expected_vlans=payload["expectedVlans"],
                        expected_allocations=payload["expectedAllocations"],
                    )
                    result = {"status": "deleted"}
                elif self.path == "/api/ipam/pools/review":
                    if set(payload) != {'previous','proposed'} or not can_access(connection,actor,'IPAM',edit=True):
                        raise PermissionError('IPAM edit permission required')
                    state = reconstruct_inventory(connection)
                    previous = next((s for s in state['subnets'] if s['id'] == (payload['proposed'] or payload['previous'])['id']),None)
                    if previous != payload['previous']:
                        raise ValueError('Subnet changed. Review again.')
                    result = {'rows':reviewed_pool_rows(connection,actor,state,previous,payload['proposed'])}
                elif self.path == "/api/ipam/network-groups/save":
                    if set(payload) != {"id", "record", "expected", "expectedMembers"}:
                        raise ValueError("Invalid Network Group request")
                    change_network_group(connection, actor, payload["id"], payload["record"],
                                         expected=payload["expected"], expected_members=payload["expectedMembers"])
                    result = {"status": "saved"}
                elif self.path == "/api/ipam/subnets/save":
                    if set(payload) - {"poolReviews", "gatewayReviews", "serviceEdits"} != {"changes", "expectedVlans"}:
                        raise ValueError("Invalid subnet save request")
                    change_ipam_subnet_and_vlan_records(
                        connection, actor, payload["changes"], expected_vlans=payload["expectedVlans"],pool_reviews=payload.get("poolReviews"), gateway_reviews=payload.get("gatewayReviews"),
                        service_edits=payload.get("serviceEdits"),
                    )
                    result = {"status": "saved"}
                elif self.path == "/api/ipam/allocation/bulk":
                    if set(payload) != {"changes"}:
                        raise ValueError("Invalid bulk IPAM request")
                    change_bulk_allocations(connection, actor, payload["changes"])
                    result = {"status": "saved"}
                elif self.path == "/api/devices/delete":
                    if set(payload) - {"addressReview", "addressReviews"} not in ({"deviceId", "revision"},
                                            {"deviceId", "revision", "relatedDevices"}):
                        raise ValueError("Invalid device delete request")
                    delete_reserved_device(connection, actor, payload["deviceId"],
                                           payload["revision"], payload.get("relatedDevices"), address_review=payload.get("addressReview"),
                                           address_reviews=payload.get("addressReviews"))
                    result = {"status": "deleted"}
                elif self.path == "/api/devices/ipam/link":
                    result = link_device_to_ipam(connection, actor,
                        read_session_cookie(self.headers.get("Cookie")), payload)
                elif self.path == "/api/devices/dependencies":
                    if set(payload) != {"dependencyId", "record", "expected"}:
                        raise ValueError("Invalid dependency request.")
                    saved = change_dependency(connection, actor, payload["dependencyId"], payload["record"],
                                              expected=payload["expected"])
                    result = {"dependency": saved}
                elif self.path == "/api/devices/views":
                    result = save_inventory_view(connection, actor, read_session_cookie(self.headers.get("Cookie")), payload)
                elif self.path in ("/api/devices/duplicate/preview", "/api/devices/duplicate"):
                    operation = preview_duplication if self.path.endswith('/preview') else duplicate_devices
                    result = operation(connection, actor, read_session_cookie(self.headers.get("Cookie")), payload)
                elif self.path == "/api/devices/create":
                    if "portDetails" in payload and not isinstance(payload["portDetails"], (dict, list)):
                        raise ValueError("Invalid Network Port Details")
                    if set(payload) - {"addressReview", "networking", "virtualDrives", "portDetails", "physicalPorts"} not in ({"record"}, {"record", "supplier"}):
                        raise ValueError("Invalid device create request")
                    if 'virtualDrives' in payload and not isinstance(payload['virtualDrives'], list):
                        raise ValueError('Virtual Drives must be a list')
                    result = {"revision": create_device(connection, actor, payload["record"],
                                                        supplier=payload.get("supplier", UNCHANGED_SUPPLIER), address_review=payload.get("addressReview"), networking=payload.get("networking"),
                                                        virtual_drives=payload.get("virtualDrives"), port_details=payload.get("portDetails"), physical_ports=payload.get("physicalPorts"))}
                elif self.path == "/api/devices/edit/save":
                    if "portDetails" in payload and not isinstance(payload["portDetails"], (dict, list)):
                        raise ValueError("Invalid Network Port Details")
                    required = {"deviceId", "revision", "record"}
                    if not required <= set(payload) <= required | {"section", "relatedDevices", "supplier", "lifecycle", "addressReview", "networking", "virtualDrives", "honeypotEdits", "rackConnectionReview", "portDetails", "physicalPorts"}:
                        raise ValueError("Invalid device save request")
                    if 'virtualDrives' in payload and not isinstance(payload['virtualDrives'], list):
                        raise ValueError('Virtual Drives must be a list')
                    result = {"revision": save_reserved_device(
                        connection, actor, payload["deviceId"], payload["revision"],
                        payload["record"], payload.get("section", "Devices"),
                        payload.get("relatedDevices"), supplier=payload.get("supplier", UNCHANGED_SUPPLIER),
                        lifecycle=payload.get("lifecycle", UNCHANGED_LIFECYCLE), address_review=payload.get("addressReview"), networking=payload.get("networking"),
                        virtual_drives=payload.get("virtualDrives"), honeypot_edits=payload.get("honeypotEdits"),
                        rack_review=payload.get("rackConnectionReview"), port_details=payload.get("portDetails"), physical_ports=payload.get("physicalPorts"))}
                elif self.path in ("/api/devices/edit/start", "/api/devices/edit/cancel"):
                    if set(payload) not in ({"deviceId"}, {"deviceId", "section"}) or not isinstance(payload["deviceId"], str):
                        raise ValueError("Device identifier required")
                    section = payload.get("section", "Devices")
                    if section not in ("Devices", "IPAM", "Racks"):
                        raise ValueError("Invalid inventory section")
                    if not can_access(connection, actor, section, edit=True):
                        raise PermissionError("Section edit permission required")
                    device_id = payload["deviceId"]
                    now = int(time.time())
                    connection.execute("BEGIN IMMEDIATE")
                    try:
                        if not can_access(connection, actor, section, edit=True):
                            raise PermissionError("Section edit permission was revoked")
                        if not feature_enabled(connection, "Devices"):
                            raise PermissionError("Devices feature is disabled")
                        connection.execute("DELETE FROM device_edit_reservations WHERE expires_at<=?", (now,))
                        if self.path.endswith("/start"):
                            device = connection.execute("SELECT revision FROM inventory_devices WHERE id=?", (device_id,)).fetchone()
                            if device is None:
                                raise ValueError("Device not found")
                            existing = connection.execute(
                                "SELECT reservation.account_id, account.username "
                                "FROM device_edit_reservations AS reservation "
                                "JOIN accounts AS account ON account.id=reservation.account_id "
                                "WHERE reservation.device_id=?", (device_id,)
                            ).fetchone()
                            if existing and existing[0] != actor:
                                raise ValueError("Device is being edited by " + existing[1])
                            if existing:
                                reservation_revision = connection.execute(
                                    "SELECT base_revision FROM device_edit_reservations WHERE device_id=?",
                                    (device_id,),
                                ).fetchone()[0]
                            else:
                                reservation_revision = device[0]
                            connection.execute(
                                "INSERT INTO device_edit_reservations(device_id,account_id,expires_at,base_revision) VALUES(?,?,?,?) "
                                "ON CONFLICT(device_id) DO UPDATE SET expires_at=excluded.expires_at",
                                (device_id, actor, now + 300, reservation_revision),
                            )
                            result = {"status": "reserved", "expiresAt": now + 300,
                                      "revision": reservation_revision}
                        else:
                            connection.execute(
                                "DELETE FROM device_edit_reservations WHERE device_id=? AND account_id=?",
                                (device_id, actor),
                            )
                            result = {"status": "released"}
                        connection.commit()
                    except BaseException:
                        connection.rollback()
                        raise
                elif self.path == "/api/account/mfa/remove":
                    if set(payload) != {"password", "code"}:
                        raise ValueError("Current password and authenticator code required")
                    account = connection.execute(
                        "SELECT username FROM accounts WHERE id=?", (actor,),
                    ).fetchone()
                    if account is None:
                        raise PermissionError("Invalid credentials or MFA request")
                    username = account[0]
                    peer = self.client_address[0]
                    if not THROTTLE.allowed(peer, username):
                        raise PermissionError("Invalid credentials or MFA request")
                    try:
                        remove_own_mfa(
                            connection, actor, payload["password"], payload["code"],
                            session_token=read_session_cookie(self.headers.get("Cookie")),
                        )
                    except (PermissionError, ValueError):
                        THROTTLE.failed(peer, username)
                        raise PermissionError("Invalid credentials or MFA request") from None
                    THROTTLE.succeeded(peer, username)
                    result = {"status": "mfa removed"}
                elif self.path == "/api/account/mfa/start":
                    if set(payload) != {"password"}:
                        raise ValueError("Password required")
                    username, secret = begin_mfa_enrolment(
                        connection, actor, payload["password"],
                        session_token=read_session_cookie(self.headers.get("Cookie")),
                    )
                    result = {"mfaSecret": secret, "mfaUri": provisioning_uri(username, secret)}
                elif self.path == "/api/account/mfa/confirm":
                    if set(payload) != {"code"}:
                        raise ValueError("Authenticator code required")
                    complete_mfa_enrolment(
                        connection, actor, payload["code"],
                        session_token=read_session_cookie(self.headers.get("Cookie")),
                    )
                    result = {"status": "mfa enrolled"}
                elif self.path == "/api/account/password":
                    if set(payload) != {"currentPassword", "newPassword"}:
                        raise ValueError("Current and new passwords required")
                    current_password = payload["currentPassword"]
                    new_password = payload["newPassword"]
                    rejected_proof = False
                    connection.execute("BEGIN IMMEDIATE")
                    try:
                        # Recheck both the session and password after the writer lock:
                        # concurrent security changes may have revoked either proof.
                        if authorised_mutation(
                                connection, self.headers.get("Cookie"), origin,
                                PUBLIC_ORIGIN, self.headers.get("X-CSRF-Token")) != actor:
                            raise PermissionError("Session no longer valid")
                        row = connection.execute(
                            "SELECT password_hash FROM accounts WHERE id=?", (actor,)
                        ).fetchone()
                        if row is None or not verify_password(current_password, row[0]):
                            rejected_proof = row is not None
                            raise ValueError("Current password is incorrect")
                        replacement_hash = hash_password(new_password)
                        connection.execute(
                            "UPDATE accounts SET password_hash=? WHERE id=?",
                            (replacement_hash, actor),
                        )
                        username = connection.execute(
                            "SELECT username FROM accounts WHERE id=?", (actor,)
                        ).fetchone()[0]
                        record_actor_event(
                            connection, actor, kind="Security", action="Updated",
                            label=username, reason="Account password changed",
                            subject=("Account", actor, username),
                            fields=["Password"],
                        )
                        connection.execute(
                            "DELETE FROM account_sessions WHERE account_id=?", (actor,)
                        )
                        connection.execute("DELETE FROM account_email_proofs WHERE account_id=?", (actor,))
                        connection.commit()
                    except BaseException:
                        connection.rollback()
                        if rejected_proof:
                            record_credential_observation(connection, 'password_change_failed', actor_id=actor, subject_id=actor)
                        raise
                    result = {"status": "password changed"}
                elif self.path in ("/api/settings/email", "/api/settings/email/test"):
                    administrator = connection.execute(
                        "SELECT active,is_admin,mfa_confirmed FROM accounts WHERE id=?",
                        (actor,),
                    ).fetchone()
                    if administrator != (1, 1, 1):
                        raise PermissionError("Verified administrator required")
                    if self.path == "/api/settings/email":
                        saved = save_smtp_settings(smtp_config_path(DB_PATH), payload)
                        record_actor_event(
                            connection, actor, kind="Security", action="Updated",
                            label="Outgoing email", reason="SMTP configuration updated",
                            fields=["Outgoing email configuration"],
                        )
                        result = saved
                    else:
                        if set(payload) != {"recipient"}:
                            raise ValueError("A test recipient is required")
                        result = send_test_email(smtp_config_path(DB_PATH), payload["recipient"])
                        record_actor_event(
                            connection, actor, kind="Security", action="Created",
                            label="SMTP test", reason="SMTP test message sent",
                            fields=["Delivery tested"],
                        )
                elif self.path == "/api/users/create":
                    if set(payload) not in ({"username", "password"},
                                            {"username", "password", "profile"}):
                        raise ValueError("Username and password required")
                    user_id = create_user(
                        connection, actor, payload["username"], payload["password"],
                        profile=payload.get("profile"),
                    )
                    result = {"id": user_id}
                elif self.path == "/api/users/profile":
                    if (set(payload) != {"userId", "profile"}
                            or type(payload["userId"]) is not int):
                        raise ValueError("Invalid user profile request")
                    administrator = connection.execute(
                        "SELECT active,is_admin,mfa_confirmed FROM accounts WHERE id=?",
                        (actor,),
                    ).fetchone()
                    if administrator != (1, 1, 1):
                        raise PermissionError("Verified administrator required")
                    result = save_profile(connection, actor, payload["profile"],
                        target_id=payload["userId"],
                        on_email_change=lambda db, target: notice_recipients.update(profile_email_notice_recipients(db, target)))
                else:
                    if type(payload.get("userId")) is not int:
                        raise ValueError("Invalid user identifier")
                    if self.path == "/api/users/delete":
                        if set(payload) != {"userId"}:
                            raise ValueError("Invalid delete request")
                        delete_user(connection, actor, payload["userId"])
                        result = {"status": "deleted"}
                    elif self.path == "/api/users/active":
                        if set(payload) != {"userId", "active"}:
                            raise ValueError("Invalid account status request")
                        set_account_active(connection, actor, payload["userId"], payload["active"])
                        result = {"status": "updated"}
                    elif self.path == "/api/users/admin":
                        if set(payload) != {"userId", "isAdmin"}:
                            raise ValueError("Invalid administrator request")
                        set_administrator(connection, actor, payload["userId"], payload["isAdmin"],
                                          session_token=read_session_cookie(self.headers.get("Cookie")))
                        result = {"status": "updated"}
                    elif self.path == "/api/users/reset-password":
                        if set(payload) != {"userId", "password", "confirmation"}:
                            raise ValueError("Temporary password and confirmation required")
                        active = reset_user_password(connection, actor, read_session_cookie(self.headers.get("Cookie")),
                                                     payload["userId"], payload["password"], payload["confirmation"])
                        result = {"status": "password reset", "active": active}
                    else:
                        raise ValueError("Unknown account operation")

        except PermissionError:
            self.respond(403, {"error": "forbidden"})
            return
        except StaleProfileEdit as exc:
            self.respond(409, {"error": str(exc), "code": "stale_profile_edit"})
            return
        except InventoryViewInputError as exc:
            self.respond(400, {"error": str(exc), "field": exc.field})
            return
        except InventoryViewConflict as exc:
            self.respond(409, {"error": str(exc), "code": "inventory_views_conflict"})
            return
        except DuplicationConflict as exc:
            self.respond(409, {"error": str(exc), "code": "stale_duplication"})
            return
        except DuplicationRowError as exc:
            self.respond(400, {"error": str(exc), "row": exc.row, "field": exc.field})
            return
        except (StaleIpamReview, StaleDependency, StaleRackConnectionReview) as exc:
            self.respond(409, {"error": str(exc)})
            return
        except (ValueError, TypeError, sqlite3.IntegrityError) as exc:
            message = str(exc)
            # This fixed identity message contains no hidden record details.
            if not isinstance(exc, DeviceIdentityConflict) and self.path not in ("/api/devices/ipam/link", "/api/devices/views", "/api/devices/dependencies") and self.path.startswith(("/api/devices/", "/api/ipam/", "/api/inventory/")):
                with connect() as connection:
                    actor = authenticated_account(connection, self.headers.get("Cookie"))
                    if not all(can_access(connection, actor, section)
                               for section in ("Devices", "IPAM", "Racks")):
                        # Validation checks the full saved inventory. Do not reveal
                        # hidden record names or addresses in a conflict message.
                        message = "Inventory operation could not be completed. Check your access and submitted values."
            self.respond(400, {"error": message})
            return
        except (OSError, smtplib.SMTPException, ssl.SSLError):
            # Do not reflect mail-server diagnostics or credential details to clients.
            self.respond(502, {"error": "SMTP operation failed. Check server configuration and connectivity."})
            return
        if security_change and self.path not in ("/api/account/password", "/api/account/mfa/confirm"):
            with connect() as connection:
                connection.execute("DELETE FROM account_email_proofs WHERE account_id=?", (payload.get("userId", actor),))
        if security_change or notice_recipients:
            notify_security_change(smtp_config_path(DB_PATH), notice_recipients, database_path=DB_PATH)
        self.respond(200, result, cookie=clear_session_cookie()
                     if self.path == "/api/account/mfa/remove" else None)

    def handle_account_email(self):
        """Keep email proofs separate from sessions, with same-origin and abuse checks."""
        if not PUBLIC_ORIGIN or not require_same_origin(self.headers.get("Origin"), PUBLIC_ORIGIN):
            self.respond(403, {"error": "forbidden"})
            return
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal() or not 0 < int(length) <= MAX_LOGIN_BYTES:
            self.respond(400, {"error": "invalid request size"})
            return
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
            self.respond(415, {"error": "JSON required"})
            return
        private = self.path.startswith("/api/account/")
        requesting = self.path.endswith("/request")
        try:
            payload = json.loads(self.rfile.read(int(length)))
            expected = ({"password"} if requesting else {"password", "token", "challengeId"}) if private else (
                {"username"} if requesting else {"token", "password", "mfa_code", "challengeId"})
            if not isinstance(payload, dict) or set(payload) != expected or any(
                    not isinstance(value, str) for value in payload.values()):
                raise ValueError("Invalid email confirmation request")
            with connect() as connection:
                actor = None
                if private:
                    actor = authorised_mutation(connection, self.headers.get("Cookie"),
                                                self.headers.get("Origin"), PUBLIC_ORIGIN,
                                                self.headers.get("X-CSRF-Token"))
                    if actor is None:
                        self.respond(403, {"error": "forbidden"})
                        return
                key = str(actor) if private else payload.get("username", "confirmation")[:256]
                peer = self.client_address[0]
                # A separate email-operation limit does not alter the existing login throttle.
                throttle_key = ("verification:" if private else "recovery:") + key
                if not MAIL_REQUESTS.allowed(peer, throttle_key):
                    if requesting and not private:
                        self.respond(200, {"message": REQUEST_MESSAGE, "challengeId": secrets.token_hex(32)})
                    else:
                        self.respond(429, {"error": "Please wait before trying again"})
                    return
                MAIL_REQUESTS.failed(peer, throttle_key)
                if private:
                    row = connection.execute("SELECT password_hash FROM accounts WHERE id=?", (actor,)).fetchone()
                    if not row or not verify_password(payload["password"], row[0]):
                        if row:
                            record_credential_observation(connection, 'email_verify_failed', actor_id=actor, subject_id=actor)
                        raise ValueError("Current credentials are invalid")
                if requesting:
                    if not private:
                        row = connection.execute("SELECT id FROM accounts WHERE username=? COLLATE NOCASE AND active=1",
                                                 (payload["username"].strip(),)).fetchone()
                        actor = row[0] if row else None
                    configured = smtp_public_settings(smtp_config_path(DB_PATH))["configured"]
                    proof = issue_email_proof(connection, actor, "verify" if private else "recover") if configured and actor else None
                    connection.commit()
                    if proof:
                        token, recipient, challenge_id = proof
                        template_id = "email-verification" if private else "password-recovery"
                        profile = connection.execute(
                            "SELECT display_name FROM account_profiles WHERE account_id=? AND email=?",
                            (actor, recipient)
                        ).fetchone()
                        queue_email(smtp_config_path(DB_PATH), recipient, TEMPLATES[template_id]["subject"],
                                    account_security_text(template_id, token), database_path=DB_PATH,
                                    template_id=template_id, display_name=profile[0] if profile else "")
                    self.respond(200, {"message": REQUEST_MESSAGE, "challengeId": proof[2] if proof else secrets.token_hex(32)})
                    return
                target = confirm_email_proof(connection, payload["token"], "verify" if private else "recover",
                                             challenge_id=payload["challengeId"], account_id=actor if private else None,
                                             password=payload["password"], mfa_code=payload.get("mfa_code"))
                recipients = security_recipients(connection, target)
                recipients.update(security_recipients(connection, administrators=True))
            notify_security_change(smtp_config_path(DB_PATH), recipients, database_path=DB_PATH)
            self.respond(200, {"status": "Email verified" if private else "Password updated; sign in with your authenticator if required"})
        except TemporaryPasswordReuse as exc:
            self.respond(400, {"error": str(exc)})
        except (ValueError, TypeError):
            self.respond(400, {"error": "Invalid or expired confirmation"})
        except (OSError, smtplib.SMTPException):
            if requesting:
                self.respond(200, {"message": REQUEST_MESSAGE, "challengeId": secrets.token_hex(32)})
            else:
                self.respond(503, {"error": "Email confirmation is temporarily unavailable"})
        except sqlite3.Error:
            self.respond(503, {"error": "database unavailable"})

    def handle_profile_photo(self):
        """Upload private user image bytes only after session and CSRF verification."""
        origin = self.headers.get("Origin")
        if not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN):
            self.respond(403, {"error": "forbidden"})
            return
        raw_length = self.headers.get("Content-Length")
        if (raw_length is None or not raw_length.isdecimal() or
                not 0 < int(raw_length) <= MAX_PHOTO_BYTES):
            self.respond(413, {"error": "Profile photo must be no larger than 5 MB"})
            return
        mime = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if mime not in ("image/png", "image/jpeg", "image/webp"):
            self.respond(415, {"error": "JPG, PNG or WEBP required"})
            return
        with connect() as connection:
            actor = authorised_mutation(
                connection, self.headers.get("Cookie"), origin, PUBLIC_ORIGIN,
                self.headers.get("X-CSRF-Token"),
            )
            if actor is None:
                self.respond(403, {"error": "forbidden"})
                return
            payload = self.rfile.read(int(raw_length))
            try:
                save_profile_photo(connection, actor, mime, payload)
            except ValueError as exc:
                self.respond(400, {"error": str(exc)})
                return
        self.respond(200, {"status": "saved"})

    def handle_import(self):
        """Authenticated server-owned import stages; never accept a candidate."""
        origin = self.headers.get("Origin")
        if not PUBLIC_ORIGIN or not require_same_origin(origin, PUBLIC_ORIGIN):
            self.respond(403, {"error": "forbidden"})
            return
        route = self.path
        content_type = self.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if content_type != ("application/octet-stream" if route.endswith("/preview") else "application/json"):
            self.respond(415, {"error": "invalid content type"})
            return
        length = self.headers.get("Content-Length")
        limit = MAX_IMPORT_BYTES if route.endswith("/preview") else MAX_LOGIN_BYTES
        if length is None or not length.isdecimal() or not 0 < int(length) <= limit:
            self.respond(413, {"error": "invalid request size"})
            return
        body = self.rfile.read(int(length))
        args = {
            "cookie_header": self.headers.get("Cookie"),
            "origin": origin, "allowed_origin": PUBLIC_ORIGIN,
            "csrf_header": self.headers.get("X-CSRF-Token"),
        }
        try:
            payload = None
            if route != "/api/import/preview":
                payload = json.loads(body)
                if not isinstance(payload, dict) or not isinstance(payload.get("draftId"), str):
                    raise ValueError("Invalid import draft request")
                if len(payload["draftId"]) > 128:
                    raise ValueError("Invalid import draft identifier")
                if set(payload) - {"draftId", "choices", "legacyMountApproved", "replacementConfirmed"}:
                    raise ValueError("Unexpected import request fields")
            with connect() as connection:
                actor = authenticated_account(connection, self.headers.get("Cookie"))
                if actor is None or not connection.execute(
                    "SELECT 1 FROM accounts WHERE id=? AND is_admin=1", (actor,)
                ).fetchone():
                    self.respond(403, {"error": "forbidden"})
                    return
                if route == "/api/import/preview":
                    draft_id, review = IMPORT_DRAFTS.begin(connection, body, **args)
                    result = {"draftId": draft_id, "review": review}
                elif route == "/api/import/access-point-choices":
                    if not isinstance(payload.get("choices"), list):
                        raise ValueError("Access Point choices required")
                    review = IMPORT_DRAFTS.choose_access_point_mounts(
                        connection, payload["draftId"], payload["choices"], **args
                    )
                    result = {"review": review}
                elif route == "/api/import/cancel":
                    IMPORT_DRAFTS.cancel_authenticated(
                        connection, payload["draftId"], **args
                    )
                    result = {"status": "cancelled"}
                else:
                    if (type(payload.get("legacyMountApproved", False)) is not bool or
                            type(payload.get("replacementConfirmed", False)) is not bool):
                        raise ValueError("Invalid confirmation flags")
                    IMPORT_DRAFTS.confirm(
                        connection, payload["draftId"],
                        legacy_mount_approved=payload.get("legacyMountApproved", False),
                        replacement_confirmed=payload.get("replacementConfirmed", False),
                        **args
                    )
                    result = {"status": "imported"}
        except PermissionError:
            self.respond(403, {"error": "forbidden"})
            return
        except ProtectedDeviceConflict as exc:
            self.respond(400, {"error": str(exc), "code": "protected_devices"})
            return
        except (ValueError, TypeError) as exc:
            self.respond(400, {"error": str(exc)})
            return
        except sqlite3.Error:
            self.respond(503, {"error": "database unavailable"})
            return
        self.respond(200, result)

    def respond(self, status, payload, *, cookie=None):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)


def main():
    initialise_database()
    validate_published_port(os.environ.get("CAFFOOT_PORT", "8080"))
    validate_public_origin(PUBLIC_ORIGIN)
    if not TLS_NAMES:
        raise RuntimeError("CAFFOOT_SERVER_ADDRESS must identify the TLS hostname or IP")
    context = ensure_certificate(TLS_DIR, TLS_NAMES)
    server = CaffootHttpsServer((HOST, PORT), Handler, context)
    # Apply the installed timezone immediately before the server accepts requests.
    with connect() as connection:
        activate_deployment_timezone(connection, os.environ.get('TZ'))
    server.serve_forever()


if __name__ == "__main__":
    main()
