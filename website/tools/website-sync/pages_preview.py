"""Map approved content into the accepted homepage and nine feature pages.

Only offline output is changed. Published v2.1 templates and clipboard logic
remain byte-for-byte untouched. Documentation remains deferred; new features reuse the Device template.
"""
from html import escape
from pathlib import PurePosixPath
from urllib.parse import urlsplit, unquote
import posixpath
import re

from versions import notice, CANDIDATE_SOURCE

from inputs import source_file
from intro_fixture import Spans, one, opening, homepage_hero, feature_intro, FEATURE_IMAGE
from metadata import preview_head
from preview_release import preview_home_head, require_release
from runtime_contract import patch_copy_feedback
from references import check_image
from guide_preview import require

EXISTING_SLUGS = ('ip-address-management', 'device-inventory', 'network-racks', 'users-and-permissions')
SLUGS = ('device-inventory', 'it-assets-and-stock', 'ip-address-management',
         'network-racks', 'staff-and-departments', 'it-service-desk',
         'suppliers-and-purchasing', 'equipment-lifecycle', 'users-and-permissions')
# The landscape stock original is approved for the homepage card and feature page.
IMAGES = ('hero-dashboard', *(FEATURE_IMAGE[s] for s in SLUGS), 'stock-mixed-overview')
ASSETS = ('assets/logo.png', 'assets/favicon.ico', 'assets/creator.jpg', 'assets/features.css')
PAGES = ('index.html', *(f'features/{s}/index.html' for s in SLUGS))
ALLOWED = {*PAGES, *ASSETS, *(f'assets/v2.2/{i}.png' for i in IMAGES)}
NOTICE = 'Unreleased v2.2 — private offline preview. Not available for production installation.'
CSS = '''
/* Accepted Batch 3 preview spacing and heading alignment. */
/* Proposed ninth-card span remains subject to owner visual acceptance. */
.v21-combined-card:last-child{grid-column:1/-1}
/* Let the existing contain rule fit loaded originals inside the fixed thumbnail. */
.v21-combined-image img{min-height:0}
/* Keep showcase descriptions available to assistive technology without a visible caption. */
.showcase-caption{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
.section,.section.v21-feature-section{padding:50px 0}
.sectionhead,.feature-heading{max-width:none;width:100%;margin-bottom:24px}
.sectionhead .lead{max-width:780px}
.section{scroll-margin-top:100px}
.install-code p{white-space:normal;font:16px/1.75 Inter,ui-sans-serif,system-ui,sans-serif;margin:0;overflow-wrap:anywhere}
.lite-intro-heading{margin-bottom:24px}
.lite-intro-heading h2{max-width:none}
.lite-intro-grid p{max-width:750px}
#about>.wrap>h2{max-width:none}
.preview-notice{background:#fff1e5;color:#543c2d;padding:14px 26px;text-align:center;font-size:16px;line-height:1.5}
a[aria-disabled="true"]{cursor:default;transform:none!important}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #f47b20;outline-offset:4px}
/* Owner-approved light-content focus colour; retain inherited widths/offsets.
   Dark hero/header/footer rules and nested dark panels keep their own colours. */
:is(.section:not(.dark),.feature-page,.body-content) :is(a,button,summary):focus-visible:not(:where(.feature-bottom *,.install-code *,.install-code-head *)),
.section:not(.dark) .btn.secondary:focus-visible{outline-color:#9a4410}
@media(max-width:760px){.section,.section.v21-feature-section{padding:36px 0}}
'''
FEATURE_CSS = '''
/* Actual v2.2 originals: retain complete image pixels and natural ratio. */
.hero h1{max-width:none}.body-content{padding-top:50px;padding-bottom:50px}
.screenshot-viewport img{width:100%;height:auto;object-fit:contain;clip-path:none;margin:0}
@media(max-width:760px){.body-content{padding-top:36px;padding-bottom:36px}}
'''
HOME_CARD_CSS = '''
/* Uniform homepage thumbnails; retain each original and its useful top content. */
#features .v21-combined-image img{object-fit:cover;object-position:center top}
/* Match the two-column thumbnails within the unchanged full-width ninth card. */
@media(min-width:761px){#features .v21-combined-card:last-child .v21-combined-image{width:calc((100% - 24px)/2);align-self:center}}
'''


