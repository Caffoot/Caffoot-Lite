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


"use strict";

"use strict";

async function verifyPersonalAccount(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';
  await page.locator('#app .header-account').click();
  assert.equal(await page.locator('#page-title').textContent(), 'My Account');
  await page.locator('#personal-details-form').waitFor();
  assert.ok(await page.getByRole('heading', {
    name: 'Personal Details'
  }).isVisible(), 'Approved My Account Overview must contain personal details');
  assert.equal(await page.locator('#profile-username').inputValue(), 'owner', 'Sign-in username must remain visible and read-only');
  assert.equal(await page.locator('#profile-username').getAttribute('readonly'), '', 'Username is never editable in personal details');
  assert.equal(await page.locator('.account-screen .subnav [data-section="overview"]').getAttribute('aria-selected'), 'true');
  assert.equal(await page.getByRole('heading', {
    name: 'My Devices',
    exact: true
  }).count(), 0, 'The obsolete planned My Devices card is removed');
  assert.ok(await page.getByRole('button', {
    name: 'Open My Equipment',
    exact: true
  }).isVisible(), 'The first administrator has an active Staff link and can open My Equipment');
  await page.locator('[data-action="select-account-section"][data-section="security"]').first().click();
  await page.locator('#next-account-password-form').waitFor();
  assert.ok(await page.getByText('Security At A Glance', {
    exact: true
  }).isVisible());
  await page.locator('[data-action="select-account-section"][data-section="help"]').first().click();
  await page.locator('.account-screen .expander').first().waitFor();
  const versionGuideRoot = 'https://github.com/Caffoot/Caffoot-Lite/blob/75054e76f078192d7ed93723c34d5b5ead203be6/docs/how-tos/features-and-instructions/v2.2.1/';
  const expectedHelpTopics = [['Getting Started', ['README.md']], ['Import From v1.3.3', ['Legacy-Import-and-Docker-Upgrade.md']], ['Devices, IPAM And Racks', ['Devices.md', 'IPAM.md', 'Racks.md']], ['Staff, Departments And My Equipment', ['Staff-Members.md', 'Departments-and-Shared-Equipment.md', 'Device-Assignments-and-My-Equipment.md']], ['Accounts, Roles And MFA', ['Roles-Section-Permissions-and-MFA.md']], ['IT Assets And Equipment Custody', ['IT-Assets-Issue-Return-and-Write-Off.md']], ['Suppliers And Equipment Lifecycle', ['Supplier-Management.md', 'Equipment-Lifecycle.md']], ['Service Desk And Email', ['Service-Desk-Tickets.md', 'Service-Desk-Administration.md', 'Email-Templates-and-Company-Branding.md']], ['Audit Trail And Optional Features', ['Audit-Trail.md', 'Optional-Features-and-Link-To-IPAM.md']], ['Database Backup And Recovery', ['Legacy-Import-and-Docker-Upgrade.md']], ['Appearance', ['README.md']]];
  const actualHelpTopics = await page.locator('.account-screen .expander').evaluateAll(expanders => expanders.map(expander => [expander.querySelector('button[data-action="toggle-account-help"]').textContent.replace(/\s*⌄\s*$/, '').trim(), Array.from(expander.querySelectorAll('a'), link => link.getAttribute('href'))]));
  assert.deepEqual(actualHelpTopics, expectedHelpTopics.map(([topic, files]) => [topic, files.map(file => versionGuideRoot + file)]), 'Help & Guides must contain all eleven approved v2.2.1 topics and their nineteen exact permanent guide links');
  const fullGuides = page.getByRole('link', {
    name: /^Open v2\.2\.1 Guides/
  });
  assert.equal(await fullGuides.count(), 1, 'Approved full documentation link must remain');
  assert.equal(await fullGuides.getAttribute('href'), versionGuideRoot + 'README.md');
  assert.ok(await fullGuides.isVisible(), 'Full documentation link must be visible');
  assert.ok(await page.locator('.account-screen .account-panel[data-section="help"]').getByText('Version-specific guides for Caffoot Lite v2.2.1.', {
    exact: true
  }).isVisible(), 'Full User Documentation subtitle must visibly identify v2.2.1');
  await page.locator('[data-action="select-account-section"][data-section="about"]').first().click();
  assert.ok(await page.getByText('Installed Version', {
    exact: true
  }).isVisible());
  assert.ok(await page.getByText('v2.2.1', {
    exact: true
  }).isVisible());
  await page.locator('.account-screen [data-action="caffoot-licences"]').click();
  await page.locator('#modal-content').getByRole('heading', {
    name: 'Software Licences'
  }).waitFor();
  assert.ok((await page.locator('#modal-content').textContent()).includes('MIT License'));
  await page.locator('#modal-content [data-action="close-modal"]').first().click();
  await page.locator('[data-action="select-account-section"][data-section="overview"]').first().click();
  await page.locator('#personal-details-form').waitFor();
  assert.equal(await page.locator('#personal-details-form input[name="firstName"]').count(), 1);
  await page.locator('#personal-details-form input[name="firstName"]').fill('Test');
  await page.locator('#personal-details-form input[name="lastName"]').fill('Administrator');
  await page.locator('#personal-details-form input[name="displayName"]').fill('Test Owner');
  await page.locator('#personal-details-form input[name="email"]').fill('owner@example.test');
  await page.locator('#personal-details-form button[type="submit"]').click();
  await page.waitForFunction(async () => {
    const r = await fetch('/api/account/profile', {
      cache: 'no-store'
    });
    return r.ok && (await r.json()).displayName === 'Test Owner';
  });
  assert.equal(await page.locator('#profile-username').inputValue(), 'owner', 'Saving personal details must not alter the sign-in username');
  assert.equal(await page.locator('#personal-details-form input[name="email"]').inputValue(), 'owner@example.test');
  await page.locator('#open-email-verification').click();
  await page.locator('#account-email-verification-form input[name="password"]').fill(password);
  const verificationRequest = page.waitForResponse(response => response.url().endsWith('/api/account/email/request'));
  await page.locator('#request-email-verification').click();
  assert.equal((await verificationRequest).status(), 200);
  await page.waitForFunction(() => document.querySelector('#email-verification-message')?.textContent.includes('contact your Caffoot Lite administrator'));
  const lightCard = await page.locator('.personal-card').evaluate(el => getComputedStyle(el).backgroundColor);
  await page.locator('.appearance-buttons [data-theme="dark"]').click();
  assert.ok(await page.locator('html').evaluate(el => el.classList.contains('dark')));
  assert.notEqual(await page.locator('.personal-card').evaluate(el => getComputedStyle(el).backgroundColor), lightCard);
  await page.emulateMedia({
    colorScheme: 'dark'
  });
  await page.locator('.appearance-buttons [data-theme="system"]').click();
  assert.ok(await page.locator('html').evaluate(el => el.classList.contains('dark')));
  await page.locator('.appearance-buttons [data-theme="light"]').click();
  await page.emulateMedia({
    colorScheme: 'light'
  });
  const accountPhoto = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5l8AAAAASUVORK5CYII=', 'base64');
  await page.locator('#account-photo-input').setInputFiles({
    name: 'profile.png',
    mimeType: 'image/png',
    buffer: accountPhoto
  });
  await page.locator('#photo-preview-image:visible').waitFor();
  assert.equal(await page.locator('#header-account-initial img').count(), 1, 'Saved profile photo should also update the approved header avatar');
  await page.locator('[data-action="account-photo-remove"]').click();
  await page.waitForFunction(() => !document.querySelector('#header-account-initial img'));
  assert.ok(await page.locator('#photo-preview-image').isHidden(), 'Removing a profile photo must restore the default avatar');
  await page.locator('[data-action="select-account-section"][data-section="security"]').first().click();
}

