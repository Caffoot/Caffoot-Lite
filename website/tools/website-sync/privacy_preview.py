"""Approved Batch 7 offline additions; no application or published-root edits."""
from versions import page_count, guide_prefix, documentation_root

from html import escape
import json
from pathlib import Path
import re

from markdown_it import MarkdownIt

from documentation_preview import destination, relative, new_page, validate_complete, ROOT, INDEX
from guide_preview import require, digest
from inputs import source_file
from intro_fixture import Spans, one, opening

PAGE = 'privacy/index.html'
ASSETS = {'assets/privacy.css', 'assets/privacy.js'}
HERE = Path(__file__).resolve().parent
INACTIVE = ('Offline review: analytics are not currently enabled. Preference selection does not '
            'start collection. This is the approved prospective notice; the bracketed details and '
            'publication date require confirmation before publication.')
PANEL = '''<section id="analytics-panel" class="privacy-panel" role="dialog" aria-modal="false" aria-labelledby="analytics-heading" hidden>
<div class="privacy-panel-header"><img src="{logo}" alt="" width="42" height="42"/><strong>Caffoot Lite</strong><button id="analytics-close" class="privacy-close" type="button" aria-label="Close Analytics Panel">×</button></div>
<div class="privacy-panel-body"><h2 id="analytics-heading" tabindex="-1">Your Privacy Matters</h2>
<div id="analytics-invitation"><p>We use optional, self-hosted website analytics to understand how our website is used and improve our website and documentation.</p><p>Analytics are off unless you choose to allow them. You can change your choice at any time.</p></div>
<div id="analytics-details" hidden><p>Help us improve the Caffoot Lite website by allowing optional website analytics. Your choice will not affect access to any content or downloads.</p><dl><dt>Essential Website Storage</dt><dd>Remembers your analytics preference.</dd><dt>Optional Website Analytics</dt><dd>Helps us understand how the website is used.</dd></dl></div>
<p id="analytics-status" class="privacy-status" role="status" aria-live="polite">Analytics are not currently enabled; no analytics are collected.</p>
<div class="privacy-actions"><button id="analytics-allow" class="privacy-choice" type="button">Allow Analytics</button><button id="analytics-decline" class="privacy-choice" type="button">Decline Analytics</button></div>
<p class="privacy-notice-link"><a href="{notice}">Privacy Notice</a></p></div></section>'''


