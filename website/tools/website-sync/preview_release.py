"""Draft-only release metadata and installation fixture safeguards."""

import json
import re
from html import escape
from html.parser import HTMLParser

from versions import VERSIONS

from metadata import ORIGIN, IMAGE, preview_head
from runtime_contract import js, patch_legacy_metadata


class PreviewError(ValueError):
    pass


class StructuredData(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.offsets = [0] + [m.end() for m in re.finditer('\n', source)]
        self.start = None
        self.spans = []
        self.feed(source)
        self.close()
        if self.start is not None or len(self.spans) != 1:
            raise PreviewError('Expected one complete JSON-LD script')

    def position(self):
        line, col = self.getpos()
        return self.offsets[line - 1] + col

    def handle_starttag(self, tag, attrs):
        if tag == 'script' and dict(attrs).get('type') == 'application/ld+json':
            if len(attrs) != len(dict(attrs)) or self.start is not None:
                raise PreviewError('Ambiguous JSON-LD script')
            self.start = self.position() + len(self.get_starttag_text())

    def handle_endtag(self, tag):
        if tag == 'script' and self.start is not None:
            self.spans.append((self.start, self.position()))
            self.start = None


def require_draft(release):
    if (release.get('version') not in VERSIONS or release.get('status') != 'draft'
            or release.get('publishedReleaseUrl') is not None):
        raise PreviewError('Only approved unreleased fixture input is supported')


def require_release(release, published=False):
    if not published:
        require_draft(release)
    elif (release.get('version') not in VERSIONS or release.get('status') != 'published'
          or release.get('publishedReleaseUrl') != f'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v{release["version"]}'):
        raise PreviewError('Expected verified published v2.2 content')


def preview_structured_data(source, release, features, image_path, *, published=False):
    """Replace the existing homepage SoftwareApplication object only.

    Input must already have passed the approved content/reference checks.
    Do not advertise a download or offer for the unreleased candidate.
    This helper is not publication verification.
    """
    require_release(release, published)
    if not IMAGE.fullmatch(image_path):
        raise PreviewError('Invalid social image path')
    start, end = StructuredData(source).spans[0]
    try:
        old = json.loads(source[start:end])
    except ValueError as exc:
        raise PreviewError('Malformed baseline JSON-LD') from exc
    if not isinstance(old, dict) or old.get('@type') != 'SoftwareApplication':
        raise PreviewError('Unexpected structured data type')
    by_id = {item['id']: item for item in features['features']}
    ids = release['supportedFeatures']
    if len(by_id) != len(features['features']) or len(ids) != len(set(ids)) or set(ids) != set(by_id):
        raise PreviewError('Feature inventory mismatch')
    value = {
        '@context': 'https://schema.org', '@type': 'SoftwareApplication',
        'name': release['productName'], 'url': ORIGIN + '/',
        'applicationCategory': release['softwareCategory'],
        'operatingSystem': ', '.join(release['platforms']),
        'description': release['summary'] + ('' if published else f' v{release["version"]} is unreleased.'),
        'softwareHelp': ORIGIN + f'/documentation/v{release["version"]}/',
        'license': release['licenceUrl'], 'softwareVersion': release['version'],
        'image': ORIGIN + '/' + image_path,
        'featureList': [by_id[ident]['cardTitle'] for ident in ids],
        'publisher': {'@type': 'Organization', 'name': 'Caffoot', 'url': ORIGIN + '/'},
        'sameAs': [release['links']['repository']],
    }
    return source[:start] + js(value) + source[end:]


def preview_home_head(source, bundle, image_path, image, *, published=False):
    """Compose tested head and legacy metadata helpers; not a complete page."""
    require_release(bundle['release'], published)
    source = preview_head(source, bundle['homepage']['seo'], '/', image_path, image, published=published)
    source = preview_structured_data(source, bundle['release'], bundle['features'], image_path, published=published)
    return patch_legacy_metadata(source, bundle['homepage'], bundle['features'])


def draft_install_fixture(release, install):
    """Representative non-actionable status fragment, not a new page design.

    Final install layout remains a later-batch decision. Do not accept or
    render official YAML, a clipboard button or release link in draft mode.
    """
    require_draft(release)
    return ('<section id="install"><div class="sectionhead">'
            '<span class="kicker">' + escape(install['kicker']) + '</span>'
            '<h2>' + escape(install['heading']) + '</h2>'
            '<p class="lead">' + escape(install['lead']) + '</p>'
            '</div></section>')
