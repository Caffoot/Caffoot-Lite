"""Promote a verified ZIP on the dedicated non-latest website release."""
import argparse
import json
import os
import re
from pathlib import Path
import subprocess
import tempfile
import time
from zipfile import BadZipFile

from website_package import extract_package, read_website_version, sha256, validate_website_version, website_release_title

REPOSITORY = 'Caffoot/Caffoot-Lite'
TAG = 'website'
CANONICAL = 'caffoot-website.zip'
NEXT = 'caffoot-website-next.zip'
PREVIOUS = 'caffoot-website-previous.zip'
API = f'repos/{REPOSITORY}/releases'
URL = f'https://github.com/{REPOSITORY}/releases/download/{TAG}/{CANONICAL}'
PUBLIC_READ_TIMEOUT = 120
PUBLIC_RETRY_DELAYS = (2, 4, 8)


class PreviousWebsiteBytes(ValueError):
    """The public URL still serves the verified outgoing package."""


class AmbiguousPublication(ValueError):
    """Stop without changing assets when the release identity is uncertain."""


class GitHub:
    def api(self, path, *args):
        command = ['gh', 'api', '-H', 'X-GitHub-Api-Version: 2022-11-28', path, *args]
        return subprocess.run(command, capture_output=True, text=True, check=True).stdout

    def latest(self):
        result = json.loads(self.api(f'{API}/latest'))
        if not re.fullmatch(r'v[0-9]+(?:\.[0-9]+){1,2}', result['tag_name']) or result['prerelease'] or result['draft']:
            raise ValueError('Latest application release is not isolated.')
        return result['id']

    def find_release(self):
        # Include a draft from an interrupted first publication.
        pages = json.loads(self.api(f'{API}?per_page=100', '--paginate', '--slurp'))
        releases = [r for page in pages for r in page if r['tag_name'] == TAG]
        if len(releases) > 1:
            raise ValueError('Ambiguous website release.')
        return releases[0] if releases else None

    def release(self, revision):
        return self.find_release() or json.loads(self.api(
            API, '-X', 'POST', '-f', f'tag_name={TAG}', '-f', f'target_commitish={revision}',
            '-f', 'name=Caffoot Lite Website Package', '-F', 'draft=true',
            '-F', 'prerelease=true', '-f', 'make_latest=false'))

    def title(self, release):
        return json.loads(self.api(f'{API}/{release["id"]}'))['name']

    def set_title(self, release, title):
        self.api(f'{API}/{release["id"]}', '-X', 'PATCH', '-f', f'name={title}', '-f', 'make_latest=false')

    def assets(self, release):
        return [asset for page in json.loads(self.api(
            f'{API}/{release["id"]}/assets?per_page=100', '--paginate', '--slurp')) for asset in page]

    def upload(self, release, path):
        url = release['upload_url'].split('{', 1)[0]
        if url != f'https://uploads.github.com/{API}/{release["id"]}/assets':
            raise ValueError('Unexpected release upload endpoint.')
        return json.loads(self.api(url + '?name=' + NEXT, '-X', 'POST',
                                   '-H', 'Content-Type: application/zip', '--input', str(path)))

    def rename(self, asset, name):
        self.api(f'{API}/assets/{asset["id"]}', '-X', 'PATCH', '-f', f'name={name}')

    def delete(self, asset):
        self.api(f'{API}/assets/{asset["id"]}', '-X', 'DELETE')

    def download(self, asset, destination, *, public=False, timeout=PUBLIC_READ_TIMEOUT):
        if not public:
            endpoint = f'https://api.github.com/{API}/assets/{asset["id"]}'
            # The GitHub CLI sends its workflow token only to the GitHub API.
            with destination.open('wb') as stream:
                subprocess.run(['gh', 'api', '-H', 'Accept: application/octet-stream', endpoint],
                               stdout=stream, check=True)
            return None
        with tempfile.TemporaryDirectory(dir=destination.parent) as directory:
            headers = Path(directory) / 'headers'
            command = ['curl', '-q', '--fail', '--silent', '--location', '--max-time', str(timeout),
                       '--proto', '=https', '--proto-redir', '=https', '--dump-header', str(headers),
                       '--output', str(destination), URL]
            try:
                result = subprocess.run(command, stderr=subprocess.DEVNULL, timeout=timeout)
                curl_status = result.returncode
            except subprocess.TimeoutExpired:
                curl_status = 'timeout'
            summary = public_headers(headers.read_text(encoding='latin-1') if headers.exists() else '')
            return dict(summary, curl=curl_status)

    def undraft(self, release):
        self.api(f'{API}/{release["id"]}', '-X', 'PATCH', '-F', 'draft=false',
                 '-F', 'prerelease=true', '-f', 'make_latest=false')


