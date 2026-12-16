"""Guarded publication and its fixed, per-invocation host verifier."""

import ctypes
from datetime import UTC, datetime
import errno
import fcntl
import grp
import hashlib
import json
import os
import pwd
from pathlib import Path
import re
import shutil
import socket
import stat
import subprocess
import sys
import tempfile
import time
import zipfile

PACKAGE = "caffoot-website.zip"
MANIFEST = "site.sha256"
PREVIOUS = "previous-site.sha256"
INDEXNOW_VERIFICATION_FILENAME = "b0da34391b0a4f3b9c82e765c63ac988.txt"
MAX_FILES = 10000
MAX_BYTES = 1024 ** 3
SHA256 = r"[0-9a-f]{64}"
REVISION = r"[0-9a-f]{40}"
TOKEN = r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}"
# Start children without shell, remote-client or desktop environment overrides.
COMMAND_ENV = {"PATH": "/usr/bin:/bin", "LANG": "C", "LC_ALL": "C"}
INSTALL = Path("/usr/local/libexec/caffoot-website")
PRIVATE = Path("/var/lib/caffoot-website-publication")
LAUNCHER = "publish-website.sh"
PROFILE = "publication-target.json"
JOURNAL = "setup-journal.json"
SETUP_MARKER = "setup-in-progress"
PUBLISHER = "caffoot-publisher"
RSYNC = "/usr/bin/rsync"
DOCKER = "/usr/bin/docker"
DOCKER_SOCKET = "/var/run/docker.sock"
PUBLIC_ROOT = "/usr/share/nginx/html"
MAX_REPORT = MAX_FILES * 520 + 4096
PROFILE_FIELDS = {
    "target", "live", "container", "mount", "operator_uid", "publisher_uid",
    "publisher_gid", "nginx_user", "script_revision",
}
COPY_MARKER = "publication-in-progress"
APPROVAL_FIELDS = {
    "format", "approval", "expires", "version", "source", "guides", "script_revision",
    "script_sha256", "target", "target_sha256", "zip_sha256", "site_sha256",
    "previous_sha256", "changes_sha256", "privacy", "privacy_evidence",
}


class Rejection(ValueError):
    """A required condition was not met."""


