"""Render the existing website and check the whole public output before packing it."""
import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

import render_guides
from website_package import PUBLIC_DIRS, inventory, read_website_version

ORIGIN = 'https://caffoot.co.uk'
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
OPTIONAL = set('p li dt dd rt rp option colgroup tbody thead tfoot tr td th'.split())
FILES = ('404.html', 'robots.txt', 'sitemap.xml', 'llms.txt')


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__(convert_charrefs=True)
        self.file = file
        self.ids = set()
        self.links = []
        self.meta = {}
        self.canonical = []
        self.tags = Counter()
        self.stack = []
        self.errors = []
        self.schema = []
        self.features = []
        self.title = []
        self.declared = False
        self.json_script = False
        self.feed(file.read_text(encoding='utf-8'))
        self.close()
        if any(tag not in OPTIONAL for tag in self.stack):
            self.errors.append(f'unclosed elements: {self.stack}')

    def handle_decl(self, declaration):
        self.declared = declaration.lower() == 'doctype html'

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_starttag(self, tag, pairs):
        self.tags[tag] += 1
        attrs = dict(pairs)
        if len(attrs) != len(pairs):
            self.errors.append(f'duplicate attribute on {tag}')
        if tag in OPTIONAL and self.stack and self.stack[-1] == tag:
            self.stack.pop()
        if tag not in VOID:
            self.stack.append(tag)
        ident = attrs.get('id')
        if ident:
            if ident in self.ids:
                self.errors.append(f'duplicate id: {ident}')
            self.ids.add(ident)
        if tag == 'article' and 'feature-page' in attrs.get('class', '').split() and attrs.get('data-feature'):
            self.features.append({'id': ident, 'name': attrs['data-feature']})
        if tag == 'script':
            self.json_script = attrs.get('type') == 'application/ld+json'
        if tag == 'meta':
            key = attrs.get('name') or attrs.get('property')
            if key:
                self.meta.setdefault(key, []).append(attrs.get('content', ''))
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical.append(attrs.get('href'))
        if tag == 'img':
            if 'alt' not in attrs:
                self.errors.append('image is missing alternative text')
        for attr in ('href', 'src', 'poster'):
            if attrs.get(attr):
                self.links.append(attrs[attr])
        if attrs.get('srcset'):
            self.links.extend(item.strip().split()[0] for item in attrs['srcset'].split(',') if item.strip())

    def handle_endtag(self, tag):
        if tag in VOID:
            self.errors.append(f'unexpected closing tag: {tag}')
            return
        while self.stack and self.stack[-1] != tag and self.stack[-1] in OPTIONAL:
            self.stack.pop()
        if self.stack and self.stack[-1] == tag:
            self.stack.pop()
        else:
            self.errors.append(f'unmatched closing tag: {tag}')
        if tag == 'script':
            self.json_script = False

    def handle_data(self, data):
        if self.stack and self.stack[-1] == 'title':
            self.title.append(data)
        if self.json_script and data.strip():
            try:
                self.schema.append(json.loads(data))
            except ValueError:
                self.errors.append('invalid structured data JSON')


def route(name):
    if name.endswith('index.html'):
        return '/' + name.removesuffix('index.html')
    return '/' + name


def build(repo, output):
    output.mkdir()
    for name in PUBLIC_DIRS | set(FILES):
        source = repo / 'website' / name
        dest = output / name
        if source.is_dir():
            shutil.copytree(source, dest)
        else:
            shutil.copyfile(source, dest)
    render_guides.render(repo, output)
    shutil.copyfile(output / 'assets/favicon.ico', output / 'favicon.ico')
    render_guides.report_description_lengths(output)