def text(value):
    return escape(value, quote=False)


def inner(source, selector, value):
    el = one(Spans(source), selector)
    require(el['end'] is not None, 'Expected container: ' + selector)
    return source[:el['start']] + value + source[el['end']:]


def whole(source, selector, value):
    el = one(Spans(source), selector)
    end = el['start'] if el['end'] is None else el['end'] + len(el['tag']) + 3
    return source[:el['opening']] + value + source[end:]


def many(source, selector, values):
    elements = Spans(source).select(selector)
    require(len(elements) == len(values), 'Mapping cardinality: ' + selector)
    for el, value in reversed(list(zip(elements, values))):
        source = source[:el['start']] + text(value) + source[el['end']:]
    return source


def paragraphs(values):
    return ''.join('<p>' + text(v) + '</p>' for v in values)


def heading(value):
    return '<span class="kicker">' + text(value['kicker']) + '</span><h2>' + text(value['heading']) + '</h2><p class="lead">' + text(value['lead']) + '</p>'


def points(values, cls=''):
    return ''.join('<section' + (' class="' + cls + '"' if cls else '') + '><h2>' + text(v['heading']) + '</h2><p>' + text(v['body']) + '</p></section>' for v in values)


def figure(image, prefix=''):
    return '<img src="' + prefix + 'assets/v2.2/' + image['id'] + '.png" alt="' + escape(image['alt']) + '" width="' + str(image['width']) + '" height="' + str(image['height']) + '" loading="lazy"/><figcaption>' + text(image['caption']) + '</figcaption>'


def safe_links(source, release, *, published=False):
    # Disable every release CTA in the candidate, preserving its original class
    # and position. Historical v2.1 install guidance remains explicitly labelled.
    for el in reversed(Spans(source).select('a')):
        href = el['attrs'].get('href', '')
        if href == release['links']['published21']:
            if published:
                tag = source[el['opening']:el['start']].replace(href, release['publishedReleaseUrl'])
                source = source[:el['opening']] + tag + source[el['start']:]
                continue
            attrs = {k:v for k,v in el['attrs'].items() if k not in ('href','target','rel')}
            attrs['aria-disabled'] = 'true'
            tag = '<a' + ''.join(' ' + k + '="' + escape(v) + '"' for k,v in attrs.items()) + '>'
            source = source[:el['opening']] + tag + text(f'Get Caffoot Lite — v{release["version"]}') + source[el['end']:]
    return source