"use strict";

"use strict";

async function verifyGuidedEmailVerification(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address,
    python: py
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors,
    fixtureDirectory
  } = session;
  const out = tmp,
    folder = tmp,
    output = tmp,
    database = path.join(tmp, 'inventory.sqlite3');
  const results = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.evaluate(() => switchTab('account'));
  assert.equal(await page.locator('#account-email-status').textContent(), 'Not Verified');
  assert.ok(await page.locator('#open-email-verification').isDisabled());
  // The backend's proof/security tests exercise real tokens; these browser routes only test UI states.
  let verified = false;
  await page.route('**/api/account/profile', async route => {
    if (route.request().method() !== 'GET') return route.continue();
    await route.fulfill({
      json: {
        firstName: 'Fictional',
        lastName: 'Person',
        displayName: 'Fictional Person',
        email: 'fictional@example.test',
        emailVerified: verified,
        hasPhoto: false
      }
    });
  });
  await page.route('**/api/account/email/request', route => route.fulfill({
    json: {
      message: 'If recovery is available, instructions will be emailed. Otherwise, contact your Caffoot Lite administrator.',
      challengeId: 'f'.repeat(64)
    }
  }));
  let confirmFails = true;
  await page.route('**/api/account/email/confirm', route => {
    assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(), ['challengeId', 'password', 'token']);
    if (confirmFails) return route.fulfill({
      status: 400,
      json: {
        error: 'Invalid or expired confirmation'
      }
    });
    verified = true;
    return route.fulfill({
      json: {
        status: 'Email verified'
      }
    });
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important}'
  });
  await page.evaluate(() => switchTab('account'));
  assert.equal(await page.locator('#account-email-status').textContent(), 'Not Verified');
  await page.locator('#account-email').fill('changed@example.test');
  assert.ok(await page.locator('#open-email-verification').isDisabled());
  await page.locator('#account-email').fill('fictional@example.test');
  await page.locator('#open-email-verification').click();
  assert.ok(await page.locator('#email-verification-code-fields').isHidden());
  await page.locator('#account-email-verification-form input[name="password"]').fill('Fictional password');
  await page.locator('#request-email-verification').click();
  await page.locator('#email-verification-code-fields').waitFor();
  const verificationCode = page.locator('#account-email-verification-form input[name="token"]');
  assert.equal(await verificationCode.getAttribute('maxlength'), '8');
  assert.equal(await verificationCode.getAttribute('inputmode'), 'numeric');
  await verificationCode.evaluate(el => {
    const clipboard = new DataTransfer();
    clipboard.setData('text', ' 00001234\n');
    el.dispatchEvent(new ClipboardEvent('paste', {
      clipboardData: clipboard,
      bubbles: true,
      cancelable: true
    }));
  });
  assert.equal(await verificationCode.inputValue(), '00001234');
  await page.locator('#account-email-verification-form button[type="submit"]').click();
  await page.locator('#email-verification-message').filter({
    hasText: 'Invalid or expired'
  }).waitFor();
  assert.equal(await page.locator('#account-email-status').textContent(), 'Not Verified');
  confirmFails = false;
  await page.locator('#account-email-verification-form button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#account-email-status').textContent === 'Verified');
  assert.ok(await page.locator('#open-email-verification').isHidden());
  assert.equal(await page.locator('#account-email-verification-form input[name="password"]').inputValue(), '');
  verified = false;
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important}'
  });
  for (const width of [1440, 1280, 390, 320]) for (const dark of [false, true]) {
    await page.setViewportSize({
      width,
      height: 844
    });
    await page.evaluate(dark => {
      caffootSetTheme(dark ? 'dark' : 'light');
      switchTab('account');
    }, dark);
    await page.locator('#open-email-verification').focus();
    await page.keyboard.press('Enter');
    await page.locator('#account-email-verification-form input[name="password"]').fill('Fictional password');
    await page.locator('#request-email-verification').click();
    await page.locator('#email-verification-code-fields').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Verification form must fit ' + width);
    if (width === 1440 || width === 390) {}
    const enlarged = await page.evaluate(() => {
      const panel = document.querySelector('#account-email-verification');
      const sizes = [...panel.querySelectorAll('*')].map(el => [el, getComputedStyle(el).fontSize]);
      sizes.forEach(([el, size]) => {
        el.style.fontSize = parseFloat(size) * 2 + 'px';
      });
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        wide: [...panel.querySelectorAll('*')].filter(el => el.getBoundingClientRect().right > innerWidth).map(el => ({
          tag: el.tagName,
          class: el.className,
          text: el.textContent.slice(0, 40)
        }))
      };
    });
    assert.ok(!enlarged.overflow, 'Enlarged verification text: ' + width + ' ' + JSON.stringify(enlarged));
    await page.locator('#cancel-email-verification').click();
    assert.equal(await page.locator('#account-email-verification-form input[name="password"]').inputValue(), '');
    assert.equal(await page.locator('#account-email-verification-form input[name="token"]').inputValue(), '');
    assert.ok(await page.locator('#open-email-verification').evaluate(el => el === document.activeElement));
  }
  await page.locator('#open-email-verification').click();
  await page.locator('#account-email-verification-form input[name="password"]').fill('Fictional password');
  assert.ok(await page.evaluate(() => {
    const previous = document.querySelector('#account-email-verification-form');
    switchTab('dashboard');
    return previous.elements.password.value === '';
  }), 'Account navigation clears the previous form');
}

