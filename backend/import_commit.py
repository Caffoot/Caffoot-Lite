"""Atomic inventory replacement for the confirmed v1.3.3 import workflow.

The authenticated import service checks source compatibility, review and
permissions before using this transaction. Account data is preserved."""
from backend.device_catalogue import seed_device_types
from backend.import_review import prepare_published_export_review, require_unambiguous_legacy_types
from backend.inventory import (
    _write_detached, reconstruct_inventory, preview_inventory_counts,
)


class RestoreCancelled(ValueError):
    """Required import review or confirmation was declined."""


def prepare_restore_confirmation(raw_bytes, *, access_point_choices=None,
                                 legacy_mount_approved=False):
    """Prepare read-only import review; approvals never imply persistence."""
    return prepare_published_export_review(raw_bytes, access_point_choices)


def restore_reviewed_export_offline(connection, raw_bytes, *,
                                    access_point_choices=None,
                                    legacy_mount_approved=False,
                                    final_confirmed=False, expected_groups=None):
    """Offline-only migration: validate, confirm, replace atomically or rollback."""
    if not final_confirmed:
        raise RestoreCancelled("Restore cancelled before final confirmation.")
    review = prepare_restore_confirmation(
        raw_bytes, access_point_choices=access_point_choices,
        legacy_mount_approved=legacy_mount_approved,
    )
    if review.get("requiresAccessPointMountReview"):
        raise RestoreCancelled("Access Point placement review is required.")
    if review["requiresLegacyMountReview"] and not legacy_mount_approved:
        raise RestoreCancelled("Legacy placement review is required.")
    candidate = review["candidate"]
    connection.execute("BEGIN IMMEDIATE")
    try:
        require_unambiguous_legacy_types(connection, candidate)
        current = reconstruct_inventory(connection)
        if current["networkGroups"] != (expected_groups or []):
            raise ValueError("Review the current Network Groups before replacing inventory.")
        summary = preview_inventory_counts(candidate, current)
        _write_detached(connection, candidate)
        restored = reconstruct_inventory(connection)
        expected = {key: value for key, value in candidate.items()
                    if key != "caffootBackup"}
        if restored != expected:
            raise RuntimeError("Saved import verification failed.")
        seed_device_types(connection)
        connection.commit()
        return summary
    except BaseException:
        connection.rollback()
        raise