def require(condition, reason):
    if not condition:
        raise Rejection(reason)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def file_sha256(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON field.")
        result[key] = value
    return result


def read_object(data, fields):
    result = json.loads(data, object_pairs_hook=unique_object)
    require(isinstance(result, dict) and set(result) == fields, "Unexpected record format.")
    return result


def matches(value, pattern):
    return isinstance(value, str) and re.fullmatch(pattern, value) is not None


def trusted_file(path):
    metadata = path.lstat()
    require(stat.S_ISREG(metadata.st_mode) and metadata.st_nlink == 1
            and metadata.st_uid == os.geteuid() and not metadata.st_mode & 0o022,
            "A private input is not a trusted regular file.")
    return path


def private_directory(path):
    metadata = path.lstat()
    require(path.resolve() == path and stat.S_ISDIR(metadata.st_mode)
            and metadata.st_uid == os.geteuid() and stat.S_IMODE(metadata.st_mode) == 0o700,
            "Use an operator-owned private directory with mode 0700.")


def private_file(path):
    trusted_file(path)
    require(stat.S_IMODE(path.stat().st_mode) == 0o600, "Private records must have mode 0600.")
    return path


def ask(terminal, label, limit=4096):
    print(label, end="", flush=True)
    answer = terminal.readline(limit + 1)
    require(answer.endswith("\n") and len(answer) <= limit, "Input is missing or too long.")
    return answer[:-1]


def check_approval(approval):
    require(type(approval["expires"]) is int and time.time() < approval["expires"],
            "The approval has expired.")
    require(approval["format"] == 1 and type(approval["format"]) is int,
            "Unsupported approval format.")
    require(matches(approval["approval"], TOKEN) and matches(approval["version"], TOKEN),
            "Invalid approval or release identifier.")
    for field in ("source", "guides", "script_revision"):
        require(matches(approval[field], REVISION), "Use exact immutable Git revisions.")
    for field in APPROVAL_FIELDS:
        if field.endswith("sha256"):
            require(matches(approval[field], SHA256), "Invalid approval checksum.")
    require(approval["privacy"] in ("unchanged", "mixed-reviewed")
            and matches(approval["privacy_evidence"], SHA256),
            "A privacy transfer disposition and evidence digest are required.")


def valid_relative_path(name):
    # Generated public paths use ordinary printable names. Reject rsync's escaped
    # output syntax, ambiguous path segments and Windows path separators.
    return (isinstance(name, str) and len(name) <= 512
            and all(matches(part, r"[0-9A-Za-z_.()+ -]+") and part not in (".", "..")
                    and part == part.strip() for part in name.split("/")))


def directories(files):
    result = set()
    for name in files:
        parts = name.split("/")
        result.update("/".join(parts[:length]) for length in range(1, len(parts)))
    return result


def parse_manifest(data):
    entries = {}
    canonical = set()
    require(data.endswith(b"\n"), "Manifest must end with a line feed.")
    for line in data.decode("ascii").splitlines():
        digest, separator, name = line.partition("  ")
        require(separator and matches(digest, SHA256) and valid_relative_path(name)
                and name.casefold() not in canonical, "Invalid or duplicate manifest path.")
        entries[name] = digest
        canonical.add(name.casefold())
    paths = entries.keys() | directories(entries)
    require(0 < len(entries) <= MAX_FILES and list(entries) == sorted(entries)
            and not entries.keys() & directories(entries)
            and len(paths) == len({name.casefold() for name in paths}), "Manifest set or order is invalid.")
    return entries


def copy_package(intake, stage, approval, uploader_uid):
    archive = stage / PACKAGE
    descriptor = os.open(intake, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, "rb") as incoming:
        info = os.fstat(incoming.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1
                and info.st_uid == uploader_uid and not info.st_mode & 0o037,
                "The uploaded ZIP must be a private regular file owned by the operator.")
        require(info.st_size <= MAX_BYTES, "ZIP exceeds the size limit.")
        with archive.open("xb") as outgoing:
            remaining = MAX_BYTES + 1
            while chunk := incoming.read(min(1024 ** 2, remaining)):
                outgoing.write(chunk)
                remaining -= len(chunk)
                require(remaining > 0, "ZIP exceeds the size limit.")
    require(file_sha256(archive) == approval["zip_sha256"], "ZIP checksum does not match approval.")
    with zipfile.ZipFile(archive) as package:
        members = package.infolist()
        require(len(members) <= 2 * MAX_FILES + 3
                and sum(member.file_size for member in members) <= MAX_BYTES,
                "ZIP exceeds the extraction limits.")
        seen = set()
        for member in members:
            path = member.filename.removesuffix("/")
            file_type = stat.S_IFMT(member.external_attr >> 16)
            require(valid_relative_path(path) and member.orig_filename == member.filename
                    and path.casefold() not in seen
                    and file_type in (0, stat.S_IFDIR if member.is_dir() else stat.S_IFREG)
                    and not member.flag_bits & 1, "Unsafe or duplicate ZIP member.")
            seen.add(path.casefold())
        blobs = []
        for name, key in ((MANIFEST, "site_sha256"), (PREVIOUS, "previous_sha256")):
            record = package.getinfo(name)
            require(record.file_size <= MAX_FILES * 580, "Manifest exceeds the size limit.")
            blob = package.read(record)
            require(sha256(blob) == approval[key], "Manifest checksum does not match approval.")
            blobs.append(blob)
        new, previous = map(parse_manifest, blobs)
        require({"index.html", "404.html", "assets/privacy.js", "privacy/index.html",
                 INDEXNOW_VERIFICATION_FILENAME} <= new.keys(), "The production website is incomplete.")
        must_include = {MANIFEST, PREVIOUS} | {"site/" + name for name in new}
        actual = {item.filename for item in members if not item.is_dir()}
        allowed_directories = {"site/"} | {"site/" + name + "/" for name in directories(new)}
        require(actual == must_include and all(not item.is_dir() or item.filename in allowed_directories
                                              for item in members),
                "ZIP contains unexpected paths or missing production files.")
        require(shutil.disk_usage(stage).free >= sum(item.file_size for item in members),
                "Not enough private staging space.")
        site = stage / "site"
        for name in new:
            path = site / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with package.open("site/" + name) as incoming, path.open("xb") as outgoing:
                shutil.copyfileobj(incoming, outgoing)
        indexnow_key = INDEXNOW_VERIFICATION_FILENAME.removesuffix(".txt").encode("ascii")
        require((site / INDEXNOW_VERIFICATION_FILENAME).read_bytes() == indexnow_key,
                "IndexNow verification bytes do not match.")
    verify_tree(site, new)
    return site, new, previous, blobs[1]


def scan_tree(root, public_modes=False):
    files, folders = {}, set()
    def raise_scan_error(error):
        raise error

    for folder, children, names in os.walk(root, onerror=raise_scan_error):
        here = Path(folder)
        metadata = here.lstat()
        require(stat.S_ISDIR(metadata.st_mode) and not here.is_symlink(), "Unexpected directory link.")
        require(not public_modes or stat.S_IMODE(metadata.st_mode) == 0o755,
                "Public directory mode is not 0755.")
        for child in children:
            require(not (here / child).is_symlink(), "Unexpected directory link.")
            folders.add((here / child).relative_to(root).as_posix())
        for name in names:
            path = here / name
            metadata = path.lstat()
            require(stat.S_ISREG(metadata.st_mode) and metadata.st_nlink == 1,
                    "Unexpected link or special file.")
            require(not public_modes or stat.S_IMODE(metadata.st_mode) == 0o644,
                    "Public file mode is not 0644.")
            files[path.relative_to(root).as_posix()] = file_sha256(path)
    return files, folders


def verify_tree(root, expected, public_modes=False):
    require(root.is_dir() and not root.is_symlink(), "Website tree is missing or linked.")
    require(scan_tree(root, public_modes) == (expected, directories(expected)),
            "Website tree does not match the complete manifest.")


def changes(old, new):
    return {
        "add": sorted(new.keys() - old.keys()),
        "update": sorted(path for path in new.keys() & old.keys() if new[path] != old[path]),
        "remove": sorted(old.keys() - new.keys()),
    }


def change_digest(plan):
    return sha256(json.dumps(plan, sort_keys=True, separators=(",", ":")).encode("ascii"))


def verify_privacy(approval, plan):
    touched = plan["add"] + plan["update"] + plan["remove"]
    # The independent review covers the exact old/new pair; the digest alone is not proof.
    # Any served page or asset can affect privacy behaviour or presentation.
    sensitive = bool(set(touched) - {"robots.txt", "sitemap.xml", "llms.txt"})
    require(not sensitive or approval["privacy"] == "mixed-reviewed",
            "Mixed-version privacy safety has not been approved for these files.")


def run(command, timeout=None):
    return subprocess.run(command, env=COMMAND_ENV, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=False, timeout=timeout)


def mount_record(live):
    descriptor = os.open(live, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fd_info = Path(f"/proc/self/fdinfo/{descriptor}").read_text()
        mount_id = next((line.split()[1] for line in fd_info.splitlines()
                         if line.startswith("mnt_id:")), None)
    finally:
        os.close(descriptor)
    records = []
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        left, right = line.split(" - ", 1)
        fields, filesystem = left.split(), right.split()
        point = Path(re.sub(r"\\([0-7]{3})", lambda match: chr(int(match[1], 8)), fields[4]))
        require(not point.is_relative_to(live) or point == live, "Unexpected nested mount.")
        if fields[0] == mount_id and live.is_relative_to(point):
            records.append((point, fields, filesystem))
    require(records, "Host mount identity is unavailable.")
    require(len(records) == 1, "Host mount identity is ambiguous.")
    point, fields, filesystem = records[0]
    require("rw" in fields[5].split(",") and "rw" in filesystem[2].split(","),
            "The host mount is read-only.")
    return [str(point), fields[2], fields[3], filesystem[0], filesystem[1]]


def fixed_path(value):
    require(matches(value, r"/[A-Za-z0-9_./()+ -]{1,500}"), "Invalid fixed path.")
    path = Path(value)
    require(str(path) == value and path.resolve() == path and not path.is_symlink(),
            "The fixed path has changed or includes a link.")
    return path


def confirm_target(profile, work):
    live = fixed_path(profile["live"])
    require(live.is_dir() and live != Path("/") and not live.is_relative_to(work)
            and not work.is_relative_to(live), "Public and private paths are not separate.")
    require(mount_record(live) == profile["mount"], "Unexpected host mount identity.")
    return live


def verify_serving(inspect_serving, profile, live, expected):
    report = inspect_serving()
    require(report["container"] == profile["container"] and report["bind"] == str(live),
            "The live website bind does not match the fixed target.")
    readable = report["readable"]
    traversable = report["directories"]
    require(isinstance(readable, list) and len(readable) == len(expected)
            and all(valid_relative_path(name) for name in readable)
            and set(readable) == expected.keys(), "Nginx cannot read the verified public files.")
    expected_directories = directories(expected)
    require(isinstance(traversable, list) and len(traversable) == len(expected_directories)
            and all(valid_relative_path(name) for name in traversable)
            and set(traversable) == expected_directories,
            "Nginx cannot list or search all verified public directories.")


def check_writable(live, existing):
    paths = [live, *(live / name for name in sorted(existing))]
    require(all(path.is_dir() and not path.is_symlink() for path in paths),
            "Destination directories changed during permission checks.")
    return all(os.access(path, os.W_OK | os.X_OK, effective_ids=True) for path in paths)


def check_rsync(source, live, before, after, dry_run, before_folders=None):
    command = [RSYNC, "--recursive", "--checksum", "--perms",
               "--chmod=D755,F644", "--delete-delay", "--itemize-changes", "--out-format=%i|%n"]
    if dry_run:
        command.append("--dry-run")
    result = run([*command, "--", str(source) + "/", str(live) + "/"])
    require(result.returncode == 0, "Rsync dry run failed." if dry_run else "Rsync copy failed.")
    if dry_run:
        plan = changes(before, after)
        old_dirs = directories(before) if before_folders is None else before_folders
        new_dirs = directories(after)
        expected = {name: "file" for name in plan["add"] + plan["update"]}
        expected.update({name: "delete" for name in plan["remove"]})
        expected.update({name: "directory" for name in new_dirs - old_dirs})
        expected.update({name: "delete" for name in old_dirs - new_dirs})
        actual = {}
        for row in result.stdout.splitlines():
            flags, sep, name = row.partition("|")
            name = name.removesuffix("/")
            require(sep and valid_relative_path(name) and name not in actual,
                    "Unexpected output from the rsync dry run.")
            if flags.startswith("*deleting"):
                actual[name] = "delete"
            elif flags.startswith(">f"):
                actual[name] = "file"
            elif flags.startswith("cd"):
                actual[name] = "directory"
            else:
                raise Rejection("Unexpected mode or entry in the rsync dry run.")
        require(actual == expected, "Rsync dry run differs from the approved changes.")


def sync_directory(path):
    descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def save_state(work, state, **updates):
    changed = {**state, **updates}
    with tempfile.NamedTemporaryFile(mode="w", dir=work, delete=False, encoding="utf-8") as file:
        json.dump(changed, file, sort_keys=True)
        file.write("\n")
        file.flush()
        os.fsync(file.fileno())
    os.replace(file.name, work / "publication-state.json")
    sync_directory(work)
    state.update(changed)


def load_state(work):
    state = read_object(private_file(work / "publication-state.json").read_bytes(),
                        {"baseline", "approval", "used", "phase", "backup", "receipt"})
    require(matches(state["baseline"], SHA256) and isinstance(state["used"], list)
            and all(matches(identifier, TOKEN) for identifier in state["used"]),
            "Invalid private publication state.")
    return state


def make_backup(work, live, previous, previous_blob):
    require(shutil.disk_usage(work).free >= sum((live / name).stat().st_size for name in previous),
            "Not enough private rollback space.")
    backup = Path(tempfile.mkdtemp(prefix="backup-", dir=work))
    shutil.copytree(live, backup / "site", symlinks=True)
    verify_tree(backup / "site", previous, public_modes=True)
    (backup / MANIFEST).write_bytes(previous_blob)
    require((backup / MANIFEST).read_bytes() == previous_blob, "Backup manifest did not read back.")
    for name in previous:
        with (backup / "site" / name).open("rb") as file:
            os.fsync(file.fileno())
    with (backup / MANIFEST).open("rb") as file:
        os.fsync(file.fileno())
    for name in sorted(directories(previous), reverse=True):
        sync_directory(backup / "site" / name)
    sync_directory(backup / "site")
    sync_directory(backup)
    sync_directory(work)
    return backup


def sync_public_tree(live, expected):
    for name in expected:
        with (live / name).open("rb") as file:
            os.fsync(file.fileno())
    for name in sorted(directories(expected), reverse=True):
        sync_directory(live / name)
    sync_directory(live)


def verify_after_copy(inspect_serving, live, profile, expected):
    verify_tree(live, expected, public_modes=True)
    verify_serving(inspect_serving, profile, live, expected)
    sync_public_tree(live, expected)


def roll_back(inspect_serving, work, live, profile, state, backup, previous, new, identity):
    try:
        checked = confirm_target(profile, work)
        require(checked == live and (live.stat().st_dev, live.stat().st_ino) == identity,
                "Destination changed after the copy began.")
        current, folders = scan_tree(live, public_modes=True)
        require(folders <= directories(previous) | directories(new)
                and all(digest in (previous.get(name), new.get(name)) for name, digest in current.items()),
                "Unexpected files or third-party writes prevent automatic rollback.")
        require(check_writable(live, folders), "Rollback permissions are unavailable.")
        require(file_sha256(backup / MANIFEST) == state["baseline"], "Backup manifest has changed.")
        verify_tree(backup / "site", previous, public_modes=True)
        check_rsync(backup / "site", live, current, previous,
                    dry_run=True, before_folders=folders)
        check_rsync(backup / "site", live, current, previous, dry_run=False)
        verify_after_copy(inspect_serving, live, profile, previous)
        save_state(work, state, phase="rolled-back",
                   receipt={**state["receipt"], "restored_utc": datetime.now(UTC).isoformat(timespec="seconds")})
        clear_copy_marker(work)
        print("Publication failed. The previous website was restored and verified.", flush=True)
        return 4
    except (OSError, ValueError, KeyError, subprocess.SubprocessError, KeyboardInterrupt):
        print("Recovery required. Restoration was not verified. Keep the private backup.", flush=True)
        return 5


def set_copy_marker(work):
    with (work / COPY_MARKER).open("xb") as marker:
        marker.write(b"Publication is unresolved. Retain the private backup.\n")
        marker.flush()
        os.fsync(marker.fileno())
    sync_directory(work)


def clear_copy_marker(work):
    (work / COPY_MARKER).unlink()
    sync_directory(work)


def publish(work, intake, terminal, profile_bytes, script_checksum, inspect_serving, state, progress):
    profile = read_object(profile_bytes, PROFILE_FIELDS)
    approval = read_object(ask(terminal, "Paste the approved publication line: "), APPROVAL_FIELDS)
    check_approval(approval)
    require(approval["target"] == profile["target"] and approval["target_sha256"] == sha256(profile_bytes)
            and approval["script_revision"] == profile["script_revision"]
            and approval["script_sha256"] == script_checksum,
            "Approval does not match the reviewed script or fixed target.")
    require(approval["approval"] not in state["used"] and approval["previous_sha256"] == state["baseline"]
            and approval["site_sha256"] != state["baseline"],
            "Approval was used, is stale or describes the already deployed site.")
    with tempfile.TemporaryDirectory(prefix="stage-", dir=work) as temporary:
        site, new, previous, previous_blob = copy_package(
            intake / PACKAGE, Path(temporary), approval, profile["operator_uid"],
        )
        plan = changes(previous, new)
        require(any(plan.values()) and change_digest(plan) == approval["changes_sha256"]
                and not (new.keys() & directories(previous) or previous.keys() & directories(new)),
                "The reviewed change set does not match or replaces a directory with a file.")
        verify_privacy(approval, plan)
        live = confirm_target(profile, work)
        identity = (live.stat().st_dev, live.stat().st_ino)
        verify_tree(live, previous, public_modes=True)
        verify_serving(inspect_serving, profile, live, previous)
        require(check_writable(live, directories(previous)),
                "The restricted publisher cannot write and search the destination.")
        sync_public_tree(live, previous)
        backup = make_backup(work, live, previous, previous_blob)
        check_rsync(site, live, previous, new, dry_run=True)
        print("Verified dry run for", approval["version"], approval["source"], flush=True)
        print("Accepted guide revision:", approval["guides"], flush=True)
        print("Target:", approval["target"], "ZIP SHA-256:", approval["zip_sha256"], flush=True)
        for action, names in plan.items():
            for name in names:
                print(action, name, flush=True)
        if ask(terminal, "Review the dry run. Type DEPLOY to proceed: ") != "DEPLOY":
            print("Cancelled. No public files were copied.", flush=True)
            return 3
        check_approval(approval)
        target = confirm_target(profile, work)
        require(target == live and (live.stat().st_dev, live.stat().st_ino) == identity
                and check_writable(live, directories(previous)),
                "Destination identity or permissions changed after the prompt.")
        verify_tree(live, previous, public_modes=True)
        verify_serving(inspect_serving, profile, live, previous)
        verify_tree(site, new)
        verify_tree(backup / "site", previous, public_modes=True)
        require(file_sha256(backup / MANIFEST) == state["baseline"], "Backup manifest has changed.")
        check_rsync(site, live, previous, new, dry_run=True)
        receipt = {name: approval[name] for name in (
            "version", "source", "guides", "script_revision", "zip_sha256",
            "site_sha256", "previous_sha256", "changes_sha256", "privacy_evidence",
        )}
        receipt["started_utc"] = datetime.now(UTC).isoformat(timespec="seconds")
        receipt["changes"] = {action: len(names) for action, names in plan.items()}
        set_copy_marker(work)
        progress["copy_started"] = True
        save_state(work, state, phase="copy-started", approval=approval["approval"],
                   used=[*state["used"], approval["approval"]], backup=backup.name, receipt=receipt)
        try:
            check_rsync(site, live, previous, new, dry_run=False)
            save_state(work, state, phase="verification-pending")
            require(confirm_target(profile, work) == live
                    and (live.stat().st_dev, live.stat().st_ino) == identity,
                    "Destination changed during copy.")
            verify_after_copy(inspect_serving, live, profile, new)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError, KeyboardInterrupt) as error:
            reason = str(error) if isinstance(error, Rejection) else "A local check did not finish."
            print(f"Publication failed during {state['phase']}: {reason}", flush=True)
            return roll_back(inspect_serving, work, live, profile, state, backup, previous, new, identity)
        try:
            save_state(work, state, baseline=approval["site_sha256"], phase="verified",
                       receipt={**receipt, "verified_utc": datetime.now(UTC).isoformat(timespec="seconds"),
                                "file_count": len(new)})
            clear_copy_marker(work)
        except OSError:
            print("Recovery required. The final on-host state was not confirmed durable.", flush=True)
            return 5
        print(f"Publication verified on-host: {len(new)} files. External checks remain separate.", flush=True)
        return 0


def publisher_main(work, intake, profile_bytes, script_checksum, inspect_serving):
    os.umask(0o077)
    progress = {"copy_started": False}
    try:
        require(os.geteuid() != 0
                and not os.access(DOCKER_SOCKET, os.W_OK, effective_ids=True),
                "The publisher may not run as root or access the Docker socket.")
        private_directory(work)
        lock_path = private_file(work / "publication.lock") if (work / "publication.lock").exists() else work / "publication.lock"
        descriptor = os.open(lock_path, os.O_CREAT | os.O_NOFOLLOW | os.O_RDWR, 0o600)
        with os.fdopen(descriptor, "r+") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except OSError as error:
                if error.errno in (errno.EACCES, errno.EAGAIN):
                    raise Rejection("Another publication holds the lock.") from error
                raise
            if os.path.lexists(work / COPY_MARKER):
                print("Recovery required. A prior publication did not finish.", flush=True)
                return 5
            state = load_state(work)
            if state["phase"] not in ("ready", "verified", "rolled-back"):
                print("Recovery required. A prior publication did not finish.", flush=True)
                return 5
            with open("/dev/tty", "r", encoding="ascii") as terminal:
                return publish(work, intake, terminal, profile_bytes, script_checksum, inspect_serving, state, progress)
    except (Exception, KeyboardInterrupt) as error:
        if progress["copy_started"]:
            print("Recovery required. Public files may have changed; retain the private backup.", flush=True)
            return 5
        if isinstance(error, KeyboardInterrupt):
            print("Cancelled. Check the private state before retrying.", flush=True)
            return 3
        reason = str(error) if isinstance(error, Rejection) else "An input or local check failed."
        print(f"Publication stopped: {reason} No public files were copied.", flush=True)
        return 2


def protected_path(path, directory=False):
    path = fixed_path(str(path))
    for entry in (path, *path.parents):
        mode = entry.stat()
        require(mode.st_uid == 0 and not mode.st_mode & 0o022,
                "A trusted host path is not administrator-owned and protected.")
    require(path.is_dir() if directory else path.is_file(), "A trusted host path has the wrong type.")
    return path


def protected_record(path):
    path = protected_path(path)
    require(path.stat().st_nlink == 1 and stat.S_IMODE(path.stat().st_mode) == 0o600,
            "The host record is not private.")
    return path.read_bytes()


def bundle_checksum(launcher_bytes, publisher_bytes):
    record = f"{sha256(launcher_bytes)}  {LAUNCHER}\n{sha256(publisher_bytes)}  website_publication.py\n"
    return sha256(record.encode("ascii"))


def installed_checksum():
    return bundle_checksum(protected_path(INSTALL / LAUNCHER).read_bytes(),
                           protected_path(INSTALL / "website_publication.py").read_bytes())


def validate_profile(profile):
    for field in ("operator_uid", "publisher_uid", "publisher_gid"):
        require(type(profile[field]) is int and profile[field] > 0, "Invalid fixed host identity.")
    require(profile["operator_uid"] != profile["publisher_uid"]
            and matches(profile["target"], TOKEN) and matches(profile["container"], SHA256)
            and matches(profile["script_revision"], REVISION)
            and matches(profile["nginx_user"], r"[1-9][0-9]*:[0-9]+"),
            "Invalid fixed host profile.")
    account = pwd.getpwnam(PUBLISHER)
    require(account.pw_uid == profile["publisher_uid"] and account.pw_gid == profile["publisher_gid"]
            and account.pw_shell == "/usr/sbin/nologin" and account.pw_dir == "/nonexistent"
            and set(os.getgrouplist(PUBLISHER, account.pw_gid)) == {account.pw_gid},
            "The publisher is not the dedicated non-interactive account.")
    require(all((member.pw_uid != account.pw_uid and member.pw_gid != account.pw_gid)
                or member.pw_name == PUBLISHER for member in pwd.getpwall())
            and set(grp.getgrgid(account.pw_gid).gr_mem) <= {PUBLISHER},
            "The publisher UID or primary group is shared.")
    locked = run(["/usr/bin/passwd", "-S", PUBLISHER], timeout=5)
    require(locked.returncode == 0 and locked.stdout.split()[:2] == [PUBLISHER, "L"],
            "The publisher password is not locked.")


def drop_privileges(uid, gid):
    require(uid > 0 and gid > 0, "The publisher must be unprivileged.")
    os.setgroups([])
    os.setresgid(gid, gid, gid)
    os.setresuid(uid, uid, uid)
    disable_privilege_gain()
    require(os.getresuid() == (uid, uid, uid) and os.getresgid() == (gid, gid, gid)
            and not os.getgroups(), "Could not permanently restrict the publisher identity.")


def disable_privilege_gain():
    libc = ctypes.CDLL(None, use_errno=True)
    # Linux PR_SET_NO_NEW_PRIVS disables privilege gain through setuid programs
    # and file capabilities in descendants such as rsync.
    require(libc.prctl(38, 1, 0, 0, 0) == 0 and libc.prctl(39, 0, 0, 0, 0) == 1,
            "Could not disable privilege gain.")


def serving_report(profile):
    # Only this administrator-owned side can call Docker. Neither commands nor
    # Docker arguments are read from the IPC stream, terminal, staging or ZIP.
    command = [DOCKER, "--host", "unix://" + DOCKER_SOCKET]
    container, live = profile["container"], profile["live"]

    def docker(*arguments):
        return subprocess.run([*command, *arguments], env=COMMAND_ENV, stdin=subprocess.DEVNULL,
                              capture_output=True, check=True, timeout=20).stdout

    def verify_bind():
        item, = json.loads(docker("inspect", "--type", "container", container))
        mounts = item["Mounts"]
        bind, = (entry for entry in mounts if entry["Destination"] == PUBLIC_ROOT)
        require(item["Id"] == container and item["State"]["Running"]
                and bind["Type"] == "bind" and bind["Source"] == live and bind["RW"] is False
                and not any(entry["Destination"].startswith(PUBLIC_ROOT + "/") for entry in mounts),
                "The fixed read-only website bind does not match.")

    verify_bind()
    readable = docker(
        "exec", "--user", profile["nginx_user"], container, "/bin/sh", "-c",
        "PATH=/usr/bin:/bin; export PATH; cd /usr/share/nginx/html && "
        "find . -exec /bin/sh -c "
        "'for entry do [ ! -L \"$entry\" ] || exit 1; "
        "if [ -d \"$entry\" ]; then "
        "[ -r \"$entry\" ] && [ -x \"$entry\" ] && printf \"D%s\\000\" \"$entry\" || exit 1; "
        "elif [ -f \"$entry\" ]; then "
        "[ -r \"$entry\" ] && printf \"F%s\\000\" \"$entry\" || exit 1; "
        "else exit 1; fi; done' verify-public-entry {} +",
    )
    require(len(readable) <= MAX_REPORT and readable.endswith(b"\0"),
            "Invalid Nginx-readable entry report.")
    entries = readable[:-1].decode("ascii").split("\0")
    require(entries.count("D.") == 1, "Nginx cannot list and search the website root.")
    files, folders = [], []
    for entry in entries:
        if entry == "D.":
            continue
        require(entry.startswith(("D./", "F./")) and valid_relative_path(entry[3:]),
                "Invalid name in the Nginx-readable entry report.")
        (folders if entry[0] == "D" else files).append(entry[3:])
    verify_bind()
    return {"container": container, "bind": live, "readable": files, "directories": folders}


def verify_requests(connection, profile, still_installed):
    with connection.makefile("rwb", buffering=0) as stream:
        for _ in range(12):
            request = stream.read(1)
            if not request:
                return
            require(request == b"V", "Unknown host-verifier request.")
            try:
                require(still_installed(), "The trusted installation changed.")
                result = serving_report(profile)
            except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
                result = {}
            connection.sendall(json.dumps(result, ensure_ascii=True).encode("ascii") + b"\n")


def request_report(connection, stream):
    connection.sendall(b"V")
    line = stream.readline(MAX_REPORT + 1)
    require(line.endswith(b"\n") and len(line) <= MAX_REPORT, "The host verifier did not respond.")
    return read_object(line, {"container", "bind", "readable", "directories"})


def verify_intake(path, profile):
    info = path.lstat()
    require(not path.is_symlink() and stat.S_ISDIR(info.st_mode)
            and (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode))
            == (profile["operator_uid"], profile["publisher_gid"], 0o2750),
            "The fixed private upload directory has changed.")


