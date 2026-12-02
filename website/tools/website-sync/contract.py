"""Version 1 content contract for the offline Caffoot website build."""

import re
from urllib.parse import urlsplit


class ContractError(ValueError):
    """Content is not safe or consistent enough to render."""


def strings(names):
    return {name: 'text' for name in names.split()}


HEADER = {'schemaVersion': 'integer', 'version': 'text'}
LINK = strings('label targetId')
SEO = {**strings('title description socialImageId'),
       'socialTitle?': 'text', 'socialDescription?': 'text'}
SECTION = strings('kicker heading lead')
POINT = strings('heading body')
LEGACY = {**strings('routeKey seoTitle seoDescription kicker heading lead imageId '
                    'closingHeading closingBody safetyNote'),
          'points': [POINT], 'links': [LINK]}
SCHEMAS = {
    'release': {**HEADER, **strings('productName identity summary tagline status officialSourceRef '
                                   'licenceUrl stackSource releaseNotesLink softwareCategory'),
                'sloganParts': ['text'], 'publishedReleaseUrl': 'nullable-text',
                'platforms': ['text'], 'links': 'link-map', 'limitations': ['text'],
                'pricing': {'free': 'boolean', 'currency': 'text'},
                'supportedFeatures': ['text']},
    'homepage': {**HEADER, 'seo': SEO,
                 'shared': {**strings('downloadLabel footerDescription footerTagline footerFeatureHeading '
                                      'footerCommunityHeading copyrightText'),
                            'headerLinks': [LINK], 'footerCommunityLinks': [LINK],
                            'footerHelpHeading?': 'text', 'footerHelpLinks?': [LINK],
                            'footerVersionNote?': 'text'},
                 'hero': strings('eyebrow headline tagline description primaryLabel secondaryLabel secondaryTarget imageId'),
                 'introduction': {**SECTION, **strings('ctaLabel storageNote'),
                                  'paragraphs': ['text'], 'atAGlance': [strings('label value')],
                                  'quickLinks': [strings('heading description targetId label')],
                                  'closingSlogan?': 'text'},
                 'showcase': {**SECTION, 'backupLinkLabel': 'text'},
                 'team': {**SECTION, **strings('linkLabel targetId')},
                 'whatsNew': {**SECTION, 'items': [strings('heading description')], 'releaseNotesLabel': 'text'},
                 'install': {**SECTION, **strings('stackLabel copyLabel copySuccessLabel copyFailureLabel '
                                                 'copySuccessMessage copyFailureMessage newInstallHeading '
                                                 'ownFolderHeading ownFolderBody upgradeHeading upgradeBody legacyBody'),
                             'newInstallSteps': ['text'], 'links': [LINK]},
                 'community': {**SECTION, 'cards': [strings('heading description label targetId')], 'footerLinks': [LINK]},
                 'about': {**strings('kicker heading creatorHeading creatorPhotoId aiHeading'),
                           'paragraphs': ['text'], 'creatorParagraphs': ['text'], 'aiParagraphs': ['text']},
                 'faq': {**SECTION, 'items': [strings('id question answer')], 'note': 'text',
                         'homepageItemIds?': ['text'], 'viewAllLabel?': 'text',
                         'page?': {**strings('heading intro'),
                                   'groups': [{**strings('id heading'), 'itemIds': ['text'],
                                               'targetIds': ['text']}]}},
                 'legacyBackups': {**strings('seoTitle seoDescription kicker heading lead warning closingHeading closingBody safetyNote'),
                                   'points': [POINT], 'steps': [{'heading': 'text', 'steps': ['text']}], 'links': [LINK]}},
    'features': {**HEADER, 'features': [{**strings('id slug navLabel cardTitle cardSummary cardImageId'),
                                         'seo': SEO, 'hero': {**strings('heading description'), 'highlight': 'string'},
                                         'images': ['text'], 'sections': [strings('id heading body')],
                                         'relatedGuideIds': ['text'], 'legacyView?': LEGACY,
                                         'cardLinkLabel?': 'text'}],
                 'images': [{**strings('id sourcePath sourceVersion provenancePath sourceSha256 alt caption theme approvalReference'),
                             'width': 'integer', 'height': 'integer',
                             'approvedDerivative?': strings('path sha256 transform')}]},
    'documentation': {**HEADER, 'landing': {'seo': SEO, **strings('heading intro'),
                      **{k+'?': 'text' for k in ('welcomeHeading', 'versionHeading', 'shortcutLabel',
                                                'faqHeading', 'faqIntro', 'faqLabel')},
                      'welcomeParagraphs?': ['text'],
                      'audiences?': [{**strings('anchor heading indexHeading intro label'),
                                      'topics': [{'label': 'text', 'guideIds': ['text']}]}]},
                      'versions': [strings('version label indexTarget status')],
                      'categories': [{**strings('id title description'), 'guideIds': ['text']}],
                      'guides': [{**strings('id slug sourcePath title seoTitle description categoryId'),
                                  'relatedGuideIds?': ['text']}]},
}


