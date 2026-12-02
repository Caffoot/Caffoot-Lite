"""Approved, bounded legacy guide-image adapters. Never writes public assets.

The original 157 mappings still pass unchanged through verify_guide_images.
Only the exact 64 records identified in the owner-approved checkpoint may use
these adapters. Hash evidence is distinct from explicit visual/privacy review.
"""
import json
import re
from pathlib import PurePosixPath

from inputs import source_file, _unique_object, _invalid_constant
from guide_preview import require, digest, verify_guide_images, ASSET

BOUNDARY = 'tools/website-sync/guide-image-boundary.json'
BOUNDARY_SHA256 = '5332331b0ba05fbd3b3446202ebc50b7253d8b1b1d08f42cf178b6ca2e3ce1cf'
REVIEW = 'tools/website-sync/guide-image-review.json'
APPROVAL = 'https://github.com/Caffoot/Caffoot-Website/issues/30#issuecomment-7260493714'
RECONCILIATION_FOLDER = 'docs/how-tos/features-and-instructions/v2.2/screenshots/stage-6-7-approved/'
RECONCILIATION_APPROVAL = 'https://github.com/Caffoot/Caffoot-Lite/issues/351#issuecomment-7277156477'
RECONCILIATION_HASHES = {
    'audit-department-name-light.png': '37cb65f90ae43ecf6e7f54ef78bf89fe092179f536456bfe6a761e51ab53ec7e',
    'physical-device-assigned-light.png': '7370059e5ce3d92b32c0997be36e777b9d878e8add45b269c3b25ffc6eda1079',
    'audit-legacy-technical-light.png': '0d3de4bfa5ae46a43ad5c626afe8248686273319bd5c1f52c3eb1e2be2b977d3',
    'audit-values-unavailable-light.png': 'bf5add1a1c1cc35babe771ddf211cc005deac93a8f388fcd35e02e61460a31b2',
}
RECONCILIATION_IMAGES = {
    RECONCILIATION_FOLDER + name: {
        'sourceSha256': checksum,
        'provenancePath': RECONCILIATION_FOLDER + 'Provenance.json',
        'approvalReference': RECONCILIATION_APPROVAL,
        'publicPath': '/assets/v2.2/guides/' + checksum[:12] + '-' + name,
    } for name, checksum in RECONCILIATION_HASHES.items()
}
REPLACED_DARK = ('docs/how-tos/features-and-instructions/v2.2/screenshots/'
                 'milestone-01-sidebar-device-staff-corrections/physical-device-assigned.png')
REPLACED_DARK_SHA256 = '3aecb67875fe17c9e8aaddae7d4b677327ece71e458bbf602e6964c84ae9ae8e'


def reconcile_images(app, review, mapping, assets, records):
    """Apply only the four exact approved originals; retire one exact dark output.

    Keep the historical 157/64 catalogue and its verification intact. New
    originals use the existing strict adjacent light-provenance verifier.
    No arbitrary additions, replacements or theme exceptions are accepted.
    """
    require(review.get('reconciliation') == {
        'scopeApproval': 'https://github.com/Caffoot/Caffoot-Lite/issues/366#issuecomment-7278054424',
        'images': RECONCILIATION_IMAGES,
        'replacedOriginal': REPLACED_DARK,
        'replacedOriginalSha256': REPLACED_DARK_SHA256,
    }, 'Unapproved Stage 6.7 image reconciliation')
    require(REPLACED_DARK in records and
            records[REPLACED_DARK]['sourceSha256'] == REPLACED_DARK_SHA256 and
            records[REPLACED_DARK]['decision'] == 'reuse-offline-only-dark-exception' and
            mapping.get(REPLACED_DARK) == records[REPLACED_DARK]['publicPath'],
            'Exact historical dark replacement changed')
    old_public = mapping[REPLACED_DARK]
    require(digest(assets[old_public[1:]]) == REPLACED_DARK_SHA256,
            'Historical dark original bytes changed before retirement')
    new_mapping, new_assets, new_records = verify_guide_images(app, review['reconciliation']['images'])
    require(not set(new_mapping) & set(mapping) and
            not {p.casefold() for p in new_assets} & {p.casefold() for p in assets},
            'Reconciled image destination collision')
    del mapping[REPLACED_DARK], records[REPLACED_DARK], assets[old_public[1:]]
    mapping.update(new_mapping); assets.update(new_assets); records.update(new_records)
    replacement = RECONCILIATION_FOLDER + 'physical-device-assigned-light.png'
    records[replacement]['replacesHistoricalOriginal'] = {
        'sourcePath': REPLACED_DARK, 'sourceSha256': REPLACED_DARK_SHA256,
        'originalPreserved': True, 'includedInCurrentOutput': False,
    }
    require(len(mapping) == len(assets) == len(records) == 224,
            'Incomplete reconciled guide image set')
    return mapping, assets, records


def read_json(raw):
    return json.loads(raw, object_pairs_hook=_unique_object, parse_constant=_invalid_constant)


def evidence_bytes(app, item):
    require(set(item) >= {'path', 'sha256'}, 'Incomplete legacy evidence pin')
    raw = source_file(app, item['path']).read_bytes()
    require(digest(raw) == item['sha256'], 'Legacy provenance bytes changed: ' + item['path'])
    return raw


