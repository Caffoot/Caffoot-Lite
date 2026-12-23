"""Shared isolated Docker volume recovery checks for the current rehearsal."""
from contextlib import closing
import hashlib
import http.client
from http.cookies import SimpleCookie
import json
import os
from pathlib import Path
import socket
import ssl
import subprocess
import tempfile
import time
import unittest
from uuid import uuid4

from backend.mfa import code_at
from fixtures.recovery_inventory import ATTACHMENT, DISABLED, PNG
from fixtures.upgrade_inventory import PASSWORD, SECRET

DOCKER = ('docker', '--host=unix:///var/run/docker.sock')
ZONE = 'Europe/London'


class VolumeRecoveryChecks(unittest.TestCase):
    def setUp(self, images):
        self.env = {key: value for key, value in os.environ.items()
                    if not key.startswith(('DOCKER_', 'COMPOSE_'))}
        self.name = 'caffoot-volume-recovery-' + uuid4().hex[:12]
        temporary = tempfile.TemporaryDirectory(prefix=self.name + '-')
        self.addCleanup(temporary.cleanup)
        self.temporary = Path(temporary.name)
        self.env_file = self.temporary / 'empty.env'
        self.env_file.touch()
        with closing(socket.socket()) as probe:
            probe.bind(('127.0.0.1', 0))
            self.port = probe.getsockname()[1]
        self.origin = f'https://127.0.0.1:{self.port}'
        inspected_images = []
        for variable, revision in images:
            image, label, architecture, user = self.docker(
                'image', 'inspect', os.environ[variable], '--format',
                '{{.Id}} {{index .Config.Labels "org.opencontainers.image.revision"}} {{.Architecture}} {{.Config.User}}'
            ).split()
            self.assertEqual(label, revision)
            self.assertEqual(user, '10001:10001')
            self.assertEqual(architecture, os.environ['CAFFOOT_RECOVERY_PLATFORM'])
            self.assertEqual(image, os.environ[variable])
            self.assertRegex(image, r'^sha256:[a-f0-9]{64}$')
            inspected_images.append(image)
            print(f'IMAGE {image} {architecture} {label}', flush=True)
        self.published, self.review = inspected_images

    def docker(self, *args, source=None):
        result = subprocess.run([*DOCKER, *args], input=source, text=True, capture_output=True,
                                timeout=120, check=False, env=self.env, cwd=self.temporary)
        if result.returncode:
            self.fail(f'Docker command {args[0]} {args[1]} failed ({result.returncode})\n{result.stderr}')
        return result.stdout.strip()

    def volume(self, short_name):
        name = f'{self.name}-{short_name}'
        self.assertEqual(self.docker('volume', 'ls', '--filter', f'name=^{name}$', '--quiet'), '')
        self.docker('volume', 'create', '--driver', 'local', '--label', f'caffoot.rehearsal={self.name}', name)
        self.addCleanup(self.remove_volume, name)
        return name

    def remove_volume(self, name):
        label = self.docker('volume', 'inspect', name, '--format',
                            '{{index .Labels "caffoot.rehearsal"}}')
        self.assertEqual(label, self.name)
        self.docker('volume', 'rm', name)
        self.assertEqual(self.docker('volume', 'ls', '--filter', f'name=^{name}$', '--quiet'), '')

    def compose(self, phase, image, mount, *, bind=False):
        project = f'{self.name}-{phase}'
        config = self.temporary / f'{phase}.json'
        service = {
            'image': image, 'pull_policy': 'never',
            'ports': [f'127.0.0.1:{self.port}:8080'],
            'environment': {'CAFFOOT_WEB_ADDRESS': self.origin, 'CAFFOOT_SERVER_ADDRESS': '127.0.0.1',
                            'CAFFOOT_PORT': str(self.port), 'TZ': ZONE},
            'volumes': [{
                'type': 'bind' if bind else 'volume', 'source': str(mount) if bind else 'data',
                'target': '/data', **({'bind': {'create_host_path': False}} if bind else {}),
            }],
            'healthcheck': {'test': ['CMD', 'python', '-c',
                "import ssl,urllib.request; urllib.request.urlopen('https://127.0.0.1:8080/health',"
                "context=ssl._create_unverified_context(),timeout=3)"],
                'interval': '1s', 'timeout': '4s', 'retries': 30},
        }
        config.write_text(json.dumps({'services': {'caffoot-lite': service},
                                      'volumes': {} if bind else {'data': {'external': True, 'name': mount}}}))
        command = ('compose', '--env-file', str(self.env_file), '-p', project, '-f', str(config))
        self.assertEqual(self.docker('ps', '-aq', '--filter', f'label=com.docker.compose.project={project}'), '')
        self.assertEqual(self.docker('network', 'ls', '--quiet', '--filter', f'name=^{project}_default$'), '')
        self.addCleanup(self.clean_compose, command, project)
        return command

    def clean_compose(self, command, project):
        self.docker(*command, 'down')
        self.assertEqual(self.docker('ps', '-aq', '--filter', f'label=com.docker.compose.project={project}'), '')
        self.assertEqual(self.docker('network', 'ls', '--quiet', '--filter', f'name=^{project}_default$'), '')

    def start(self, command, mount, image, *, bind=False, recreate=False):
        # Inspect the mapping before the application is allowed to open SQLite.
        self.docker(*command, 'create', *(['--force-recreate'] if recreate else []))
        container = self.docker(*command, 'ps', '-aq', 'caffoot-lite')
        info = json.loads(self.docker('inspect', container))[0]
        self.assertEqual(info['Image'], image)
        self.assertEqual(len(info['Mounts']), 1)
        actual, = info['Mounts']
        self.assertEqual(actual['Destination'], '/data')
        self.assertEqual(actual['Type'], 'bind' if bind else 'volume')
        self.assertEqual(actual['Source'] if bind else actual['Name'], str(mount))
        self.wait_ready(command)
        return container

    def wait_ready(self, command):
        self.docker(*command, 'up', '-d', '--no-build', '--no-recreate',
                    '--pull', 'never', '--wait', '--wait-timeout', '50')

    def stop(self, command, container):
        self.docker(*command, 'stop')
        running, exit_code = self.docker(
            'inspect', container, '--format', '{{.State.Running}} {{.State.ExitCode}}'
        ).split()
        self.assertEqual(running, 'false')
        print(f'STOPPED {command[4]} exit={exit_code}', flush=True)

    def helper(self, image, mount, action, archive_name=None, *, bind=False):
        root = action in ('save', 'restore')
        mode = '' if action.startswith('seed-') or action == 'restore' else ',readonly'
        data_type = 'bind' if bind else 'volume'
        mounts = ['--mount', f'type={data_type},source={mount},target=/data{mode}']
        if archive_name:
            mode = '' if action == 'save' else ',readonly'
            mounts += ['--mount', f'type=volume,source={self.backups},target=/backup{mode}']
        return self.docker(
            'run', '--rm', '--pull=never', '-i', '--network=none',
            '--user', '0:0' if root else '10001:10001',
            *mounts, '--entrypoint', 'python', image, '-', action,
            *([archive_name] if archive_name else []), source=self.fixture,
        )

    def snapshot(self, image, mount, **options):
        result = json.loads(self.helper(image, mount, 'snapshot', **options))
        for name in ('caffoot.sqlite3', 'tls/server.crt', 'tls/server.key',
                     'smtp-settings.json', 'account-email-secret.key', '.recovery-fixture/marker'):
            self.assertIn(name, result['files'])
        for name in ('tls/server.key', 'smtp-settings.json', 'account-email-secret.key'):
            self.assertEqual(result['files'][name]['mode'], 0o600, name)
            self.assertEqual((result['files'][name]['uid'], result['files'][name]['gid']), (10001, 10001))
        return result

    def compare(self, actual, expected, *, after_start=False):
        for field in ('version', 'schema'):
            self.assertEqual(actual[field], expected[field], field)
        for category in ('files', 'tables'):
            saved = expected[category]
            observed = actual[category]
            if after_start and category == 'files':
                # Probes sign in and out. SQLite can change its file bytes
                # while preserving all rows, so compare those separately.
                saved = {key: value for key, value in saved.items() if not key.startswith('caffoot.sqlite3')}
                observed = {key: value for key, value in observed.items() if not key.startswith('caffoot.sqlite3')}
                for key in ('mode', 'uid', 'gid'):
                    self.assertEqual(actual['files']['caffoot.sqlite3'][key], expected['files']['caffoot.sqlite3'][key])
            self.assertEqual(set(observed), set(saved), f'{category} paths')
            for key, value in saved.items():
                self.assertEqual(observed[key], value, f'{category}/{key}')

    def audit_facts(self, image, mount, **options):
        return json.loads(self.helper(image, mount, 'audit-facts', **options))

    def verify_probe_audit(self, before, after, events, *, enabled_features=()):
        """Allow only the exact append-only history produced by our own probes."""
        original, observed = before['history'], after['history']
        self.assertTrue(observed[:len(original)] == original, 'Original Audit Trail changed')
        appended = observed[len(original):]
        self.assertEqual(len(appended), len(events), 'Unexpected probe audit count')
        sequence = dict(before['sequences'])
        previous = sequence['inventory_change_history']
        identities = {'restore-owner': 1, 'reader-enrolled': 4, 'editor': 5,
                      'disabled': 6, 'staff': 7, 'staff-voluntary': 8}
        for offset, ((identity, raw), (action, name)) in enumerate(zip(appended, events), 1):
            self.assertEqual(identity, previous + offset)
            event = json.loads(raw)
            self.assertEqual(len(event['changes']), 1)
            change = event['changes'][0]
            if action == 'sign_in':
                self.assertEqual(event['authenticationObservation'], 'sign_in')
                self.assertEqual((event['actor'], event['actorId'], event['outcome'], event['reason']),
                                 (name, identities[name], 'Succeeded', 'Sign-in completed'))
                self.assertEqual((change['kind'], change['action'], change['label'], change['fields']),
                                 ('Security', 'Signed in', name, []))
                self.assertEqual(change['recordSubject'], dict(kind='Account', id=str(identities[name]), name=name))
            elif action == 'sign_in_failed':
                self.assertEqual(event['authenticationObservation'], 'sign_in_failed')
                self.assertEqual((event['actor'], event['outcome'], event['reason']),
                                 ('Unauthenticated', 'Failed', 'Sign-in credentials rejected'))
                self.assertNotIn('actorId', event)
                self.assertTrue(event['publicCredentialObservation'])
                self.assertEqual((change['kind'], change['action'], change['label'], change['fields']),
                                 ('Security', 'Failed', 'Sign In', []))
                self.assertEqual(change['recordSubject'], dict(kind='Account', id=str(identities[name]), name=name))
                self.assertEqual(change['targetAccount'], dict(id=str(identities[name]), username=name))
            elif action == 'enable_feature':
                self.assertEqual((event['actor'], event['actorId'], event['outcome'], event['reason']),
                                 ('restore-owner', 1, 'Succeeded', 'Optional feature setting changed'))
                self.assertEqual((change['kind'], change['action'], change['label'], change['fields']),
                                 ('Settings', 'Updated', name, ['Enabled']))
                self.assertEqual((change['before'], change['after']), ({'enabled': False}, {'enabled': True}))
                self.assertEqual(change['recordSubject']['id'], 'feature:' + name)
            else:
                self.fail('Unsupported expected probe audit action')
        expected_sequences = [[name, previous + len(events) if name == 'inventory_change_history' else value]
                              for name, value in before['sequences']]
        self.assertTrue(after['sequences'] == expected_sequences, 'Unexpected sequence changes')
        expected_features = [[name, 1 if name in enabled_features else value] for name, value in before['features']]
        self.assertTrue(after['features'] == expected_features, 'Unexpected feature changes')

    def compare_after_probes(self, image, mount, expected, before, events, *, enabled_features=(),
                             changed_tables=(), bind=False):
        """Compare all unaffected rows and files after verified intentional writes."""
        actual = self.snapshot(image, mount, bind=bind)
        after = self.audit_facts(image, mount, bind=bind)
        self.verify_probe_audit(before, after, events, enabled_features=enabled_features)
        names = {'inventory_change_history', 'sqlite_sequence', *changed_tables}
        if enabled_features:
            names.add('organisation_features')
        expected_tables = dict(expected['tables'])
        expected_tables.update({name: actual['tables'][name] for name in names})
        self.compare(actual, dict(expected, tables=expected_tables), after_start=True)
        return actual, after

    def request(self, path, *, status=200, payload=None, session=None, binary=False):
        headers = {'Origin': self.origin}
        if payload is not None:
            headers['Content-Type'] = 'application/json'
        if session:
            headers.update({'Cookie': session[0], 'X-CSRF-Token': session[1]})
        with closing(http.client.HTTPSConnection(
            '127.0.0.1', self.port, context=self.trust, timeout=10,
        )) as client:
            client.connect()
            peer = hashlib.sha256(client.sock.getpeercert(binary_form=True)).hexdigest()
            self.assertEqual(peer, self.certificate)
            client.request('GET' if payload is None else 'POST', path,
                           body=None if payload is None else json.dumps(payload), headers=headers)
            response = client.getresponse()
            content = response.read()
            self.assertEqual(response.status, status, path)
            result = content if binary else json.loads(content)
            return result, response.getheader('Set-Cookie')

    def login(self, name, *, mfa=True):
        payload = {'username': name, 'password': PASSWORD}
        if mfa:
            payload['mfa_code'] = code_at(SECRET, time.time())
        result, raw = self.request('/api/login', payload=payload)
        self.assertEqual(result['status'], 'signed in')
        cookie = SimpleCookie(raw)['caffoot_session']
        self.assertTrue(cookie['secure'])
        cookie_header = f'{cookie.key}={cookie.value}'
        result, _ = self.request('/api/session', session=(cookie_header, ''))
        self.assertEqual(result['username'], name)
        session = (cookie_header, result['csrf_token'])
        self.addCleanup(self.logout_if_needed, session)
        return session

    def logout_if_needed(self, session):
        # Sessions are deliberately ended within each functional check.
        if session in self.active_sessions:
            self.active_sessions.remove(session)
            self.request('/api/logout', payload={}, session=session)

    def trust_published(self, container):
        pem = self.docker('exec', container, 'cat', '/data/tls/server.crt')
        self.trust = ssl.create_default_context(cadata=pem)
        self.certificate = hashlib.sha256(ssl.PEM_cert_to_DER_cert(pem)).hexdigest()
        print(f'TLS SHA-256 {self.certificate}', flush=True)

    def retain_archive(self, image, mount, role, evidence):
        """Save the complete archive and independently check its private copy."""
        self.assertIn(role, ('source', 'candidate'))
        checksum = self.helper(image, mount, 'save', role)
        self.assertRegex(checksum, r'^[a-f0-9]{64}$')
        target = evidence / (role + '.tar')
        with os.fdopen(os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as output:
            subprocess.run(
                [*DOCKER, 'run', '--rm', '--pull=never', '--network=none', '--user', '0:0',
                 '--mount', f'type=volume,source={self.backups},target=/backup,readonly',
                 '--entrypoint', 'python', image, '-c',
                 "import shutil,sys; f=open(sys.argv[1],'rb'); shutil.copyfileobj(f,sys.stdout.buffer)",
                 '/backup/' + role + '.tar'],
                check=True, stdout=output, env=self.env, cwd=self.temporary, timeout=120)
        with target.open('rb') as saved:
            self.assertEqual(hashlib.file_digest(saved, 'sha256').hexdigest(), checksum)
        self.assertEqual(target.stat().st_mode & 0o077, 0)
        print('PRIVATE ARCHIVE', role, checksum, flush=True)

    def focus_bind(self, saved, baseline_audit):
        parent = Path(tempfile.mkdtemp(prefix=self.name + '-bind-', dir='/tmp'))
        self.addCleanup(parent.rmdir)
        parent.chmod(0o755)
        directory = parent / 'data'
        directory.mkdir(mode=0o755)
        self.addCleanup(directory.rmdir)
        self.addCleanup(self.clear_bind, directory)
        self.helper(self.review, directory, 'restore', "candidate", bind=True)
        self.compare(self.snapshot(self.review, directory, bind=True), saved)
        command = self.compose('bind', self.review, directory, bind=True)
        container = self.start(command, directory, self.review, bind=True)
        self.request('/health')
        self.active_sessions = []
        owner = self.login('restore-owner')
        self.active_sessions.append(owner)
        try:
            result, _ = self.request('/api/inventory/devices', session=owner)
            self.assertIn('restore-device', {device['id'] for device in result['devices']})
            for feature in DISABLED:
                self.request('/api/settings/features', session=owner, payload={'feature': feature, 'enabled': True})
            racks, _ = self.request('/api/inventory/racks', session=owner)
            self.assertIn('restore-rack', {rack['id'] for rack in racks['racks']})
            inventory, _ = self.request('/api/inventory/state', session=owner)
            self.assertIn('2024-03-12', json.dumps(inventory['equipmentLifecycle']))
        finally:
            self.logout_if_needed(owner)
        self.stop(command, container)
        self.compare_after_probes(self.review, directory, saved, baseline_audit,
                                  [('sign_in', 'restore-owner')] + [('enable_feature', feature) for feature in DISABLED],
                                  enabled_features=DISABLED, bind=True)
        info = directory.stat()
        print(f'BIND PASS: runtime UID/GID 10001:10001, runner-visible UID/GID {info.st_uid}:{info.st_gid}, '
              'exact stopped restore and durable data after re-enabling features', flush=True)

    def clear_bind(self, directory):
        self.docker('run', '--rm', '--pull=never', '--network=none', '--user', '0:0',
                    '--mount', f'type=bind,source={directory},target=/data',
                    '--entrypoint', 'python', self.review, '-c',
                    "import shutil; from pathlib import Path\n"
                    "for path in Path('/data').iterdir():\n"
                    "    shutil.rmtree(path) if path.is_dir() else path.unlink()")
