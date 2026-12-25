"""Focused checks for the safe, reusable release preflight."""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

from verify_release import (  # noqa: E402
    ReleasePreflightError,
    check_release_files,
    check_repository_files,
    publication_notice_scope,
    GUIDE_NAMES,
    LEGACY_GUIDE_ANCHORS,
    normalise_version,
    _check_publication_links,
    _heading_version,
)


class ReleasePreflightTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.version = "v2.0.3"
        self.write_files()

    def write(self, name, content):
        destination = self.root / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(content, encoding="utf-8")

    def write_files(self):
        v = self.version
        self.write("README.md", f"# Caffoot Lite {v}\n")
        self.write("INSTALLATION.md", f"# Caffoot Lite {v} — installation\n")
        self.write(
            "inventory.html",
            f"Installed Version</span><strong>Caffoot Lite {v}</strong>",
        )
        self.write(
            f"portainer-{v}.yaml",
            f"image: ghcr.io/caffoot/caffoot-lite:{v}\n",
        )
        self.write(
            f"docs/historical/release-notes/Release-Notes-{v}.md",
            f"# Caffoot Lite {v} — release notes\n",
        )
        self.write(
            f"docs/historical/development-handovers/{v}.md",
            "HISTORICAL — no longer active\n",
        )
        self.write(".github/workflows/publish-release.yml", "name: Release\n")
        self.write("docs/development-guide/README.md", "Developer guidance\n")
        for name in GUIDE_NAMES:
            for directory in ("docs/how-tos/features-and-instructions", "docs/How To's/Features and Instructions"):
                self.write(f"{directory}/{name}", "Published guide\n")

    def test_accepts_dotted_stable_versions_with_optional_prefix(self):
        self.assertEqual(normalise_version("2.0.3"), "v2.0.3")
        self.assertEqual(normalise_version("v2.1"), "v2.1")
        self.assertEqual(normalise_version(" 2.1 "), "v2.1")

    def test_rejects_unexpected_or_prerelease_version(self):
        for candidate in ("", "v2", "2.0.3-beta", "v2.0.3;echo unsafe"):
            with self.subTest(candidate=candidate):
                with self.assertRaises(ReleasePreflightError):
                    normalise_version(candidate)

    def test_complete_release_preparation_passes(self):
        self.assertEqual(check_release_files(self.root, "2.0.3"), "v2.0.3")

    def test_product_subtitle_keeps_exact_release_version_check(self):
        self.write("README.md", f"# Caffoot Lite {self.version} — Everyday IT Management\n")
        self.assertEqual(check_release_files(self.root, self.version), self.version)

    def test_incorrect_about_version_is_caught(self):
        self.write("inventory.html", "Installed Version: Caffoot Lite v2.0.2")
        with self.assertRaisesRegex(ReleasePreflightError, "About page"):
            check_release_files(self.root, self.version)

    def test_extra_root_portainer_file_is_caught(self):
        self.write("portainer-v2.0.2.yaml", "previous version")
        with self.assertRaisesRegex(ReleasePreflightError, "Portainer stack"):
            check_release_files(self.root, self.version)

    def test_previous_image_publisher_is_caught(self):
        self.write(".github/workflows/v2-release-image.yml", "on: push\n")
        with self.assertRaisesRegex(ReleasePreflightError, "old tag-triggered"):
            check_release_files(self.root, self.version)

    def test_unarchived_handover_is_caught(self):
        self.write("docs/development-guide/Current-Development-Status.md", "active")
        with self.assertRaisesRegex(ReleasePreflightError, "Archive"):
            check_release_files(self.root, self.version)




