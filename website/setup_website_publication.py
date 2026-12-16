#!/usr/bin/python3
"""Prepare or recover the restricted website publisher. Run only as the host administrator."""

from contextlib import contextmanager
import fcntl
import grp
import hashlib
import json
import os
from pathlib import Path
import pwd
import re
import stat
import subprocess
import sys
from types import ModuleType

INSTALL = Path("/usr/local/libexec/caffoot-website")
PRIVATE = Path("/var/lib/caffoot-website-publication")
PROFILE = "publication-target.json"
JOURNAL = "setup-journal.json"
SETUP_MARKER = "setup-in-progress"
PROVISION = "provisioning.json"
ACCOUNT = "caffoot-publisher"
PROGRAM = "website_publication.py"
LAUNCHER = "publish-website.sh"
ENV = {"PATH": "/usr/bin:/bin", "LANG": "C", "LC_ALL": "C"}
PLAN_FIELDS = {"target", "live", "container", "mount", "operator_uid",
               "nginx_user", "script_revision", "launcher_sha256", "publisher_sha256", "setup_sha256"}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def trusted_path(path, directory=False):
    require(path.is_absolute() and path.resolve(strict=True) == path,
            "Use a fixed, real administrator-owned path.")
    for entry in (path, *path.parents):
        info = entry.stat()
        require(info.st_uid == 0 and not info.st_mode & 0o022,
                "A setup path is not administrator-owned and protected.")
    require(path.is_dir() if directory else path.is_file() and path.stat().st_nlink == 1,
            "A setup path has the wrong type.")
    return path


def trusted_record(path):
    path = trusted_path(path)
    require(stat.S_IMODE(path.stat().st_mode) == 0o600, "Use a private mode 0600 setup record.")
    return path.read_bytes()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def sync_directory(path):
    descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def pending_path(path):
    return path.with_name(f".{path.name}.pending")


def write_record(path, raw, uid=0, gid=0, mode=0o600):
    temporary = pending_path(path)
    if os.path.lexists(temporary):
        info = temporary.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1
                and info.st_uid in {0, uid} and stat.S_IMODE(info.st_mode) in {0o600, mode},
                "Unexpected interrupted record. Keep the setup records for review.")
        temporary.unlink()
    descriptor = os.open(temporary, os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW | os.O_WRONLY, 0o600)
    try:
        with os.fdopen(descriptor, "wb") as file:
            os.fchown(file.fileno(), uid, gid)
            os.fchmod(file.fileno(), mode)
            file.write(raw)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, path)
        sync_directory(path.parent)
    finally:
        temporary.unlink(missing_ok=True)


def prepare_record(path, raw, mode=0o600):
    if os.path.lexists(path):
        existing = trusted_path(path)
        require(stat.S_IMODE(existing.stat().st_mode) == mode and existing.read_bytes() == raw,
                "An existing trusted file differs from the reviewed setup. Do not overwrite it.")
        with existing.open("rb") as file:
            os.fsync(file.fileno())
        sync_directory(existing.parent)
    else:
        write_record(path, raw, mode=mode)


def json_bytes(value):
    return (json.dumps(value, sort_keys=True) + "\n").encode("ascii")


def reviewed_publisher(source, launcher_sha256, publisher_sha256):
    launcher = trusted_path(source / LAUNCHER).read_bytes()
    publisher = trusted_path(source / PROGRAM).read_bytes()
    require(digest(launcher) == launcher_sha256 and digest(publisher) == publisher_sha256,
            "The setup plan does not match the reviewed launcher and publisher.")
    module = ModuleType("reviewed_website_publication")
    exec(compile(publisher, str(source / PROGRAM), "exec"), module.__dict__)
    return module, launcher, publisher


def read_plan(path):
    def unique(pairs):
        values = dict(pairs)
        require(len(values) == len(pairs), "Duplicate private setup field.")
        return values

    raw = trusted_record(path)
    plan = json.loads(raw, object_pairs_hook=unique)
    require(isinstance(plan, dict) and set(plan) == PLAN_FIELDS, "Unexpected private setup plan.")
    for field in ("container", "launcher_sha256", "publisher_sha256", "setup_sha256"):
        require(isinstance(plan[field], str) and re.fullmatch(r"[0-9a-f]{64}", plan[field]),
                "Invalid fixed digest or container identity.")
    require(type(plan["operator_uid"]) is int and plan["operator_uid"] > 0
            and isinstance(plan["nginx_user"], str) and re.fullmatch(r"[1-9][0-9]*:[0-9]+", plan["nginx_user"])
            and isinstance(plan["target"], str) and re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}", plan["target"]),
            "Invalid operator, worker or target in the private setup plan.")
    require(isinstance(plan["script_revision"], str) and re.fullmatch(r"[0-9a-f]{40}", plan["script_revision"]),
            "Use an immutable publisher revision.")
    pwd.getpwuid(plan["operator_uid"])
    return plan, raw