def verify_hash_record(raw, record, name, checksum):
    """Follow only the explicit reviewed record; never search for any matching hash."""
    kind = record['format']
    if kind == 'json-pointer':
        pointer = record['pointer']
        require(isinstance(pointer, list) and pointer and len(pointer) <= 5,
                'Invalid legacy record pointer')
        value = read_json(raw)
        parent = None
        for key in pointer:
            parent = value
            require((type(key) is int and isinstance(value, list) and 0 <= key < len(value))
                    or (type(key) is str and isinstance(value, dict) and key in value),
                    'Missing legacy filename/hash record')
            value = value[key]
        require(value == checksum, 'Legacy recorded hash mismatch')
        require(name in pointer or isinstance(parent, dict) and
                (parent.get('file') == name or PurePosixPath(str(parent.get('path', ''))).name == name),
                'Legacy hash must identify the exact filename')
    elif kind == 'sha256-lines':
        matches = re.findall(r'^([0-9a-f]{64})\s+\*?' + re.escape(name) + r'\s*$', raw.decode(), re.M)
        require(matches == [checksum], 'Missing/ambiguous legacy hash line')
    elif kind in ('markdown-row', 'preservation-inventory-row'):
        row = record['row']
        require(row.startswith('|') and raw.decode().splitlines().count(row) == 1
                and checksum in row and name in row, 'Missing/ambiguous legacy hash row')
        require(bool(re.search(r'\]\([^)]*/?' + re.escape(name) + r'\)', row)),
                'Legacy hash row does not link the named original')
    else:
        require(False, 'Unsupported legacy provenance adapter')


def verify_legacy_image(app, item, boundary):
    path = item['sourcePath']
    require(path == boundary['path'] and item['sourceSha256'] == boundary['sha256']
            and item['publicPath'] == boundary['proposedPublicPath'], 'Legacy scope or mapping changed')
    dark_exception = (path == 'docs/how-tos/features-and-instructions/v2.2/screenshots/'
                      'milestone-01-sidebar-device-staff-corrections/physical-device-assigned.png'
                      and item['sourceSha256'] == '3aecb67875fe17c9e8aaddae7d4b677327ece71e458bbf602e6964c84ae9ae8e'
                      and item['theme'] == 'dark'
                      and item['decision'] == 'reuse-offline-only-dark-exception'
                      and item.get('themeException') ==
                      'https://github.com/Caffoot/Caffoot-Website/issues/30#issuecomment-7260563521')
    require(item['sourceVersion'] == '2.2' and
            (item['theme'] == 'light' and item['decision'] == 'reuse-offline-only' or dark_exception),
            'Unresolved legacy image decision: ' + path)
    require(all(isinstance(item.get(k), str) and item[k].strip() for k in
                ('visualReview', 'privacyReview', 'currentnessReview', 'publicationStatus')),
            'Legacy image requires explicit individual review')
    require(item['captureEvidence'] and item['hashEvidence'], 'Missing capture evidence')
    require(bool(ASSET.fullmatch(item['publicPath'])) and
            all(p not in ('', '.', '..') for p in item['publicPath'][1:].split('/')), 'Unsafe legacy asset path')
    raw = source_file(app, path).read_bytes()
    require(digest(raw) == item['sourceSha256'] and raw[:16] ==
            b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR', 'Legacy original bytes changed')
    evidence = item['hashEvidence']
    verify_hash_record(evidence_bytes(app, evidence), evidence, PurePosixPath(path).name, item['sourceSha256'])
    for record in item['captureEvidence']:
        evidence_bytes(app, record)
    return raw


def load_images(app, site):
    review = read_json(source_file(site, REVIEW).read_bytes())
    raw = source_file(site, BOUNDARY).read_bytes()
    require(review['boundaryPath'] == BOUNDARY and digest(raw) == review['boundarySha256'] == BOUNDARY_SHA256
            and review['scopeApproval'] == APPROVAL, 'Unapproved legacy review boundary')
    boundary = read_json(raw)
    strict = {r['path']: r for r in boundary['images'] if r['supportedProvenance']}
    legacy = {r['path']: r for r in boundary['images'] if not r['supportedProvenance']}
    require(len(strict) == 157 and len(legacy) == 64 and set(review['strict']) == set(strict),
            'Strict/legacy image inventory changed')
    require(len(review['legacy']) == 64 and {r['sourcePath'] for r in review['legacy']} == set(legacy),
            'Legacy adapter may reconcile only the 64 identified records')
    for path, item in review['strict'].items():
        original = strict[path]
        require(item['sourceSha256'] == original['sha256']
                and item['publicPath'] == original['proposedPublicPath']
                and item['provenancePath'] in original['supportedProvenance'], 'Compatible image mapping changed')
    # Existing strict verifier remains unmodified, including paired record/theme checks.
    mapping, assets, records = verify_guide_images(app, review['strict'])
    for item in review['legacy']:
        path = item['sourcePath']
        data = verify_legacy_image(app, item, legacy[path])
        require(item['publicPath'].casefold() not in {v.casefold() for v in mapping.values()},
                'Colliding guide image destination')
        mapping[path] = item['publicPath']
        assets[item['publicPath'][1:]] = data
        records[path] = item
    require(len(mapping) == len(assets) == len(records) == 221, 'Incomplete guide image set')
    return reconcile_images(app, review, mapping, assets, records)
