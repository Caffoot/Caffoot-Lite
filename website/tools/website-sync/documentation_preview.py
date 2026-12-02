"""Batch 5 complete, private static preview using the accepted page template."""
from html import escape, unescape
from pathlib import PurePosixPath
from urllib.parse import urlsplit, unquote, urlunsplit
import json
import posixpath
import re

from inputs import source_file, load_versioned_json
from versions import documentation_root, guide_prefix, guide_count, page_count, notice
from references import check_image, validate_references
from guide_markdown import PREFIX, convert
from guide_preview import read_guides, check_fragments, require, digest
from legacy_images import load_images
from intro_fixture import Spans, one, opening
from pages_preview import inner, whole, text, NOTICE, PAGES as MARKETING_PAGES, ALLOWED as MARKETING_ALLOWED
from metadata import preview_head
from preview_release import StructuredData
from runtime_contract import js

INDEX = PREFIX + 'README.md'
ROOT = '/documentation/v2.2/'
CSS_PATH = 'assets/documentation.css'
DOC_CSS = '''
/* Batch 5 reading and navigation, using the accepted feature-page grid. */
.documentation-page .hero{padding:40px 0 42px}
@media(min-width:701px){.documentation-page .body-content{padding-left:26px;padding-right:26px}}
.documentation-page .hero h1{font-size:clamp(32px,4vw,52px);line-height:1.14;overflow-wrap:anywhere}
.documentation-landing .body-content{grid-template-columns:minmax(0,1fr)}
.documentation-welcome{margin-bottom:28px}
.documentation-welcome p{max-width:none}
.documentation-audiences{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin:32px 0}
.documentation-audience,.documentation-faq{background:#fff;border:1px solid #dce1e6;border-radius:16px;padding:24px}
.documentation-audience h2,.documentation-faq h2{margin-top:0}
.documentation-audience ul{padding-left:22px;line-height:1.8}
.documentation-shortcut{color:#92420b;font-weight:700}
.audience-guides{scroll-margin-top:110px;margin:32px 0}
.audience-guides h3{font-size:18px;margin-bottom:8px}
.site-footer-v21-top{grid-template-columns:minmax(0,1.1fr) repeat(3,minmax(0,1fr));gap:28px}
.site-footer-v21-version{font-size:14px;line-height:1.7;color:#cad7e2;margin:10px 0 0}
.lite-intro-slogan{font-weight:750}
@media(max-width:1000px){.site-footer-v21-top{grid-template-columns:repeat(2,minmax(0,1fr))}.site-footer-v21-brand{grid-column:auto}}
@media(max-width:700px){.documentation-audiences{grid-template-columns:1fr}}
@media(max-width:600px){.site-footer-v21-top{grid-template-columns:1fr}}
.breadcrumbs{display:flex;flex-wrap:wrap;gap:8px 12px;font-size:14px;margin:0 0 22px}
.breadcrumbs a{color:#ffd0a9}.breadcrumbs span{color:#d4dce5}
.version-links{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0}
.version-links a{display:inline-block;background:#fff;border:1px solid #dfc7b4;border-radius:9px;padding:9px 14px;text-decoration:none;font-weight:700}
.version-links a[aria-current="page"]{background:#fff1e5;border-color:#f47b20}
.doc-navigation{max-height:calc(100vh - 125px);overflow-y:auto;overscroll-behavior:contain}
.doc-navigation details+details{border-top:1px solid #e4e7ea;margin-top:18px;padding-top:18px}
.doc-navigation summary{cursor:pointer;font-size:18px;font-weight:800;line-height:1.4;color:#142232}
.doc-navigation h3{font-size:14px;margin:22px 0 8px}
.doc-navigation ul{margin-top:14px}.doc-navigation li a{overflow-wrap:anywhere}
.doc-navigation li.toc-sub a{font-size:13px;padding-left:22px;font-weight:500}
.guide-body{min-width:0;overflow-wrap:anywhere}
.guide-body h2,.guide-body h3,.guide-body h4,.guide-body a[id],.documentation-page section[id]{scroll-margin-top:110px}
.guide-body h3{font-size:23px;line-height:1.3;margin:32px 0 12px}
.guide-body h4{font-size:19px;line-height:1.35}
.guide-body img{display:block;max-width:100%;width:auto;height:auto;margin:24px auto 12px;border:1px solid #d7dfe6;border-radius:10px}
.guide-body p:has(>em:only-child){font-size:14px;color:#586777}
.guide-body table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse;margin:22px 0 30px;font-size:15px}
.guide-body th,.guide-body td{border:1px solid #d7dfe6;padding:12px 14px;text-align:left;vertical-align:top;min-width:120px}
.guide-body th{background:#edf1f5;color:#142232}.guide-body td{background:#fff}
.guide-body pre{max-width:100%;overflow-x:auto;background:#142232;color:#f8f6f0;padding:20px;border-radius:10px;font-size:14px;line-height:1.65;overflow-wrap:normal}
.guide-body code{font-size:.9em}.guide-body :not(pre)>code{background:#edf1f5;color:#213d56;padding:2px 5px;border-radius:4px}
.guide-body blockquote,.documentation-gate{background:#fff1e5;border-left:4px solid #f47b20;margin:24px 0;padding:16px 20px;border-radius:8px;color:#543c2d}
.guide-body blockquote p:last-child{margin-bottom:0}
.documentation-gate p{margin:0;color:inherit}.documentation-gate p+p{margin-top:10px}
.documentation-categories{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin:28px 0 40px}
.documentation-category{background:#fff;border:1px solid #dfe3e8;border-radius:14px;padding:22px;min-width:0}
.documentation-category h3{font-size:20px;margin:0 0 10px;line-height:1.3}
.documentation-category p{color:#475767;margin:0 0 12px}.documentation-category ul{padding-left:20px;margin-bottom:0}
.documentation-category li{margin:8px 0}.documentation-category a{overflow-wrap:anywhere}
.related-guides,.guide-pagination{border-top:1px solid #dfe3e8;padding-top:24px;margin-top:36px}
.related-guides h2{font-size:25px;line-height:1.25}.related-guides ul{padding-left:22px}.related-guides li{margin:8px 0}
.guide-pagination{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}
.guide-pagination a{max-width:46%;font-weight:700;overflow-wrap:anywhere}
.faq-group{margin-bottom:36px;scroll-margin-top:110px}
.faq-group h2{font-size:28px;line-height:1.25;margin:0 0 20px}
.faq-group details{border:1px solid #dfe3e8;border-radius:12px;background:#fff;padding:18px 20px;margin-bottom:12px}
.faq-group summary{cursor:pointer;font-weight:750;line-height:1.5}.faq-group details p{color:#475767;margin:14px 0 0}
.faq-guide-links{display:flex;flex-wrap:wrap;gap:8px 20px;padding-left:20px;font-size:14px}
/* The extra approved navigation item needs the existing menu at intermediate widths. */
@media(min-width:761px) and (max-width:1100px){
 header .menu{display:block;flex:none}header .navlinks{display:none;position:absolute;top:82px;left:0;right:0;padding:18px 26px 24px;background:#142232;flex-direction:column;align-items:stretch;gap:19px}
 header .navlinks.open{display:flex}header .navlinks a{display:block}header .navlinks .navcta{align-self:stretch;text-align:center}
}
@media(max-width:700px){
 .documentation-page .body-content{gap:28px}.documentation-page .feature-sidebar{order:0;position:static}
 .documentation-page .feature-content-main{order:1}.doc-navigation{max-height:none;overflow:visible}
 .documentation-categories{grid-template-columns:1fr}.documentation-page .hero{padding:32px 0}
 .guide-body th,.guide-body td{padding:10px;min-width:110px}.guide-pagination a{max-width:100%}
}
'''
NAV_SCRIPT = '''<script>(function(){const media=window.matchMedia('(max-width:700px)');
const panels=document.querySelectorAll('.doc-navigation details');function adapt(){panels.forEach(p=>{p.open=!media.matches})}
adapt();media.addEventListener('change',adapt);})();</script>'''


