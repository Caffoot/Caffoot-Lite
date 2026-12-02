"""Reference and file checks for the approved version-specific route inventories."""

import hashlib
import json
import re
import struct

from versions import (VERSIONS, PUBLISHED_221_TAG, CANDIDATE_IMAGES,
                      CANDIDATE_PROVENANCE_SHA256, guide_prefix)

from contract import require, https_url, validate_structure
from inputs import load_versioned_json, source_file, _git


GUIDE_PREFIX = 'docs/how-tos/features-and-instructions/v2.2/'
EVIDENCE_PREFIX = 'docs/development-handovers/evidence/'
FEATURE_SLUGS = frozenset('''device-inventory it-assets-and-stock ip-address-management
network-racks staff-and-departments it-service-desk suppliers-and-purchasing
 equipment-lifecycle users-and-permissions'''.split())
GUIDE_FILES = dict(line.split() for line in '''
installation Installation
legacy-import-and-docker-upgrade Legacy-Import-and-Docker-Upgrade
devices Devices
ipam IPAM
network-racks Racks
optional-features-and-link-to-ipam Optional-Features-and-Link-To-IPAM
roles-section-permissions-and-mfa Roles-Section-Permissions-and-MFA
staff-members Staff-Members
email-templates-and-company-branding Email-Templates-and-Company-Branding
departments-and-shared-equipment Departments-and-Shared-Equipment
device-assignments-and-my-equipment Device-Assignments-and-My-Equipment
connected-equipment-journey Connected-Equipment-Journey
it-assets-stock-intake IT-Assets-Stock-Intake
it-assets-issue-return-and-write-off IT-Assets-Issue-Return-and-Write-Off
device-stock-registration-and-reissue Device-Stock-Registration-and-Reissue
associated-equipment Associated-Equipment
it-assets-correct-movement IT-Assets-Correct-Movement
it-assets-dashboard IT-Assets-Dashboard
supplier-management Supplier-Management
supplier-issues-and-purchasing Supplier-Issues-and-Purchasing
equipment-supplier-integration Equipment-Supplier-Integration
equipment-lifecycle Equipment-Lifecycle
connected-service-desk-journey Connected-Service-Desk-Journey
service-desk-tickets Service-Desk-Tickets
service-desk-administration Service-Desk-Administration
service-desk-time-zone Service-Desk-Time-Zone
audit-trail Audit-Trail
'''.strip().splitlines())
LEGACY_ROUTES = {'device-inventory': 'devices', 'ip-address-management': 'ipam', 'network-racks': 'racks'}


def index(items, key, location):
    result = {}
    for item in items:
        ident = item[key]
        require(bool(re.fullmatch(r'[a-z0-9]+(?:[.-][a-z0-9]+)*', ident)), f'{location}: invalid {key}')
        require(ident not in result, f'{location}: duplicate {key} {ident}')
        result[ident] = item
    return result


def references(values, allowed, location):
    require(len(values) == len(set(values)), f'{location}: duplicate references')
    missing = sorted(set(values) - set(allowed))
    require(not missing, f'{location}: unresolved references {missing}')


def targets(items, allowed, location):
    references([item['targetId'] for item in items], allowed, location)


