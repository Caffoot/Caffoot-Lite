"""Select existing application test groups for manual and release checks."""

import os
import sys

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


def native_test_files(groups):
    return [NATIVE_TEST_FILES[group] for group in groups if group in NATIVE_TEST_FILES]


if __name__ == '__main__':
    if sys.argv[1:] not in (['backend'], ['browser']):
        raise SystemExit('Select backend or browser.')
    try:
        groups = select_test_groups(os.environ['SECTIONS'],
                                    release_verification=os.environ['RELEASE_VERIFICATION'] == 'true',
                                    backend=sys.argv[1] == 'backend')
    except ValueError as error:
        raise SystemExit(str(error))
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
        print('groups=' + ' '.join(groups), file=output)
        print('native_files=' + ' '.join(native_test_files(groups)), file=output)
    print('Application test groups: ' + ', '.join(groups))