def destination(route):
    u = urlsplit(route)
    path = u.path.lstrip('/')
    if path.endswith('/') or not path:
        path += 'index.html'
    return path + ('#' + u.fragment if u.fragment else '')


def relative(path, route):
    target = destination(route)
    u = urlsplit(target)
    return posixpath.relpath(u.path, str(PurePosixPath(path).parent)) + ('#' + u.fragment if u.fragment else '')


def relocate(source, old_path, new_path):
    # Only local link/image/style attributes. Text, code, captions and scripts stay exact.
    for el in reversed(Spans(source).elements):
        attrs = dict(el['attrs']);changed = False
        for key in ('href', 'src'):
            value = attrs.get(key)
            if not value: continue
            u = urlsplit(value)
            if u.scheme or u.netloc or not u.path: continue
            target = u.path if u.path.startswith('/') else '/' + posixpath.normpath(
                posixpath.join(str(PurePosixPath(old_path).parent), u.path))
            attrs[key] = relative(new_path, target + ('#' + u.fragment if u.fragment else ''))
            changed = True
        if changed:
            tag = '<' + el['tag'] + ''.join(' ' + k if v is None else ' ' + k + '="' + escape(v) + '"' for k,v in attrs.items())
            tag += '/>' if source[el['opening']:el['start']].endswith('/>') else '>'
            source = source[:el['opening']] + tag + source[el['start']:]
    return source


