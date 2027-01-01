"""Render the existing versioned guides into the existing website layout."""
import argparse
import hashlib
import json
import posixpath
import re
import unicodedata
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

from markdown_it import MarkdownIt

from website_package import read_website_version

CURRENT = '2.3.4'
VERSIONS = ('2.2', '2.2.1', '2.2.2', '2.3.0', '2.3.1', '2.3.2', '2.3.3', CURRENT)
# The preview uses the accepted guide snapshot. Set the public pin only after
# publication has been verified and Steve has approved the public website switch.
PREVIEW_GUIDE_REVISION = '572331c09710d6d16a9a9177c52e5683f48a59ee'
PUBLISHED_GUIDE_REVISION = '572331c09710d6d16a9a9177c52e5683f48a59ee'
BASE = 'docs/how-tos/features-and-instructions/'
GITHUB = 'https://github.com/Caffoot/Caffoot-Lite/'
INDEXNOW_KEY_FILE = 'b0da34391b0a4f3b9c82e765c63ac988.txt'
ARCHIVE_REVISIONS = {
    '2.2': '4197126a4cde4e48c0b9333087fd9bc585e3c3b1',
    '2.2.1': '0fa4335b368d6e0ffa6489380f7db8d101295294',
    '2.2.2': '9b97863891702f38ffe7c285bfd3164359bb7a0b',
    '2.3.0': 'ec9c9239c90d2da2d09582842377778a1b088a02',
    '2.3.1': '8791dfbef4d9041783dc92fd233f5e5827862108',
    '2.3.2': '4550b2188b82b14049448c84ea326cc57d1825fb',
    '2.3.3': 'b839cec1c9ec6356c08606c2074472f248fd821d',
}

def archived_guide(version, source=None):
    source = source or BASE + f'v{version}/README.md'
    return GITHUB + 'blob/' + ARCHIVE_REVISIONS[version] + '/' + source


def route(version, slug=''):
    if version == CURRENT:
        return '/documentation/' + (slug or 'guides') + '/'
    return f'/documentation/v{version}/' + (slug + '/' if slug else '')


def slug(text):
    return ''.join('-' if c == ' ' else c for c in text.lower()
                   if c in ' -_' or unicodedata.category(c)[0] in 'LMN')


def walk(tokens):
    for token in tokens:
        yield token
        yield from walk(token.children or [])


def installation_panels(body):
    """Share the rendered published-image examples, not the developer build."""
    first = '<h3 id="portainer">Portainer</h3>'
    after = '<h2 id="verify-https-identity-before-setup">'
    start = body.index(first)
    stop = body.index(after, start)
    panels = re.split(r'(?=<h3 id="(?:portainer|docker-compose|docker-cli)">)', body[start:stop])[1:]
    if len(panels) != 3:
        raise ValueError('Installation guide must contain exactly three published-image methods')
    portainer, compose, cli = panels
    portainer = portainer.replace(first, '<h3 id="portainer">Portainer Stack</h3>', 1)
    yaml = re.search(r'<pre><code class="language-yaml">.*?</code></pre>', portainer, re.S)
    if not yaml or '<pre><code class="language-sh">' not in compose:
        raise ValueError('Missing shared installation YAML or Compose commands')
    portainer = portainer.replace('/#install">published v', GITHUB + 'blob/v' + CURRENT + '/portainer-v' + CURRENT + '.yaml">published v', 1)
    # The document and example identify the release; keep the shared link label permanent.
    portainer = re.sub(r'(>)(?:published )?v[0-9]+(?:\.[0-9]+)+ (Portainer YAML</a>)', r'\1\2', portainer)
    compose = compose.replace('<a href="#portainer">complete YAML above</a>', 'complete YAML below', 1)
    if '#portainer">complete YAML above' in compose or 'complete YAML below' not in compose:
        raise ValueError('Missing shared installation YAML reference')
    compose = compose.replace('<pre><code class="language-sh">', yaml[0] + '\n<pre><code class="language-sh">', 1)
    def render_panels(parts):
        ids = ('portainer', 'docker-compose', 'docker-cli')
        return '<div class="install-methods" data-install-methods>' + ''.join(
            f'<section data-method="{key}">' + part + '</section>'
            for key, part in zip(ids, parts)
        ) + '</div>'
    home_parts = [
        p.replace('href="#verify-https-identity-before-setup"', 'href="/documentation/installation/#verify-https-identity-before-setup"')
        for p in (portainer, compose, cli)
    ]
    home_parts[0] = home_parts[0].replace('<code class="language-yaml">', '<code class="language-yaml" id="official-stack">', 1)
    home_parts[0] = home_parts[0].replace('Edit the example addresses, port and time zone as described above.',
                                         'Edit the example addresses, port and time zone using Before You Deploy below.', 1)
    home_parts[2] = home_parts[2].replace('Edit the example addresses, port and time zone as above, then run:',
                                         'Use Before You Deploy below to edit the example addresses, port and time zone, then run:', 1)
    return body[:start] + render_panels((portainer, compose, cli)) + body[stop:], render_panels(home_parts)


def installation_assets(page):
    return (style_installation_code(page).replace('</head>', '<link rel="stylesheet" href="/assets/installation-selector.css"/></head>', 1)
            .replace('</body>', '<script src="/assets/installation-selector.js"></script></body>', 1))


DOCUMENTATION_SEARCH = """<section class="documentation-search" aria-label="Documentation Search">
<form data-documentation-search hidden role="search">
<label for="documentation-search-query">Search Guides And FAQs</label>
<div class="search-controls"><input id="documentation-search-query" type="search" maxlength="120" autocomplete="off"/>
<button type="submit">Search</button></div></form>
<p role="status"></p><ol aria-label="Search Results" id="documentation-search-results"></ol>
<button type="button" data-show-more-results aria-controls="documentation-search-results" hidden>Show More Results</button>
<noscript><p>For search, enable JavaScript or <a href="/documentation/">browse the Documentation Centre</a>.</p></noscript>
</section>"""


class SearchText(HTMLParser):
    """Extract the text of public guide sections and FAQ answers."""
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)

    @classmethod
    def plain(cls, html):
        parsed = cls()
        parsed.feed(html)
        return ' '.join(' '.join(parsed.parts).split())


def search_sections(body, page, title):
    """Index visitor guidance, not editorial evidence or old bookmark text."""
    body = re.sub(r'<p(?: class="historical-bookmark")? id="[^"]+"><a [^>]+>Read [^<]+</a></p>', '', body)
    body = re.sub(r'<p>(?:&lt;!-- )?(?:(?:Historical capture|Screenshot) provenance:|Screenshot: fictional installation,).*?</p>',
                  '', body, flags=re.S)
    body = re.sub(r' Captured at <a [^>]+>application revision <code>[^<]+</code></a> in Chromium,[^<]+</p>',
                  '</p>', body)
    matches = list(re.finditer(r'<h([2-6]) id="([^"]+)">(.*?)</h\1>', body, re.S))
    yield page, title, title, SearchText.plain(body[:matches[0].start()] if matches else body)
    omitted_level = None
    for i, section in enumerate(matches):
        level, ident, heading = section.groups()
        level = int(level)
        if omitted_level is not None and level > omitted_level:
            continue
        omitted_level = None
        if re.search(r'(?:provenance|screenshot-sources?|release-evidence|editorial)', ident):
            omitted_level = level
            continue
        end = matches[i+1].start() if i+1 < len(matches) else len(body)
        yield page + '#' + ident, title, SearchText.plain(heading), SearchText.plain(body[section.end():end])


