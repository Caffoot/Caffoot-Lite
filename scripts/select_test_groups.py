"""Select existing application test groups for development and release checks."""

import json
import os
import re
import sys
from pathlib import Path

APPLICATION_GROUPS = (
    'audit', 'authentication', 'dashboard', 'departments', 'devices',
    'import-and-recovery', 'ipam', 'racks', 'service-desk', 'settings',
    'staff', 'stock', 'suppliers', 'users-and-permissions',
)

# Only these existing feature tests have a native-browser entry point.
NATIVE_TEST_FILES = {
    'dashboard': 'dashboard/dashboard-tests.cjs',
    'devices': 'devices/devices-tests.cjs',
    'ipam': 'ipam/ipam-tests.cjs',
    'racks': 'racks/rack-tests.cjs',
    'settings': 'settings/settings-tests.cjs',
    'users-and-permissions': 'users-and-permissions/users-and-permissions-tests.cjs',
}


def select_test_groups(sections, *, release_verification=False, backend=False):
    # Dashboard has browser tests only.
    allowed = tuple(group for group in APPLICATION_GROUPS if group != 'dashboard') + ('release',) if backend else APPLICATION_GROUPS
    if release_verification:
        return list(allowed)
    selected = [value.strip() for value in sections.split(',')]
    if any(not value or value not in allowed for value in selected):
        raise ValueError('Select one or more comma-separated application test groups: ' + ', '.join(allowed))
    return list(dict.fromkeys(selected))


def requested_sections(message, *, backend=False):
    prefix = 'Backend-Tests:' if backend else 'Browser-Tests:'
    requests = [line[len(prefix):].strip() for line in message.splitlines()
                if line.startswith(prefix)]
    if len(requests) != 1:
        raise ValueError('Provide exactly one ' + prefix + ' line in the commit message.')
    return requests[0]


def native_test_files(groups):
    return [NATIVE_TEST_FILES[group] for group in groups if group in NATIVE_TEST_FILES]


def browser_matrix(groups, tests=Path(__file__).resolve().parents[1] / 'tests'):
    """Give each Chromium job a non-empty list of files to run in order."""
    shards = {}
    for group in groups:
        files = sorted(path.relative_to(tests).as_posix() for path in (tests / group).glob('*.cjs'))
        if not files or any(not re.fullmatch(r'[a-z0-9-]+/[a-z0-9-]+\.cjs', name)
                            or not (tests / name).is_file() for name in files):
            raise ValueError(f'Check browser test files for {group}.')
        if group in NATIVE_TEST_FILES and NATIVE_TEST_FILES[group] not in files:
            raise ValueError(f'Missing native browser test for {group}.')
        if group == 'devices':
            main = NATIVE_TEST_FILES[group]
            files.remove(main)
            if not files:
                raise ValueError('No other Devices tests found.')
            shards[group] = main
            shards['devices-other'] = ' '.join(files)
        else:
            shards[group] = ' '.join(files)
    if not shards:
        raise ValueError('No Chromium jobs selected.')
    return {'include': [{'shard': name, 'files': files} for name, files in shards.items()]}


if __name__ == '__main__':
    if sys.argv[1:] not in (['backend'], ['browser']):
        raise SystemExit('Select backend or browser.')
    try:
        backend = sys.argv[1] == 'backend'
        sections = os.environ['SECTIONS']
        if os.environ.get('GITHUB_EVENT_NAME') == 'push':
            sections = requested_sections(os.environ['TEST_REQUEST'], backend=backend)
        groups = select_test_groups(sections,
                                    release_verification=os.environ['RELEASE_VERIFICATION'] == 'true',
                                    backend=backend)
        if not backend:
            matrix = browser_matrix(groups)
    except ValueError as error:
        raise SystemExit(str(error))
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
        if not backend:
            print('matrix=' + json.dumps(matrix), file=output)
        print('groups=' + ' '.join(groups), file=output)
        native = ' '.join(native_test_files(groups))
        # Distinguish groups without native checks from a missing job output.
        print('native_files=' + (native if backend or native else 'none'), file=output)
    print('Application test groups: ' + ', '.join(groups))
