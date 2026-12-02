// Browser regression and evidence for the Stage 6.6 account security journeys.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');
const {openStaffAccount, startStaffLoginForm} = require('./staff-account-workflow.cjs');

const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-stage-6-6-account-security-'));
const port = process.env.CAFFOOT_STAGE_6_6_ACCOUNT_PORT || '8488';
const origin = 'https://127.0.0.1:' + port;
const database = path.join(temporary, 'inventory.sqlite3');
const original = 'Fictional-Original-Password!';
const temporaryPassword = 'Fictional-Temporary-Password!';
const personalPassword = 'Fictional-Personal-Password!';
const screenshots = process.env.CAFFOOT_STAGE_6_6_ACCOUNT_SCREENSHOTS;
let server, browser;

function python(source, ...args) {
  const result = spawnSync('python3', ['-c', source, ...args], {cwd: root, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function authenticator(secret) {
  return python('import sys,time; from backend.mfa import code_at; print(code_at(sys.argv[1], time.time()))', secret);
}

async function captureThemes(page, name, target) {
  for (const [theme, width, height] of [['light', 1440, 960], ['dark', 1440, 960], ['light', 390, 844], ['dark', 390, 844]]) {
    await page.setViewportSize({width, height});
    await page.emulateMedia({colorScheme: theme});
    await page.waitForFunction(dark => document.documentElement.classList.contains('dark') === dark, theme === 'dark');
    await target.scrollIntoViewIfNeeded();
    assert.ok(await target.isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (screenshots) {
      await page.waitForFunction(() => {
        const toast = document.getElementById('toast');
        return !toast || getComputedStyle(toast).opacity === '0';
      });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.screenshot({path: path.join(screenshots, `${name}-${theme}-${width}.png`)});
    }
  }
  await page.setViewportSize({width: 1440, height: 960});
  await page.emulateMedia({colorScheme: 'light'});
}

async function submitCredentials(page, username, password) {
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.getByRole('button', {name: 'Sign In', exact: true}).click();
}

async function fillPasswords(dialog, password, confirmation = password) {
  await dialog.getByLabel('Temporary Password *', {exact: true}).fill(password);
  await dialog.getByLabel('Confirm Temporary Password *', {exact: true}).fill(confirmation);
}

// #516: keep the original browser context through creation, reset and fresh sign-in.
// Retain only response classifications; never print payloads, proofs, cookies or keys.
async function reportedJourney(originalClient, client, ownerSecret) {
  const {page, context} = originalClient;
  const username = 'casey.fictional';
  async function outcome(target, route, action, expected, navigates = false) {
    const pending = target.waitForResponse(response =>
      response.url() === origin + route && response.request().method() === 'POST');
    await action();
    const response = await pending;
    assert.equal(response.status(), expected, route);
    // Chromium may discard response bodies when a successful action navigates.
    const body = navigates ? {} : await response.json();
    const cookie = (await response.allHeaders())['set-cookie'];
    const sessionCookie = !cookie ? 'absent' : /Max-Age=0/i.test(cookie) ? 'cleared' : 'issued';
    assert.equal(sessionCookie, route === '/api/logout' ? 'cleared' : navigates ? 'issued' : 'absent');
    console.log(JSON.stringify({route, http: response.status(), status: body.status,
      error: body.error, code: body.code, sessionCookie}));
    return body;
  }
  async function noSession(target) {
    for (const route of ['/api/session', '/api/inventory/sections'])
      assert.equal((await target.request.get(origin + route)).status(), 401, route);
    assert.equal((await target.cookies()).filter(cookie => cookie.name === 'caffoot_session').length, 0);
  }
  async function cleared(target, secret = '') {
    for (const id of ['password', 'new-password', 'confirm-new-password', 'code'])
      assert.ok(await target.locator('#' + id).inputValue() === '', id + ' must be cleared');
    assert.ok(await target.evaluate(() => pendingCredentials === null && passwordChangeProof === ''));
    assert.equal(await target.locator('#secret').textContent(), '');
    const stored = await target.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
    for (const value of [original, temporaryPassword, personalPassword, secret].filter(Boolean))
      assert.ok(!stored.includes(value), 'Browser storage must not retain authentication material');
    assert.equal(await target.locator('#password').getAttribute('autocomplete'), 'current-password');
    assert.equal(await target.locator('#new-password').getAttribute('autocomplete'), 'new-password');
    assert.equal(await target.locator('#code').getAttribute('autocomplete'), 'one-time-code');
  }
  async function signOut(target) {
    await target.getByRole('button', {name: 'Open My Account'}).click();
    await outcome(target, '/api/logout', () => target.locator('#next-account-signout').click(), 200, true);
    await target.waitForURL('**/setup');
    await target.getByRole('heading', {name: 'Welcome Back'}).waitFor();
    await cleared(target);
  }
  async function mfaSignIn(target, account, password, secret) {
    await submitCredentials(target, account, password);
    await target.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
    assert.ok(await target.locator('#password').inputValue() === '');
    await outcome(target, '/api/login', () => target.locator('#code').fill(authenticator(secret)), 200, true);
    await target.waitForURL('**/inventory');
    await target.locator('#app[aria-busy="false"]').waitFor();
  }
  async function authorised(target) {
    const session = await (await target.request.get(origin + '/api/session')).json();
    assert.equal(session.username, username);
    assert.equal(session.is_admin, false);
    const access = await target.request.get(origin + '/api/inventory/sections');
    assert.equal(access.status(), 200);
    assert.deepEqual((await access.json()).sections.Devices, {read: true, edit: true});
    assert.equal((await target.request.get(origin + '/api/users')).status(), 403);
    const cookie = (await target.cookies()).find(item => item.name === 'caffoot_session');
    assert.ok(cookie && cookie.secure && cookie.httpOnly && cookie.sameSite === 'Strict');
  }

  await page.locator('#sidebar [data-tab="departments"]').click();
  await page.locator('[data-staff-action="department-add"]').click();
  await page.locator('#staff-department-name').fill('IT');
  await page.locator('#staff-department-form [type="submit"]').click();
  await page.locator('#staff-department-form').waitFor({state: 'detached'});
  const form = await startStaffLoginForm(page);
  await form.locator('#preview-firstName').fill('Casey');
  await form.locator('#preview-lastName').fill('Fictional');
  await form.locator('#preview-departmentId').selectOption({label: 'IT'});
  await form.locator('#preview-username').fill(username);
  await form.locator('#preview-password').fill(original);
  await form.locator('#preview-confirmPassword').fill(original);
  await form.locator('[type="submit"]').click();
  await page.getByRole('heading', {name: 'Staff Details'}).waitFor();
  const catalogue = await (await context.request.get(origin + '/api/users')).json();
  const role = catalogue.roles.find(item => item.roleKey === 'it_staff');
  const created = catalogue.users.find(item => item.username === username);
  assert.equal(created.isAdmin, false);
  assert.equal(created.accessDetails.roles.length, 1);
  assert.deepEqual(created.permissions, {});
  await openStaffAccount(page, username, 'roles');
  await page.locator('[data-role-membership="' + role.id + '"]').click();
  const confirm = page.locator('[data-role-command="confirm"]');
  await confirm.click();
  await confirm.waitFor({state: 'detached'});
  await page.locator('[data-action="users-close-editor"]').first().click();
  await signOut(page);
  await noSession(context);

  await outcome(page, '/api/login', () => submitCredentials(page, username, original), 200);
  await page.getByRole('heading', {name: 'Secure Your Account'}).waitFor();
  const initialSecret = await page.locator('#secret').textContent();
  await noSession(context);
  console.log('Initial UI-created IT Staff sign-in reached required MFA enrolment without a credential failure.');
  await page.locator('#back-to-login').click();
  await cleared(page, initialSecret);
  await mfaSignIn(page, 'local-admin', original, ownerSecret);
  await openStaffAccount(page, username, 'controls');
  await page.getByRole('button', {name: 'Reset Password', exact: true}).click();
  const reset = page.getByRole('dialog', {name: 'Reset Password', exact: true});
  await fillPasswords(reset, temporaryPassword);
  await outcome(page, '/api/users/reset-password', () =>
    reset.getByRole('button', {name: 'Reset Password', exact: true}).click(), 200);
  await page.locator('[data-password-reset-result]').getByText(/Password reset for casey\.fictional/).waitFor();
  await page.locator('[data-action="users-close-editor"]').first().click();
  await signOut(page);
  await noSession(context);

  await submitCredentials(page, username, temporaryPassword);
  await page.getByRole('heading', {name: 'Secure Your Account'}).waitFor();
  const secret = await page.locator('#secret').textContent();
  assert.ok(secret === initialSecret, 'Reset must preserve the existing pending enrolment');
  const invalid = python(`
import sys,time
from backend.mfa import code_at,verify_code
now=time.time()
print(next(code_at(sys.argv[1], now-offset) for offset in range(120, 421, 30)
           if not verify_code(sys.argv[1], code_at(sys.argv[1], now-offset), timestamp=now)))
`, secret);
  await page.locator('#code').fill(invalid);
  await outcome(page, '/api/login/mfa/confirm', () => page.locator('#submit').click(), 401);
  await page.locator('#message').getByText('invalid credentials or MFA request', {exact: true}).waitFor();
  await noSession(context);
  await page.locator('#code').fill(authenticator(secret));
  await outcome(page, '/api/login/mfa/confirm', () => page.locator('#submit').click(), 200);
  await page.getByText('MFA enrolled. Sign in again with your password and authenticator code.').waitFor();
  await cleared(page, secret);
  await noSession(context);
  await submitCredentials(page, username, temporaryPassword);
  await page.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
  await outcome(page, '/api/login', () => page.locator('#code').fill(authenticator(secret)), 200);
  await page.getByRole('heading', {name: 'Change Your Password'}).waitFor();
  await noSession(context);
  await page.locator('#new-password').fill(personalPassword);
  await page.locator('#confirm-new-password').fill(personalPassword);
  await outcome(page, '/api/login/change-password', () => page.locator('#submit').click(), 200);
  await page.getByText('Password changed successfully. Sign in again with your new password.').waitFor();
  await cleared(page, secret);
  await noSession(context);

  await outcome(page, '/api/login', () => submitCredentials(page, username, temporaryPassword), 401);
  await page.getByText('Unable to sign in. Please check your credentials or contact your administrator.').waitFor();
  await cleared(page, secret);
  await submitCredentials(page, username, personalPassword);
  await page.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
  await outcome(page, '/api/login', () => page.locator('#code').fill(invalid), 401);
  await page.getByText('Unable to sign in. Please check your credentials or contact your administrator.').waitFor();
  await noSession(context);
  await outcome(page, '/api/login', () => page.locator('#code').fill(authenticator(secret)), 200, true);
  await page.waitForURL('**/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  await authorised(context);
  await page.locator('#sidebar [data-action="tab-devices"]').click();
  await page.getByRole('heading', {name: 'Devices', exact: true}).waitFor();
  await signOut(page);
  await mfaSignIn(page, username, personalPassword, secret);
  await authorised(context);
  const isolated = await client();
  await noSession(isolated.context);
  await isolated.page.goto(origin + '/setup');
  await cleared(isolated.page, secret);
  await mfaSignIn(isolated.page, username, personalPassword, secret);
  await authorised(isolated.context);
  await isolated.context.close();
  console.log('Full #516 journey, expected bad-code/old-password rejection and fresh original/private-context sign-ins passed; no further reset or re-enrolment.');
}

async function run() {
  const secrets = JSON.parse(python(`
import json, sqlite3, sys, time
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at, new_secret
from backend.permissions import create_user
from backend.schema import initialise_database
sys.path.insert(0, 'tests')
from enabled_inventory import enable_inventory_features
with sqlite3.connect(sys.argv[1]) as db:
    db.execute('PRAGMA foreign_keys=ON')
    initialise_database(db)
    enable_inventory_features(db)
    owner, owner_secret = bootstrap_first_admin(db, 'local-admin', sys.argv[2])
    confirm_admin_mfa(db, owner, code_at(owner_secret, time.time()))
    def add(username, first, surname):
        return create_user(db, owner, username, sys.argv[2], dict(firstName=first, lastName=surname, displayName='', email=username+'@example.invalid'))
    add('jamie.taylor', 'Jamie', 'Taylor')
    disabled = add('sam.ellis', 'Sam', 'Ellis')
    it_staff = add('alex.morgan', 'Alex', 'Morgan')
    db.execute('UPDATE accounts SET active=0 WHERE id=?', (disabled,))
    staff_secret = new_secret()
    db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?', (staff_secret, it_staff))
    role = db.execute("SELECT id FROM roles WHERE role_key='it_staff'").fetchone()[0]
    db.execute('INSERT INTO account_roles VALUES(?,?)', (it_staff, role))
print(json.dumps({'owner': owner_secret, 'staff': staff_secret}))
`, database, original));
  if (screenshots) fs.mkdirSync(screenshots, {recursive: true});
  const log = fs.openSync(path.join(temporary, 'server.log'), 'w');
  server = spawn('python3', ['-c', 'from backend import server; import sys; server.PORT=int(sys.argv[1]); server.main()', port], {
    cwd: root, stdio: ['ignore', log, log], env: {
      ...process.env, CAFFOOT_DB_PATH: database, CAFFOOT_PORT: port, CAFFOOT_WEB_ADDRESS: origin,
      CAFFOOT_TLS_DIR: path.join(temporary, 'tls'), CAFFOOT_HOST: '127.0.0.1', CAFFOOT_SERVER_ADDRESS: '127.0.0.1',
    },
  });
  fs.closeSync(log);
  browser = await chromium.launch({headless: true, executablePath: process.env.CAFFOOT_CHROMIUM_PATH});
  const errors = [];
  async function client() {
    const context = await browser.newContext({ignoreHTTPSErrors: true, viewport: {width: 1440, height: 960}, colorScheme: 'light'});
    await context.addInitScript(() => localStorage.setItem('caffoot_theme_preference', 'system'));
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    return {context, page};
  }
  const admin = await client();
  let healthy = false;
  for (let attempt = 0; attempt < 60 && server.exitCode === null; attempt++) {
    try { if ((await admin.context.request.get(origin + '/health', {timeout: 500})).ok()) { healthy = true; break; } }
    catch (_) {}
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  assert.ok(healthy, fs.readFileSync(path.join(temporary, 'server.log'), 'utf8'));
  const login = await admin.context.request.post(origin + '/api/login', {
    headers: {Origin: origin}, data: {username: 'local-admin', password: original, mfa_code: authenticator(secrets.owner)},
  });
  assert.equal(login.status(), 200, await login.text());
  await admin.page.goto(origin + '/inventory#staff');
  await openStaffAccount(admin.page, 'jamie.taylor', 'controls');
  const manage = admin.page.locator('[data-staff-account-modal] [role="dialog"]');
  const reset = manage.getByRole('button', {name: 'Reset Password', exact: true});
  const dialog = admin.page.getByRole('dialog', {name: 'Reset Password', exact: true});
  await captureThemes(admin.page, 'reset-control', reset);
  await reset.click();
  await dialog.waitFor();
  await captureThemes(admin.page, 'reset-password', dialog.getByLabel('Temporary Password *', {exact: true}));
  await fillPasswords(dialog, temporaryPassword, 'Different-Fictional-Password!');
  await dialog.getByRole('button', {name: 'Reset Password', exact: true}).click();
  await dialog.getByRole('alert').getByText('Passwords do not match.').waitFor();
  await dialog.getByRole('button', {name: 'Cancel'}).click();
  await dialog.waitFor({state: 'detached'});
  assert.ok(await reset.evaluate(element => element === document.activeElement));
  await reset.click();
  assert.equal(await dialog.getByLabel('Temporary Password *', {exact: true}).inputValue(), '');
  const staff = await client();
  const previous = await staff.context.request.post(origin + '/api/login', {
    headers: {Origin: origin}, data: {username: 'jamie.taylor', password: original},
  });
  assert.equal(previous.status(), 200);
  await fillPasswords(dialog, temporaryPassword);
  await dialog.getByRole('button', {name: 'Reset Password', exact: true}).click();
  const resetResult = manage.locator('[data-password-reset-result]');
  await resetResult.getByText(/Password reset for jamie\.taylor/).waitFor();
  assert.equal((await staff.context.request.get(origin + '/api/session')).status(), 401);
  await captureThemes(admin.page, 'reset-success', resetResult);

  await staff.page.goto(origin + '/setup');
  await submitCredentials(staff.page, 'jamie.taylor', temporaryPassword);
  const change = staff.page.getByRole('heading', {name: 'Change Your Password'});
  await change.waitFor();
  assert.equal(await staff.page.locator('#password').inputValue(), '');
  assert.equal((await staff.context.request.get(origin + '/api/session')).status(), 401);
  await captureThemes(staff.page, 'change-temporary-password', change);
  await staff.page.locator('#new-password').fill(temporaryPassword);
  await staff.page.locator('#confirm-new-password').fill(temporaryPassword);
  await staff.page.getByRole('button', {name: 'Change Password', exact: true}).click();
  await staff.page.getByText('Choose a password different from your temporary password.').waitFor();
  await staff.page.locator('#new-password').fill(personalPassword);
  await staff.page.locator('#confirm-new-password').fill(personalPassword);
  await staff.page.getByRole('button', {name: 'Change Password', exact: true}).click();
  const changeSuccess = staff.page.getByText('Password changed successfully. Sign in again with your new password.');
  await changeSuccess.waitFor();
  assert.equal((await staff.context.request.get(origin + '/api/session')).status(), 401);
  await captureThemes(staff.page, 'temporary-password-changed', changeSuccess);
  await submitCredentials(staff.page, 'jamie.taylor', personalPassword);
  await staff.page.waitForURL('**/account');
  await staff.page.locator('#app[aria-busy="false"]').waitFor();

  await openStaffAccount(admin.page, 'alex.morgan', 'controls');
  const makeAdmin = manage.getByRole('button', {name: 'Make admin', exact: true});
  assert.ok(await makeAdmin.isDisabled());
  const eligibility = manage.locator('.administrator-eligibility');
  assert.match(await eligibility.innerText(), /Authenticator\s+Enrolled/);
  assert.match(await eligibility.innerText(), /Email Address\s+Not Verified/);
  await captureThemes(admin.page, 'administrator-eligibility', eligibility);
  // Seed the verified fixture state; email-code confirmation is exercised by the HTTP tests.
  python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE account_profiles SET email_verified=1 WHERE account_id=(SELECT id FROM accounts WHERE username='alex.morgan')")
`, database);
  await openStaffAccount(admin.page, 'alex.morgan', 'controls');
  assert.ok(await makeAdmin.isEnabled());
  await captureThemes(admin.page, 'administrator-eligible', eligibility);
  await reset.click();
  await fillPasswords(dialog, temporaryPassword);
  await dialog.getByRole('button', {name: 'Reset Password', exact: true}).click();
  await resetResult.getByText(/Password reset for alex\.morgan/).waitFor();
  assert.ok(await makeAdmin.isDisabled());
  await manage.getByText('The user must change their temporary password before becoming an administrator.').waitFor();
  const it = await client();
  await it.page.goto(origin + '/setup');
  await submitCredentials(it.page, 'alex.morgan', temporaryPassword);
  await it.page.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
  assert.ok(await it.page.getByRole('heading', {name: 'Change Your Password'}).isHidden());
  await it.page.locator('#code').fill(authenticator(secrets.staff));
  await it.page.getByRole('heading', {name: 'Change Your Password'}).waitFor();
  assert.equal((await it.context.request.get(origin + '/api/session')).status(), 401);
  await it.page.locator('#new-password').fill(personalPassword);
  await it.page.locator('#confirm-new-password').fill(personalPassword);
  await it.page.getByRole('button', {name: 'Change Password', exact: true}).click();
  await it.page.getByText('Password changed successfully. Sign in again with your new password.').waitFor();
  await openStaffAccount(admin.page, 'alex.morgan', 'controls');
  assert.ok(await makeAdmin.isEnabled());
  await makeAdmin.click();
  await manage.getByRole('button', {name: 'Remove admin', exact: true}).waitFor();
  assert.ok(await reset.isDisabled());

  await openStaffAccount(admin.page, 'sam.ellis', 'controls');
  await reset.click();
  await dialog.getByText('This account will remain disabled.', {exact: false}).waitFor();
  await fillPasswords(dialog, temporaryPassword);
  await dialog.getByRole('button', {name: 'Reset Password', exact: true}).click();
  await resetResult.getByText(/Account remains disabled/).waitFor();
  await openStaffAccount(admin.page, 'local-admin', 'controls');
  assert.ok(await reset.isDisabled());
  await admin.page.locator('[data-account-tab="personal"]').click();
  await captureThemes(admin.page, 'existing-administrator-warning', manage.locator('.administrator-email-warning'));
  await manage.getByRole('button', {name: 'Done', exact: true}).click();
  await admin.page.getByRole('button', {name: 'Open My Account'}).click();
  const warning = admin.page.locator('#account-administrator-email-warning');
  await warning.waitFor();
  await captureThemes(admin.page, 'my-account-administrator-warning', warning);
  assert.ok((await (await admin.context.request.get(origin + '/api/session')).json()).is_admin);
  await reportedJourney(admin, client, secrets.owner);
  assert.deepEqual(errors, []);
  console.log(`Assisted password reset, mandatory change and administrator eligibility passed over HTTPS (Chromium ${browser.version()}).`);
}

run().catch(error => {
  const log = path.join(temporary, 'server.log');
  console.error(error, fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').slice(-45).join('\n') : '');
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
  if (server) server.kill();
  fs.rmSync(temporary, {recursive: true, force: true});
});