class CandidatePreflightTests(unittest.TestCase):
    """Exercise the transition without an image, running application or network."""

    setUp = ReleasePreflightTests.setUp
    write = ReleasePreflightTests.write
    write_files = ReleasePreflightTests.write_files

    def prepare_candidate(self):
        shutil.rmtree(self.root)
        self.root.mkdir()
        self.version = "v2.0.3"
        self.write_files()
        self.version = "v2.2"
        repository = Path(__file__).resolve().parents[2]
        archive = "docs/historical/features-and-instructions/v2.1"
        for name in GUIDE_NAMES:
            self.write(f"{archive}/{name}", (repository / archive / name).read_text())
            target = f"../../historical/features-and-instructions/v2.1/{name}"
            notice = f"# v2.1 Guide\n[Published v2.1 guide]({target})\n"
            if name == "README.md":
                notice = ("# Versioned Guides\n"
                          "[v2.2 guides](../../how-tos/features-and-instructions/v2.2/README.md)\n"
                          f"v2.2 is unreleased; [v2.1 archive]({target})\n")
            notice += "## Original v2.1 Sections\n"
            for anchor in LEGACY_GUIDE_ANCHORS[name]:
                notice += f'<a id="{anchor}"></a>\n[Original v2.1 section]({target}#{anchor})\n'
            for directory in ("docs/how-tos/features-and-instructions", "docs/How To's/Features and Instructions"):
                self.write(f"{directory}/{name}", notice)
        self.write("docs/historical/portainer/portainer-v2.0.3.yaml", "image: old published\n")
        (self.root / "portainer-v2.0.3.yaml").unlink()
        v = self.version
        self.write("README.md", f"# Caffoot Lite {v} — Everyday IT Management\n"
                   f"{v} is unreleased.\n")
        self.write("INSTALLATION.md", f"# Caffoot Lite {v} — Installation\nDraft {v} — Unreleased.\n"
                   "[v2.1 guides](docs/historical/features-and-instructions/v2.1/README.md)\n"
                   "[v2.1 installation](docs/historical/installation/INSTALLATION-v2.1.md)\n")
        self.write(f"docs/historical/release-notes/Release-Notes-{v}.md",
                   f"# Caffoot Lite {v} — Release notes\nDraft — Unreleased.\n")
        self.write("docs/historical/installation/INSTALLATION-v2.1.md", "Published v2.1 guide\n")
        self.write("docs/historical/portainer/portainer-v2.1.yaml", "image: published\n")
        self.write("docs/historical/release-notes/Release-Notes-v2.1.md", "Published v2.1 notes\n")
        self.write("inventory.html", '<script src="/interface/loader.js"></script>')
        guide = ("https://github.com/Caffoot/Caffoot-Lite/blob/" + "a" * 40
                 + f"/docs/how-tos/features-and-instructions/{v}/README.md")
        self.write("interface/screens/my-account.html", f"Installed Version</label><b>{v}</b>"
                   f"{v} is an unreleased review candidate."
                   f'<a href="{guide}">Guides</a>')
        self.write("interface/screens/settings.html", f'<a href="{guide}">Guides</a>')
        self.write("interface/application.js", f"Installed Version</span><strong>Caffoot Lite {v}</strong>"
                   f"{v} is an unreleased review candidate."
                   f"const guideRoot = '{guide.removesuffix('README.md')}';")
        stack = ("# UNRELEASED, private review only\nservices:\n  caffoot-lite:\n"
                 "    image: ${CAFFOOT_V22_PREVIEW_IMAGE:?Set CAFFOOT_V22_PREVIEW_IMAGE to your private review image}\n"
                 "    environment:\n      TZ: \"${TZ:?Set TZ to your organisation's IANA time zone}\"\n")
        self.write(f"portainer-{v}.yaml", stack)
        self.write(f"docs/how-tos/features-and-instructions/{v}/portainer-{v}.yaml", stack)
        self.write(f"docs/how-tos/features-and-instructions/{v}/README.md", "Draft v2.2 — Unreleased.\n")
        self.write("docs/development-handovers/milestone-01.md", "Active v2.2 — unreleased.\n")

    def change(self, name, before, after):
        self.write(name, (self.root / name).read_text().replace(before, after))

    def prepare_final_release(self):
        self.prepare_candidate()
        for name in ("README.md", "INSTALLATION.md", "docs/historical/release-notes/Release-Notes-v2.2.md"):
            content = (self.root / name).read_text().splitlines()[0] + "\nPublished release.\n"
            self.write(name, content)
        self.write("INSTALLATION.md", (self.root / "INSTALLATION.md").read_text()
                   + "[v2.1 guides](docs/historical/features-and-instructions/v2.1/README.md)\n"
                   "[v2.1 installation](docs/historical/installation/INSTALLATION-v2.1.md)\n")
        self.write("portainer-v2.2.yaml", "services:\n  caffoot-lite:\n    image: ghcr.io/caffoot/caffoot-lite:v2.2\n"
                   "    environment:\n      TZ: \"${TZ:?Set TZ to your organisation's IANA time zone}\"\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/portainer-v2.2.yaml",
                   (self.root / "portainer-v2.2.yaml").read_text())
        for name in ("interface/screens/my-account.html", "interface/application.js"):
            self.change(name, "v2.2 is an unreleased review candidate.",
                        "v2.2 is the current release.")
        for directory in ("docs/how-tos/features-and-instructions", "docs/How To's/Features and Instructions"):
            for name in GUIDE_NAMES:
                path = f"{directory}/{name}"
                text = (self.root / path).read_text()
                text = text.replace("v2.2 — Unreleased", "v2.2 — Current Release")
                text = text.replace("v2.2 is unreleased;", "v2.2 is published;")
                text = text.replace("the development target, not a published production upgrade", "the current release")
                text = text.replace("the unreleased v2.2 target", "v2.2")
                self.write(path, text)
        self.write("docs/how-tos/features-and-instructions/v2.2/README.md", "Published v2.2 guides.\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/Devices.md", "Published Device guide.\n")
        (self.root / "docs/development-handovers/milestone-01.md").unlink()
        self.write("docs/historical/development-handovers/v2.2.md", "HISTORICAL\nRelease acceptance: complete\n")
        for name in ("compose.yaml", "SECURITY.md", "docs/Community-Participation.md",
                     "docs/historical/README.md", "docs/development-handovers/README.md",
                     "docs/product-direction/VISION.md"):
            self.write(name, "Version-specific history is retained.\n")
        for name in ("ROADMAP.md", "docs/development-guide/README.md"):
            self.write(name, "Caffoot Lite v2.2 is the current release.\n")
        for name, heading in (("AGENTS.md", "Current Release And Next Work"),
                              ("CONTRIBUTING.md", "Start With An Agreed Scope"),
                              ("docs/development-guide/Development-Status.md", "Current Boundary")):
            self.write(name, f"## {heading}\nv2.2 is the current release.\n"
                       "## Historical Record\nv2.1 remains the published release. Draft v2.2 — Unreleased.\n")
        for name, paragraphs in (
            ("AGENTS.md", "- Write approachable, thorough guidance.\n"
                          "- Maintain **version-specific truth**: use accurate release wording.\n"),
            ("CONTRIBUTING.md", "**Our standard for all current and future feature instructions is accuracy.**\n"
                                "7. **Version and release accuracy:** use accurate release wording.\n"),
        ):
            self.write(name, (self.root / name).read_text() + "\n## Documentation policy\n" + paragraphs)

    def test_target_only_candidate_readme_passes(self):
        self.prepare_candidate()
        self.assertNotIn("v2.1", (self.root / "README.md").read_text())
        self.assertEqual(check_repository_files(self.root), "v2.2")

    def test_target_only_candidate_still_requires_complete_previous_archive(self):
        archives = [f"docs/historical/features-and-instructions/v2.1/{name}" for name in GUIDE_NAMES]
        archives += ["docs/historical/installation/INSTALLATION-v2.1.md",
                     "docs/historical/portainer/portainer-v2.1.yaml",
                     "docs/historical/release-notes/Release-Notes-v2.1.md"]
        for name in archives:
            with self.subTest(name=name):
                self.prepare_candidate()
                (self.root / name).unlink()
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)

    def test_candidate_cannot_be_published(self):
        self.prepare_candidate()
        with self.assertRaisesRegex(ReleasePreflightError, "Publication rejects"):
            check_release_files(self.root, "v2.2")

    def test_final_release_passes_both_paths(self):
        self.prepare_final_release()
        self.assertEqual(check_release_files(self.root, "v2.2"), "v2.2")
        self.assertEqual(check_repository_files(self.root), "v2.2")

    def test_candidate_requires_matching_document_versions(self):
        for name in ("README.md", "INSTALLATION.md", "docs/historical/release-notes/Release-Notes-v2.2.md"):
            with self.subTest(name=name):
                self.prepare_candidate()
                self.change(name, "# Caffoot Lite v2.2", "# Caffoot Lite v2.3")
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)

    def test_candidate_requires_each_unreleased_notice(self):
        for name in ("README.md", "INSTALLATION.md", "docs/historical/release-notes/Release-Notes-v2.2.md"):
            with self.subTest(name=name):
                self.prepare_candidate()
                self.write(name, (self.root / name).read_text().splitlines()[0] + "\nPublished.\n")
                with self.assertRaisesRegex(ReleasePreflightError, "unreleased notice"):
                    check_repository_files(self.root)

    def test_candidate_requires_both_installed_about_versions_and_notices(self):
        for name in ("interface/screens/my-account.html", "interface/application.js"):
            for before, after in (("Version</", "Release</"), ("v2.2</", "v2.1</"),
                                  ("unreleased review candidate", "published release")):
                with self.subTest(name=name, before=before):
                    self.prepare_candidate()
                    self.change(name, before, after)
                    with self.assertRaises(ReleasePreflightError):
                        check_repository_files(self.root)

    def test_single_owner_candidate_requires_its_about_notice(self):
        self.prepare_candidate()
        self.retarget_release("v3.1.4")
        self.write("backend/sessions.py", 'APPLICATION_RELEASE = "v3.1.4"\n')
        self.assertEqual(check_repository_files(self.root), self.version)
        self.change("interface/screens/my-account.html", "unreleased review candidate", "published release")
        with self.assertRaisesRegex(ReleasePreflightError, "My Account About needs its unreleased candidate notice"):
            check_repository_files(self.root)

    def test_candidate_requires_private_image_required_zone_and_stack_notice(self):
        for before, after in (("${CAFFOOT_V22_PREVIEW_IMAGE:?Set CAFFOOT_V22_PREVIEW_IMAGE to your private review image}",
                               "ghcr.io/caffoot/caffoot-lite:v2.2"),
                              ("${TZ:?Set TZ to your organisation's IANA time zone}", "Europe/London"),
                              ("${TZ:?Set TZ to your organisation's IANA time zone}", "Invalid/Zone"),
                              ("UNRELEASED", "Published")):
            with self.subTest(before=before):
                self.prepare_candidate()
                for name in ("portainer-v2.2.yaml", "docs/how-tos/features-and-instructions/v2.2/portainer-v2.2.yaml"):
                    self.change(name, before, after)
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)

    def test_candidate_rejects_additional_root_stack(self):
        self.prepare_candidate()
        self.write("portainer-v2.1.yaml", "old stack")
        with self.assertRaisesRegex(ReleasePreflightError, "Portainer stack"):
            check_repository_files(self.root)

    def test_candidate_rejects_changed_mounts_or_ports_against_guide_example(self):
        self.prepare_candidate()
        self.write("portainer-v2.2.yaml", (self.root / "portainer-v2.2.yaml").read_text() + "ports: [9999:8080]\n")
        with self.assertRaisesRegex(ReleasePreflightError, "differs"):
            check_repository_files(self.root)

    def test_candidate_requires_real_permanent_guide_links(self):
        for name in ("interface/screens/my-account.html", "interface/screens/settings.html", "interface/application.js"):
            for before, after in (("a" * 40, "v2.2"), ("/v2.2/", "/v2.2-draft/"),
                                  ("a" * 40, "b" * 40)):
                with self.subTest(name=name, after=after):
                    self.prepare_candidate()
                    self.change(name, before, after)
                    with self.assertRaises(ReleasePreflightError):
                        check_repository_files(self.root)
        self.prepare_candidate()
        self.change("interface/screens/my-account.html", "README.md", "Missing.md")
        with self.assertRaisesRegex(ReleasePreflightError, "Missing release file"):
            check_repository_files(self.root)

    def test_candidate_requires_active_handover_and_guide_notice(self):
        for name in ("docs/development-handovers/milestone-01.md", "docs/how-tos/features-and-instructions/v2.2/README.md"):
            with self.subTest(name=name):
                self.prepare_candidate()
                self.write(name, "Published.\n")
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)

    def test_compatibility_and_historical_records_remain_required(self):
        for name in ("docs/How To's/Features and Instructions/Devices.md",
                     "docs/historical/portainer/portainer-v2.1.yaml",
                     "docs/historical/installation/INSTALLATION-v2.1.md"):
            with self.subTest(name=name):
                self.prepare_candidate()
                (self.root / name).unlink()
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)
                self.write(name, "Published guide\n")
        self.prepare_candidate()
        self.write("docs/how-tos/features-and-instructions/Devices.md", "different")
        with self.assertRaisesRegex(ReleasePreflightError, "compatibility copy differs"):
            check_repository_files(self.root)

    def test_publication_requires_completed_archived_handover(self):
        self.prepare_final_release()
        self.write("docs/historical/development-handovers/v2.2.md", "Not accepted yet\n")
        with self.assertRaisesRegex(ReleasePreflightError, "completed handover"):
            check_release_files(self.root, "v2.2")
        self.write("docs/historical/development-handovers/v2.2.md", "Release acceptance: complete\n")
        self.write("docs/development-handovers/milestone-01.md", "active")
        with self.assertRaisesRegex(ReleasePreflightError, "Archive the active"):
            check_release_files(self.root, "v2.2")

    def test_publication_rejects_private_image_and_comment_only_public_target(self):
        self.prepare_final_release()
        self.write("portainer-v2.2.yaml", "# image: ghcr.io/caffoot/caffoot-lite:v2.2\nimage: private:review\n")
        with self.assertRaisesRegex(ReleasePreflightError, "final public image"):
            check_release_files(self.root, "v2.2")

    def test_publication_rejects_private_guide_stack(self):
        self.prepare_final_release()
        self.write("docs/how-tos/features-and-instructions/v2.2/portainer-v2.2.yaml", "image: private:review\n")
        with self.assertRaisesRegex(ReleasePreflightError, "final public stack"):
            check_release_files(self.root, "v2.2")

    def test_publication_rejects_leftover_notices(self):
        for name, notice in (("INSTALLATION.md", "Draft — Unreleased.\n"),
                             ("docs/historical/release-notes/Release-Notes-v2.2.md", "Draft — Unreleased.\n"),
                             ("interface/screens/my-account.html", "v2.2 is an unreleased review candidate.\n"),
                             ("interface/screens/settings.html", "v2.2 is unreleased.\n"),
                             ("docs/how-tos/features-and-instructions/v2.2/README.md", "Draft — Unreleased.\n"),
                             ("docs/how-tos/features-and-instructions/v2.2/Devices.md", "> **Draft v2.2 — Unreleased.**\n")):
            with self.subTest(name=name):
                self.prepare_final_release()
                self.write(name, (self.root / name).read_text() + notice)
                with self.assertRaisesRegex(ReleasePreflightError, "Publication rejects"):
                    check_release_files(self.root, "v2.2")

    def test_final_portainer_requires_supplied_iana_zone(self):
        valid = '      TZ: "${TZ:?Set TZ to your organisation\'s IANA time zone}"\n'
        for replacement in ("", '      TZ: "Europe/London"\n', '      TZ: "Invalid/Zone"\n',
                            '      TZ: "${TZ:-Europe/London}"\n', '      TZ: "${TZ}"\n',
                            '      TZ: "${TZ:?Set a zone}"\n'):
            with self.subTest(replacement=replacement):
                self.prepare_final_release()
                for name in ("portainer-v2.2.yaml", "docs/how-tos/features-and-instructions/v2.2/portainer-v2.2.yaml"):
                    self.change(name, valid, replacement)
                with self.assertRaisesRegex(ReleasePreflightError, "configurable IANA TZ"):
                    check_release_files(self.root, "v2.2")

    def test_publication_scans_every_declared_current_surface(self):
        self.prepare_final_release()
        self.write("docs/how-tos/features-and-instructions/v2.2/nested/Guide.md", "These instructions describe v2.2.\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/compose-v2.2.yaml", "services: {}\n")
        scope = publication_notice_scope(self.root, "v2.2")
        for surface in scope:
            with self.subTest(surface=surface):
                name = surface.split(" [", 1)[0]
                before = (self.root / name).read_text()
                notice = "Draft v2.2 — Unreleased. v2.1 remains the published release.\n"
                if "[paragraph:" in surface:
                    selected = scope[surface]
                    self.write(name, before.replace(selected, selected + " " + notice.strip(), 1))
                elif "[Current" in surface or "[Start" in surface:
                    first, rest = before.split("\n", 1)
                    self.write(name, first + "\n" + notice + rest)
                else:
                    self.write(name, notice + before)
                with self.assertRaisesRegex(ReleasePreflightError, "Publication rejects"):
                    check_release_files(self.root, "v2.2")
                self.write(name, before)

    def test_publication_rejects_notice_variants_and_stale_version_claims(self):
        notices = ("Private-review-only instructions.", "Isolated review instance.",
                   "Draft v2.2 guides", "Draft Portainer example", "v2.2 review candidate",
                   "v2.2 is not yet published.", "Future publication target only.",
                   "No public v2.2 image is available.", "No supported production upgrade is offered.",
                   "v2.2 production upgrade and recovery acceptance remain outstanding.",
                   "v2.1 remains the published release.", "v2.1 remains the current published download.",
                   "v2.1 is the published Docker/SQLite baseline.", "Current release: v2.1",
                   "v2.1 is the only currently published release.",
                   "**Published baseline:** [Caffoot Lite v2.1](https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.1).",
                   "## Available now — v2.1", "## Install The Published Release — v2.1",
                   "These instructions describe v2.3.", "Current development target: v2.3")
        for notice in notices:
            with self.subTest(notice=notice):
                self.prepare_final_release()
                self.write("docs/how-tos/features-and-instructions/v2.2/Devices.md", notice + "\n")
                with self.assertRaisesRegex(ReleasePreflightError, "Publication rejects"):
                    check_release_files(self.root, "v2.2")

    def test_publication_preserves_historical_and_product_draft_words(self):
        self.prepare_final_release()
        for name in ("README.md", "docs/historical/release-notes/Release-Notes-v2.2.md",
                     "docs/how-tos/features-and-instructions/v2.2/README.md"):
            self.write(name, (self.root / name).read_text() + "Save as Draft and publish email templates.\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/screenshots/README.md",
                   "Historical v2.2 draft — unreleased review evidence.\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/screenshots/example-draft.png", "Image fixture\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/Devices.md",
                   'These instructions describe v2.2. Save as Draft, Saved Draft Ready and publish email templates.\n'
                   'Cancel the Device draft. v2.1 was published in 2026.\n'
                   '<a id="department-details--unreleased-v22"></a>\n'
                   '[Original image](screenshots/example-draft.png)\n')
        self.assertEqual(check_release_files(self.root, "v2.2"), "v2.2")
        self.assertEqual(check_repository_files(self.root), "v2.2")

    def test_publication_requires_target_in_current_indexes_and_status(self):
        for name in ("docs/how-tos/features-and-instructions/v2.2/README.md", "ROADMAP.md",
                     "docs/development-guide/README.md", "docs/development-guide/Development-Status.md"):
            with self.subTest(name=name):
                self.prepare_final_release()
                self.change(name, "v2.2", "v2.3")
                with self.assertRaisesRegex(ReleasePreflightError, "target|mismatch|current-version"):
                    check_release_files(self.root, "v2.2")

    def test_current_paragraph_cannot_be_omitted_to_bypass_publication_scan(self):
        self.prepare_final_release()
        self.change("AGENTS.md", "- Maintain **version-specific truth**:", "- Historical wording:")
        with self.assertRaisesRegex(ReleasePreflightError, "Missing or ambiguous current paragraph"):
            check_release_files(self.root, "v2.2")

    def test_current_section_cannot_be_omitted_to_bypass_publication_scan(self):
        self.prepare_final_release()
        self.write("docs/development-guide/Development-Status.md", "## Historical Record\nv2.2\n")
        with self.assertRaisesRegex(ReleasePreflightError, "Missing current release section"):
            check_release_files(self.root, "v2.2")

    def test_publication_requires_the_exact_title_case_agents_heading(self):
        for heading in ("Current release and next work", "Current Release And Next Work (Draft)"):
            with self.subTest(heading=heading):
                self.prepare_final_release()
                self.change("AGENTS.md", "## Current Release And Next Work\n", f"## {heading}\n")
                with self.assertRaisesRegex(ReleasePreflightError, "Missing current release section.*Current Release And Next Work"):
                    check_release_files(self.root, "v2.2")

    def test_archive_and_both_compatibility_destinations_and_anchors_are_required(self):
        archive = "docs/historical/features-and-instructions/v2.1/Devices.md"
        for fault in ("archive", "archive heading", "anchor", "section link", "destination", "index"):
            with self.subTest(fault=fault):
                self.prepare_candidate()
                if fault == "archive":
                    (self.root / archive).unlink()
                elif fault == "archive heading":
                    self.change(archive, "## What a device record represents", "## Renamed section")
                else:
                    for directory in ("docs/how-tos/features-and-instructions", "docs/How To's/Features and Instructions"):
                        name = f"{directory}/Devices.md"
                        if fault == "anchor":
                            self.change(name, '<a id="what-a-device-record-represents"></a>', '')
                        elif fault == "section link":
                            self.change(name, "Devices.md#what-a-device-record-represents", "Devices.md#missing")
                        elif fault == "destination":
                            self.change(name, "../../historical/features-and-instructions/v2.1/Devices.md", "v2.2/Devices.md")
                        else:
                            self.change(f"{directory}/README.md", "../../how-tos/features-and-instructions/v2.2/README.md", "v2.2/README.md")
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)

    def test_root_installation_keeps_v21_archive_access_after_publication(self):
        for target in ("docs/historical/features-and-instructions/v2.1/README.md",
                       "docs/historical/installation/INSTALLATION-v2.1.md"):
            with self.subTest(target=target):
                self.prepare_final_release()
                self.change("INSTALLATION.md", target, "README.md")
                with self.assertRaisesRegex(ReleasePreflightError, "explicit v2.1 archive"):
                    check_release_files(self.root, "v2.2")

    def test_publication_checks_active_links_and_retained_section_addresses(self):
        for target in ("Missing.md", "README.md#missing"):
            with self.subTest(target=target):
                self.prepare_final_release()
                self.write("docs/how-tos/features-and-instructions/v2.2/Devices.md", f"[Read guide]({target})\n")
                with self.assertRaisesRegex(ReleasePreflightError, "broken.*link"):
                    check_release_files(self.root, "v2.2")
        self.write("docs/how-tos/features-and-instructions/v2.2/README.md", "# v2.2 Guides\n\n## Using Devices\n")
        self.write("docs/how-tos/features-and-instructions/v2.2/Devices.md", "[Read guide](README.md#using-devices)\n")
        self.assertEqual(check_release_files(self.root, "v2.2"), "v2.2")

    def test_future_candidate_and_release_use_same_checks(self):
        # A different release version and milestone must use the same verifier.
        for version in ("v2.2.1", "v2.2.2", "v3.1.4"):
            for published in (False, True):
                with self.subTest(version=version, published=published):
                    if published:
                        self.prepare_final_release()
                    else:
                        self.prepare_candidate()
                    self.retarget_release(version)
                    if version == 'v3.1.4':
                        with self.assertRaisesRegex(ReleasePreflightError, "Missing release file: backend/sessions.py"):
                            check_repository_files(self.root)
                        self.write('backend/sessions.py', 'APPLICATION_RELEASE = "v2.3.0"\n')
                        with self.assertRaisesRegex(ReleasePreflightError, "session release identifier"):
                            check_repository_files(self.root)
                        self.write('backend/sessions.py', f'APPLICATION_RELEASE = "{version}"\n')
                    if version == 'v3.1.4' and published:
                        self.write_public_methods(version)
                    before = {p.relative_to(self.root): p.read_bytes()
                              for p in self.root.rglob("*") if p.is_file()}
                    self.assertEqual(check_repository_files(self.root), version)
                    self.assertEqual(before, {p.relative_to(self.root): p.read_bytes()
                                              for p in self.root.rglob("*") if p.is_file()})
                    if published:
                        self.assertEqual(check_release_files(self.root, version), version)
                    else:
                        with self.assertRaises(ReleasePreflightError):
                            check_release_files(self.root, version)
                    # Editable valid IANA examples are approved from v2.2.2 onward,
                    # and remain valid for the published v2.2.1 Portainer stack.
                    paths = (f"portainer-{version}.yaml",
                             f"docs/how-tos/features-and-instructions/{version}/portainer-{version}.yaml")
                    for name in paths:
                        self.change(name, "${TZ:?Set TZ to your organisation's IANA time zone}", "Europe/London")
                    if version == "v3.1.4" and published:
                        self.write_public_methods(version)
                    if published or version != "v2.2.1":
                        self.assertEqual(check_repository_files(self.root), version)
                        if published:
                            self.assertEqual(check_release_files(self.root, version), version)
                        else:
                            with self.assertRaises(ReleasePreflightError):
                                check_release_files(self.root, version)
                            compose = f"docs/how-tos/features-and-instructions/{version}/compose-{version}.yaml"
                            self.write(compose, '# Unreleased review only\nservices:\n  caffoot-lite:\n    environment:\n      TZ: "Europe/London"\n')
                            self.assertEqual(check_repository_files(self.root), version)
                            self.change(compose, "Europe/London", "Invalid/Zone")
                            with self.assertRaisesRegex(ReleasePreflightError, "IANA TZ"):
                                check_repository_files(self.root)
                            self.change(compose, "Invalid/Zone", "Europe/London")
                    else:
                        with self.assertRaisesRegex(ReleasePreflightError, "IANA TZ"):
                            check_repository_files(self.root)
                    for name in paths:
                        self.change(name, "Europe/London", "Invalid/Zone")
                    with self.assertRaisesRegex(ReleasePreflightError, "IANA TZ"):
                        check_repository_files(self.root)

    def retarget_release(self, version, guide_revision="a" * 40):
        """Reuse the isolated historical fixture for another version and pin."""
        files = [(path.relative_to(self.root), path.read_text())
                 for path in self.root.rglob("*") if path.is_file()]
        for name, content in files:
            if name.parts[:3] == ("docs", "historical", "features-and-instructions"):
                continue
            target = str(name).replace("v2.2", version).replace("milestone-01.md", "milestone-07.md")
            if target != str(name):
                (self.root / name).unlink()
            variable = "CAFFOOT_V" + version[1:].replace(".", "") + "_PREVIEW_IMAGE"
            self.write(target, content.replace("v2.2", version)
                       .replace("CAFFOOT_V22_PREVIEW_IMAGE", variable)
                       .replace("a" * 40, guide_revision))
        self.version = version
        if tuple(map(int, version[1:].split("."))) >= (2, 3, 3):
            # My Account owns Help/About; Settings retains storage and backup guidance.
            guide = ("https://github.com/Caffoot/Caffoot-Lite/blob/" + guide_revision
                     + f"/docs/how-tos/features-and-instructions/{version}/")
            self.write("interface/application.js",
                       f"window.open('{guide}Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation');")
            self.write(f"docs/how-tos/features-and-instructions/{version}/Legacy-Import-and-Docker-Upgrade.md",
                       (self.root / f"docs/how-tos/features-and-instructions/{version}/README.md").read_text()
                       + "\n## Back Up A Complete Installation\n")
            self.write("interface/screens/settings.html",
                       f'<a href="{guide}Installation.md#choose-persistent-storage">Storage guidance</a>')
            self.write(f"docs/how-tos/features-and-instructions/{version}/Installation.md",
                       (self.root / f"docs/how-tos/features-and-instructions/{version}/README.md").read_text()
                       + "\n## Choose Persistent Storage\n")
            name = "interface/screens/my-account.html"
            self.write(name, (self.root / name).read_text()
                       + f'<a href="{guide}Installation.md">Installation guide</a>')

    def write_public_methods(self, version):
        stack = (self.root / f"portainer-{version}.yaml").read_text()
        self.write(f"docs/how-tos/features-and-instructions/{version}/Installation.md",
                   "### Portainer\n```yaml\n" + stack + "```\n"
                   "### Docker Compose\n[complete YAML above](#portainer)\n"
                   "config --quiet pull up -d --no-build ps\n"
                   "### Docker CLI\n```sh\ndocker run -d --publish 8443:8080 "
                   "--volume data:/data --env TZ=Europe/London "
                   "--env CAFFOOT_WEB_ADDRESS=https://example.test "
                   "--env CAFFOOT_SERVER_ADDRESS=example.test --env CAFFOOT_PORT=8443 "
                   f"ghcr.io/caffoot/caffoot-lite:{version}\n```\n")
        self.write("compose.yaml", "build: .\n")
        self.write(f"docs/how-tos/features-and-instructions/{version}/compose-{version}.yaml",
                   'build: .\nTZ: "Europe/London"\n')

    def test_inconsistent_release_versions_are_rejected_in_both_modes(self):
        self.prepare_final_release()
        self.write("README.md", "# Caffoot Lite v2.3\nv2.3 is unreleased.\n")
        for check in (check_repository_files, lambda root: check_release_files(root, "v2.2")):
            with self.subTest(check=check), self.assertRaises(ReleasePreflightError):
                check(self.root)

    def test_candidate_retains_previous_guides_and_checks_notices_and_links(self):
        self.prepare_candidate()
        self.write("docs/how-tos/features-and-instructions/v2.1/Devices.md", "Published device guide.")
        name = "docs/how-tos/features-and-instructions/v2.2/Devices.md"
        for content in (None, "Published guidance.", "Draft — unreleased. [Missing](Missing.md)"):
            with self.subTest(content=content):
                if content is not None:
                    self.write(name, content)
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)
        self.write(name, "Draft — unreleased. [Guide](README.md)")
        self.assertEqual(check_repository_files(self.root), "v2.2")