def a(route, label, current=False):
    return '<a href="' + escape(route) + '"' + (' aria-current="page"' if current else '') + '>' + text(label) + '</a>'


def version_links(bundle, current=False):
    version = bundle['release']['version']
    return '<nav class="version-links" aria-label="Documentation Versions">' + ''.join(
        a(documentation_root(v['version']) if v['version'] == version else bundle['release']['links'][v['indexTarget']],
          v['label'], current and v['version']==version) for v in bundle['documentation']['versions']) + '</nav>'


def activate(source, path, bundle):
    version = bundle['release']['version']
    root = documentation_root(version)
    # Resolve shared navigation only after all versioned destinations exist.
    links = Spans(source).select('#navlinks a')
    require(len(links)==5, 'Unexpected accepted header navigation')
    shared = bundle['homepage']['shared']
    routes = {'features':'/index.html#features', 'documentation':'/documentation/',
              'faq':'/faq/', 'about':'/index.html#about', f'documentation-v{version}':root,
              'installation':root+'installation/',
              'legacy-import-and-docker-upgrade':root+'legacy-import-and-docker-upgrade/',
              'previous-versions':'/documentation/#choose-your-version'}
    cta = source[links[-1]['opening']:links[-1]['end']+4]
    source = inner(source, '#navlinks', ''.join(
        a(relative(path, routes[v['targetId']]), v['label'])
        for v in shared['headerLinks']) + cta)
    navs = Spans(source).select('.site-footer-v21-links')
    require(len(navs)==2, 'Unexpected footer navigation')
    help_nav = '<nav class="site-footer-v21-links" aria-label="Help And Documentation"><h2>'+text(shared['footerHelpHeading'])+'</h2>'
    help_nav += ''.join(a(relative(path, routes[v['targetId']]), v['label']) for v in shared['footerHelpLinks'])
    help_nav += '</nav>'
    at = navs[1]['opening']
    source = source[:at] + help_nav + source[at:]
    require('</head>' in source, 'Missing shared style destination')
    return source.replace('</head>', '<link rel="stylesheet" href="' + relative(path, '/' + CSS_PATH) + '"/></head>', 1)


def guide_link_list(ids, guides, root=ROOT):
    return '<ul>' + ''.join('<li>' + a(root+guides[i]['slug']+'/', guides[i]['title']) + '</li>' for i in ids) + '</ul>'


def categories(bundle, guides):
    version = bundle["release"]["version"]
    root = documentation_root(version)
    result = '<section id="documentation-categories"><h2 id="browse-guides-by-task">Browse Guides By Task</h2><div class="documentation-categories">'
    for c in bundle['documentation']['categories']:
        links = guide_link_list(c['guideIds'], guides, root)
        if c['id']=='getting-started':links='<p>'+a(root, f'Read The v{version} Guide Index')+'</p>'
        if c['id']=='previous-versions':links=version_links(bundle)
        result += '<section class="documentation-category"><h3>' + text(c['title']) + '</h3><p>' + text(c['description']) + '</p>' + links + '</section>'
    return result + '</div></section>'