def validate_references(bundle, version):
    require(version in VERSIONS, 'Unsupported route inventory version')
    prefix = guide_prefix(version)
    files = guide_files(version)
    validate_structure(bundle, version)
    release, home, features, docs = (bundle[k] for k in ('release', 'homepage', 'features', 'documentation'))
    feature_index = index(features['features'], 'id', 'features')
    guide_index = index(docs['guides'], 'id', 'guides')
    image_index = index(features['images'], 'id', 'images')
    categories = index(docs['categories'], 'id', 'categories')
    versions = index(docs['versions'], 'version', 'versions')
    index(home['faq']['items'], 'id', 'FAQ')
    require(set(feature_index) == FEATURE_SLUGS, 'Unexpected feature inventory')
    require(set(guide_index) == set(files), 'Unexpected guide inventory')
    require(all(k == item['slug'] for k, item in feature_index.items()), 'Feature ID/slug mismatch')
    require(all(k == item['slug'] and item['sourcePath'] == prefix + files[k] + '.md'
                for k, item in guide_index.items()), 'Guide route/source mismatch')
    require(set(release['supportedFeatures']) == FEATURE_SLUGS, 'Supported feature inventory mismatch')
    references(release['supportedFeatures'], feature_index, 'supportedFeatures')
    require(release['stackSource'] == ('portainer-v2.2.yaml' if version == '2.2' else prefix + 'portainer-v2.2.1.yaml'), 'Incorrect version-specific stack source')
    require(release['releaseNotesLink'] in release['links'], 'Missing release notes link')
    require(version in versions and versions[version]['status'] == release['status'] and
            versions[version]['indexTarget'] == f'documentation-v{version}', 'Version index/status mismatch')
    for v, item in versions.items():
        if v != version:
            require(item['status'] == 'published' and item['indexTarget'] in release['links'], 'Invalid historical version link')
    for cat, item in categories.items():
        references(item['guideIds'], guide_index, f'category {cat}')
    for gid, item in guide_index.items():
        memberships = [k for k, cat in categories.items() if gid in cat['guideIds']]
        require(item['categoryId'] in memberships and len(memberships) == 1, f'Guide category mismatch: {gid}')
        references(item.get('relatedGuideIds', []), guide_index, f'guide {gid}')
    links = set(release['links'])
    faq = home['faq']
    if any(k in faq for k in ('homepageItemIds', 'viewAllLabel', 'page')):
        require(all(k in faq for k in ('homepageItemIds', 'viewAllLabel', 'page')),
                'Incomplete dedicated FAQ contract')
        faq_items = index(faq['items'], 'id', 'FAQ')
        references(faq['homepageItemIds'], faq_items, 'homepage FAQ selection')
        require(faq['homepageItemIds'] == ['free', 'docker', 'multi-user', 'storage', 'backup'],
                'Unexpected approved homepage FAQ selection')
        index(faq['page']['groups'], 'id', 'FAQ groups')
        grouped = []
        for group in faq['page']['groups']:
            references(group['itemIds'], faq_items, 'FAQ group items')
            references(group['targetIds'], set(guide_index) | {f'documentation-v{version}', 'legacy-backups'},
                       'FAQ group destinations')
            grouped.extend(group['itemIds'])
        require(len(grouped) == len(set(grouped)) and set(grouped) == set(faq_items),
                'Dedicated FAQ must include every answer exactly once')
    # Resolve in the field's own namespace: feature and guide slugs can coincide.
    targets(home['shared']['headerLinks'], links | {'features', 'documentation', 'faq', 'about'}, 'header links')
    targets(home['shared']['footerCommunityLinks'], links, 'footer links')
    targets(home['shared'].get('footerHelpLinks', []),
            set(guide_index) | {'documentation', f'documentation-v{version}', 'faq', 'previous-versions'},
            'footer help links')
    audiences = docs['landing'].get('audiences', [])
    if audiences:
        require([v['anchor'] for v in audiences] == ['user-guides', 'administrator-guides'],
                'Unexpected audience guide sections')
        for audience in audiences:
            for topic in audience['topics']:
                require(bool(topic['guideIds']), 'Empty audience topic')
                references(topic['guideIds'], guide_index, 'audience guide shortcuts')
    require(home['hero']['tagline'] == 'tagline', 'Unknown hero tagline reference')
    require(home['hero']['secondaryTarget'] in {'showcase', 'features', 'documentation'}, 'Unknown hero target')
    targets(home['introduction']['quickLinks'], feature_index, 'feature quick links')
    require(home['team']['targetId'] in feature_index, 'Unknown team feature')
    targets(home['install']['links'], links | set(guide_index), 'installation links')
    # Community cards may deliberately share a destination.
    for card in home['community']['cards']:
        require(card['targetId'] in links, 'Unknown community destination')
    targets(home['community']['footerLinks'], links, 'community footer links')
    targets(home['legacyBackups']['links'], links | set(guide_index), 'backup links')
    require(not (links & (set(guide_index) | set(feature_index) | {'features', 'documentation', 'about'})), 'Ambiguous release link ID')
    actual_legacy = {}
    image_refs = {home['hero']['imageId'], home['seo']['socialImageId'], docs['landing']['seo']['socialImageId']}
    titles = [home['seo']['title'], docs['landing']['seo']['title']]
    for fid, item in feature_index.items():
        index(item['sections'], 'id', f'feature {fid} sections')
        references(item['relatedGuideIds'], guide_index, f'feature {fid} guides')
        references(item['images'], set(item['images']), f'feature {fid} images')
        image_refs.update([item['cardImageId'], item['seo']['socialImageId'], *item['images']])
        titles.append(item['seo']['title'])
        if 'legacyView' in item:
            legacy = item['legacyView']
            actual_legacy[fid] = legacy['routeKey']
            image_refs.add(legacy['imageId'])
            targets(legacy['links'], links | set(guide_index), f'legacy {fid} links')
    require(actual_legacy == LEGACY_ROUTES, 'Legacy feature routes changed')
    titles.extend(item['seoTitle'] for item in guide_index.values())
    require(len(titles) == len(set(titles)) and all(t.endswith(' | Caffoot Lite') for t in titles), 'Canonical titles must be unique and branded')
    for ident, item in image_index.items():
        require(item['sourceVersion'] in (('2.2', '2.2.1') if version == '2.2.1' else ('2.2',)) and item['theme'] == 'light', f'{ident}: image version/theme mismatch')
        require(item['width'] > 0 and item['height'] > 0, f'{ident}: invalid image dimensions')
        require(bool(re.fullmatch(r'[0-9a-f]{64}', item['sourceSha256'])), f'{ident}: invalid image hash')
        https_url(item['approvalReference'], f'{ident}.approvalReference')
    references(sorted(image_refs), image_index, 'image catalogue')
    if version == '2.2.1':
        candidate = [i for i in features['images'] if i['sourceVersion'] == version]
        require(len(candidate) == len(CANDIDATE_IMAGES) and
                {i['sourcePath']: candidate_metadata_hash(i) for i in candidate} ==
                {p: pin['metadataSha256'] for p, pin in CANDIDATE_IMAGES.items()},
                'Unapproved candidate image catalogue')
        require(all(i['caption'].startswith('v2.2 illustration of an unchanged workflow. ')
                    for i in features['images'] if i['sourceVersion'] == '2.2'),
                'Inherited illustrations require honest v2.2 labels')