def style_installation_code(page):
    """Style comment-only lines while preserving command and YAML text."""
    def code_block(block):
        comments = re.sub(r'^([ \t]*)(#[^\n]*)', r'\1<span class="installation-code-comment">\2</span>',
                          block[2], flags=re.M)
        return block[1].replace('<pre ', '<pre data-installation-code ', 1) + comments + '</code></pre>'
    return re.sub(r'(<pre\b[^>]*><code\b[^>]*>)(.*?)</code></pre>', code_block, page, flags=re.S)


def search_assets(page):
    return (page.replace('<!-- documentation-search -->', DOCUMENTATION_SEARCH, 1)
            .replace('</body>', '<script src="/assets/documentation-search.js" defer></script></body>', 1))

def documentation_centre(data, guides, listing, body, top_anchors, old_heading):
    """Keep old URLs and fragments usable while exposing only one guide entry point."""
    category_guides = {row['id']: row['guideIds'] for row in data['categories']}
    groups = (
        ('infrastructure', 'Device Inventory', ('devices', 'optional-features-and-link-to-ipam')),
        ('stock-and-technician-workflows', 'IT Assets & Stock', tuple(category_guides['stock'])),
        ('network-addresses', 'IP Address Management', ('ipam',)),
        ('rack-guides', 'Network Racks', ('network-racks',)),
        ('people-and-equipment', 'Staff & Departments', tuple(category_guides['people'])),
        ('service-desk', 'IT Service Desk', ('service-desk-tickets',)),
        ('suppliers', 'Suppliers & Purchasing', tuple(category_guides['suppliers'])),
        ('equipment-lifecycle', 'Equipment Lifecycle', tuple(category_guides['lifecycle'])),
        ('accounts-and-access', 'Users & Permissions', ('roles-section-permissions-and-mfa', 'personal-details')),
    )
    recovery = '/documentation/legacy-import-and-docker-upgrade/'
    getting_started = (
        ('installation', 'Installation', '/install/', 'Choose Portainer Stack, Docker Compose or Docker CLI.'),
        ('initial-configuration', 'Initial Configuration', '/documentation/installation/#create-the-initial-administrator-and-first-sign-in', 'Create the first administrator, protect sign-in and choose the features you need.'),
        ('updating', 'Updating', recovery + '#upgrade-an-existing-installation', 'Use the matching image and make a verified backup first.'),
        ('recovery', 'Backup And Restore', recovery + '#back-up-a-complete-installation', 'Back up the complete installation and restore into separate storage.'),
    )
    current = '/documentation/'
    accounts = current + 'roles-section-permissions-and-mfa/'
    def link_to(url, label):
        return f'<a href="{escape(url)}">{escape(label)}</a>'

    start = ''.join(f'<section class="documentation-category" id="{ident}"><h3>{link_to(url, label)}</h3>'
                    f'<p>{escape(description)}</p></section>' for ident, label, url, description in getting_started)
    def guide_card(label, content, ident=None):
        anchor = f' id="{escape(ident)}"' if ident else ''
        return f'<section class="documentation-category"{anchor}><h3>{escape(label)}</h3>{content}</section>'

    features = ''.join(guide_card(label, listing(ids), ident) for ident, label, ids in groups)
    admin_groups = (
        ('System Administration', ('audit-trail', 'server-health') if 'server-health' in guides else ('audit-trail',), (
            ('Application Settings And Optional Features', current + 'optional-features-and-link-to-ipam/'),
            ('System Maintenance And Upgrades', recovery + '#upgrade-an-existing-installation'),
        )),
        ('Users & Permissions', ('sign-in-throttling',), (
            ('Create A User Account', accounts + '#create-a-sign-in-account'),
            ('Roles And Permissions', accounts),
            ('Set Up Multi-Factor Authentication', accounts + '#set-up-and-use-mfa'),
        )),
        ('Service Desk', ('service-desk-administration', 'service-desk-time-zone',
                          'email-templates-and-company-branding'), ()),
    )
    covered = {i for _, _, ids in groups for i in ids} | {i for _, ids, _ in admin_groups for i in ids} | {
        'installation', 'legacy-import-and-docker-upgrade', *category_guides['examples']}
    if covered != set(guides):
        raise ValueError('Incomplete Documentation Centre guide mapping')
    tasks = (
        ('Add A Device', '/documentation/devices/#worked-example-add-a-switch'),
        ('Assign Equipment To A Member Of Staff', '/documentation/device-assignments-and-my-equipment/'),
        ('Record An IP Address', '/documentation/ipam/#edit-an-individual-ip'),
        ('Create A Support Ticket', '/documentation/service-desk-tickets/'),
        ('Manage Stock Movements', '/documentation/it-assets-issue-return-and-write-off/'),
        *((('Document A Network Or Power Connection', '/documentation/devices/#document-connections-and-prepare-an-installation-list'),) if 'server-health' in guides else ()),
    )
    administration = ''.join(guide_card(label, listing(ids, leading_links=links))
                             for label, ids, links in admin_groups)
    common_tasks = (guide_card('Common Tasks', listing((), leading_links=tasks)) +
                    guide_card('Worked Examples', listing(category_guides['examples']), 'examples'))
    centre = (
        '<section id="getting-started"><h2>Getting Started</h2><div class="documentation-categories">' + start + '</div>'
        '<p>If you cannot sign in, start with '
        f'{link_to(current + "sign-in-throttling/#troubleshoot-without-resetting-the-account", "Sign-In Troubleshooting")}. '
        'If your password is accepted but your authenticator code is rejected, '
        f'{link_to("/faq/#faq-answer-authenticator-time", "check time synchronisation")} and try a fresh code before considering a reset. '
        f'For a forgotten password, use {link_to(accounts + "#recover-your-password-from-sign-in", "email recovery")} if eligible, '
        'or contact your administrator.</p>'
        f'<p>{link_to(accounts + "#recover-administrator-access", "Administrator Account Recovery")} is a last resort '
        'for an authorised Docker host operator when there is exactly one Administrator account, it is active and normal recovery is unavailable. '
        f'For data recovery, follow {link_to(recovery + "#restore-a-complete-installation", "Restore A Complete Installation")}.</p></section>'
        '<section id="documentation-categories"><h2>Feature Guides</h2><div class="documentation-categories documentation-feature-guides">' + features + '</div></section>'
        '<section id="administrator-guides"><h2>Administration Guides</h2><div class="documentation-categories">' + administration + '</div></section>'
        '<section id="start-with-a-task"><h2>Common Tasks</h2><div class="documentation-categories">' + common_tasks + '</div></section>'
        '<section id="choose-your-version"><h2>Previous Versions</h2>'
        '<p>Use the version-specific guides on GitHub for older installations.</p>'
        f'<p>{link_to(GITHUB + "tree/main/" + BASE.rstrip("/"), "Browse Previous Versions")}</p></section>'
        f'<section><h2>Need Help?</h2><p>{link_to("/faq/", "Read The FAQs")} or '
        f'{link_to(GITHUB + "discussions", "Ask A Question On GitHub")}.</p></section>'
    )
    aliases = {
        'v232-user-and-administrator-guides': current, 'start-with-a-task': current + '#start-with-a-task',
        'documentation-categories': current + '#documentation-categories', 'browse-guides-by-task': current + '#documentation-categories',
        'user-guides': current + '#documentation-categories', 'administrator-guides': current + '#administrator-guides',
        'email': '/documentation/email-templates-and-company-branding/', 'audit-trail': '/documentation/audit-trail/',
        'previous-versions': current + '#choose-your-version', 'documentation-search-query': current + '#documentation-search-query',
        'documentation-search-results': current + '#documentation-search-results',
    }
    for ident in ('getting-started', 'infrastructure', 'people-and-equipment', 'stock-and-technician-workflows',
                  'suppliers', 'equipment-lifecycle', 'service-desk', 'examples', 'installation', 'accounts-and-access', 'recovery'):
        aliases[ident] = current + '#' + ident
    old_links = top_anchors + old_heading + body
    for match in re.finditer(r'<p[^>]* id="([^"]+)"><a href="([^"]+)">([^<]+)</a></p>', old_links):
        ident, url, label = match.groups()
        aliases[ident] = (url, label)
    for version in ('2.2', '2.2.1', '2.2.2', '2.3.0'):
        ident = 'v' + version.replace('.', '') + '-user-and-administrator-guides'
        aliases.setdefault(ident, (archived_guide(version), 'Read The Guides For v' + version))
    for ident in re.findall(r' id="([^"]+)"', old_links):
        aliases.setdefault(ident, current + '#choose-your-version')
    def alias(ident, target):
        if isinstance(target, tuple):
            url, label = target
            a = f'<a href="{url}">{label}</a>'
        else:
            a = link_to(target, 'Open This Guide Or Section')
        return f'<p id="{escape(ident)}" class="historical-bookmark">{a}</p>'
    centre_ids = set(re.findall(r' id="([^"]+)"', centre)) | {
        'documentation-search-query', 'documentation-search-results'}
    centre += ''.join(alias(ident, target) for ident, target in aliases.items() if ident not in centre_ids)
    compatibility = ('<p>The Guide Index is now part of the Documentation Centre. '
                     + link_to(current, 'Visit The Documentation Centre') + '.</p>'
                     + ''.join(alias(ident, target) for ident, target in aliases.items()))
    return centre, compatibility


