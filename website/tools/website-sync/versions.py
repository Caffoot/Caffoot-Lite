"""Version information and approved screenshot checksums."""

VERSIONS = ('2.2', '2.2.1')
CANDIDATE_SOURCE = '7a9d2f269276bb93c1eaf1a0a87ee8ba22e8e3a6'
PUBLISHED_221_TAG = 'b4eca7245ed958d8b59d42ad5efdddee8a18c4dc'


def guide_prefix(version):
    if version not in VERSIONS:
        raise ValueError('Unsupported website version')
    return f'docs/how-tos/features-and-instructions/v{version}/'


def documentation_root(version):
    guide_prefix(version)
    return f'/documentation/v{version}/'


def guide_count(version):
    guide_prefix(version)
    return 29 if version == '2.2.1' else 27


def page_count(version, privacy=False):
    # Candidate includes all 28 historical v2.2 guide destinations as well.
    return 70 + int(privacy) if version == '2.2.1' else 40 + int(privacy)


def notice(version):
    guide_prefix(version)
    return f'Unreleased v{version} — private offline preview. Not available for production installation.'


# Exact accepted originals plus a digest of each complete source metadata record,
# including alt text, caption, raster, theme and approval. Product copy remains
# authoritative in the frozen application, rather than duplicated here.
CANDIDATE_IMAGES = {
    guide_prefix('2.2.1') + 'screenshots/personal-details.png': {
        'originalSha256': '8716ad2e8d4dca66cfb7509cd347c68af343f8c88573a00a4bf9a49145568d11',
        'metadataSha256': 'ac7cd2a658c2c249a07e0ff093ffb6841af627f849d6e473cab429a3e8d38d01',
    },
    guide_prefix('2.2.1') + 'screenshots/unsaved-personal-details.png': {
        'originalSha256': '90c7bc8fdd3bde6d151bd8616a85d1439921736d5e52b76f4b9c146e2000ab28',
        'metadataSha256': '8cdf9e27059811fff38531395db313c122172b9d0f6ae2f8e5283de156d16e94',
    },
    guide_prefix('2.2.1') + 'screenshots/sign-in-restricted-candidate.png': {
        'originalSha256': 'bb3484d26fe7cbb2a8689cf375eb76192034b215f49216b3d27f4d35b4d961fd',
        'metadataSha256': '471f78451d5d5ce0b380af47fd435c74c1affa5c963e68f3285ac491d645bd22',
    },
    guide_prefix('2.2.1') + 'screenshots/rack-confirmation-candidate.png': {
        'originalSha256': '9281e8cbb803a97fd2f32d7d619f03157b076b66dcd99eb51d6c93dd96084422',
        'metadataSha256': 'd0827b3ac5f9fc2ac712dcac31b2335ebe23afc0869de86372405ff8f48c9274',
    },
    guide_prefix('2.2.1') + 'screenshots/rack-rails-candidate.png': {
        'originalSha256': 'b5bbc5a699b4414d54a774479ac0b042fba3cbdf88567c691f3922e29d80d4ee',
        'metadataSha256': '08b7323dd5505eaa12b24e4f09f47f66aa71d8ae09d27e7b9ec19a049f047342',
    },
}
CANDIDATE_PROVENANCE_SHA256 = 'e6bcfb0c17e660079cfcbd625926c1b6c8c725a9c87b08f82d746bc1b455541c'