def png_dimensions(data):
    require(len(data) >= 33 and data[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR', 'Expected PNG header')
    return struct.unpack('>II', data[16:24])


def guide_files(version):
    guide_prefix(version)
    return {**GUIDE_FILES, **({'personal-details': 'Personal-Details',
                              'sign-in-throttling': 'Sign-In-Throttling'} if version == '2.2.1' else {})}


def candidate_metadata_hash(item):
    return hashlib.sha256(json.dumps(item, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':')).encode()).hexdigest()


def check_candidate_image(app_root, item):
    pin = CANDIDATE_IMAGES.get(item.get('sourcePath'))
    require(pin is not None and candidate_metadata_hash(item) == pin['metadataSha256'],
            'Unapproved candidate image record')
    raw = source_file(app_root, item['sourcePath']).read_bytes()
    require(hashlib.sha256(raw).hexdigest() == item['sourceSha256'] == pin['originalSha256']
            and png_dimensions(raw) == (item['width'], item['height']),
            'Candidate original hash/dimensions mismatch')
    evidence = source_file(app_root, item['provenancePath']).read_bytes()
    require(hashlib.sha256(evidence).hexdigest() == CANDIDATE_PROVENANCE_SHA256,
            'Candidate Markdown provenance changed')
    require(item['approvalReference'] in evidence.decode() and item['sourceSha256'] in evidence.decode(),
            'Candidate approval/hash missing from provenance')


def check_image(app_root, item):
    if item.get('sourceVersion') == '2.2.1':
        check_candidate_image(app_root, item)
        return
    source = item['sourcePath']
    provenance = item['provenancePath']
    require(source.startswith((GUIDE_PREFIX + 'screenshots/', EVIDENCE_PREFIX)) and source.endswith('.png'), 'Image path is not in the approved source areas')
    require(provenance.startswith((GUIDE_PREFIX + 'screenshots/', EVIDENCE_PREFIX)) and provenance.endswith('.json'), 'Invalid provenance path')
    data = source_file(app_root, source).read_bytes()
    require(hashlib.sha256(data).hexdigest() == item['sourceSha256'], f'{item["id"]}: image hash mismatch')
    require(png_dimensions(data) == (item['width'], item['height']), f'{item["id"]}: raster dimensions mismatch')
    evidence = json.loads(source_file(app_root, provenance).read_text(encoding='utf-8'))
    filename = source.rsplit('/', 1)[-1]
    require(source.rsplit('/', 1)[0] == provenance.rsplit('/', 1)[0], 'Image and provenance must share the recorded capture directory')
    if 'images' in evidence:
        matches = [m for m in evidence['images'] if m.get('file') == filename]
        require(len(matches) == 1 and matches[0].get('sha256') == item['sourceSha256'], 'Manifest image/hash mismatch')
        require(matches[0].get('raster') == {'width': item['width'], 'height': item['height']} and matches[0].get('theme') == item['theme'], 'Manifest raster/theme mismatch')
    else:
        require(filename in evidence.get('captures', []) and evidence.get('hashes', {}).get(filename) == item['sourceSha256'], 'Capture provenance mismatch')
    require('approvedDerivative' not in item, 'Derivative verification is not implemented; use an approved original only')


def load_and_check(app, site, app_revision, version):
    """Read the published content from this checkout and check its release tag."""
    require(version == '2.2.1', 'Only the approved v2.2.1 website build is supported')
    published_tag = _git(app, 'rev-parse', f'refs/tags/v{version}^{{commit}}')
    require(published_tag == PUBLISHED_221_TAG, 'The v2.2.1 tag differs from the verified release')
    prefix = f'docs/website-content/v{version}/'
    bundle = {name: load_versioned_json(app, prefix + name + '.json', version)
              for name in ('release', 'homepage', 'features', 'documentation')}
    validate_references(bundle, version)
    release = bundle['release']
    require(release['status'] == 'published'
            and release['officialSourceRef'] == published_tag
            and release['publishedReleaseUrl'] == f'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v{version}'
            and release['platforms'] == ['Docker (AMD64)', 'Docker (ARM64)'],
            'Source does not match verified v2.2 publication evidence')
    stack = release['stackSource']
    require(_git(app, 'rev-parse', app_revision + ':' + stack)
            == _git(app, 'rev-parse', published_tag + ':' + stack),
            'Installation stack differs from the published release')
    _git(app, 'merge-base', '--is-ancestor', bundle['release']['officialSourceRef'], app_revision)
    source_file(app, bundle['release']['stackSource'])
    source_file(app, guide_prefix(version) + 'README.md')
    for guide in bundle['documentation']['guides']:
        source_file(app, guide['sourcePath'])
    if version == '2.2.1':
        inherited = load_versioned_json(app, 'docs/website-content/v2.2/features.json', '2.2')['images']
        require([i for i in bundle['features']['images'] if i['sourceVersion'] == '2.2'] ==
                [{**i, 'caption': 'v2.2 illustration of an unchanged workflow. ' + i['caption']} for i in inherited],
                'Inherited image catalogue/provenance changed')
    for image in bundle['features']['images']:
        check_image(app, image)
    require(bundle['homepage']['about']['creatorPhotoId'] == 'assets/creator.jpg', 'Creator photo is outside the approved brand asset reference')
    source_file(site, bundle['homepage']['about']['creatorPhotoId'])
    return bundle