def shared(source, home, release, features, current_slug=None, *, published=False):
    source = source.replace('<html lang="en">', '<html lang="en-GB">', 1)
    value = home['shared']
    source = inner(source, '.site-footer-v21-brand p', text(value['footerDescription']))
    if 'footerVersionNote' in value:
        brand = one(Spans(source), '.site-footer-v21-brand')
        source = source[:brand['end']] + '<p class="site-footer-v21-version">' + text(value['footerVersionNote']) + '</p>' + source[brand['end']:]
    source = inner(source, '.site-footer-v21-name span', text(value['footerTagline']))
    source = many(source, '.site-footer-v21-links h2', [value['footerFeatureHeading'],value['footerCommunityHeading']])
    source = inner(source, '.site-footer-v21-bottom strong', text(home['hero']['headline']))
    # Import retained shared labels too, including nested copyright/year markup.
    source = many(source, '.site-footer-v21-links a',
                  ['IP Address Management', 'Device Inventory', 'Network Racks', 'Users & Permissions']
                  + [link['label'] for link in value['footerCommunityLinks']])
    footer = one(Spans(source), '.site-footer-v21-bottom')
    copyright_html = source[footer['start']:footer['end']]
    require(copyright_html.count('Caffoot · Free and open source') == 1,
            'Unexpected copyright destination')
    source = inner(source, '.site-footer-v21-bottom', copyright_html.replace(
        'Caffoot · Free and open source', text(value['copyrightText'])))
    # Keep the existing footer and sidebar containers; resolve every feature.
    prefix = '../../' if current_slug else ''
    links = ''.join('<a href="' + prefix + 'features/' + slug + '/index.html">'
                    + text(features[slug]['navLabel']) + '</a>' for slug in SLUGS)
    footer_nav = Spans(source).select('.site-footer-v21-links')[0]
    source = (source[:footer_nav['start']] + '<h2>' + text(value['footerFeatureHeading'])
              + '</h2>' + links + source[footer_nav['end']:])
    if current_slug:
        items = ''.join('<li><a href="../' + slug + '/index.html"'
                        + (' aria-current="page"' if slug == current_slug else '') + '>'
                        + text(features[slug]['navLabel']) + '</a></li>' for slug in SLUGS)
        source = inner(source, '.feature-sidebar-box ul', items)
    # Renderer-owned accessible/short labels: correct source, not CSS casing.
    labels = {'Toggle navigation': 'Toggle Navigation', 'Website footer': 'Website Footer',
              'Explore Caffoot features': 'Explore Caffoot Features',
              'Get involved with Caffoot': 'Get Involved With Caffoot',
              'Feature navigation': 'Feature Navigation',
              'Detailed Caffoot Lite features': 'Detailed Caffoot Lite Features'}
    for old, new in labels.items():
        source = source.replace('aria-label="' + old + '"', 'aria-label="' + new + '"')
    if Spans(source).select('.feature-sidebar-other'):
        source = many(source, '.feature-sidebar-other a',
                      ['Backup & Restore Guidance', 'Explore The Homepage'])
    source = safe_links(source, release, published=published)
    # Only marketing showcase figures; instructional guide captions are untouched.
    for selector in ('#home .v21-hero-shot figcaption', '.feature-shot figcaption',
                     '.feature-content-main .screenshot figcaption'):
        for caption in reversed(Spans(source).select(selector)):
            attrs = dict(caption['attrs'])
            attrs['class'] = (attrs.get('class', '') + ' showcase-caption').strip()
            tag = '<figcaption' + ''.join(' ' + k + '="' + escape(v) + '"'
                                          for k, v in attrs.items()) + '>'
            source = source[:caption['opening']] + tag + source[caption['start']:]
    if not published:
        source = source.replace('<body>', '<body><aside class="preview-notice" aria-label="Version Status">' + notice(release['version']) + '</aside>', 1)
    return source.replace('</head>', '<style>' + CSS + '</style></head>', 1)


