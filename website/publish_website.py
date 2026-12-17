"""Publish the verified GitHub website package, or restore the retained backup."""
import argparse
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile
from zipfile import BadZipFile

from website_package import LIMIT, extract_package, inventory, sha256, write_package

# Do not import the GitHub write client on the host.
REPOSITORY = 'Caffoot/Caffoot-Lite'
RELEASE = f'https://api.github.com/repos/{REPOSITORY}/releases/tags/website'
DOWNLOAD = f'https://github.com/{REPOSITORY}/releases/download/website/caffoot-website.zip'
CAPTIONS = ('current.zip', 'previous.zip')
UNBOUND_REVISION = '0' * 40  # A snapshot of a verified live tree, not an application revision.


def sync_directory(directory):
    fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def durable_copy(source, destination):
    pending = destination.with_suffix('.pending')
    with pending.open('wb') as stream, source.open('rb') as original:
        shutil.copyfileobj(original, stream)
        stream.flush()
        os.fsync(stream.fileno())
    if sha256(source) != sha256(pending):
        raise ValueError('Retained ZIP write verification failed.')
    os.replace(pending, destination)
    sync_directory(destination.parent)


def private_directory(path):
    path.mkdir(mode=0o700, exist_ok=True)
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.geteuid() or stat.S_IMODE(info.st_mode) != 0o700:
        raise ValueError('Publication state and retained packages must be private owner-only directories.')


def regular_owned(path):
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & 0o077 or info.st_nlink != 1:
        raise ValueError('Publication state must be owner-only regular files.')


def fetch(url, destination, maximum):
    subprocess.run(['/usr/bin/curl', '--fail', '--silent', '--show-error', '--location', '--max-time', '180',
                    '--proto', '=https', '--proto-redir', '=https', '--max-filesize', str(maximum),
                    '--output', str(destination), url], check=True)


def release_asset(directory):
    metadata = directory / 'release.json'
    fetch(RELEASE, metadata, 1024 * 1024)
    release = json.loads(metadata.read_text())
    choices = [asset for asset in release['assets'] if asset['name'] == 'caffoot-website.zip']
    if release['tag_name'] != 'website' or release['draft'] or not release['prerelease'] or len(choices) != 1:
        raise ValueError('No unambiguous approved website asset.')
    asset = choices[0]
    if (asset['browser_download_url'] != DOWNLOAD or asset['state'] != 'uploaded'
            or not 0 < asset['size'] <= LIMIT or not isinstance(asset['digest'], str)
            or not asset['digest'].startswith('sha256:')):
        raise ValueError('Unverified website release metadata.')
    return asset


def download(destination):
    asset = release_asset(destination.parent)
    fetch(DOWNLOAD, destination, LIMIT)
    after = release_asset(destination.parent)
    if (asset['id'] != after['id'] or asset['digest'] != after['digest']
            or destination.stat().st_size != asset['size'] or 'sha256:' + sha256(destination) != asset['digest']):
        raise ValueError('ZIP did not match the approved GitHub asset.')


