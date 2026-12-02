"""Controlled homepage/feature introduction fixtures, not complete pages."""

from html import escape
import re

from versions import VERSIONS

from template_contract import Document, TemplateError, replace_plain_text


FEATURE_IMAGE = {'device-inventory': 'devices-inventory',
                 'ip-address-management': 'ipam-address-grid',
                 'network-racks': 'racks-front-read-only',
                 'users-and-permissions': 'roles-directory',
                 'staff-and-departments': 'staff-directory-administrator',
                 'it-assets-and-stock': 'stock-overview-card-v22',
                 'suppliers-and-purchasing': 'purchasing-journey',
                 'equipment-lifecycle': 'lifecycle-boundaries-and-retired',
                 'it-service-desk': 'service-desk-overview-v22'}


class Spans(Document):
    def handle_starttag(self, tag, attrs):
        opening = self.source_offset()
        super().handle_starttag(tag, attrs)
        self.elements[-1]['opening'] = opening


def one(doc, selector):
    doc.expect({selector: 1})
    return doc.select(selector)[0]


def opening(source, selector, attrs):
    doc = Spans(source)
    el = one(doc, selector)
    start, end = el['opening'], el['start']
    # Reserialise only the selected opening tag; all other bytes are preserved.
    tail = '/>' if source[start:end].endswith('/>') else '>'
    tag = '<' + el['tag'] + ''.join(' ' + name if value is None else
                                  ' ' + name + '="' + escape(value) + '"'
                                  for name, value in attrs.items()) + tail
    return source[:start] + tag + source[end:]


def image_path(image, expected_id, home):
    if (image['id'] != expected_id or image['sourceVersion'] != '2.2'
            or image['theme'] != 'light' or 'approvedDerivative' in image
            or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', expected_id)
            or any(type(image[k]) is not int or image[k] <= 0 for k in ('width', 'height'))
            or not all(isinstance(image[k], str) and image[k].strip() for k in ('alt', 'caption'))):
        raise TemplateError('Expected the verified original light-theme image record')
    return ('' if home else '../../') + 'assets/v2.2/' + expected_id + '.png'


def picture(source, image, expected_id, home=False):
    """Map a previously verified original into an existing display-only figure.

    Does not copy or verify binary assets; the caller must do that first.
    The equal raster ratio prevents reusing an older screenshot crop.
    """
    figure = '#home .v21-hero-shot' if home else '.feature-content-main .screenshot'
    selector = figure + ' img'
    doc = Spans(source)
    el = one(doc, selector)
    one(doc, figure + ' figcaption')
    if any(parent['tag'] == 'a' for parent in el['parents']):
        raise TemplateError('Expected display-only screenshot')
    attrs = dict(el['attrs'])
    if not {'src', 'alt'} <= attrs.keys() or ('width' in attrs) != ('height' in attrs):
        raise TemplateError('Unexpected screenshot attributes')
    attrs.update(src=image_path(image, expected_id, home), alt=image['alt'])
    if 'width' in attrs:
        attrs.update(width=str(image['width']), height=str(image['height']))
    wrappers = doc.select(figure + ' .screenshot-viewport')
    expected_wrappers = 0 if home or expected_id == 'roles-directory' else 1
    if len(wrappers) != expected_wrappers:
        raise TemplateError('Unexpected screenshot viewport count')
    if wrappers:
        wrapper = wrappers[0]
        if not any(parent is wrapper for parent in el['parents']):
            raise TemplateError('Screenshot outside its expected viewport')
        wrap_attrs = dict(wrapper['attrs'])
        if not re.fullmatch(r'aspect-ratio:[0-9]+ / [0-9]+', wrap_attrs.get('style', '')):
            raise TemplateError('Unexpected screenshot viewport style')
        wrap_attrs['style'] = f"aspect-ratio:{image['width']} / {image['height']}"
        source = opening(source, figure + ' .screenshot-viewport', wrap_attrs)
    source = opening(source, selector, attrs)
    return replace_plain_text(source, figure + ' figcaption', image['caption'])


