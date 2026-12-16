#!/bin/sh
# Use the local Python standard library for validation. Read prompts from the terminal.
exec /usr/bin/python3 -I - "$0" "$@" <<'PY'
from datetime import UTC, datetime
import errno
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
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
PROFILE_FIELDS = {
    "target", "live", "container", "mount", "operator_uid",
    "verifier", "verifier_sha256", "rsync", "copy_identity", "script_revision",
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


def copy_package(intake, stage, approval):
    source = trusted_file(intake)
    require(source.stat().st_size <= MAX_BYTES, "ZIP exceeds the size limit.")
    archive = stage / PACKAGE
    with source.open("rb") as incoming, archive.open("xb") as outgoing:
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


def verify_serving(profile, live, expected):
    # The separate host verifier takes no input and performs read-only checks.
    verifier = fixed_path(profile["verifier"])
    for path in (verifier, *verifier.parents):
        info = path.stat()
        require(info.st_uid == 0 and not info.st_mode & 0o022,
                "The fixed host verifier or one of its directories is not protected.")
    require(verifier.is_file() and matches(profile["verifier_sha256"], SHA256)
            and file_sha256(verifier) == profile["verifier_sha256"],
            "The fixed host verifier has changed.")
    require(not os.access("/var/run/docker.sock", os.W_OK, effective_ids=True),
            "The publisher must not have Docker socket access.")
    result = run([str(verifier)], timeout=60)
    require(result.returncode == 0, "Cannot verify the website bind and Nginx readability.")
    report = read_object(result.stdout, {"container", "bind", "readable"})
    require(report["container"] == profile["container"] and report["bind"] == str(live),
            "The live website bind does not match the fixed target.")
    readable = report["readable"]
    require(isinstance(readable, list) and len(readable) == len(expected)
            and all(valid_relative_path(name) for name in readable)
            and set(readable) == expected.keys(), "Nginx cannot read the verified public files.")


def check_writable(live, existing, elevated=False):
    root_checks = [live, *(live / name for name in sorted(existing))]
    require(all(path.is_dir() and not path.is_symlink() for path in root_checks),
            "Destination directories changed during permission checks.")
    if elevated:
        return all(run(["/usr/bin/sudo", "-n", "-u", "root", "--", "/usr/bin/test", check, str(path)]).returncode == 0
                   for path in root_checks for check in ("-w", "-x"))
    return all(os.access(path, os.W_OK | os.X_OK, effective_ids=True) for path in root_checks)


def check_rsync(profile, elevated, source, live, before, after, dry_run, before_folders=None):
    prefix = ["/usr/bin/sudo", "-n", "-u", "root", "--"] if elevated else []
    command = [*prefix, profile["rsync"], "--recursive", "--checksum", "--perms",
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


def verify_after_copy(live, profile, expected):
    verify_tree(live, expected, public_modes=True)
    verify_serving(profile, live, expected)
    sync_public_tree(live, expected)


def roll_back(work, live, profile, state, backup, previous, new, elevated, identity):
    try:
        checked = confirm_target(profile, work)
        require(checked == live and (live.stat().st_dev, live.stat().st_ino) == identity,
                "Destination changed after the copy began.")
        current, folders = scan_tree(live, public_modes=True)
        require(folders <= directories(previous) | directories(new)
                and all(digest in (previous.get(name), new.get(name)) for name, digest in current.items()),
                "Unexpected files or third-party writes prevent automatic rollback.")
        require(check_writable(live, folders, elevated), "Rollback permissions are unavailable.")
        require(file_sha256(backup / MANIFEST) == state["baseline"], "Backup manifest has changed.")
        verify_tree(backup / "site", previous, public_modes=True)
        check_rsync(profile, elevated, backup / "site", live, current, previous,
                    dry_run=True, before_folders=folders)
        check_rsync(profile, elevated, backup / "site", live, current, previous, dry_run=False)
        verify_after_copy(live, profile, previous)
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


def publish(work, terminal, script, state, progress):
    profile_file = private_file(work / "publication-target.json")
    profile_bytes = profile_file.read_bytes()
    profile = read_object(profile_bytes, PROFILE_FIELDS)
    require(type(profile["operator_uid"]) is int and profile["operator_uid"] == os.geteuid()
            and os.geteuid() != 0 and matches(profile["target"], TOKEN)
            and matches(profile["container"], SHA256)
            and profile["copy_identity"] in ("operator", "root"),
            "The fixed operator, container or copy identity is invalid.")
    elevated = profile["copy_identity"] == "root"
    executable = fixed_path(profile["rsync"])
    info = executable.stat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid in (0, os.geteuid())
            and not info.st_mode & 0o022 and os.access(executable, os.X_OK),
            "The fixed local rsync is not trusted or executable.")
    require(not elevated or (executable == Path("/usr/bin/rsync") and info.st_uid == 0),
            "Only the fixed system rsync may be elevated.")
    approval = read_object(ask(terminal, "Paste the approved publication line: "), APPROVAL_FIELDS)
    check_approval(approval)
    require(approval["target"] == profile["target"] and approval["target_sha256"] == sha256(profile_bytes)
            and approval["script_revision"] == profile["script_revision"]
            and approval["script_sha256"] == file_sha256(script),
            "Approval does not match the reviewed script or fixed target.")
    require(approval["approval"] not in state["used"] and approval["previous_sha256"] == state["baseline"]
            and approval["site_sha256"] != state["baseline"],
            "Approval was used, is stale or describes the already deployed site.")
    private_directory(work / "intake")
    with tempfile.TemporaryDirectory(prefix="stage-", dir=work) as temporary:
        site, new, previous, previous_blob = copy_package(work / "intake" / PACKAGE, Path(temporary), approval)
        plan = changes(previous, new)
        require(any(plan.values()) and change_digest(plan) == approval["changes_sha256"]
                and not (new.keys() & directories(previous) or previous.keys() & directories(new)),
                "The reviewed change set does not match or replaces a directory with a file.")
        verify_privacy(approval, plan)
        live = confirm_target(profile, work)
        identity = (live.stat().st_dev, live.stat().st_ino)
        verify_tree(live, previous, public_modes=True)
        verify_serving(profile, live, previous)
        require(check_writable(live, directories(previous), elevated),
                "The fixed copy identity cannot write and search the destination.")
        sync_public_tree(live, previous)
        backup = make_backup(work, live, previous, previous_blob)
        check_rsync(profile, elevated, site, live, previous, new, dry_run=True)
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
        require(profile_file.read_bytes() == profile_bytes and file_sha256(script) == approval["script_sha256"],
                "The reviewed script or target changed after the prompt.")
        target = confirm_target(profile, work)
        require(target == live and (live.stat().st_dev, live.stat().st_ino) == identity
                and check_writable(live, directories(previous), elevated),
                "Destination identity or permissions changed after the prompt.")
        verify_tree(live, previous, public_modes=True)
        verify_serving(profile, live, previous)
        verify_tree(site, new)
        verify_tree(backup / "site", previous, public_modes=True)
        require(file_sha256(backup / MANIFEST) == state["baseline"], "Backup manifest has changed.")
        check_rsync(profile, elevated, site, live, previous, new, dry_run=True)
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
            check_rsync(profile, elevated, site, live, previous, new, dry_run=False)
            save_state(work, state, phase="verification-pending")
            require(confirm_target(profile, work) == live
                    and (live.stat().st_dev, live.stat().st_ino) == identity,
                    "Destination changed during copy.")
            verify_after_copy(live, profile, new)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError, KeyboardInterrupt) as error:
            reason = str(error) if isinstance(error, Rejection) else "A local check did not finish."
            print(f"Publication failed during {state['phase']}: {reason}", flush=True)
            return roll_back(work, live, profile, state, backup, previous, new, elevated, identity)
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


def main():
    os.umask(0o077)
    progress = {"copy_started": False}
    try:
        require(len(sys.argv) == 2, "Use ./publish-website.sh without arguments.")
        work = Path.cwd()
        private_directory(work)
        script = trusted_file(work / "publish-website.sh")
        require(Path(sys.argv[1]).resolve() == script, "Use the reviewed copy in its private directory.")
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
                return publish(work, terminal, script, state, progress)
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


sys.exit(main())
PY
