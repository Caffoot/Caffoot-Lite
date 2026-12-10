/* Shared feedback for new usernames and changed explicit display names. */
'use strict';
const RESERVED_ACCOUNT_NAMES = new Set([
    'root', 'admin', 'administrator', 'sudo', 'system', 'sysadmin', 'superuser',
    'support', 'security', 'caffoot', 'caffoot-admin', 'caffoot-system'
]);
const RESERVED_ACCOUNT_NAME_MESSAGE = 'This name is reserved. Please choose another.';
function isReservedAccountName(name) {
    return RESERVED_ACCOUNT_NAMES.has(String(name).trim().toLowerCase());
}
