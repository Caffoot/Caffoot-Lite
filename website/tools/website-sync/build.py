"""Build the published Caffoot Lite website from a single clean checkout."""

import argparse
from pathlib import Path
import re
import shutil
from importlib.metadata import version

from inputs import _git, verify_checkout, source_file
from references import load_and_check
from guide_preview import require
from template_contract import check_baseline
from pages_preview import render_pages
from documentation_preview import complete_pages
from privacy_preview import add_privacy
from discovery import specimens
from versions import page_count


PUBLIC_PATH = re.compile(
    r'(?:index\\.html|faq/index\\.html|privacy/index\\.html|'
    r'(?:features|documentation)(?:/[a-z0-9]+(?:[.-][a-z0-9]+)*)*/index\\.html|'
    r'assets/(?:[a-zA-Z0-9][a-zA-Z0-9._-]*/)*[a-zA-Z0-9][a-zA-Z0-9._-]*'
    r'\\.(?:png|webp|jpg|jpeg|ico|css|js)|sitemap\\.xml|llms\\.txt|robots\\.txt)\\Z'
)


def build(output):
    app = Path(__file__).resolve().parents[3]
    site = app / 'website'
    revision = _git(app, 'rev-parse', 'HEAD')
    app = verify_checkout(app, revision)
    output = Path(output).resolve()
    require(not output.is_relative_to(app) and output.parent.is_dir()
            and not output.exists(), 'Choose a new output directory outside the repository')
    require(version('markdown-it-py') == '4.3.0' and version('mdurl') == '0.1.2',
            'Install the required versions from requirements.txt')
    release_version = '2.2.1'
    bundle = load_and_check(app, site, revision, release_version)
    check_baseline(site)
    outputs, records = render_pages(bundle, app, site, published=True)
    outputs, records = complete_pages(bundle, app, site, outputs, records, revision, published=True)
    outputs, records = add_privacy(bundle, site, outputs, records, published=True)
    discovery, _ = specimens(bundle, outputs, published=True)
    require(set(discovery) == {'sitemap.xml', 'llms.txt'}
            and not (set(discovery) & set(outputs)), 'Unexpected discovery files')
    outputs.update(discovery)
    outputs['robots.txt'] = source_file(site, 'robots.txt').read_bytes()
    require(sum(name.endswith('.html') for name in outputs) == page_count(release_version, True),
            'Incorrect number of website pages')
    require(all(PUBLIC_PATH.fullmatch(name) and isinstance(data, bytes)
                for name, data in outputs.items())
            and len({name.casefold() for name in outputs}) == len(outputs),
            'Invalid or colliding output paths')
    # Write only checked public files. Never modify the source or live site.
    output.mkdir(exist_ok=False)
    try:
        for name, data in sorted(outputs.items()):
            target = output / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('xb') as stream:
                stream.write(data)
    except BaseException:
        shutil.rmtree(output)
        raise
    print(f'Built {page_count(release_version, True)} pages from {revision}: {output}')
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True,
                        help='New directory outside the repository')
    args = parser.parse_args()
    try:
        build(args.output)
    except (ValueError, OSError, KeyError, StopIteration) as exc:
        parser.exit(1, f'Website build stopped: {exc}\\n')


if __name__ == '__main__':
    main()
