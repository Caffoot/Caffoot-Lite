// Exercise the actual sign-in and navigation over HTTPS with isolated fictional accounts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-stage-6-6-sign-in-'));
const port = process.env.CAFFOOT_STAGE_6_6_SIGN_IN_PORT || '8486';
const origin = 'https://127.0.0.1:' + port;
const database = path.join(temporary, 'inventory.sqlite3');
const password = 'Fictional-Batch-One-Password!';
const screenshots = process.env.CAFFOOT_STAGE_6_6_SIGN_IN_SCREENSHOTS;
const throttleScreenshots = process.env.CAFFOOT_THROTTLE_SCREENSHOTS;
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
    if (throttleScreenshots) {
      fs.mkdirSync(throttleScreenshots, {recursive: true});
      const capture = path.join(throttleScreenshots, `sign-in-restricted-${theme}-${width}.png`);
      if (!fs.existsSync(capture)) await page.screenshot({path: capture, fullPage: true});
    }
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
  if (screenshots) {
    fs.mkdirSync(screenshots, {recursive: true});
    for (const [theme, width, height] of [['light', 1440, 960], ['dark', 1440, 960], ['light', 390, 844], ['dark', 390, 844]]) {
      await page.setViewportSize({width, height});
      await page.emulateMedia({colorScheme: theme});
      await page.evaluate(() => localStorage.setItem('caffoot_theme_preference', 'system'));
      await page.reload();
      await page.getByRole('heading', {name: 'Welcome Back'}).waitFor();
      assert.ok(await page.locator('#code-field').isHidden());
      assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), theme === 'dark');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({path: path.join(screenshots, `sign-in-${theme}-${width}.png`)});
      await submitCredentials(page, 'local-admin');
      await page.getByRole('heading', {name: 'Verify Your Identity'}).waitFor();
      assert.ok(await page.locator('#code').isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({path: path.join(screenshots, `authenticator-${theme}-${width}.png`)});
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

run().catch(error => {
  const log = path.join(temporary, 'server.log');
  console.error(error, fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'Server not started');
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
  if (server) server.kill();
  fs.rmSync(temporary, {recursive: true, force: true});
});