def verify_feature_bookmarks(home):
    markup = home.file.read_text()
    scripts = re.findall(r'<script>(.*?)</script>', markup, re.S)
    routers = [script for script in scripts if 'location.hash.slice(1)' in script and 'feature-mode' in script]
    if len(routers) != 1 or not home.features or len({item['name'] for item in home.features}) != len(home.features):
        raise ValueError('Missing or ambiguous historical homepage bookmark router.')
    backup = re.search(r'<article\b[^>]*\bid="feature-view-backups"[^>]*>(.*?)</article>', markup, re.S)
    if not backup or 'Standalone HTML v1.3.3: JSON Backup Steps' not in backup[1]:
        raise ValueError('The historical backup bookmark must open the standalone JSON backup guidance.')
    driver = r"""
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { router, features } = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const feature of [...features, {name: 'not-a-feature'}]) {
  const views = features.map(({name, id}) => ({id, dataset: {feature: name}, hidden: true}));
  const location = {hash: '#feature/' + feature.name};
  const document = {
    title: '',
    querySelectorAll(selector) { assert.equal(selector, '.feature-page'); return views; },
    querySelector() { return null; },
    getElementById() { return null; },
    body: {classList: {toggle() {}}}
  };
  const window = {addEventListener() {}, scrollTo() {}};
  vm.runInNewContext(router, {document, location, window}, {timeout: 1000});
  const expected = feature.name === 'backups' ? 'feature-view-backups' : feature.id;
  assert.deepEqual(views.filter(view => !view.hidden).map(view => view.id),
    expected ? [expected] : [], location.hash);
  if (feature.name === 'backups') assert.match(document.title, /^Backup And Restore/);
}
"""
    subprocess.run(['node', '-e', driver], input=json.dumps({'router': routers[0], 'features': home.features}),
                   text=True, check=True)
    return {'feature/' + feature['name'] for feature in home.features}


