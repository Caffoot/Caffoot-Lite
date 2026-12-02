"""Read-only input checks for the offline website synchronisation utility."""

import json
import re
import subprocess
from pathlib import Path, PurePosixPath


class InputError(ValueError):
    """A synchronisation input does not meet the approved contract."""


def _git(root, *args):
    try:
        return subprocess.run(
            ["git", "-C", str(root), *args], check=True,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError) as exc:
        raise InputError("Unable to verify local Git checkout") from exc


def verify_checkout(root, revision):
    """Require a clean checkout root at the explicit full revision."""
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise InputError("An explicit full Git revision is required")
    root = Path(root).resolve(strict=True)
    if not root.is_dir() or Path(_git(root, "rev-parse", "--show-toplevel")).resolve() != root:
        raise InputError("Input must be the checkout root")
    if _git(root, "rev-parse", "HEAD") != revision:
        raise InputError("Checkout revision does not match the requested revision")
    if _git(root, "status", "--porcelain", "--untracked-files=all"):
        raise InputError("Checkout must be clean")
    return root


def source_file(root, relative):
    """Resolve only an existing tracked regular file without symlink traversal."""
    if not isinstance(relative, str) or not relative or "\\" in relative:
        raise InputError("Invalid relative source path")
    parts = relative.split("/")
    if any(part in ("", ".", "..") or ":" in part or "\x00" in part for part in parts):
        raise InputError("Invalid relative source path")
    if PurePosixPath(relative).is_absolute():
        raise InputError("Absolute source paths are not allowed")
    root = Path(root).resolve(strict=True)
    current = root
    for part in parts:
        current = current / part
        if current.is_symlink():
            raise InputError("Symlinks are not allowed in source paths")
    if not current.is_file() or not current.resolve().is_relative_to(root):
        raise InputError("Source file is missing or outside the checkout")
    if _git(root, "--literal-pathspecs", "ls-files", "--", relative) != relative:
        raise InputError("Source file must be tracked")
    return current


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise InputError(f"Duplicate JSON field: {key}")
        result[key] = value
    return result


def _invalid_constant(value):
    raise InputError(f"Non-standard JSON constant: {value}")


def load_versioned_json(root, relative, version):
    """Reject ambiguous JSON and unsupported or inconsistent version headers."""
    if not isinstance(version, str) or not re.fullmatch(r"[0-9]+\.[0-9]+(?:\.[0-9]+)?", version):
        raise InputError("An explicit product version is required")
    path = source_file(root, relative)
    try:
        value = json.loads(path.read_text(encoding="utf-8"),
                           object_pairs_hook=_unique_object,
                           parse_constant=_invalid_constant)
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise InputError("Invalid UTF-8 JSON content") from exc
    if not isinstance(value, dict) or type(value.get("schemaVersion")) is not int or value["schemaVersion"] != 1:
        raise InputError("Unsupported or missing schemaVersion")
    if value.get("version") != version:
        raise InputError("Content version does not match the requested version")
    return value