"use strict";

async function verifyAppearanceAndPortrait(session) {
let width,theme;

  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  async function checkLayout(name, modal = false) {
    await page.waitForTimeout(50);
    const values = await measure(page);
    assert.equal(values.overflow, false, name + ' page overflow');
    assert.equal(values.dark, theme === 'dark', name + ' theme');
    const inline = page.locator('#main-content .modal[role="dialog"]:visible').first();
    const inlineVisible = await inline.count();
    modal = modal || !!inlineVisible;
    if (modal) {
      const r = await (inlineVisible ? inline : page.locator('#modal-content')).evaluate(e => {
        if (getComputedStyle(e).display === 'contents') e = e.firstElementChild;
        const r = e.getBoundingClientRect();
        return {
          y: r.y,
          bottom: r.bottom
        };
      });
      assert.ok(r.y >= -1 && r.bottom <= page.viewportSize().height + 1, name + ' dialog within viewport');
    }
  }
  const {
    measurePresentation: measure
  } = require('../settings/navigation.cjs');
  for (width of [1440, 390]) for (theme of ['light', 'dark']) {
await page.evaluate(theme=>caffootSetTheme(theme),theme);

    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await go('devices');
    await page.evaluate(() => {
      activeDeviceDetailsTab = 'overview';
      renderContent();
      openDeviceModal();
    });
    for (const tab of ['General', 'Hardware', 'Software & Firmware', 'Networking', 'Notes']) {
      await page.locator('#modal-content [role="tab"]').filter({
        hasText: tab
      }).first().click();
      await checkLayout('editor-' + tab.toLowerCase().replace(/[^a-z]+/g, '-'), true);
    }
    await page.locator('#modal-content [role="tab"]').filter({
      hasText: 'General'
    }).first().click();
    const trigger = page.locator('#dev-type + .caffoot-select-host .caffoot-search-trigger');
    await trigger.click();
    await page.locator('.caffoot-search-popup:visible').waitFor();
    await checkLayout('searchable-menu', true);
    await page.keyboard.press('Escape');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    await page.evaluate(() => caffootSetTheme('system'));
    for (const scheme of ['light', 'dark', 'light']) {
      await page.emulateMedia({
        colorScheme: scheme
      });
      await page.waitForFunction(expected => document.documentElement.classList.contains('dark') === expected, scheme === 'dark', {
        timeout: 4000
      });
      assert.equal(await page.locator('html').evaluate(e => e.classList.contains('dark')), scheme === 'dark');
      assert.deepEqual(await page.locator('#dev-type').evaluate(e => {
        const a = getComputedStyle(e),
          b = getComputedStyle(e.nextElementSibling.querySelector('button'));
        return [b.color, b.backgroundColor, b.borderColor];
      }), await page.locator('#dev-type').evaluate(e => {
        const s = getComputedStyle(e);
        return [s.color, s.backgroundColor, s.borderColor];
      }), 'Open searchable select follows System both ways');
    }
    await page.evaluate(theme => {
      closeModal(true);
      caffootSetTheme(theme);
    }, theme);
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    assert.equal(await page.locator('html').evaluate(e => e.classList.contains('dark')), theme === 'dark', 'Theme survives reload');
    await go('devices');
    const devices = await page.evaluate(() => JSON.stringify(appState.devices));
    await page.evaluate(() => {
      activeDeviceDetailsTab = 'inventory';
      appState.devices = [];
      renderContent();
    });
    await checkLayout('inventory-empty');
    await page.evaluate(devices => {
      appState.devices = JSON.parse(devices);
      renderContent();
    }, devices);
    await page.evaluate(() => openDeviceDetailView(appState.devices[0].id));
    await checkLayout('device-details', true);
    await page.evaluate(() => closeModal(true));
    await go('ipam');
    for (const [name, fn, args] of [['subnet', 'openSubnetModal', []], ['ip', 'openIpModal', ['10.0.10.21']], ['bulk', 'openBulkIpModal', ['net-0']]]) {
      await page.evaluate(({
        fn,
        args
      }) => window[fn](...args), {
        fn,
        args
      });
      await checkLayout('ipam-dialog-' + name, true);
      await page.evaluate(() => closeModal(true));
    }
    await go('racks');
    for (const section of ['inventory', 'accessories']) {
      await page.locator('[data-action="select-rack-section"][data-section-tab="' + section + '"]').click();
      await checkLayout('racks-' + section);
    }
    await page.evaluate(() => {
      v13RackSection = 'inventory';
      selectedRackId = appState.racks[0].id;
      v13RackDetailOpen = true;
      renderContent();
    });
    await checkLayout('rack-elevation');
    await page.evaluate(() => openRackModal());
    await checkLayout('rack-dialog', true);
    await page.evaluate(() => closeModal(true));
    await openStaffAccount(page, (await (await page.request.get(new URL('/api/session', page.url()).href)).json()).username);
    await checkLayout('user-workspace');
    assert.ok((await page.locator('.users-management-modal input:disabled').count()) > 0, 'Own account protections remain disabled');
    await page.locator('[data-action="users-close-editor"]').first().click();
    // A portrait fixture is generated in memory, uploaded only to the isolated account.
    await go('account');
    const button = page.locator('.header-account'),
      before = await button.boundingBox();
    const image = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 40;
      c.height = 120;
      const x = c.getContext('2d');
      x.fillStyle = '#ed8532';
      x.fillRect(0, 0, 40, 120);
      x.fillStyle = '#142b43';
      x.fillRect(0, 0, 40, 30);
      return c.toDataURL('image/png').split(',')[1];
    });
    await page.locator('#account-photo-input').setInputFiles({
      name: 'portrait.png',
      mimeType: 'image/png',
      buffer: Buffer.from(image, 'base64')
    });
    await page.locator('#header-account-initial img').waitFor();
    const photo = await page.locator('#header-account-initial img').evaluate(e => {
      const r = e.getBoundingClientRect(),
        s = getComputedStyle(e),
        p = getComputedStyle(e.closest('.header-account-photo'));
      return {
        width: r.width,
        height: r.height,
        fit: s.objectFit,
        position: s.objectPosition,
        radius: p.borderRadius,
        overflow: p.overflow
      };
    });
    assert.deepEqual(photo, {
      width: 32,
      height: 32,
      fit: 'cover',
      position: '50% 50%',
      radius: '50%',
      overflow: 'hidden'
    });
    assert.deepEqual(await button.boundingBox(), before, 'Photo preserves account button geometry');
    const alternate = width === 1440 ? 390 : 1440;
    await page.setViewportSize({
      width: alternate,
      height: alternate === 1440 ? 950 : 844
    });
    assert.deepEqual(await page.locator('#header-account-initial img').evaluate(e => ({
      width: e.getBoundingClientRect().width,
      height: e.getBoundingClientRect().height,
      naturalWidth: e.naturalWidth,
      naturalHeight: e.naturalHeight
    })), {
      width: 32,
      height: 32,
      naturalWidth: 40,
      naturalHeight: 120
    }, 'Portrait remains square when resized');
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.locator('#header-account-initial img').waitFor();
    await button.click();
    assert.equal(await page.evaluate(() => currentTab), 'account');
    await page.locator('[data-action="account-photo-remove"]').click();
    await page.waitForFunction(() => !document.querySelector('#header-account-initial img'));
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    assert.equal(await page.locator('#header-account-initial img').count(), 0, 'Removal survives reload');
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await main();},
async()=>{await run(verifyPersonalAccount,{profile:'empty'});},
async()=>{await run(verifyGuidedEmailVerification,{});},
async()=>{await run(verifyAppearanceAndPortrait);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