def indexed(github, release):
    result = {}
    for asset in github.assets(release):
        name = asset['name']
        if name not in {NEXT, PREVIOUS, CANONICAL} or name in result:
            raise ValueError('Unexpected or ambiguous assets on the website release.')
        result[name] = asset
    return result


def public_headers(headers):
    # Keep only bounded, recognised fields. Never log raw headers or URLs.
    blocks = []
    for line in headers.splitlines():
        status = re.match(r'HTTP/[0-9.]+ ([0-9]{3})(?: |$)', line)
        if status:
            blocks.append({'status': int(status[1])})
        if not blocks:
            continue
        key, _, value = line.partition(':')
        key, value = key.lower(), value.strip().lower()
        if key == 'age' and re.fullmatch(r'[0-9]{1,10}', value):
            blocks[-1][key] = int(value)
        elif key in {'x-cache', 'cache-control'}:
            known = re.findall(r'(?<![a-z0-9_-])(?:hit|miss|no-cache|no-store|max-age=[0-9]{1,10})(?![a-z0-9_-])', value)
            if known:
                blocks[-1][key] = known[:4]
        elif key == 'location':
            host = re.match(r'https://(github\.com|release-assets\.githubusercontent\.com|objects\.githubusercontent\.com)(?:/|$)', value)
            if host:
                blocks[-1]['redirect_host'] = host[1]
    return {'status': blocks[-1]['status'] if blocks else None, 'responses': blocks[-8:]}


def identity(asset):
    return asset['digest'], asset['size']


def downloaded_identity(path):
    return ('sha256:' + sha256(path), path.stat().st_size) if path.is_file() else (None, 0)


def verify_public_bytes(github, asset, path, outgoing):
    deadline = time.monotonic() + PUBLIC_READ_TIMEOUT
    for attempt, delay in enumerate((*PUBLIC_RETRY_DELAYS, None), start=1):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        path.unlink(missing_ok=True)
        response = github.download(asset, path, public=True, timeout=remaining)
        observed = downloaded_identity(path)
        print(json.dumps(dict(response, attempt=attempt, expected_asset=asset['id'],
                              sha256=observed[0], size=observed[1])), flush=True)
        if response['curl'] != 0 or response['status'] != 200:
            raise ValueError('Anonymous website asset download failed.')
        if observed == identity(asset):
            return
        if observed != outgoing:
            raise ValueError('Website asset read-back does not match verified bytes.')
        if delay is None or time.monotonic() + delay >= deadline:
            break
        time.sleep(delay)
    raise PreviousWebsiteBytes('Previous website bytes persisted beyond the public verification retry limit.')


def verified(github, asset, path, *, expected=None, public=False, outgoing=None):
    digest = asset.get('digest', '')
    if asset['state'] != 'uploaded' or not isinstance(digest, str) or not digest.startswith('sha256:'):
        raise ValueError('GitHub did not provide a completed asset with a digest.')
    if expected and digest != 'sha256:' + expected:
        raise ValueError('Website asset read-back does not match verified bytes.')
    if public:
        verify_public_bytes(github, asset, path, outgoing)
    else:
        github.download(asset, path)
        if downloaded_identity(path) != identity(asset):
            raise ValueError('Website asset read-back does not match verified bytes.')
    return package_manifest(path)


def verified_outgoing(github, asset, scratch):
    if asset:
        try:
            verified(github, asset, scratch)
        except (ValueError, OSError, BadZipFile, subprocess.SubprocessError):
            return None  # Restoration still proceeds, but these bytes cannot justify a retry.
        return identity(asset)
    return None


def package_manifest(path, revision=None):
    with tempfile.TemporaryDirectory(dir=path.parent) as directory:
        return extract_package(path, Path(directory), revision)


def require_title(github, release, manifest):
    if github.title(release) != website_release_title(manifest):
        raise ValueError('Website release title did not match the verified canonical asset.')


def expose_canonical(github, release, asset, manifest):
    # Both promotion and restoration change the title only in the name gap.
    if CANONICAL in indexed(github, release):
        raise ValueError('Canonical website asset must be absent before changing its title.')
    title = website_release_title(manifest)
    if github.title(release) != title:
        github.set_title(release, title)
    require_title(github, release, manifest)
    github.rename(asset, CANONICAL)