def verify(repo, output):
    files = inventory(output)
    expected_key = render_guides.INDEXNOW_KEY_FILE
    if (output / expected_key).read_bytes() != expected_key.removesuffix('.txt').encode('ascii'):
        raise ValueError('The public IndexNow key is not exact.')
    sitemap = ElementTree.parse(output / 'sitemap.xml')
    published = [node.text for node in sitemap.findall('{*}url/{*}loc')]
    robots = (output / 'robots.txt').read_text()
    if 'Sitemap: ' + ORIGIN + '/sitemap.xml' not in robots or re.search(r'(?m)^Disallow:\s*/\s*$', robots):
        raise ValueError('Unexpected public robots directives.')
    pages = {route(name): Page(output / name) for name in files if name.endswith('.html')}
    feature_bookmarks = verify_feature_bookmarks(pages['/'])
    exclusions = {'/404.html', '/documentation/guides/'}
    canonicals = {ORIGIN + path for path in pages if path not in exclusions}
    if len(published) != len(set(published)) or set(published) != canonicals:
        raise ValueError('Sitemap does not match the indexable website.')
    llms = (output / 'llms.txt').read_text()
    llms_urls = re.findall(r'https://caffoot\.co\.uk/[^)\s]*', llms)
    if {url.rstrip('.,') for url in llms_urls} != canonicals:
        raise ValueError('llms.txt does not match the approved public routes.')
    app = render_guides.CURRENT
    version = read_website_version(repo / 'website')
    notes = render_guides.GITHUB + f'blob/v{app}/docs/historical/release-notes/Release-Notes-v{app}.md'
    if not llms.startswith(f'# Caffoot Lite v{app}\n') or llms.count(notes) != 1 or '@@' in llms:
        raise ValueError('Machine-readable release facts do not match the published application.')
    tagged_stack = render_guides.GITHUB + f'blob/v{app}/portainer-v{app}.yaml'
    tagged_release = render_guides.GITHUB + f'releases/tag/v{app}'
    if (any(tagged_stack not in pages[path].links for path in ('/', '/documentation/installation/'))
            or tagged_release not in pages['/documentation/installation/'].links):
        raise ValueError('Installation links do not match the published application.')
    historical = set(re.findall(r'\b(/[A-Za-z0-9/_\-.]+)\b',
                                  (repo / 'website/npm-advanced.conf').read_text()))
    if pages['/documentation/guides/'].canonical != [ORIGIN + '/documentation/']:
        raise ValueError('The legacy Guide Index must canonicalise to the Documentation Centre.')
    titles, descriptions, failures = set(), set(), []
    for path, page in pages.items():
        for problem in page.errors:
            failures.append(f'{path}: {problem}')
        if not page.declared or any(page.tags[tag] != 1 for tag in ('html', 'head', 'body', 'h1', 'title')):
            failures.append(f'{path}: invalid required HTML structure')
        page_title = ''.join(page.title).strip()
        if not page_title:
            failures.append(f'{path}: empty title')
        if path not in exclusions:
            description, = page.meta.get('description', [''])
            if page.canonical != [ORIGIN + path] or page.meta.get('robots') != ['index,follow']:
                failures.append(f'{path}: unexpected canonical or robots')
            if not description or description in descriptions or page_title in titles:
                failures.append(f'{path}: missing or duplicate metadata')
            for key, value in [('og:title', page_title), ('twitter:title', page_title),
                               ('og:description', description), ('twitter:description', description)]:
                if page.meta.get(key) != [value]:
                    failures.append(f'{path}: metadata mismatch ({key})')
            titles.add(page_title)
            descriptions.add(description)
        if path != '/404.html':
            text = page.file.read_text()
            footer_label = f'Application: v{app} · Website: {version}'
            if (page.tags['footer'] != 1 or text.count(footer_label) != 1
                    or text.count('data-analytics-preferences') != 1 or 'analytics-footer-status' not in page.ids
                    or ('year' in page.ids) != (path == '/') or '<!-- shared-site-footer -->' in text
                    or re.search(r'@@[A-Z_]+@@', text)):
                failures.append(f'{path}: unresolved or inconsistent shared footer')
            if re.search(r'data-analytics-event\s*=', text):
                failures.append(f'{path}: unexpected analytics tracking hook')
            if ('analytics-panel' not in page.ids or 'Website analytics are currently disabled' in text
                    or '/assets/privacy.js' not in page.links
                    or 'Analytics are off unless you choose to allow them.' not in text):
                failures.append(f'{path}: active privacy wording or controls are missing')
        for ref in page.links:
            url = urlsplit(urljoin(ORIGIN + path, ref))
            if url.scheme in {'mailto', 'tel'} or url.hostname not in {'caffoot.co.uk', 'www.caffoot.co.uk'}:
                if url.scheme in {'javascript', 'data', 'file'}:
                    failures.append(f'{path}: unsafe reference')
                continue
            if url.scheme != 'https' or url.hostname != 'caffoot.co.uk':
                failures.append(f'{path}: non-canonical local link {ref}')
                continue
            local = unquote(url.path)
            if local.endswith('/index.html'):
                local = local.removesuffix('index.html')
            if local in pages:
                fragment = unquote(url.fragment)
                if fragment and fragment not in pages[local].ids and not (
                    local == '/' and fragment in feature_bookmarks
                ):
                    failures.append(f'{path}: missing target {ref}')
            elif local.lstrip('/') not in files and local.rstrip('/') not in historical:
                failures.append(f'{path}: missing local resource {ref}')
    software = [schema for schema in pages['/'].schema if isinstance(schema, dict)
                and schema.get('@type') == 'SoftwareApplication']
    if (len(software) != 1 or software[0].get('softwareVersion') != render_guides.CURRENT
            or software[0].get('url') != ORIGIN + '/'):
        failures.append('Homepage structured data does not describe the accepted public application.')
    if failures:
        raise ValueError('\n'.join(failures))
    print(f'Checked {len(pages)} HTML pages, {len(canonicals)} canonicals and {len(files)} public files.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    if args.output.resolve().is_relative_to(repo):
        parser.error('Choose a new directory outside the repository.')
    build(repo, args.output)
    verify(repo, args.output)
