"""Isolated tests: local public trees and a fake GitHub release API only."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import BadZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'website'))

from promote_website_release import CANONICAL, NEXT, PREVIOUS, TAG, promote
from publish_website import UNBOUND_REVISION, WebsiteTarget, operate
from website_package import ROOT_FILES, extract_package, inventory, public_path, sha256, write_package


class Interrupted(BaseException):
    """An interruption that intentionally bypasses ordinary exception recovery."""


class LocalTarget(WebsiteTarget):
    def __init__(self, directory):
        self.path = directory
        self.rsync = [shutil.which('rsync') or '/usr/bin/rsync']
        self.fail = None

    def check_bind(self):
        if self.fail == 'permissions':
            raise PermissionError('Isolated permission fixture')

    def verify_worker(self):
        pass  # Docker is not connected to this isolated filesystem fixture.

    def transfer(self, staged, *, dry_run=False):
        if not dry_run and self.fail in {'copy', 'interrupt'}:
            error, self.fail = self.fail, None
            (self.path / 'index.html').write_text('partial copy')
            if error == 'interrupt':
                raise Interrupted()
            raise OSError('Isolated copy failure')
        super().transfer(staged, dry_run=dry_run)


class FakeGitHub:
    def __init__(self):
        self.release_info = {'id': 2, 'tag_name': TAG, 'prerelease': True, 'draft': True, 'immutable': False}
        self.records = {}
        self.data = {}
        self.next_id = 3
        self.fault = None
        self.current_app = 1
        self.log = []

    def latest(self):
        return self.current_app

    def release(self, revision):
        return dict(self.release_info)

    def assets(self, release):
        return [dict(asset) for asset in self.records.values()]

    def upload(self, release, path):
        file = path.read_bytes()
        ref = self.next_id
        self.next_id += 1
        asset = {'id': ref, 'name': NEXT, 'state': 'uploaded', 'size': len(file),
                 'digest': 'sha256:' + hashlib.sha256(file).hexdigest()}
        self.records[ref], self.data[ref] = asset, file
        self.log.append(('upload', ref))
        if self.fault == 'upload':
            self.fault = None
            raise OSError('Upload failed after staging')
        return dict(asset)

    def rename(self, asset, name):
        if name in {a['name'] for a in self.records.values()}:
            raise ValueError('Name already in use')
        self.records[asset['id']]['name'] = name
        self.log.append(('rename', asset['id'], name))
        if self.fault == name:
            self.fault = None
            raise Interrupted()

    def delete(self, asset):
        self.log.append(('delete', asset['id']))
        del self.records[asset['id']]

    def download(self, asset, destination, *, public=False):
        if public:
            assert not self.release_info['draft']
            assert self.records[asset['id']]['name'] == CANONICAL
            self.log.append(('public read-back', asset['id']))
            if self.fault == 'public read-back':
                self.fault = None
                destination.write_bytes(b'wrong bytes')
                return
        destination.write_bytes(self.data[asset['id']])

    def undraft(self, release):
        self.release_info['draft'] = False

    def canonical(self):
        asset, = [a for a in self.records.values() if a['name'] == CANONICAL]
        return self.data[asset['id']]


def make_site(directory, text):
    directory.mkdir(mode=0o755)
    (directory / 'assets').mkdir(mode=0o755)
    for name in ROOT_FILES | {'assets/privacy.js'}:
        path = directory / name
        path.write_text(text if name == 'index.html' else 'unchanged')
        path.chmod(0o644)
    directory.chmod(0o755)
    (directory / 'assets').chmod(0o755)


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.old_umask = os.umask(0o022)
        self.addCleanup(os.umask, self.old_umask)
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.a, self.b, self.c = [self.root / name for name in ('a.zip', 'b.zip', 'c.zip')]
        for text, destination in zip('abc', (self.a, self.b, self.c)):
            site = self.root / text
            make_site(site, text)
            write_package(site, destination, text * 40)

    def test_website_release_isolated_from_applications(self):
        api = FakeGitHub()
        with patch.dict(os.environ, {}, clear=True):
            for file, revision in ((self.a, 'a'), (self.b, 'b')):
                promote(api, file, revision * 40, self.root / 'read-back')
                self.assertEqual(api.canonical(), file.read_bytes())
                self.assertEqual(api.latest(), 1)
                self.assertEqual(list(api.records.values())[0]['name'], CANONICAL)
        self.assertTrue(api.release_info['prerelease'])
        old, = [entry[1] for entry in api.log if entry[0] == 'delete']
        self.assertLess(api.log.index(('public read-back', 4)), api.log.index(('delete', old)))

    def test_staged_upload_failure_keeps_old_package(self):
        api = FakeGitHub()
        promote(api, self.a, 'a' * 40, self.root / 'read-back')
        api.fault = 'upload'
        with self.assertRaises(OSError):
            promote(api, self.b, 'b' * 40, self.root / 'read-back')
        self.assertEqual(api.canonical(), self.a.read_bytes())
        promote(api, self.b, 'b' * 40, self.root / 'read-back')
        self.assertEqual(api.canonical(), self.b.read_bytes())

    def test_each_interrupted_rename_recovers(self):
        for interruption in (PREVIOUS, CANONICAL):
            with self.subTest(interruption=interruption):
                api = FakeGitHub()
                promote(api, self.a, 'a' * 40, self.root / 'read-back')
                api.fault = interruption
                with self.assertRaises(Interrupted):
                    promote(api, self.b, 'b' * 40, self.root / 'read-back')
                self.assertIn(self.a.read_bytes(), [api.data[i] for i in api.records])
                promote(api, self.c, 'c' * 40, self.root / 'read-back')
                self.assertEqual(api.canonical(), self.c.read_bytes())
                self.assertEqual(api.latest(), 1)
                self.assertEqual(len(api.records), 1)

    def test_bad_public_read_back_restores_old_asset(self):
        api = FakeGitHub()
        promote(api, self.a, 'a' * 40, self.root / 'read-back')
        api.fault = 'public read-back'
        with self.assertRaises(ValueError):
            promote(api, self.b, 'b' * 40, self.root / 'read-back')
        self.assertEqual(api.canonical(), self.a.read_bytes())

    def test_immutable_website_release_stops_before_upload(self):
        api = FakeGitHub()
        api.release_info['immutable'] = True
        with self.assertRaises(ValueError):
            promote(api, self.a, 'a' * 40, self.root / 'read-back')
        self.assertFalse(api.log)

    def test_archive_revision_allowlist_and_read_back(self):
        out = self.root / 'extracted'
        out.mkdir()
        self.assertEqual(extract_package(self.b, out, 'b' * 40)['files'], inventory(self.root / 'b'))
        with self.assertRaises(ValueError):
            extract_package(self.b, self.root / 'invalid', 'c' * 40)
        for name in ('../index.html', 'site/private.json', '/index.html', 'assets/.hidden'):
            self.assertFalse(public_path(name))

    def test_first_publication_backs_up_actual_live_tree_without_retained_zips(self):
        self.assertIsNotNone(shutil.which('rsync'), 'Isolated publication tests require rsync.')
        home, live = self.root / 'first-home', self.root / 'first-live'
        home.mkdir()
        make_site(live, 'already live before the publisher was installed')
        prior_only = live / 'assets/original-only.txt'
        prior_only.write_text('This file exists only on the live site.')
        prior_only.chmod(0o644)
        original_files = inventory(live, modes=True)
        self.assertEqual(list(home.rglob('*.zip')), [])

        operate(LocalTarget(live), home, acquire=lambda path: shutil.copyfile(self.a, path))

        current = home / 'Caffoot Live Website' / 'caffoot-website.zip'
        previous = home / 'Caffoot Website Backups' / 'caffoot-website-backup.zip'
        self.assertEqual(sha256(current), sha256(self.a))
        self.assertFalse(prior_only.exists())
        backup = self.root / 'verified-first-backup'
        self.assertEqual(extract_package(previous, backup, UNBOUND_REVISION)['files'], original_files)
        self.assertEqual((backup / 'assets/original-only.txt').read_text(), 'This file exists only on the live site.')
        self.assertEqual((backup / 'index.html').read_text(), 'already live before the publisher was installed')
        self.assertEqual(inventory(live, modes=True), inventory(self.root / 'a', modes=True))

    def test_post_copy_verification_requires_exact_modes_and_privacy_bytes(self):
        self.assertIsNotNone(shutil.which('rsync'), 'Isolated publication tests require rsync.')
        home, live = self.root / 'modes-home', self.root / 'modes-live'
        home.mkdir()
        make_site(live, 'original')
        candidate = self.root / 'a'
        # Only the downloaded ZIP is trusted. Source filesystem modes cannot
        # cause the live rsync to preserve private or executable modes.
        (candidate / 'assets').chmod(0o700)
        (candidate / 'assets/privacy.js').chmod(0o700)
        archive = self.root / 'source-permissions.zip'
        write_package(candidate, archive, 'a' * 40)
        target = LocalTarget(live)
        operate(target, home, acquire=lambda path: shutil.copyfile(archive, path))

        manifest = {'files': inventory(candidate)}
        self.assertEqual(live.stat().st_mode & 0o7777, 0o755)
        for path in live.rglob('*'):
            self.assertEqual(path.stat().st_mode & 0o7777, 0o755 if path.is_dir() else 0o644, path.name)
        self.assertEqual((live / 'assets/privacy.js').read_bytes(), (candidate / 'assets/privacy.js').read_bytes())
        for relative, bad_mode, good_mode, failure in (
            ('assets', 0o700, 0o755, 'directory permissions'),
            ('assets/privacy.js', 0o755, 0o644, 'file permissions'),
        ):
            with self.subTest(relative=relative):
                path = live / relative
                path.chmod(bad_mode)
                try:
                    with self.assertRaisesRegex(ValueError, failure):
                        target.verify(manifest)
                finally:
                    path.chmod(good_mode)
        original = live / 'assets/privacy.js'
        original.write_text('Changed after the copy, without a permissions change.')
        with self.assertRaisesRegex(ValueError, 'does not match the verified package'):
            target.verify(manifest)

    def test_local_publication_failures_and_rollback(self):
        self.assertIsNotNone(shutil.which('rsync'), 'Isolated publication tests require rsync.')
        home, live = self.root / 'home', self.root / 'live'
        home.mkdir()
        make_site(live, 'original')
        target = LocalTarget(live)
        current = home / 'Caffoot Live Website' / 'caffoot-website.zip'
        previous = home / 'Caffoot Website Backups' / 'caffoot-website-backup.zip'
        for source in (self.a, self.b):
            operate(target, home, acquire=lambda path: shutil.copyfile(source, path))
            self.assertEqual(sha256(current), sha256(source))
        before = (inventory(live), sha256(current), sha256(previous))

        def no_download(_):
            raise OSError('Isolated download failure')

        with self.assertRaises(OSError):
            operate(target, home, acquire=no_download)
        with self.assertRaises(BadZipFile):
            operate(target, home, acquire=lambda path: path.write_bytes(b'not a website archive'))
        self.assertEqual(before, (inventory(live), sha256(current), sha256(previous)))
        with patch('publish_website.write_package', side_effect=OSError('Isolated backup failure')):
            with self.assertRaises(OSError):
                operate(target, home, acquire=lambda path: shutil.copyfile(self.c, path))
        self.assertEqual(before, (inventory(live), sha256(current), sha256(previous)))
        for failure in ('permissions', 'copy'):
            target.fail = failure
            with self.assertRaises(OSError):
                operate(target, home, acquire=lambda path: shutil.copyfile(self.c, path))
            self.assertEqual(before, (inventory(live), sha256(current), sha256(previous)))
        verify = target.verify
        failure = [True]

        def fail_first_verification(manifest):
            if failure and failure.pop():
                raise ValueError('Isolated post-copy verification failure')
            return verify(manifest)

        with patch.object(target, 'verify', side_effect=fail_first_verification):
            with self.assertRaises(ValueError):
                operate(target, home, acquire=lambda path: shutil.copyfile(self.c, path))
        self.assertEqual(before, (inventory(live), sha256(current), sha256(previous)))
        target.fail = 'interrupt'
        with self.assertRaises(Interrupted):
            operate(target, home, acquire=lambda path: shutil.copyfile(self.c, path))
        operate(target, home, acquire=no_download)
        self.assertEqual(before, (inventory(live), sha256(current), sha256(previous)))
        operate(target, home, rollback=True, acquire=no_download)
        self.assertEqual((live / 'index.html').read_text(), 'a')
        self.assertEqual(sha256(previous), before[1])
        self.assertEqual(sha256(current), before[2])
        self.assertEqual(len(list(home.rglob('*.zip'))), 2)


    def test_same_shell_command_for_two_publications_and_local_rollback(self):
        repo_website = Path(__file__).resolve().parents[2] / 'website'
        home, live = self.root / 'operator', self.root / 'served'
        home.mkdir()
        make_site(live, 'initial site')
        launch = home / 'publish-website.sh'
        shutil.copy2(repo_website / launch.name, launch)
        installed = home / '.caffoot-website-tools'
        installed.mkdir()
        shutil.copy2(repo_website / 'website_package.py', installed)
        shutil.copy2(repo_website / 'publish_website.py', installed / 'publisher_impl.py')
        # Replace only external boundaries: Docker verification and the download.
        # The real shell, argparse, ZIP checks, journal, rsync and rollback all run.
        (installed / 'publish_website.py').write_text(
            "import os, shutil\n"
            "import publisher_impl as publisher\n"
            "class IsolatedTarget(publisher.WebsiteTarget):\n"
            "    def __init__(self, path, container, worker):\n"
            "        super().__init__(path, container, worker)\n"
            "        self.rsync = [shutil.which('rsync')]\n"
            "    def check_bind(self): pass\n"
            "    def verify_worker(self): pass\n"
            "original = publisher.operate\n"
            "publisher.WebsiteTarget = IsolatedTarget\n"
            "def mocked_download(path):\n"
            "    shutil.copyfile(os.environ['FIXTURE_RELEASE'], path)\n"
            "def run(target, home, rollback):\n"
            "    return original(target, home, rollback, mocked_download)\n"
            "publisher.operate = run\n"
            "publisher.main()\n"
        )
        plan = home / '.caffoot-website-target.json'
        plan.write_text(json.dumps({'public_directory': str(live), 'website_container': 'isolated-website',
                                    'website_worker': '101:101'}))
        plan.chmod(0o600)
        fixed = (sha256(plan), sha256(launch))
        env = dict(os.environ, HOME=str(home))
        original_files = None
        for revision in ('a', 'b'):
            fixture = self.root / revision
            script = f'/* Fixture wording revision {revision}; no collection. */\n'
            notice = f'<p>Privacy wording for fixture {revision}.</p>\n'
            (fixture / 'assets/privacy.js').write_text(script)
            (fixture / 'privacy').mkdir()
            (fixture / 'privacy/index.html').write_text(notice)
            source = self.root / f'{revision}-complete.zip'
            manifest = write_package(fixture, source, revision * 40)
            subprocess.run(['./publish-website.sh'], cwd=home, env=dict(env, FIXTURE_RELEASE=str(source)), check=True)
            self.assertEqual(sha256(home / 'Caffoot Live Website' / 'caffoot-website.zip'), sha256(source))
            self.assertEqual(fixed, (sha256(plan), sha256(launch)))
            self.assertEqual(inventory(live, modes=True), manifest['files'])
            self.assertEqual((live / 'assets/privacy.js').read_text(), script)
            self.assertEqual((live / 'privacy/index.html').read_text(), notice)
            if revision == 'a':
                original_files = manifest['files']
        subprocess.run(['./publish-website.sh', '--rollback'], cwd=home, env=env, check=True)
        self.assertEqual((live / 'index.html').read_text(), 'a')
        self.assertEqual(inventory(live, modes=True), original_files)
        self.assertEqual((live / 'privacy/index.html').read_text(), '<p>Privacy wording for fixture a.</p>\n')