class PreparedDevelopmentTests(unittest.TestCase):
    """Exercise isolated development and finalised states across release versions."""

    setUp = ReleasePreflightTests.setUp
    write = ReleasePreflightTests.write
    write_files = ReleasePreflightTests.write_files
    prepare_candidate = CandidatePreflightTests.prepare_candidate
    prepare_final_release = CandidatePreflightTests.prepare_final_release
    retarget_release = CandidatePreflightTests.retarget_release
    write_public_methods = CandidatePreflightTests.write_public_methods

    def change(self, name, before, after):
        path = self.root / name
        original = path.read_text()
        self.assertIn(before, original)
        path.write_text(original.replace(before, after))

    def prepare_development(self, version="v3.1.4", baseline="v3.1.3", guide_revision="c" * 40):
        self.prepare_final_release()
        self.retarget_release(version, guide_revision)
        self.baseline = baseline
        self.guide_revision = guide_revision
        self.guide_directory = f"docs/how-tos/features-and-instructions/{version}"
        stack = (f"services:\n  caffoot-lite:\n    image: ghcr.io/caffoot/caffoot-lite:{version}\n"
                 '    environment:\n      TZ: "Europe/London"\n'
                 '      CAFFOOT_WEB_ADDRESS: "https://example.test"\n'
                 '      CAFFOOT_SERVER_ADDRESS: "example.test"\n'
                 '      CAFFOOT_PORT: "8443"\n'
                 '    ports:\n      - "8443:8080"\n'
                 '    volumes:\n      - data:/data\n')
        self.write(f"portainer-{version}.yaml", stack)
        self.write(f"{self.guide_directory}/portainer-{version}.yaml", stack)
        self.write_public_methods(version)
        self.write('backend/sessions.py', f'APPLICATION_RELEASE = "{version}"\n')
        self.write('README.md', (self.root / 'README.md').read_text() + '[Installation](INSTALLATION.md)\n')
        for name in ("AGENTS.md", "CONTRIBUTING.md"):
            self.change(name, f"{version} is the current release.",
                        f"{version} is the development target; {baseline} remains the published baseline.")
        self.write('docs/development-guide/Development-Status.md',
                   f"## Current Boundary — {version}\n"
                   f"Steve approved repository preparation for {version}. "
                   f"{baseline} remains the published application and website baseline. "
                   f"The {version} image and release are not yet available. "
                   "Verify both before promoting or using the installation examples.\n")
        self.write(f'docs/historical/development-handovers/{baseline}.md',
                   'HISTORICAL\nRelease acceptance: complete\n')
        self.write(f'docs/historical/portainer/portainer-{baseline}.yaml',
                   stack.replace(version, baseline))
        self.write(f'docs/historical/release-notes/Release-Notes-{baseline}.md',
                   f'# Caffoot Lite {baseline} — Release notes\n')
        for path in (self.root / self.guide_directory).iterdir():
            self.write(f'docs/how-tos/features-and-instructions/{baseline}/{path.name.replace(version, baseline)}',
                       path.read_text().replace(version, baseline))
        (self.root / f'docs/historical/development-handovers/{version}.md').unlink()
        self.write('docs/development-handovers/milestone-07.md', f'Active {version} development.\n')

    def finalise_release(self):
        self.write('docs/development-guide/Development-Status.md',
                   f'## Current Boundary — {self.version}\n{self.version} is the current release.\n')
        for name in ('AGENTS.md', 'CONTRIBUTING.md'):
            self.change(name, f'{self.version} is the development target; {self.baseline} remains the published baseline.',
                        f'{self.version} is the current release.')
        (self.root / 'docs/development-handovers/milestone-07.md').unlink()
        self.write(f'docs/historical/development-handovers/{self.version}.md',
                   'HISTORICAL\nRelease acceptance: complete\n')

    def test_development_and_finalised_states_across_versions_and_pins(self):
        for version, baseline, pin in (('v2.3.1', 'v2.3.0', 'b' * 40),
                                      ('v2.3.2', 'v2.3.1', 'c' * 40),
                                      ('v4.5.6', 'v4.5.5', 'd' * 40)):
            with self.subTest(version=version, pin=pin):
                self.prepare_development(version, baseline, pin)
                before = {p.relative_to(self.root): p.read_bytes()
                          for p in self.root.rglob('*') if p.is_file()}
                self.assertEqual(check_repository_files(self.root), version)
                with self.assertRaisesRegex(ReleasePreflightError, 'central development boundary'):
                    check_release_files(self.root, version)
                self.assertEqual(before, {p.relative_to(self.root): p.read_bytes()
                                          for p in self.root.rglob('*') if p.is_file()})
                self.finalise_release()
                self.assertEqual(check_repository_files(self.root), version)
                self.assertEqual(check_release_files(self.root, version), version)

    def test_central_status_requires_target_baseline_and_availability_gate(self):
        self.prepare_development()
        name = 'docs/development-guide/Development-Status.md'
        original = (self.root / name).read_text()
        for before, after in ((f'repository preparation for {self.version}', 'repository preparation for v9.9.9'),
                              (f'{self.baseline} remains the published application', f'{self.version} remains the published application'),
                              ('Verify both before promoting or using the installation examples.', 'Ready to deploy.')):
            with self.subTest(before=before):
                self.change(name, before, after)
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)
                (self.root / name).write_text(original)

    def test_all_public_methods_and_source_build_are_checked(self):
        self.prepare_development()
        name = f'{self.guide_directory}/Installation.md'
        original = (self.root / name).read_text()
        for before, after in ((f'image: ghcr.io/caffoot/caffoot-lite:{self.version}', 'image: private:test'),
                              ('up -d --no-build', 'up -d --build'),
                              (f'--env CAFFOOT_PORT=8443 ghcr.io/caffoot/caffoot-lite:{self.version}',
                               f'--env CAFFOOT_PORT=8443 ghcr.io/caffoot/caffoot-lite:{self.baseline}'),
                              ('--env TZ=Europe/London', '--env TZ=Invalid/Zone'),
                              ('--volume data:/data', '--volume data:/tmp'),
                              ('--publish 8443:8080', '--publish 9999:8080'),
                              ('--env CAFFOOT_PORT=8443', '--env CAFFOOT_PORT=9999')):
            with self.subTest(before=before):
                self.change(name, before, after)
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)
                (self.root / name).write_text(original)
        self.change('compose.yaml', 'build:', 'image:')
        with self.assertRaisesRegex(ReleasePreflightError, 'source-build'):
            check_repository_files(self.root)

    def test_single_owner_release_keeps_about_help_and_storage_guards(self):
        self.prepare_development("v2.3.3", "v2.3.2")
        self.finalise_release()
        self.assertEqual(check_release_files(self.root, self.version), self.version)
        account = "interface/screens/my-account.html"
        settings = "interface/screens/settings.html"
        application = "interface/application.js"
        backup_guide = f"{self.guide_directory}/Legacy-Import-and-Docker-Upgrade.md"
        for name, before, after in (
            (application, (self.root / application).read_text(), "// No backup guidance."),
            (application, self.guide_revision, "main"),
            (application, self.guide_revision, "e" * 40),
            (application, "Legacy-Import-and-Docker-Upgrade.md#back-up-a-complete-installation", "README.md"),
            (application, "#back-up-a-complete-installation", "#wrong-section"),
            (backup_guide, "## Back Up A Complete Installation", "## Different Section"),
            (account, f"{self.version}</b>", f"{self.baseline}</b>"),
            (account, "/blob/" + self.guide_revision + "/", "/blob/main/"),
            (account, "/blob/" + self.guide_revision + f"/docs/how-tos/features-and-instructions/{self.version}/Installation.md",
             "/blob/" + "e" * 40 + f"/docs/how-tos/features-and-instructions/{self.version}/Installation.md"),
            (settings, self.guide_revision, "e" * 40),
            (settings, "Installation.md", "Missing.md"),
            (account, "Installed Version", "Release Version"),
        ):
            with self.subTest(name=name, before=before):
                original = (self.root / name).read_text()
                self.change(name, before, after)
                with self.assertRaises(ReleasePreflightError):
                    check_release_files(self.root, self.version)
                self.write(name, original)
        # Do not allow an older standalone layout to bypass the modern check.
        self.write("inventory.html", f"Installed Version</span><strong>Caffoot Lite {self.version}</strong>")
        with self.assertRaisesRegex(ReleasePreflightError, "Missing modular My Account About"):
            check_release_files(self.root, self.version)

    def test_development_keeps_versions_pins_links_stacks_and_acceptance(self):
        self.prepare_development()
        faults = (('backend/sessions.py', f'APPLICATION_RELEASE = "{self.version}"', f'APPLICATION_RELEASE = "{self.baseline}"'),
                  ('interface/screens/my-account.html', self.guide_revision, 'main'),
                  ('interface/screens/settings.html', self.guide_revision, 'main'),
                  ('interface/application.js', (self.root / 'interface/application.js').read_text(), '// No backup guidance.'),
                  ('interface/application.js', self.guide_revision, 'main'),
                  ('interface/application.js', self.guide_revision, 'd' * 40),
                  ('interface/application.js', '#back-up-a-complete-installation', '#wrong-section'),
                  ('interface/screens/settings.html', self.guide_revision, 'd' * 40),
                  ('interface/screens/my-account.html', f'{self.version}</b>', f'{self.baseline}</b>'),
                  ('interface/screens/my-account.html', 'Installation.md', 'Missing.md'),
                  ('interface/screens/settings.html', 'Installation.md', 'Missing.md'),
                  ('inventory.html', '/interface/loader.js', '/obsolete.js'),
                  (f'portainer-{self.version}.yaml', '8443:8080', '9999:8080'),
                  (f'docs/historical/development-handovers/{self.baseline}.md', 'Release acceptance: complete', 'Release acceptance: pending'),
                  ('README.md', '](INSTALLATION.md)', '](missing.md)'))
        for name, before, after in faults:
            with self.subTest(name=name):
                original = (self.root / name).read_text()
                self.change(name, before, after)
                with self.assertRaises(ReleasePreflightError):
                    check_repository_files(self.root)
                (self.root / name).write_text(original)