def home_page(source, bundle, images, *, published=False, stack=None):
    h, release = bundle['homepage'], bundle['release']
    source = preview_home_head(source, bundle, 'assets/v2.2/hero-dashboard.png', images['hero-dashboard'], published=published)
    # The Documentation centre is not staged until Batch 5.
    pending_help = f',"softwareHelp":"https://caffoot.co.uk/documentation/v{release["version"]}/"'
    require(source.count(pending_help) == 1, 'Unexpected structured help destination')
    source = source.replace(pending_help, '', 1)
    source = homepage_hero(source, release, h['hero'], images['hero-dashboard'], published=published)
    intro = h['introduction']
    # Move only the introduction heading out of the two-column grid.
    intro_html = '<div class="lite-intro-heading"><span class="kicker">' + text(intro['kicker']) + '</span><h2 id="lite-intro-heading">' + text(intro['heading']) + '</h2></div>'
    intro_html += '<div class="lite-intro-grid"><div><p class="lead">' + text(intro['lead']) + '</p>' + paragraphs(intro['paragraphs']) + '</div>'
    intro_html += '<aside class="lite-intro-aside" aria-label="Caffoot Lite At A Glance"><h3>At A Glance</h3><dl>'
    intro_html += ''.join('<div><dt>' + text(v['label']) + '</dt><dd>' + text(v['value']) + '</dd></div>' for v in intro['atAGlance'])
    action = ('href="' + escape(release['publishedReleaseUrl']) + '"') if published else 'aria-disabled="true"'
    intro_html += '</dl><a class="btn primary" ' + action + '>' + text(intro['ctaLabel']) + ('' if published else f' — v{release["version"]} Unreleased') + '</a></aside></div><div class="lite-intro-strip">'
    intro_html += ''.join('<div><h3>' + text(v['heading']) + '</h3><p>' + text(v['description']) + '</p><a href="features/' + v['targetId'] + '/index.html">' + text(v['label']) + '</a></div>' for v in intro['quickLinks'])
    intro_html += '</div><p class="lite-intro-footnote">' + text(intro['storageNote']) + '</p>'
    if 'closingSlogan' in intro:
        intro_html += '<p class="lite-intro-slogan">' + text(intro['closingSlogan']) + '</p>'
    source = inner(source, '#about-lite .wrap', intro_html)
    source = inner(source, '#features .sectionhead', heading(h['showcase']))
    features = {f['slug']:f for f in bundle['features']['features']}
    # Extend the accepted card markup in the approved two-column order.
    require(len(Spans(source).select('#features .v21-combined-card')) == 4,
            'Unexpected baseline feature cards')
    cards = []
    for slug in SLUGS:
        feature = features[slug]
        image = images[feature['cardImageId']]
        cards.append('<a class="v21-combined-card" href="features/' + slug + '/index.html">'
                     + '<div class="v21-combined-image"><img src="assets/v2.2/' + image['id']
                     + '.png" alt="' + escape(image['alt']) + '" loading="lazy"/></div>'
                     + '<div class="v21-combined-info"><h3>' + text(feature['cardTitle'])
                     + '</h3><p>' + text(feature['cardSummary'])
                     + '</p><span class="feature-more">' + text(feature.get('cardLinkLabel', 'Explore Feature →')) + '</span></div></a>')
    source = inner(source, '#features .v21-combined-grid', ''.join(cards))
    source = inner(source, '#features .v21-footer-link a', text(h['showcase']['backupLinkLabel']))
    for sel,key in (('.kicker','kicker'),('h2','heading'),('.lead','lead'),('a','linkLabel')):
        source = inner(source, '#team '+sel, text(h['team'][key]))
    source = inner(source, '#whats-new .sectionhead', heading(h['whatsNew']))
    if len(h['whatsNew']['items']) != len(Spans(source).select('#whats-new .cards article')):
        article = Spans(source).select('#whats-new .cards article')[0]
        markup = source[article['opening']:article['end'] + len('</article>')]
        source = inner(source, '#whats-new .cards', markup * len(h['whatsNew']['items']))
    source = many(source, '#whats-new .cards article h3', [v['heading'] for v in h['whatsNew']['items']])
    source = many(source, '#whats-new .cards article p', [v['description'] for v in h['whatsNew']['items']])
    if published or release['version'] == '2.2.1':
        notes = release['links'][release['releaseNotesLink']]
        if not published:
            notes = notes.replace('/blob/release/v2.2.1-preparation/', '/blob/' + CANDIDATE_SOURCE + '/')
        source = inner(source, '#whats-new .v21-footer-link', '<a href="' + escape(notes) + '">' + text(h['whatsNew']['releaseNotesLabel']) + '</a>')
    else:
        source = whole(source, '#whats-new .v21-footer-link', '')
    install = h['install']
    source = inner(source, '#install .sectionhead', heading(install).replace('<h2>', '<h2 id="install-heading">',1))
    if published:
        require(isinstance(stack, str) and stack.endswith('\n'), 'Expected exact verified installation stack')
        source = inner(source, '#install .install-code-head span', text(install['stackLabel']))
        source = inner(source, '#copy-stack', text(install['copyLabel']))
        source = inner(source, '#official-stack', text(stack))
        source = patch_copy_feedback(source, install)
    else:
        source = whole(source, '#install .install-code-head', '<div class="install-code-head"><span>' + text(install['stackLabel']) + f' — v{release["version"]} Unreleased</span></div>')
        source = whole(source, '#install .install-code', '<div class="install-code"><p>' + text(install['lead']) + '</p></div>')
        source = whole(source, '#copy-feedback', '')
    source = inner(source, '#install .install-instructions', '<h3>' + text(install['newInstallHeading']) + '</h3><ol>' + ''.join('<li>' + text(v) + '</li>' for v in install['newInstallSteps']) + '</ol><a href="' + escape(release['links']['historical21Install']) + '">Published v2.1 Installation Instructions</a>')
    for selector,head,body in (('.v21-storage','ownFolderHeading','ownFolderBody'),('.v21-upgrade','upgradeHeading','upgradeBody')):
        source = inner(source, '#install '+selector+' h3', text(install[head]))
        source = inner(source, '#install '+selector+' p', text(install[body]))
    legacy = one(Spans(source), '#install .v21-legacy')
    wrapper = legacy['parents'][-1]
    legacy_end = legacy['end'] + len(legacy['tag']) + 3
    require(wrapper['tag'] == 'div' and wrapper['attrs'] == {'class': 'wrap'}
            and source[wrapper['start']:wrapper['end']].strip()
            == source[legacy['opening']:legacy_end],
            'Expected installation wrapper containing only the legacy note')
    source = source[:wrapper['opening']] + source[wrapper['end'] + len('</div>'):]
    # Remove only the inactive clipboard script, retaining menu and hash routing.
    doc = Spans(source)
    for el in reversed(doc.select('script')):
        if not published and "const button=document.getElementById('copy-stack');" in source[el['start']:el['end']]:
            source = source[:el['opening']] + source[el['end']+9:]
    source = inner(source, '#community .sectionhead', heading(h['community']))
    source = whole(source, '#community .v21-footer-link', '')
    source = many(source, '#community .cards article h3', [v['heading'] for v in h['community']['cards']])
    for el,item in reversed(list(zip(Spans(source).select('#community .cards article'),h['community']['cards']))):
        value = '<h3>' + text(item['heading']) + '</h3><p>' + text(item['description']) + '</p><p class="v21-community-link"><a href="' + escape(release['links'][item['targetId']]) + '">' + text(item['label']) + '</a></p>'
        source = source[:el['start']] + value + source[el['end']:]
    about = h['about']
    for selector,key in (('#about .kicker','kicker'),('#about h2','heading'),('#about .creator-copy h3','creatorHeading'),('#about .creator-ai h3','aiHeading')):
        source = inner(source,selector,text(about[key]))
    source = inner(source, '#about .creator-copy', '<h3>' + text(about['creatorHeading'])
                   + '</h3>' + paragraphs(about['creatorParagraphs']))
    source = inner(source, '#about .creator-ai', '<h3>' + text(about['aiHeading'])
                   + '</h3>' + paragraphs(about['aiParagraphs']))
    source = inner(source, '#faq .sectionhead', heading(h['faq']))
    faq_items = {v['id']: v for v in h['faq']['items']}
    selection = h['faq'].get('homepageItemIds', list(faq_items))
    source = inner(source, '#faq .faq-list', ''.join('<details><summary>' + text(faq_items[i]['question']) + '</summary><p>' + text(faq_items[i]['answer']) + '</p></details>' for i in selection))
    source = inner(source, '#faq .faq-note', text(h['faq']['note']))
    for slug in EXISTING_SLUGS[:3]:
        value = features[slug]['legacyView']; base = '#feature-view-'+value['routeKey']
        for selector,key in (('.kicker','kicker'),('h2','heading'),('.lead','lead')):
            source = inner(source,base+' .feature-heading '+selector,text(value[key]))
        source = inner(source,base+' .feature-points',points(value['points'],'feature-point'))
        source = inner(source,base+' .feature-shot',figure(images[value['imageId']]))
        source = inner(source,base+' .feature-bottom h2',text(value['closingHeading']))
        source = inner(source,base+' .feature-bottom p',text(value['closingBody']))
        source = inner(source,base+' .feature-safety',text(value['safetyNote']))
    value=h['legacyBackups'];base='#feature-view-backups'
    for selector,key in (('.kicker','kicker'),('h2','heading'),('.lead','lead')):
        source=inner(source,base+' .feature-heading '+selector,text(value[key]))
    source=inner(source,base+' .feature-points',points(value['points'],'feature-point'))
    source=inner(source,base+' .backup-guide','<h2>Standalone HTML v1.3.3: JSON Backup Steps</h2><div class="backup-steps">'+''.join('<section><h3>'+text(v['heading'])+'</h3><ol>'+''.join('<li>'+text(s)+'</li>' for s in v['steps'])+'</ol></section>' for v in value['steps'])+'</div>')
    source=inner(source,base+' .backup-alert','<h2 id="backup-alert-title">Important: Protect Your Inventory</h2><p>'+text(value['warning'])+'</p>')
    source=inner(source,base+' .feature-bottom h2',text(value['closingHeading']))
    source=inner(source,base+' .feature-bottom p',text(value['closingBody']))
    source=inner(source,base+' .feature-safety',text(value['safetyNote'])+' <a href="'+escape(release['links']['legacySecurity'])+'">Standalone Security Guidance</a>')
    source = source.replace('</head>', '<style>' + HOME_CARD_CSS + '</style></head>', 1)
    return shared(source,h,release,features,published=published)


