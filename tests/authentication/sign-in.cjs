// Sign-in, first-run and session expiry using isolated databases.
async function verifySessionExpiry(){
// Issue #400: real HTTPS/SQLite/Chromium session-expiry navigation and sign-in evidence.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname,'..','..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-session-ended-'));
const db = path.join(tmp, 'inventory.sqlite3');
const address = 'https://127.0.0.1:8080';
const password = 'Fictional-Session-Test-2026!';

function python(script, args = []) {
  const result = spawnSync('python3', ['-c', script, ...args], {
    cwd: root, encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || 'Python fixture failed');
  return result.stdout.trim();
}
const secret = python([
  'import sqlite3,sys,time',
  'from backend.schema import initialise_database',
  'from backend.accounts import bootstrap_first_admin,confirm_admin_mfa',
  'from backend.mfa import code_at',
  'with sqlite3.connect(sys.argv[1]) as connection:',
  ' connection.execute("PRAGMA foreign_keys=ON")',
  ' initialise_database(connection)',
  ' admin,secret=bootstrap_first_admin(connection,"owner",sys.argv[2])',
  ' now=time.time()',
  ' confirm_admin_mfa(connection,admin,code_at(secret,now),timestamp=now)',
  ' print(secret)',
].join('\n'), [db, password]);

function mfaCode() {
  return python('import sys,time;from backend.mfa import code_at;print(code_at(sys.argv[1],time.time()))', [secret]);
}
function revokeSessions() {
  python([
    'import sqlite3,sys',
    'with sqlite3.connect(sys.argv[1]) as db:',
    ' db.execute("DELETE FROM account_sessions")',
    ' db.commit()',
  ].join('\n'), [db]);
}

let server;
let browser;
let log;
async function run() {
  log = fs.openSync(path.join(tmp, 'backend.log'), 'w');
  server = spawn('python3', ['-m', 'backend.server'], {
    cwd: root, stdio: ['ignore', log, log],
    env: {...process.env, CAFFOOT_DB_PATH: db, CAFFOOT_TLS_DIR: path.join(tmp, 'tls'),
      CAFFOOT_WEB_ADDRESS: address, CAFFOOT_SERVER_ADDRESS: '127.0.0.1',
      CAFFOOT_PORT: '8080', CAFFOOT_HOST: '127.0.0.1'}
  });
  browser = await chromium.launch({headless: true, executablePath: process.env.CAFFOOT_CHROMIUM_PATH || undefined});
  const context = await browser.newContext({ignoreHTTPSErrors: true, viewport: {width: 1440, height: 900}});
  const page = await context.newPage();
  page.setDefaultTimeout(16000);

  let started = false;
  for (let i = 0; i < 60; i++) {
    assert.equal(server.exitCode, null, 'HTTPS service exited unexpectedly');
    try {
      const health = await context.request.get(address + '/health', {timeout: 1000});
      if (health.ok()) { started = true; break; }
    } catch (_) {}
    await page.waitForTimeout(250);
  }
  assert.ok(started, 'HTTPS service did not start');

  // Pages, the known Rack Print route and APIs have different navigation rules.
  for (const route of ['/inventory', '/account', '/inventory?rack-print=same-tab']) {
    const response = await context.request.get(address + route, {maxRedirects: 0});
    assert.equal(response.status(), 303, route);
    assert.equal(response.headers()['location'], '/setup#sign-in-required');
    await page.goto(address + route);
    await page.locator('#message').waitFor({state: 'visible'});
    assert.equal(await page.locator('#message').textContent(),
      'Please sign in to continue using Caffoot Lite.');
    assert.equal(new URL(page.url()).pathname, '/setup');
  }
  const missing = await context.request.get(address + '/api/session');
  assert.equal(missing.status(), 401);
  assert.deepEqual(await missing.json(), {error: 'unauthorised'});
  const unknown = await context.request.get(address + '/not-a-page', {maxRedirects: 0});
  assert.equal(unknown.status(), 404);
  const otherQuery = await context.request.get(address + '/inventory?unknown=1', {maxRedirects: 0});
  assert.equal(otherQuery.status(), 404);

  async function signIn() {
    await page.goto(address + '/setup');
    await page.locator('#form:not([hidden])').waitFor();
    await page.locator('#username').fill('owner');
    await page.locator('#password').fill(password);
    await page.locator('#submit').click();
    await page.locator('#code-field:not([hidden])').waitFor();
    await page.locator('#code').fill(mfaCode());
    await page.waitForURL('**/inventory');
    await page.locator('#app[aria-busy="false"]').waitFor({timeout: 30000});
  }
  async function expectEnded() {
    await page.locator('#message').getByText('Your Session Has Ended').waitFor();
    assert.equal(new URL(page.url()).pathname, '/setup');
    assert.ok((await page.locator('#message').innerText()).includes(
      'Your session has ended. Please sign in again to continue using Caffoot Lite.'));
    assert.equal(await page.locator('#password-recovery').isVisible(), true);
    assert.equal(await page.locator('#submit').innerText(), 'Sign In');
  }

  await signIn();
  // A genuine 403 does not prove expiry: validate the live session and remain here.
  const denied = await page.evaluate(async () => {
    const response = await fetch('/api/account/password', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': 'invalid'},
      body: JSON.stringify({currentPassword: 'incorrect', newPassword: 'not-changed'}),
    });
    return response.status;
  });
  assert.equal(denied, 403);
  assert.equal(new URL(page.url()).pathname, '/inventory');
  assert.equal((await page.evaluate(async () => (await fetch('/api/session')).status)), 200);

  // An already-open workspace detects an invalid session on a subsequent read.
  revokeSessions();
  await page.evaluate(() => { void fetch('/api/inventory/state', {cache: 'no-store'}).catch(() => {}); });
  await expectEnded();

  // The approved original sign-in UI must retain its layout in four real states.
  for (const {name, width, height, dark} of [
    {name: 'desktop-light', width: 1440, height: 900, dark: false},
    {name: 'desktop-dark', width: 1440, height: 900, dark: true},
    {name: 'mobile-light', width: 390, height: 844, dark: false},
    {name: 'mobile-dark', width: 390, height: 844, dark: true},
  ]) {
    await page.setViewportSize({width, height});
    await page.evaluate(preferDark => {
      localStorage.setItem('caffoot_theme_preference', preferDark ? 'dark' : 'light');
      applySignInTheme();
    }, dark);
    assert.equal(await page.locator('html').evaluate(element => element.classList.contains('dark')), dark);
    assert.ok(await page.locator('main').evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.left >= -1 && bounds.right <= innerWidth + 1;
    }), 'Approved sign-in panel overflows at ' + name);
  }
  await page.setViewportSize({width: 1440, height: 900});
  await page.evaluate(() => {localStorage.setItem('caffoot_theme_preference', 'light'); applySignInTheme();});

  // Signing in again remains possible, including the existing MFA journey.
  await signIn();
  const csrf = await page.evaluate(async () => (await (await fetch('/api/session')).json()).csrf_token);
  revokeSessions();
  // Expired write requests are 403 APIs, but the workspace confirms the
  // session has ended before navigating. The failed mutation is never retried.
  await page.evaluate(csrfToken => {
    void fetch('/api/account/password', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken},
      body: JSON.stringify({currentPassword: 'incorrect', newPassword: 'should-not-save'}),
    }).catch(() => {});
  }, csrf);
  await expectEnded();
  assert.equal(python([
    'import sqlite3,sys',
    'from backend.accounts import verify_password',
    'with sqlite3.connect(sys.argv[1]) as db:',
    ' stored=db.execute("SELECT password_hash FROM accounts WHERE username=?", ("owner",)).fetchone()[0]',
    ' print("unchanged" if verify_password(sys.argv[2],stored) else "changed")',
  ].join('\n'), [db, password]), 'unchanged');
  await signIn();
  console.log('Issue #400: direct HTML routes, 401/403 distinctions, expired reads and writes, re-sign-in/MFA and four theme/viewport checks passed.');
  await context.close();
}

