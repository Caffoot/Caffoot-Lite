"""Rehearse the normal publication command against an isolated website tree."""

import fcntl
import hashlib
import json
import os
from pathlib import Path
import pty
import select
import shutil
import signal
import stat
import subprocess
from types import SimpleNamespace
import tempfile
import time
import unittest
from unittest.mock import patch
import zipfile

SOURCE = Path(__file__).resolve().parents[2] / "website" / "publish-website.sh"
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
                                     if path.is_file() and path.stat().st_mode & 0o004)}}))
""")
        # Only a fixture may use an operator-owned verifier in a temporary directory.
        original = self.script.read_text()
        guard = "info.st_uid == 0 and not info.st_mode & 0o022"
        self.assertEqual(original.count(guard), 1)
        self.script.write_text(original.replace(guard, "info.st_uid in (0, os.geteuid())"))
        self.rsync.write_text(f"""#!/usr/bin/python3
import os, subprocess, sys
from pathlib import Path
args = sys.argv[1:]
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
            "verifier": str(self.verifier), "verifier_sha256": digest(self.verifier.read_bytes()),
            "rsync": str(self.rsync), "copy_identity": "operator",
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
        plan = {
            "add": sorted(new.keys() - old.keys()),
            "remove": sorted(old.keys() - new.keys()),
            "update": sorted(name for name in old.keys() & new.keys() if old[name] != new[name]),
        }
        return {
            "format": 1, "approval": identifier, "expires": int(time.time()) + 300,
            "version": "v9.9.9", "source": source, "guides": "d" * 40,
            "script_revision": self.profile["script_revision"], "script_sha256": digest(self.script.read_bytes()),
            "target": self.profile["target"], "target_sha256": digest(self.profile_path.read_bytes()),
            "zip_sha256": digest(self.archive.read_bytes()), "site_sha256": digest(manifest(new)),
            "previous_sha256": digest(manifest(old)), "privacy": "mixed-reviewed", "privacy_evidence": "e" * 64,
            "changes_sha256": digest(json.dumps(plan, sort_keys=True, separators=(",", ":")).encode()),
        }

    def invoke(self, approval, confirm="DEPLOY", before_confirm=None):
        pid, terminal = pty.fork()
        if pid == 0:
            os.chdir(self.work)
            os.execv("./publish-website.sh", ["./publish-website.sh"])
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

    def publisher_module(self):
        body = SOURCE.read_text().split("<<'PY'\n", 1)[1].rsplit("sys.exit(main())", 1)[0]
        module = {}
        exec(compile(body, str(SOURCE), "exec"), module)
        return module

    def test_permission_probe_uses_only_fixed_read_only_tests(self):
        module = self.publisher_module()
        check_writable = module["check_writable"]
        with patch("os.access", return_value=False):
            self.assertFalse(check_writable(self.live, {"assets"}))
        with patch.dict(module, {"run": lambda argv: SimpleNamespace(returncode=int(argv[-2] == "-w"))}):
            self.assertFalse(check_writable(self.live, {"assets"}, elevated=True))
        calls = []

        def successful_probe(argv):
            calls.append(argv)
            return SimpleNamespace(returncode=0)

        with patch.dict(module, {"run": successful_probe}):
            self.assertTrue(check_writable(self.live, {"assets"}, elevated=True))
        self.assertEqual(calls, [
            ["/usr/bin/sudo", "-n", "-u", "root", "--", "/usr/bin/test", flag, str(path)]
            for path in (self.live, self.live / "assets") for flag in ("-w", "-x")
        ])
        self.assert_tree(self.live, BASELINE)

    def test_untrusted_verifier_and_changed_verifier_fail_closed(self):
        module = self.publisher_module()
        with self.assertRaisesRegex(module["Rejection"], "not protected"):
            module["verify_serving"](self.profile, self.live, BASELINE)
        approval = self.make_package(BASELINE, self.candidate)
        self.verifier.write_text(self.verifier.read_text() + "\n")
        self.result(approval, 2, "host verifier has changed")
        self.assert_tree(self.live, BASELINE)

    def test_documented_host_verifier_returns_only_the_fixed_read_only_report(self):
        readme = SOURCE.with_name("README.md").read_text()
        documented = readme.split("##### Fixed Read-Only Host Verifier", 1)[1]
        code = documented.split("```python\n", 1)[1].split("\n```", 1)[0]
        module = {}
        exec(compile(code, "documented host verifier", "exec"), module)
        calls = []

        def fixture_docker(*args):
            calls.append(args)
            if args[0] == "inspect":
                self.assertEqual(args, ("inspect", "--type", "container", "a" * 64))
                return json.dumps([{"Id": "a" * 64, "State": {"Running": True}, "Mounts": [
                    {"Destination": "/usr/share/nginx/html",
                     "Type": "bind", "Source": str(self.live)}
                ]}]).encode()
            self.assertEqual(len(args), 7)
            self.assertEqual(args[:6], ("exec", "--user", "101:101", "a" * 64, "/bin/sh", "-c"))
            read_only = args[6].replace("cd /usr/share/nginx/html && ", "", 1)
            return subprocess.check_output(["/bin/sh", "-c", read_only], cwd=self.live)

        settings = {"CONTAINER": "a" * 64, "LIVE": str(self.live), "NGINX_USER": "101:101",
                    "docker": fixture_docker}
        with patch.dict(module, settings), patch("sys.argv", ["fixed-verifier"]), patch("builtins.print") as printed:
            self.assertEqual(module["main"](), 0)
            report = json.loads(printed.call_args.args[0])
        self.assertEqual(report["container"], "a" * 64)
        self.assertEqual(report["bind"], str(self.live))
        self.assertCountEqual(report["readable"], BASELINE)
        self.assertEqual([args[0] for args in calls], ["inspect", "exec", "inspect"])
        with patch.dict(module, {**settings, "LIVE": "/wrong"}), patch("sys.argv", ["fixed-verifier"]):
            with self.assertRaisesRegex(ValueError, "Unexpected website bind"):
                module["main"]()

    def test_fixed_elevated_route_through_the_actual_command_boundary(self):
        # The sandbox has no host sudo. Capture the request at the privilege
        # boundary, then run real test and rsync children against the fixture.
        prefix = self.work / "fixture-sudo"
        trace = self.work / "sudo-calls"
        prefix.write_text(f"""#!/usr/bin/python3
import json, os, sys
from pathlib import Path
args = sys.argv[1:]
assert args[:4] == ["-n", "-u", "root", "--"]
assert args[4] in ["/usr/bin/test", {str(self.rsync)!r}]
assert args[4] != "/usr/bin/test" or (len(args) == 7 and args[5] in ["-w", "-x"])
with Path({str(trace)!r}).open("a") as log:
    log.write(json.dumps(args) + "\\n")
os.execv(args[4], args[4:])
""")
        prefix.chmod(0o700)
        script = self.script.read_text().replace('"/usr/bin/sudo"', repr(str(prefix)))
        script = script.replace('executable == Path("/usr/bin/rsync") and info.st_uid == 0',
                                f'executable == Path({str(self.rsync)!r})')
        self.script.write_text(script)
        self.profile["copy_identity"] = "root"
        self.write_private_json(self.profile_path, self.profile)
        approval = self.make_package(BASELINE, self.candidate)
        output = self.result(approval, 0, "Publication verified on-host")
        self.assertEqual(output.count("Paste the approved"), 1)
        self.assertEqual(output.count("Type DEPLOY"), 1)
        calls = [json.loads(line) for line in trace.read_text().splitlines()]
        probes = [call[4:] for call in calls if call[4] == "/usr/bin/test"]
        self.assertEqual(probes, [
            ["/usr/bin/test", flag, str(path)] for _ in range(2)
            for path in (self.live, *(self.live / name for name in ("assets", "obsolete", "privacy")))
            for flag in ("-w", "-x")
        ])
        transfers = [call[5:] for call in calls if call[4] == str(self.rsync)]
        self.assertEqual(["--dry-run" in call for call in transfers], [True, True, False])
        self.assertTrue(all(call[-1] == str(self.live) + "/" for call in transfers))
        self.assert_tree(self.live, self.candidate)
        state = json.loads(self.state_path.read_text())
        self.assert_tree(self.work / state["backup"] / "site", BASELINE)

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


if __name__ == "__main__":
    unittest.main()