def audience_sections(bundle, guides):
    root = documentation_root(bundle["release"]["version"])
    result = ''
    for audience in bundle['documentation']['landing']['audiences']:
        result += '<section class="audience-guides" id="'+escape(audience['anchor'])+'"><h2>'+text(audience['indexHeading'])+'</h2><p class="documentation-shortcut">'+text(bundle['documentation']['landing']['shortcutLabel'])+'</p>'
        for topic in audience['topics']:
            result += '<h3>'+text(topic['label'])+'</h3>'+guide_link_list(topic['guideIds'],guides,root)
        result += '</section>'
    return result


def landing_body(bundle):
    version = bundle["release"]["version"]
    root = documentation_root(version)
    landing = bundle['documentation']['landing']
    body = '<section class="prose documentation-welcome"><h2>'+text(landing['welcomeHeading'])+'</h2>'
    body += ''.join('<p>'+text(p)+'</p>' for p in landing['welcomeParagraphs'])+'</section>'
    body += '<section><h2 id="choose-your-version">'+text(landing['versionHeading'])+'</h2>'+version_links(bundle)+'</section>'
    body += '<div class="documentation-audiences">'
    for audience in landing['audiences']:
        body += '<section class="documentation-audience"><p class="documentation-shortcut">'+text(landing['shortcutLabel'])+'</p><h2>'+text(audience['heading'])+'</h2><p>'+text(audience['intro'])+'</p><ul>'
        body += ''.join('<li>'+text(t['label'])+'</li>' for t in audience['topics'])+'</ul>'
        body += a(root+'#'+audience['anchor'],audience['label'])+'</section>'
    return body+'</div><section class="documentation-faq"><h2>'+text(landing['faqHeading'])+'</h2><p>'+text(landing['faqIntro'])+'</p>'+a('/faq/',landing['faqLabel'])+'</section>'


def toc(body):
    doc = Spans(body)
    result=[]
    for el in doc.elements:
        if el['tag'] in ('h2','h3') and 'id' in el['attrs']:
            label = unescape(re.sub('<[^>]+>', '', body[el['start']:el['end']]))
            result.append('<li'+(' class="toc-sub"' if el['tag']=='h3' else '')+'>'+a('#'+el['attrs']['id'],label)+'</li>')
    return '<ul>'+''.join(result)+'</ul>'


def browse(bundle, guides, selected=None):
    version = bundle["release"]["version"]
    root = documentation_root(version)
    value='<p>'+a('/documentation/', 'Choose Your Version')+'</p><p>'+a(root,f'v{version} Guide Index',selected=='index')+'</p>'
    for c in bundle['documentation']['categories']:
        if not c['guideIds']:continue
        value += '<h3>'+text(c['title'])+'</h3><ul>'+''.join('<li>'+a(root+guides[i]['slug']+'/',guides[i]['title'],selected==i)+'</li>' for i in c['guideIds'])+'</ul>'
    return value+'<p>'+a('/faq/','Frequently Asked Questions')+'</p>'


def sidebar(body, bundle, guides, selected=None):
    version = bundle["release"]["version"]
    return ('<aside class="feature-sidebar" aria-label="Documentation Navigation"><nav class="feature-sidebar-box doc-navigation">'
            '<details open><summary>On This Page</summary>'+toc(body)+'</details>'
            f'<details open><summary>Browse v{version} Guides</summary>'+browse(bundle,guides,selected)+'</details>'
            '</nav></aside>')


def new_page(template, route, seo, hero, intro, body, side, image, *, published=False):
    path=destination(route)
    source=preview_head(template,seo,route,'assets/v2.2/hero-dashboard.png',image,published=published)
    source=opening(source,'body',{'class':'documentation-page'})
    source=inner(source,'.hero .wrap',hero+'<p>'+text(intro)+'</p>')
    source=inner(source,'.body-content','<div class="feature-content-main">'+body+'</div>'+side)
    source=relocate(source,'features/device-inventory/index.html',path)
    return source.replace('</body>',NAV_SCRIPT+'</body>',1)


