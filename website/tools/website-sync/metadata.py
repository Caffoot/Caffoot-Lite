"""Controlled preview head metadata, not a complete page renderer."""

from html import escape
from html.parser import HTMLParser
import re


class MetadataError(ValueError):
    pass


ORIGIN = 'https://caffoot.co.uk'
ROUTE = re.compile(r'/(?:[a-z0-9]+(?:[.-][a-z0-9]+)*/)*\Z')
IMAGE = re.compile(r'assets/(?:[a-zA-Z0-9][a-zA-Z0-9._-]*/)*[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:png|webp|jpg|jpeg)\Z')


class Head(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.offsets = [0] + [m.end() for m in re.finditer('\n', source)]
        self.inside = False
        self.closed = False
        self.tags = {}
        self.title = None
        self.end = None
        self.feed(source)
        self.close()
        if not self.closed or self.inside or self.title is not None:
            raise MetadataError('Missing or incomplete head/title')

    def position(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def add(self, key, start, end):
        if key in self.tags:
            raise MetadataError(f'Duplicate head destination: {key}')
        self.tags[key] = (start, end)

    def handle_starttag(self, tag, attrs):
        if tag == 'head':
            if self.inside or self.closed:
                raise MetadataError('Duplicate head')
            self.inside = True
        if not self.inside:
            return
        if self.title is not None:
            raise MetadataError('Unexpected markup in title')
        if len(attrs) != len(dict(attrs)):
            raise MetadataError('Duplicate head attribute')
        attrs = dict(attrs)
        start = self.position()
        end = start + len(self.get_starttag_text())
        if tag == 'title':
            self.title = (start, end)
        elif tag == 'meta':
            key = attrs.get('name') or attrs.get('property')
            if key:
                self.add(key, start, end)
        elif tag == 'link' and attrs.get('rel') == 'canonical':
            self.add('canonical', start, end)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if not self.inside:
            return
        if tag == 'title':
            if self.title is None:
                raise MetadataError('Unexpected closing title')
            self.add('title', self.title[0], self.position() + len('</title>'))
            self.title = None
        elif tag == 'head':
            if self.title is not None:
                raise MetadataError('Unclosed title')
            self.end = self.position()
            self.inside = False
            self.closed = True


def preview_head(source, seo, route, image_path, image, *, published=False):
    """Map validated SEO/image fields to existing head tags only.

    Caller must establish approved route, actual asset and draft isolation.
    JSON-LD, body, stylesheet and scripts are not changed by this helper;
    incomplete pages must not be staged as a candidate site.
    """
    if not ROUTE.fullmatch(route) or not IMAGE.fullmatch(image_path):
        raise MetadataError('Invalid route or local social asset path')
    if seo['socialImageId'] != image['id']:
        raise MetadataError('Social image reference mismatch')
    if not seo['title'].endswith(' | Caffoot Lite'):
        raise MetadataError('Unbranded title')
    if any(type(image[k]) is not int or image[k] <= 0 for k in ('width', 'height')):
        raise MetadataError('Invalid social raster dimensions')
    doc = Head(source)
    canonical = ORIGIN + route
    image_url = ORIGIN + '/' + image_path
    title = seo.get('socialTitle', seo['title'])
    description = seo.get('socialDescription', seo['description'])
    values = {'description': seo['description'], 'og:title': title,
              'og:description': description, 'og:url': canonical,
              'og:image': image_url, 'og:image:alt': image['alt'],
              'twitter:title': title, 'twitter:description': description,
              'twitter:image': image_url, 'twitter:image:alt': image['alt']}
    changes = {'title': '<title>' + escape(seo['title'], quote=False) + '</title>',
               'canonical': '<link rel="canonical" href="' + escape(canonical) + '"/>'}
    dimensions = ('og:image:width', 'og:image:height')
    if any(k in doc.tags for k in dimensions):
        if not all(k in doc.tags for k in dimensions):
            raise MetadataError('Incomplete social dimension pair')
        values.update(zip(dimensions, (str(image['width']), str(image['height']))))
    robots = 'index,follow' if published else 'noindex,nofollow'
    if 'robots' in doc.tags:
        values['robots'] = robots
    for key, value in values.items():
        attr = 'property' if key.startswith('og:') else 'name'
        changes[key] = f'<meta {attr}="{key}" content="{escape(value)}"/>'
    missing = set(changes) - set(doc.tags)
    if missing:
        raise MetadataError(f'Missing head destinations: {sorted(missing)}')
    spans = [(doc.tags[k][0], doc.tags[k][1], value) for k, value in changes.items()]
    if 'robots' not in doc.tags:
        spans.append((doc.end, doc.end, f'<meta name="robots" content="{robots}"/>'))
    if not any(k in doc.tags for k in dimensions):
        spans.append((doc.end, doc.end, ''.join(
            f'<meta property="{key}" content="{image[field]}"/>'
            for key, field in zip(dimensions, ('width', 'height')))))
    for start, end, value in sorted(spans, reverse=True):
        source = source[:start] + value + source[end:]
    return source