def homepage_hero(source, release, hero, image, *, published=False):
    """Representative hero only. Not a complete candidate homepage."""
    if (release['version'] not in VERSIONS or release['status'] != ('published' if published else 'draft')
            or release['publishedReleaseUrl'] != (f'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v{release["version"]}' if published else None) or hero['tagline'] != 'tagline'
            or hero['secondaryTarget'] != 'showcase' or hero['imageId'] != 'hero-dashboard'):
        raise TemplateError('Unexpected draft hero contract')
    doc = Spans(source)
    doc.expect({'#home .v21-tag strong': 3, '#home .v21-hero-actions a': 2})
    # The approved slogan and its emphasis must remain intact.
    if release['sloganParts'] != ['Your Infrastructure.', 'Your Users.', 'Your Data.']:
        raise TemplateError('Changed slogan requires a separate mapping decision')
    tag = one(doc, '#home .v21-tag')
    if source[tag['start']:tag['end']] != 'Your <strong>Infrastructure</strong>. Your <strong>Users</strong>. Your <strong>Data</strong>.':
        raise TemplateError('Unexpected slogan markup')
    primary = one(doc, '#home .v21-hero-actions a.primary')
    if primary['attrs'].get('href') != 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.1':
        raise TemplateError('Unexpected baseline primary action')
    secondary = one(doc, '#home .v21-hero-actions a.secondary')
    if secondary['attrs'].get('href') != '#showcase':
        raise TemplateError('Unexpected secondary destination')
    attrs = dict(primary['attrs'])
    if published:
        attrs['href'] = release['publishedReleaseUrl']
    else:
        attrs = {k: v for k, v in attrs.items() if k not in ('href', 'target', 'rel')}
        attrs['aria-disabled'] = 'true'
    source = opening(source, '#home .v21-hero-actions a.primary', attrs)
    for selector, value in (('#home .eyebrow', hero['eyebrow']), ('#home h1', hero['headline']),
                            ('#home .v21-hero-description', hero['description']),
                            ('#home .v21-hero-actions a.primary', hero['primaryLabel'] + ('' if published else f' — v{release["version"]} Unreleased')),
                            ('#home .v21-hero-actions a.secondary', hero['secondaryLabel'] + ' ↓')):
        source = replace_plain_text(source, selector, value)
    return picture(source, image, hero['imageId'], home=True)


def feature_intro(source, feature, image, *, version="2.2"):
    """Map a feature hero and screenshot into an approved template."""
    expected_id = FEATURE_IMAGE.get(feature['slug'])
    extras = {'network-racks': ['v221-rack-confirmation-candidate', 'v221-rack-rails-candidate'],
              'users-and-permissions': ['v221-personal-details', 'v221-unsaved-personal-details', 'v221-sign-in-restricted-candidate']}
    if version not in VERSIONS or expected_id is None or feature['images'] != [expected_id] + (extras.get(feature['slug'], []) if version == '2.2.1' else []):
        raise TemplateError('Unexpected feature image contract')
    doc = Spans(source)
    heading = one(doc, '.hero h1')
    highlight = one(doc, '.hero h1 .hero-highlight')
    if (highlight['tag'] != 'span' or highlight['parents'][-1] is not heading
            or '<' in source[heading['start']:highlight['opening']]
            or '<' in source[highlight['start']:highlight['end']]
            or source[highlight['end']:heading['end']] != '</span>'):
        raise TemplateError('Unexpected structured feature heading')
    value = feature['hero']
    # Retain the existing emphasis element, even when provisional copy has no
    # highlighted words. No new emphasis wording is chosen here.
    text = escape(value['heading'], quote=False)
    if value['highlight']:
        text += ' '
    text += source[highlight['opening']:highlight['start']] + escape(value['highlight'], quote=False) + '</span>'
    source = source[:heading['start']] + text + source[heading['end']:]
    source = replace_plain_text(source, '.hero p', value['description'])
    return picture(source, image, expected_id)