def current_guide_title(guide):
    """Keep title metadata stable for permanent documentation URLs."""
    if not guide:
        return 'Documentation Centre Link | Caffoot Lite'
    revised_titles = {
        'devices': 'Creating And Managing Devices | Caffoot Lite',
        'optional-features-and-link-to-ipam': ('Optional Features, IPv4 And IPAM | Caffoot Lite'
            if guide['sourcePath'].startswith(BASE + 'v2.3.2/') else guide['seoTitle']),
    }
    if guide['slug'] in revised_titles:
        return revised_titles[guide['slug']]
    if seo := guide.get('seo'):
        return seo['title']
    # Use the existing topic title, preserving acronyms and product names.
    return re.sub(r'(?<!^)\b(?:And|In|Or|The)\b', lambda word: word[0].lower(), guide['seoTitle'])


class PageDescription(HTMLParser):
    def __init__(self):
        super().__init__()
        self.descriptions = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'meta' and attrs.get('name', '').lower() == 'description':
            self.descriptions.append((attrs.get('content') or '').strip())


def report_description_lengths(output):
    """Report the editorial target without making character counts a build gate."""
    try:
        sitemap = ElementTree.parse(output / 'sitemap.xml')
    except (OSError, ElementTree.ParseError):
        print('Description length report unavailable: check sitemap.xml.')
        return

    print('Canonical description lengths (editorial target: 70–160 characters):')
    for location in sitemap.findall('.//{*}loc'):
        url = urlsplit(location.text or '')
        if url.scheme != 'https' or url.netloc != 'caffoot.co.uk' or not url.path.endswith('/'):
            continue
        path = (output / url.path.lstrip('/') / 'index.html').resolve()
        if not path.is_relative_to(output) or not path.is_file():
            print(f'  {url.path}: rendered page unavailable')
            continue
        page = PageDescription()
        page.feed(path.read_text(encoding='utf-8'))
        if len(page.descriptions) != 1:
            print(f'  {url.path}: expected one description, found {len(page.descriptions)}')
            continue
        count = len(page.descriptions[0])
        review = ' (editorial review)' if not 70 <= count <= 160 else ''
        print(f'  {url.path}: {count}{review}')


def check_public_release_boundary(repo):
    """Require completed public acceptance even when guides have no notices."""
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
    from verify_release import check_release_files, development_baseline, _heading_version, _read_required

    target = _heading_version(_read_required(repo, 'INSTALLATION.md'), 'INSTALLATION.md')
    baseline = development_baseline(repo, target)
    if baseline and baseline != 'v' + CURRENT:
        raise ValueError('Development guides cannot replace the published website baseline')
    if target == 'v' + CURRENT:
        check_release_files(repo, target)
    acceptance = _read_required(repo, f'docs/historical/development-handovers/v{CURRENT}.md')
    if 'Release acceptance: complete' not in acceptance:
        raise ValueError('Public website requires completed archived release acceptance')


