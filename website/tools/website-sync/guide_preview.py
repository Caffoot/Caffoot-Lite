"""Read guides and verify their images, links and anchors."""

import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

from versions import guide_prefix, documentation_root, guide_count

from inputs import source_file, _unique_object, _invalid_constant

PREFIX = 'docs/how-tos/features-and-instructions/v2.2/'
EVIDENCE = 'docs/development-handovers/evidence/'
ASSET = re.compile(r'/assets/v2\.2/[a-zA-Z0-9][a-zA-Z0-9._/-]*\.png\Z')
HASH = re.compile(r'[0-9a-f]{64}\Z')


class GuidePreviewError(ValueError):
    pass


def require(ok, message):
    if not ok:
        raise GuidePreviewError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_guides(app, documentation):
    """Use the authoritative index and exact validated guide source paths."""
    version = documentation.get('version', '2.2')
    prefix, root = guide_prefix(version), documentation_root(version)
    routes = {prefix + 'README.md': root}
    titles = {prefix + 'README.md': f'v{version} Guide Index'}
    require(len(documentation['guides']) == guide_count(version), 'Incorrect version-specific guide inventory')
    for guide in documentation['guides']:
        path = guide['sourcePath']
        route = root + guide['slug'] + '/'
        require(path.startswith(prefix) and '/' not in path[len(prefix):]
                and path.endswith('.md') and path not in routes
                and re.fullmatch(re.escape(root) + r'[a-z0-9-]+/', route)
                and route not in routes.values(), 'Invalid or duplicate guide destination')
        routes[path] = route
        titles[path] = guide['seoTitle']
    sources, records = {}, {}
    for path in sorted(routes):
        data = source_file(app, path).read_bytes()
        sources[path] = data.decode('utf-8')
        records[path] = {'sha256': digest(data), 'route': routes[path]}
    return sources, routes, titles, records


def verify_guide_images(app, approvals):
    """Read exact private review map; do not infer approval from file presence.

    Supported evidence shapes: structured images[] or captures[] records
    containing file, sha256 and theme. Unknown/ambiguous records stop.
    Approval references must be independently reviewed before supplying this
    map; this offline check does not fetch or certify the owner decision.
    """
    mapping, assets, records, seen = {}, {}, {}, set()
    for path, approval in sorted(approvals.items()):
        require(set(approval) == {'sourceSha256', 'provenancePath', 'approvalReference', 'publicPath'},
                'Invalid private guide image review record')
        provenance = approval['provenancePath']
        destination = approval['publicPath']
        checksum = approval['sourceSha256']
        ref = approval['approvalReference']
        require(path.startswith((PREFIX + 'screenshots/', EVIDENCE)) and path.endswith('.png'),
                'Guide image outside approved source areas')
        require(provenance.endswith('.json') and PurePosixPath(provenance).parent == PurePosixPath(path).parent,
                'Provenance must be adjacent to the original image')
        require(bool(ASSET.fullmatch(destination)) and all(p not in ('', '.', '..') for p in destination[1:].split('/'))
                and destination.casefold() not in seen, 'Invalid or colliding guide asset destination')
        require(bool(HASH.fullmatch(checksum)) and bool(re.fullmatch(
            r'https://github\.com/Caffoot/(?:Caffoot-Lite|Caffoot-Website)/(?:issues|pull)/[0-9]+#issuecomment-[0-9]+', ref)),
            'Explicit hash and reviewed GitHub approval reference required')
        raw = source_file(app, path).read_bytes()
        require(digest(raw) == checksum and raw[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR',
                'Guide image hash or PNG header mismatch')
        evidence_bytes = source_file(app, provenance).read_bytes()
        evidence = json.loads(evidence_bytes.decode('utf-8'), object_pairs_hook=_unique_object,
                              parse_constant=_invalid_constant)
        require(isinstance(evidence, dict), 'Unsupported guide provenance record')
        keys = [k for k in ('images', 'captures') if k in evidence]
        require(len(keys) == 1 and isinstance(evidence[keys[0]], list)
                and all(isinstance(item, dict) for item in evidence[keys[0]]),
                'Unsupported guide provenance record; review explicitly')
        matches = [item for item in evidence[keys[0]] if item.get('file') == PurePosixPath(path).name]
        require(len(matches) == 1 and matches[0].get('sha256') == checksum
                and matches[0].get('theme') == 'light', 'Exact light-image provenance mismatch')
        mapping[path] = destination
        assets[destination[1:]] = raw
        records[path] = {**approval, 'provenanceSha256': digest(evidence_bytes)}
        seen.add(destination.casefold())
    return mapping, assets, records


class Fragment(HTMLParser):
    """Validate emitted IDs and link destinations before staging fixtures."""
    TAGS = set('h1 h2 h3 h4 h5 h6 p a img ul ol li table thead tbody tr th td em strong code pre blockquote hr br'.split())

    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.ids, self.links, self.images = set(), [], []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        require(tag in self.TAGS and len(attrs) == len(dict(attrs)), 'Unexpected rendered markup')
        attrs = dict(attrs)
        permitted = {'id'} if tag.startswith('h') and tag[1:].isdigit() else {
            'a': {'id', 'href', 'title'}, 'img': {'src', 'alt', 'title'},
            'code': {'class'}, 'ol': {'start'}, 'td': {'style'}, 'th': {'style'},
        }.get(tag, set())
        require(set(attrs) <= permitted, 'Unexpected rendered attribute')
        if 'style' in attrs:
            require(attrs['style'] in ('text-align:left', 'text-align:center', 'text-align:right'), 'Unexpected table style')
        if 'id' in attrs:
            require(bool(attrs['id']) and attrs['id'] not in self.ids, 'Duplicate/empty rendered anchor')
            self.ids.add(attrs['id'])
        if tag == 'a' and 'href' in attrs:
            self.links.append(attrs['href'])
        if tag == 'img':
            require(bool(attrs.get('src')) and bool(attrs.get('alt')), 'Missing image source or alternative text')
            self.images.append(attrs['src'])

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_comment(self, data):
        raise GuidePreviewError('Unexpected rendered comment')

    def handle_decl(self, decl):
        raise GuidePreviewError('Unexpected rendered declaration')


def check_fragments(rendered, ids, routes, images, external):
    require(set(rendered) == set(ids) == set(routes), 'Incomplete converted guide set')
    by_route = {route: path for path, route in routes.items()}
    asset_urls, used = set(images.values()), set()
    external_urls = set(external.values())
    for path, html in rendered.items():
        fragment = Fragment(html)
        require(fragment.ids == ids[path], 'Rendered anchor inventory mismatch')
        for url in fragment.images:
            require(url in asset_urls, 'Unapproved rendered image')
            used.add(url)
        for url in fragment.links:
            if url in asset_urls:
                used.add(url)
                continue
            if url in external_urls:
                require(urlsplit(url).scheme == 'https', 'Unapproved external scheme')
                continue
            target = urlsplit(url)
            route = target.path or routes[path]
            require(not (target.scheme or target.netloc or target.query) and route in by_route
                    and (not target.fragment or unquote(target.fragment) in ids[by_route[route]]),
                    'Unresolved rendered guide link')
    require(used == asset_urls, 'Unused or missing approved guide asset')