def optional_account():
    try:
        return pwd.getpwnam(ACCOUNT)
    except KeyError:
        return None


def optional_group():
    try:
        return grp.getgrnam(ACCOUNT)
    except KeyError:
        return None


def ensure_account():
    account = optional_account()
    if account is not None:
        return account
    group = optional_group()
    if group is None:
        group_option = ["--user-group"]
    else:
        # useradd can leave the reserved private group if interrupted. Only
        # reuse it inside the recorded setup and only if it is still unused.
        require(group.gr_gid > 0 and not group.gr_mem
                and all(item.pw_gid != group.gr_gid for item in pwd.getpwall()),
                "The partial publisher group is in use. Keep the records for review.")
        group_option = ["--gid", str(group.gr_gid)]
    subprocess.run(["/usr/sbin/useradd", "--system", *group_option, "--no-create-home",
                    "--home-dir", "/nonexistent", "--shell", "/usr/sbin/nologin", ACCOUNT],
                   env=ENV, stdin=subprocess.DEVNULL, capture_output=True, check=True)
    return pwd.getpwnam(ACCOUNT)


def ensure_anchor(path):
    # These empty administrator-owned anchors are the only bootstrap writes
    # before the intent; mkdir gives them their final mode in one operation.
    if not os.path.lexists(path):
        mask = os.umask(0)
        try:
            path.mkdir(mode=0o755)
        finally:
            os.umask(mask)
        sync_directory(path.parent)
    trusted_path(path, directory=True)
    require(stat.S_IMODE(path.stat().st_mode) == 0o755, "Unexpected trusted setup directory mode.")


def ensure_directory(path, uid, gid, mode):
    if not os.path.lexists(path):
        path.mkdir(mode=0o700)
        sync_directory(path.parent)
    info = path.lstat()
    require(stat.S_ISDIR(info.st_mode) and path.resolve(strict=True) == path,
            "An existing private directory is not a real directory.")
    actual = (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode))
    if actual != (uid, gid, mode):
        require(actual in {(0, 0, 0o700), (uid, gid, 0o700)} and not any(path.iterdir()),
                "An existing private directory is not an exact partial setup directory.")
        os.chown(path, uid, gid)
        os.chmod(path, mode)
    sync_directory(path)
    sync_directory(path.parent)
    final = path.stat()
    require((final.st_uid, final.st_gid, stat.S_IMODE(final.st_mode)) == (uid, gid, mode),
            "Private directory ownership or mode did not verify.")


def setup_digest():
    return digest(trusted_path(Path(__file__).resolve()).read_bytes())


def prepare_provisioning(intent):
    record = INSTALL / PROVISION
    if os.path.lexists(record):
        require(trusted_record(record) == json_bytes(intent),
                "Resume only with the exact original reviewed setup, plan and manifest.")
        sync_directory(INSTALL)
    else:
        allowed = {"setup.lock", pending_path(record).name}
        require({path.name for path in INSTALL.iterdir()} <= allowed and not os.path.lexists(PRIVATE)
                and optional_account() is None and optional_group() is None,
                "Unrecorded publisher resources already exist. Stop for independent review.")
        write_record(record, json_bytes(intent))
    allowed = {PROVISION, "setup.lock", LAUNCHER, PROGRAM, PROFILE}
    temporary = {pending_path(INSTALL / name).name
                 for name in (PROVISION, LAUNCHER, PROGRAM, PROFILE, JOURNAL)}
    require({path.name for path in INSTALL.iterdir()} <= allowed | temporary,
            "Unexpected files in the trusted installation. Keep the records for review.")


@contextmanager
def open_entry(root_fd, name, directory):
    descriptor = os.dup(root_fd)
    parts = name.split("/") if name else []
    try:
        for index, part in enumerate(parts):
            require(part not in ("", ".", ".."), "An ownership entry is outside the website.")
            flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
            if directory or index < len(parts) - 1:
                flags |= os.O_DIRECTORY
            child = os.open(part, flags, dir_fd=descriptor)
            os.close(descriptor)
            descriptor = child
        yield descriptor
    finally:
        os.close(descriptor)