def event_targets(bundle, *, published=False):
    """Selected existing repository/release links only; never arbitrary text/URLs."""
    links = bundle['release']['links']
    return {'github_repository_click': [links['repository']],
            'download_link_click': [bundle['release']['publishedReleaseUrl'] if published else links['published21'], 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3']}


def shared_privacy(source, path, events, *, published=False):
    require(not Spans(source).select('#analytics-panel'), 'Duplicate privacy integration')
    # Add controls below the existing four columns and unchanged bottom line.
    footer = one(Spans(source), '.site-footer-v21-bottom')
    end = footer['end'] + len('</div>')
    notice = relative(path, '/privacy/')
    controls = ('<nav class="privacy-footer-controls" aria-label="Privacy Controls">'
                '<a href="' + notice + '">Privacy Notice</a><a href="' + notice +
                '#your-analytics-preferences" data-analytics-preferences aria-controls="analytics-panel" '
                'aria-haspopup="dialog">Analytics Preferences</a></nav>'
                '<span id="analytics-footer-status" class="showcase-caption" role="status" aria-live="polite"></span>'
                '<noscript><p>Analytics are off. JavaScript is unavailable; no analytics preference is stored. '
                'Read the Privacy Notice for information about your choices.</p></noscript>')
    source = source[:end] + controls + source[end:]
    # Event hooks do not alter destinations, text or existing handlers.
    for element in reversed(Spans(source).select('a')):
        href = element['attrs'].get('href')
        name = next((name for name, urls in events.items() if href in urls), None)
        if name:
            at = element['start'] - 1
            source = source[:at] + ' data-analytics-event="' + escape(name) + '"' + source[at:]
    source = source.replace('</head>', '<link rel="stylesheet" href="' + relative(path, '/assets/privacy.css') + '"/></head>', 1)
    panel = PANEL.format(logo=relative(path, '/assets/logo.png'), notice=notice)
    if published:
        panel = panel.replace('We use optional, self-hosted website analytics', 'We plan to use optional, self-hosted website analytics').replace('Analytics are off unless you choose to allow them.', 'Website analytics are currently disabled. No analytics information is collected, regardless of your selected preference.')
    return source.replace('</body>', panel + '<script src="' + relative(path, '/assets/privacy.js') + '" defer></script></body>', 1)


def published_notice(md):
    """Owner-approved inactive-state wording; the prospective preview remains intact."""
    changes = (
        ('We use Umami,', 'We plan to use Umami,'),
        ('Website analytics are entirely optional and disabled by default. We only collect analytics when you choose to allow them.', 'Website analytics are currently disabled. No analytics information is collected, regardless of your selected preference.'),
        ('If you allow analytics, we may collect information about:', 'If analytics are separately activated and you allow them, we may collect information about:'),
        ('We process this information with your consent.', 'We will process this information with your consent.'),
        ('Our website analytics are self-hosted in the United Kingdom and do not use tracking cookies.', 'The planned website analytics are self-hosted in the United Kingdom and do not use tracking cookies.'),
        ('Your IP address is processed to help distinguish visits and determine approximate geographical location, but is not stored as a field in standard analytics records.', 'If analytics are activated, your IP address will be processed to help distinguish visits and determine approximate geographical location, but will not be stored as a field in standard analytics records.'),
        ('Individual analytics records are cleared at intervals not exceeding 90 days.', 'If analytics are activated, individual analytics records will be cleared at intervals not exceeding 90 days.'),
        ('[Confirmed operational log and backup retention details.]', 'Website access logs are rotated weekly, with four archived weeks retained. Error logs are rotated weekly, with ten archived weeks retained. These logs are not backed up.'),
        ('[Confirmed correspondence retention, service provider and applicable international transfer information.]', 'Our email service is hosted in the United Kingdom. We retain correspondence only for as long as reasonably necessary to deal with your enquiry and any related matters.'),
        ('[Publication date]', '30 November 2026'),
    )
    for old, new in changes:
        require(md.count(old) == 1, 'Privacy notice approval text changed')
        md = md.replace(old, new, 1)
    return md


def add_privacy(bundle, site, outputs, records, *, published=False):
    require(PAGE not in outputs and len([p for p in outputs if p.endswith('.html')]) == page_count(bundle['release']['version']),
            'Privacy addition requires the complete frozen 40-page inventory')
    outputs = dict(outputs)
    md = source_file(site, 'tools/website-sync/privacy-notice.md').read_bytes()
    body = MarkdownIt('commonmark', {'html': False}).render(published_notice(md.decode()) if published else md.decode())
    require(body.startswith('<h1>Privacy Notice</h1>\n'), 'Unexpected approved notice heading')
    body = body[len('<h1>Privacy Notice</h1>\n'):]
    body = re.sub(r'<h2>([^<]+)</h2>', lambda m: '<h2 id="' + re.sub('[^a-z0-9]+', '-', m[1].lower()).strip('-') + '">' + m[1] + '</h2>', body)
    status = '' if published else '<aside class="documentation-gate" aria-label="Offline Privacy Notice Status"><p>' + INACTIVE + '</p></aside>'
    body = status + '<article class="privacy-notice-body prose">' + body + '</article>'
    hero_image = next(i for i in bundle['features']['images'] if i['id'] == 'hero-dashboard')
    seo = {'title': 'Privacy Notice | Caffoot Lite',
           'description': 'This notice explains how we handle information when you visit caffoot.co.uk.',
           'socialImageId': 'hero-dashboard'}
    source = new_page(outputs['features/device-inventory/index.html'].decode(), '/privacy/', seo,
                      '<h1>Privacy Notice</h1>', '', body, '', hero_image, published=published)
    # Reuse the existing full-width hero, reading typography and shared footer.
    source = opening(source, 'body', {'class': 'documentation-page privacy-page'})
    outputs[PAGE] = source.encode()
    home = outputs['index.html'].decode()
    el = one(Spans(home), '#about .creator-copy')
    attribution = '<p class="creator-attribution"><strong>Steven Del-Nevo</strong><span>Creator of Caffoot Lite</span></p>'
    outputs['index.html'] = (home[:el['start']] + attribution + home[el['start']:]).encode()
    events = event_targets(bundle, published=published)
    for path in list(outputs):
        if path.endswith('.html'):
            outputs[path] = shared_privacy(outputs[path].decode(), path, events, published=published).encode()
    css = source_file(site, 'tools/website-sync/privacy.css').read_bytes()
    script = source_file(site, 'tools/website-sync/privacy.js').read_text()
    routes = sorted('/' if p == 'index.html' else '/' + p[:-10] for p in outputs if p.endswith('.html'))
    require(len(routes) == len(set(routes)) == page_count(bundle['release']['version'], True), 'Unexpected privacy route inventory')
    require(script.count('/* APPROVED_ROUTES */') == script.count('/* APPROVED_EVENTS */') == 1,
            'Missing explicit privacy configuration slots')
    script = script.replace('/* APPROVED_ROUTES */', json.dumps(routes, separators=(',', ':')))
    script = script.replace('/* APPROVED_EVENTS */', json.dumps(events, separators=(',', ':'), sort_keys=True))
    outputs['assets/privacy.css'] = css
    outputs['assets/privacy.js'] = script.encode()
    version = bundle['release']['version']; root = documentation_root(version)
    guide_routes = {guide_prefix(version)+'README.md': root,
                    **{g['sourcePath']: root + g['slug'] + '/' for g in bundle['documentation']['guides']}}
    if version == '2.2.1':
        from references import GUIDE_FILES
        guide_routes.update({INDEX: ROOT, **{guide_prefix('2.2')+name+'.md': ROOT+slug+'/' for slug,name in GUIDE_FILES.items()}})
    validate_complete(outputs, guide_routes, privacy=True, published=published, version=version)
    records['counts']['canonicalPages'] = page_count(version, True)
    records['privacy'] = {'noticeSha256': digest(published_notice(md.decode()).encode() if published else md), 'analyticsEnabled': False,
                          'noticeState': 'approved inactive publication notice' if published else 'prospective approved draft; factual placeholders block publication',
                          'preferenceMonths': 6, 'routes': routes, 'eventTargets': events,
                          'configRequiresSeparateActivation': True}
    return outputs, records
