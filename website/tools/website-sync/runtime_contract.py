"""Narrow text substitutions in the pinned homepage's inline runtime scripts."""

import json
import re
from html.parser import HTMLParser


class RuntimeContractError(ValueError):
    pass


class Scripts(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.offsets = [0] + [m.end() for m in re.finditer('\n', source)]
        self.spans = []
        self.start = None
        self.feed(source)
        self.close()
        if self.start is not None:
            raise RuntimeContractError('Unclosed inline script')

    def position(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, attrs):
        if tag == 'script' and not attrs:
            self.start = self.position() + len(self.get_starttag_text())

    def handle_endtag(self, tag):
        if tag == 'script' and self.start is not None:
            self.spans.append((self.start, self.position()))
            self.start = None


def js(value):
    return (json.dumps(value, ensure_ascii=True, separators=(',', ':'), allow_nan=False)
            .replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026'))


def patch_script(source, marker, changes):
    spans = [(a, b) for a, b in Scripts(source).spans if marker in source[a:b]]
    if len(spans) != 1:
        raise RuntimeContractError('Expected exactly one matching inline script')
    a, b = spans[0]
    script = source[a:b]
    for old, new in changes:
        if script.count(old) != 1:
            raise RuntimeContractError('Missing or duplicate approved runtime destination')
        script = script.replace(old, new, 1)
    return source[:a] + script + source[b:]


OLD_TITLE = 'document.title=active?({ipam:"IP Address Management",devices:"Device Inventory",racks:"Network Racks",backups:"Backup & Restore"}[active]+" | Caffoot Lite"):"Caffoot Lite v2.1 | Self-Hosted IPAM, Devices & Network Racks";'
OLD_DESCRIPTIONS = 'const descriptions={ipam:"Explore Caffoot Lite IPv4 subnet management, IP allocations, reservations and VLAN documentation.",devices:"Document network devices, hardware details, locations and primary IP addresses with Caffoot Lite.",racks:"Record equipment and accessories on the front and rear faces of network racks with Caffoot Lite.",backups:"Understand one-way standalone v1.3.3 JSON migration and protect Caffoot Lite v2.1 persistent Docker data with external backups."};'
OLD_META = 'if(meta)meta.content=active?descriptions[active]:"Free, open-source, self-hosted IPAM, device inventory and network rack documentation. Caffoot Lite v2.1 supports shared inventory and section permissions.";'


def patch_legacy_metadata(source, home, features):
    """Change only metadata assignments; preserve the existing route/scroll logic."""
    routes = {'home': {'title': home['seo']['title'], 'description': home['seo']['description']}}
    for feature in features['features']:
        if 'legacyView' not in feature:
            continue
        item = feature['legacyView']
        key = item['routeKey']
        if key in routes or key not in {'ipam', 'devices', 'racks'}:
            raise RuntimeContractError('Unexpected legacy route')
        routes[key] = {'title': item['seoTitle'], 'description': item['seoDescription']}
    item = home['legacyBackups']
    routes['backups'] = {'title': item['seoTitle'], 'description': item['seoDescription']}
    if set(routes) != {'home', 'ipam', 'devices', 'racks', 'backups'}:
        raise RuntimeContractError('Incomplete legacy route metadata')
    return patch_script(source, 'const valid=new Set(["ipam","devices","racks","backups"]);', (
        (OLD_TITLE, 'const routeMetadata=' + js(routes) + ';\ndocument.title=routeMetadata[active||"home"].title;'),
        (OLD_DESCRIPTIONS, ''),
        (OLD_META, 'if(meta)meta.content=routeMetadata[active||"home"].description;'),
    ))


COPY_FIELDS = (
    ("feedback.textContent='Stack copied. Change the example server address and port. Docker creates the named data volume for new installations.';", 'feedback.textContent=', 'copySuccessMessage'),
    ("button.textContent='Copied!';", 'button.textContent=', 'copySuccessLabel'),
    ("feedback.textContent='Clipboard access is unavailable here. Select the stack text and copy it manually.';", 'feedback.textContent=', 'copyFailureMessage'),
    ("button.textContent='Copy stack';", 'button.textContent=', 'copyFailureLabel'),
)


def patch_copy_feedback(source, install):
    """Feedback mapping for a representative fixture, not permission to enable draft Copy Stack."""
    return patch_script(source, "const button=document.getElementById('copy-stack');", (
        (old, prefix + js(install[key]) + ';') for old, prefix, key in COPY_FIELDS
    ))