def entry_record(info, directory):
    require((directory and stat.S_ISDIR(info.st_mode) and stat.S_IMODE(info.st_mode) == 0o755)
            or (not directory and stat.S_ISREG(info.st_mode)
                and stat.S_IMODE(info.st_mode) == 0o644 and info.st_nlink == 1),
            "A website entry has an unexpected type, link count or mode.")
    return [info.st_dev, info.st_ino, stat.S_IMODE(info.st_mode), info.st_uid, info.st_gid]


def scan_ownership(root_fd, files, directories):
    result = {}
    for name in sorted({""} | files.keys() | directories):
        with open_entry(root_fd, name, name not in files) as descriptor:
            info = os.fstat(descriptor)
            record = entry_record(info, name not in files)
            require(record[0] == os.fstat(root_fd).st_dev, "A website entry crosses a filesystem boundary.")
            result[name] = record
    return result


def check_ownership(current, original, owner):
    require(current.keys() == original.keys(), "The website entries no longer match the setup journal.")
    for name, now in current.items():
        before = original[name]
        require(now[:3] == before[:3] and now[3:] in (before[3:], list(owner)),
                "Website identity, mode or unrelated ownership has changed.")


def apply_ownership(root_fd, files, folders, original, owner, restore=False):
    check_ownership(scan_ownership(root_fd, files, folders), original, owner)
    # Transfer the root directory last; after any interruption the durable
    # journal has the original identity of every entry.
    for name in sorted(original, key=lambda entry: (entry.count("/") + bool(entry), entry), reverse=True):
        before = original[name]
        with open_entry(root_fd, name, name not in files) as descriptor:
            now = entry_record(os.fstat(descriptor), name not in files)
            wanted = before[3:] if restore else list(owner)
            require(now[:3] == before[:3] and now[3:] in (before[3:], list(owner)),
                    "A website entry changed during ownership transfer.")
            if now[3:] != wanted:
                os.fchown(descriptor, *wanted)
            os.fsync(descriptor)
    current = scan_ownership(root_fd, files, folders)
    require(all(current[name][:3] == record[:3]
                and current[name][3:] == (record[3:] if restore else list(owner))
                for name, record in original.items()), "Ownership transfer did not verify.")


def publication_state(baseline):
    return {"baseline": baseline, "approval": None, "used": [], "phase": "ready",
            "backup": None, "receipt": None}


def verify_unprivileged(module, work, profile, live, files):
    # The administrator never runs the publisher or rsync as root.
    pid = os.fork()
    if pid == 0:
        status = 2
        try:
            module.drop_privileges(profile["publisher_uid"], profile["publisher_gid"])
            require(not os.access(module.DOCKER_SOCKET, os.W_OK, effective_ids=True),
                    "The dedicated identity still has Docker access.")
            require(all(not os.access(path, os.W_OK, effective_ids=True) for path in live.parents),
                    "The publisher can write outside the approved website tree along its parent path.")
            module.private_directory(work)
            module.verify_tree(live, files, public_modes=True)
            module.sync_public_tree(live, files)
            require(module.check_writable(live, module.directories(files)),
                    "The dedicated identity cannot write to the approved website directories.")
            status = 0
        finally:
            os._exit(status)
    _, status = os.waitpid(pid, 0)
    require(os.waitstatus_to_exitcode(status) == 0, "The unprivileged post-setup checks failed.")


def same_tree(module, live, files, root_fd, profile):
    module.verify_tree(live, files, public_modes=True)
    info = os.fstat(root_fd)
    current = live.stat()
    require((info.st_dev, info.st_ino) == (current.st_dev, current.st_ino)
            and module.mount_record(live) == profile["mount"],
            "The website root or effective mount changed.")


def set_phase(journal, phase):
    write_record(INSTALL / JOURNAL, json_bytes({**journal, "phase": phase}))


def transfer(module, profile, journal, root_fd, restore=False):
    live, files = Path(profile["live"]), journal["files"]
    same_tree(module, live, files, root_fd, profile)
    owner = (profile["publisher_uid"], profile["publisher_gid"])
    apply_ownership(root_fd, files, module.directories(files), journal["ownership"], owner, restore)
    same_tree(module, live, files, root_fd, profile)
    module.verify_serving(lambda: module.serving_report(profile), profile, live, files)