def check_release(release):
    if not release or release['tag_name'] != TAG or release.get('immutable') is not False or not release['prerelease']:
        raise AmbiguousPublication('The dedicated release is not a mutable, non-latest release.')


def require_asset(github, release, asset):
    assets = indexed(github, release)
    current = assets.get(CANONICAL)
    if (not current or current['id'] != asset['id'] or current['state'] != 'uploaded'
            or identity(current) != identity(asset) or (PREVIOUS in assets and NEXT in assets)):
        raise AmbiguousPublication('Canonical website asset identity changed; retain all assets.')


def verify_canonical(github, release, asset, scratch, *, expected=None):
    require_asset(github, release, asset)
    manifest = verified(github, asset, scratch, expected=expected)
    require_title(github, release, manifest)
    require_asset(github, release, asset)
    return manifest


def report(status, asset, manifest):
    print(json.dumps({'status': status, 'asset_id': asset['id'], 'digest': asset['digest'],
                      'size': asset['size'], 'revision': manifest['revision'],
                      'website_version': manifest.get('website_version')}), flush=True)


def public_ready(github, release, asset, manifest, scratch, app, *, outgoing=None):
    if release['draft'] or github.latest() != app:
        raise AmbiguousPublication('Website release is a draft or latest application release changed.')
    report('Publication verified', asset, manifest)
    try:
        observed = verified(github, asset, scratch, public=True, outgoing=outgoing)
        if observed != manifest:
            raise ValueError('Public website manifest does not match the verified asset.')
    except PreviousWebsiteBytes:
        ready = False
    except (ValueError, OSError, BadZipFile, subprocess.SubprocessError):
        report('Published, download not ready', asset, manifest)
        raise
    else:
        ready = True
    require_asset(github, release, asset)
    require_title(github, release, manifest)
    current = github.find_release()
    if not current or current['id'] != release['id'] or current['draft'] or github.latest() != app:
        raise AmbiguousPublication('Website or latest application release changed during readiness checking.')
    check_release(current)
    report('Public download ready' if ready else 'Published, download pending', asset, manifest)
    return ready


def restore_previous(github, release, assets, scratch):
    old = assets[PREVIOUS]
    original = verified(github, old, scratch)
    if CANONICAL in assets:
        if NEXT in assets:
            raise AmbiguousPublication('Ambiguous interrupted website promotion; retain all assets.')
        github.rename(assets[CANONICAL], NEXT)
    expose_canonical(github, release, old, original)
    return old, verify_canonical(github, release, old, scratch)


def recover(github, release, scratch, app):
    assets = indexed(github, release)
    old, canonical = assets.get(PREVIOUS), assets.get(CANONICAL)
    if old and canonical and NEXT in assets:
        raise AmbiguousPublication('Ambiguous interrupted website promotion; retain all assets.')
    if old and (not canonical or release['draft']):
        canonical, manifest = restore_previous(github, release, assets, scratch)
    elif canonical:
        try:
            manifest = verify_canonical(github, release, canonical, scratch)
        except AmbiguousPublication:
            raise
        except (ValueError, OSError, BadZipFile, subprocess.SubprocessError):
            if not old:
                raise
            canonical, manifest = restore_previous(github, release, assets, scratch)
    assets = indexed(github, release)
    if canonical and not release['draft']:
        outgoing = verified_outgoing(github, assets.get(PREVIOUS) or assets.get(NEXT), scratch)
        if not public_ready(github, release, canonical, manifest, scratch, app, outgoing=outgoing):
            return canonical, False
        for name in (PREVIOUS, NEXT):
            if name in assets:
                github.delete(assets[name])
    elif NEXT in assets:
        github.delete(assets[NEXT])
    return canonical, True


def check_ready(github, scratch, *, asset_id, expected, revision, version):
    app = github.latest()
    release = github.find_release()  # This mode cannot create or change a release.
    check_release(release)
    assets = indexed(github, release)
    canonical = assets.get(CANONICAL)
    if (release['draft'] or not canonical or canonical['id'] != asset_id
            or (PREVIOUS in assets and NEXT in assets)):
        raise AmbiguousPublication('Expected a published and unambiguous canonical website asset.')
    manifest = verify_canonical(github, release, canonical, scratch, expected=expected)
    if manifest['revision'] != revision or manifest.get('website_version') != version:
        raise ValueError('Website revision or version does not match the approved publication.')
    outgoing = verified_outgoing(github, assets.get(PREVIOUS) or assets.get(NEXT), scratch)
    return public_ready(github, release, canonical, manifest, scratch, app, outgoing=outgoing)