def _screenshot_naming_errors(paths, version):
    """Find nonconforming image paths in the current version's screenshot folder."""
    release = version.removeprefix("v")
    separated = r"[.-]".join(map(re.escape, release.split(".")))
    release_number = re.compile(
        rf"(?<![a-z0-9])(?:v?{separated}|v{release.replace('.', '')}|"
        r"v[0-9]+(?:[.-][0-9]+){1,2}|v[0-9]{3,})(?![a-z0-9])",
        re.IGNORECASE,
    )
    development_label = re.compile(
        r"(?:^|-)(?:batch|phase|stage|milestone)-?[0-9]+[a-z]?(?:-|$)",
        re.IGNORECASE,
    )
    descriptive_name = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
    errors = []
    for path in sorted(paths):
        parts = (*path.parts[:-1], path.stem)
        if any(not descriptive_name.fullmatch(part) for part in parts) or path.suffix != path.suffix.lower():
            errors.append(f"{path}: use lowercase hyphen-separated names")
        if any(release_number.search(part) for part in parts):
            errors.append(f"{path}: omit redundant release numbers")
        if any(development_label.search(part) for part in parts):
            errors.append(f"{path}: use feature names rather than development batch or stage labels")
    return errors


def _maintained_path(path, version):
    """Keep published compatibility paths and historical evidence out of active checks."""
    parts = path.parts
    if parts[:2] in (("docs", "historical"), ("docs", "development-handovers"),
                     ("docs", "screenshots"), ("docs", "How To's")):
        return False
    for prefix in (("docs", "how-tos", "features-and-instructions"),
                   ("docs", "website-content"), ("website", "assets")):
        if parts[:len(prefix)] == prefix and len(parts) > len(prefix):
            release = parts[len(prefix)]
            if re.fullmatch(r"v\d+(?:\.\d+){1,2}", release) and release != version:
                return False
    return True