def validate_output(outputs, *, published=False, version="2.2"):
    require(set(outputs)==ALLOWED,'Unexpected ten-page output inventory')
    for path in PAGES:
        source=outputs[path].decode();doc=Spans(source)
        if published:
            require('index,follow' in source and 'noindex,nofollow' not in source and NOTICE not in source, 'Unexpected published status')
            require(('id="copy-stack"' in source) == (path == 'index.html'), 'Unexpected published stack location')
        else:
            require('noindex,nofollow' in source and notice(version) in source,'Missing draft safeguards')
            require('navigator.clipboard' not in source and 'ghcr.io/' not in source and 'id="copy-stack"' not in source,'Actionable draft stack')
        ids=[e['attrs']['id'] for e in doc.elements if 'id' in e['attrs']]
        require(len(ids)==len(set(ids)),'Duplicate output IDs')
        for el in doc.elements:
            if el['tag']=='img': require(bool(el['attrs'].get('alt')) or el['attrs'].get('alt')=='','Missing image alt')
            for attr in ('href','src','srcset'):
                value=el['attrs'].get(attr)
                if not value: continue
                u=urlsplit(value)
                if u.scheme or u.netloc:
                    require(u.scheme=='https','Unexpected network scheme')
                    require(not re.search(r'/releases/latest',value) and (published or not re.search(r'/releases/tag/v' + re.escape(version),value)),'Premature release link')
                    continue
                target=posixpath.normpath(posixpath.join(str(PurePosixPath(path).parent),unquote(u.path))) if u.path else path
                require(target in outputs,'Unstaged local target: '+target)
                if u.fragment:
                    if u.fragment.startswith('feature/'):
                        require(target=='index.html' and u.fragment[8:] in ('ipam','devices','racks','backups'),'Unknown legacy route')
                    else:
                        target_doc=Spans(outputs[target].decode())
                        require(any(e['attrs'].get('id')==unquote(u.fragment) for e in target_doc.elements),'Unresolved fragment: '+value)
        require(not re.search(r'(?:docs/development-handovers|issuecomment-|/workspace/|AGENTS\.md)',source),'Private evidence leaked')


