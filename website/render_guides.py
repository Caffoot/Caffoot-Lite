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

VERSIONS = ('2.2', '2.2.1')
BASE = 'docs/how-tos/features-and-instructions/'
GITHUB = 'https://github.com/Caffoot/Caffoot-Lite/'
ARCHIVED_V22 = GITHUB + 'blob/4197126a4cde4e48c0b9333087fd9bc585e3c3b1/'


def route(version, slug=''):
    if version == '2.2.1':
        return '/documentation/' + (slug or 'guides') + '/'
    return f'/documentation/v{version}/' + (slug + '/' if slug else '')


def slug(text):
    return ''.join('-' if c == ' ' else c for c in text.lower()
                   if c in ' -_' or unicodedata.category(c)[0] in 'LMN')


def walk(tokens):
    for token in tokens:
        yield token
        yield from walk(token.children or [])


def render(repo, output):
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
        event = ' data-analytics-event="download_link_click"' if href == GITHUB+'releases/tag/v1.3.3' else ''
        return f'<a href="{escape(href)}"' + (' aria-current="page"' if current else '') + event + f'>{escape(label)}</a>'

    def write(name, content):
        target = output / name.lstrip('/')
        if target.resolve() != target.absolute() or not target.resolve().is_relative_to(output):
            raise ValueError(f'Unsafe output path: {name}')
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and target.read_bytes() != content:
            raise ValueError(f'Output collision: {name}')
        target.write_bytes(content)

    for source, page in routes.items():
        v = source[len(BASE):].split('/')[0][1:]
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
                if t.type == 'image' or value not in ('https://www.iana.org/time-zones', GITHUB+'releases/tag/v1.3.3', GITHUB+'releases/tag/v2.2.1'):
                    raise ValueError(f'Unsafe remote link: {source}: {value}')
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(source), unquote(u.path))) if u.path else source
            if target.startswith(('../', '/')) or u.query or '\\' in target:
                raise ValueError(f'Unsafe local link: {value}')
            fragment = unquote(u.fragment)
            if target in routes:
                if fragment and fragment not in anchors[target]:
                    raise ValueError(f'Missing anchor: {target}#{fragment}')
                if v == '2.2.1' and target.startswith(BASE + 'v2.2/'):
                    t.attrSet(attr, ARCHIVED_V22 + target + ('#' + u.fragment if fragment else ''))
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
                image_version = '2.2.1' if target.startswith(prefixes[1]) else '2.2'
                key = raw if target.startswith((prefixes[1], prefixes[0]+'stage-6-7-approved/')) else target.encode()
                destination = f'/assets/v{image_version}/guides/{hashlib.sha256(key).hexdigest()[:12]}-{Path(target).name}'
                write(destination, raw)
            else:
                allowed = {BASE+f'v{v}/'+name for name in (f'portainer-v{v}.yaml', f'compose-v{v}.yaml', 'screenshots/README.md')} | {'docs/development-guide/Account-Recovery.md', 'docs/Release-Notes-v2.2.1.md', 'docs/historical/release-notes/Release-Notes-v2.2.1.md', 'docs/historical/development-handovers/v2.2.1.md'}
                if t.type == 'image' or target not in allowed or not source_file(target).is_file():
                    raise ValueError(f'Missing local source: {target}')
                if target == BASE + 'v2.2.1/portainer-v2.2.1.yaml' and not fragment:
                    t.attrSet(attr, '/#install')
                    continue
                revision = '2f92aaf0993bc2a61690ae0a54000314c8b6ac37'  # Reviewed source for non-guide links.
                if target == BASE + 'v2.2.1/compose-v2.2.1.yaml':
                    revision = 'a0ed9e45053ff92eeb2bde7880cf47792bf57ad0'  # Updated published Compose example.
                t.attrSet(attr, GITHUB + 'blob/' + revision + '/' + target + ('#' + u.fragment if fragment else ''))
                continue
            t.attrSet(attr, destination)
        title = selected['seoTitle'] if selected else f'v{v} User And Administrator Guides | Caffoot Lite'
        intro = selected['description'] if selected else f'Choose a task and follow the complete guide for Caffoot Lite v{v}.'
        if v == '2.2.1':
            title = title.removesuffix(' | Caffoot Lite') + ' — v2.2.1 | Caffoot Lite'
        html = md.renderer.render(tokens, md.options, {})
        h1 = re.search(r'<h1\b[^>]*>.*?</h1>', html, re.S)
        if not h1:
            raise ValueError(f'Missing guide heading: {source}')
        body = html[:h1.start()] + html[h1.end():]
        def a(dest, label, current=False):
            return link(dest, label, current)
        def listing(ids):
            return '<ul>' + ''.join('<li>'+a(route(v, guides[i]['slug']), guides[i]['title'], selected is guides[i])+'</li>' for i in ids) + '</ul>'
        versions = '<nav class="version-links" aria-label="Documentation Versions">' + a(route('2.2.1'), 'v2.2.1', v=='2.2.1') + a(ARCHIVED_V22+BASE+'v2.2/README.md', 'v2.2') + a(GITHUB+'blob/4c72ffcc6b0799098b3119c0bf577082783f50e2/docs/historical/features-and-instructions/v2.1/README.md', 'v2.1') + a(GITHUB+'releases/tag/v1.3.3', 'Standalone v1.3.3') + '</nav>'
        ordered = [i for c in data['categories'] for i in c['guideIds']]
        if len(ordered) != len(guides) or set(ordered) != set(guides):
            raise ValueError('Incomplete guide navigation')
        content = versions
        if not selected:
            for audience in data['landing']['audiences']:
                content += f'<section class="audience-guides" id="{escape(audience["anchor"])}"><h2>{escape(audience["indexHeading"])}</h2><p class="documentation-shortcut">{escape(data["landing"]["shortcutLabel"])}</p>' + ''.join('<h3>'+escape(t['label'])+'</h3>'+listing(t['guideIds']) for t in audience['topics']) + '</section>'
            content += '<section id="documentation-categories"><h2 id="browse-guides-by-task">Browse Guides By Task</h2><div class="documentation-categories">'
            for c in data['categories']:
                content += '<section class="documentation-category"><h3>'+escape(c['title'])+'</h3><p>'+escape(c['description'])+'</p>'+(versions if c['id']=='previous-versions' else '<p>'+a(root, f'Read The v{v} Guide Index')+'</p>' if c['id']=='getting-started' else listing(c['guideIds']))+'</section>'
            content += '</div></section>'
        content += '<article class="guide-body prose">'+body+'</article>'
        if selected:
            related = list(dict.fromkeys(selected.get('relatedGuideIds', []) + next(c['guideIds'] for c in data['categories'] if c['id']==selected['categoryId']) + [i for i in ordered if route(v, guides[i]['slug']) in linked]))
            related = [i for i in related if i != selected['id']]
            if related:
                content += '<section class="related-guides" aria-label="Related Guides"><h2>Related Guides</h2>'+listing(related)+'</section>'
        order = [None] + ordered
        position = order.index(selected['id'] if selected else None)
        content += '<nav class="guide-pagination" aria-label="Previous And Next Guides">'
        for offset, label in ((-1,'Previous'), (1,'Next')):
            if 0 <= position+offset < len(order):
                i = order[position+offset]
                content += a(route(v, guides[i]['slug']) if i else root, label+': '+(guides[i]['title'] if i else f'v{v} Guide Index'))
        content += '</nav>'
        browse = '<p>'+a('/documentation/', 'Choose Your Version')+'</p><p>'+a(root, f'v{v} Guide Index', not selected)+'</p>' + ''.join('<h3>'+escape(c['title'])+'</h3>'+listing(c['guideIds']) for c in data['categories'] if c['guideIds']) + '<p>'+a('/faq/', 'Frequently Asked Questions')+'</p>'
        toc = '<ul>' + ('' if selected else '<li>'+a('#browse-guides-by-task', 'Browse Guides By Task')+'</li>') + ''.join('<li'+(' class="toc-sub"' if tag=='h3' else '')+'>'+a('#'+ident, label)+'</li>' for tag, ident, label in headings[source] if tag in ('h2','h3')) + '</ul>'
        sidebar = f'<aside class="feature-sidebar" aria-label="Documentation Navigation"><nav class="feature-sidebar-box doc-navigation"><details open><summary>On This Page</summary>{toc}</details><details open><summary>Browse v{v} Guides</summary>{browse}</details></nav></aside>'
        hero = '<nav class="breadcrumbs" aria-label="Breadcrumb">'+'<span aria-hidden="true">/</span>'.join([a('/','Home'),a('/documentation/','Documentation'),a(root,'v'+v),'<span>'+escape(selected['title'] if selected else 'Guide Index')+'</span>'])+'</nav>'+h1[0]+'<p>'+escape(intro)+'</p>'
        values = dict(title=escape(title), description=escape(title.removesuffix(' | Caffoot Lite') + '. ' + intro if v == '2.2.1' else intro), route=page, root='/', robots='index,follow' if v == '2.2.1' else 'noindex,follow', hero=hero, content=content, sidebar=sidebar)
        result = re.sub(r'\{\{(\w+)\}\}', lambda m: values[m[1]], template)
        write(page+'index.html', result.encode())
        if v == '2.2.1':
            # Keep previously published addresses working; the canonical points to the clean URL.
            old_page = '/documentation/v2.2.1/' + (selected['slug'] + '/' if selected else '')
            write(old_page+'index.html', result.encode())
    print(f'Rendered {len(routes)} guide pages.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    output = args.output.resolve()
    if output.is_relative_to(repo) or not output.is_dir():
        parser.error('Choose an existing public output directory outside the repository')
    render(repo, output)
