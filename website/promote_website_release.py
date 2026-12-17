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

from website_package import extract_package, read_website_version, sha256, website_release_title

REPOSITORY = 'Caffoot/Caffoot-Lite'
TAG = 'website'
CANONICAL = 'caffoot-website.zip'
NEXT = 'caffoot-website-next.zip'
PREVIOUS = 'caffoot-website-previous.zip'
API = f'repos/{REPOSITORY}/releases'
URL = f'https://github.com/{REPOSITORY}/releases/download/{TAG}/{CANONICAL}'
PUBLIC_READ_TIMEOUT = 120
PUBLIC_RETRY_DELAYS = (2, 4, 8)


class GitHub:
    def api(self, path, *args):
        command = ['gh', 'api', '-H', 'X-GitHub-Api-Version: 2022-11-28', path, *args]
        return subprocess.run(command, capture_output=True, text=True, check=True).stdout

    def latest(self):
        result = json.loads(self.api(f'{API}/latest'))
        if not re.fullmatch(r'v[0-9]+(?:\.[0-9]+){1,2}', result['tag_name']) or result['prerelease'] or result['draft']:
            raise ValueError('Latest application release is not isolated.')
        return result['id']

    def release(self, revision):
        # Include a draft from an interrupted first publication.
        pages = json.loads(self.api(f'{API}?per_page=100', '--paginate', '--slurp'))
        releases = [r for page in pages for r in page if r['tag_name'] == TAG]
        if len(releases) > 1:
            raise ValueError('Ambiguous website release.')
        return releases[0] if releases else json.loads(self.api(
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
    raise ValueError('Previous website bytes persisted beyond the public verification retry limit.')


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


def verify_canonical(github, release, asset, scratch, *, public, expected=None, outgoing=None):
    manifest = verified(github, asset, scratch, expected=expected, public=public, outgoing=outgoing)
    require_title(github, release, manifest)


def restore_previous(github, release, assets, scratch):
    old = assets[PREVIOUS]
    original = verified(github, old, scratch)
    outgoing = verified_outgoing(github, assets.get(CANONICAL) or assets.get(NEXT), scratch)
    if CANONICAL in assets:
        if NEXT in assets:
            raise ValueError('Ambiguous interrupted website promotion; retain all assets.')
        github.rename(assets[CANONICAL], NEXT)
    expose_canonical(github, release, old, original)
    verify_canonical(github, release, old, scratch, public=not release['draft'], outgoing=outgoing)


def recover(github, release, scratch, app):
    assets = indexed(github, release)
    old, canonical = assets.get(PREVIOUS), assets.get(CANONICAL)
    if old:
        if canonical and NEXT in assets:
            raise ValueError('Ambiguous interrupted website promotion; retain all assets.')
        # A candidate on a draft cannot pass anonymous verification. Restore
        # the previous package before attempting a normal promotion.
        if not canonical or release['draft']:
            restore_previous(github, release, assets, scratch)
        else:
            try:
                verify_canonical(github, release, canonical, scratch, public=True,
                                 outgoing=verified_outgoing(github, old, scratch))
            except (ValueError, OSError, BadZipFile, subprocess.SubprocessError):
                restore_previous(github, release, assets, scratch)
            else:
                if github.latest() != app:
                    raise ValueError('Latest application release changed during website recovery.')
                github.delete(old)
    elif canonical:
        # This includes interruption after restoring the canonical name.
        # Validate before discarding the staged ZIP; do not retitle in place.
        verify_canonical(github, release, canonical, scratch, public=not release['draft'],
                         outgoing=verified_outgoing(github, assets.get(NEXT), scratch))
    assets = indexed(github, release)
    if NEXT in assets:
        github.delete(assets[NEXT])
    return indexed(github, release).get(CANONICAL)


def promote(github, archive, revision, scratch, *, approved_version=None):
    planned = package_manifest(archive, revision)
    if approved_version is not None and planned.get('website_version') != approved_version:
        raise ValueError('Website package does not carry the approved website version.')
    app = github.latest()
    release = github.release(revision)
    if release['tag_name'] != TAG or release.get('immutable') is not False or not release['prerelease']:
        raise ValueError('The dedicated release is not a mutable, non-latest release.')
    old = recover(github, release, scratch, app)
    expected = sha256(archive)
    if old and old.get('digest') == 'sha256:' + expected and not release['draft']:
        if github.latest() != app:
            raise ValueError('Latest application release changed during website publication.')
        return  # Recovery already verified both the canonical bytes and title.
    candidate = github.upload(release, archive)
    verified(github, candidate, scratch, expected=expected)
    try:
        if old:
            github.rename(old, PREVIOUS)
        expose_canonical(github, release, candidate, planned)
        if release['draft']:
            github.undraft(release)
        verify_canonical(github, release, candidate, scratch, expected=expected, public=True,
                         outgoing=identity(old) if old else None)
        if github.latest() != app:
            raise ValueError('Latest application release changed during website publication.')
    except Exception:
        # Query by ID/name again. A lost response may still have applied the rename or title.
        assets = indexed(github, release)
        if old and PREVIOUS in assets and assets[PREVIOUS]['id'] == old['id']:
            if CANONICAL in assets and assets[CANONICAL]['id'] != candidate['id']:
                raise ValueError('Unexpected canonical website asset; retain all assets.')
            restore_previous(github, release, assets, scratch)
        elif not old and CANONICAL in assets and assets[CANONICAL]['id'] == candidate['id']:
            github.rename(candidate, NEXT)
        raise
    if old:
        github.delete(old)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package', type=Path)
    parser.add_argument('revision')
    args = parser.parse_args()
    if (os.environ.get('GITHUB_REPOSITORY') != REPOSITORY or os.environ.get('GITHUB_EVENT_NAME') != 'workflow_dispatch'
            or os.environ.get('GITHUB_REF') != 'refs/heads/main'
            or os.environ.get('GITHUB_ACTOR') != 'sdelnevo' or os.environ.get('GITHUB_ACTOR_ID') != '23073374'
            or os.environ.get('GITHUB_TRIGGERING_ACTOR') != 'sdelnevo' or os.environ.get('GITHUB_SHA') != args.revision):
        raise SystemExit('Publication requires Steve’s dispatch for the exact protected main revision.')
    with tempfile.TemporaryDirectory() as temporary:
        promote(GitHub(), args.package, args.revision, Path(temporary) / 'read-back.zip',
                approved_version=read_website_version(Path(__file__).resolve().parent))


if __name__ == '__main__':
    main()
