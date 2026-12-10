"""Render the existing versioned guides into the existing website layout."""
import argparse
import hashlib
import json
import posixpath
import re
import unicodedata
from html import escape
from pathlib import Path
from urllib.parse import unquote, urlsplit

from markdown_it import MarkdownIt

CURRENT = '2.3.1'
VERSIONS = ('2.2', '2.2.1', '2.2.2', '2.3.0', CURRENT)
# The preview uses the accepted guide snapshot. Set the public pin only after
# publication has been verified and Steve has approved the public website switch.
PREVIEW_GUIDE_REVISION = '8791dfbef4d9041783dc92fd233f5e5827862108'
PUBLISHED_GUIDE_REVISION = '8791dfbef4d9041783dc92fd233f5e5827862108'
BASE = 'docs/how-tos/features-and-instructions/'
GITHUB = 'https://github.com/Caffoot/Caffoot-Lite/'
ARCHIVE_REVISIONS = {
    '2.2': '4197126a4cde4e48c0b9333087fd9bc585e3c3b1',
    '2.2.1': '0fa4335b368d6e0ffa6489380f7db8d101295294',
    '2.2.2': '9b97863891702f38ffe7c285bfd3164359bb7a0b',
    '2.3.0': 'ec9c9239c90d2da2d09582842377778a1b088a02',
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
            f'<section data-method="{key}">' + part.replace('<pre>', '<pre tabindex="0">') + '</section>'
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
    return (page.replace('</head>', '<link rel="stylesheet" href="/assets/installation-selector.css"/></head>', 1)
            .replace('</body>', '<script src="/assets/installation-selector.js"></script></body>', 1))


def current_guide_title(guide):
    """Keep title metadata stable for permanent documentation URLs."""
    if not guide:
        return 'User and Administrator Guides | Caffoot Lite'
    if seo := guide.get('seo'):
        return seo['title']
    # Use the existing topic title, preserving acronyms and product names.
    return re.sub(r'(?<!^)\b(?:And|In|Or|The)\b', lambda word: word[0].lower(), guide['seoTitle'])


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
    if not re.fullmatch(r'[0-9a-f]{40}', guide_revision):
        raise ValueError('Set the approved, published guide revision before rendering')
    def source_file(name):
        path = repo / name
        if not path.is_file() or path.resolve() != path.absolute() or not path.resolve().is_relative_to(repo):
            raise ValueError(f'Invalid source file: {name}')
        return path

    template = (Path(__file__).parent / 'guide.html').read_text(encoding='utf-8')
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
                anchor = re.fullmatch(r'<a id="([a-z0-9_-]+)"></a>', token.content)
                if anchor and i and tokens[i-1].type == 'paragraph_open' and tokens[i+1].type == 'paragraph_close':
                    value = anchor[1]
                    if value in ids:
                        raise ValueError(f'Duplicate anchor: {source}#{value}')
                    ids.add(value)
                    for t in (tokens[i-1], tokens[i+1]):
                        t.hidden = True
                    token.type, token.content = 'html_inline', f'<a id="{value}"></a>'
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
        href = destination
        event = ' data-analytics-event="download_link_click"' if href in {GITHUB+'releases/tag/v1.3.3', GITHUB+'releases/tag/v'+CURRENT} else ''
        return f'<a href="{escape(href)}"' + (' aria-current="page"' if current else '') + event + f'>{escape(label)}</a>'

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
    } | {GITHUB+'issues/'+issue for issue in ('525', '526', '532', '534', '538')} | {GITHUB+'commit/b20a323984372f98e732a8ef1a2895dfc246adc5'}
    public_links.update(['https://github.com/Caffoot/Caffoot-Lite/issues/561', 'https://github.com/Caffoot/Caffoot-Lite/releases', 'https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7521211428', 'https://github.com/Caffoot/Caffoot-Lite/commit/540e28d877351f12317b6d48571cddedc751752f', 'https://github.com/Caffoot/Caffoot-Lite/pull/553#issuecomment-7522817517'])
    public_links.add(GITHUB + 'commit/d69357ec5ce674492f153d4af9e00833bd3064a5')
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
    for source, page in routes.items():
        v = source[len(BASE):].split('/')[0][1:]
        if v != CURRENT:
            continue
        data = metadata[v]
        guides = {g['id']: g for g in data['guides']}
        selected = next((g for g in guides.values() if g['sourcePath'] == source), None)
        root = route(v)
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
                if value in {GITHUB+'releases/tag/v1.3.3', GITHUB+'releases/tag/v'+CURRENT}:
                    t.attrSet('data-analytics-event', 'download_link_click')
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
            elif target.endswith('.png'):
                prefixes = tuple(BASE + f'v{x}/screenshots/' for x in VERSIONS)
                if not target.startswith(prefixes + ('docs/development-handovers/evidence/',)) or fragment:
                    raise ValueError(f'Invalid screenshot: {target}')
                raw = source_file(target).read_bytes()
                if not raw.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') or (t.type == 'image' and not t.content.strip()):
                    raise ValueError(f'Invalid PNG or missing alt text: {target}')
                image_version = next((version for version, prefix in zip(VERSIONS, prefixes)
                                      if target.startswith(prefix)), '2.2')
                key = raw if (image_version != '2.2' or target.startswith(prefixes[0]+'stage-6-7-approved/')) else target.encode()
                destination = f'/assets/v{image_version}/guides/{hashlib.sha256(key).hexdigest()[:12]}-{Path(target).name}'
                write(destination, raw)
            else:
                current_notes = f'docs/historical/release-notes/Release-Notes-v{v}.md'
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
        # The image description names the controls; the capture record retains provenance.
        html = re.sub(r'(alt="Weekly Support Schedule and schedule preview) in Caffoot Lite v[0-9]+(?:\.[0-9]+)+\.(")',
                      r'\1.\2', html)
        h1 = re.search(r'<h1\b[^>]*>.*?</h1>', html, re.S)
        if not h1:
            raise ValueError(f'Missing guide heading: {source}')
        top_anchors = html[:h1.start()]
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
        if page == "/documentation/installation/":
            body, home_installation = installation_panels(body)
        def a(dest, label, current=False):
            return link(dest, label, current)
        def listing(ids):
            return '<ul>' + ''.join('<li>'+a(route(v, guides[i]['slug']), guides[i]['title'], selected is guides[i])+'</li>' for i in ids) + '</ul>'
        previous_versions = ('<nav class="version-links" aria-label="Documentation Versions">'
                             + a(GITHUB+'tree/main/'+BASE.rstrip('/'), 'Previous Versions') + '</nav>')
        ordered = [i for c in data['categories'] for i in c['guideIds']]
        if len(ordered) != len(guides) or set(ordered) != set(guides):
            raise ValueError('Incomplete guide navigation')
        content = previous_versions if selected else ''
        if not selected:
            for audience in data['landing']['audiences']:
                content += f'<section class="audience-guides" id="{escape(audience["anchor"])}"><h2>{escape(audience["indexHeading"])}</h2><p class="documentation-shortcut">{escape(data["landing"]["shortcutLabel"])}</p>' + ''.join('<h3>'+escape(t['label'])+'</h3>'+listing(t['guideIds']) for t in audience['topics']) + '</section>'
            content += '<section id="documentation-categories"><h2 id="browse-guides-by-task">Browse Guides By Task</h2><div class="documentation-categories">'
            for c in data['categories']:
                content += '<section class="documentation-category"><h3>'+escape(c['title'])+'</h3><p>'+escape(c['description'])+'</p>'+(previous_versions if c['id']=='previous-versions' else '<p>'+a(root, f'Read The Guide Index')+'</p>' if c['id']=='getting-started' else listing(c['guideIds']))+'</section>'
            content += '</div></section>'
        content += '<article class="guide-body prose">'+body+'</article>'
        if selected:
            related = list(dict.fromkeys(selected.get('relatedGuideIds', []) + next(c['guideIds'] for c in data['categories'] if c['id']==selected['categoryId']) + [i for i in ordered if route(v, guides[i]['slug']) in linked]))
            related = [i for i in related if i != selected['id']]
            if related:
                content += '<section class="related-guides" aria-label="Explore More Guides"><h2>Explore More Guides</h2>'+listing(related)+'</section>'
        order = [None] + ordered
        position = order.index(selected['id'] if selected else None)
        content += '<nav class="guide-pagination" aria-label="Previous And Next Guides">'
        for offset, label in ((-1,'Previous'), (1,'Next')):
            if 0 <= position+offset < len(order):
                i = order[position+offset]
                content += a(route(v, guides[i]['slug']) if i else root, label+': '+(guides[i]['title'] if i else 'Guide Index'))
        content += '</nav>'
        browse = '<p>'+a('/documentation/', 'Documentation Centre')+'</p><p>'+a(root, 'Guide Index', not selected)+'</p>' + ''.join('<h3>'+escape(c['title'])+'</h3>'+listing(c['guideIds']) for c in data['categories'] if c['guideIds']) + '<p>'+a('/faq/', 'Frequently Asked Questions')+'</p>'
        toc = '<ul>' + ('' if selected else '<li>'+a('#browse-guides-by-task', 'Browse Guides By Task')+'</li>') + ''.join('<li'+(' class="toc-sub"' if tag=='h3' else '')+'>'+a('#'+ident, label)+'</li>' for tag, ident, label in headings[source] if tag in ('h2','h3')) + '</ul>'
        sidebar = f'<aside class="feature-sidebar" aria-label="Documentation Navigation"><nav class="feature-sidebar-box doc-navigation"><details open><summary>On This Page</summary>{toc}</details><details open><summary>Browse Guides</summary>{browse}</details></nav></aside>'
        hero = '<nav class="breadcrumbs" aria-label="Breadcrumb">'+'<span aria-hidden="true">/</span>'.join([a('/','Home'),a('/documentation/','Documentation'),a(root,'v'+v),'<span>'+escape(selected['title'] if selected else 'Guide Index')+'</span>'])+'</nav>'+top_anchors+h1[0]+'<p>'+escape(visible_intro)+'</p>'
        seo = selected.get('seo') if selected else None
        page_title = current_guide_title(selected)
        # Retain the existing description text, including its release reference.
        page_description = (seo['description'] if seo else
                            f"{selected['seoTitle'].removesuffix(' | Caffoot Lite')} — v{v}. {intro}"
                            if selected else intro)
        values = dict(title=escape(page_title), description=escape(page_description), route=page, root='/', robots='index,follow', hero=hero, content=content, sidebar=sidebar)
        result = re.sub(r'\{\{(\w+)\}\}', lambda m: values[m[1]], template)
        if page == '/documentation/installation/':
            result = installation_assets(result)
        write(page+'index.html', preview_destinations(result).encode())
    home = source_file('website/index.html').read_text(encoding='utf-8')
    marker = '<!-- installation-selector -->'
    if home_installation is None or home.count(marker) != 1:
        raise ValueError('Missing homepage installation selector')
    home = installation_assets(home.replace(marker, home_installation, 1))
    write('index.html', preview_destinations(home).encode())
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
    if private_preview and machine_guide.is_file():
        text = machine_guide.read_text(encoding='utf-8')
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