def require(condition, message):
    if not condition:
        raise ContractError(message)


def https_url(value, location):
    try:
        parts = urlsplit(value)
        valid = (parts.scheme == 'https' and bool(parts.hostname) and
                 parts.username is None and parts.password is None and
                 parts.port in (None, 443) and not re.search(r'[\\\s\x00-\x1f\x7f]', value))
    except ValueError:
        valid = False
    require(valid, f'{location}: expected a credential-free HTTPS URL')


def validate_shape(value, schema, location):
    if isinstance(schema, dict):
        require(type(value) is dict, f'{location}: expected object')
        allowed = {key.rstrip('?') for key in schema}
        required = {key for key in schema if not key.endswith('?')}
        require(required <= value.keys(), f'{location}: missing fields {sorted(required - value.keys())}')
        require(value.keys() <= allowed, f'{location}: unknown fields {sorted(value.keys() - allowed)}')
        for key, child in schema.items():
            name = key.rstrip('?')
            if name in value:
                validate_shape(value[name], child, f'{location}.{name}')
    elif isinstance(schema, list):
        require(type(value) is list, f'{location}: expected array')
        for i, child in enumerate(value):
            validate_shape(child, schema[0], f'{location}[{i}]')
    elif schema == 'link-map':
        require(type(value) is dict and bool(value), f'{location}: expected link map')
        for key, url in value.items():
            require(bool(re.fullmatch(r'[A-Za-z][A-Za-z0-9-]*', key)), f'{location}: invalid link ID')
            validate_shape(url, 'text', f'{location}.{key}')
            https_url(url, f'{location}.{key}')
    elif schema in ('text', 'string', 'nullable-text'):
        if schema == 'nullable-text' and value is None:
            return
        require(type(value) is str and (schema == 'string' or bool(value.strip())), f'{location}: expected text')
        require(not re.search(r'<\s*(?:[A-Za-z/!?])|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', value),
                f'{location}: raw markup or control character')
    else:
        expected = {'integer': int, 'boolean': bool}[schema]
        require(type(value) is expected, f'{location}: expected {schema}')


def validate_structure(bundle, version):
    require(type(bundle) is dict and bundle.keys() == SCHEMAS.keys(), 'Expected the four content documents')
    for name, schema in SCHEMAS.items():
        data = bundle[name]
        validate_shape(data, schema, name)
        require(data['schemaVersion'] == 1 and data['version'] == version,
                f'{name}: inconsistent schema or product version')
    release = bundle['release']
    require(release['status'] in ('draft', 'published'), 'Unknown release status')
    require(bool(re.fullmatch(r'[0-9a-f]{40}', release['officialSourceRef'])), 'Invalid official source revision')
    require(len(release['sloganParts']) == 3, 'Expected three slogan parts')
    require(release['pricing'] == {'free': True, 'currency': 'GBP'}, 'Unexpected pricing contract')
    https_url(release['licenceUrl'], 'release.licenceUrl')
    if release['status'] == 'draft':
        require(release['publishedReleaseUrl'] is None, 'Draft must not contain a public release URL')
    else:
        require(release['publishedReleaseUrl'] is not None, 'Published status requires a release URL')
        https_url(release['publishedReleaseUrl'], 'release.publishedReleaseUrl')