await run().finally(async () => {
  if (browser) await browser.close();
  if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});
  if(log!==undefined)fs.closeSync(log);
  fs.rmSync(tmp, {recursive: true, force: true});
});
}

async function verifySignIn(){
// Exercise the actual sign-in and navigation over HTTPS with isolated fictional accounts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname,'..','..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-stage-6-6-sign-in-'));
const port = process.env.CAFFOOT_STAGE_6_6_SIGN_IN_PORT || '8486';
const origin = 'https://127.0.0.1:' + port;
const database = path.join(temporary, 'inventory.sqlite3');
const password = 'Fictional-Batch-One-Password!';
let server, browser;

function python(source, ...args) {
  const result = spawnSync('python3', ['-c', source, ...args], {cwd: root, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

async function submitCredentials(page, username, enteredPassword = password) {
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(enteredPassword);
  await page.locator('#submit').click();
}

async function waitForPermissionRequest(requested) {
  let timer;
  try {
    await Promise.race([requested, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Expected a permission request')), 15000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function holdResponse(context, url, {fail = false} = {}) {
  let permit, started;
  const release = new Promise(resolve => { permit = resolve; });
  const requested = new Promise(resolve => { started = resolve; });
  await context.route(url, async route => {
    started();
    await release;
    if (fail) await route.fulfill({status: 503, json: {error: 'Test permission service unavailable'}});
    else await route.continue();
  }, {times: 1});
  return {requested, permit};
}

async function allRestrictedNavigationHidden(page) {
  await page.locator('#sidebar').waitFor();
  assert.deepEqual(await page.locator('#sidebar [data-tab]:visible').evaluateAll(
    links => links.map(link => link.dataset.tab)), ['equipment']);
}

async function throttlingFeedback(context, page) {
  const heading = 'Sign-In Temporarily Restricted';
  const message = minutes => `Too many unsuccessful sign-in attempts. Please try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
  const warning = page.getByRole('alert');
  async function checkWarning(minutes) {
    await warning.locator('strong').getByText(heading, {exact: true}).waitFor();
    assert.equal(await warning.innerText(), heading + '\n' + message(minutes));
    assert.ok(await page.locator('#submit').isEnabled());
    assert.ok(!await warning.evaluate(element => element.classList.contains('good')));
  }
  // Reach the limit through genuine UI failures, then retry from a fresh browser context.
  await page.goto(origin + '/setup');
  for (let index = 0; index < 5; index++) {
    await submitCredentials(page, 'restricted.staff', 'wrong-password');
    if (index < 4) await warning.getByText('Unable to sign in. Please check your credentials or contact your administrator.', {exact: true}).waitFor();
    else await checkWarning(15);
    assert.equal(await page.locator('#password').inputValue(), '');
  }
  const privateContext = await browser.newContext({ignoreHTTPSErrors: true});
  const privatePage = await privateContext.newPage();
  await privatePage.goto(origin + '/setup');
  await submitCredentials(privatePage, ' RESTRICTED.STAFF ');
  await privatePage.getByRole('alert').locator('strong').getByText(heading, {exact: true}).waitFor();
  assert.equal(await privatePage.getByRole('alert').innerText(), heading + '\n' + message(15));
  assert.equal((await privateContext.request.get(origin + '/api/session')).status(), 401);
  await privateContext.close();

  for (const [theme, width, height] of [['light', 1440, 960], ['dark', 1440, 960], ['light', 390, 844], ['dark', 390, 844]]) {
    await page.setViewportSize({width, height});
    await page.evaluate(theme => {localStorage.setItem('caffoot_theme_preference', theme); applySignInTheme();}, theme);
    await checkWarning(15);
    assert.equal(await page.locator('html').evaluate(element => element.classList.contains('dark')), theme === 'dark');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const contrast = await warning.evaluate(element => {
      const luminance = colour => {
        const values = colour.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
          value /= 255; return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
        });
        return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
      };
      const style = getComputedStyle(element), foreground = luminance(style.color), background = luminance(style.backgroundColor);
      return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
    });
    assert.ok(contrast >= 4.5, `${theme} warning contrast: ${contrast}`);
    await page.locator('#password').focus();
    assert.ok(await page.locator('#password').evaluate(element => document.activeElement === element));
    await page.keyboard.press('Tab');
    assert.ok(await page.getByRole('button', {name: 'Show', exact: true}).first().evaluate(element => document.activeElement === element));
    await page.evaluate(() => {
      window.throttleFontSizes = [...document.querySelectorAll('.form-side *')].map(element =>
        [element, element.style.fontSize, parseFloat(getComputedStyle(element).fontSize)]);
      for (const [element, , size] of window.throttleFontSizes) element.style.fontSize = size * 2 + 'px';
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.evaluate(() => {
      for (const [element, size] of window.throttleFontSizes) element.style.fontSize = size;
      delete window.throttleFontSizes;
    });
    console.log(`Throttle warning: ${theme} ${width}px, alert text, keyboard focus, contrast ${contrast.toFixed(2)} and enlarged text passed.`);
  }
  // Server values are covered by HTTP clocks; check singular wording in the real feedback area.
  await context.route('**/api/login', route => route.fulfill({status: 401, json: {
    code: 'login_throttled', retry_after_minutes: 1, error: message(1),
  }}), {times: 1});
  await submitCredentials(page, 'restricted.staff');
  await checkWarning(1);

  for (const [username, required] of [['restricted.mfa', false], ['enrolment.staff', true]]) {
    await page.goto(origin + '/setup');
    await submitCredentials(page, username);
    await page.getByRole('heading', {name: required ? 'Secure Your Account' : 'Verify Your Identity'}).waitFor();
    const secret = required ? await page.locator('#secret').textContent() : python(`
import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    print(db.execute("SELECT mfa_secret FROM accounts WHERE username='restricted.mfa'").fetchone()[0])
`, database);
    const invalid = python(`
from backend.mfa import code_at,verify_code
import sys,time
now=time.time()
print(next(code_at(sys.argv[1],now-offset) for offset in range(120,421,30)
           if not verify_code(sys.argv[1],code_at(sys.argv[1],now-offset),timestamp=now)))
`, secret);
    for (let index = 0; index < 5; index++) {
      await page.locator('#code').fill(invalid);
      if (required) await page.locator('#submit').click();
      if (index < 4) {
        await warning.getByText(required ? 'invalid credentials or MFA request' : 'Unable to sign in. Please check your credentials or contact your administrator.', {exact: true}).waitFor();
      } else await checkWarning(15);
      await page.waitForFunction(() => !document.getElementById('submit').disabled);
    }
    assert.equal((await context.request.get(origin + '/api/session')).status(), 401);
    await page.locator('#back-to-login').click();
    assert.equal(await page.locator('#message').textContent(), '');
    assert.equal(await page.locator('#secret').textContent(), '');
  }
  await page.setViewportSize({width: 1440, height: 960});
  await page.evaluate(() => {localStorage.setItem('caffoot_theme_preference', 'light'); applySignInTheme();});
  console.log('Password/MFA/enrolment threshold warnings, generic errors, singular wording and shared private-browser restriction passed.');
}

async function run() {
  const secret = python(`
import sqlite3, sys, time
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at
from backend.permissions import create_user
from backend.schema import initialise_database
sys.path.insert(0, 'tests')
from confirmed_permissions import set_permission
from enabled_inventory import enable_inventory_features
with sqlite3.connect(sys.argv[1]) as db:
    db.execute('PRAGMA foreign_keys=ON')
    initialise_database(db)
    enable_inventory_features(db)
    actor, secret = bootstrap_first_admin(db, 'local-admin', sys.argv[2])
    confirm_admin_mfa(db, actor, code_at(secret, time.time()))
    create_user(db, actor, 'jamie.taylor', sys.argv[2])
    create_user(db, actor, 'restricted.staff', sys.argv[2])
    restricted = create_user(db, actor, 'restricted.mfa', sys.argv[2])
    db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?', (secret, restricted))
    db.commit()
    enrolling = create_user(db, actor, 'enrolment.staff', sys.argv[2])
    set_permission(db, actor, enrolling, 'Devices', 'read')
    disabled = create_user(db, actor, 'disabled.staff', sys.argv[2])
    db.execute('UPDATE accounts SET active=0 WHERE id=?', (disabled,))
print(secret)
`, database, password);
  const log = fs.openSync(path.join(temporary, 'server.log'), 'w');
  server = spawn('python3', ['-c', 'from backend import server; import sys; server.PORT=int(sys.argv[1]); server.main()', port], {cwd: root, stdio: ['ignore', log, log], env: {
    ...process.env, CAFFOOT_DB_PATH: database, CAFFOOT_PORT: port, CAFFOOT_WEB_ADDRESS: origin,
    CAFFOOT_TLS_DIR: path.join(temporary, 'tls'), CAFFOOT_HOST: '127.0.0.1', CAFFOOT_SERVER_ADDRESS: '127.0.0.1',
  }});
  fs.closeSync(log);
  browser = await chromium.launch({headless: true, executablePath: process.env.CAFFOOT_CHROMIUM_PATH});
  const context = await browser.newContext({ignoreHTTPSErrors: true, viewport: {width: 1440, height: 960}});
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let healthy = false;
  for (let attempt = 0; attempt < 60 && server.exitCode === null; attempt++) {
    try { if ((await context.request.get(origin + '/health', {timeout: 500})).ok()) { healthy = true; break; } }
    catch (_) {}
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  assert.ok(healthy, fs.readFileSync(path.join(temporary, 'server.log'), 'utf8'));
  await throttlingFeedback(context, page);
  await page.goto(origin + '/setup');
  await page.getByRole('heading', {name: 'Welcome Back'}).waitFor();
  for (const [username, enteredPassword] of [
    ['disabled.staff', password], ['local-admin', 'wrong-password'], ['no-such-account', password],
  ]) {
    await submitCredentials(page, username, enteredPassword);
    await page.getByText('Unable to sign in. Please check your credentials or contact your administrator.').waitFor();
    assert.ok(await page.locator('#code-field').isHidden());
    assert.equal(await page.locator('#password').inputValue(), '');
  }

  // The click sends the session probe on the sign-in page first. Hold the
  // workspace's permission response by referring to the initiating document.
  const holdWorkspaceSession = async (pathname, fail = false) => {
    let permit, started;
    const release = new Promise(resolve => { permit = resolve; });
    const requested = new Promise(resolve => { started = resolve; });
    const handler = async route => {
      if (new URL(route.request().frame().url()).pathname !== pathname) return route.continue();
      started();
      await release;
      if (fail) await route.fulfill({status: 503, json: {error: 'Test permission service unavailable'}});
      else await route.continue();
    };
    await context.route('**/api/session', handler);
    return {requested, permit, remove: () => context.unroute('**/api/session', handler)};
  };
  const staffPermissions = await holdWorkspaceSession('/account');
  await submitCredentials(page, 'jamie.taylor');
  await waitForPermissionRequest(staffPermissions.requested);
  await allRestrictedNavigationHidden(page);
  staffPermissions.permit();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await staffPermissions.remove();
  assert.ok(await page.locator('#sidebar [data-nav-group="it"]').isHidden());
  assert.equal((await context.request.get(origin + '/api/inventory/state')).status(), 403);
  assert.equal((await context.request.get(origin + '/api/users')).status(), 403);
  const failure = await holdWorkspaceSession('/account', true);
  await page.reload();
  await waitForPermissionRequest(failure.requested);
  await allRestrictedNavigationHidden(page);
  failure.permit();
  await page.getByText('Please sign in first.').waitFor();
  await allRestrictedNavigationHidden(page);
  await failure.remove();
  await context.clearCookies();

  await page.goto(origin + '/setup');
  await submitCredentials(page, 'local-admin');
  await page.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
  assert.equal(await page.locator('#password').inputValue(), '');
  assert.equal((await context.request.get(origin + '/api/session')).status(), 401);
  {
    for (const [theme, width, height] of [['light', 1440, 960], ['dark', 1440, 960], ['light', 390, 844], ['dark', 390, 844]]) {
      await page.setViewportSize({width, height});
      await page.emulateMedia({colorScheme: theme});
      await page.evaluate(() => localStorage.setItem('caffoot_theme_preference', 'system'));
      await page.reload();
      await page.getByRole('heading', {name: 'Welcome Back'}).waitFor();
      assert.ok(await page.locator('#code-field').isHidden());
      assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), theme === 'dark');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await submitCredentials(page, 'local-admin');
      await page.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
      assert.ok(await page.locator('#code').isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  const inventory = await holdResponse(context, '**/api/inventory/state');
  await page.locator('#code').fill(python('from backend.mfa import code_at; import sys,time; print(code_at(sys.argv[1], time.time()))', secret));
  await waitForPermissionRequest(inventory.requested);
  await allRestrictedNavigationHidden(page);
  inventory.permit();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.ok(await page.locator('#sidebar [data-tab="devices"]').isVisible());
  assert.ok(await page.locator('#sidebar [data-tab="users"]').isVisible());
  assert.equal((await context.request.get(origin + '/api/inventory/state')).status(), 200);
  await page.getByRole('button', {name: 'Settings & Data'}).click();
  await page.locator('.settings-screen [data-tab="features"]').click();
  const devicesFeature = page.locator('[data-optional-feature="devices"]');
  assert.ok(await devicesFeature.isChecked());
  const changedPermissions = await holdResponse(context, '**/api/inventory/state');
  page.once('dialog', dialog => dialog.accept());
  await devicesFeature.click({force: true});
  await waitForPermissionRequest(changedPermissions.requested);
  await allRestrictedNavigationHidden(page);
  changedPermissions.permit();
  await page.locator('[data-feature-card="devices"] [data-feature-status]').getByText('Disabled').waitFor();
  assert.ok(await page.locator('#sidebar [data-tab="devices"]').isHidden());
  assert.ok(await page.locator('#sidebar [data-tab="users"]').isVisible());
  const failedInventory = await holdResponse(context, '**/api/inventory/state', {fail: true});
  await page.reload();
  await waitForPermissionRequest(failedInventory.requested);
  await allRestrictedNavigationHidden(page);
  failedInventory.permit();
  await page.getByText('Unable to load central inventory.').waitFor();
  await allRestrictedNavigationHidden(page);
  assert.deepEqual(errors, []);
  console.log(`Sign-in and fail-closed navigation passed over HTTPS (Chromium ${browser.version()}).`);
}

await run().catch(error => {
  const log = path.join(temporary, 'server.log');
  console.error(error, fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'Server not started');
  throw error;
}).finally(async () => {
  if (browser) await browser.close();
  if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});
  fs.rmSync(temporary, {recursive: true, force: true});
});
}

async function verifyFirstRun(theme){
// Check real first-run and conditional MFA screens.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-auth-visual-'));
const address='https://127.0.0.1:8080';
const server=spawn('python3',['-m','backend.server'],{cwd:root,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',CAFFOOT_DB_PATH:path.join(tmp,'inventory.sqlite3'),CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'},stdio:'ignore'});
let browser;
async function main(){
 browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const context=await browser.newContext({ignoreHTTPSErrors:true});
 await context.addInitScript(theme=>localStorage.setItem('caffoot_theme_preference',theme),theme);
 await context.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,r=>r.abort());
 await context.route('https://raw.githubusercontent.com/**',r=>r.fulfill({contentType:'image/png',body:fs.readFileSync(path.join(root,'assets/caffoot-icon-1024.png'))}));
 const page=await context.newPage();
 for(let i=0;i<40;i++){
  try{if((await context.request.get(address+'/health')).ok())break;}catch{}
  await page.waitForTimeout(100);
 }
 await page.goto(address+'/setup');await page.locator('#welcome-flow:not([hidden])').waitFor();
 async function checkLayout(){
  for(const [width,height]of [[1440,950],[390,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('dark')),theme==='dark','Authentication theme preference');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Authentication has no page overflow');
  }
 }
 await checkLayout();
 await page.locator('#get-started').click();await checkLayout();
 const password='Isolated-Visual-Administrator-2026!';
 await page.locator('#username').fill('visual-owner');await page.locator('#password').fill(password);await page.locator('#confirm-password').fill(password);
 await page.locator('#submit').click();await page.locator('#enrolment:not([hidden])').waitFor();
 const secret=await page.locator('#secret').textContent();
 await checkLayout();
 await page.reload();await page.getByRole('heading',{name:'Finish Administrator Setup'}).waitFor();await checkLayout();
 await page.locator('#username').fill('visual-owner');await page.locator('#password').fill(password);await page.locator('#submit').click();
 await page.locator('#enrolment:not([hidden])').waitFor();assert.ok((await page.locator('#secret').textContent())===secret,'Resumed enrolment must keep the existing setup identity');
 const code=spawnSync('python3',['-c','from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',secret],{cwd:root,encoding:'utf8'}).stdout.trim();
 await page.locator('#code').fill(code);await page.locator('#submit').click();await page.locator('#setup-complete:not([hidden])').waitFor();await checkLayout();
 assert.ok((await page.locator('#code').inputValue())==='','Completion must clear the enrolment code');
 assert.ok((await page.locator('#secret').textContent())==='','Completion must clear the setup seed');
 assert.equal(await page.locator('#setup-qr *').count(),0,'Completion must remove the setup QR');
 assert.ok((await page.locator('#confirm-password').inputValue())==='','Completion must clear enrolment-only confirmation');
 await page.locator('#setup-continue-sign-in').click();
 assert.ok((await page.locator('#code').inputValue())==='','Returned login must have an empty authenticator field');
 await page.locator('#submit').click();await page.locator('#code-field:not([hidden])').waitFor();await checkLayout();
 assert.ok((await page.locator('#code').inputValue())==='','Login must not prefill the previous enrolment code');
 const loginCode=spawnSync('python3',['-c','from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',secret],{cwd:root,encoding:'utf8'}).stdout.trim();
 await page.locator('#code').fill(loginCode);await page.waitForURL('**/inventory');
 console.log('PASS: first-run, cleared enrolment inputs and fresh MFA sign-in ('+theme+').');
}
await main().finally(async()=>{await browser?.close();if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});fs.rmSync(tmp,{recursive:true,force:true});});
}

async function main(){
 await verifySessionExpiry();
 await verifySignIn();
 await verifyFirstRun('light');
 await verifyFirstRun('dark');
}


"use strict";

"use strict";

async function verifyAdministratorSetup(session) {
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
  await page.goto(address + '/setup');
  assert.equal(await page.title(), 'Caffoot Lite — Infrastructure, Simplified.', 'Setup browser tab must use Caffoot branding');
  assert.equal(await page.locator('link[rel="icon"]').getAttribute('href'), '/assets/favicon.ico', 'Sign-in and first-run setup must declare the existing Caffoot favicon');
  assert.equal(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'), '/assets/apple-touch-icon.png', 'Sign-in and first-run setup must declare the existing touch icon');
  const faviconResponse = await page.request.get(address + '/assets/favicon.ico');
  assert.equal(faviconResponse.status(), 200, 'Existing Caffoot favicon should be served to browsers');
  await page.locator('.brand-side .brand-logo[src="/assets/caffoot-icon-1024.png"]').waitFor();
  assert.equal(await page.locator('.brand-content h2').innerText(), 'Simplicity in everything.');
  assert.equal(await page.locator('.brand-tagline-detail').innerText(), 'Your infrastructure. Your users. Your data.');
  assert.ok((await page.locator('main').evaluate(el => getComputedStyle(el).fontFamily)).includes('Inter'), 'First-run setup must use the approved Inter font stack');
  await page.setViewportSize({
    width: 375,
    height: 812
  });
  assert.ok(await page.locator('main').evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= window.innerWidth;
  }), 'Branded setup panel must fit a narrow screen');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.locator('#welcome-flow:not([hidden])').waitFor();
  assert.ok(await page.getByRole('heading', {
    name: 'Create Your Administrator'
  }).isVisible(), 'Approved first-run welcome must explain the administrator step');
  await page.locator('#get-started').click();
  await page.waitForFunction(() => document.querySelector('#auth-heading')?.textContent === 'Create Your Administrator');
  await page.locator('#username').fill('owner');
  await page.locator('#password').fill(password);
  await page.locator('#confirm-password').fill(password);
  await page.locator('#submit').click();
  await page.locator('#enrolment:not([hidden])').waitFor();
  const secret = (await page.locator('#secret').textContent()).trim();
  assert.ok(secret.length >= 16, 'MFA enrolment secret missing');
  await page.waitForFunction(() => {
    const img = document.querySelector('#setup-qr img');
    return img && img.complete && img.naturalWidth > 0;
  });
  await page.locator('#code').fill(mfaCode(secret));
  await page.locator('#submit').click();
  await page.locator('#setup-complete:not([hidden])').waitFor();
  await page.locator('#setup-continue-sign-in').click();
  await page.getByText('MFA enrolled. Sign in to continue.').waitFor();
  assert.ok((await page.locator('#code').inputValue()) === '', 'Returned sign-in must not retain the enrolment verification code');
  assert.ok((await page.locator('#confirm-password').inputValue()) === '', 'Enrolment-only password confirmation must be cleared');
  assert.ok((await page.locator('#secret').textContent()) === '', 'The completed enrolment must remove the setup seed from the page');
  assert.equal(await page.locator('#setup-qr').locator('*').count(), 0, 'The completed enrolment must remove the setup QR code');
  assert.ok(await page.locator('#code-field').evaluate(el => el.hidden), 'Authenticator code should be hidden before sign-in');
  await page.locator('#submit').click();
  await page.locator('#code-field:not([hidden])').waitFor();
  await page.locator('#code').fill(mfaCode(secret));
  await page.waitForURL('**/inventory');
  // This regression checks existing enabled inventory; fresh installations start off.
  await page.evaluate(async () => {
    const session = await (await fetch('/api/session')).json();
    for (const feature of ['devices', 'ipam', 'racks']) {
      const response = await fetch('/api/settings/features', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': session.csrf_token
        },
        body: JSON.stringify({
          feature,
          enabled: true
        })
      });
      if (!response.ok) throw Error('Unable to enable regression inventory');
    }
  });
  // The document load can finish before the inventory's asynchronous bootstrap.
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.reload();
}

"use strict";

"use strict";

async function verifyGuidedPasswordRecovery(session) {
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

  // An unauthenticated page must show the same next step for every neutral result.
  const publicContext = await context.browser().newContext({
    ignoreHTTPSErrors: true
  });
  const signIn = await publicContext.newPage();
  signIn.on('pageerror', error => errors.push(error.message));
  await signIn.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, route => route.abort());
  let requestFails = false,
    resetFails = true,
    requests = [],
    requestGate = null,
    releaseRequest;
  await signIn.route('**/api/recovery/request', async route => {
    requests.push(route.request().postDataJSON());
    if (requestGate) await requestGate;
    return route.fulfill(requestFails ? {
      status: 503,
      json: {
        error: 'Service unavailable'
      }
    } : {
      json: {
        message: 'If recovery is available, instructions will be emailed. Otherwise, contact your Caffoot Lite administrator.',
        challengeId: 'f'.repeat(64)
      }
    });
  });
  await signIn.route('**/api/recovery/confirm', route => {
    assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(), ['challengeId', 'mfa_code', 'password', 'token']);
    return route.fulfill(resetFails ? {
      status: 400,
      json: {
        error: 'Invalid or expired confirmation'
      }
    } : {
      json: {
        status: 'Password updated; sign in with your authenticator if required'
      }
    });
  });
  await signIn.goto(address + '/');
  await signIn.locator('#auth-heading').filter({
    hasText: 'Welcome Back'
  }).waitFor();
  await signIn.getByText('Forgot Password?', {
    exact: true
  }).click();
  await signIn.locator('#recovery-request-form input').fill('fictional-user');
  requestGate = new Promise(resolve => {
    releaseRequest = resolve;
  });
  const pendingResponse = signIn.waitForResponse(response => response.url().endsWith('/api/recovery/request'));
  await signIn.locator('#recovery-request-form button').click();
  assert.match(await signIn.locator('#recovery-message').textContent(), /Requesting recovery/);
  assert.ok(await signIn.locator('#recovery-request-form button').isDisabled());
  assert.equal(await signIn.locator('#recovery-request-form').getAttribute('aria-busy'), 'true');
  assert.ok(await signIn.locator('#recovery-message').evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  }));
  await signIn.locator('#recovery-back').click();
  releaseRequest();
  await pendingResponse;
  requestGate = null;
  assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
  assert.ok(await signIn.locator('#form').isVisible());
  for (const [width, height] of [[1440, 950], [1280, 800], [900, 800], [768, 800], [730, 800], [390, 844], [320, 700]]) for (const dark of [false, true]) {
    await signIn.setViewportSize({
      width,
      height
    });
    await signIn.goto(address + '/');
    await signIn.bringToFront();
    await signIn.locator('#auth-heading').filter({
      hasText: 'Welcome Back'
    }).waitFor();
    await signIn.evaluate(dark => {
      localStorage.setItem('caffoot_theme_preference', dark ? 'dark' : 'light');
      applySignInTheme();
    }, dark);
    await signIn.addStyleTag({
      content: '.screen{animation:none!important}'
    });
    assert.equal(await signIn.locator('.brand-tagline-heading').textContent(), 'Simplicity in everything.');
    assert.equal(await signIn.locator('.brand-tagline-detail').textContent(), 'Your infrastructure. Your users. Your data.');
    assert.ok(await signIn.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const lines = await signIn.locator('.brand-tagline-detail').evaluate(el => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    assert.equal(lines, 1);
    await signIn.getByText('Forgot Password?', {
      exact: true
    }).click();
    assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
    assert.ok(await signIn.locator('#form').isHidden());
    await signIn.locator('#recovery-request-form input').fill('fictional-user');
    await signIn.locator('#recovery-request-form button').click();
    await signIn.locator('#recovery-confirm-form').waitFor();
    assert.ok(await signIn.locator('#form').isHidden());
    assert.equal(await signIn.locator('#recovery-message').getAttribute('role'), 'status');
    assert.ok(await signIn.locator('#recovery-message').evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    }));
    assert.equal(await signIn.locator('#recovery-confirm-form input[name="token"]').evaluate(el => el === document.activeElement), true);
    const recoveryCode = signIn.locator('#recovery-confirm-form input[name="token"]');
    assert.equal(await recoveryCode.getAttribute('maxlength'), '8');
    assert.equal(await recoveryCode.getAttribute('inputmode'), 'numeric');
    await recoveryCode.evaluate(el => {
      const clipboard = new DataTransfer();
      clipboard.setData('text', ' 00001234\n');
      el.dispatchEvent(new ClipboardEvent('paste', {
        clipboardData: clipboard,
        bubbles: true,
        cancelable: true
      }));
    });
    assert.equal(await recoveryCode.inputValue(), '00001234');
    await signIn.locator('#recovery-confirm-form input[name="password"]').fill('Fictional reset password');
    await signIn.locator('#recovery-confirm-form input[name="confirmPassword"]').fill('Fictional reset password');
    await signIn.locator('#recovery-confirm-form button').click();
    await signIn.locator('#recovery-message').filter({
      hasText: 'Invalid or expired'
    }).waitFor();
    await signIn.locator('#recovery-back').click();
    assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
    assert.equal(await signIn.locator('#recovery-confirm-form input[name="password"]').inputValue(), '');
    if (width === 1440 || width === 390) {}
    await signIn.evaluate(() => document.documentElement.style.fontSize = '200%');
    assert.ok(await signIn.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await signIn.evaluate(() => {
      document.documentElement.style.fontSize = '';
      const sizes = [...document.querySelectorAll('.auth-shell *')].map(el => [el, getComputedStyle(el).fontSize]);
      sizes.forEach(([el, size]) => {
        el.style.fontSize = parseFloat(size) * 2 + 'px';
      });
    });
    assert.ok(await signIn.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Doubled Sign In text must fit ' + width);
  }
  requestFails = true;
  await signIn.getByText('Forgot Password?', {
    exact: true
  }).click();
  await signIn.locator('#recovery-request-form input').fill('fictional-user');
  await signIn.locator('#recovery-request-form button').click();
  await signIn.locator('#recovery-message').filter({
    hasText: 'Service unavailable'
  }).waitFor();
  assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
  requestFails = false;
  await signIn.locator('#recovery-request-form button').click();
  await signIn.locator('#recovery-confirm-form').waitFor();
  await signIn.locator('#recovery-resend').click();
  assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
  await signIn.locator('#recovery-request-form button').click();
  await signIn.locator('#recovery-confirm-form').waitFor();
  resetFails = false;
  await signIn.locator('#recovery-confirm-form input[name="token"]').fill('00001234');
  await signIn.locator('#recovery-confirm-form input[name="password"]').fill('Fictional reset password');
  await signIn.locator('#recovery-confirm-form input[name="confirmPassword"]').fill('Fictional reset password');
  await signIn.locator('#recovery-confirm-form button').click();
  await signIn.locator('#recovery-message').filter({
    hasText: 'Password updated'
  }).waitFor();
  assert.ok(await signIn.locator('#recovery-confirm-form').isHidden());
  assert.equal(await signIn.locator('#recovery-confirm-form input[name="password"]').inputValue(), '');
  assert.ok(requests.every(payload => Object.keys(payload).length === 1 && 'username' in payload));
  await publicContext.close();
}

"use strict";

async function verifyPublicSignInTheme(session) {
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
  const {
    measurePresentation: measure
  } = require('../settings/navigation.cjs');
  const screens = [['dashboard', 'dashboard'], ['my-account', 'account'], ['settings', 'settings'], ['devices-overview', 'devices', 'overview'], ['device-inventory', 'devices', 'inventory'], ['device-editor', 'devices', 'overview', 'editor'], ['device-management', 'devices', 'manufacturers'], ['ipam', 'ipam'], ['racks', 'racks'], ['users', 'users'], ['audit', 'audit']];
  const baseline = false;
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    const anonymous = await context.browser().newContext({
      ignoreHTTPSErrors: true,
      viewport: {
        width,
        height: width === 1440 ? 950 : 844
      }
    });
    await anonymous.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, r => r.abort());
    await anonymous.addInitScript(theme => localStorage.setItem('caffoot_theme_preference', theme), theme);
    const login = await anonymous.newPage();
    await login.goto('https://127.0.0.1:8080/setup');
    await login.locator('#form:not([hidden])').waitFor();
    const loginValues = await measure(login);
    assert.equal(loginValues.dark, theme === 'dark', 'Public sign-in theme');
    {
      await login.bringToFront();
      for (const [preference, scheme, expected] of [['system', 'dark', true], ['system', 'light', false], ['light', 'dark', false], ['dark', 'light', true]]) {
        await login.evaluate(preference => {
          localStorage.setItem('caffoot_theme_preference', preference);
          applySignInTheme();
        }, preference);
        await login.emulateMedia({
          colorScheme: scheme
        });
        await login.waitForFunction(expected => document.documentElement.classList.contains('dark') === expected, expected, {
          timeout: 4000
        });
      }
    }
    await anonymous.close();
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await main();},
async()=>{await run(verifyAdministratorSetup,{fresh:true});},
async()=>{await run(verifyGuidedPasswordRecovery,{});},
async()=>{await run(verifyPublicSignInTheme);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
