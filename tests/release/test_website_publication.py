"""Isolated tests: local public trees and a fake GitHub release API only."""
from contextlib import redirect_stdout
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import BadZipFile, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'website'))

from promote_website_release import (
    CANONICAL, NEXT, PREVIOUS, TAG, URL, GitHub, check_ready, main, promote, recover, verified,
)
from publish_website import DOWNLOAD, RELEASE, UNBOUND_REVISION, WebsiteTarget, download, operate
from website_package import ROOT_FILES, extract_package, inventory, public_path, sha256, website_release_title, write_package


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
        self.release_info['name'] = 'Caffoot Lite Website Package'
        self.records = {}
        self.data = {}
        self.next_id = 3
        self.fault = None
        self.current_app = 1
        self.log = []
        self.public_responses = {}

    def latest(self):
        return self.current_app

    def find_release(self):
        return dict(self.release_info)

    def release(self, revision):
        return self.find_release()

    def title(self, release):
        return self.release_info['name']

    def set_title(self, release, title):
        self.release_info['name'] = title
        self.log.append(('title', title))
        if self.fault in {'title', 'title error'}:
            error, self.fault = self.fault, None
            if error == 'title':
                raise Interrupted()
            raise OSError('Simulated lost title update response')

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

    def download(self, asset, destination, *, public=False, timeout=None):
        returned = self.data[asset['id']]
        if public:
            assert not self.release_info['draft']
            assert self.records[asset['id']]['name'] == CANONICAL
            self.log.append(('public read-back', asset['id']))
            responses = self.public_responses.get(asset['id'])
            if responses:
                returned = responses.pop(0)
            if self.fault == ('public read-back', asset['id']):
                self.fault = None
                returned = b'wrong bytes'
        elif (self.fault == ('authenticated canonical', asset['id'])
              and self.records[asset['id']]['name'] == CANONICAL):
            self.fault = None
            returned = b'wrong bytes'
        destination.write_bytes(returned)
        return {'status': 200, 'curl': 0, 'responses': []} if public else None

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

    def test_bad_authenticated_canonical_read_back_restores_old_asset(self):
        api = FakeGitHub()
        promote(api, self.a, 'a' * 40, self.root / 'read-back')
        api.fault = ('authenticated canonical', api.next_id)
        with self.assertRaises(ValueError):
            promote(api, self.b, 'b' * 40, self.root / 'read-back')
        self.assertEqual(api.canonical(), self.a.read_bytes())

    def versioned(self, name, text, version):
        package = self.root / name
        write_package(self.root / text, package, text * 40, website_version=version)
        return package

    def test_versioned_promotion_recovers_title_and_asset_together(self):
        versioned = self.versioned('versioned-b.zip', 'b', 'v1.0.0')
        later = self.versioned('versioned-c.zip', 'c', 'v1.0.1')
        scratch = self.root / 'read-back'
        for interruption in (PREVIOUS, 'title', CANONICAL):
            with self.subTest(interruption=interruption):
                api = FakeGitHub()
                promote(api, self.a, 'a' * 40, scratch)
                api.fault = interruption
                with self.assertRaises(Interrupted):
                    promote(api, versioned, 'b' * 40, scratch, approved_version='v1.0.0')
                canonical = [a for a in api.records.values() if a['name'] == CANONICAL]
                if canonical:
                    self.assertEqual(api.title(None), 'Caffoot Lite Website Package v1.0.0')
                    self.assertEqual(api.canonical(), versioned.read_bytes())
                self.assertIn(self.a.read_bytes(), api.data.values())
                promote(api, later, 'c' * 40, scratch, approved_version='v1.0.1')
                self.assertEqual(api.title(None), 'Caffoot Lite Website Package v1.0.1')
                self.assertEqual(api.canonical(), later.read_bytes())
                self.assertEqual(len(api.records), 1)
                self.assertEqual(api.latest(), 1)
                log = list(api.log)
                promote(api, later, 'c' * 40, scratch, approved_version='v1.0.1')
                self.assertFalse(any(event[0] in {'title', 'upload', 'delete'} for event in api.log[len(log):]))

    def test_failed_versioned_promotion_restores_existing_title_and_zip(self):
        scratch = self.root / 'read-back'
        older = self.versioned('older.zip', 'a', 'v1.0.0')
        newer = self.versioned('newer.zip', 'b', 'v1.0.1')
        for fault in ('title error', 'authenticated canonical'):
            with self.subTest(fault=fault):
                api = FakeGitHub()
                promote(api, older, 'a' * 40, scratch)
                api.fault = (fault, api.next_id) if fault == 'authenticated canonical' else fault
                with self.assertRaises((OSError, ValueError)):
                    promote(api, newer, 'b' * 40, scratch)
                self.assertEqual(api.title(None), 'Caffoot Lite Website Package v1.0.0')
                self.assertEqual(api.canonical(), older.read_bytes())
                self.assertEqual(api.latest(), 1)
        api = FakeGitHub()
        with self.assertRaisesRegex(ValueError, 'approved website version'):
            promote(api, newer, 'b' * 40, scratch, approved_version='v1.0.0')
        self.assertFalse(api.log)

    def assert_release_state(self, api, packages, title):
        self.assertEqual(api.title(None), title)
        self.assertEqual({asset['name']: api.data[asset['id']] for asset in api.records.values()},
                         {name: path.read_bytes() for name, path in packages.items()})
        self.assertEqual(api.latest(), 1)

    def test_interruption_before_and_after_forward_transitions(self):
        scratch = self.root / 'read-back'
        older = self.versioned('forward-older.zip', 'a', 'v1.0.0')
        newer = self.versioned('forward-newer.zip', 'b', 'v1.0.1')
        old_title = 'Caffoot Lite Website Package v1.0.0'
        new_title = 'Caffoot Lite Website Package v1.0.1'
        states = [
            ('rename', PREVIOUS, {CANONICAL: older, NEXT: newer}, old_title,
             {PREVIOUS: older, NEXT: newer}, old_title),
            ('set_title', new_title, {PREVIOUS: older, NEXT: newer}, old_title,
             {PREVIOUS: older, NEXT: newer}, new_title),
            ('rename', CANONICAL, {PREVIOUS: older, NEXT: newer}, new_title,
             {PREVIOUS: older, CANONICAL: newer}, new_title),
            ('download', 'public', {PREVIOUS: older, CANONICAL: newer}, new_title,
             {PREVIOUS: older, CANONICAL: newer}, new_title),
        ]
        for method, target, before, title_before, after, title_after in states:
            for timing in ('before', 'after'):
                with self.subTest(method=method, target=target, timing=timing):
                    api = FakeGitHub()
                    promote(api, older, 'a' * 40, scratch)
                    old_id = next(iter(api.records))
                    original = getattr(api, method)

                    def interrupt(*args, **kwargs):
                        if method == 'download':
                            matches = kwargs.get('public') and args[0]['id'] != old_id
                        else:
                            matches = args[1] == target
                        if matches:
                            if timing == 'after':
                                original(*args, **kwargs)
                            raise Interrupted()
                        return original(*args, **kwargs)

                    with patch.object(api, method, side_effect=interrupt), self.assertRaises(Interrupted):
                        promote(api, newer, 'b' * 40, scratch)
                    packages, title = (before, title_before) if timing == 'before' else (after, title_after)
                    self.assert_release_state(api, packages, title)
                    self.assertIn(old_id, api.records)

                    checkpoint = len(api.log)
                    promote(api, newer, 'b' * 40, scratch)
                    self.assert_release_state(api, {CANONICAL: newer}, new_title)
                    new_id = next(iter(api.records))
                    self.assertLess(api.log.index(('public read-back', new_id), checkpoint),
                                    api.log.index(('delete', old_id), checkpoint))

    def test_interrupted_restoration_preserves_previous_zip_and_title(self):
        scratch = self.root / 'read-back'
        older = self.versioned('restored-older.zip', 'a', 'v1.0.0')
        newer = self.versioned('rejected-newer.zip', 'b', 'v1.0.1')
        old_title = 'Caffoot Lite Website Package v1.0.0'
        new_title = 'Caffoot Lite Website Package v1.0.1'
        for from_retry in (False, True):
            for step in (NEXT, 'title', CANONICAL, 'verification'):
                with self.subTest(from_retry=from_retry, step=step):
                    api = FakeGitHub()
                    promote(api, older, 'a' * 40, scratch)
                    old_id = next(iter(api.records))
                    candidate_id = api.next_id
                    if from_retry:
                        api.fault = CANONICAL
                        with self.assertRaises(Interrupted):
                            promote(api, newer, 'b' * 40, scratch)
                    api.fault = ('authenticated canonical', candidate_id)
                    rename, set_title, download_asset = api.rename, api.set_title, api.download

                    def interrupted_rename(asset, name):
                        rename(asset, name)
                        if name == step and (name == NEXT or asset['id'] == old_id):
                            raise Interrupted()

                    def interrupted_title(release, title):
                        set_title(release, title)
                        if step == 'title' and title == old_title:
                            raise Interrupted()

                    def interrupted_verification(asset, destination, *, public=False, timeout=None):
                        result = download_asset(asset, destination, public=public, timeout=timeout)
                        if (step == 'verification' and not public and asset['id'] == old_id
                                and api.records.get(candidate_id, {}).get('name') == NEXT):
                            raise Interrupted()
                        return result

                    release = api.release(None)
                    with (patch.object(api, 'rename', side_effect=interrupted_rename),
                          patch.object(api, 'set_title', side_effect=interrupted_title),
                          patch.object(api, 'download', side_effect=interrupted_verification),
                          self.assertRaises(Interrupted)):
                        if from_retry:
                            recover(api, release, scratch, 1)
                        else:
                            promote(api, newer, 'b' * 40, scratch)
                    old_name = CANONICAL if step in (CANONICAL, 'verification') else PREVIOUS
                    title = new_title if step == NEXT else old_title
                    self.assert_release_state(api, {old_name: older, NEXT: newer}, title)
                    self.assertIn(old_id, api.records)
                    recover(api, release, scratch, 1)
                    self.assert_release_state(api, {CANONICAL: older}, old_title)
                    self.assertIn(old_id, api.records)

    def test_recovery_does_not_retire_prior_package_on_draft_or_title_mismatch(self):
        scratch = self.root / 'read-back'
        older = self.versioned('prior.zip', 'a', 'v1.0.0')
        newer = self.versioned('unverified.zip', 'b', 'v1.0.1')
        old_title = 'Caffoot Lite Website Package v1.0.0'
        for state in ('draft', 'mismatched title'):
            with self.subTest(state=state):
                api = FakeGitHub()
                promote(api, older, 'a' * 40, scratch)
                old_id = next(iter(api.records))
                api.fault = CANONICAL
                with self.assertRaises(Interrupted):
                    promote(api, newer, 'b' * 40, scratch)
                if state == 'draft':
                    api.release_info['draft'] = True
                else:
                    api.release_info['name'] = old_title
                recover(api, api.release(None), scratch, 1)
                self.assert_release_state(api, {CANONICAL: older}, old_title)
                self.assertIn(old_id, api.records)
                self.assertNotIn(('delete', old_id), api.log)

    def test_failed_restoration_read_back_does_not_clean_up_staging(self):
        scratch = self.root / 'read-back'
        older = self.versioned('unconfirmed-restore.zip', 'a', 'v1.0.0')
        newer = self.versioned('staged-replacement.zip', 'b', 'v1.0.1')
        old_title = 'Caffoot Lite Website Package v1.0.0'
        api = FakeGitHub()
        promote(api, older, 'a' * 40, scratch)
        old_id = next(iter(api.records))
        api.fault = 'title'
        with self.assertRaises(Interrupted):
            promote(api, newer, 'b' * 40, scratch)
        api.fault = ('public read-back', old_id)
        with self.assertRaisesRegex(ValueError, 'read-back does not match'):
            recover(api, api.release(None), scratch, 1)
        self.assert_release_state(api, {CANONICAL: older, NEXT: newer}, old_title)
        recover(api, api.release(None), scratch, 1)
        self.assert_release_state(api, {CANONICAL: older}, old_title)

    def test_public_read_back_retries_only_the_verified_outgoing_zip(self):
        scratch = self.root / 'read-back'
        newer = self.versioned('retry-new.zip', 'b', 'v1.0.0')
        older_versioned = self.versioned('retry-versioned-old.zip', 'a', 'v0.9.0')
        for older in (self.a, older_versioned):
            for case in ('transient', 'persistent', 'unknown', 'truncated'):
                with self.subTest(older=older.name, case=case):
                    api = FakeGitHub()
                    promote(api, older, 'a' * 40, scratch)
                    old_id = next(iter(api.records))
                    candidate_id = api.next_id
                    outgoing = older.read_bytes()
                    responses = {'transient': [outgoing], 'persistent': [outgoing] * 4,
                                 'unknown': [self.c.read_bytes()], 'truncated': [outgoing[:-1]]}
                    api.public_responses[candidate_id] = responses[case]
                    with patch('promote_website_release.time.sleep') as sleep:
                        if case == 'transient':
                            promote(api, newer, 'b' * 40, scratch)
                            self.assertEqual(api.canonical(), newer.read_bytes())
                            self.assertEqual(api.title(None), 'Caffoot Lite Website Package v1.0.0')
                            self.assertEqual(api.log.count(('public read-back', candidate_id)), 2)
                            self.assertLess(max(i for i, event in enumerate(api.log)
                                                if event == ('public read-back', candidate_id)),
                                            api.log.index(('delete', old_id)))
                            sleep.assert_called_once_with(2)
                        else:
                            if case == 'persistent':
                                self.assertFalse(promote(api, newer, 'b' * 40, scratch))
                            else:
                                with self.assertRaisesRegex(ValueError, 'does not match'):
                                    promote(api, newer, 'b' * 40, scratch)
                            self.assert_release_state(api, {PREVIOUS: older, CANONICAL: newer},
                                                      'Caffoot Lite Website Package v1.0.0')
                            self.assertNotIn(('delete', old_id), api.log)
                            self.assertEqual(api.log.count(('public read-back', candidate_id)),
                                             4 if case == 'persistent' else 1)
                            self.assertEqual([call.args[0] for call in sleep.call_args_list],
                                             [2, 4, 8] if case == 'persistent' else [])

    def test_delayed_restoration_can_resume_without_losing_the_verified_old_zip(self):
        scratch = self.root / 'read-back'
        newer = self.versioned('restore-delay.zip', 'b', 'v1.0.0')
        older = self.versioned('restore-delay-old.zip', 'a', 'v0.9.0')
        for interrupt in (False, True):
            with self.subTest(interrupt=interrupt):
                api = FakeGitHub()
                promote(api, older, 'a' * 40, scratch)
                old_id = next(iter(api.records))
                api.fault = ('authenticated canonical', api.next_id)
                original = api.download

                def stale_on_restoration(asset, path, *, public=False, timeout=None):
                    if public and asset['id'] == old_id:
                        staged = any(record['name'] == NEXT for record in api.records.values())
                        if staged:
                            api.public_responses.setdefault(old_id, [newer.read_bytes()])
                    return original(asset, path, public=public, timeout=timeout)

                error = Interrupted() if interrupt else None
                with (patch.object(api, 'download', side_effect=stale_on_restoration),
                      patch('promote_website_release.time.sleep', side_effect=error) as sleep,
                      self.assertRaises(Interrupted if interrupt else ValueError)):
                    promote(api, newer, 'b' * 40, scratch)
                sleep.assert_called_once_with(2)
                self.assert_release_state(api, {CANONICAL: older, NEXT: newer},
                                          'Caffoot Lite Website Package v0.9.0')
                if interrupt:
                    api.public_responses[old_id] = [newer.read_bytes()]
                with patch('promote_website_release.time.sleep') as retry_sleep:
                    recover(api, api.release(None), scratch, 1)
                self.assertEqual(retry_sleep.call_count, int(interrupt))
                self.assert_release_state(api, {CANONICAL: older}, 'Caffoot Lite Website Package v0.9.0')
                self.assertIn(old_id, api.records)

    def test_pending_publication_blocks_another_and_rechecks_without_writes(self):
        scratch = self.root / 'read-back'
        newer = self.versioned('pending-b.zip', 'b', 'v1.0.0')
        later = self.versioned('pending-c.zip', 'c', 'v1.0.1')
        for interrupted in (False, True):
            with self.subTest(interrupted=interrupted):
                api = FakeGitHub()
                promote(api, self.a, 'a' * 40, scratch)
                prior_id = next(iter(api.records))
                candidate_id = api.next_id
                stale = self.a.read_bytes()
                api.public_responses[candidate_id] = [stale] * 20
                with patch('promote_website_release.time.sleep'):
                    if interrupted:
                        api.fault = CANONICAL
                        with self.assertRaises(Interrupted):
                            promote(api, newer, 'b' * 40, scratch)
                    else:
                        self.assertFalse(promote(api, newer, 'b' * 40, scratch))
                    checkpoint = len(api.log)
                    self.assertFalse(promote(api, newer, 'b' * 40, scratch))
                    with self.assertRaisesRegex(ValueError, 'Existing website download is pending'):
                        promote(api, later, 'c' * 40, scratch)
                    expected = dict(asset_id=candidate_id, expected=sha256(newer),
                                    revision='b' * 40, version='v1.0.0')
                    with patch.object(api, 'release', side_effect=AssertionError('Read-only mode attempted a write')):
                        self.assertFalse(check_ready(api, scratch, **expected))
                        api.public_responses[candidate_id] = []
                        self.assertTrue(check_ready(api, scratch, **expected))
                        self.assertTrue(check_ready(api, scratch, **expected))
                    self.assert_release_state(api, {PREVIOUS: self.a, CANONICAL: newer},
                                              'Caffoot Lite Website Package v1.0.0')
                    self.assertTrue(all(entry[0] == 'public read-back' for entry in api.log[checkpoint:]))
                    self.assertTrue(promote(api, later, 'c' * 40, scratch))
                self.assert_release_state(api, {CANONICAL: later}, 'Caffoot Lite Website Package v1.0.1')
                self.assertLess(api.log.index(('public read-back', candidate_id), checkpoint),
                                api.log.index(('delete', prior_id)))

    def test_readiness_checks_exact_identity_and_refuses_ambiguous_state(self):
        api = FakeGitHub()
        scratch = self.root / 'read-back'
        newer = self.versioned('exact-b.zip', 'b', 'v1.0.0')
        promote(api, self.a, 'a' * 40, scratch)
        candidate_id = api.next_id
        api.fault = CANONICAL
        with self.assertRaises(Interrupted):
            promote(api, newer, 'b' * 40, scratch)
        expected = dict(asset_id=candidate_id, expected=sha256(newer),
                        revision='b' * 40, version='v1.0.0')
        checkpoint = len(api.log)
        for wrong in ({'asset_id': 100}, {'expected': sha256(self.a)}, {'revision': 'a' * 40},
                      {'version': 'v1.0.1'}):
            with self.subTest(wrong=wrong), self.assertRaises(ValueError):
                check_ready(api, scratch, **dict(expected, **wrong))
        self.assertEqual(api.log[checkpoint:], [])
        api.upload(api.release(None), self.c)
        checkpoint = len(api.log)
        for operation in (lambda: check_ready(api, scratch, **expected),
                          lambda: recover(api, api.release(None), scratch, 1)):
            with self.assertRaisesRegex(ValueError, '[Aa]mbiguous|unambiguous'):
                operation()
        self.assertEqual(api.log[checkpoint:], [])
        self.assert_release_state(api, {PREVIOUS: self.a, CANONICAL: newer, NEXT: self.c},
                                  'Caffoot Lite Website Package v1.0.0')

    def test_readiness_command_does_not_require_or_use_publication_authority(self):
        api = FakeGitHub()
        scratch = self.root / 'read-back'
        newer = self.versioned('ready-cli.zip', 'b', 'v1.0.0')
        promote(api, self.a, 'a' * 40, scratch)
        candidate_id = api.next_id
        api.fault = CANONICAL
        with self.assertRaises(Interrupted):
            promote(api, newer, 'b' * 40, scratch)
        argv = ['promote_website_release.py', 'b' * 40, '--check-ready',
                str(candidate_id), sha256(newer), 'v1.0.0']
        checkpoint = len(api.log)
        api.public_responses[candidate_id] = [self.a.read_bytes()] * 4
        with (patch.dict(os.environ, {}, clear=True), patch.object(sys, 'argv', argv),
              patch('promote_website_release.GitHub', return_value=api),
              patch('promote_website_release.time.sleep'),
              patch.object(api, 'release', side_effect=AssertionError('Read-only command attempted a write'))):
            self.assertEqual(main(), 2)
            self.assertEqual(main(), 0)
        self.assertTrue(all(entry[0] == 'public read-back' for entry in api.log[checkpoint:]))
        self.assert_release_state(api, {PREVIOUS: self.a, CANONICAL: newer},
                                  'Caffoot Lite Website Package v1.0.0')

    def test_public_transport_failure_keeps_authenticated_publication_and_backup(self):
        api = FakeGitHub()
        scratch = self.root / 'read-back'
        newer = self.versioned('transport-b.zip', 'b', 'v1.0.0')
        promote(api, self.a, 'a' * 40, scratch)
        candidate_id = api.next_id
        download_asset = api.download

        def unavailable(asset, path, *, public=False, timeout=None):
            if public and asset['id'] == candidate_id:
                api.log.append(('public read-back', candidate_id))
                return {'status': 503, 'curl': 22, 'responses': []}
            return download_asset(asset, path, public=public, timeout=timeout)

        with patch.object(api, 'download', side_effect=unavailable):
            with self.assertRaisesRegex(ValueError, 'Anonymous website asset download failed'):
                promote(api, newer, 'b' * 40, scratch)
            checkpoint = len(api.log)
            with self.assertRaisesRegex(ValueError, 'Anonymous website asset download failed'):
                promote(api, self.c, 'c' * 40, scratch)
            self.assertEqual(api.log[checkpoint:], [('public read-back', candidate_id)])
        self.assert_release_state(api, {PREVIOUS: self.a, CANONICAL: newer},
                                  'Caffoot Lite Website Package v1.0.0')

    def test_retry_deadline_stops_before_waiting_when_no_time_remains(self):
        api = FakeGitHub()
        scratch = self.root / 'read-back'
        candidate = api.upload(api.release(None), self.b)
        api.rename(candidate, CANONICAL)
        api.undraft(api.release(None))
        api.public_responses[candidate['id']] = [self.a.read_bytes()]
        with (patch('promote_website_release.time.monotonic', side_effect=(0, 0, 119)),
              patch('promote_website_release.time.sleep') as sleep,
              self.assertRaisesRegex(ValueError, 'retry limit')):
            verified(api, candidate, scratch, public=True,
                     outgoing=('sha256:' + sha256(self.a), self.a.stat().st_size))
        sleep.assert_not_called()
        self.assertEqual(api.log.count(('public read-back', candidate['id'])), 1)

    def test_transport_error_does_not_retry_even_with_known_outgoing_bytes(self):
        api = FakeGitHub()
        scratch = self.root / 'read-back'
        candidate = api.upload(api.release(None), self.b)
        outgoing = ('sha256:' + sha256(self.a), self.a.stat().st_size)
        for status, curl_result in ((404, 22), (200, 18), (None, 'timeout')):
            with self.subTest(status=status, curl_result=curl_result):
                def fail(asset, path, **options):
                    shutil.copyfile(self.a, path)
                    return {'status': status, 'curl': curl_result, 'responses': []}
                with (patch.object(api, 'download', side_effect=fail) as download_attempt,
                      patch('promote_website_release.time.sleep') as sleep,
                      self.assertRaisesRegex(ValueError, 'download failed')):
                    verified(api, candidate, scratch, public=True, outgoing=outgoing)
                download_attempt.assert_called_once()
                sleep.assert_not_called()

    def test_interrupted_promotion_retries_verified_previous_bytes_before_cleanup(self):
        api = FakeGitHub()
        scratch = self.root / 'read-back'
        newer = self.versioned('restart-newer.zip', 'b', 'v1.0.0')
        promote(api, self.a, 'a' * 40, scratch)
        old_id = next(iter(api.records))
        candidate_id = api.next_id
        api.fault = CANONICAL
        with self.assertRaises(Interrupted):
            promote(api, newer, 'b' * 40, scratch)
        api.public_responses[candidate_id] = [self.a.read_bytes()]
        with patch('promote_website_release.time.sleep') as sleep:
            recover(api, api.release(None), scratch, 1)
        sleep.assert_called_once_with(2)
        self.assert_release_state(api, {CANONICAL: newer}, 'Caffoot Lite Website Package v1.0.0')
        self.assertLess(max(i for i, event in enumerate(api.log) if event == ('public read-back', candidate_id)),
                        api.log.index(('delete', old_id)))

    def test_anonymous_diagnostics_allow_only_safe_fields(self):
        def curl(command, **options):
            self.assertEqual(command[-1], URL)
            self.assertEqual(command[:2], ['curl', '-q'])
            self.assertNotIn('--header', command)
            self.assertEqual(options['timeout'], float(command[command.index('--max-time') + 1]))
            Path(command[command.index('--dump-header') + 1]).write_text(
                'HTTP/2 302\nLocation: https://release-assets.githubusercontent.com/a?sig=fixture-secret\n'
                'Set-Cookie: fixture-secret\nCache-Control: no-cache\n\n'
                'HTTP/2 200\nAge: 3\nX-Cache: HIT, MISS, fixture-secret\n'
                'Authorization: fixture-secret\n')
            shutil.copyfile(self.b, command[command.index('--output') + 1])
            return subprocess.CompletedProcess(command, 0)

        scratch = self.root / 'read-back'
        asset = {'id': 7, 'digest': 'sha256:' + sha256(self.b), 'size': self.b.stat().st_size, 'state': 'uploaded'}
        captured = io.StringIO()
        with redirect_stdout(captured), patch('promote_website_release.subprocess.run', side_effect=curl):
            verified(GitHub(), asset, scratch, public=True)
        self.assertNotIn('fixture-secret', captured.getvalue())
        diagnostic = json.loads(captured.getvalue())
        self.assertEqual(diagnostic['sha256'], asset['digest'])
        self.assertEqual(diagnostic['size'], asset['size'])
        self.assertEqual(diagnostic['status'], 200)
        self.assertEqual(diagnostic['responses'], [
            {'status': 302, 'redirect_host': 'release-assets.githubusercontent.com', 'cache-control': ['no-cache']},
            {'status': 200, 'age': 3, 'x-cache': ['hit', 'miss']},
        ])

    def test_downloader_checks_format_two_title_without_rejecting_legacy(self):
        modern = self.versioned('modern.zip', 'b', 'v1.0.0')
        destination = self.root / 'downloaded.zip'

        def fetch(url, path, limit):
            if url == RELEASE:
                path.write_text(json.dumps({
                    'name': title, 'tag_name': TAG, 'draft': False, 'prerelease': True,
                    'assets': [{'name': CANONICAL, 'id': 4, 'state': 'uploaded',
                                'browser_download_url': DOWNLOAD, 'size': package.stat().st_size,
                                'digest': 'sha256:' + sha256(package)}],
                }))
            else:
                self.assertEqual(url, DOWNLOAD)
                shutil.copyfile(package, path)

        with patch('publish_website.fetch', side_effect=fetch):
            for package, title in ((self.a, 'Caffoot Lite Website Package'),
                                   (modern, 'Caffoot Lite Website Package v1.0.0')):
                download(destination)
                self.assertEqual(sha256(destination), sha256(package))
            title = 'Caffoot Lite Website Package v1.0.1'
            with self.assertRaisesRegex(ValueError, 'title does not match'):
                download(destination)

    def test_manifest_formats_are_strict(self):
        modern = self.versioned('versioned.zip', 'b', 'v1.0.0')
        out = self.root / 'modern'
        out.mkdir()
        record = extract_package(modern, out, 'b' * 40)
        self.assertEqual(record['format'], 2)
        self.assertEqual(website_release_title(record), 'Caffoot Lite Website Package v1.0.0')
        cases = ({'format': True}, {'format': 3}, {'format': 1}, {'format': 2, 'website_version': None},
                 {'website_version': 'v01.0.0'}, {'website_version': 'v1.0.0-beta'},
                 {'revision': UNBOUND_REVISION}, {'unexpected': 0})
        for i, mutation in enumerate(cases):
            with self.subTest(mutation=mutation):
                broken = self.root / f'bad-{i}.zip'
                with ZipFile(modern) as original, ZipFile(broken, 'w') as candidate:
                    for entry in original.infolist():
                        data = json.dumps(dict(record, **mutation)) if entry.filename == 'manifest.json' else original.read(entry)
                        candidate.writestr(entry, data)
                with self.assertRaises(ValueError):
                    extract_package(broken, self.root / 'not-extracted')
                self.assertFalse((self.root / 'not-extracted').exists())

    def test_versioned_backups_preserve_binding_and_rollback_to_legacy(self):
        home, live = self.root / 'version-home', self.root / 'version-live'
        home.mkdir()
        make_site(live, 'original')
        target = LocalTarget(live)
        current = home / 'Caffoot Live Website' / 'caffoot-website.zip'
        previous = home / 'Caffoot Website Backups' / 'caffoot-website-backup.zip'
        older = self.versioned('version-one.zip', 'b', 'v1.0.0')
        newer = self.versioned('version-two.zip', 'c', 'v1.0.1')
        for package in (self.a, older):
            operate(target, home, acquire=lambda path: shutil.copyfile(package, path))
        operate(target, home, rollback=True)
        self.assertEqual(sha256(current), sha256(self.a))
        operate(target, home, acquire=lambda path: shutil.copyfile(older, path))
        operate(target, home, acquire=lambda path: shutil.copyfile(newer, path))
        expected = self.root / 'versioned-backup'
        expected.mkdir()
        self.assertEqual(extract_package(previous, expected, 'b' * 40)['website_version'], 'v1.0.0')
        before = (sha256(current), sha256(previous))
        target.fail = 'interrupt'
        with self.assertRaises(Interrupted):
            operate(target, home, acquire=lambda path: shutil.copyfile(older, path))
        operate(target, home, acquire=lambda _: self.fail('Recovery downloaded another ZIP'))
        self.assertEqual((sha256(current), sha256(previous)), before)
        operate(target, home, rollback=True)
        self.assertEqual(sha256(current), before[1])
        self.assertEqual(sha256(previous), before[0])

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

    def test_only_the_two_approved_media_paths_are_public(self):
        film = 'assets/film/in-place.mp4'
        captions = 'assets/film/in-place.vtt'
        for name in (film, captions):
            self.assertTrue(public_path(name))
        for name in (
            'in-place.mp4', 'assets/in-place.mp4', 'assets/film/other.mp4',
            'assets/film/other.vtt', 'assets/film/in-place.webm',
            'assets/film/in-place.MP4', 'assets/film/in-place.VTT',
            'assets/film/nested/in-place.mp4', 'features/in-place.vtt',
            'assets/film/../film/in-place.mp4', '/assets/film/in-place.mp4',
            'assets/film//in-place.mp4',
        ):
            with self.subTest(name=name):
                self.assertFalse(public_path(name))
        site = self.root / 'media-negative'
        make_site(site, 'media')
        (site / 'assets/film').mkdir()
        unexpected = site / 'assets/film/other.mp4'
        unexpected.write_bytes(b'unapproved media')
        with self.assertRaisesRegex(ValueError, 'Unexpected public file'):
            inventory(site)
        unexpected.unlink()
        (site / film).symlink_to(site / 'index.html')
        with self.assertRaisesRegex(ValueError, 'Unexpected public file'):
            inventory(site)

    def test_media_package_preserves_checksums_and_rollback(self):
        # Small byte fixtures test packaging, not media decoding or fidelity.
        site = self.root / 'media'
        make_site(site, 'approved media')
        (site / 'assets/film').mkdir()
        film, captions = 'assets/film/in-place.mp4', 'assets/film/in-place.vtt'
        (site / film).write_bytes(b'fixture film bytes')
        (site / captions).write_bytes(b'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n[Music]\n')
        media = self.root / 'media.zip'
        manifest = write_package(site, media, 'd' * 40, website_version='v1.1.0')
        for name in (film, captions):
            self.assertEqual(manifest['files'][name], sha256(site / name))
        out = self.root / 'media-extracted'
        out.mkdir()
        self.assertEqual(extract_package(media, out, 'd' * 40), manifest)
        self.assertEqual(inventory(out), inventory(site))

        # A plausible archive cannot add a differently named media file or
        # substitute changed bytes for the approved path.
        invalid, tampered = self.root / 'unapproved-media.zip', self.root / 'tampered-media.zip'
        with ZipFile(media) as source, ZipFile(invalid, 'w') as extra, ZipFile(tampered, 'w') as changed:
            for entry in source.infolist():
                data = source.read(entry)
                extra.writestr(entry, data)
                changed.writestr(entry, b'changed' if entry.filename == 'site/' + film else data)
            extra.writestr('site/assets/film/other.mp4', b'unapproved')
        for package, error in ((invalid, 'Unexpected ZIP path'), (tampered, 'checksum')):
            with self.subTest(package=package.name), self.assertRaisesRegex(ValueError, error):
                extract_package(package, self.root / package.stem, 'd' * 40)

        home, live = self.root / 'media-home', self.root / 'media-live'
        home.mkdir()
        make_site(live, 'original')
        target = LocalTarget(live)
        current = home / 'Caffoot Live Website' / 'caffoot-website.zip'
        previous = home / 'Caffoot Website Backups' / 'caffoot-website-backup.zip'
        operate(target, home, acquire=lambda path: shutil.copyfile(self.a, path))
        baseline = inventory(live, modes=True)
        operate(target, home, acquire=lambda path: shutil.copyfile(media, path))
        self.assertEqual(inventory(live, modes=True), manifest['files'])
        self.assertEqual(sha256(current), sha256(media))
        self.assertEqual(sha256(previous), sha256(self.a))
        before = (inventory(live, modes=True), sha256(current), sha256(previous))
        for package in (invalid, tampered):
            with self.assertRaises(ValueError):
                operate(target, home, acquire=lambda path: shutil.copyfile(package, path))
            self.assertEqual((inventory(live, modes=True), sha256(current), sha256(previous)), before)
        operate(target, home, rollback=True)
        self.assertEqual(inventory(live, modes=True), baseline)
        self.assertFalse((live / film).exists())
        self.assertFalse((live / captions).exists())
        self.assertEqual(sha256(current), sha256(self.a))
        self.assertEqual(sha256(previous), sha256(media))
        operate(target, home, rollback=True)
        self.assertEqual(inventory(live, modes=True), manifest['files'])
        self.assertEqual(sha256(current), sha256(media))
        self.assertEqual(sha256(previous), sha256(self.a))
        self.assertEqual(len(list(home.rglob('*.zip'))), 2)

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