def promote(github, archive, revision, scratch, *, approved_version=None):
    planned = package_manifest(archive, revision)
    if approved_version is not None and planned.get('website_version') != approved_version:
        raise ValueError('Website package does not carry the approved website version.')
    app = github.latest()
    release = github.release(revision)
    check_release(release)
    expected = sha256(archive)
    old, ready = recover(github, release, scratch, app)
    if old and old.get('digest') == 'sha256:' + expected and not release['draft']:
        return ready  # A pending publication is not renamed, replaced or cleaned up.
    if not ready:
        raise ValueError('Existing website download is pending; retain both packages and do not publish another.')
    candidate = github.upload(release, archive)
    verified(github, candidate, scratch, expected=expected)
    try:
        if old:
            github.rename(old, PREVIOUS)
        expose_canonical(github, release, candidate, planned)
        if release['draft']:
            github.undraft(release)
        published = github.find_release()
        check_release(published)
        if published['id'] != release['id'] or published['draft']:
            raise AmbiguousPublication('Expected the same published website release; retain all assets.')
        manifest = verify_canonical(github, published, candidate, scratch, expected=expected)
        if manifest != planned or github.latest() != app:
            raise ValueError('Verified manifest or latest application release changed during publication.')
    except AmbiguousPublication:
        raise
    except Exception:
        # A lost response may have applied the rename or title. Recover the
        # verified asset by ID; public readiness is not part of this rollback.
        assets = indexed(github, release)
        if old and PREVIOUS in assets and assets[PREVIOUS]['id'] == old['id']:
            if CANONICAL in assets and assets[CANONICAL]['id'] != candidate['id']:
                raise AmbiguousPublication('Unexpected canonical website asset; retain all assets.')
            restored, manifest = restore_previous(github, release, assets, scratch)
            current = github.find_release()
            check_release(current)
            if current['id'] != release['id']:
                raise AmbiguousPublication('Website release changed during restoration.')
            if not current['draft']:
                public_ready(github, current, restored, manifest, scratch, app, outgoing=identity(candidate))
        elif not old and CANONICAL in assets and assets[CANONICAL]['id'] == candidate['id']:
            github.rename(candidate, NEXT)
        raise
    ready = public_ready(github, published, candidate, manifest, scratch, app,
                         outgoing=identity(old) if old else None)
    if ready and old:
        github.delete(old)
    return ready


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package', type=Path, nargs='?')
    parser.add_argument('revision')
    parser.add_argument('--check-ready', nargs=3, metavar=('ASSET_ID', 'SHA256', 'VERSION'),
                        help='Verify the exact publication without changing release assets.')
    args = parser.parse_args()
    if args.check_ready:
        asset_id, expected, version = args.check_ready
        if (args.package is not None or not re.fullmatch(r'[1-9][0-9]*', asset_id)
                or not re.fullmatch(r'[a-f0-9]{64}', expected) or not re.fullmatch(r'[a-f0-9]{40}', args.revision)):
            parser.error('Readiness requires the exact asset ID, SHA-256, version and revision.')
        with tempfile.TemporaryDirectory() as temporary:
            ready = check_ready(GitHub(), Path(temporary) / 'read-back.zip', asset_id=int(asset_id),
                                expected=expected, revision=args.revision, version=validate_website_version(version))
        return 0 if ready else 2
    if args.package is None:
        parser.error('Publication requires the approved ZIP.')
    if (os.environ.get('GITHUB_REPOSITORY') != REPOSITORY or os.environ.get('GITHUB_EVENT_NAME') != 'workflow_dispatch'
            or os.environ.get('GITHUB_REF') != 'refs/heads/main'
            or os.environ.get('GITHUB_ACTOR') != 'sdelnevo' or os.environ.get('GITHUB_ACTOR_ID') != '23073374'
            or os.environ.get('GITHUB_TRIGGERING_ACTOR') != 'sdelnevo' or os.environ.get('GITHUB_SHA') != args.revision):
        raise SystemExit('Publication requires Steve’s dispatch for the exact protected main revision.')
    with tempfile.TemporaryDirectory() as temporary:
        promote(GitHub(), args.package, args.revision, Path(temporary) / 'read-back.zip',
                approved_version=read_website_version(Path(__file__).resolve().parent))


if __name__ == '__main__':
    raise SystemExit(main())