def breadcrumb(label, *, version=False, published=False, product_version="2.2"):
    root = documentation_root(product_version)
    links=a('/index.html','Home')+'<span aria-hidden="true">/</span>'+a('/documentation/','Documentation')
    if version:links+='<span aria-hidden="true">/</span>'+a(root,f'v{product_version}' if published else f'v{product_version} — Unreleased')
    return '<nav class="breadcrumbs" aria-label="Breadcrumb">'+links+'<span aria-hidden="true">/</span><span>'+text(label)+'</span></nav>'


def external_map(app_revision, version="2.2"):
    prefix = guide_prefix(version)
    base='https://github.com/Caffoot/Caffoot-Lite/blob/'+app_revision+'/'
    return {
        **({(prefix+'screenshots/README.md',''):base+prefix+'screenshots/README.md',
            ('docs/Release-Notes-v2.2.1.md',''):base+'docs/Release-Notes-v2.2.1.md',
            ('docs/historical/release-notes/Release-Notes-v2.2.1.md',''):base+'docs/historical/release-notes/Release-Notes-v2.2.1.md',
            ('docs/historical/development-handovers/v2.2.1.md',''):base+'docs/historical/development-handovers/v2.2.1.md',
            'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1':'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1'} if version == '2.2.1' else {}),
        (prefix+f'portainer-v{version}.yaml',''):base+prefix+f'portainer-v{version}.yaml',
        (prefix+f'compose-v{version}.yaml',''):base+prefix+f'compose-v{version}.yaml',
        ('docs/development-guide/Account-Recovery.md',''):base+'docs/development-guide/Account-Recovery.md',
        ('docs/development-guide/Account-Recovery.md','last-resort-sole-administrator-recovery'):base+'docs/development-guide/Account-Recovery.md#last-resort-sole-administrator-recovery',
        'https://www.iana.org/time-zones':'https://www.iana.org/time-zones',
        'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3':'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3',
    }


def render_collection(bundle, routes, titles, guide_records, rendered, ids, template, hero_image,
                      *, published=False, historical=False, navigation_bundle=None):
    """Render each authoritative guide body once with the accepted reading layout."""
    version = bundle['release']['version']
    root = documentation_root(version)
    docs = bundle['documentation']; guides = {g['id']: g for g in docs['guides']}
    ordered = [i for c in docs['categories'] for i in c['guideIds']]
    require(len(ordered) == guide_count(version) and set(ordered) == set(guides),
            'Incomplete ordered documentation navigation')
    version_navigation = version_links(navigation_bundle or bundle, not historical)
    outputs = {}
    for path,route in routes.items():
        fragment=rendered[path];doc=Spans(fragment);h=one(doc,'h1')
        original_h1=fragment[h['opening']:h['end']+5]
        rest=fragment[:h['opening']]+fragment[h['end']+5:]
        ident=next((g['id'] for g in docs['guides'] if g['sourcePath']==path),'index')
        intro=(f'Choose a task and follow the complete guide for Caffoot Lite v{version}.' if published or historical else f'Choose a task and follow the complete guide for the unreleased v{version} candidate.') if ident=='index' else guides[ident]['description']
        seo={'title':titles[path] if ident!='index' else f'v{version} User And Administrator Guides | Caffoot Lite','description':intro,'socialImageId':'hero-dashboard'}
        if version == '2.2.1':
            seo['title'] = seo['title'].removesuffix(' | Caffoot Lite') + (' — v2.2.1 | Caffoot Lite' if published else ' — v2.2.1 Unreleased | Caffoot Lite')
            seo['description'] = seo['title'].removesuffix(' | Caffoot Lite') + '. ' + seo['description']
        gate=''
        if not (published or historical) and ident in ('installation','legacy-import-and-docker-upgrade','service-desk-time-zone'):
            gate=f'<aside class="documentation-gate" aria-label="Installation And Recovery Status"><p><strong>Isolated Review Only.</strong> v{version} is unreleased. These instructions and linked draft examples are for authorised isolated review. Production installation, supported upgrades and complete recovery require separate release verification.</p></aside>'
        body=version_navigation+gate
        if ident=='index':body+=audience_sections(bundle,guides)+categories(bundle,guides)
        body+='<article class="guide-body prose">'+rest+'</article>'
        if ident!='index':
            related=list(dict.fromkeys(guides[ident].get('relatedGuideIds',[])+next(c['guideIds'] for c in docs['categories'] if c['id']==guides[ident]['categoryId'])))
            linked={urlsplit(el['attrs']['href']).path for el in doc.select('a') if 'href' in el['attrs']}
            related+=[i for i in ordered if root+guides[i]['slug']+'/' in linked]
            related=[i for i in dict.fromkeys(related) if i!=ident]
            if related:body+='<section class="related-guides" aria-label="Related Guides"><h2>Related Guides</h2>'+guide_link_list(related,guides,root)+'</section>'
        order=['index']+ordered;position=order.index(ident);pag=[]
        for offset,label in ((-1,'Previous'),(1,'Next')):
            n=position+offset
            if 0<=n<len(order):
                other=order[n];pag.append(a(root if other=='index' else root+guides[other]['slug']+'/',label+': '+(f'v{version} Guide Index' if other=='index' else guides[other]['title'])))
        body+='<nav class="guide-pagination" aria-label="Previous And Next Guides">'+''.join(pag)+'</nav>'
        hero=breadcrumb('Guide Index' if ident=='index' else guides[ident]['title'],version=True,published=historical or published,product_version=version)+original_h1
        outputs[destination(route)]=new_page(template,route,seo,hero,intro,body,sidebar(body,bundle,guides,ident),hero_image,published=published).encode()
        guide_records[path].update(renderedSha256=digest(fragment.encode()),anchors=len(ids[path]),headingHtml=original_h1)
    return outputs


