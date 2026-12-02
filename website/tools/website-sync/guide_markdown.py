"""Safe, two-pass guide conversion; no file writes or network access."""

import posixpath
import re
import unicodedata
from importlib.metadata import version
from urllib.parse import unquote, urlsplit

from versions import VERSIONS, guide_prefix, documentation_root

from markdown_it import MarkdownIt
from markdown_it.token import Token


PREFIX = 'docs/how-tos/features-and-instructions/v2.2/'
EXPLICIT = {
    PREFIX + name: frozenset(anchors) for name, anchors in (
        ('Departments-and-Shared-Equipment.md', ('department-details--unreleased-v22',)),
        ('Staff-Members.md', ('mark-inactive-or-reactivate',)),
        ('Service-Desk-Tickets.md', ('read-unread-replies-in-the-it-queue',)),
        ('Service-Desk-Administration.md', ('understand-unread-reply-indicators',)),
        ('Installation.md', ('install-an-isolated-v22-review-instance',
                             'understand-the-draft-examples',
                             'method-1--portainer-stack-editor',
                             'method-2--docker-compose-source-build')),
        ('Connected-Equipment-Journey.md', ('a-connected-equipment-example--aster-services',)),
        ('Connected-Service-Desk-Journey.md', ('a-connected-service-desk-example--aster-services',)),
        ('Devices.md', ('devices--creating-editing-and-managing-equipment', 'worked-example--add-a-switch')),
        ('IPAM.md', ('ipam--subnets-vlans-and-individual-addresses', 'worked-example--add-one-subnet')),
        ('Racks.md', ('network-racks--enclosures-elevations-and-equipment-placement',)),
        ('Legacy-Import-and-Docker-Upgrade.md', ('start-the-review-image-and-check-the-result',)),
        ('README.md', ('draft-v22-user-and-administrator-guides',)),
    )
}
# Preserve the reviewed inherited compatibility addresses in the candidate.
EXPLICIT.update({path.replace('/v2.2/', '/v2.2.1/'): anchors for path, anchors in list(EXPLICIT.items())})
for name, anchors in {
    'Racks.md': ('network-racks--v221-unreleased-corrections',),
    'README.md': ('v22-user-and-administrator-guides',),
    'Installation.md': ('install-caffoot-lite-v22',),
}.items():
    path = guide_prefix('2.2.1') + name
    EXPLICIT[path] |= frozenset(anchors)

MARKUP = re.compile(r'<\s*(?:/?[A-Za-z][A-Za-z0-9:-]*(?=[\s/>])|[!?])')


class MarkdownError(ValueError):
    """Unapproved or unresolved Markdown content."""


def need(ok, message):
    if not ok:
        raise MarkdownError(message)


def parser():
    need(version('markdown-it-py') == '4.3.0' and version('mdurl') == '0.1.2',
         'Approved parser versions required')
    md = MarkdownIt('commonmark', {'html': False, 'linkify': False}).enable('table')
    # Tokenise disallowed URLs too so our mandatory resolver rejects them
    # rather than silently leaving an unsafe Markdown link as ordinary text.
    md.validateLink = lambda _: True
    return md


def heading_text(children):
    return ''.join(t.content if t.type in ('text', 'code_inline') else
                   ' ' if t.type in ('softbreak', 'hardbreak') else
                   heading_text(t.children or []) if t.type == 'image' else ''
                   for t in children)


def slug(text):
    # GitHub-style: lowercase, remove punctuation/symbols except - and _,
    # replace each space (including consecutive spaces) with a hyphen.
    return ''.join('-' if c == ' ' else c for c in text.lower()
                   if c in ' -_' or unicodedata.category(c)[0] in 'LMN')


def parse_guide(md, path, source):
    tokens = md.parse(source)
    output, ids, headings, explicit = [], set(), set(), set()
    lines = source.splitlines()
    i = 0
    expected = EXPLICIT.get(path, frozenset())
    if path == guide_prefix("2.2.1") + "Legacy-Import-and-Docker-Upgrade.md" and '<a id="upgrade-v22-to-the-v221-candidate"></a>' in lines:
        expected = expected | {"upgrade-v22-to-the-v221-candidate"}
    while i < len(tokens):
        t = tokens[i]
        anchor = next((value for value in expected
                       if t.type == 'paragraph_open' and t.level == 0 and
                       t.map and t.map[1] == t.map[0] + 1 and
                       lines[t.map[0]] == f'<a id="{value}"></a>' and
                       [v.type for v in tokens[i:i+3]] ==
                       ['paragraph_open', 'inline', 'paragraph_close']), None)
        if anchor is not None:
            need(anchor not in ids, f'{path}: duplicate explicit anchor {anchor}')
            ids.add(anchor)
            explicit.add(anchor)
            a = Token('anchor_open', 'a', 1, attrs={'id': anchor}, block=True)
            z = Token('anchor_close', 'a', -1, block=True)
            output.extend((a, z))
            i += 3
            continue
        if t.type == 'heading_open':
            base = slug(heading_text(tokens[i+1].children or []))
            need(bool(base), f'{path}: empty heading anchor')
            anchor, count = base, 0
            while anchor in headings:
                count += 1
                anchor = f'{base}-{count}'
            need(anchor not in ids, f'{path}: explicit/heading collision {anchor}')
            headings.add(anchor)
            ids.add(anchor)
            t.attrSet('id', anchor)
        output.append(t)
        i += 1
    if path in EXPLICIT:
        need(explicit == expected, f'{path}: missing approved explicit anchor')
    return output, ids


