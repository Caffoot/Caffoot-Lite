"""Rehearse the normal publication command against an isolated website tree."""

from contextlib import contextmanager
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import pty
import select
import shutil
import signal
import socket
import stat
import subprocess
from types import SimpleNamespace
import tempfile
import time
import unittest
from unittest.mock import patch
import zipfile

WEBSITE = Path(__file__).resolve().parents[2] / "website"
SOURCE = WEBSITE / "website_publication.py"
LAUNCHER = WEBSITE / "publish-website.sh"


def load_module(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


PUBLISHER = load_module(SOURCE)
SETUP = load_module(WEBSITE / "setup_website_publication.py")
RSYNC = shutil.which("rsync")
INDEXNOW_VERIFICATION_FILENAME = "b0da34391b0a4f3b9c82e765c63ac988.txt"
BASELINE = {
    "index.html": b"original", "404.html": b"not found", "assets/privacy.js": b"inactive",
    "privacy/index.html": b"no collection", INDEXNOW_VERIFICATION_FILENAME: INDEXNOW_VERIFICATION_FILENAME.removesuffix(".txt").encode("ascii"),
    "obsolete/guide.html": b"old guide",
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def manifest(files):
    return "".join(f"{digest(files[path])}  {path}\n" for path in sorted(files)).encode()


def mount_identity(path):
    descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        fd_info = Path(f"/proc/self/fdinfo/{descriptor}").read_text()
    finally:
        os.close(descriptor)
    mount_id = next(line.split()[1] for line in fd_info.splitlines() if line.startswith("mnt_id:"))
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        left, right = line.split(" - ")
        fields, fs = left.split(), right.split()
        point = Path(fields[4])
        if fields[0] == mount_id:
            return [str(point), fields[2], fields[3], fs[0], fs[1]]
    raise AssertionError("No mount fixture identity")


@unittest.skipUnless(RSYNC and os.geteuid() != 0 and Path("/proc/self/mountinfo").is_file(),
                     "The isolated rehearsal requires Linux, an unprivileged identity and local rsync.")
class WebsitePublicationTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="caffoot-publication-")
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        self.work, self.live = root / "private", root / "public"
        self.work.mkdir(0o700)
        (self.work / "intake").mkdir(0o700)
        self.live.mkdir(0o755)
        self.script = Path(shutil.copy(SOURCE, self.work / SOURCE.name))
        self.archive = self.work / "intake" / "caffoot-website.zip"
        self.profile_path = self.work / "publication-target.json"
        self.state_path = self.work / "publication-state.json"
        self.verifier = self.work / "fixture-host-verifier"
        self.rsync = self.work / "fixture-rsync"
        self.broken_mount = self.work / "wrong-bind"
        self.copy_fault = self.work / "copy-fault"
        self.verifier.write_text(f"""#!/usr/bin/python3
import json, sys
from pathlib import Path
assert len(sys.argv) == 1
assert not sys.stdin.read()
live = Path({str(self.live)!r})
if (live / "index.html").read_bytes() == b"unreadable":
    sys.exit(1)
print(json.dumps({{"container": {"a" * 64!r},
                  "bind": str(live) if not Path({str(self.broken_mount)!r}).exists() else "/wrong",
                  "readable": sorted(path.relative_to(live).as_posix() for path in live.rglob("*")
                                     if path.is_file() and path.stat().st_mode & 0o004),
                  "directories": sorted(path.relative_to(live).as_posix() for path in live.rglob("*")
                                        if path.is_dir() and path.stat().st_mode & 0o005 == 0o005)}}))
""")
        self.rsync_log = self.work / "rsync-calls"
        original = self.script.read_text()
        harness = f"""
def fixture_entry():
    global RSYNC
    RSYNC = {str(self.rsync)!r}
    disable_privilege_gain()
    work = Path({str(self.work)!r})
    return publisher_main(
        work, work / "intake", (work / "publication-target.json").read_bytes(),
        bundle_checksum({LAUNCHER.read_bytes()!r}, Path(__file__).read_bytes()),
        lambda: read_object(run([{str(self.verifier)!r}]).stdout, {{"container", "bind", "readable", "directories"}}),
    )

sys.exit(fixture_entry())
"""
        self.script.write_text(original.split('if __name__ == "__main__":', 1)[0] + harness)
        self.rsync.write_text(f"""#!/usr/bin/python3
import json, os, subprocess, sys
from pathlib import Path
assert os.geteuid() == {os.geteuid()}
assert any(line.split()[-1] == "1" for line in Path("/proc/self/status").read_text().splitlines()
           if line.startswith("NoNewPrivs:"))
args = sys.argv[1:]
with Path({str(self.rsync_log)!r}).open("a") as log:
    log.write(json.dumps(args) + "\\n")
fault = Path({str(self.copy_fault)!r})
if "--dry-run" not in args and fault.exists() and "stage-" in args[-2]:
    kind = fault.read_text()
    fault.unlink()
    if kind == "partial":
        folder = Path(args[-1]) / "documentation"
        folder.mkdir(mode=0o755)
        folder.chmod(0o755)
        sys.exit(23)
    subprocess.run([{RSYNC!r}, *args], check=True)
    if kind == "foreign":
        (Path(args[-1]) / "foreign.txt").write_text("outside writer")
    if kind == "interrupted":
        os.kill(os.getppid(), 9)
    sys.exit(23)
os.execv({RSYNC!r}, [{RSYNC!r}, *args])
""")
        for command in (self.rsync, self.verifier):
            command.chmod(0o700)
        self.profile = {
            "target": "isolated", "live": str(self.live), "container": "a" * 64,
            "mount": mount_identity(self.live), "operator_uid": os.geteuid(),
            "publisher_uid": os.geteuid(), "publisher_gid": os.getegid(), "nginx_user": "101:101",
            "script_revision": "b" * 40,
        }
        self.write_private_json(self.profile_path, self.profile)
        self.write_private_json(self.state_path, {
            "baseline": digest(manifest(BASELINE)), "phase": "ready",
            "approval": None, "used": [], "backup": None, "receipt": None,
        })
        for name, data in BASELINE.items():
            path = self.live / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.parent.chmod(0o755)
            path.write_bytes(data)
            path.chmod(0o644)
        self.candidate = {name: value for name, value in BASELINE.items() if not name.startswith("obsolete/")}
        self.candidate.update({"index.html": b"candidate A", "documentation/new.html": b"new guide"})

    def write_private_json(self, path, value):
        path.write_text(json.dumps(value))
        path.chmod(0o600)

    def make_package(self, old, new, identifier="approved-a", extra=None, source="c" * 40):
        with zipfile.ZipFile(self.archive, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("site/", b"")
            archive.writestr("site.sha256", manifest(new))
            archive.writestr("previous-site.sha256", manifest(old))
            for name, data in new.items():
                archive.writestr("site/" + name, data)
            if extra is not None:
                archive.writestr(*extra)
        self.archive.chmod(0o640)
        plan = {
            "add": sorted(new.keys() - old.keys()),
            "remove": sorted(old.keys() - new.keys()),
            "update": sorted(name for name in old.keys() & new.keys() if old[name] != new[name]),
        }
        return {
            "format": 1, "approval": identifier, "expires": int(time.time()) + 300,
            "version": "v9.9.9", "source": source, "guides": "d" * 40,
            "script_revision": self.profile["script_revision"], "script_sha256": PUBLISHER.bundle_checksum(LAUNCHER.read_bytes(), self.script.read_bytes()),
            "target": self.profile["target"], "target_sha256": digest(self.profile_path.read_bytes()),
            "zip_sha256": digest(self.archive.read_bytes()), "site_sha256": digest(manifest(new)),
            "previous_sha256": digest(manifest(old)), "privacy": "mixed-reviewed", "privacy_evidence": "e" * 64,
            "changes_sha256": digest(json.dumps(plan, sort_keys=True, separators=(",", ":")).encode()),
        }

    def invoke(self, approval, confirm="DEPLOY", before_confirm=None):
        pid, terminal = pty.fork()
        if pid == 0:
            os.chdir(self.work)
            os.execv("/usr/bin/python3", ["/usr/bin/python3", "-I", str(self.script)])
        output = b""
        sent_approval = sent_confirm = False
        deadline = time.monotonic() + 15
        result_pending = True
        try:
            while time.monotonic() < deadline:
                ready, _, _ = select.select([terminal], [], [], 0.1)
                if not ready:
                    continue
                try:
                    data = os.read(terminal, 8192)
                except OSError:
                    break
                if not data:
                    break
                output += data
                if b"Paste the approved" in output and not sent_approval:
                    os.write(terminal, json.dumps(approval, separators=(",", ":")).encode() + b"\n")
                    sent_approval = True
                if b"Type DEPLOY to proceed" in output and not sent_confirm:
                    if before_confirm:
                        before_confirm()
                    os.write(terminal, confirm.encode() + b"\n")
                    sent_confirm = True
                self.assertNotIn(b"USE SUDO", output)
            else:
                self.fail(output.decode(errors="replace"))
            _, status = os.waitpid(pid, 0)
            result_pending = False
            return os.waitstatus_to_exitcode(status), output.decode(errors="replace")
        finally:
            os.close(terminal)
            if result_pending:
                try:
                    os.kill(pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                os.waitpid(pid, 0)

    def assert_tree(self, root, expected):
        self.assertEqual({path.relative_to(root).as_posix(): path.read_bytes()
                          for path in root.rglob("*") if path.is_file()}, expected)
        self.assertTrue(all(stat.S_IMODE(path.stat().st_mode) == (0o755 if path.is_dir() else 0o644)
                            for path in root.rglob("*")))

    def result(self, approval, code, message, **arguments):
        result, output = self.invoke(approval, **arguments)
        self.assertEqual(result, code, output[-1400:])
        self.assertIn(message, output)
        return output

    def test_consecutive_publications_use_one_installed_script_and_target(self):
        installed = self.script.read_bytes(), self.profile_path.read_bytes()
        first = self.make_package(BASELINE, self.candidate)
        self.result(first, 0, "Publication verified on-host")
        self.assert_tree(self.live, self.candidate)
        first_state = json.loads(self.state_path.read_text())
        self.assert_tree(self.work / first_state["backup"] / "site", BASELINE)

        newer = dict(self.candidate, **{"index.html": b"candidate B", "more.html": b"new"})
        del newer["documentation/new.html"]
        second = self.make_package(self.candidate, newer, "approved-b", source="f" * 40)
        self.result(first, 2, "stale")
        self.result(second, 0, "Publication verified on-host")
        self.assert_tree(self.live, newer)
        second_state = json.loads(self.state_path.read_text())
        self.assertEqual(second_state["baseline"], second["site_sha256"])
        self.assertEqual(second_state["receipt"]["source"], second["source"])
        self.assertEqual(second_state["receipt"]["guides"], second["guides"])
        self.assert_tree(self.work / second_state["backup"] / "site", self.candidate)
        self.assertEqual((self.script.read_bytes(), self.profile_path.read_bytes()), installed)

    def test_cancel_and_report_unexpected_baseline(self):
        approval = self.make_package(BASELINE, self.candidate)
        self.result(approval, 3, "No public files", confirm="CANCEL")
        self.assert_tree(self.live, BASELINE)
        (self.live / "index.html").write_bytes(b"edited outside")
        self.result(approval, 2, "does not match the complete manifest")

    def test_invalid_expired_and_unreviewed_approvals(self):
        approval = self.make_package(BASELINE, self.candidate)
        for key, value in (
            ("expires", 1), ("target", "wrong"), ("script_revision", "f" * 40),
            ("script_sha256", "f" * 64), ("target_sha256", "f" * 64),
            ("previous_sha256", "f" * 64), ("zip_sha256", "f" * 64),
            ("site_sha256", "f" * 64), ("changes_sha256", "f" * 64), ("privacy", "unchanged"),
        ):
            with self.subTest(field=key):
                self.result({**approval, key: value}, 2, "No public files")
        self.assert_tree(self.live, BASELINE)

    def test_unsafe_zip_and_renamed_preview(self):
        link = zipfile.ZipInfo("site/unsafe")
        link.create_system = 3
        link.external_attr = (stat.S_IFLNK | 0o777) << 16
        for extra in (("site/../escape", b"bad"), ("/outside", b"bad"), (link, b"outside"),
                      ("approved-publication.json", b"{}"), ("site/unused", b"extra")):
            with self.subTest(extra=extra):
                approval = self.make_package(BASELINE, self.candidate, extra=extra)
                self.result(approval, 2, "No public files")
        approval = self.make_package(BASELINE, self.candidate)
        with zipfile.ZipFile(self.archive, "w") as preview:
            preview.writestr("site/index.html", b"preview")
            preview.writestr("site.sha256", manifest({"index.html": b"preview"}))
        approval["zip_sha256"] = digest(self.archive.read_bytes())
        self.result(approval, 2, "No public files")
        self.assert_tree(self.live, BASELINE)

    def test_bind_permissions_lock_and_backup_drift(self):
        approval = self.make_package(BASELINE, self.candidate)
        self.broken_mount.touch()
        self.result(approval, 2, "bind does not match")
        self.broken_mount.unlink()
        self.result(approval, 2, "bind does not match", before_confirm=self.broken_mount.touch)
        self.broken_mount.unlink()
        (self.live / "assets").chmod(0o555)
        self.result(approval, 2, "directory mode")
        (self.live / "assets").chmod(0o755)

        def corrupt_backup():
            backup = max(self.work.glob("backup-*"), key=lambda path: path.stat().st_mtime_ns)
            (backup / "site" / "index.html").write_bytes(b"corrupt")

        self.result(approval, 2, "does not match", before_confirm=corrupt_backup)
        self.assert_tree(self.live, BASELINE)
        with (self.work / "publication.lock").open("r+") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.result(approval, 2, "Another publication")

    def test_transfer_failure_and_readback_failure_both_restore(self):
        self.copy_fault.write_text("copy")
        approval = self.make_package(BASELINE, self.candidate)
        self.result(approval, 4, "restored and verified")
        self.assert_tree(self.live, BASELINE)
        self.result(approval, 2, "was used")
        self.copy_fault.write_text("partial")
        self.result(self.make_package(BASELINE, self.candidate, "approval-for-partial"), 4,
                    "restored and verified")
        self.assert_tree(self.live, BASELINE)
        candidate = dict(self.candidate, **{"index.html": b"unreadable"})
        self.result(self.make_package(BASELINE, candidate, "approval-for-readback"), 4, "restored and verified")
        self.assert_tree(self.live, BASELINE)
        self.assertEqual(json.loads(self.state_path.read_text())["baseline"], digest(manifest(BASELINE)))

    def test_no_privilege_fallback_and_only_ordinary_fixed_rsync(self):
        with patch("os.access", return_value=False):
            self.assertFalse(PUBLISHER.check_writable(self.live, {"assets"}))
        approval = self.make_package(BASELINE, self.candidate)
        output = self.result(approval, 0, "Publication verified on-host")
        self.assertEqual(output.count("Paste the approved"), 1)
        self.assertEqual(output.count("Type DEPLOY"), 1)
        calls = [json.loads(line) for line in self.rsync_log.read_text().splitlines()]
        self.assertEqual(["--dry-run" in call for call in calls], [True, True, False])
        self.assertTrue(all(call[-1] == str(self.live) + "/" for call in calls))
        self.assertTrue(all(call[:4] == ["--recursive", "--checksum", "--perms", "--chmod=D755,F644"]
                            for call in calls))
        self.assert_tree(self.live, self.candidate)
        state = json.loads(self.state_path.read_text())
        self.assert_tree(self.work / state["backup"] / "site", BASELINE)

    def test_upload_and_code_trust_boundary(self):
        with self.assertRaisesRegex(PUBLISHER.Rejection, "not administrator-owned"):
            PUBLISHER.protected_path(self.script)
        approval = self.make_package(BASELINE, self.candidate)
        self.archive.chmod(0o644)
        self.result(approval, 2, "uploaded ZIP must be a private regular file")
        original = self.archive.with_name("outside.zip")
        self.archive.rename(original)
        self.archive.symlink_to(original)
        self.result(approval, 2, "No public files")
        self.assert_tree(self.live, BASELINE)
        command = subprocess.run([str(LAUNCHER), "--arbitrary"], capture_output=True, text=True)
        self.assertEqual(command.returncode, 2)
        self.assertIn("without arguments", command.stderr)

    def test_host_verifier_binds_fixed_read_only_docker_operations_and_full_list(self):
        calls = []
        profile = self.profile
        flags = {"nested": False, "read_write": False}
        actual_run = subprocess.run

        def docker_fixture(argv, **kwargs):
            self.assertEqual(kwargs["stdin"], subprocess.DEVNULL)
            self.assertEqual(argv[:3], ["/usr/bin/docker", "--host", "unix:///var/run/docker.sock"])
            args = argv[3:]
            calls.append(args)
            if args[0] == "inspect":
                self.assertEqual(args, ["inspect", "--type", "container", "a" * 64])
                mounts = [{"Destination": "/usr/share/nginx/html", "Type": "bind",
                           "Source": str(self.live), "RW": flags["read_write"]}]
                if flags["nested"]:
                    mounts.append({"Destination": "/usr/share/nginx/html/foreign"})
                return SimpleNamespace(stdout=json.dumps([{"Id": "a" * 64,
                    "State": {"Running": True}, "Mounts": mounts}]).encode())
            self.assertEqual(len(args), 7)
            self.assertEqual(args[:6], ["exec", "--user", "101:101", "a" * 64, "/bin/sh", "-c"])
            code = args[6].replace("cd /usr/share/nginx/html && ", "", 1)
            result = actual_run(["/bin/sh", "-c", code], cwd=self.live, capture_output=True, check=True).stdout
            return SimpleNamespace(stdout=result)

        with patch.object(PUBLISHER.subprocess, "run", side_effect=docker_fixture):
            report = PUBLISHER.serving_report(profile)
            self.assertEqual(report["container"], "a" * 64)
            self.assertEqual(report["bind"], str(self.live))
            self.assertCountEqual(report["readable"], BASELINE)
            self.assertCountEqual(report["directories"], {"assets", "obsolete", "privacy"})
            self.assertEqual([args[0] for args in calls], ["inspect", "exec", "inspect"])
            for key in flags:
                flags[key] = True
                with self.assertRaisesRegex(PUBLISHER.Rejection, "read-only website bind"):
                    PUBLISHER.serving_report(profile)
                flags[key] = False
            empty = self.live / "privacy" / "nested" / "empty"
            empty.mkdir(parents=True)
            for mode in (0o111, 0o644):
                with self.subTest(empty_directory_mode=oct(mode)):
                    empty.chmod(mode)
                    self.addCleanup(empty.chmod, 0o755)
                    with self.assertRaises(subprocess.CalledProcessError):
                        PUBLISHER.serving_report(profile)
                    empty.chmod(0o755)
            report = PUBLISHER.serving_report(profile)
            self.assertIn("privacy/nested/empty", report["directories"])
            with self.assertRaisesRegex(PUBLISHER.Rejection, "list or search"):
                PUBLISHER.verify_serving(lambda: report, profile, self.live, BASELINE)

    def test_post_copy_state_failure_preserves_durable_recovery_hold(self):
        # If the state replacement is visible but its sync fails, keep the hold.
        script = self.script.read_text()
        needle = '    sync_directory(work)\n    state.update(changed)'
        self.assertEqual(script.count(needle), 1)
        self.script.write_text(script.replace(needle, '''    if updates.get("phase") == "verified":
        raise OSError("fixture state sync failure")
    sync_directory(work)
    state.update(changed)'''))
        approval = self.make_package(BASELINE, self.candidate)
        output = self.result(approval, 5, "final on-host state was not confirmed durable")
        self.assertNotIn("No public files", output)
        self.assert_tree(self.live, self.candidate)
        self.assertTrue((self.work / "publication-in-progress").is_file())
        self.result(approval, 5, "prior publication did not finish")
        state = json.loads(self.state_path.read_text())
        self.assert_tree(self.work / state["backup"] / "site", BASELINE)

    def test_unexpected_write_started_error_does_not_claim_no_copy(self):
        script = self.script.read_text()
        needle = '            save_state(work, state, phase="verification-pending")'
        self.assertEqual(script.count(needle), 1)
        self.script.write_text(script.replace(needle, '            raise RuntimeError("fixture unexpected error")'))
        approval = self.make_package(BASELINE, self.candidate)
        output = self.result(approval, 5, "Public files may have changed")
        self.assertNotIn("No public files", output)
        self.assert_tree(self.live, self.candidate)
        self.assertTrue((self.work / "publication-in-progress").is_file())
        self.result(approval, 5, "prior publication did not finish")

    def test_foreign_write_requires_operator_recovery(self):
        self.copy_fault.write_text("foreign")
        approval = self.make_package(BASELINE, self.candidate)
        self.result(approval, 5, "Restoration was not verified")
        self.result(approval, 5, "prior publication did not finish")
        self.assertTrue((self.live / "foreign.txt").exists())
        self.assertEqual(json.loads(self.state_path.read_text())["baseline"], digest(manifest(BASELINE)))

    def test_interruption_does_not_consume_baseline_or_allow_another_run(self):
        self.copy_fault.write_text("interrupted")
        approval = self.make_package(BASELINE, self.candidate)
        code, _ = self.invoke(approval)
        self.assertEqual(code, -signal.SIGKILL)
        self.assertEqual(json.loads(self.state_path.read_text())["baseline"], digest(manifest(BASELINE)))
        self.result(approval, 5, "prior publication did not finish")


class RestrictedSetupTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="caffoot-ownership-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.live = self.root / "public"
        self.live.mkdir(0o755)
        self.sibling = self.root / "outside"
        self.sibling.write_bytes(b"not deployable")
        self.files = {"index.html": b"home", "privacy/index.html": b"privacy"}
        for name, content in self.files.items():
            path = self.live / name
            path.parent.mkdir(mode=0o755, exist_ok=True)
            path.write_bytes(content)
            path.chmod(0o644)
        self.fd = os.open(self.live, os.O_RDONLY | os.O_DIRECTORY)
        self.addCleanup(os.close, self.fd)
        self.folders = {"privacy"}

    def test_setup_ownership_is_scoped_and_repeats_without_changing_bytes_or_modes(self):
        original = SETUP.scan_ownership(self.fd, self.files, self.folders)
        expected = (os.geteuid(), os.getegid())
        outside = self.sibling.stat()
        with patch.object(SETUP.os, "fchown", wraps=os.fchown) as chown:
            SETUP.apply_ownership(self.fd, self.files, self.folders, original, expected)
            SETUP.apply_ownership(self.fd, self.files, self.folders, original, expected)
        chown.assert_not_called()
        self.assertEqual(SETUP.scan_ownership(self.fd, self.files, self.folders), original)
        self.assertEqual(self.sibling.stat(), outside)
        self.assertEqual({name: (self.live / name).read_bytes() for name in self.files}, self.files)

    def test_setup_refuses_symlinks_hardlinks_and_mode_drift(self):
        original = SETUP.scan_ownership(self.fd, self.files, self.folders)
        target = self.live / "index.html"
        target.unlink()
        target.symlink_to(self.sibling)
        with self.assertRaises(OSError):
            SETUP.scan_ownership(self.fd, self.files, self.folders)
        target.unlink()
        os.link(self.sibling, target)
        with self.assertRaisesRegex(ValueError, "link count or mode"):
            SETUP.scan_ownership(self.fd, self.files, self.folders)
        target.unlink()
        target.write_bytes(self.files["index.html"])
        target.chmod(0o600)
        with self.assertRaisesRegex(ValueError, "link count or mode"):
            SETUP.apply_ownership(self.fd, self.files, self.folders, original, (1, 1))
        self.assertEqual(self.sibling.read_bytes(), b"not deployable")

    def test_interrupted_setup_uses_original_per_entry_ownership_for_recovery(self):
        original = SETUP.scan_ownership(self.fd, self.files, self.folders)
        owner = (1, 1) if os.geteuid() != 1 else (2, 2)
        metadata = {tuple(record[:2]): list(record[3:]) for record in original.values()}
        actual_fstat = os.fstat
        transferred = []

        def mapped_stat(fd):
            info = actual_fstat(fd)
            stamp = metadata.get((info.st_dev, info.st_ino))
            if stamp is None:
                return info
            values = list(info)
            values[4:6] = stamp
            return os.stat_result(values)

        def chown_fixture(fd, uid, gid):
            info = actual_fstat(fd)
            metadata[(info.st_dev, info.st_ino)] = [uid, gid]
            transferred.append((uid, gid))

        def interrupt_after_first_change(fd, uid, gid):
            if transferred:
                raise KeyboardInterrupt()
            chown_fixture(fd, uid, gid)

        install = self.root / "trusted"
        install.mkdir()
        journal = {"ownership": original, "files": sorted(self.files)}
        with (patch.object(SETUP, "INSTALL", install), patch.object(SETUP.os, "fstat", side_effect=mapped_stat),
              patch.object(SETUP.os, "fchown", side_effect=lambda fd, uid, gid: None)):
            SETUP.set_phase(journal, "ownership-pending")
            with patch.object(SETUP.os, "fchown", side_effect=interrupt_after_first_change):
                with self.assertRaises(KeyboardInterrupt):
                    SETUP.apply_ownership(self.fd, self.files, self.folders, original, owner)
            recorded = json.loads((install / SETUP.JOURNAL).read_bytes())
            self.assertEqual(recorded["phase"], "ownership-pending")
            current = SETUP.scan_ownership(self.fd, self.files, self.folders)
            self.assertEqual(sum(record[3:] == list(owner) for record in current.values()), 1)
            with patch.object(SETUP.os, "fchown", side_effect=chown_fixture):
                SETUP.apply_ownership(self.fd, self.files, self.folders, recorded["ownership"], owner, restore=True)
            SETUP.set_phase(journal, "rolled-back")
            self.assertEqual(SETUP.scan_ownership(self.fd, self.files, self.folders), original)
            self.assertEqual(json.loads((install / SETUP.JOURNAL).read_bytes())["phase"], "rolled-back")
        self.assertEqual({name: (self.live / name).read_bytes() for name in self.files}, self.files)

    def test_repeat_setup_is_rejected_before_plan_or_ownership_changes(self):
        install = self.root / "trusted"
        install.mkdir()
        with patch.object(SETUP, "INSTALL", install):
            for filename in (SETUP.JOURNAL, SETUP.SETUP_MARKER):
                record = install / filename
                record.touch()
                with self.assertRaisesRegex(ValueError, "already started"):
                    SETUP.install(install, install / "missing-plan", install / "missing-manifest")
                record.unlink()

    @contextmanager
    def provisioning_fixture(self):
        with tempfile.TemporaryDirectory(dir=self.root) as temporary:
            root = Path(temporary)
            install, private = root / "trusted", root / "state"
            install.mkdir()
            key = INDEXNOW_VERIFICATION_FILENAME
            fixture_files = {
                **self.files, "404.html": b"missing", "assets/privacy.js": b"no collection",
                key: key.removesuffix(".txt").encode(),
            }
            for name, contents in fixture_files.items():
                entry = self.live / name
                entry.parent.mkdir(mode=0o755, exist_ok=True)
                entry.write_bytes(contents)
                entry.chmod(0o644)
            manifest_path = root / "previous.sha256"
            manifest_path.write_bytes(manifest(fixture_files))
            plan_path = root / "private-plan.json"
            owner = SimpleNamespace(pw_uid=os.geteuid(), pw_gid=os.getegid())
            plan = {"target": "local-fixture", "live": str(self.live), "operator_uid": os.geteuid(),
                    "container": "a" * 64, "nginx_user": "101:101", "mount": mount_identity(self.live),
                    "script_revision": "e" * 40, "launcher_sha256": digest(LAUNCHER.read_bytes()),
                    "publisher_sha256": digest(SOURCE.read_bytes()),
                    "setup_sha256": digest(Path(SETUP.__file__).read_bytes())}
            plan_path.write_bytes(SETUP.json_bytes(plan))
            plan_path.chmod(0o600)
            manifest_path.chmod(0o600)
            real_writer = SETUP.write_record
            real_chown = os.fchown
            account = []

            def local_record(path, raw, uid=0, gid=0, mode=0o600):
                real_writer(path, raw, os.geteuid(), os.getegid(), mode)

            def local_directory(path, _uid, _gid, mode):
                path.mkdir(mode=mode, exist_ok=True)

            def trusted_entry(path, directory=False):
                self.assertTrue(path.is_dir() if directory else path.is_file())
                return path

            def local_account():
                if not account:
                    account.append(owner)
                return account[0]

            folders = PUBLISHER.directories(fixture_files)

            def fixed_serving(profile):
                return {"container": profile["container"], "bind": str(self.live),
                        "readable": sorted(fixture_files), "directories": sorted(folders)}

            initial = SETUP.scan_ownership(self.fd, fixture_files, folders)
            with (patch.object(SETUP, "INSTALL", install), patch.object(SETUP, "PRIVATE", private),
                  patch.object(SETUP, "trusted_path", side_effect=trusted_entry),
                  patch.object(SETUP, "ensure_directory", side_effect=local_directory),
                  patch.object(SETUP, "optional_account", side_effect=lambda: account[0] if account else None),
                  patch.object(SETUP, "optional_group", return_value=None),
                  patch.object(SETUP, "ensure_account", side_effect=local_account),
                  patch.object(SETUP, "reviewed_publisher",
                               return_value=(PUBLISHER, LAUNCHER.read_bytes(), SOURCE.read_bytes())),
                  patch.object(SETUP, "write_record", side_effect=local_record),
                  patch.object(SETUP, "verify_unprivileged") as unprivileged,
                  patch.object(PUBLISHER, "validate_profile"), patch.object(PUBLISHER, "RSYNC", "/usr/bin/true"),
                  patch.object(PUBLISHER, "DOCKER", "/usr/bin/true"),
                  patch.object(PUBLISHER, "serving_report", side_effect=fixed_serving),
                  patch.object(SETUP.os, "fchown", wraps=real_chown)):
                yield SimpleNamespace(install=install, private=private, manifest=manifest_path, plan=plan_path,
                                      initial=initial, folders=folders, files=fixture_files,
                                      unprivileged=unprivileged, operator=account)

    def test_complete_setup_and_recovery_with_only_system_boundary_simulated(self):
        still_original = self.sibling.stat()
        with self.provisioning_fixture() as fixture:
            SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            fixture.unprivileged.assert_called_once()
            installed = json.loads((fixture.install / SETUP.JOURNAL).read_bytes())
            self.assertEqual(installed["phase"], "installed")
            self.assertEqual(installed["ownership"], fixture.initial)
            self.assertFalse((fixture.install / SETUP.SETUP_MARKER).exists())
            with self.assertRaisesRegex(ValueError, "already started"):
                SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            state_path = fixture.private / "work" / "publication-state.json"
            ready = state_path.read_bytes()
            state_path.write_bytes(SETUP.json_bytes({**json.loads(ready), "used": ["published"]}))
            with self.assertRaisesRegex(ValueError, "no longer the setup baseline"):
                SETUP.recover()
            state_path.write_bytes(ready)
            SETUP.recover()
            self.assertEqual(json.loads((fixture.install / SETUP.JOURNAL).read_bytes())["phase"], "rolled-back")
        self.assertEqual(SETUP.scan_ownership(self.fd, fixture.files, fixture.folders), fixture.initial)
        self.assertEqual(self.sibling.stat(), still_original)
        self.assertEqual({name: (self.live / name).read_bytes() for name in fixture.files}, fixture.files)

    def test_exact_setup_resumes_after_each_pre_ownership_provisioning_boundary(self):
        boundaries = ("before-account", "after-account", "state", "intake", "work",
                      SETUP.LAUNCHER, SETUP.PROGRAM, SETUP.PROFILE, SETUP.JOURNAL)
        for boundary in boundaries:
            with self.subTest(boundary=boundary), self.provisioning_fixture() as fixture:
                account, directory, record = SETUP.ensure_account, SETUP.ensure_directory, SETUP.write_record

                def add_account():
                    if boundary == "before-account":
                        raise OSError("simulated stop before useradd")
                    result = account()
                    if boundary == "after-account":
                        raise OSError("simulated stop after useradd")
                    return result

                def add_directory(path, *args):
                    directory(path, *args)
                    if path.name == boundary:
                        raise OSError("simulated stop after mkdir")

                def add_record(path, *args, **kwargs):
                    if path.name != SETUP.JOURNAL:
                        record(path, *args, **kwargs)
                    if path.name == boundary:
                        raise OSError("simulated stop at trusted record")
                    if path.name == SETUP.JOURNAL:
                        record(path, *args, **kwargs)

                with (patch.object(SETUP, "ensure_account", side_effect=add_account),
                      patch.object(SETUP, "ensure_directory", side_effect=add_directory),
                      patch.object(SETUP, "write_record", side_effect=add_record)):
                    with self.assertRaisesRegex(OSError, "simulated stop"):
                        SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
                self.assertTrue((fixture.install / SETUP.PROVISION).is_file())
                self.assertFalse((fixture.install / SETUP.JOURNAL).exists())
                self.assertFalse((fixture.private / "work" / "publication-state.json").exists())
                self.assertEqual(SETUP.scan_ownership(self.fd, fixture.files, fixture.folders), fixture.initial)
                with self.assertRaisesRegex(ValueError, "Resume with the same reviewed setup inputs"):
                    SETUP.recover()
                SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
                self.assertEqual(json.loads((fixture.install / SETUP.JOURNAL).read_bytes())["phase"], "installed")
                self.assertEqual(SETUP.scan_ownership(self.fd, fixture.files, fixture.folders), fixture.initial)

    def test_setup_boundaries_after_journal_and_after_installed_block_repeat(self):
        class Interrupted(BaseException):
            pass

        for boundary in ("journal", "installed"):
            with self.subTest(boundary=boundary), self.provisioning_fixture() as fixture:
                real_set_phase = SETUP.set_phase

                def interrupted(journal, phase):
                    real_set_phase(journal, phase)
                    if phase == {"journal": "ownership-pending", "installed": "installed"}[boundary]:
                        raise Interrupted()

                with patch.object(SETUP, "set_phase", side_effect=interrupted):
                    with self.assertRaises(Interrupted):
                        SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
                stored = json.loads((fixture.install / SETUP.JOURNAL).read_bytes())
                self.assertEqual(stored["phase"], {"journal": "ownership-pending", "installed": "installed"}[boundary])
                self.assertEqual((fixture.install / SETUP.SETUP_MARKER).exists(), boundary == "installed")
                with self.assertRaisesRegex(ValueError, "already started"):
                    SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
                SETUP.recover()
                self.assertEqual(json.loads((fixture.install / SETUP.JOURNAL).read_bytes())["phase"], "rolled-back")
                self.assertEqual(SETUP.scan_ownership(self.fd, fixture.files, fixture.folders), fixture.initial)

    def test_provisioning_refuses_changed_plan_setup_code_files_and_unrecorded_resources(self):
        with self.provisioning_fixture() as fixture:
            fixture.private.mkdir()
            with self.assertRaisesRegex(ValueError, "Unrecorded publisher resources"):
                SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            fixture.private.rmdir()
            with patch.object(SETUP, "setup_digest", return_value="f" * 64):
                with self.assertRaisesRegex(ValueError, "independently reviewed checksum"):
                    SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            self.assertFalse((fixture.install / SETUP.PROVISION).exists())
            with patch.object(SETUP, "ensure_account", side_effect=OSError("interrupted")):
                with self.assertRaisesRegex(OSError, "interrupted"):
                    SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            approved = fixture.plan.read_bytes()
            fixture.plan.write_bytes(approved + b"\n")
            with self.assertRaisesRegex(ValueError, "exact original reviewed setup"):
                SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            fixture.plan.write_bytes(approved)
            changed = fixture.install / SETUP.PROGRAM
            changed.write_text("not the reviewed file")
            changed.chmod(0o644)
            with self.assertRaisesRegex(ValueError, "existing trusted file differs"):
                SETUP.install(WEBSITE, fixture.plan, fixture.manifest)
            self.assertEqual(changed.read_text(), "not the reviewed file")
            self.assertFalse((fixture.install / SETUP.JOURNAL).exists())

    def test_private_directory_can_finish_an_exact_empty_intermediate_state(self):
        private = self.root / "interrupted-directory"
        private.mkdir(mode=0o700)
        SETUP.ensure_directory(private, os.geteuid(), os.getegid(), 0o750)
        self.assertEqual(stat.S_IMODE(private.stat().st_mode), 0o750)
        private.chmod(0o700)
        (private / "unrelated").touch()
        with self.assertRaisesRegex(ValueError, "not an exact partial setup"):
            SETUP.ensure_directory(private, os.geteuid(), os.getegid(), 0o750)
        self.assertEqual(stat.S_IMODE(private.stat().st_mode), 0o700)
        self.assertTrue((private / "unrelated").exists())

    def test_only_an_unused_reserved_partial_group_can_resume_account_creation(self):
        group = SimpleNamespace(gr_gid=2345, gr_mem=[])
        with (patch.object(SETUP, "optional_account", return_value=None),
              patch.object(SETUP, "optional_group", return_value=group),
              patch.object(SETUP.pwd, "getpwall", return_value=[]),
              patch.object(SETUP.pwd, "getpwnam", return_value=SimpleNamespace(pw_uid=2345)),
              patch.object(SETUP.subprocess, "run") as run):
            SETUP.ensure_account()
            args = run.call_args.args[0]
            self.assertEqual(args[:4], ["/usr/sbin/useradd", "--system", "--gid", "2345"])
            self.assertEqual(args[-1], SETUP.ACCOUNT)
            run.reset_mock()
            group.gr_mem.append("someone-else")
            with self.assertRaisesRegex(ValueError, "partial publisher group is in use"):
                SETUP.ensure_account()
            run.assert_not_called()

    def test_launcher_refuses_untrusted_paths_before_trying_sudo(self):
        temporary_install = self.root / "untrusted-tools"
        temporary_install.mkdir()
        wrapper = temporary_install / LAUNCHER.name
        wrapper.write_text(LAUNCHER.read_text().replace("/usr/local/libexec/caffoot-website", str(temporary_install)))
        wrapper.chmod(0o755)
        (temporary_install / SOURCE.name).write_text("raise AssertionError('untrusted code ran')")
        check = subprocess.run([str(wrapper)], cwd=temporary_install, capture_output=True, text=True)
        self.assertEqual(check.returncode, 2)
        self.assertIn("not administrator-owned and protected", check.stderr)
        self.assertNotIn("untrusted code ran", check.stderr)

    @unittest.skipUnless(Path("/proc/self/status").is_file(), "Linux privilege control is required.")
    def test_linux_kernel_applies_no_new_privileges_to_children(self):
        check = r"""
import runpy, subprocess, sys
module = runpy.run_path(sys.argv[1])
module["disable_privilege_gain"]()
line = subprocess.check_output(["/bin/sh", "-c", "grep '^NoNewPrivs:' /proc/self/status"], text=True)
assert line.split()[-1] == "1", line
"""
        result = subprocess.run(["/usr/bin/python3", "-I", "-c", check, str(SOURCE)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_broker_rejects_caller_commands_and_only_returns_reviewed_data(self):
        profile = {"fixed": True}
        report = {"container": "a" * 64, "bind": "/example", "readable": ["index.html"], "directories": []}
        with patch.object(PUBLISHER, "serving_report", return_value=report) as serving:
            server, client = socket.socketpair()
            with server, client:
                client.sendall(b"shell args")
                with self.assertRaisesRegex(PUBLISHER.Rejection, "Unknown"):
                    PUBLISHER.verify_requests(server, profile, lambda: True)
                serving.assert_not_called()
            server, client = socket.socketpair()
            client.sendall(b"V")
            client.shutdown(socket.SHUT_WR)
            with server, client:
                PUBLISHER.verify_requests(server, profile, lambda: True)
                self.assertEqual(json.loads(client.recv(65536)), report)
            serving.assert_called_once_with(profile)
            serving.reset_mock()
            server, client = socket.socketpair()
            client.sendall(b"V")
            client.shutdown(socket.SHUT_WR)
            with server, client:
                PUBLISHER.verify_requests(server, profile, lambda: False)
                self.assertEqual(json.loads(client.recv(65536)), {})
            serving.assert_not_called()

    def test_restriction_drops_groups_saved_ids_and_disallows_privilege_gain(self):
        uid, gid = 1234, 1235
        trace = []
        library = SimpleNamespace(prctl=lambda *args: trace.append(args) or int(args[0] == 39))
        with (patch.object(PUBLISHER.os, "setgroups", side_effect=lambda groups: trace.append(groups)),
              patch.object(PUBLISHER.os, "setresgid", side_effect=lambda *values: trace.append(values)),
              patch.object(PUBLISHER.os, "setresuid", side_effect=lambda *values: trace.append(values)),
              patch.object(PUBLISHER.os, "getgroups", return_value=[]),
              patch.object(PUBLISHER.os, "getresuid", return_value=(uid, uid, uid)),
              patch.object(PUBLISHER.os, "getresgid", return_value=(gid, gid, gid)),
              patch.object(PUBLISHER.ctypes, "CDLL", return_value=library)):
            PUBLISHER.drop_privileges(uid, gid)
        self.assertEqual(trace, [[], (gid, gid, gid), (uid, uid, uid), (38, 1, 0, 0, 0), (39, 0, 0, 0, 0)])
        with self.assertRaisesRegex(PUBLISHER.Rejection, "unprivileged"):
            PUBLISHER.drop_privileges(0, 0)


if __name__ == "__main__":
    unittest.main()