def complete_pages(bundle, app, site, outputs, records, app_revision, *, published=False):
    version = bundle['release']['version']; root = documentation_root(version)
    docs=bundle['documentation'];guides={g['id']:g for g in docs['guides']}
    sources,routes,titles,guide_records=read_guides(app,docs)
    # Always retain and verify the complete original 157/64 + reconciliation inventory.
    images,assets,image_records=load_images(app,site)
    if version == '2.2.1':
        for image in (i for i in bundle['features']['images'] if i['sourceVersion'] == version):
            check_image(app, image)
            path = '/assets/v2.2.1/guides/' + image['sourceSha256'][:12] + '-' + image['sourcePath'].rsplit('/',1)[-1]
            require(image['sourcePath'] not in images and path[1:] not in assets, 'Candidate image collision')
            images[image['sourcePath']] = path
            assets[path[1:]] = source_file(app, image['sourcePath']).read_bytes()
            image_records[image['sourcePath']] = {**image, 'publicPath': path,
                'provenanceSha256': digest(source_file(app, image['provenancePath']).read_bytes())}
    external=external_map(app_revision, version)
    historical = None
    if version == '2.2.1':
        historical = {name: load_versioned_json(app, 'docs/website-content/v2.2/' + name + '.json', '2.2')
                      for name in ('release', 'homepage', 'features', 'documentation')}
        validate_references(historical, '2.2')
        old_sources,old_routes,old_titles,old_records=read_guides(app,historical['documentation'])
        sources.update(old_sources);routes.update(old_routes);titles.update(old_titles);guide_records.update(old_records)
        external.update(external_map(app_revision))
    rendered,ids=convert(sources,routes,images,external)
    check_fragments(rendered,ids,routes,images,external)
    outputs=dict(outputs);outputs.update(assets);outputs[CSS_PATH]=DOC_CSS.encode()
    template=outputs['features/device-inventory/index.html'].decode()
    hero_image=next(i for i in bundle['features']['images'] if i['id']=='hero-dashboard')
    collections = [(bundle, False)] + ([(historical, True)] if historical else [])
    for collection, is_historical in collections:
        collection_paths = {p:r for p,r in routes.items() if p.startswith(guide_prefix(collection['release']['version']))}
        outputs.update(render_collection(collection,collection_paths,titles,guide_records,rendered,ids,
                                         template,hero_image,published=published,historical=is_historical,navigation_bundle=bundle))
    landing=docs['landing'];body=landing_body(bundle)
    landing_page=new_page(template,'/documentation/',landing['seo'],breadcrumb('Choose Your Version')+'<h1>'+text(landing['heading'])+'</h1>',landing['intro'],body,'',hero_image,published=published)
    outputs['documentation/index.html']=opening(landing_page,'body',{'class':'documentation-page documentation-landing'}).encode()
    faq=bundle['homepage']['faq'];items={v['id']:v for v in faq['items']};body=version_links(bundle)
    for g in faq['page']['groups']:
        body+='<section class="faq-group" id="faq-'+g['id']+'"><h2 id="faq-heading-'+g['id']+'">'+text(g['heading'])+'</h2>'
        body+=''.join('<details id="faq-answer-'+i+'"><summary>'+text(items[i]['question'])+'</summary><p>'+text(items[i]['answer'])+'</p></details>' for i in g['itemIds'])
        links=[]
        for target in g['targetIds']:
            route=root if target==f'documentation-v{version}' else '/index.html#feature/backups' if target=='legacy-backups' else root+guides[target]['slug']+'/'
            label=f'v{version} Guide Index' if target==f'documentation-v{version}' else 'Standalone Backup Guidance' if target=='legacy-backups' else guides[target]['title']
            links.append('<li>'+a(route,label)+'</li>')
        body+='<ul class="faq-guide-links">'+''.join(links)+'</ul></section>'
    body+='<p>'+text(faq['note'])+'</p>'
    faq_seo={'title':faq['page']['heading']+' | Caffoot Lite','description':faq['page']['intro'],'socialImageId':'hero-dashboard'}
    outputs['faq/index.html']=new_page(template,'/faq/',faq_seo,breadcrumb('Frequently Asked Questions')+'<h1>'+text(faq['page']['heading'])+'</h1>',faq['page']['intro'],body,sidebar(body,bundle,guides),hero_image,published=published).encode()
    # Activate only now that all destinations exist.
    for f in bundle['features']['features']:
        path='features/'+f['slug']+'/index.html';source=outputs[path].decode()
        main=one(Spans(source),'.feature-content-main')
        links=f'<section class="related-guides"><h2>Detailed v{version} Guides</h2>'+guide_link_list(f['relatedGuideIds'],guides,root)+'</section>'
        source=source[:main['end']]+links+source[main['end']:]
        outputs[path]=relocate(source,path,path).encode()
    source=outputs['index.html'].decode()
    if published:
        install = bundle['homepage']['install']
        el = one(Spans(source), '#install .install-instructions a')
        link = next(v for v in install['links'] if v['targetId'] == 'installation')
        source = source[:el['opening']] + a(relative('index.html', root + 'installation/'), link['label']) + ' · ' + source[el['opening']:]
    elif version == '2.2.1':
        install = bundle['homepage']['install']
        el = one(Spans(source), '#install .install-instructions a')
        targets = {'installation': root+'installation/', 'historical22Guides': ROOT}
        candidate_links = ' · '.join(a(relative('index.html', targets[v['targetId']]), v['label']) for v in install['links'])
        source = source[:el['opening']] + candidate_links + ' · ' + source[el['opening']:]
        # This source control is guidance, while release/download controls remain unavailable.
        el = one(Spans(source), '#about-lite .lite-intro-aside a')
        attrs = {k:v for k,v in el['attrs'].items() if k != 'aria-disabled'}
        attrs['href'] = relative('index.html', root+'installation/')
        source = opening(source, '#about-lite .lite-intro-aside a', attrs)
    el=one(Spans(source),'#faq .faq-note')
    source=source[:el['end']+4]+'<p class="v21-footer-link">'+a('faq/index.html',faq['viewAllLabel'])+'</p>'+source[el['end']+4:]
    start,end=StructuredData(source).spans[0];data=json.loads(source[start:end]);data['softwareHelp']='https://caffoot.co.uk'+root
    source=source[:start]+js(data)+source[end:];outputs['index.html']=source.encode()
    for path in list(outputs):
        if path.endswith('.html'):outputs[path]=activate(outputs[path].decode(),path,bundle).encode()
    expected_new = {'documentation/index.html', 'faq/index.html', *(destination(r) for r in routes.values())}
    require(set(outputs) == MARKETING_ALLOWED | expected_new | set(assets) | {CSS_PATH},
            'Unexpected complete public asset inventory')
    validate_complete(outputs,routes,published=published,version=version)
    records.update(guides=guide_records,guideImages=image_records,
                   externalLinks=[{'source':list(k) if isinstance(k,tuple) else k,'destination':v} for k,v in external.items()],
                   pending=['Independent Stage 6.7 review and owner visual/content acceptance',
                            'Final public installation, supported upgrade and complete recovery verification',
                            'Native browser, SEO and hosting gates remain at their agreed stages'])
    if published:
        records['pending'] = ['Owner acceptance, separate merge, manual Pi deployment and live verification',
                              'Separate analytics activation approval and verification']
    if version == '2.2.1':
        records['pending'] = ['Independent Batch B audit and owner offline acceptance of this exact package',
                              'Explicit owner finalisation approval before application B3 work',
                              'Final source synchronisation, verified publication, merge and deployment remain separate',
                              'Native browser, physical-device and manual screen-reader limits remain']
    records['counts']={'canonicalPages':page_count(version),'guidesIncludingIndex':len(routes),'guideImages':len(images),'strictGuideImages':161,'legacyGuideImages':63,'candidateGuideImages':5 if historical else 0,'guideAnchors':sum(map(len,ids.values()))}
    return outputs,records