def _repository_path_findings(paths, version):
    """Check objective path conventions; report temporary-looking source names for review."""
    errors, review = [], []
    kebab = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
    temporary = re.compile(r"(?:^|[-_])(?:batch|phase|stage|milestone|temp|tmp)[-_]?\d+[a-z]?(?:[-_]|$)", re.I)
    for path in sorted(paths):
        if not _maintained_path(path, version):
            continue
        parts = path.parts
        for part in parts[:-1]:
            if part in (".github", "ISSUE_TEMPLATE") or re.fullmatch(r"v\d+(?:\.\d+){1,2}", part):
                continue
            if not kebab.fullmatch(part):
                errors.append(f"{path}: directory {part!r} must be lowercase and hyphen-separated")
            if temporary.search(part):
                errors.append(f"{path}: use a feature directory, not a temporary development label")
        if path.name in (".DS_Store", "Thumbs.db") or path.suffix.lower() in (".tmp", ".bak", ".orig", ".rej", ".swp", ".pyc") or any(p in ("__pycache__", "node_modules") for p in parts):
            errors.append(f"{path}: temporary or generated local file must not be tracked")
        if parts[0] not in ("backend", "interface", "scripts", "tests", "website", ".github"):
            continue
        if parts[:2] == (".github", "ISSUE_TEMPLATE"):
            continue  # Established GitHub issue template paths.
        suffix = path.suffix.lower()
        if suffix in (".py", ".html", ".css", ".js", ".cjs", ".yml", ".yaml") and path.suffix != suffix:
            errors.append(f"{path}: source extension must be lowercase")
        if suffix == ".py" and not re.fullmatch(r"[a-z][a-z0-9_]*", path.stem):
            errors.append(f"{path}: Python filenames must use snake_case")
        if suffix in (".html", ".css", ".js", ".cjs", ".yml", ".yaml") and not kebab.fullmatch(path.stem):
            errors.append(f"{path}: source filename must be lowercase and hyphen-separated")
        if temporary.search(path.stem):
            review.append(f"{path}: development-labelled source name; check compatibility before renaming")
    return errors, review


