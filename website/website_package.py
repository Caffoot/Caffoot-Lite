"""Build and check the public website ZIP; never extract unverified entries."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

MANIFEST = 'manifest.json'
LIMIT = 256 * 1024 * 1024
COUNT = 5000
ROOT_FILES = {'index.html', '404.html', 'favicon.ico', 'robots.txt', 'sitemap.xml', 'llms.txt'}
PUBLIC_DIRS = {'about', 'assets', 'documentation', 'faq', 'features', 'install', 'privacy'}
EXTENSIONS = {'.html', '.css', '.js', '.json', '.svg', '.png', '.webp', '.jpg', '.jpeg', '.ico', '.woff2', '.txt', '.xml'}
IDENTITY = re.compile(r'[0-9a-f]{40}')
PUBLIC_NAME = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]*')


def sha256(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def public_path(name):
    parts = PurePosixPath(name).parts
    return (bool(parts) and '/'.join(parts) == name
            and all(PUBLIC_NAME.fullmatch(part) and not part.startswith('.') for part in parts)
            and (name in ROOT_FILES or re.fullmatch(r'[a-f0-9]{32}\.txt', name)
                 or (len(parts) > 1 and parts[0] in PUBLIC_DIRS
                     and PurePosixPath(name).suffix.lower() in EXTENSIONS)))


def inventory(directory, *, modes=False):
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError('Expected a real website directory.')
    files = {}
    size = 0
    for root, dirs, names in os.walk(directory, onerror=raise_error):
        folder = Path(root)
        if modes and stat.S_IMODE(folder.stat().st_mode) != 0o755:
            raise ValueError('Unexpected public directory permissions.')
        for child in dirs:
            path = folder / child
            if path.is_symlink() or not path.is_dir():
                raise ValueError('Unexpected public directory object.')
        for name in names:
            path = folder / name
            relative = path.relative_to(directory).as_posix()
            info = path.lstat()
            if not public_path(relative) or not stat.S_ISREG(info.st_mode):
                raise ValueError(f'Unexpected public file: {relative}')
            if modes and stat.S_IMODE(info.st_mode) != 0o644:
                raise ValueError(f'Unexpected public file permissions: {relative}')
            size += info.st_size
            if len(files) >= COUNT - 1 or size > LIMIT:
                raise ValueError('Website tree exceeds publication limits.')
            files[relative] = sha256(path)
    if not ROOT_FILES <= files.keys():
        raise ValueError('Incomplete website.')
    expected_dirs = {parent.as_posix() for name in files for parent in PurePosixPath(name).parents if parent.parts}
    actual_dirs = {path.relative_to(directory).as_posix() for path in directory.rglob('*') if path.is_dir()}
    if expected_dirs != actual_dirs:
        raise ValueError('Unexpected empty public directories.')
    return files


def raise_error(error):
    raise error


def write_package(directory, output, revision):
    if not IDENTITY.fullmatch(revision):
        raise ValueError('Expected a complete source revision.')
    files = inventory(directory)
    manifest = {'format': 1, 'revision': revision, 'files': files}
    with ZipFile(output, 'x', compression=ZIP_DEFLATED) as archive:
        archive.writestr(ZipInfo(MANIFEST), json.dumps(manifest, sort_keys=True), compress_type=ZIP_DEFLATED)
        for name in sorted(files):
            # Do not carry host file modes or timestamps into the package.
            archive.writestr(ZipInfo('site/' + name), (directory / name).read_bytes(), compress_type=ZIP_DEFLATED)
    return manifest


def unique_keys(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError('Duplicate website manifest field.')
    return result


def extract_package(archive_path, output, expected_revision=None):
    with ZipFile(archive_path) as archive:
        members = archive.infolist()
        if len(members) > COUNT or sum(entry.file_size for entry in members) > LIMIT:
            raise ValueError('Website ZIP exceeds publication limits.')
        names = {entry.filename for entry in members}
        if len(names) != len(members) or MANIFEST not in names:
            raise ValueError('Missing manifest or duplicate entries.')
        for entry in members:
            kind = stat.S_IFMT(entry.external_attr >> 16)
            if (kind not in (0, stat.S_IFREG) or entry.is_dir() or entry.flag_bits & 1
                    or entry.orig_filename != entry.filename):
                raise ValueError('Unexpected ZIP object.')
            if entry.filename != MANIFEST and not (
                entry.filename.startswith('site/') and public_path(entry.filename[5:])
            ):
                raise ValueError('Unexpected ZIP path.')
        manifest = json.loads(archive.read(MANIFEST), object_pairs_hook=unique_keys)
        if (not isinstance(manifest, dict) or set(manifest) != {'format', 'revision', 'files'}
                or type(manifest['format']) is not int or manifest['format'] != 1):
            raise ValueError('Invalid website manifest.')
        revision, files = manifest['revision'], manifest['files']
        if not isinstance(revision, str) or not IDENTITY.fullmatch(revision) or (expected_revision and revision != expected_revision):
            raise ValueError('Website revision mismatch.')
        if not isinstance(files, dict) or names != {MANIFEST} | {'site/' + name for name in files}:
            raise ValueError('Manifest file list mismatch.')
        if not ROOT_FILES <= files.keys():
            raise ValueError('Incomplete website.')
        for name, expected in files.items():
            data = archive.read('site/' + name)
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError(f'Website file checksum mismatch: {name}')
            path = output / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open('xb') as stream:
                stream.write(data)
    if inventory(output) != files:
        raise ValueError('Extraction verification failed.')
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path)
    parser.add_argument('archive', type=Path)
    parser.add_argument('revision')
    args = parser.parse_args()
    before = write_package(args.site, args.archive, args.revision)
    with tempfile.TemporaryDirectory() as directory:
        after = extract_package(args.archive, Path(directory), args.revision)
    if before != after:
        raise ValueError('Website package read-back mismatch.')
    print(f"Verified {len(after['files'])} public files; ZIP SHA-256: {sha256(args.archive)}")


if __name__ == '__main__':
    main()