def root_main():
    import signal

    os.umask(0o077)
    require(os.geteuid() == 0 and len(sys.argv) == 1 and Path(__file__) == INSTALL / "website_publication.py",
            "Use the fixed administrator-owned publisher without arguments.")
    protected_path(INSTALL, directory=True)
    with protected_path(INSTALL / "setup.lock").open("rb") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        require(not os.path.lexists(INSTALL / SETUP_MARKER), "Setup is unresolved. Do not publish.")
        journal = json.loads(protected_record(INSTALL / JOURNAL))
        require(journal["provisioning"] == sha256(protected_record(INSTALL / "provisioning.json")),
                "The reviewed setup record does not match this installation.")
        require(journal["phase"] == "installed", "Setup is not complete. Do not publish.")
        profile_bytes = protected_record(INSTALL / PROFILE)
        profile = read_object(profile_bytes, PROFILE_FIELDS)
        validate_profile(profile)
        require(os.environ.get("SUDO_UID", "0") in ("0", str(profile["operator_uid"])),
                "The launcher was not started by the approved operator.")
        checksum = installed_checksum()
        require(journal["bundle"] == checksum and journal["profile"] == sha256(profile_bytes),
                "The approved publisher installation has changed.")
        for executable in (RSYNC, DOCKER):
            protected_path(Path(executable))
        protected_path(PRIVATE, directory=True)
        intake = PRIVATE / "intake"
        verify_intake(intake, profile)

        def still_installed():
            return (protected_record(INSTALL / PROFILE) == profile_bytes
                    and installed_checksum() == checksum)

        os.chdir("/")
        parent, child = socket.socketpair()
        with parent, child:
            pid = os.fork()
            if pid == 0:
                parent.close()
                lock.close()
                status = 2
                try:
                    for name in os.listdir("/proc/self/fd"):
                        descriptor = int(name)
                        if descriptor > 2 and descriptor != child.fileno():
                            try:
                                os.close(descriptor)
                            except OSError as error:
                                if error.errno != errno.EBADF:
                                    raise
                    drop_privileges(profile["publisher_uid"], profile["publisher_gid"])
                    os.environ.clear()
                    os.environ.update(COMMAND_ENV)
                    os.chdir(PRIVATE / "work")
                    with child.makefile("rb") as response:
                        status = publisher_main(PRIVATE / "work", intake, profile_bytes,
                                                checksum, lambda: request_report(child, response))
                except (Exception, KeyboardInterrupt):
                    print("The restricted publisher could not start or finish. Check private state.",
                          file=sys.stderr, flush=True)
                finally:
                    child.close()
                    os._exit(status)
            child.close()
            # Ctrl-C belongs to the publishing child so it can run its recovery checks.
            previous = signal.signal(signal.SIGINT, signal.SIG_IGN)
            try:
                verify_requests(parent, profile, still_installed)
            except (OSError, Rejection):
                pass
            finally:
                parent.close()
                _, status = os.waitpid(pid, 0)
                signal.signal(signal.SIGINT, previous)
            code = os.waitstatus_to_exitcode(status)
            if code < 0:
                print("The publisher was interrupted. Check private state before retrying.", flush=True)
                return 5
            return code


if __name__ == "__main__":
    try:
        sys.exit(root_main())
    except (Exception, KeyboardInterrupt):
        print("Publication stopped: trusted setup or launcher is unavailable. Check private state before retrying.",
              file=sys.stderr)
        sys.exit(2)
