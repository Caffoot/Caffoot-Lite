"""Cardinality checks for the existing five HTML templates, without rewriting them."""

from html import escape
from html.parser import HTMLParser
from pathlib import Path
import re


class TemplateError(ValueError):
    pass


VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
SIMPLE = re.compile(r'(?P<tag>[a-z][a-z0-9-]*)?(?P<qual>[.#][a-zA-Z0-9_-]+)?\Z')


class Document(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.offsets = [0]
        for line in source.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.elements = []
        self.stack = []
        self.feed(source)
        self.close()
        if self.stack:
            raise TemplateError('Unclosed element')

    def source_offset(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, attrs):
        if len(attrs) != len(dict(attrs)):
            raise TemplateError('Duplicate HTML attribute')
        element = {'tag': tag, 'attrs': dict(attrs), 'parents': tuple(self.stack),
                   'start': self.source_offset() + len(self.get_starttag_text()), 'end': None}
        self.elements.append(element)
        if tag not in VOID:
            self.stack.append(element)

    def handle_startendtag(self, tag, attrs):
        if tag not in VOID:
            raise TemplateError('Unexpected self-closing non-void element')
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if not self.stack or self.stack[-1]['tag'] != tag:
            raise TemplateError(f'Mismatched closing tag: {tag}')
        self.stack.pop()['end'] = self.source_offset()

    def select(self, selector):
        parts = [SIMPLE.fullmatch(part) for part in selector.split()]
        if not parts or any(not m or not m.group(0) for m in parts):
            raise TemplateError(f'Unsupported selector: {selector}')

        def matches(element, part):
            tag, qual = part.group('tag', 'qual')
            if tag and element['tag'] != tag:
                return False
            if not qual:
                return True
            attrs = element['attrs']
            if qual.startswith('#'):
                return attrs.get('id') == qual[1:]
            return qual[1:] in (attrs.get('class') or '').split()

        result = []
        for element in self.elements:
            if not matches(element, parts[-1]):
                continue
            parents = iter(reversed(element['parents']))
            if all(any(matches(parent, part) for parent in parents)
                   for part in reversed(parts[:-1])):
                result.append(element)
        return result

    def expect(self, counts):
        for selector, count in counts.items():
            actual = len(self.select(selector))
            if actual != count:
                raise TemplateError(f'{selector}: expected {count}, found {actual}')


def replace_plain_text(source, selector, value):
    """Replace exactly one text-only element; leave all other bytes untouched."""
    doc = Document(source)
    doc.expect({selector: 1})
    element = doc.select(selector)[0]
    if element['end'] is None or element['tag'] in {'script', 'style'}:
        raise TemplateError('Not a text destination')
    start, end = element['start'], element['end']
    if '<' in source[start:end]:
        raise TemplateError('Destination contains markup; use an explicit structured mapping')
    if not isinstance(value, str):
        raise TemplateError('Expected plain text')
    return source[:start] + escape(value, quote=False) + source[end:]


HOME = {s: 1 for s in '''#home .eyebrow|#home h1|#home .v21-tag|#home .v21-hero-description|#home .v21-hero-actions|#home .v21-hero-shot img|#home .v21-hero-shot figcaption|#about-lite .kicker|#lite-intro-heading|#about-lite .lead|#about-lite .lite-intro-aside dl|#about-lite .lite-intro-strip|#about-lite .lite-intro-footnote|#features .sectionhead|#features .v21-footer-link|#team .kicker|#team h2|#team .lead|#team a|#whats-new .sectionhead|#whats-new .v21-footer-link|#install .sectionhead|#install .install-code-head|#official-stack|#copy-stack|#copy-feedback|#install .install-instructions|#install .v21-storage|#install .v21-upgrade|#install .v21-legacy|#community .sectionhead|#community .cards|#community .v21-footer-link|#about .kicker|#about .creator-grid|#about .creator-photo|#about .creator-copy|#about .creator-ai|#faq .sectionhead|#faq .faq-note|#showcase|#ipam|#editions|#getting-started|#navlinks|.site-footer-v21-name|.site-footer-v21-brand|.site-footer-v21-bottom|title'''.split('|')}
HOME.update({s: 4 for s in ('#features .v21-combined-card', '#features .v21-combined-image img',
                            '#features .v21-combined-info h3', '#features .v21-combined-info p',
                            '#features .feature-more', '#whats-new .cards article',
                            '#whats-new .cards article h3', '#whats-new .cards article p')})
HOME.update({'#community .cards article': 3, '#faq .faq-list details': 7,
             '#faq .faq-list details summary': 7, '.site-footer-v21-links': 2})
for route in ('ipam', 'devices', 'racks', 'backups'):
    base = '#feature-view-' + route
    HOME[base] = 1
    for suffix in ('.feature-heading', '.feature-points', '.feature-bottom', '.feature-safety'):
        HOME[base + ' ' + suffix] = 1
    HOME[base + ' .feature-shot'] = int(route != 'backups')
for suffix in ('.backup-guide', '.backup-steps', '.backup-alert'):
    HOME['#feature-view-backups ' + suffix] = 1

FEATURE = {s: 1 for s in ('.hero h1', '.hero-highlight', '.hero p',
                          '.feature-content-main .screenshot img', '.feature-content-main .screenshot figcaption',
                          '.feature-sidebar-other', '#navlinks', 'title')}
FEATURE.update({'.feature-sidebar-box li': 4, '.site-footer-v21-links': 2})
FEATURE_SECTIONS = {'device-inventory': 6, 'ip-address-management': 6,
                    'network-racks': 6, 'users-and-permissions': 7}


def check_baseline(root):
    root = Path(root)
    Document((root / 'index.html').read_text(encoding='utf-8')).expect(HOME)
    for slug, count in FEATURE_SECTIONS.items():
        source = (root / 'features' / slug / 'index.html').read_text(encoding='utf-8')
        Document(source).expect({**FEATURE, '.prose section': count})
