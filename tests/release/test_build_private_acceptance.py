"""Check private build approval gates with real Git and simulated Docker only."""

import contextlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
import build_private_acceptance as acceptance


class PrivateAcceptanceBuildTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name) / "checkout"
        self.root.mkdir()
        self.git("init", "-b", "main")
        self.git("config", "user.name", "Acceptance Test")
        self.git("config", "user.email", "acceptance@example.invalid")
        (self.root / "Dockerfile").write_text("FROM scratch\n")
        (self.root / ".gitignore").write_text("ignored.txt\n")
        self.git("add", ".")
        self.git("commit", "-m", "Acceptance fixture")
        self.revision = self.git("rev-parse", "HEAD")
        self.tag = "caffoot-lite:private-" + self.revision[:12]
        self.image_revision = self.revision
        self.build_error = False
        self.commands = []
        self.check_output = subprocess.check_output
        subprocess_patch = patch.object(acceptance, "subprocess")
        commands = subprocess_patch.start()
        self.addCleanup(subprocess_patch.stop)
        commands.check_output.side_effect = self.output
        commands.run.side_effect = self.run_command

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, text=True).strip()

    def output(self, command, **kwargs):
        self.commands.append(command)
        if command[0] == "git":
            return self.check_output(command, **kwargs)
        self.assertEqual(command, ["docker", "image", "inspect", self.tag])
        labels = {} if self.image_revision is None else {
            "org.opencontainers.image.revision": self.image_revision}
        return json.dumps([{"Id": "sha256:test-image", "Config": {"Labels": labels}}])

    def run_command(self, command, **kwargs):
        self.commands.append(command)
        self.assertTrue(kwargs["check"])
        if command[:2] == ["docker", "build"]:
            if self.build_error:
                raise subprocess.CalledProcessError(1, command)
            context = Path(command[-1])
            self.assertEqual({p.name for p in context.iterdir()}, {"Dockerfile", ".gitignore"})
            self.assertEqual((context / "Dockerfile").read_text(), "FROM scratch\n")
        elif command[:2] != ["docker", "save"]:
            self.fail(f"Unexpected external command: {command}")

    def build(self, **kwargs):
        arguments = {"expected_branch": "main", "expected_commit": self.revision}
        arguments.update(kwargs)
        with contextlib.redirect_stdout(io.StringIO()) as output:
            acceptance.build_private_acceptance(self.root, **arguments)
        return json.loads(output.getvalue())

    def assert_rejected(self, message, **kwargs):
        self.commands.clear()
        with self.assertRaisesRegex(RuntimeError, message):
            self.build(**kwargs)
        self.assertFalse(any(command[0] == "docker" for command in self.commands))
        self.assertFalse(any(command[:2] == ["git", "archive"] for command in self.commands))

    def test_approved_main_and_temporary_branch_build_exact_committed_tree(self):
        for branch in ("main", "fix/515-personal-details-done", "milestone-1"):
            with self.subTest(branch=branch):
                if branch != "main":
                    self.git("switch", "-c", branch)
                self.commands.clear()
                (self.root / "ignored.txt").write_text("Not part of the committed tree")
                result = self.build(expected_branch=branch)
                self.assertEqual(result, {"commit": self.revision, "image": self.tag,
                                         "imageId": "sha256:test-image", "published": False,
                                         "archive": None})
                self.assertIn(["git", "archive", "--format=tar", self.revision], self.commands)
                docker = [command for command in self.commands if command[0] == "docker"]
                self.assertEqual(len(docker), 2)
                self.assertEqual(docker[0][:-1], ["docker", "build", "--build-arg",
                                 "CAFFOOT_SOURCE_REVISION=" + self.revision, "--tag", self.tag])
                self.assertFalse(Path(docker[0][-1]).exists())

    def test_rejects_wrong_or_missing_branch(self):
        self.assert_rejected("approved branch", expected_branch="fix/other")
        self.assert_rejected("approved branch", expected_branch="")

    def test_rejects_detached_head_even_when_expected_branch_is_head(self):
        self.git("checkout", "--detach", self.revision)
        self.assert_rejected("detached HEAD", expected_branch="HEAD")

    def test_rejects_wrong_full_revision(self):
        self.assert_rejected("approved commit", expected_commit="0" * 40)

    def test_rejects_incomplete_or_invalid_revision(self):
        for revision in ("", "HEAD", self.revision[:12], "g" * 40, self.revision + "0"):
            with self.subTest(revision=revision):
                self.assert_rejected("full approved 40-character", expected_commit=revision)

    def test_rejects_tracked_staged_and_untracked_changes(self):
        for change in ("tracked", "staged", "untracked"):
            with self.subTest(change=change):
                target = self.root / ("untracked.txt" if change == "untracked" else "Dockerfile")
                target.write_text("Changed\n")
                if change == "staged":
                    self.git("add", "Dockerfile")
                self.assert_rejected("Commit the complete integration")
                if change == "untracked":
                    target.unlink()
                else:
                    self.git("restore", "--staged", "--worktree", "Dockerfile")

    def test_optional_ca_and_private_save_preserve_commands(self):
        ca = self.root.parent / "private-ca.pem"
        ca.write_text("Test CA placeholder")
        save = self.root.parent / "private-image.tar"
        result = self.build(build_ca=ca, save=save)
        docker = [command for command in self.commands if command[0] == "docker"]
        self.assertEqual(docker[0][:-1], ["docker", "build", "--secret",
                         "id=proxy_ca,src=" + str(ca.resolve()), "--build-arg",
                         "CAFFOOT_SOURCE_REVISION=" + self.revision, "--tag", self.tag])
        self.assertEqual(docker[1], ["docker", "image", "inspect", self.tag])
        self.assertEqual(docker[2], ["docker", "save", "--output", str(save), self.tag])
        self.assertEqual(result["archive"], str(save))

    def test_missing_ca_stops_before_docker(self):
        with self.assertRaises(FileNotFoundError):
            self.build(build_ca=self.root.parent / "missing.pem")
        self.assertFalse(any(command[0] == "docker" for command in self.commands))

    def test_image_revision_mismatch_or_missing_label_prevents_save(self):
        for revision in ("wrong", None):
            with self.subTest(revision=revision):
                self.commands.clear()
                self.image_revision = revision
                with self.assertRaisesRegex(RuntimeError, "Image source revision did not match"):
                    self.build(save=self.root.parent / "private.tar")
                self.assertFalse(any(command[:2] == ["docker", "save"] for command in self.commands))

    def test_failed_build_prevents_inspect_and_save(self):
        self.build_error = True
        with self.assertRaises(subprocess.CalledProcessError):
            self.build(save=self.root.parent / "private.tar")
        self.assertEqual(len([command for command in self.commands if command[0] == "docker"]), 1)

    def test_cli_requires_both_explicit_approval_arguments(self):
        script = Path(acceptance.__file__)
        for arguments in ([], ["--expected-branch", "main"],
                          ["--expected-commit", self.revision]):
            with self.subTest(arguments=arguments):
                result = subprocess.run([sys.executable, str(script), *arguments],
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 2)
                self.assertIn("required", result.stderr)


if __name__ == "__main__":
    unittest.main()