def render(repo, output, *, private_preview=False):
    if not private_preview:
        check_public_release_boundary(repo)
    guide_revision = PREVIEW_GUIDE_REVISION if private_preview else PUBLISHED_GUIDE_REVISION
    if not private_preview and guide_revision != PREVIEW_GUIDE_REVISION:
        raise ValueError('Set the public pin to the accepted guides after the approved website switch')
    if not re.fullmatch(r'[0-9a-f]{40}', guide_revision):
        raise ValueError('Set the approved, published guide revision before rendering')
    def source_file(name):
        path = repo / name
        if not path.is_file() or path.resolve() != path.absolute() or not path.resolve().is_relative_to(repo):
            raise ValueError(f'Invalid source file: {name}')
        return path

    indexnow_key = source_file('website/' + INDEXNOW_KEY_FILE).read_bytes()
    if indexnow_key != INDEXNOW_KEY_FILE.removesuffix('.txt').encode('ascii'):
        raise ValueError('The IndexNow key must match its filename exactly, without a newline')

    template = (Path(__file__).parent / 'guide.html').read_text(encoding='utf-8')
    header = source_file('website/site-header.html').read_text(encoding='utf-8').strip()
    footer = source_file('website/site-footer.html').read_text(encoding='utf-8').strip()
    analytics = source_file('website/site-analytics.html').read_text(encoding='utf-8').strip()
    version = read_website_version(source_file('website/website-version.txt').parent)

    def application_facts(text):
        return text.replace('@@APPLICATION_VERSION@@', CURRENT)

    def shared_footer(page, *, homepage):
        marker = '<!-- shared-site-footer -->'
        if page.count(marker) != 1 or '<footer' in page:
            raise ValueError('Missing or duplicate shared website footer')
        year = '<span id="year">2026</span>' if homepage else '2026'
        fragment = footer.replace('@@WEBSITE_VERSION@@', version).replace('@@COPYRIGHT_YEAR@@', year)
        page = application_facts(page.replace(marker, fragment, 1))
        if re.search(r'@@[A-Z_]+@@', page):
            raise ValueError('Unresolved website substitution')
        return page


    def shared_header(page, *, homepage=False):
        marker = '<!-- shared-site-header -->'
        if page.count(marker) != 1:
            raise ValueError('Missing or duplicate shared website header')
        # Settle the in-flow mobile invitation and header before the main
        # content can paint. Keep a marker for the desktop panel's footer order.
        panel = re.compile(r'<!-- shared-analytics-panel -->\s*'
                           r'<script src="((?:/|(?:\.\./)*))assets/privacy\.js" defer></script>')
        matches = list(panel.finditer(page))
        if len(matches) != 1 or '<section id="analytics-panel"' in page:
            raise ValueError('Missing or duplicate shared website privacy panel')
        invitation = analytics.replace('@@ROOT@@', matches[0].group(1))
        page = panel.sub(lambda _: '<template id="privacy-panel-position"></template>', page, count=1)
        early = (header + invitation + '<script src="/assets/site-header.js"></script>'
                 '<script src="/assets/privacy.js"></script>')
        page = page.replace(marker, early, 1).replace('</head>', '<link rel="stylesheet" href="/assets/site-header.css"/></head>', 1)
        return shared_footer(page, homepage=homepage)

    md = MarkdownIt('commonmark', {'html': False}).enable('table')
    md.validateLink = lambda _: True  # Reject unsafe links explicitly below.
    metadata = {v: json.loads(source_file(f'docs/website-content/v{v}/documentation.json').read_text(encoding='utf-8')) for v in VERSIONS}
    routes, parsed, anchors, headings = {}, {}, {}, {}
    for v, data in metadata.items():
        prefix = BASE + f'v{v}/'
        if data['version'] != v:
            raise ValueError(f'Incorrect guide version: {v}')
        routes[prefix + 'README.md'] = route(v)
        for guide in data['guides']:
            source, name = guide['sourcePath'], guide['slug']
            if (not re.fullmatch(re.escape(prefix) + r'[A-Za-z0-9_-]+\.md', source)
                    or not re.fullmatch(r'[a-z0-9-]+', name) or source in routes):
                raise ValueError(f'Invalid guide source or address: {source}')
            routes[source] = route(v, name)
    if len(set(routes.values())) != len(routes):
        raise ValueError('Duplicate guide URL')
    for source in routes:
        raw = source_file(source).read_text(encoding='utf-8')
        if not private_preview and source.startswith(BASE + f'v{CURRENT}/') and re.search(
                rf'\bv{re.escape(CURRENT)} is unreleased\b|\bCAFFOOT_V[0-9]+_PREVIEW_IMAGE\b',
                raw, flags=re.IGNORECASE):
            raise ValueError(f'Unreleased guide cannot be published: {source}')
        tokens = md.parse(raw)
        ids, seen, hs = set(), set(), []
        for i, token in enumerate(tokens):
            if token.type == 'inline':
                # Permit only the existing standalone compatibility anchors, not arbitrary HTML.
                anchor = re.fullmatch(r'<a id="[a-z0-9_-]+"></a>(?:\n<a id="[a-z0-9_-]+"></a>)*', token.content)
                if anchor and i and tokens[i-1].type == 'paragraph_open' and tokens[i+1].type == 'paragraph_close':
                    values = re.findall(r'<a id="([a-z0-9_-]+)"></a>', token.content)
                    for value in values:
                        if value in ids:
                            raise ValueError(f'Duplicate anchor: {source}#{value}')
                        ids.add(value)
                    for t in (tokens[i-1], tokens[i+1]):
                        t.hidden = True
                    token.type, token.content = 'html_inline', ''.join(f'<a id="{value}"></a>' for value in values)
                elif any(t.type == 'text' and re.search(r'<\s*/?[A-Za-z][^>]*>', t.content) for t in token.children or []):
                    raise ValueError(f'Unexpected raw HTML: {source}')
            if token.type == 'heading_open':
                label = ''.join(t.content for t in tokens[i+1].children or [] if t.type in ('text', 'code_inline'))
                base = slug(label)
                ident, number = base, 0
                while ident in seen:
                    number += 1
                    ident = f'{base}-{number}'
                if not ident or ident in ids:
                    raise ValueError(f'Invalid heading anchor: {source}#{ident}')
                ids.add(ident); seen.add(ident)
                token.attrSet('id', ident)
                hs.append((token.tag, ident, label))
        parsed[source], anchors[source], headings[source] = tokens, ids, hs

    def link(destination, label, current=False):
        return f'<a href="{escape(destination)}"' + (' aria-current="page"' if current else '') + f'>{escape(label)}</a>'

    def write(name, content):
        target = output / name.lstrip('/')
        if target.resolve() != target.absolute() or not target.resolve().is_relative_to(output):
            raise ValueError(f'Unsafe output path: {name}')
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and target.read_bytes() != content:
            raise ValueError(f'Output collision: {name}')
        target.write_bytes(content)

    public_links = {'https://www.iana.org/time-zones'} | {
        GITHUB+'releases/tag/v'+version for version in ('1.3.3', *VERSIONS)
    } | {GITHUB+'issues/'+issue for issue in ('525', '526', '532', '534', '538', '231', '319', '574', '576')} | {GITHUB+'commit/b20a323984372f98e732a8ef1a2895dfc246adc5'}
    public_links.update(['https://github.com/Caffoot/Caffoot-Lite/issues/561', 'https://github.com/Caffoot/Caffoot-Lite/releases', 'https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7521211428', 'https://github.com/Caffoot/Caffoot-Lite/commit/540e28d877351f12317b6d48571cddedc751752f', 'https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7522817517'])
    public_links.add(GITHUB + 'commit/d69357ec5ce674492f153d4af9e00833bd3064a5')
    # Exact references in the accepted v2.3.4 guides, not arbitrary remote URLs.
    public_links.update(GITHUB + reference for reference in (
        'tree/8e7e8815a59f56940c45c51d64949de67691252c/docs/how-tos/features-and-instructions/v2.3.4',
        'actions/runs/53125677000',
        'pull/581#issuecomment-7688547793',
        'issues/585#issuecomment-7712277985',
    ))
    public_links.add('https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html#NetworkNamespacePath=')
    # Preserve the exact accepted v2.3.3 screenshot provenance.
    public_links.add(GITHUB + 'blob/9061f79b86d81b3a0275550d74da47826db8c213/docs/how-tos/features-and-instructions/v2.3.3/README.md#screenshot-sources')
    # Explicit provenance links from the accepted v2.3.2 guide snapshot.
    public_links.update(GITHUB + reference for reference in (
        'blob/8791dfbef4d9041783dc92fd233f5e5827862108/docs/how-tos/features-and-instructions/v2.3.1/README.md#screenshot-sources',
        'blob/bd44d83a807021f3a1b1326900fdb7e3da5c0928/docs/how-tos/features-and-instructions/v2.3.2/screenshots/subnet-dhcp-and-dns-servers-desktop-light.png',
        'blob/d2a966ed19a44b465fce147f806f9a36cd7e1c43/docs/how-tos/features-and-instructions/v2.3.2/screenshots/device-location-with-racks-disabled-desktop-light.png',
        'blob/d2a966ed19a44b465fce147f806f9a36cd7e1c43/docs/how-tos/features-and-instructions/v2.3.2/screenshots/physical-device-network-interfaces-hardware-desktop-light.png',
        'commit/0ca1258b47d43d851720c2054ac3c42ff1b9afce',
        'commit/103a1df20be70facf96c5c67c07a4ffb414cf4e5',
        'commit/10de65d9262bad4e4d2673f8139e4c1f210740ec',
        'commit/2495b1b3655db6908f257c4d8999dff6a91a6b69',
        'commit/2702b3cbf3b4c9c6117b425a1da3cecc8ee755ef',
        'commit/4197e790e7e0a7d156471f448ffe969620178bf1',
        'commit/46285f1baaefa8ab7375b241e14a9b45fb6a5f55',
        'commit/4d464cc517af21ec4b0710d1999eef9a0d2bd037',
        'commit/4f599c4959a602da4ea935a5d412a9e783902ebf',
        'commit/5237dff62c21ff42008021944b670fdd5ec8ca9d',
        'commit/540e28d877351f12317b6d48571cddedc751752f',
        'commit/585735cddc4a938928edfc65da0c4f3609a4af37',
        'commit/60646f245dc9197e4d369e332afb40e3edbd8bd8',
        'commit/6800b42d903471591a1187c087615c2b0502814b',
        'commit/7cdd9db145756cef14ef8588b12ce361b482ccd8',
        'commit/94ae18f356d71db2d031dd87a8feb3d70349f9d6',
        'commit/9c8d3de0194074425910e79b916f433b3f7edff7',
        'commit/9eeded16e6a9fb577c95b5f251ec291b4398cba0',
        'commit/b20a323984372f98e732a8ef1a2895dfc246adc5',
        'commit/b741cf8b735916f62021f0ae1f660881a28451c6',
        'commit/c5a22affe96f80ad45d743148ea99ae8426c56bf',
        'commit/c64b13e5b0b6fbd5744b3369213ca858ea1d4a17',
        'commit/d534afdd9d9d14c50507666ed0b0143817587848',
        'commit/d69357ec5ce674492f153d4af9e00833bd3064a5',
        'commit/d7dfebb09349b7dfaeedf8111a9202dc807453a2',
        'commit/fbceaa480306c4e7cb0e019e5b3c9620495d5148',
        'commit/fef35377b20a37a87e7b65794fb7ae4364896383',
        'issues/585#issuecomment-7712277985',
        'pull/581#issuecomment-7688547793',
        'tree/1c16e8820d5569e6e9f999e1d660e1dd1b80b746',
        'tree/481fe4d54e9ec1b1fa87f6f62bbf1a22a0887a95/docs/how-tos/features-and-instructions/v2.3.2/screenshots',
        'tree/5b28c44afd30972bd08ffb7d93a541c4d40fd73e/docs/how-tos/features-and-instructions/v2.3.2/screenshots',
        'tree/84d46180a2dd742879eadf1945ce2e75809acc83',
        'tree/b19e8c5918421e00cf73084a87410e1539338c2a/docs/how-tos/features-and-instructions/v2.3.2/screenshots',
        'tree/fb49038937ad7637f2b4e994b3efc63fb9bc283a/docs/how-tos/features-and-instructions/v2.3.2',
    ))
    pending_release = GITHUB + 'releases/tag/v' + CURRENT
    tagged_stack = GITHUB + 'blob/v' + CURRENT + '/portainer-v' + CURRENT + '.yaml'
    def preview_destinations(page):
        if not private_preview:
            return page
        notes = GITHUB + 'blob/' + guide_revision + '/docs/historical/release-notes/Release-Notes-v' + CURRENT + '.md'
        stack = GITHUB + 'blob/' + guide_revision + '/portainer-v' + CURRENT + '.yaml'
        page = page.replace(pending_release + '">Release Notes<', notes + '">Release Notes<')
        page = page.replace(pending_release + '"', GITHUB + 'releases"')
        return page.replace(tagged_stack + '"', stack + '"')

    home_installation = None
    search_entries = []
    # Move reader instructions in the old index to the guides where they are used.
    # Keep the accepted Markdown and its historical GitHub destinations untouched.
    def deliver_guide_image(source, target, fragment, t, *, update_markup=True):
        prefixes = tuple(BASE + f'v{x}/screenshots/' for x in VERSIONS)
        if not target.startswith(prefixes + ('docs/development-handovers/evidence/',)) or fragment:
            raise ValueError(f'Invalid screenshot: {target}')
        raw = source_file(target).read_bytes()
        if not raw.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') or (t.type == 'image' and not t.content.strip()):
            raise ValueError(f'Invalid PNG or missing alt text: {target}')
        if t.type == 'image' and update_markup:
            t.attrSet('width', str(int.from_bytes(raw[16:20], 'big')))
            t.attrSet('height', str(int.from_bytes(raw[20:24], 'big')))
            t.attrSet('loading', 'lazy')
            t.attrSet('decoding', 'async')
        image_version = next((version for version, prefix in zip(VERSIONS, prefixes)
                              if target.startswith(prefix)), '2.2')
        key = raw if (image_version != '2.2' or target.startswith(prefixes[0]+'stage-6-7-approved/')) else target.encode()
        destination = f'/assets/v{image_version}/guides/{hashlib.sha256(key).hexdigest()[:12]}-{Path(target).name}'
        write(destination, raw)
        return destination

    # Retain previously published generated image URLs without rendering old guide pages.
    # The outgoing v2.3.3 guides are immutable and all their originals remain available.
    if CURRENT == '2.3.4':
        for source, tokens in parsed.items():
            if not source.startswith(BASE + 'v2.3.3/'):
                continue
            for t in walk(tokens):
                if t.type not in ('link_open', 'image'):
                    continue
                value = t.attrGet('src' if t.type == 'image' else 'href')
                if not value:
                    continue
                u = urlsplit(value)
                if u.scheme or u.netloc or not u.path.lower().endswith('.png'):
                    continue
                target = posixpath.normpath(posixpath.join(posixpath.dirname(source), unquote(u.path)))
                if u.query or target.startswith(('../', '/')) or '\\' in target:
                    raise ValueError(f'Unsafe historical image link: {value}')
                deliver_guide_image(source, target, unquote(u.fragment), t, update_markup=False)

    moved_index_sections = {
        'move-around-the-application': ('devices', 'find-equipment-and-understand-your-inventory'),
        'help--guides-and-about': ('installation', 'confirm-startup-and-persistence'),
        'uk-date-entry-and-calendar-controls': ('equipment-lifecycle', 'uk-date-format'),
        'a-sensible-infrastructure-setup-order': ('devices', 'find-equipment-and-understand-your-inventory'),
    }
    moved_index_text = {}
    centre_content = None
    for source, page in routes.items():
        v = source[len(BASE):].split('/')[0][1:]
        if v != CURRENT:
            continue
        data = metadata[v]
        guides = {g['id']: g for g in data['guides']}
        selected = next((g for g in guides.values() if g['sourcePath'] == source), None)
        tokens = parsed[source]
        linked = set()
        for t in walk(tokens):
            if t.type not in ('link_open', 'image'):
                continue
            attr = 'src' if t.type == 'image' else 'href'
            value = t.attrGet(attr)
            if not value or re.search(r'[\\\x00-\x20\x7f]', value) or re.search(r'[\\\x00-\x1f\x7f]', unquote(value)):
                raise ValueError(f'Unsafe URL: {source}')
            u = urlsplit(value)
            if u.scheme or u.netloc:
                if t.type == 'image' or value not in public_links:
                    raise ValueError(f'Unsafe remote link: {source}: {value}')
                if not private_preview and page == '/documentation/installation/' and value == GITHUB+'releases':
                    value = GITHUB+'releases/tag/v'+CURRENT
                    t.attrSet(attr, value)
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(source), unquote(u.path))) if u.path else source
            if target.startswith(('../', '/')) or u.query or '\\' in target:
                raise ValueError(f'Unsafe local link: {value}')
            fragment = unquote(u.fragment)
            if t.type == 'link_open' and target == BASE + 'README.md' and not fragment:
                t.attrSet(attr, '/documentation/')
                continue
            if t.type == 'link_open' and target == 'docs/technical-details/Authentication-and-Permissions.md' and fragment == 'application-release-changes--v230-candidate':
                source_file(target)
                t.attrSet(attr, GITHUB + 'blob/' + guide_revision + '/' + target + '#' + fragment)
                continue
            if target in routes:
                if fragment and fragment not in anchors[target]:
                    raise ValueError(f'Missing anchor: {target}#{fragment}')
                target_version = target[len(BASE):].split('/')[0][1:]
                if target_version in ARCHIVE_REVISIONS:
                    t.attrSet(attr, archived_guide(target_version, target) + ('#' + u.fragment if fragment else ''))
                    continue
                linked.add(routes[target])
                destination = ('' if target == source and fragment else routes[target]) + ('#' + u.fragment if fragment else '')
                if target == BASE + f'v{CURRENT}/README.md':
                    destination = '/documentation/' + ('#' + u.fragment if fragment else '')
            elif target.endswith('.png'):
                destination = deliver_guide_image(source, target, fragment, t)
            else:
                current_notes = f'docs/historical/release-notes/Release-Notes-v{v}.md'
                if t.type == 'link_open' and target == 'docs/historical/development-handovers/v2.3.1.md' and not fragment:
                    source_file(target)
                    t.attrSet(attr, GITHUB + 'blob/ff3b9cfc35b1cc1ff7bb3580ed5aefc1e903043f/' + target)
                    continue
                if t.type == 'link_open' and v == '2.3.4' and (
                    (target in {'docs/development-handovers/v2.3.4-Tests.md',
                                'docs/historical/development-handovers/v2.3.3.md',
                                'docs/historical/development-handovers/v2.3.2.md'} and not fragment)
                    or (target == 'docs/technical-details/Optional-Features.md'
                        and fragment == 'effective-access-and-response-filtering')
                ):
                    source_file(target)
                    t.attrSet(attr, GITHUB + 'blob/' + guide_revision + '/' + target + ('#' + fragment if fragment else ''))
                    continue
                if t.type == 'link_open' and v == '2.3.3' and target in {
                    'docs/development-handovers/v2.3.3-Tests.md',
                    'docs/historical/development-handovers/v2.3.2.md',
                } and not fragment:
                    source_file(target)
                    t.attrSet(attr, GITHUB + 'blob/' + guide_revision + '/' + target)
                    continue
                if t.type == 'link_open' and target == 'docs/development-handovers/evidence/v2.3.2-standards-audit' and not fragment:
                    t.attrSet(attr, GITHUB + 'tree/' + guide_revision + '/' + target)
                    continue
                allowed = {BASE+f'v{v}/'+name for name in (f'portainer-v{v}.yaml', f'compose-v{v}.yaml', 'screenshots/README.md')} | {'docs/development-guide/Account-Recovery.md', 'docs/Release-Notes-v2.2.1.md', 'docs/historical/release-notes/Release-Notes-v2.2.1.md', 'docs/historical/development-handovers/v2.2.1.md', current_notes}
                allowed.add("docs/development-guide/Development-Status.md")
                allowed.add('docs/historical/release-notes/Release-Notes-v2.2.2.md')
                archived_assets = {BASE + f'v{version}/' + name: rev for version, rev in ARCHIVE_REVISIONS.items() for name in (f'portainer-v{version}.yaml', f'compose-v{version}.yaml', 'screenshots/README.md')}
                if t.type != 'image' and target in archived_assets and not fragment:
                    source_file(target)
                    t.attrSet(attr, GITHUB + 'blob/' + archived_assets[target] + '/' + target)
                    continue
                if t.type == 'image' or target not in allowed or not source_file(target).is_file():
                    raise ValueError(f'Missing local source: {target}')
                if target == 'docs/historical/release-notes/Release-Notes-v2.2.2.md' and not fragment:
                    t.attrSet(attr, GITHUB + 'blob/' + ARCHIVE_REVISIONS['2.2.2'] + '/' + target)
                    continue
                if not private_preview and target == BASE + f'v{v}/portainer-v{v}.yaml' and not fragment:
                    t.attrSet(attr, GITHUB + f'blob/v{v}/portainer-v{v}.yaml')
                    continue
                if not private_preview and target == current_notes and not fragment:
                    t.attrSet(attr, GITHUB + f'blob/v{v}/' + current_notes)
                    continue
                revision = '2f92aaf0993bc2a61690ae0a54000314c8b6ac37'  # Reviewed source for non-guide links.
                if target.startswith(BASE + f'v{v}/') or target == current_notes or target == 'docs/development-guide/Development-Status.md':
                    revision = guide_revision
                t.attrSet(attr, GITHUB + 'blob/' + revision + '/' + target + ('#' + u.fragment if fragment else ''))
                continue
            t.attrSet(attr, destination)
        intro = selected['description'] if selected else f'Choose a task and follow the complete guide for Caffoot Lite v{v}.'
        visible_intro = intro if selected else 'Choose a guide by audience or task.'
        html = md.renderer.render(tokens, md.options, {})
        # Keep table semantics, and give independently scrolling content a keyboard target.
        html = html.replace('<table>', '<div class="guide-table-scroll" tabindex="0"><table>')
        html = html.replace('</table>', '</table></div>')
        # The image description names the controls; the capture record retains provenance.
        html = re.sub(r'(alt="Weekly Support Schedule and schedule preview) in Caffoot Lite v[0-9]+(?:\.[0-9]+)+\.(")',
                      r'\1.\2', html)
        h1 = re.search(r'<h1\b[^>]*>.*?</h1>', html, re.S)
        if not h1:
            raise ValueError(f'Missing guide heading: {source}')
        top_anchors = html[:h1.start()]
        previous_guide_versions = {
            '2.3.4': ('2.3.1', '2.3.2', '2.3.3'),
            '2.3.3': ('2.3.1', '2.3.2'),
            '2.3.2': ('2.3.1',),
        }.get(v, ())
        preserved_anchors = set(anchors[source])
        for previous_version in previous_guide_versions:
            old_source = source.replace(f'/v{v}/', f'/v{previous_version}/', 1)
            if old_source in anchors:
                for alias in sorted(anchors[old_source] - preserved_anchors - {'rehearse-an-upgrade-from-v221', 'what-changed-in-v230', 'v230-screenshot-provenance', 'v222-user-and-administrator-guides', 'v230-user-and-administrator-guides', 'install-caffoot-lite-v222', 'install-caffoot-lite-v230', 'personal-details-in-manage-permissions--v222', 'personal-details-in-manage-permissions--v230', 'temporary-sign-in-restrictions--v222', 'temporary-sign-in-restrictions--v230'}):
                    old_link = archived_guide(previous_version, old_source) + '#' + alias
                    top_anchors += (f'<p class="historical-bookmark" id="{escape(alias)}">'
                                    f'<a href="{escape(old_link)}">Read This Section In v{previous_version}</a></p>')
                    preserved_anchors.add(alias)
        legacy_anchors = {
            '/documentation/guides/': ('v222-user-and-administrator-guides', 'v230-user-and-administrator-guides'),
            '/documentation/installation/': ('install-caffoot-lite-v222', 'install-caffoot-lite-v230'),
            '/documentation/personal-details/': ('personal-details-in-manage-permissions--v222', 'personal-details-in-manage-permissions--v230'),
            '/documentation/sign-in-throttling/': ('temporary-sign-in-restrictions--v222', 'temporary-sign-in-restrictions--v230'),
        }.get(page, ())
        for alias in legacy_anchors:
            if alias not in anchors[source]:
                top_anchors += f'<a id="{alias}"></a>'
        body = html[h1.end():]
        if page == '/documentation/legacy-import-and-docker-upgrade/':
            # Link first-time readers to the supported upgrade for the selected guide,
            # while retaining the version-specific heading ID for existing bookmarks.
            body = re.sub(r'(<h2 id="rehearse-an-upgrade-from-v[0-9]+">)Rehearse An Upgrade From (v[0-9.]+)(</h2>)',
                          lambda match: '<a id="upgrade-an-existing-installation"></a>' +
                          match[1] + 'Upgrade Your Existing Installation' + match[3],
                          body, count=1)

        historical_bookmarks = {
            '/documentation/guides/': (
                ('what-changed-in-v230', 'README.md', 'Read What Changed In v2.3.0'),
                ('v230-screenshot-provenance', 'README.md', 'Read The v2.3.0 Screenshot Provenance'),
            ),
            '/documentation/legacy-import-and-docker-upgrade/': (
                ('rehearse-an-upgrade-from-v221', 'Legacy-Import-and-Docker-Upgrade.md', 'Read The v2.2.1 To v2.3.0 Upgrade Rehearsal'),
            ),
        }.get(page, ())
        for alias, filename, label in reversed(historical_bookmarks):
            if alias not in anchors[source]:
                archived = archived_guide('2.3.0', BASE + 'v2.3.0/' + filename) + '#' + alias
                body = f'<p id="{alias}"><a href="{escape(archived)}">{escape(label)}</a></p>' + body
        if not selected:
            sections = list(re.finditer(r'<h([23]) id="([^"]+)">(.*?)</h\1>', body, re.S))
            index_source = GITHUB + 'blob/' + guide_revision + '/' + source
            for i, heading in enumerate(sections):
                level, ident, label = heading.groups()
                if ident in moved_index_sections or ident == 'stock-and-technician-workflows':
                    end = sections[i+1].start() if i+1 < len(sections) else len(body)
                    passage = body[heading.end():end]
                    destination = moved_index_sections.get(ident, ('it-assets-stock-intake', 'before-you-start'))
                    if ident == 'stock-and-technician-workflows':
                        # The guide cards already replace its table; keep its explanatory instructions.
                        passage = passage.split('</div>', 1)[1]
                    moved_index_text.setdefault(destination, []).append(
                        f'<h3 id="{ident}">{label}</h3>' + passage)
            # Bookmark-only links remain available without reintroducing a second index.
            body = ''.join(
                f'<p class="historical-bookmark" id="{escape(ident)}">'
                + link(route(v, moved_index_sections[ident][0]) + '#' + ident, 'Read ' + SearchText.plain(label))
                + '</p>' if ident in moved_index_sections else
                f'<p class="historical-bookmark" id="{escape(ident)}">'
                + link(index_source + '#' + ident, 'Read ' + SearchText.plain(label)) + '</p>'
                for _, ident, label in (section.groups() for section in sections)
                if ident not in {'start-with-a-task', 'infrastructure', 'accounts-and-access',
                                 'people-and-equipment', 'stock-and-technician-workflows',
                                 'suppliers', 'equipment-lifecycle', 'service-desk', 'audit-trail'}
            ) + ''.join(re.findall(r'<a id="[^"]+"></a>', body)) + ''.join(
                re.findall(r'<p id="(?:what-changed-in-v230|v230-screenshot-provenance)">.*?</p>', body))
            body = body.replace('<p id="what-changed', '<p class="historical-bookmark" id="what-changed')
            body = body.replace('<p id="v230-screenshot', '<p class="historical-bookmark" id="v230-screenshot')
        else:
            for (guide_slug, before), passages in moved_index_text.items():
                if guide_slug == selected['slug']:
                    marker = f'<h2 id="{before}">'
                    if body.count(marker) != 1:
                        raise ValueError(f'Missing guide destination for index guidance: {before}')
                    start = body.index(marker) + len(marker)
                    end = body.find('<h2 ', start)
                    end = len(body) if end == -1 else end
                    body = body[:end] + ''.join(passages) + body[end:]
        if page == "/documentation/installation/":
            body, home_installation = installation_panels(body)
        body = body.replace('<pre>', '<pre tabindex="0">')
        def a(dest, label, current=False):
            return link(dest, label, current)
        def listing(ids, *, leading_links=()):
            links = [a(url, label) for label, url in leading_links]
            links += [a(route(v, guides[i]['slug']), guides[i]['title'], selected is guides[i]) for i in ids]
            return '<ul>' + ''.join('<li>' + item + '</li>' for item in links) + '</ul>'
        previous_versions = ('<nav class="version-links" aria-label="Documentation Versions">'
                             + a(GITHUB+'tree/main/'+BASE.rstrip('/'), 'Previous Versions') + '</nav>')
        ordered = [i for c in data['categories'] for i in c['guideIds']]
        if len(ordered) != len(guides) or set(ordered) != set(guides):
            raise ValueError('Incomplete guide navigation')
        if not selected:
            centre_content, content = documentation_centre(data, guides, listing, body, top_anchors, h1[0])
        else:
            content = '<!-- documentation-search -->' + previous_versions + '<article class="guide-body prose">' + body + '</article>'
        if selected:
            related = list(dict.fromkeys(selected.get('relatedGuideIds', []) + next(c['guideIds'] for c in data['categories'] if c['id']==selected['categoryId']) + [i for i in ordered if route(v, guides[i]['slug']) in linked]))
            related = [i for i in related if i != selected['id']]
            if related:
                content += '<section class="related-guides" aria-label="Explore More Guides"><h2>Explore More Guides</h2>'+listing(related)+'</section>'
        order = [None] + ordered
        position = order.index(selected['id'] if selected else None)
        if selected:
            content += '<nav class="guide-pagination" aria-label="Previous And Next Guides">'
            for offset, label in ((-1, 'Previous'), (1, 'Next')):
                if 0 <= position + offset < len(order):
                    i = order[position + offset]
                    content += a(route(v, guides[i]['slug']) if i else '/documentation/',
                                 label + ': ' + (guides[i]['title'] if i else 'Documentation Centre'))
            content += '</nav>'
        sidebar = ''
        if selected:
            toc_items = [(tag, ident, label) for tag, ident, label in headings[source] if tag in ('h2', 'h3')]
            toc = '<ul>' + ''.join(
                '<li' + (' class="toc-sub"' if tag == 'h3' else '') + '>' + a('#' + ident, label) + '</li>'
                for tag, ident, label in toc_items) + '</ul>'
            sidebar = ('<aside class="feature-sidebar" aria-label="Documentation Navigation">'
                       '<nav class="feature-sidebar-box doc-navigation"><details open><summary>On This Page</summary>'
                       + toc + '</details><p>' + a('/documentation/', 'Visit The Documentation Centre')
                       + '</p></nav></aside>')
        hero = ('<nav class="breadcrumbs" aria-label="Breadcrumb">' + '<span aria-hidden="true">/</span>'.join([
            a('/', 'Home'), a('/documentation/', 'Documentation Centre'),
            '<span>' + (escape(selected['title']) if selected else 'Guide Index') + '</span>']) + '</nav>'
            + (top_anchors + h1[0] + '<p>' + escape(visible_intro) + '</p>' if selected
               else '<h1>Find Your Caffoot Lite Guide</h1>'))
        seo = selected.get('seo') if selected else None
        page_title = current_guide_title(selected)
        if selected:
            search_entries.extend(search_sections(body, page, selected['title']))
        # Use stable, task-focused descriptions for the permanent guide routes.
        page_description = (
            'Install Caffoot Lite on AMD64 or ARM64 using Portainer, Docker Compose or Docker CLI. Follow the HTTPS and persistent storage setup.'
            if page == '/documentation/installation/' else
            seo['description'] if seo else intro if selected else
            'Find the Documentation Centre and follow saved links to Caffoot Lite guides.'
        )
        values = dict(title=escape(page_title), description=escape(page_description), route=page if selected else '/documentation/', root='/', robots='index,follow', hero=hero, content=content, sidebar=sidebar, version=v)
        result = re.sub(r'\{\{(\w+)\}\}', lambda m: values[m[1]], template)
        if page == '/documentation/legacy-import-and-docker-upgrade/':
            result = result.replace('<pre tabindex="0">', '<pre tabindex="0" data-recovery-code>')
        if page in ('/documentation/installation/', '/documentation/legacy-import-and-docker-upgrade/'):
            result = installation_assets(result)
        write(page+'index.html', preview_destinations(shared_header(search_assets(result))).encode())
    home = source_file('website/index.html').read_text(encoding='utf-8')
    marker = '<!-- installation-selector -->'
    if home_installation is None or home.count(marker) != 1:
        raise ValueError('Missing homepage installation selector')
    home = installation_assets(home.replace(marker, home_installation, 1).replace('<pre>', '<pre tabindex="0">'))
    write('index.html', preview_destinations(shared_header(home, homepage=True)).encode())
    for name in ('about', 'documentation', 'faq', 'install', 'privacy', *(f'features/{path.name}'
                 for path in sorted((repo / 'website/features').iterdir()) if path.is_dir())):
        path = output / name / 'index.html'
        if path.is_symlink() or not path.resolve().is_relative_to(output):
            raise ValueError(f'Unsafe copied page: {name}')
        original = source_file(f'website/{name}/index.html').read_text(encoding='utf-8')
        if not path.is_file() or path.read_text(encoding='utf-8') != original:
            raise ValueError(f'Missing or changed copied page: {name}')
        if name == 'faq':
            for answer in re.finditer(r'<details id="(faq-answer-[a-z0-9-]+)"><summary>(.*?)</summary>(.*?)</details>', original, re.S):
                search_entries.append(('/faq/#' + answer[1], 'FAQs', SearchText.plain(answer[2]), SearchText.plain(answer[3])))
        if name == 'documentation':
            marker = '<!-- documentation-centre -->'
            if centre_content is None or original.count(marker) != 1:
                raise ValueError('Missing Documentation Centre content')
            original = original.replace(marker, centre_content, 1)
        if name in ('documentation', 'faq'):
            original = search_assets(original)
        path.write_text(preview_destinations(shared_header(original)), encoding='utf-8')
    write('assets/documentation-search.json', json.dumps(search_entries, ensure_ascii=False, separators=(',', ':')).encode())
    write(INDEXNOW_KEY_FILE, indexnow_key)
    # Publish the approved 404 document without the old review robots directive.
    # The hosting configuration still returns HTTP 404 for missing pages.
    not_found = output / '404.html'
    if not_found.is_file():
        if not_found.is_symlink():
            raise ValueError('Unsafe copied 404 document')
        original = not_found.read_bytes()
        final = original.replace(b'<meta name="robots" content="noindex,nofollow">',
                                 b'<meta name="robots" content="index,follow"/>', 1)
        if final != original:
            not_found.write_bytes(final)
    machine_guide = output / 'llms.txt'
    if machine_guide.is_file():
        text = application_facts(machine_guide.read_text(encoding='utf-8'))
        if private_preview:
            notes = '/docs/historical/release-notes/Release-Notes-v' + CURRENT + '.md'
            text = text.replace(GITHUB + 'blob/v' + CURRENT + notes, GITHUB + 'blob/' + guide_revision + notes)
        machine_guide.write_text(text, encoding='utf-8')
    print(f'Rendered {len(metadata[CURRENT]["guides"]) + 1} current guide pages.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--private-preview', action='store_true', help='Unreleased local review only; never deploy')
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    output = args.output.resolve()
    if output.is_relative_to(repo) or not output.is_dir():
        parser.error('Choose an existing public output directory outside the repository')
    render(repo, output, private_preview=args.private_preview)
    report_description_lengths(output)
