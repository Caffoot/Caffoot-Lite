"""Published v1.3.3 import orchestration used by the authenticated HTTP service.

The caller supplies the original export. Authentication, source-compatible
review and final confirmation precede atomic inventory replacement."""
import json
from datetime import datetime, timezone
from backend.audit_events import attribute_event, audit_subject

from backend.import_review import (
    prepare_published_export_review, confirm_detached_import_review, require_unambiguous_legacy_types,
)
from backend.inventory import (
    stage_inventory, reconstruct_inventory, preview_inventory_counts, retain_protected_devices,
    require_legacy_replacement_compatible,
)
from backend.request_auth import authorised_inventory_import


def replace_from_published_export(connection, raw_bytes, *,
                                  cookie_header, origin, allowed_origin,
                                  csrf_header, access_point_choices=None,
                                  legacy_mount_approved=False,
                                  replacement_confirmed=False, expected_groups=None, now=None):
    """Replace inventory only after the published v1.3.3 reviews are complete.

    Never accept candidate inventory from the client. Rebuild it from original
    bytes on every call. A missing review choice or final confirmation fails
    without changing inventory. The protected HTTP import flow calls this helper.
    """
    if authorised_inventory_import(
        connection, cookie_header, origin, allowed_origin, csrf_header, now=now
    ) is None:
        raise PermissionError("Authenticated full inventory edit access required")
    review = prepare_published_export_review(raw_bytes, access_point_choices)
    candidate = confirm_detached_import_review(
        review, legacy_mount_approved=legacy_mount_approved,
        replacement_confirmed=replacement_confirmed,
    )
    # The transaction either replaces all inventory or rolls it all back.
    # Account, permission and session records stay intact. Existing history is
    # retained; reviewed group removals append their own events in this transaction.
    # Recheck identity and permissions after acquiring SQLite's write lock;
    # a concurrent administrator may have revoked access during review.
    def require_current_permission(locked_connection):
        actor = authorised_inventory_import(
            locked_connection, cookie_header, origin, allowed_origin,
            csrf_header, now=now
        )
        if actor is None:
            raise PermissionError('Inventory import permission was revoked')
        require_unambiguous_legacy_types(locked_connection, candidate)
        groups = reconstruct_inventory(locked_connection)['networkGroups']
        if groups != (expected_groups or []):
            raise ValueError('Network Groups changed or were not reviewed. Begin the import again before replacing them.')
        for offset in range(0, len(groups), 60):
            changes = [dict(action='Deleted', kind='Network Group', label=group['name'], fields=[],
                            **audit_subject('Network Group', group['id'], group['name'])) for group in groups[offset:offset+60]]
            event = dict(at=datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'), reason='Inventory saved', changes=changes, omitted=0)
            locked_connection.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)',
                                      (json.dumps(attribute_event(locked_connection, actor, event), ensure_ascii=False),))

    from .device_catalogue import seed_device_types
    stage_inventory(connection, candidate, pre_write_check=require_current_permission,
                    update_catalogue=seed_device_types)
    return True


def preview_published_export(connection, raw_bytes, *,
                             cookie_header, origin, allowed_origin,
                             csrf_header, access_point_choices=None, now=None):
    """Check the signed-in user’s access and preview an import without saving it.

    Resolve Access Point choices before showing how many records would change.
    The server keeps the original file so it can repeat the checks when the
    user confirms the replacement. A preview alone cannot approve a change.
    """
    if authorised_inventory_import(
        connection, cookie_header, origin, allowed_origin, csrf_header, now=now
    ) is None:
        raise PermissionError("Authenticated full inventory edit access required")
    review = prepare_published_export_review(raw_bytes, access_point_choices, connection=connection)
    if review.get("requiresAccessPointMountReview"):
        return {
            "requiresAccessPointMountReview": True,
            "accessPointMountConflicts": review["accessPointMountConflicts"],
            "approved": False,
            "persistenceAllowed": False,
        }
    # Preview can explain conflicts as soon as the reviewed record is known.
    # The write path independently checks current storage under its write lock.
    require_legacy_replacement_compatible(connection)
    retain_protected_devices(connection, review["candidate"]["devices"])
    return {
        "requiresAccessPointMountReview": False,
        "accessPointMountConflicts": review["accessPointMountConflicts"],
        "requiresLegacyMountReview": review["requiresLegacyMountReview"],
        "legacyMountRepairs": review["legacyMountRepairs"],
        "counts": preview_inventory_counts(
            review["candidate"], reconstruct_inventory(connection)
        ),
        "affectedNetworkGroups": reconstruct_inventory(connection)["networkGroups"],
        "approved": False,
        "persistenceAllowed": False,
    }