class WebsiteTarget:
    """Use the existing administrator's Docker/read and rsync access only."""
    def __init__(self, target, container, worker):
        if not target.is_absolute() or target.resolve(strict=True) != target or not target.is_dir() or target == Path('/'):
            raise ValueError('The configured public directory is not a fixed canonical path.')
        self.path = target
        self.container = container
        self.worker = worker
        if (not isinstance(container, str) or not container or container.startswith('-')
                or not isinstance(worker, str) or len(worker.split(':')) != 2
                or any(not part.isascii() or not part.isdigit() or int(part) == 0 for part in worker.split(':'))):
            raise ValueError('Invalid existing Nginx container or worker identity.')
        self.docker = ['/usr/bin/docker']
        self.identity = (target.stat().st_dev, target.stat().st_ino)
        self.rsync = ['/usr/bin/rsync']

    def check_bind(self):
        info = self.path.stat()
        if self.path.resolve(strict=True) != self.path or (info.st_dev, info.st_ino) != self.identity:
            raise ValueError('Public directory identity changed.')
        inspect = ['inspect', '--type', 'container', self.container]
        try:
            result = subprocess.check_output([*self.docker, *inspect], stderr=subprocess.DEVNULL, text=True)
        except subprocess.CalledProcessError:
            if self.docker[0] != '/usr/bin/docker':
                raise
            self.docker = ['/usr/bin/sudo', '-n', '--', '/usr/bin/docker']
            result = subprocess.check_output([*self.docker, *inspect], stderr=subprocess.DEVNULL, text=True)
        container, = json.loads(result)
        mounts = [mount for mount in container['Mounts'] if mount['Destination'] == '/usr/share/nginx/html']
        if (not container['State']['Running'] or len(mounts) != 1 or mounts[0]['Type'] != 'bind'
                or mounts[0]['Source'] != str(self.path) or mounts[0]['RW']):
            raise ValueError('The running container does not have the expected read-only public bind.')
        if os.statvfs(self.path).f_flag & os.ST_RDONLY:
            raise ValueError('The public filesystem is read-only.')

    def preflight(self, staged, *, recovery=False):
        self.check_bind()
        if not recovery:
            inventory(self.path, modes=True)
            self.verify_worker()
        else:
            # A failed copy may leave a partial tree; never follow unexpected links.
            for entry in self.path.rglob('*'):
                if entry.is_symlink() or not (entry.is_file() or entry.is_dir()):
                    raise ValueError('Unexpected object in the interrupted public tree.')
        writable = all(os.access(path, os.W_OK | os.X_OK) for path in (self.path, *self.path.rglob('*')) if path.is_dir())
        if not writable:
            # Test the actual authorised identity, not merely the availability of sudo.
            inaccessible = subprocess.check_output(
                ['/usr/bin/sudo', '-n', '--', '/usr/bin/find', str(self.path), '-type', 'd',
                 '!', '-writable', '-print', '-quit'], text=True)
            if inaccessible:
                raise ValueError('The existing administrator cannot update the full public tree.')
            self.rsync = ['/usr/bin/sudo', '-n', '--', '/usr/bin/rsync']
        self.transfer(staged, dry_run=True)

    def transfer(self, staged, *, dry_run=False):
        self.check_bind()
        subprocess.run([*self.rsync, '-rtp', '--checksum', '--delete-delay', '--delay-updates', '--fsync', '--one-file-system',
                        '--chmod=D755,F644', '--safe-links', *(['--dry-run'] if dry_run else []),
                        '--', str(staged) + '/', str(self.path) + '/'], check=True, stdout=subprocess.DEVNULL)

    def verify(self, manifest):
        self.check_bind()
        if inventory(self.path, modes=True) != manifest['files']:
            raise ValueError('Deployed website does not match the verified package.')
        self.verify_worker()

    def verify_worker(self):
        public_paths = ['.'] + sorted(path.relative_to(self.path).as_posix() for path in self.path.rglob('*'))
        # Names are delivered as data via stdin, not interpolated into the shell.
        check = ('cd /usr/share/nginx/html || exit 1; '
                 'while IFS= read -r entry; do '
                 'test -r "$entry" || exit 1; '
                 'if test -d "$entry"; then test -x "$entry" || exit 1; '
                 'else test -f "$entry" || exit 1; fi; done')
        subprocess.run([*self.docker, 'exec', '-i', '--user', self.worker, self.container,
                        '/bin/sh', '-c', check], input='\n'.join(public_paths) + '\n',
                       text=True, stdout=subprocess.DEVNULL, check=True)


def snapshot_revision(current, live):
    if current.exists():
        regular_owned(current)
        with tempfile.TemporaryDirectory(dir=current.parent) as temporary:
            manifest = extract_package(current, Path(temporary))
        if manifest['files'] == live:
            return manifest['revision']
    return UNBOUND_REVISION


def restore_copies(transaction, destinations):
    for name, destination in zip(CAPTIONS, destinations):
        original = transaction / name
        if original.exists():
            durable_copy(original, destination)
        else:
            destination.unlink(missing_ok=True)
            sync_directory(destination.parent)


def recover(target, transaction, destinations):
    with tempfile.TemporaryDirectory(dir=transaction) as scratch:
        site = Path(scratch)
        backup = extract_package(transaction / 'baseline.zip', site)
        target.preflight(site, recovery=True)
        target.transfer(site)
        target.verify(backup)
        restore_copies(transaction, destinations)


def finished(transaction):
    marker = transaction / 'write-started'
    marker.unlink()
    sync_directory(transaction)
    shutil.rmtree(transaction)
    sync_directory(transaction.parent)


