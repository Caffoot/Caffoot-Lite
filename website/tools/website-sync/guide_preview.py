"""Read guides and verify their images, links and anchors."""

import hashlib
import re
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit

from versions import guide_prefix, documentation_root, guide_count

from inputs import source_file
from guide_markdown import parser, walk, clean_url, local_path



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


def load_guide_images(app, sources):
    """Copy only local PNGs linked by the published guides."""
    md = parser()
    paths = set()
    for guide, source in sources.items():
        for token in walk(md.parse(source)):
            if token.type not in ('image', 'link_open'):
                continue
            url = clean_url(token.attrGet('src' if token.type == 'image' else 'href'))
            if url.scheme or url.netloc or not url.path:
                continue
            path = local_path(guide, url.path)
            if token.type == 'image' or path.lower().endswith('.png'):
                require(not url.query and not url.fragment, 'Invalid guide image URL')
                paths.add(path)

    mapping, assets, records, seen = {}, {}, {}, set()
    current = guide_prefix('2.2.1') + 'screenshots/'
    previous = guide_prefix('2.2') + 'screenshots/'
    for path in sorted(paths):
        require(path.startswith((current, previous, 'docs/development-handovers/evidence/'))
                and path.endswith('.png'), 'Guide image outside screenshot directories: ' + path)
        raw = source_file(app, path).read_bytes()
        require(raw.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR'),
                'Invalid PNG: ' + path)
        checksum = digest(raw)
        # Retain the existing public filenames for both published versions.
        version = '2.2.1' if path.startswith(current) else '2.2'
        identifier = (checksum if path.startswith((current, previous + 'stage-6-7-approved/'))
                      else digest(path.encode('utf-8')))[:12]
        destination = f'/assets/v{version}/guides/{identifier}-{path.rsplit("/", 1)[-1]}'
        require(bool(re.fullmatch(r'/assets/[A-Za-z0-9_./-]+\.png', destination))
                and destination.casefold() not in seen, 'Invalid or colliding guide image destination')
        mapping[path] = destination
        assets[destination[1:]] = raw
        records[path] = {'sourceSha256': checksum, 'publicPath': destination}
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