def _guide_image_findings(root, guides, screenshots):
    """Validate active inline image references; inventory unused and duplicate captures."""
    errors, review, referenced = [], [], set()
    images = {path.resolve() for path in screenshots.rglob("*")
              if path.is_file() and path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".bmp", ".tif", ".tiff"}}
    for guide in sorted(guides.rglob("*.md")):
        text = guide.read_text(encoding="utf-8")
        # The existing link checker covers local links and anchors. Treat
        # fenced examples as code, not displayed screenshots or prose.
        prose = re.sub(r"(?ms)^\s*[\x60~]{3,}[^\n]*\n.*?^\s*[\x60~]{3,}\s*$", "", text)
        for match in re.finditer(r"(?<!\\)!\[([^\]\n]*)\]\(([^)\n]+)\)", prose):
            alt, target = match.groups()
            line = prose.count("\n", 0, match.start()) + 1
            label = f"{guide.relative_to(root)}:{line}"
            if not alt.strip():
                errors.append(f"{label}: screenshot needs descriptive alt text")
            if re.match(r"[a-z]+:|/", target, re.I):
                review.append(f"{label}: external image; verify version and provenance")
                continue
            destination = (guide.parent / unquote(target.split("#", 1)[0])).resolve()
            if not destination.is_file():
                errors.append(f"{label}: missing image {target}")
            referenced.add(destination)
        # Keep ordinary links to historical captures valid as well.
        for target in re.findall(r"\]\(([^)\n]+)\)", prose):
            if not re.match(r"[a-z]+:|/", target, re.I):
                referenced.add((guide.parent / unquote(target.split("#", 1)[0])).resolve())
        for number, line in enumerate(prose.splitlines(), 1):
            if re.search(r"\b(?:prototype|temporary development|(?:batch|phase|stage|milestone)\s+\d+[a-z]?)\b", line, re.I):
                review.append(f"{guide.relative_to(root)}:{number}: development wording; distinguish current instructions from historical evidence")
    hashes = {}
    for image in sorted(images):
        digest = hashlib.sha256(image.read_bytes()).hexdigest()
        if digest in hashes:
            review.append(f"{image.relative_to(root)}: identical image to {hashes[digest].relative_to(root)}; verify references before removal")
        else:
            hashes[digest] = image
        if image not in referenced:
            review.append(f"{image.relative_to(root)}: no direct current guide reference; verify other consumers and historical provenance before removal")
    return errors, review