def walk(tokens):
    for token in tokens:
        yield token
        yield from walk(token.children or [])


def clean_url(value):
    need(bool(value) and not re.search(r'[\\\x00-\x20\x7f]', value), 'Unsafe URL')
    decoded = unquote(value, errors='strict')
    need(not re.search(r'[\\\x00-\x1f\x7f]', decoded), 'Unsafe encoded URL')
    try:
        return urlsplit(value)
    except ValueError as exc:
        raise MarkdownError('Malformed URL') from exc


def https(value):
    p = clean_url(value)
    need(p.scheme == 'https' and bool(p.hostname) and p.username is None and
         p.password is None and p.port in (None, 443), 'Expected approved HTTPS URL')
    return value


def local_path(path, value):
    need(not value.startswith('/'), 'Absolute source path is not allowed')
    target = posixpath.normpath(posixpath.join(posixpath.dirname(path), unquote(value)))
    need(target not in ('.', '..') and not target.startswith(('../', '/')), 'Source path escapes checkout')
    return target


def resolve(path, value, kind, routes, ids, images, external):
    p = clean_url(value)
    if p.scheme or p.netloc:
        need(kind == 'link' and value in external, f'{path}: unapproved remote URL {value}')
        return https(external[value])
    need(not p.query, f'{path}: unexpected query string')
    target = local_path(path, p.path) if p.path else path
    fragment = unquote(p.fragment)
    # Ordinary Markdown links to a PNG must use the same verified asset map
    # as inline images; they must not bypass it via the external link map.
    if kind == 'image' or target.lower().endswith('.png'):
        need(not fragment and target in images, f'{path}: unapproved image {target}')
        dest = images[target]
        need(bool(re.fullmatch(r'/assets/[A-Za-z0-9_./-]+\.png', dest)) and
             all(part not in ('', '.', '..') for part in dest[1:].split('/')), 'Invalid image destination')
        return dest
    if target in routes:
        need(not fragment or fragment in ids[target], f'{path}: unresolved fragment {target}#{fragment}')
        return ('' if target == path and fragment else routes[target]) + ('#' + p.fragment if fragment else '')
    key = (target, fragment)
    need(key in external, f'{path}: unapproved external source {key}')
    return https(external[key])


def convert(sources, routes, images, external):
    """Convert explicitly supplied, verified source/route/asset maps together.

    `images` contains only individually approved/verified source paths.
    `external` maps exact URL strings or (source path, fragment) pairs to
    reviewed HTTPS destinations; no implicit repository-wide publishing.
    """
    need(set(sources) == set(routes) and len(set(routes.values())) == len(routes), 'Invalid guide route map')
    for path, route in routes.items():
        matches = [v for v in VERSIONS if path.startswith(guide_prefix(v))]
        need(len(matches) == 1, 'Invalid guide source version')
        prefix, root = guide_prefix(matches[0]), documentation_root(matches[0])
        need(path.endswith('.md') and '/' not in path[len(prefix):] and
             bool(re.fullmatch(re.escape(root) + r'(?:[a-z0-9-]+/)?', route)), 'Invalid guide source or route')
    md = parser()
    parsed = {path: parse_guide(md, path, source) for path, source in sorted(sources.items())}
    ids = {path: result[1] for path, result in parsed.items()}
    rendered = {}
    for path, (tokens, _) in parsed.items():
        for token in walk(tokens):
            need(token.type not in ('html_inline', 'html_block') and
                 not (token.type == 'text' and MARKUP.search(token.content)), f'{path}: unexpected raw markup')
            if token.type in ('link_open', 'image'):
                attr = 'href' if token.type == 'link_open' else 'src'
                token.attrSet(attr, resolve(path, token.attrGet(attr), 'link' if attr == 'href' else 'image',
                                            routes, ids, images, external))
        rendered[path] = md.renderer.render(tokens, md.options, {})
    return rendered, ids
