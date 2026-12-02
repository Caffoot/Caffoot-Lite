"""Canonical discovery files: private specimens in preview mode, public in publication mode."""
from versions import documentation_root, guide_prefix, page_count

from html import unescape
import json
import re
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from intro_fixture import Spans
from metadata import Head, ORIGIN, ROUTE
from pages_preview import PAGES
from preview_release import require_release, StructuredData
from guide_preview import require
from references import png_dimensions

PRIVATE_NAMES = {'sitemap.xml', 'llms.txt'}


def inventory(bundle, *, privacy=False):
    """Use the existing marketing inventory and authoritative guide routes."""
    version = bundle['release']['version']
    root = documentation_root(version)
    routes = ['/' if p == 'index.html' else '/' + p[:-10] for p in PAGES]
    routes += ['/documentation/', root, '/faq/']
    require(all(re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', g['slug']) for g in bundle['documentation']['guides']), 'Unsafe guide slug')
    routes += [root + g['slug'] + '/' for g in bundle['documentation']['guides']]
    if version == '2.2.1':
        from references import GUIDE_FILES
        routes += ['/documentation/v2.2/'] + ['/documentation/v2.2/' + slug + '/' for slug in GUIDE_FILES]
    if privacy: routes.append('/privacy/')
    require(len(routes) == len(set(routes)) == page_count(version, privacy) and all(ROUTE.fullmatch(r) for r in routes),
            'Invalid or duplicate discovery route inventory')
    return sorted(routes)


def audit_heads(outputs, routes, *, published=False, version="2.2"):
    """Check all rendered heads and actual local social rasters, without a browser."""
    paths = {r.lstrip('/') + 'index.html': r for r in routes}
    require({p for p in outputs if p.endswith('.html')} == set(paths), 'Head inventory mismatch')
    result = {}; titles = set(); descriptions = set()
    for path, route in sorted(paths.items()):
        source = outputs[path].decode(); head = Head(source); doc = Spans(source)
        def value(key):
            require(key in head.tags, 'Missing head field: ' + key)
            start, end = head.tags[key]
            tag = Spans(source[start:end]).elements[0]
            if key == 'title': return unescape(source[tag['start']+start:tag['end']+start])
            return tag['attrs'].get('href' if key == 'canonical' else 'content', '')
        title = value('title'); description = value('description')
        require(title.endswith(' | Caffoot Lite') and title not in titles and description.strip()
                and description not in descriptions, 'Empty, unbranded or duplicate SEO wording: ' + path)
        titles.add(title); descriptions.add(description)
        require(value('canonical') == value('og:url') == ORIGIN + route, 'Canonical/social URL mismatch')
        require(value('robots') == ('index,follow' if published else 'noindex,nofollow'), 'Unexpected robots directive')
        require(value('og:type') == 'website' and value('twitter:card') == 'summary_large_image', 'Unexpected social type/card')
        require(value('og:title') == value('twitter:title') and value('og:title').strip()
                and value('og:description') == value('twitter:description')
                and value('og:description').strip(), 'Incomplete social wording')
        image = value('og:image'); require(image == value('twitter:image') and image.startswith(ORIGIN + '/assets/'), 'Unsafe social image')
        asset = image[len(ORIGIN)+1:]
        require(asset in outputs, 'Missing social raster')
        width, height = png_dimensions(outputs[asset])
        require(value('og:image:width') == str(width) and value('og:image:height') == str(height), 'Social dimensions mismatch')
        require(value('og:image:alt').strip() and value('og:image:alt') == value('twitter:image:alt'), 'Missing social alt')
        if path == 'index.html':
            start, end = StructuredData(source).spans[0]; data = json.loads(source[start:end])
            require(data['@type'] == 'SoftwareApplication' and data['softwareVersion'] == version
                    and ('unreleased' in data['description']) != published and not set(data) & {
                        'offers', 'downloadUrl', 'installUrl', 'aggregateRating', 'review'}, 'Unsafe candidate JSON-LD')
        else:
            require(not any(e['tag']=='script' and e['attrs'].get('type')=='application/ld+json' for e in doc.elements), 'Unexpected schema type')
        result[route] = {'title': title, 'description': description, 'canonical': value('canonical'),
                         'socialTitle': value('og:title'), 'socialDescription': value('og:description'),
                         'image': image, 'imageAlt': value('og:image:alt'), 'width': width, 'height': height,
                         'robots': value('robots'), 'htmlBytes': len(outputs[path])}
    return result


def specimens(bundle, outputs, *, published=False):
    """Use reviewed source wording; draft output remains explicitly private."""
    version = bundle['release']['version']
    require_release(bundle['release'], published)
    routes = inventory(bundle, privacy='privacy/index.html' in outputs)
    heads = audit_heads(outputs, routes, published=published, version=bundle['release']['version'])
    root = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    if not published:
        root.append(ET.Comment(f' PRIVATE FUTURE-RELEASE REVIEW SPECIMEN; v{version} is unreleased. Do not publish or submit. '))
    for route in routes:
        ET.SubElement(ET.SubElement(root, 'url'), 'loc').text = ORIGIN + route
    ET.indent(root)
    sitemap = ET.tostring(root, encoding='utf-8', xml_declaration=True) + b'\n'
    release = bundle['release']; install = bundle['homepage']['install']
    lines = ['# ' + release['productName'], '']
    lines += ([f'[Published v{version} release](' + release['publishedReleaseUrl'] + ')', ''] if published else
              [f'> PRIVATE FUTURE-RELEASE REVIEW SPECIMEN. v{version} is unreleased. Do not publish or submit.', ''])
    lines += [release['summary'], '', '## Release Status And Limitations', '', *release['limitations'], '',
              '## Pages And Guides', '']
    for route in routes:
        h = heads[route]
        lines.append('- [' + h['title'].removesuffix(' | Caffoot Lite') + '](' + ORIGIN + route + '): ' + h['description'])
    lines += ['', '## Installation, Upgrade And Recovery Boundaries', '', install['lead'], '',
              *install['newInstallSteps'], '', install['ownFolderBody'], '', install['upgradeBody'], '',
              '## Earlier Editions', '', install['legacyBody'], '']
    for version in bundle['documentation']['versions']:
        if version['status'] == 'published':
            target = ORIGIN + '/documentation/v' + release['version'] + '/' if version['version'] == release['version'] else release['links'][version['indexTarget']]
            lines.append('- [' + version['label'] + '](' + target + ')')
    lines += ['', '## Community And Maintained Sources', '']
    for key, label in (('repository', 'GitHub Repository'), ('discussions', 'GitHub Discussions'),
                       ('issues', 'Report A Problem'), ('roadmap', 'Roadmap'),
                       ('contributing', 'Contribution Guidance'), ('security', 'Security Guidance'),
                       ('historical21Install', 'v2.1 Installation Instructions'),
                       ('published21', 'Published v2.1 Release'), ('legacySecurity', 'Standalone v1.3.3 Security')):
        lines.append('- [' + label + '](' + release['links'][key] + ')')
    lines += ['', 'llms.txt is supplementary guidance, not a promise of indexing.' + ('' if published else ' Regenerate and reconcile only after verified release and separate approval.'), '']
    llms = '\n'.join(lines)
    # No raw Markdown/HTML injection in this machine-readable review specimen.
    for line in lines:
        require('<script' not in line.lower() and '\x00' not in line, 'Unsafe discovery text')
    for url in re.findall(r'\]\(([^)]+)\)', llms):
        u = urlsplit(url)
        require(u.scheme == 'https' and not u.username and not u.password and not u.query
                and u.hostname in ('caffoot.co.uk', 'github.com'), 'Unsafe discovery link')
        if u.hostname == 'caffoot.co.uk': require(u.path in routes and not u.fragment, 'Unmapped discovery link')
    return {'sitemap.xml': sitemap, 'llms.txt': llms.encode()}, heads
