// Account security and recovery using isolated databases.
async function verifyRecovery(){
// Exercise account recovery against the actual HTTPS application and a local mail sink.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync, spawn} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname,'..','..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-recovery-'));
const origin = 'https://127.0.0.1:8443';
const db = path.join(tmp, 'inventory.sqlite3');
const mail = path.join(tmp, 'mail-code');
const log = path.join(tmp, 'server.log');
const username = 'recovery-owner';
const original = 'Fictional-Original-Password!';
const changed = 'Fictional-Changed-Password!';
const recovered = 'Fictional-Recovered-Password!';
const mismatch = 'Fictional-Confirmation-Mismatch!';
let browser, server;

function python(code, args) {
  return execFileSync('python3', ['-c', code, ...args], {cwd: root, encoding: 'utf8'}).trim();
}
function authenticator(secret) {
  return python('import sys,time; from backend.mfa import code_at; print(code_at(sys.argv[1],time.time()))', [secret]);
}
function api(request, endpoint, data) {
  return request.post(origin + endpoint, {headers: {Origin: origin}, data});
}
async function postFromPage(page, endpoint, submit, status) {
  const response = page.waitForResponse(r => r.url() === origin + endpoint && r.request().method() === 'POST');
  await submit();
  const result = await response;
  assert.equal(result.status(), status);
  return result;
}

async function main() {
  const fd = fs.openSync(log, 'w');
  server = spawn('python3', ['tests/fixtures/recovery_browser.py', mail, '8443'], {
    cwd: root, stdio: ['ignore', fd, fd], env: {
      ...process.env, PYTHONPATH: root, CAFFOOT_DB_PATH: db, CAFFOOT_TLS_DIR: path.join(tmp, 'tls'),
      CAFFOOT_WEB_ADDRESS: origin, CAFFOOT_PORT: '8443', CAFFOOT_HOST: '127.0.0.1',
      CAFFOOT_SERVER_ADDRESS: '127.0.0.1',
    },
  });
  fs.closeSync(fd);
  browser = await chromium.launch({executablePath: process.env.CAFFOOT_CHROMIUM_PATH || undefined});
  const context = await browser.newContext({ignoreHTTPSErrors: true, viewport: {width: 1440, height: 950}});
  for (let attempt = 0; attempt < 60; attempt++) {
    if (await context.request.get(origin + '/health').then(r => r.ok()).catch(() => false)) break;
    if (server.exitCode !== null || attempt === 59) throw new Error(fs.readFileSync(log, 'utf8'));
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const page = await context.newPage();
  const requests = [], errors = [];
  page.on('request', request => {
    if (request.method() === 'POST') requests.push(new URL(request.url()).pathname);
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/setup');
  await page.locator('#get-started').click();
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(original);
  await page.locator('#confirm-password').fill(mismatch);
  await page.locator('#submit').click();
  await page.locator('#message').filter({hasText: 'The passwords do not match.'}).waitFor();
  assert.ok(!requests.includes('/api/setup'));
  await page.locator('#confirm-password').fill(original);
  await postFromPage(page, '/api/setup', () => page.locator('#submit').click(), 200);
  await page.locator('#enrolment:not([hidden])').waitFor();
  const secret = await page.locator('#secret').textContent();
  await page.locator('#code').fill(authenticator(secret));
  await page.locator('#submit').click();
  await page.locator('#setup-complete:not([hidden])').waitFor();
  assert.equal(await page.locator('#confirm-password').inputValue(), '');
  console.log('First administrator rejects mismatch and accepts matching confirmation with MFA.');

  const login = (password, request = context.request) => api(request, '/api/login', {username, password, mfa_code: authenticator(secret)});
  assert.equal((await login(original)).status(), 200);
  await page.goto(origin + '/inventory');
  await page.locator('#app[aria-busy="false"] .header-account').click();
  const profile = page.locator('#personal-details-form');
  await profile.getByLabel('Email Address').fill('recovery@example.org');
  await postFromPage(page, '/api/account/profile', () => profile.getByRole('button', {name: 'Save Personal Details'}).click(), 200);
  await page.locator('#toast').filter({hasText: 'Personal details saved.'}).waitFor();
  await page.locator('[data-action="select-account-section"][data-section="security"]').first().click();

  const accountForm = page.locator('#next-account-password-form');
  const change = page.locator('button[form="next-account-password-form"]');
  assert.equal(await accountForm.locator('button[type="submit"]').count(), 0);
  await accountForm.locator('[name="currentPassword"]').fill(original);
  await accountForm.locator('[name="newPassword"]').fill(changed);
  await accountForm.locator('[name="confirmPassword"]').fill(mismatch);
  await change.click();
  await page.locator('#toast').filter({hasText: 'The new passwords do not match.'}).waitFor();
  assert.ok(!requests.includes('/api/account/password'));
  const secondSession = await browser.newContext({ignoreHTTPSErrors: true});
  assert.equal((await login(original, secondSession.request)).status(), 200);

  await accountForm.locator('[name="confirmPassword"]').fill(changed);
  await accountForm.locator('[name="currentPassword"]').fill(mismatch);
  await postFromPage(page, '/api/account/password', () => change.click(), 400);
  await page.locator('#toast').filter({hasText: 'Current password is incorrect'}).waitFor();
  assert.equal((await context.request.get(origin + '/api/session')).status(), 200);
  assert.equal((await login(changed, secondSession.request)).status(), 401);
  assert.equal((await login(original, secondSession.request)).status(), 200);

  await accountForm.locator('[name="currentPassword"]').fill(original);
  const update = await postFromPage(page, '/api/account/password', () => change.click(), 200);
  assert.deepEqual(update.request().postDataJSON(), {currentPassword: original, newPassword: changed});
  await page.waitForURL('**/setup');
  assert.equal((await context.request.get(origin + '/api/session')).status(), 401);
  assert.equal((await secondSession.request.get(origin + '/api/session')).status(), 401);
  await secondSession.close();
  assert.equal((await login(original)).status(), 401);
  assert.equal((await login(changed)).status(), 200);
  console.log('My Account saves personal details, blocks mismatches, rejects wrong current passwords and revokes the session on change.');

  const session = await (await context.request.get(origin + '/api/session')).json();
  const options = {headers: {Origin: origin, 'X-CSRF-Token': session.csrf_token}};
  await checkOptionalMfa(options);
  const verification = await context.request.post(origin + '/api/account/email/request', {
    ...options, data: {password: changed},
  });
  assert.equal(verification.status(), 200);
  assert.equal((await context.request.post(origin + '/api/account/email/confirm', {
    ...options, data: {password: changed, challengeId: (await verification.json()).challengeId, token: fs.readFileSync(mail, 'utf8')},
  })).status(), 200);

  const guest = await browser.newContext({ignoreHTTPSErrors: true});
  const recovery = await guest.newPage();
  recovery.on('pageerror', error => errors.push(error.message));
  const confirms = [];
  recovery.on('request', request => {
    if (request.url() === origin + '/api/recovery/confirm') confirms.push(request);
  });
  const form = recovery.locator('#recovery-confirm-form');
  const password = form.getByLabel('New Password', {exact: true});
  const confirmation = form.getByLabel('Confirm New Password', {exact: true});
  const token = form.getByLabel('Recovery Code (8 Digits)');
  const mfa = form.getByLabel('Authenticator Code (If Enrolled)');
  const recover = form.getByRole('button', {name: 'Reset Password', exact: true});
  const feedback = recovery.locator('#recovery-message');
  const requestForm = recovery.locator('#recovery-request-form');
  const summary = recovery.getByText('Forgot Password?', {exact: true});
  async function requestCode() {
    await requestForm.getByLabel('Username').fill(username);
    const response = await postFromPage(recovery, '/api/recovery/request',
      () => requestForm.getByRole('button').click(), 200);
    await form.waitFor();
    const {challengeId, message} = await response.json();
    assert.equal(message, 'If recovery is available, instructions will be emailed. Otherwise, contact your Caffoot Lite administrator.');
    assert.equal(await feedback.textContent(), message);
    assert.equal(await feedback.evaluate(el => el.classList.contains('status')), false);
    return challengeId;
  }
  async function cleared() {
    assert.equal(await password.inputValue(), '');
    assert.equal(await confirmation.inputValue(), '');
  }
  async function fillPasswords() {
    await password.fill(recovered);
    await confirmation.fill(recovered);
  }

  const loginForm = recovery.locator('#form');
  const recoveryUsername = requestForm.getByLabel('Username');
  const requestButton = requestForm.getByRole('button', {name: 'Request Recovery Code'});
  const back = recovery.getByRole('button', {name: 'Back To Sign In'});
  async function checkLayout(step) {
    assert.ok(await loginForm.isHidden());
    assert.ok(await summary.isHidden());
    assert.ok(await back.isVisible());
    assert.equal(await requestForm.isVisible(), step === 'request');
    assert.equal(await form.isVisible(), step === 'reset');
    assert.equal(await recovery.locator('#recovery-resend').isVisible(), step === 'reset');
    await recovery.getByRole('heading', {name: step === 'request' ? 'Request a Recovery Code' : 'Reset Your Password'}).waitFor();

    for (const [width, height, name] of [[1440, 950, 'desktop'], [390, 844, 'mobile']]) {
      await recovery.setViewportSize({width, height});
      for (const theme of ['light', 'dark']) {
        await recovery.evaluate(theme => {
          localStorage.setItem('caffoot_theme_preference', theme);
          applySignInTheme();
        }, theme);
        assert.equal(await recovery.locator('html').evaluate(el => el.classList.contains('dark')), theme === 'dark');
        assert.ok(await recovery.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.ok(await loginForm.isHidden());
        if (step === 'reset') {
          const first = await password.boundingBox();
          const second = await confirmation.boundingBox();
          assert.ok(name === 'desktop' ? first.y === second.y && first.x < second.x : first.y < second.y);
        }
      }
    }
    await recovery.evaluate(() => {
      localStorage.setItem('caffoot_theme_preference', 'light');
      applySignInTheme();
    });
  }

  await recovery.goto(origin + '/setup');
  await loginForm.waitFor();
  assert.equal(await recovery.locator('.brand-content > p').last().textContent(), 'A beautifully straightforward home for the devices, networks and racks that matter. Self-hosted, secure and entirely yours.');
  await summary.focus();
  await recovery.keyboard.press('Enter');
  await recovery.waitForFunction(() => document.querySelector('#recovery-request-form input') === document.activeElement);
  await checkLayout('request');
  await recoveryUsername.press('Tab');
  assert.equal(await requestButton.evaluate(el => el === document.activeElement), true);
  await requestButton.press('Tab');
  assert.equal(await back.evaluate(el => el === document.activeElement), true);
  const challengeId = await requestCode();
  assert.equal(await token.evaluate(el => el === document.activeElement), true);
  assert.equal(await feedback.getAttribute('role'), 'status');
  assert.equal(await confirmation.getAttribute('aria-describedby'), 'recovery-message');
  assert.equal(await password.getAttribute('autocomplete'), 'new-password');
  assert.equal(await confirmation.getAttribute('autocomplete'), 'new-password');
  await checkLayout('reset');
  await token.fill(fs.readFileSync(mail, 'utf8'));
  await token.press('Tab');
  assert.equal(await password.evaluate(el => el === document.activeElement), true);
  await password.press('Tab');
  assert.equal(await confirmation.evaluate(el => el === document.activeElement), true);
  await confirmation.press('Tab');
  assert.equal(await mfa.evaluate(el => el === document.activeElement), true);
  await expectRequired(password);
  await password.fill(recovered);
  await expectRequired(confirmation);
  await confirmation.fill(recovered + ' ');
  await recover.press('Enter');
  await feedback.filter({hasText: 'The new passwords do not match.'}).waitFor();
  assert.equal(await confirmation.evaluate(el => el === document.activeElement), true);
  await confirmation.fill(mismatch);
  await recover.press('Enter');
  assert.equal(confirms.length, 0);
  assert.equal((await login(changed)).status(), 200);
  console.log('Recovery blocks empty and unequal fields and supports keyboard order and focus on desktop/mobile.');

  await fillPasswords();
  const code = await token.inputValue();
  await token.fill(code === '00000000' ? '11111111' : '00000000');
  await mfa.fill(authenticator(secret));
  await postFromPage(recovery, '/api/recovery/confirm', () => recover.press('Enter'), 400);
  await token.fill(code);
  await mfa.fill('');
  await postFromPage(recovery, '/api/recovery/confirm', () => recover.press('Enter'), 400);
  await feedback.filter({hasText: 'Invalid or expired confirmation'}).waitFor();
  assert.equal(await feedback.textContent(), 'Invalid or expired confirmation');
  // Check rejected feedback with cleared proof and password inputs.
  {
    await token.fill('');
    await password.fill('');
    await confirmation.fill('');
    await mfa.fill('');
  }
  for (const [width, height, viewport] of [[1440, 950, 'desktop'], [390, 844, 'mobile']]) {
    await recovery.setViewportSize({width, height});
    for (const theme of ['light', 'dark']) {
      await recovery.evaluate(theme => {
        localStorage.setItem('caffoot_theme_preference', theme);
        applySignInTheme();
      }, theme);
      const style = await feedback.evaluate(el => {
        const css = getComputedStyle(el), indicator = getComputedStyle(el, '::before');
        return {error: el.classList.contains('status'), color: css.color, background: css.backgroundColor,
          indicator: indicator.content, border: indicator.borderTopWidth, fits: document.documentElement.scrollWidth <= innerWidth};
      });
      assert.equal(style.error, true);
      assert.equal(style.color, theme === 'dark' ? 'rgb(254, 205, 211)' : 'rgb(165, 38, 38)');
      assert.equal(style.background, theme === 'dark' ? 'rgb(76, 45, 58)' : 'rgb(252, 236, 233)');
      assert.match(style.indicator, /!/);
      assert.equal(style.border, '1px');
      assert.equal(style.fits, true);
      {
        assert.deepEqual(await Promise.all([token, password, confirmation, mfa].map(field => field.inputValue())), ['', '', '', '']);
      }
    }
  }
  {
    await token.fill(code);
    await fillPasswords();
  }
  await recovery.setViewportSize({width: 1440, height: 950});
  await recovery.evaluate(() => { localStorage.setItem('caffoot_theme_preference', 'light'); applySignInTheme(); });
  assert.equal((await login(changed)).status(), 200);
  const mfaCode = authenticator(secret);
  await mfa.fill(mfaCode);
  const result = await postFromPage(recovery, '/api/recovery/confirm', () => recover.press('Enter'), 200);
  const payload = result.request().postDataJSON();
  assert.deepEqual(payload, {password: recovered, token: code, mfa_code: mfaCode, challengeId});
  assert.match(payload.mfa_code, /^[0-9]{6}$/);
  assert.deepEqual(await result.json(), {status: 'Password updated; sign in with your authenticator if required'});
  await form.waitFor({state: 'hidden'});
  await cleared();
  assert.equal(await feedback.evaluate(el => el.classList.contains('status')), false);
  assert.equal((await context.request.get(origin + '/api/session')).status(), 401);
  assert.equal((await login(changed)).status(), 401);
  assert.equal((await api(guest.request, '/api/login', {username, password: recovered})).status(), 401);
  assert.equal((await login(recovered)).status(), 200);
  assert.equal((await api(guest.request, '/api/recovery/confirm', payload)).status(), 400);
  console.log('Real recovery rejects bad proof and missing MFA, then succeeds, clears fields, revokes sessions and consumes proof.');

  // Use a separate fictional username to exercise cleanup without exhausting the owner's request limit.
  await recovery.getByRole('button', {name: 'Back To Sign In'}).click();
  await summary.click();
  async function openReset() {
    await requestForm.getByLabel('Username').fill('cleanup-example');
    await requestForm.getByRole('button').click();
    await form.waitFor();
    await fillPasswords();
  }
  await openReset();
  await recovery.getByRole('button', {name: 'Request Another Code'}).click();
  await form.waitFor({state: 'hidden'});
  await cleared();
  await openReset();
  await recovery.getByRole('button', {name: 'Back To Sign In'}).click();
  await cleared();
  assert.equal(await recovery.locator('#username').evaluate(el => el === document.activeElement), true);
  assert.ok(await loginForm.isVisible());
  await summary.click();
  await openReset();
  await recovery.locator('#password-recovery').evaluate(el => { el.open = false; });
  await recovery.locator('#recovery-confirm-form[hidden]').waitFor({state: 'attached'});
  await cleared();
  assert.ok(await loginForm.isVisible());
  await summary.click();
  await requestForm.getByLabel('Username').fill('navigation-example');
  await requestForm.getByRole('button').click();
  await form.waitFor();
  await fillPasswords();
  await recovery.evaluate(() => window.addEventListener('pagehide', () => {
    const fields = document.querySelector('#recovery-confirm-form').elements;
    sessionStorage.setItem('recoveryClearedOnPagehide', String(!fields.password.value && !fields.confirmPassword.value));
  }, {once: true}));
  await recovery.reload();
  assert.equal(await recovery.evaluate(() => sessionStorage.getItem('recoveryClearedOnPagehide')), 'true');
  await cleared();

  await recovery.locator('#username').fill(username);
  await recovery.locator('#password').fill(recovered);
  await recovery.locator('#submit').click();
  const loginCode = recovery.locator('#code');
  await loginCode.waitFor();
  await summary.click();
  assert.ok(await loginForm.isHidden());
  await back.click();
  assert.equal(await loginCode.evaluate(el => el === document.activeElement), true);
  await recovery.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
  await loginCode.fill(authenticator(secret));
  await recovery.waitForURL('**/inventory');
  console.log('Back restores the original sign-in and MFA challenge, and browser sign-in with MFA succeeds.');

  for (const request of confirms) {
    assert.deepEqual(Object.keys(request.postDataJSON()).sort(), ['challengeId', 'mfa_code', 'password', 'token']);
  }
  const dump = python('import sqlite3,sys; print("\\n".join(sqlite3.connect(sys.argv[1]).iterdump()))', [db]);
  for (const value of [original, changed, recovered, mismatch]) {
    assert.ok(!dump.includes(value));
    assert.ok(!fs.readFileSync(log, 'utf8').includes(value));
  }
  assert.deepEqual(errors, []);
  console.log('Resend, Back, collapse and reload clear both fields; payloads, database/audit and server logs checked.');
  console.log('Chromium ' + browser.version());

  async function checkOptionalMfa(options) {
    const staff = {username: 'mfa-example', password: 'Fictional-Optional-MFA!'};
    assert.equal((await context.request.post(origin + '/api/users/create', {...options, data: staff})).status(), 200);
    const staffContext = await browser.newContext({ignoreHTTPSErrors: true});
    const staffPage = await staffContext.newPage();
    staffPage.on('pageerror', error => errors.push(error.message));
    const openSecurity = async () => {
      await staffPage.goto(origin + '/account');
      await staffPage.locator('.account-screen .subnav [data-section="security"]').click();
    };
    assert.equal((await api(staffContext.request, '/api/login', staff)).status(), 200);
    await openSecurity();
    const start = staffPage.locator('#next-account-mfa-start');
    await start.locator('[name="password"]').fill(staff.password);
    const enrolment = await postFromPage(staffPage, '/api/account/mfa/start', () => start.getByRole('button').click(), 200);
    const {mfaSecret} = await enrolment.json();
    const confirm = staffPage.locator('#next-account-mfa-confirm');
    await confirm.locator('[name="code"]').fill(authenticator(mfaSecret));
    await postFromPage(staffPage, '/api/account/mfa/confirm', () => confirm.getByRole('button').click(), 200);
    await staffPage.waitForURL('**/setup');
    assert.equal((await staffContext.request.get(origin + '/api/session')).status(), 401);
    assert.equal((await api(staffContext.request, '/api/login', {...staff, mfa_code: authenticator(mfaSecret)})).status(), 200);
    await openSecurity();
    await staffPage.locator('.optional-mfa-removal summary').click();
    const remove = staffPage.locator('#account-mfa-removal-form');
    await remove.locator('[name="password"]').fill(staff.password);
    await remove.locator('[name="code"]').fill(authenticator(mfaSecret));
    await postFromPage(staffPage, '/api/account/mfa/remove', () => remove.getByRole('button').click(), 200);
    await staffPage.waitForURL('**/setup#mfa-removed');
    assert.equal((await staffContext.request.get(origin + '/api/session')).status(), 401);
    await staffContext.close();
    console.log('My Account starts, confirms and removes optional MFA through the shared submit handler.');
  }

  async function expectRequired(field) {
    await recover.press('Enter');
    assert.equal(await field.evaluate(el => el.validity.valueMissing && !!el.validationMessage && el === document.activeElement), true);
    assert.equal(confirms.length, 0);
  }
}

await main().finally(async () => {
  await browser?.close();
  if (server && server.exitCode === null) {
    await new Promise(resolve => {
      server.once('exit', resolve);
      server.kill();
    });
  }
  fs.rmSync(tmp, {recursive: true, force: true});
});
}

async function verifyAccountSecurity(){
// Browser regression and evidence for the Stage 6.6 account security journeys.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');
const {openStaffAccount, startStaffLoginForm} = require('../fixtures/staff-account.cjs');

const root = path.resolve(__dirname,'..','..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-stage-6-6-account-security-'));
const port = process.env.CAFFOOT_STAGE_6_6_ACCOUNT_PORT || '8488';
const origin = 'https://127.0.0.1:' + port;
const database = path.join(temporary, 'inventory.sqlite3');
const original = 'Fictional-Original-Password!';
const temporaryPassword = 'Fictional-Temporary-Password!';
const personalPassword = 'Fictional-Personal-Password!';
let server, browser;

function python(source, ...args) {
  const result = spawnSync('python3', ['-c', source, ...args], {cwd: root, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function authenticator(secret) {
  return python('import sys,time; from backend.mfa import code_at; print(code_at(sys.argv[1], time.time()))', secret);
}

async function checkThemes(page, target) {
  for (const [theme, width, height] of [['light', 1440, 960], ['dark', 1440, 960], ['light', 390, 844], ['dark', 390, 844]]) {
    await page.setViewportSize({width, height});
    await page.emulateMedia({colorScheme: theme});
    await page.waitForFunction(dark => document.documentElement.classList.contains('dark') === dark, theme === 'dark');
    await target.scrollIntoViewIfNeeded();
    assert.ok(await target.isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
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
  await checkThemes(admin.page, reset);
  await reset.click();
  await dialog.waitFor();
  await checkThemes(admin.page, dialog.getByLabel('Temporary Password *', {exact: true}));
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
  await checkThemes(admin.page, resetResult);

  await staff.page.goto(origin + '/setup');
  await submitCredentials(staff.page, 'jamie.taylor', temporaryPassword);
  const change = staff.page.getByRole('heading', {name: 'Change Your Password'});
  await change.waitFor();
  assert.equal(await staff.page.locator('#password').inputValue(), '');
  assert.equal((await staff.context.request.get(origin + '/api/session')).status(), 401);
  await checkThemes(staff.page, change);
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
  await checkThemes(staff.page, changeSuccess);
  await submitCredentials(staff.page, 'jamie.taylor', personalPassword);
  await staff.page.waitForURL('**/account');
  await staff.page.locator('#app[aria-busy="false"]').waitFor();

  await openStaffAccount(admin.page, 'alex.morgan', 'controls');
  const makeAdmin = manage.getByRole('button', {name: 'Make admin', exact: true});
  assert.ok(await makeAdmin.isDisabled());
  const eligibility = manage.locator('.administrator-eligibility');
  assert.match(await eligibility.innerText(), /Authenticator\s+Enrolled/);
  assert.match(await eligibility.innerText(), /Email Address\s+Not Verified/);
  await checkThemes(admin.page, eligibility);
  // Seed the verified fixture state; email-code confirmation is exercised by the HTTP tests.
  python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("UPDATE account_profiles SET email_verified=1 WHERE account_id=(SELECT id FROM accounts WHERE username='alex.morgan')")
`, database);
  await openStaffAccount(admin.page, 'alex.morgan', 'controls');
  assert.ok(await makeAdmin.isEnabled());
  await checkThemes(admin.page, eligibility);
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
  await checkThemes(admin.page, manage.locator('.administrator-email-warning'));
  await manage.getByRole('button', {name: 'Done', exact: true}).click();
  await admin.page.getByRole('button', {name: 'Open My Account'}).click();
  const warning = admin.page.locator('#account-administrator-email-warning');
  await warning.waitFor();
  await checkThemes(admin.page, warning);
  assert.ok((await (await admin.context.request.get(origin + '/api/session')).json()).is_admin);
  await reportedJourney(admin, client, secrets.owner);
  assert.deepEqual(errors, []);
  console.log(`Assisted password reset, mandatory change and administrator eligibility passed over HTTPS (Chromium ${browser.version()}).`);
}

await run().catch(error => {
  const log = path.join(temporary, 'server.log');
  console.error(error, fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').slice(-45).join('\n') : '');
  throw error;
}).finally(async () => {
  if (browser) await browser.close();
  if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});
  fs.rmSync(temporary, {recursive: true, force: true});
});
}

async function main(){
 await verifyRecovery();
 await verifyAccountSecurity();
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