def render_pages(bundle, app, site, *, published=False):
    require_release(bundle['release'], published)
    images={i['id']:i for i in bundle['features']['images'] if i['id'] in IMAGES}
    require(set(images)==set(IMAGES),'Missing approved page image')
    outputs={name:source_file(site,name).read_bytes() for name in ASSETS}
    evidence={}
    for ident,image in images.items():
        check_image(app,image)
        outputs['assets/v2.2/'+ident+'.png']=source_file(app,image['sourcePath']).read_bytes()
        evidence[ident]=image
    outputs['assets/features.css']+=(FEATURE_CSS+CSS).encode()
    stack=source_file(app,bundle['release']['stackSource']).read_text() if published else None
    outputs['index.html']=home_page(source_file(site,'index.html').read_text(),bundle,images,published=published,stack=stack).encode()
    features={f['slug']:f for f in bundle['features']['features']}
    for slug in SLUGS:
        path='features/'+slug+'/index.html'; f=features[slug]; image=images[FEATURE_IMAGE[slug]]
        template = path if slug in EXISTING_SLUGS else 'features/device-inventory/index.html'
        source=feature_intro(source_file(site,template).read_text(),f,image,version=bundle['release']['version'])
        social_image=images[f['seo']['socialImageId']]
        source=preview_head(source,f['seo'],'/features/'+slug+'/', 'assets/v2.2/'+social_image['id']+'.png',social_image,published=published)
        source=inner(source,'.prose', ''.join('<section id="'+v['id']+'"><h2>'+text(v['heading'])+'</h2><p>'+text(v['body'])+'</p></section>' for v in f['sections']))
        outputs[path]=shared(source,bundle['homepage'],bundle['release'],features,slug,published=published).encode()
    validate_output(outputs,published=published,version=bundle['release']['version'])
    return outputs,{'images':evidence,'pending':['Independent Batch 4 review and owner visual/content acceptance','Batch 5 Documentation navigation, guides and full guide links/images','Native Safari and owner visual/content acceptance']}