def install(source, plan_path, manifest_path):
    require(not os.path.lexists(INSTALL / JOURNAL) and not os.path.lexists(INSTALL / SETUP_MARKER),
            "Setup has already started. Do not repeat it; retain the private journal.")
    plan, plan_bytes = read_plan(plan_path)
    intent = {name: plan.pop(name) for name in ("launcher_sha256", "publisher_sha256", "setup_sha256")}
    require(setup_digest() == intent["setup_sha256"],
            "The setup script does not match the independently reviewed checksum.")
    # Compare exact private plan bytes and original baseline bytes on every resume.
    intent["plan"] = digest(plan_bytes)
    module, launcher, program = reviewed_publisher(source, intent["launcher_sha256"], intent["publisher_sha256"])
    manifest = trusted_record(manifest_path)
    files = module.parse_manifest(manifest)
    require({"index.html", "404.html", "privacy/index.html", "assets/privacy.js",
             module.INDEXNOW_VERIFICATION_FILENAME} <= files.keys(), "The previous public manifest is incomplete.")
    live = module.confirm_target(plan, PRIVATE)
    require(not live.is_relative_to(INSTALL) and not INSTALL.is_relative_to(live),
            "The website tree and trusted installation must be separate.")
    module.verify_tree(live, files, public_modes=True)
    module.verify_serving(lambda: module.serving_report(plan), plan, live, files)
    for executable in (module.RSYNC, module.DOCKER):
        trusted_path(Path(executable))
    intent["baseline"] = digest(manifest)
    prepare_provisioning(intent)
    account = ensure_account()
    uid, gid = account.pw_uid, account.pw_gid
    profile = {**plan, "publisher_uid": uid, "publisher_gid": gid}
    module.validate_profile(profile)
    require(account.pw_uid != int(profile["nginx_user"].split(":")[0]), "Publisher and Nginx identities must differ.")
    trusted_path(PRIVATE.parent, directory=True)
    ensure_directory(PRIVATE, 0, 0, 0o711)
    require({path.name for path in PRIVATE.iterdir()} <= {"intake", "work"},
            "Unexpected private publisher resources. Keep the records for review.")
    intake = PRIVATE / "intake"
    ensure_directory(intake, profile["operator_uid"], gid, 0o2750)
    work = PRIVATE / "work"
    ensure_directory(work, uid, gid, 0o700)
    require(not any(intake.iterdir()) and not any(work.iterdir()),
            "The intake and work directories must still be empty before ownership setup.")
    state = work / "publication-state.json"
    profile_bytes = json_bytes(profile)
    baseline = intent["baseline"]
    checksum = module.bundle_checksum(launcher, program)
    prepare_record(INSTALL / LAUNCHER, launcher, mode=0o755)
    prepare_record(INSTALL / PROGRAM, program, mode=0o644)
    prepare_record(INSTALL / PROFILE, profile_bytes)
    root_fd = os.open(live, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        same_tree(module, live, files, root_fd, profile)
        ownership = scan_ownership(root_fd, files, module.directories(files))
        journal = {"bundle": checksum, "profile": digest(profile_bytes), "baseline": baseline,
                   "provisioning": digest(json_bytes(intent)), "files": files, "ownership": ownership}
        # Initial records are private. Nothing in the public tree changes before
        # the complete snapshot has been recorded and fsynced.
        set_phase(journal, "ownership-pending")
        write_record(INSTALL / SETUP_MARKER, b"Unresolved ownership transfer.\n")
        try:
            transfer(module, profile, journal, root_fd)
            verify_unprivileged(module, work, profile, live, files)
            write_record(state, json_bytes(publication_state(baseline)), uid, gid)
            set_phase(journal, "installed")
        except (Exception, KeyboardInterrupt) as error:
            try:
                transfer(module, profile, journal, root_fd, restore=True)
                set_phase(journal, "rolled-back")
            except (Exception, KeyboardInterrupt) as recovery_error:
                raise ValueError("Setup recovery required. Keep the private ownership journal.") from recovery_error
            raise ValueError("Setup stopped. Original public ownership and file bytes were verified.") from error
    finally:
        os.close(root_fd)
    (INSTALL / SETUP_MARKER).unlink()
    sync_directory(INSTALL)
    print(f"Restricted publisher setup verified. Bundle SHA-256: {checksum}")


def recover():
    if not os.path.lexists(INSTALL / JOURNAL):
        if os.path.lexists(INSTALL / PROVISION) and not os.path.lexists(INSTALL / SETUP_MARKER):
            intent = json.loads(trusted_record(INSTALL / PROVISION))
            require(setup_digest() == intent["setup_sha256"], "Use the original reviewed setup script.")
            raise ValueError("Public ownership has not started. Resume with the same reviewed setup inputs.")
        raise ValueError("No ownership journal is available. Keep any setup records for review.")
    journal = json.loads(trusted_record(INSTALL / JOURNAL))
    intent = trusted_record(INSTALL / PROVISION)
    require(digest(intent) == journal["provisioning"]
            and setup_digest() == json.loads(intent)["setup_sha256"],
            "The setup script or provisioning record does not match the ownership journal.")
    require(journal["phase"] in ("ownership-pending", "installed"),
            "No recoverable, outstanding ownership transfer is recorded.")
    profile_bytes = trusted_record(INSTALL / PROFILE)
    require(digest(profile_bytes) == journal["profile"], "The private ownership journal and profile differ.")
    launcher = trusted_path(INSTALL / LAUNCHER).read_bytes()
    program = trusted_path(INSTALL / PROGRAM).read_bytes()
    bundle = f"{digest(launcher)}  {LAUNCHER}\n{digest(program)}  {PROGRAM}\n".encode("ascii")
    require(digest(bundle) == journal["bundle"], "The installed publisher differs from the journal.")
    module, _, _ = reviewed_publisher(INSTALL, digest(launcher), digest(program))
    profile = module.read_object(profile_bytes, module.PROFILE_FIELDS)
    live = module.confirm_target(profile, PRIVATE)
    trusted_path(PRIVATE, directory=True)
    work = PRIVATE / "work"
    require(not os.path.lexists(work / module.COPY_MARKER), "A publication may have started. Do not roll back setup.")
    state_path = work / "publication-state.json"
    require(journal["phase"] != "installed" or os.path.lexists(state_path),
            "The original ready state is missing. Do not roll back setup.")
    if os.path.lexists(state_path):
        expected = json_bytes(publication_state(journal["baseline"]))
        descriptor = os.open(state_path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(descriptor, "rb") as file:
            info = os.fstat(file.fileno())
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1
                    and (info.st_uid, info.st_gid, stat.S_IMODE(info.st_mode))
                    == (profile["publisher_uid"], profile["publisher_gid"], 0o600)
                    and file.read(len(expected) + 1) == expected,
                    "Publication state is no longer the setup baseline. Do not roll back setup.")
    root_fd = os.open(live, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        # Once recorded, even an interrupted manual recovery blocks the launcher.
        write_record(INSTALL / SETUP_MARKER, b"Unresolved ownership recovery.\n")
        set_phase(journal, "ownership-pending")
        transfer(module, profile, journal, root_fd, restore=True)
        set_phase(journal, "rolled-back")
    finally:
        os.close(root_fd)
    print("Original website ownership, bytes and worker readability restored and verified.")


def main():
    os.umask(0o077)
    require(os.geteuid() == 0, "Only the existing host administrator may run setup.")
    source = trusted_path(Path(__file__).resolve()).parent
    arguments = sys.argv[1:]
    require(arguments == ["recover"] or (len(arguments) == 3 and arguments[0] == "setup"),
            "Use setup PRIVATE_PLAN PREVIOUS_MANIFEST, or recover.")
    if arguments[0] == "setup":
        plan, _ = read_plan(Path(arguments[1]))
        require(setup_digest() == plan["setup_sha256"],
                "The setup script does not match the independently reviewed checksum.")
    if not INSTALL.parent.exists():
        trusted_path(INSTALL.parent.parent, directory=True)
        ensure_anchor(INSTALL.parent)
    trusted_path(INSTALL.parent, directory=True)
    ensure_anchor(INSTALL)
    lock_fd = os.open(INSTALL / "setup.lock", os.O_CREAT | os.O_NOFOLLOW | os.O_RDONLY, 0o600)
    with os.fdopen(lock_fd, "rb") as lock:
        trusted_path(INSTALL / "setup.lock")
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if arguments[0] == "setup":
            install(source, Path(arguments[1]), Path(arguments[2]))
        else:
            recover()


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        if type(error) is ValueError:
            print(f"Setup stopped: {error}", file=sys.stderr)
        else:
            print("Setup stopped. Keep the private records: resume exact provisioning before the "
                  "ownership journal; otherwise use the reviewed ownership recovery procedure.", file=sys.stderr)
        sys.exit(2)