def validate_complete(outputs,routes,*,privacy=False,published=False,version="2.2"):
    pages={p for p in outputs if p.endswith('.html')}
    expected={*MARKETING_PAGES,'documentation/index.html','faq/index.html',*(destination(r) for r in routes.values())}
    if privacy: expected.add('privacy/index.html')
    require(pages==expected and len(pages)==page_count(version,privacy),'Incomplete canonical page inventory')
    docs={p:Spans(outputs[p].decode()) for p in pages}
    for path,doc in docs.items():
        source=outputs[path].decode()
        if published:
            require('index,follow' in source and 'noindex,nofollow' not in source and NOTICE not in source, 'Unexpected published status')
            require(('id="copy-stack"' in source) == (path=='index.html'), 'Unexpected published stack location')
        else:
            require('noindex,nofollow' in source and notice(version) in source,'Missing preview safeguards')
            require('navigator.clipboard' not in source and 'id="copy-stack"' not in source,'Unexpected actionable stack')
        ids=[el['attrs']['id'] for el in doc.elements if 'id' in el['attrs']]
        require(len(ids)==len(set(ids)),'Duplicate page anchor: '+path)
        require(len(doc.select('h1'))==1 or path=='index.html','Unexpected main heading count: '+path)
        for el in doc.elements:
            for attr in ('href','src'):
                value=el['attrs'].get(attr)
                if not value:continue
                u=urlsplit(value)
                if u.scheme or u.netloc:
                    require(u.scheme=='https' and not re.search(r'/releases/latest',value) and (published or not re.search(r'/releases/tag/v' + re.escape(version),value)),'Unsafe or premature external target')
                    continue
                target=posixpath.normpath(posixpath.join(str(PurePosixPath(path).parent),unquote(u.path))) if u.path else path
                require(target in outputs,'Missing staged target: '+path+' -> '+value)
                if u.fragment:
                    if u.fragment.startswith('feature/'):
                        require(target=='index.html' and u.fragment[8:] in ('ipam','devices','racks','backups'),'Unknown legacy view')
                    else:require(target in docs and any(e['attrs'].get('id')==unquote(u.fragment) for e in docs[target].elements),'Unresolved output anchor: '+path+' -> '+value)
        require(not re.search(r'(?:docs/development-handovers|issuecomment-|/workspace/|AGENTS\.md)',source),'Private review evidence leaked')
    require(all(not p.endswith(('.yaml','.json','.md','.txt')) for p in outputs),'Private/configuration asset staged')