def checked_swap(target, candidate, baseline_path, state, destinations, *, rollback):
    current, previous = destinations
    live = inventory(target.path, modes=True)
    with tempfile.TemporaryDirectory(dir=state) as scratch:
        staged = Path(scratch)
        next_site, old_site = staged / 'next', staged / 'old'
        next_site.mkdir()
        old_site.mkdir()
        replacement = extract_package(candidate, next_site)
        if rollback:
            if not current.exists() or extract_package(current, old_site)['files'] != live:
                raise ValueError('Rollback requires the current package to match the live website.')
        elif replacement['files'] == live and current.exists():
            if sha256(candidate) == sha256(current):
                print('The approved website package is already live.')
                return
        # The normal copy is in-place on the existing read-only Nginx bind.
        # Refuse an unreviewed change to consent code during a file-by-file switch.
        current_privacy = live.get('assets/privacy.js')
        if not current_privacy or replacement['files'].get('assets/privacy.js') != current_privacy:
            raise ValueError('A different analytics transport requires separate consent-safe publication approval.')
        target.preflight(next_site)
        baseline = write_package(target.path, baseline_path, snapshot_revision(current, live))
        with tempfile.TemporaryDirectory(dir=state) as verify:
            if extract_package(baseline_path, Path(verify)) != baseline or baseline['files'] != live:
                raise ValueError('Original website backup did not verify.')
        if inventory(target.path, modes=True) != live:
            raise ValueError('The live website changed while preparing its backup.')
        transaction = state / 'transaction'
        transaction.mkdir(mode=0o700)
        durable_copy(baseline_path, transaction / 'baseline.zip')
        for name, destination in zip(CAPTIONS, destinations):
            if destination.exists():
                regular_owned(destination)
                durable_copy(destination, transaction / name)
        with (transaction / 'write-started').open('xb') as marker:
            marker.flush()
            os.fsync(marker.fileno())
        sync_directory(transaction)
        sync_directory(state)
        try:
            target.transfer(next_site)
            target.verify(replacement)
            durable_copy(transaction / 'current.zip' if rollback else baseline_path, previous)
            durable_copy(candidate, current)
        except (Exception, KeyboardInterrupt):
            recover(target, transaction, destinations)
            finished(transaction)
            raise
        finished(transaction)
    print('Verified website rollback.' if rollback else 'Verified website publication.')


@contextmanager
def publication_lock(state):
    lock = state / 'lock'
    fd = os.open(lock, os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'wb') as stream:
        regular_owned(lock)
        fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def operate(target, home, rollback=False, acquire=download):
    os.umask(0o077)
    current_dir, previous_dir = home / 'Caffoot Live Website', home / 'Caffoot Website Backups'
    state = home / '.caffoot-website-publication'
    for private in (current_dir, previous_dir, state):
        if private.is_relative_to(target.path) or target.path.is_relative_to(private):
            raise ValueError('Private publication state must be disjoint from the public bind.')
    for private in (current_dir, previous_dir, state):
        private_directory(private)
    current = current_dir / 'caffoot-website.zip'
    previous = previous_dir / 'caffoot-website-backup.zip'
    destinations = (current, previous)
    with publication_lock(state):
        for path in (*destinations, *(path.with_suffix('.pending') for path in destinations)):
            if path.exists() or path.is_symlink():
                regular_owned(path)
        transaction = state / 'transaction'
        if transaction.exists():
            private_directory(transaction)
            if (transaction / 'write-started').exists():
                recover(target, transaction, destinations)
                finished(transaction)
                print('Recovered interrupted publication. Run the requested command again after review.')
                return
            shutil.rmtree(transaction)
        # Only our private directories under the locked state can be abandoned after interruption.
        for leftover in state.glob('work-*'):
            private_directory(leftover)
            shutil.rmtree(leftover)
        with tempfile.TemporaryDirectory(dir=state, prefix='work-') as temporary:
            work = Path(temporary)
            candidate = work / 'candidate.zip'
            if rollback:
                regular_owned(previous)
                shutil.copyfile(previous, candidate)
            else:
                acquire(candidate)
            checked_swap(target, candidate, work / 'baseline.zip', state, destinations, rollback=rollback)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--rollback', action='store_true', help='Restore the previous retained website without downloading.')
    args = parser.parse_args()
    if os.geteuid() == 0:
        raise SystemExit('Run from the existing administrator account, not a root shell.')
    home = Path.home()
    config = home / '.caffoot-website-target.json'
    regular_owned(config)
    settings = json.loads(config.read_text())
    if set(settings) != {'public_directory', 'website_container', 'website_worker'}:
        raise SystemExit('Invalid private website target configuration.')
    try:
        operate(WebsiteTarget(Path(settings['public_directory']), settings['website_container'],
                              settings['website_worker']), home, args.rollback)
    except (OSError, ValueError, BadZipFile, subprocess.SubprocessError, KeyboardInterrupt) as error:
        raise SystemExit(f'Publication stopped: {type(error).__name__}. Check the private verification procedure.') from None


if __name__ == '__main__':
    main()