class RepositoryStandardsTests(unittest.TestCase):
    """Check objective parts of the existing standards, not writing quality."""

    def test_docker_effective_ignore_file_triggers_existing_checks(self):
        root = Path(__file__).resolve().parents[2]
        self.assertTrue((root / 'Dockerfile.dockerignore').is_file())
        workflow = (root / '.github/workflows/compose-lifecycle.yml').read_text()
        for trigger in ('push', 'pull_request'):
            with self.subTest(trigger=trigger):
                section = workflow.split('\n  ' + trigger + ':\n', 1)[1]
                paths = re.search(r'\n    paths:\n((?:      - [^\n]+\n)+)', section).group(1)
                self.assertIn('      - "Dockerfile.dockerignore"', paths.splitlines())

    def test_documentation_standards(self):
        root = Path(__file__).resolve().parents[2]
        documents = [root / name for name in ('README.md', 'CONTRIBUTING.md', 'AGENTS.md')]
        for directory in ('docs/standards', 'docs/technical-details', 'docs/development-guide'):
            documents.extend((root / directory).glob('*.md'))
        for document in documents:
            with self.subTest(document=document.relative_to(root)):
                text = document.read_text(encoding='utf-8')
                self.assertTrue(text.startswith('# '), 'Document needs a clear title')
                _check_publication_links(root, str(document.relative_to(root)), text)

        # Check the current release's screenshot tree, including unreferenced
        # images. Published older guide trees and historical evidence retain
        # their original names and links.
        version = _heading_version((root / "INSTALLATION.md").read_text(encoding="utf-8"),
                                   "INSTALLATION.md")
        screenshots = root / "docs/how-tos/features-and-instructions" / version / "screenshots"
        image_suffixes = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".bmp", ".tif", ".tiff"}
        paths = [path.relative_to(screenshots) for path in screenshots.rglob("*")
                 if path.is_file() and path.suffix.lower() in image_suffixes]

        # Exercise both accepted and rejected names so the rule cannot silently
        # stop detecting the original defects.
        for name in ("device-editor/network-interfaces-desktop-light.png",
                     "ipv6-honeypot.png", "10-gbit-ports.png", "snmp-v3.png"):
            with self.subTest(accepted=name):
                self.assertEqual(_screenshot_naming_errors([Path(name)], "v2.3.2"), [])
        for name in ("batch-1/network-interfaces.png", "phase-2a/device.png",
                     "milestone-01/device.png", "stage3/device.png",
                     "role-impact-v232-desktop-light.png", "recovery-v2.3.2.png",
                     "recovery-v2-3-2.png", "recovery-2-3-2.png",
                     "device-v2.3.1.png", "device-v231.png",
                     "Device Editor.png", "device_editor.png", "device.PNG"):
            with self.subTest(rejected=name):
                self.assertTrue(_screenshot_naming_errors([Path(name)], "v2.3.2"), name)
        self.assertTrue(_screenshot_naming_errors([Path("device-v241.png")], "v2.4.1"))
        errors = _screenshot_naming_errors(paths, version)
        self.assertFalse(errors, "Screenshot naming violations:\n" + "\n".join(errors))

        guides = screenshots.parent
        for guide in sorted(guides.rglob("*.md")):
            with self.subTest(guide=guide.relative_to(root)):
                _check_publication_links(root, str(guide.relative_to(root)), guide.read_text(encoding="utf-8"))
        errors, review = _guide_image_findings(root, guides, screenshots)
        for finding in review:
            print("REVIEW (not a pass):", finding)
        self.assertFalse(errors, "\n".join(errors))
        with tempfile.TemporaryDirectory() as folder:
            fixture = Path(folder)
            captures = fixture / "screenshots"
            captures.mkdir()
            (captures / "device.png").write_bytes(b"fixture")
            (fixture / "Devices.md").write_text("![Device editor](screenshots/device.png)\n", encoding="utf-8")
            self.assertEqual(_guide_image_findings(fixture, fixture, captures), ([], []))
            (fixture / "Devices.md").write_text("![](screenshots/device.png)\n![Missing](screenshots/missing.png)\n", encoding="utf-8")
            faults, _ = _guide_image_findings(fixture, fixture, captures)
            self.assertEqual(len(faults), 2)
            self.assertTrue(any("alt text" in fault for fault in faults))
            self.assertTrue(any("missing image" in fault for fault in faults))

    def test_coding_standards(self):
        root = Path(__file__).resolve().parents[2]
        version = _heading_version((root / "INSTALLATION.md").read_text(encoding="utf-8"), "INSTALLATION.md")
        tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")
        errors, review = _repository_path_findings([Path(name) for name in tracked if name], version)
        for finding in review:
            print("REVIEW (not a pass):", finding)
        self.assertFalse(errors, "\n".join(errors))
        good = ["backend/device_saves.py", "interface/screens/device-editor.html",
                "interface/styles/device-editor.css", "scripts/verify_release.py",
                ".github/workflows/release-documentation.yml",
                "docs/how-tos/features-and-instructions/v2.2/screenshots/batch-1/Old.png"]
        self.assertEqual(_repository_path_findings(list(map(Path, good)), "v2.3.2"), ([], []))
        bad = ["interface/Bad Folder/editor.js", "interface/screens/device_editor.html",
               "interface/styles/Device.css", "scripts/Bad.py",
               ".github/workflows/temp-2/check.yml", "website/editor.bak",
               "website/test_example.cjs", "interface/editor.JS"]
        for name in bad:
            with self.subTest(path=name):
                self.assertTrue(_repository_path_findings([Path(name)], "v2.3.2")[0])
        # Check maintained source and test filenames; preserve published legacy paths.
        for folder in ('docs/standards', 'docs/technical-details', 'docs/development-guide'):
            self.assertTrue((root / folder).is_dir(), folder)
        for group in (root / 'tests').iterdir():
            if group.is_dir() and not group.name.startswith('.') and group.name != '__pycache__':
                self.assertRegex(group.name, r'^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$')
                for file in group.glob('*.py'):
                    pattern = r'^[a-z][a-z0-9_]*\.py$' if group.name == 'fixtures' else r'^test_[a-z][a-z0-9_]*\.py$'
                    self.assertRegex(file.name, pattern)
                for file in group.glob('*.cjs'):
                    self.assertRegex(file.name, r'^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.cjs$')
        for file in (root / 'backend').glob('*.py'):
            self.assertRegex(file.name, r'^[a-z][a-z0-9_]*\.py$')
        for file in (root / 'interface').glob('*.js'):
            self.assertRegex(file.name, r'^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.js$')

    def test_application_section_selection(self):
        from select_test_groups import (APPLICATION_GROUPS, browser_matrix, native_test_files,
                                        requested_sections, select_test_groups)

        self.assertEqual(select_test_groups(' racks, devices, racks '), ['racks', 'devices'])
        self.assertEqual(select_test_groups('', release_verification=True), list(APPLICATION_GROUPS))
        self.assertEqual(select_test_groups('', release_verification=True, backend=True),
                         [group for group in APPLICATION_GROUPS if group != 'dashboard'] + ['release'])
        self.assertEqual(select_test_groups('release', backend=True), ['release'])
        self.assertEqual(select_test_groups('dashboard'), ['dashboard'])
        with self.assertRaises(ValueError):
            select_test_groups('dashboard', backend=True)
        for sections in ('', '  ', ',devices', 'racks,', 'racks,,devices', 'unknown', 'release'):
            with self.subTest(sections=sections), self.assertRaises(ValueError):
                select_test_groups(sections)
        message = 'Correct Device editing tests\n\nBrowser-Tests: devices, racks\nBackend-Tests: devices'
        self.assertEqual(select_test_groups(requested_sections(message)), ['devices', 'racks'])
        self.assertEqual(select_test_groups(requested_sections(message, backend=True), backend=True), ['devices'])
        for invalid in ('', 'Backend-Tests: devices', 'Browser-Tests: devices\nBrowser-Tests: racks'):
            with self.subTest(message=invalid), self.assertRaises(ValueError):
                requested_sections(invalid)
        with self.assertRaises(ValueError):
            select_test_groups(requested_sections('Browser-Tests: unknown'))
        self.assertEqual(native_test_files(['stock', 'racks', 'dashboard']),
                         ['racks/rack-tests.cjs', 'dashboard/dashboard-tests.cjs'])
        root = Path(__file__).resolve().parents[2]
        # Cross-check the release selection independently. Enumerating just
        # APPLICATION_GROUPS would also pass if a whole group went missing.
        tests = root / 'tests'
        browser_files = [path for path in tests.glob('*/*.cjs') if path.parent.name != 'fixtures']
        backend_files = list(tests.glob('*/test_*.py'))
        self.assertCountEqual(select_test_groups('', release_verification=True),
                              {path.parent.name for path in browser_files})
        self.assertCountEqual(select_test_groups('', release_verification=True, backend=True),
                              {path.parent.name for path in backend_files})
        exported = [path.relative_to(tests).as_posix() for path in browser_files
                    if 'module.exports.runNative' in path.read_text(encoding='utf-8')]
        self.assertCountEqual(native_test_files(APPLICATION_GROUPS), exported)
        # Compare with the files on disk, independently of the job names.
        self.assertEqual((len(APPLICATION_GROUPS), len(browser_files), len(exported)), (14, 36, 6))
        for groups in [list(APPLICATION_GROUPS), *([name] for name in APPLICATION_GROUPS),
                       select_test_groups('devices, authentication, import-and-recovery, devices')]:
            jobs = browser_matrix(groups)['include']
            names = [job['shard'] for job in jobs]
            self.assertCountEqual(names, groups + (['devices-other'] if 'devices' in groups else []))
            self.assertTrue(all(job['files'].strip() for job in jobs))
            self.assertCountEqual([file for job in jobs for file in job['files'].split()],
                                  [file.relative_to(tests).as_posix() for file in browser_files
                                   if file.parent.name in groups])
        main, others = browser_matrix(['devices'])['include']
        self.assertEqual(main, {'shard': 'devices', 'files': 'devices/devices-tests.cjs'})
        self.assertEqual(len(others['files'].split()), 6)
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / 'devices'
            folder.mkdir()
            for filename in (None, 'devices-tests.cjs', 'bad name.cjs'):
                if filename:
                    (folder / filename).touch()
                with self.assertRaises(ValueError):
                    browser_matrix(['devices'], Path(directory))
        for group in APPLICATION_GROUPS:
            self.assertTrue(list((root / 'tests' / group).glob('*.cjs')), group)
        for group in select_test_groups('', release_verification=True, backend=True):
            self.assertTrue(list((root / 'tests' / group).glob('test_*.py')), group)
        for file in native_test_files(APPLICATION_GROUPS):
            self.assertTrue((root / 'tests' / file).is_file(), file)

    def test_browser_workflow_results(self):
        """Exercise the final check without starting a release or any browsers."""
        from select_test_groups import APPLICATION_GROUPS, browser_matrix

        workflows = Path(__file__).resolve().parents[2] / '.github/workflows'
        workflow = (workflows / 'browser-compat.yml').read_text(encoding='utf-8')
        self.assertEqual(workflow.count('scripts/select_test_groups.py browser'), 1)
        self.assertIn('fail-fast: false\n      max-parallel: 4', workflow)
        self.assertIn('needs: [selection, chromium, native-select-engines, native-select-webkit]', workflow)
        self.assertIn('if: always() &&', workflow)
        caller = (workflows / 'publish-release.yml').read_text(encoding='utf-8')
        self.assertIn('uses: ./.github/workflows/browser-compat.yml\n    with:\n      release_verification: true', caller)
        self.assertIn('needs: [preflight, backend, browser, docker, documentation, history_scan]', caller)

        matrix = browser_matrix(APPLICATION_GROUPS)
        completed = {job['shard']: job['files'] for job in matrix['include']}
        for name in completed:
            self.assertIn(name + ': ${{ steps.tests.outputs.' + name + ' }}', workflow)
        results = {name: {'result': 'success'} for name in
                   ('selection', 'chromium', 'native-select-engines', 'native-select-webkit')}
        results['selection']['outputs'] = {'matrix': json.dumps(matrix)}
        results['chromium']['outputs'] = completed
        # Run the actual Python aggregation step with simulated Actions job results.
        script = textwrap.dedent(workflow.split('      - name: Check browser results')[1].split('run: |')[1])

        def check_result(passed):
            env = dict(os.environ, RESULTS=json.dumps(results), GITHUB_STEP_SUMMARY=os.devnull)
            result = subprocess.run([sys.executable, '-c', script], env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode == 0, passed, result.stderr)

        check_result(True)
        for job in results.values():
            for status in ('failure', 'skipped', 'cancelled'):
                job['result'] = status
                check_result(False)
            job['result'] = 'success'
        for value in ('', 'devices/devices-tests.cjs', None):
            if value is None:
                del completed['devices-other']
            else:
                completed['devices-other'] = value
            check_result(False)
        results['selection']['outputs']['matrix'] = '{"include": []}'
        results['chromium']['outputs'] = {}
        check_result(False)


if __name__ == "__main__":
    unittest.main()
