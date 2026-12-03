// Check Supplier management and equipment links in separate isolated databases.
async function verifySupplierManagement(){
// Exercise Supplier management and responsive layout against real HTTPS.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..', '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-suppliers-'));
const database = path.join(temporary, 'inventory.sqlite3');
const origin = 'https://127.0.0.1:8097';
let browser, server, log;
const owner = 'Purchasing Owner', reader = 'Purchasing Reader';
const password = 'Fictional-Supplier-Acceptance-2026!';
function python(source, args = []) {
  const result = spawnSync('python3', ['-c', source, ...args], {cwd: root, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

async function checkDetailsHeader(page, actions, explanation = null) {
  const group = page.locator('.supplier-live .section-page-header > .header > .preview-page-actions');
  assert.deepEqual(await group.getByRole('button').allTextContents(), actions);
  const note = group.locator('.supplier-header-retention');
  if (explanation) assert.match(await note.textContent(), explanation);
  else assert.equal(await note.count(), 0);

  await group.evaluate((element, expectedNote) => {
    const bounds = element.closest('.header').getBoundingClientRect();
    const buttons = [...element.querySelectorAll('button')].map(button => button.getBoundingClientRect());
    if (buttons.some(button => button.left < bounds.left - 1 || button.right > bounds.right + 1))
      throw Error('Supplier Details header actions overflow their container');
    if (innerWidth >= 1200 && buttons.some(button => Math.abs(button.top - buttons[0].top) > 1))
      throw Error('Supplier Details header actions wrap at desktop width');
    if (expectedNote) {
      const note = element.querySelector('.supplier-header-retention').getBoundingClientRect();
      if (note.top < Math.max(...buttons.map(button => button.bottom)) ||
          note.left < bounds.left - 1 || note.right > bounds.right + 1)
        throw Error('Supplier retention explanation does not fit below the header actions');
    }
  }, Boolean(explanation));
}

async function purchaserHasOneSelected(page) {
  return page.locator('#sidebar [aria-current="page"]').evaluateAll(items =>
    items.length === 1 && items[0].dataset.tab === 'purchasing');
}

async function main() {
  const secret = python(`
import sqlite3, sys, time
from backend.schema import initialise_database
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.permissions import create_user
from backend.mfa import code_at
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("PRAGMA foreign_keys=ON")
    initialise_database(db)
    owner, secret = bootstrap_first_admin(db, sys.argv[2], sys.argv[4])
    confirm_admin_mfa(db, owner, code_at(secret, time.time()))
    reader = create_user(db, owner, sys.argv[3], sys.argv[4])
    db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?", (secret, reader))
    db.execute("INSERT INTO account_permission_overrides VALUES(?,'Suppliers','read')", (reader,))
    db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='devices'")
    print(secret)
`, [database, owner, reader, password]);
  log = fs.openSync(path.join(temporary, 'server.log'), 'w');
  server = spawn('python3', ['-c', 'import backend.server as server; server.PORT=8097; server.main()'], {
    cwd: root, stdio: ['ignore', log, log], env: {...process.env, CAFFOOT_DB_PATH: database,
      CAFFOOT_TLS_DIR: path.join(temporary, 'tls'), CAFFOOT_WEB_ADDRESS: origin,
      CAFFOOT_SERVER_ADDRESS: '127.0.0.1', CAFFOOT_HOST: '127.0.0.1', CAFFOOT_PORT: '8097'}
  });
  browser = await chromium.launch({headless: true, executablePath: process.env.CAFFOOT_CHROMIUM_PATH || undefined});
  const contextOptions = {ignoreHTTPSErrors: true, viewport: {width: 1440, height: 1050}};
  const context = await browser.newContext(contextOptions);
  for (let attempt = 0; attempt < 45; attempt++) {
    try { if ((await context.request.get(origin + '/health', {timeout: 600})).ok()) break; } catch (_) {}
    if (server.exitCode !== null) throw Error(fs.readFileSync(path.join(temporary, 'server.log'), 'utf8'));
    await new Promise(resolve => setTimeout(resolve, 125));
  }
  async function login(context, username) {
    const code = python('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))', [secret]);
    const response = await context.request.post(origin + '/api/login', {headers: {Origin: origin},
      data: {username, password, mfa_code: code}});
    assert.equal(response.status(), 200, await response.text());
  }
  await login(context, owner);
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  const button = name => page.getByRole('button', {name, exact: true});
  const dialog = page.locator('#modal-content');
  const modalButton = name => dialog.getByRole('button', {name, exact: true});
  const supplierNav = page.locator('#sidebar [data-tab="suppliers"]');
  async function settings() {
    await page.goto(origin + '/inventory');
    await page.locator('#next-settings-nav').click();
    await page.getByRole('tab', {name: 'Optional Features'}).click();
    await page.locator('#optional-feature-suppliers').waitFor();
  }
  async function toggleFeature(enabled) {
    const control = page.locator('#optional-feature-suppliers');
    const response = page.waitForResponse(result =>
      result.url().endsWith('/api/settings/features') && result.request().method() === 'POST');
    if (!enabled) page.once('dialog', confirmation => confirmation.accept());
    await control.setChecked(enabled, {force: true});
    assert.equal((await response).status(), 200);
    await page.waitForFunction(expected => {
      const input = document.querySelector('#optional-feature-suppliers');
      return input && !input.disabled && input.checked === expected;
    }, enabled);
  }
  await settings();
  assert.equal(await supplierNav.isVisible(), false);
  const lifecycleFeature = page.locator('#optional-feature-equipment-lifecycle');
  assert.equal(await lifecycleFeature.count(), 1, 'Equipment Lifecycle has its own enable switch');
  assert.equal(await lifecycleFeature.isChecked(), false, 'Equipment Lifecycle starts disabled');
  await toggleFeature(true);
  assert.equal(await lifecycleFeature.isChecked(), false, 'Enabling Supplier Management leaves Equipment Lifecycle disabled');
  const purchasingNav = button('Purchasing');
  const itToggle = page.locator('#sidebar [data-group="it"]');
  const purchasingToggle = page.locator('#sidebar [data-group="purchasing"]');
  await purchasingNav.click();
  await page.getByText('No Active Supplier Issues', {exact: true}).waitFor();
  assert.equal(await page.locator('#sidebar [aria-label="Dashboard"]').count(), 0);
  assert.equal(await supplierNav.isVisible(), true);
  await itToggle.press('Space');
  assert.equal(await itToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await supplierNav.isVisible(), true);
  await purchasingToggle.press('Space');
  assert.equal(await purchasingToggle.getAttribute('aria-expanded'), 'false');
  await button('IT').click();
  await page.waitForURL('**/inventory#dashboard');
  assert.equal(await itToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(await purchasingToggle.getAttribute('aria-expanded'), 'false');
  await page.locator('#sidebar [data-tab="devices"]').click();
  await page.locator('#sidebar [data-tab="devices"][aria-current="page"]').waitFor();
  assert.deepEqual(await page.locator('#sidebar [aria-current="page"]').evaluateAll(items => items.map(item => item.dataset.tab)), ['devices']);
  await purchasingNav.click();
  assert.equal(await purchasingToggle.getAttribute('aria-expanded'), 'true');
  await supplierNav.click();
  assert.equal(await page.locator('.supplier-live .tabs').evaluate(nav => getComputedStyle(nav).display), 'flex');
  assert.notEqual(await button('Add Supplier').evaluate(control => getComputedStyle(control).backgroundColor),
    await button('Manage Categories').evaluate(control => getComputedStyle(control).backgroundColor));
  await button('Add Supplier').click();
  await dialog.getByLabel('Supplier Name').fill('Northlight Technology Ltd');
  await dialog.getByLabel('Website').fill('https://example.org');
  await dialog.getByLabel('Supplier Description').fill('Business laptops, network equipment and software licences.');
  await dialog.getByLabel('Address', {exact: true}).fill('42 Bridge Street');
  await dialog.getByLabel('Town / City').fill('Manchester');
  await dialog.getByLabel('Postcode').fill('M1 2AB');
  await dialog.getByLabel('Hardware', {exact: true}).check();
  await dialog.getByLabel('Networking', {exact: true}).check();
  const entries = dialog.locator('[data-supplier-contact-entry]');
  assert.equal(await entries.count(), 1);
  await entries.first().getByLabel('Role / Job Title').fill('Account Manager');
  await modalButton('Add Supplier').click();
  await dialog.getByRole('alert').getByText('Enter a Contact name').waitFor();
  assert.equal(await entries.first().getByLabel('Role / Job Title').inputValue(), 'Account Manager');
  await entries.first().getByLabel('Contact Name').fill('Kim Cooper');
  await entries.first().getByLabel('Telephone Numbers').fill('0161 555 0134\n07700 900201');
  await entries.first().getByLabel('Email Addresses').fill('kim@example.org\nsales@example.org');
  await entries.first().getByLabel('Contact Scope').selectOption('company');
  await modalButton('Add Another Contact').click();
  await entries.nth(1).getByLabel('Contact Name').fill('Jo Patel');
  await entries.nth(1).getByLabel('Role / Job Title').fill('Technical Support');
  await modalButton('Add Supplier').click();
  await page.getByRole('heading', {name: 'Supplier Overview'}).waitFor();
  const supplierUrl = page.url();
  const archiveActions = ['Back To Suppliers', 'Edit Supplier', 'Archive'];
  const retention = /This Supplier has Note history\. Use Archive to retain its records\./;
  await checkDetailsHeader(page, [...archiveActions, 'Delete']);
  await button('Delete').click();
  await dialog.getByRole('heading', {name: 'Delete Supplier?'}).waitFor();
  await modalButton('Cancel').click();
  await checkDetailsHeader(page, [...archiveActions, 'Delete']);
  await page.getByRole('tab', {name: 'Locations', exact: true}).click();
  await button('Add Location').click();
  await dialog.getByLabel('Location Name').fill('Leeds Branch');
  await dialog.getByLabel('Address', {exact: true}).fill('18 Park Row');
  await dialog.getByLabel('Town / City').fill('Leeds');
  await modalButton('Add Location').click();
  const leeds = page.getByRole('article').filter({has: page.getByRole('heading', {name: 'Leeds Branch'})});
  await leeds.waitFor();
  assert.equal(await leeds.getByRole('button', {name: 'Kim Cooper'}).count(), 1);
  await page.getByRole('tab', {name: 'Contacts', exact: true}).click();
  await button('Jo Patel').click();
  await modalButton('Edit Contact').click();
  await dialog.getByLabel('Leeds Branch').check();
  await dialog.getByLabel('Professional / Social Links').fill('Company Profile | https://example.org/support');
  await modalButton('Save Contact').click();
  await dialog.getByRole('link', {name: 'Company Profile'}).waitFor();
  await modalButton('Add Note').click();
  await dialog.getByLabel('Note').fill('Jo coordinates technical support across both offices.');
  await modalButton('Save Note').click();
  const contactNote = 'Jo coordinates technical support across both offices.';
  await dialog.getByText(contactNote).waitFor();
  await modalButton('Edit').click();
  await dialog.getByLabel('Note').fill('Uncommitted correction');
  await page.keyboard.press('Escape');
  await button('Keep Editing').click();
  assert.equal(await dialog.getByLabel('Note').inputValue(), 'Uncommitted correction');
  await modalButton('Cancel').click();
  await button('Discard Changes').click();
  await dialog.getByText(contactNote).waitFor();
  await modalButton('Close').click();
  await page.getByRole('tab', {name: 'Notes & Issues', exact: true}).click();
  await button('Add Supplier Note').click();
  await dialog.getByLabel('Note').fill('Quarterly licensing review takes place in March.');
  await modalButton('Save Note').click();
  await page.getByText('Quarterly licensing review takes place in March.').waitFor();
  await page.getByLabel('Filter Notes By Owner').selectOption('contacts');
  assert.equal(await page.getByText(contactNote).count(), 1);
  assert.equal(await page.getByText('Quarterly licensing review takes place in March.').count(), 0);
  await page.getByLabel('Filter Notes By Owner').selectOption('all');
  await checkDetailsHeader(page, archiveActions, retention);
  await button('Archive').click();
  await modalButton('Archive Supplier').click();
  await button('Reactivate').waitFor();
  await checkDetailsHeader(page, ['Back To Suppliers', 'Edit Supplier', 'Reactivate'], retention);
  await button('Reactivate').click();
  await modalButton('Reactivate Supplier').click();
  await button('Archive').waitFor();
  await checkDetailsHeader(page, archiveActions, retention);
  async function addIssue(title, description, contact) {
    await button('Add Issue').click();
    await dialog.getByRole('heading', {name: 'Add Supplier Issue'}).waitFor();
    assert.equal(await dialog.getByLabel('Issue Status').count(), 0);
    await dialog.getByLabel('Issue Title').fill(title);
    await dialog.getByLabel('Main Description').fill(description);
    if (contact) await dialog.getByLabel(contact, {exact: true}).check();
  }
  await button('Issues').click();
  const supplierIssuesUrl = page.url();
  assert.match(supplierIssuesUrl, /\/notes\/issues$/);
  await addIssue('Damaged monitors', 'Three monitors arrived with cracked screens.', 'Jo Patel');
  await modalButton('Add Issue Category').click();
  await dialog.getByLabel('Category Name').fill('Replacement Parts');
  await modalButton('Save Category').click();
  await dialog.getByRole('button', {name: 'Issue Category', exact: true}).filter({hasText: 'Replacement Parts'}).waitFor();
  await modalButton('Add Issue').click();
  const monitorRow = page.locator('#supplier-issue-rows tr').filter({hasText: 'Damaged monitors'});
  await monitorRow.waitFor();
  assert.match(await monitorRow.innerText(), /Replacement Parts[\s\S]*Jo Patel[\s\S]*Open/);
  await page.getByRole('button', {name: 'Filter Issues By Category', exact: true}).click();
  await page.getByRole('listbox').getByRole('option', {name: 'Warranty', exact: true}).click();
  assert.equal(await monitorRow.count(), 0);
  await page.getByRole('button', {name: 'Filter Issues By Category', exact: true}).click();
  await page.getByRole('listbox').getByRole('option', {name: 'Replacement Parts', exact: true}).click();
  await monitorRow.getByRole('button', {name: 'View Details'}).click();
  await dialog.getByRole('heading', {name: 'Supplier Issue Details'}).waitFor();
  await dialog.getByLabel('Issue Status').selectOption('In Progress');
  await dialog.getByLabel('New Dated Update').fill('The supplier is arranging replacements.');
  await modalButton('Save Issue Changes').click();
  await monitorRow.getByText('In Progress', {exact: true}).waitFor();
  await monitorRow.getByRole('button', {name: 'View Details'}).click();
  await modalButton('Edit').click();
  await dialog.getByLabel('Issue Update').fill('Uncommitted update correction');
  await page.keyboard.press('Escape');
  await button('Keep Editing').click();
  assert.equal(await dialog.getByLabel('Issue Update').inputValue(), 'Uncommitted update correction');
  await modalButton('Cancel').click();
  await button('Discard Changes').click();
  await dialog.getByText('The supplier is arranging replacements.').waitFor();
  await modalButton('Edit').click();
  await dialog.getByLabel('Issue Update').fill('The supplier has confirmed that replacements are being arranged.');
  await modalButton('Save Changes').click();
  await dialog.getByText(/Corrected by Purchasing Owner/).waitFor();
  await dialog.getByLabel('Jo Patel', {exact: true}).uncheck();
  await dialog.getByLabel('Kim Cooper', {exact: true}).check();
  await modalButton('Save Issue Changes').click();
  await monitorRow.getByText('Kim Cooper', {exact: true}).waitFor();
  await page.getByRole('tab', {name: 'Contacts', exact: true}).click();
  await button('Jo Patel').click();
  await dialog.getByText('No Supplier Issues Are Linked To This Contact.').waitFor();
  await modalButton('Close').click();
  await button('Kim Cooper').click();
  await modalButton('View Supplier Issue').click();
  await dialog.getByRole('heading', {name: 'Supplier Issue Details'}).waitFor();
  await modalButton('Cancel').click();
  await dialog.getByRole('heading', {name: 'Kim Cooper'}).waitFor();
  await modalButton('Close').click();

  await page.getByRole('tab', {name: 'Overview', exact: true}).click();
  assert.match(await button(/Active Issues/).innerText(), /1/);
  await button(/Active Issues/).click();
  await button('Manage Issue Categories').click();
  const replacement = dialog.getByRole('row', {name: /Replacement Parts/});
  await replacement.getByRole('button', {name: 'Retire', exact: true}).click();
  await modalButton('Retire Issue Category').click();
  await replacement.getByText('Retired', {exact: true}).waitFor();
  await modalButton('Close').click();
  assert.match(await monitorRow.innerText(), /Replacement Parts \(Retired\)/);
  await button('Filter Issues By Category').click();
  await page.getByRole('listbox').getByRole('option', {name: 'All Categories', exact: true}).click();

  for (const [title, description, status] of [
    ['Missing delivery label', 'The dispatch label is missing from the delivery.', 'Open'],
    ['Incorrect dock model', 'The supplier sent the correct dock model as a replacement.', 'Resolved'],
    ['Invoice credit checked', 'Accounts checked the replacement invoice and accepted the credit.', 'Closed']
  ]) {
    await addIssue(title, description);
    await modalButton('Add Issue').click();
    await button(title).waitFor();
    if (status === 'Open') continue;
    await button(title).click();
    await dialog.getByLabel('Issue Status').selectOption(status);
    await modalButton('Save Issue Changes').click();
    await page.locator('#supplier-issue-rows tr').filter({hasText: title}).getByText(status, {exact: true}).waitFor();
  }

  await button('Purchasing').click();
  const dashboard = page.locator('.purchasing-dashboard');
  await dashboard.waitFor();
  assert.deepEqual(await dashboard.locator('.db-metric strong').allTextContents(), ['1', '1', '1', '1']);
  assert.deepEqual(await dashboard.locator('[data-issue-status] strong').allTextContents(), ['1', '1', '1', '1']);
  assert.deepEqual(await dashboard.locator('.device-table button').allTextContents(), ['Missing delivery label', 'Damaged monitors']);
  await button('Damaged monitors').click();
  await dialog.getByLabel('Issue Title').waitFor();
  assert.equal(await dialog.getByLabel('Main Description').inputValue(), 'Three monitors arrived with cracked screens.');
  await modalButton('Cancel').click();
  await dashboard.locator('section').filter({has: page.getByRole('heading', {name: 'Recent Supplier Issues'})})
    .getByRole('button', {name: 'View All Issues'}).click();
  await page.getByRole('heading', {name: 'Supplier Issues', exact: true}).waitFor();
  await page.locator('#supplier-issue-rows tr').first().waitFor();
  assert.equal(await page.locator('#supplier-issue-rows tr').count(), 4);
  await page.getByLabel('Filter Issues By Status').selectOption('Closed');
  assert.equal(await page.locator('#supplier-issue-rows tr').count(), 1);
  await button('Invoice credit checked').click();
  await dialog.getByLabel('Issue Status').selectOption('Open');
  await modalButton('Save Issue Changes').click();
  await page.getByText('No Issues Match These Filters').waitFor();
  await button('Back To Purchasing Dashboard').click();
  await dashboard.waitFor();
  assert.deepEqual(await dashboard.locator('.db-metric strong').allTextContents(), ['1', '1', '2', '1']);
  await page.getByRole('button', {name: /Open Supplier Issues/}).click();
  await page.getByRole('heading', {name: 'Supplier Issues', exact: true}).waitFor();
  await page.getByLabel('Filter Issues By Status').waitFor();
  assert.equal(await page.getByLabel('Filter Issues By Status').inputValue(), 'Open');
  assert.equal(await page.locator('#supplier-issue-rows tr').count(), 2);
  await page.goBack();
  await dashboard.waitFor();
  await button('Audit Trail').click();
  const audit = page.locator('#activity-results tr').filter({hasText: 'Supplier issue update corrected'});
  await audit.getByRole('button', {name: 'View Details'}).click();
  const auditDetail = page.locator('#audit-detail-body');
  await auditDetail.getByText('The supplier is arranging replacements.', {exact: true}).waitFor();
  await auditDetail.getByText('The supplier has confirmed that replacements are being arranged.', {exact: true}).waitFor();

  const readContext = await browser.newContext(contextOptions);
  await login(readContext, reader);
  const readPage = await readContext.newPage();
  await readPage.goto(supplierUrl);
  await readPage.getByRole('heading', {name: 'Supplier Overview'}).waitFor();
  await checkDetailsHeader(readPage, ['Back To Suppliers']);
  assert.equal(await readPage.locator('#sidebar [data-tab="it-assets"]').isVisible(), false);
  assert.equal(await readPage.locator('#sidebar [data-tab="devices"]').isVisible(), false);
  await readPage.goto(origin + '/inventory#purchasing');
  await readPage.getByRole('button', {name: 'Damaged monitors', exact: true}).click();
  await readPage.getByRole('heading', {name: 'Supplier Issue Details'}).waitFor();
  assert.equal(await readPage.getByRole('button', {name: 'Edit', exact: true}).count(), 0);
  assert.match(await readPage.locator('#modal-content').innerText(), /Three monitors arrived with cracked screens/);
  await readPage.getByRole('button', {name: 'Close', exact: true}).click();
  await readPage.goto(supplierIssuesUrl);
  await readPage.locator('#supplier-issue-rows tr').first().waitFor();
  assert.equal(await readPage.getByRole('button', {name: 'Add Issue', exact: true}).count(), 0);
  await readContext.close();

  await settings();
  await toggleFeature(false);
  await supplierNav.waitFor({state: 'hidden'});
  assert.equal((await context.request.get(origin + '/api/suppliers')).status(), 403);
  assert.equal((await context.request.get(origin + '/api/suppliers/dashboard')).status(), 403);
  assert.equal(await purchasingNav.isVisible(), false);
  await page.goto(origin + '/inventory#purchasing/issues');
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal(await page.getByRole('heading', {name: 'Supplier Issues', exact: true}).count(), 0);
  await settings();
  await toggleFeature(true);
  await button('Purchasing').click();
  await supplierNav.click();
  await button('Manage Categories').click();
  await modalButton('Add Category').click();
  await dialog.getByLabel('Category Name').fill('Cloud Services');
  await modalButton('Add Category').click();
  const cloud = dialog.getByRole('row', {name: /Cloud Services/});
  await cloud.getByRole('button', {name: 'Archive', exact: true}).click();
  await modalButton('Archive Supplier Category').click();
  await cloud.getByText('Archived', {exact: true}).waitFor();
  await cloud.getByRole('button', {name: 'Reactivate', exact: true}).click();
  await modalButton('Reactivate Supplier Category').click();
  await cloud.getByText('Active', {exact: true}).waitFor();
  await modalButton('Close').click();
  await page.getByLabel('Search Suppliers').fill('northlight');
  await button('Filter By Category').click();
  await page.getByRole('listbox').getByRole('option', {name: 'Hardware', exact: true}).click();
  assert.equal(await button('Northlight Technology Ltd').count(), 1);
  assert.deepEqual(errors, []);

  {
    async function checkResponsiveLayout(name, theme, width, height) {
      await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth + 1);
    }
    for (const [width, height] of [[1440, 1050], [390, 844]]) {
      await page.setViewportSize({width, height});
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => caffootSetTheme(theme), theme);
        await page.goto(origin + '/inventory#suppliers');
        await page.reload();
        await button('Northlight Technology Ltd').waitFor();
        {
          await checkResponsiveLayout('directory', theme, width, height);
          await button('Manage Categories').click();
          await checkResponsiveLayout('categories', theme, width, height);
          await modalButton('Close').click();
          await button('Add Supplier').click();
          await checkResponsiveLayout('add-supplier', theme, width, height);
          await modalButton('Add Supplier').scrollIntoViewIfNeeded();
          await checkResponsiveLayout('add-supplier-contact', theme, width, height);
          await modalButton('Cancel').click();
        }
        await button('Northlight Technology Ltd').click();
        await page.getByRole('heading', {name: 'Supplier Overview'}).waitFor();
        await checkDetailsHeader(page, archiveActions, retention);
        await checkResponsiveLayout('overview', theme, width, height);
        for (const tab of ['Locations', 'Contacts', 'Notes & Issues']) {
          await page.getByRole('tab', {name: tab, exact: true}).click();
          await checkDetailsHeader(page, archiveActions, retention);
          await checkResponsiveLayout(tab.toLowerCase(), theme, width, height);
          if (tab === 'Contacts') {
            await button('Jo Patel').click();
            await checkResponsiveLayout('contact-details', theme, width, height);
            await modalButton('Close').click();
          }
        }
        {
          await settings();
          await page.locator('[data-feature-card="suppliers"]').scrollIntoViewIfNeeded();
          await checkResponsiveLayout('optional-features', theme, width, height);
        }
      }
    }
  }
  {
    async function checkResponsiveLayout(name, theme, width, height, fullPage = false) {
      await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth + 1);
      assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), theme === 'dark');
    }
    await page.waitForFunction(() => document.getElementById('toast').classList.contains('opacity-0'));
    for (const [width, height] of [[1440, 1050], [390, 844]]) {
      await page.setViewportSize({width, height});
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => caffootSetTheme(theme), theme);
        await page.goto(origin + '/inventory#purchasing');
        await dashboard.waitFor();
        assert.equal(await dashboard.locator('.db-summary').evaluate(el => getComputedStyle(el).display), 'grid');
        assert.equal(await purchaserHasOneSelected(page), true);
        if (width < 500) {
          const table = dashboard.locator('.purchasing-recent table');
          assert.equal(await table.evaluate(el => getComputedStyle(el).display), 'block');
          assert.equal(await table.locator('tbody').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
          await purchasingToggle.press('Enter');
          assert.equal(await supplierNav.isVisible(), false);
          await purchasingToggle.press('Enter');
          assert.equal(await supplierNav.isVisible(), true);
          await purchasingToggle.evaluate(el => el.blur());
        }
        await checkResponsiveLayout('purchasing-dashboard', theme, width, height, true);
        await dashboard.locator('section').filter({has: page.getByRole('heading', {name: 'Recent Supplier Issues'})})
          .getByRole('button', {name: 'View All Issues'}).click();
        await page.locator('#supplier-issue-rows tr').first().waitFor();
        await checkResponsiveLayout('all-supplier-issues', theme, width, height, true);
        await button('Manage Issue Categories').click();
        await dialog.getByRole('heading', {name: 'Manage Issue Categories'}).waitFor();
        await checkResponsiveLayout('issue-categories', theme, width, height);
        await modalButton('Close').click();
        await page.goto(supplierIssuesUrl);
        await monitorRow.waitFor();
        await checkResponsiveLayout('supplier-issues', theme, width, height, true);
        await button('Add Issue').click();
        await dialog.getByRole('heading', {name: 'Add Supplier Issue'}).waitFor();
        await checkResponsiveLayout('add-issue', theme, width, height);
        await modalButton('Cancel').click();
        await button('Damaged monitors').click();
        await dialog.getByLabel('Issue Title').waitFor();
        await checkResponsiveLayout('issue-details', theme, width, height);
        await dialog.evaluate(modal => modal.scrollTop = modal.scrollHeight);
        await checkResponsiveLayout('issue-update-history', theme, width, height);
        await modalButton('Cancel').click();
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS Supplier workflows and Details header, including Issue correction, status transitions, handover, categories, Purchasing metrics, navigation and access');
}
return main().catch(error => {console.error(error); process.exitCode = 1;}).finally(async () => {
  await browser?.close();
  server?.kill();
  if (log !== undefined) fs.closeSync(log);
  if (process.exitCode) console.error('Isolated server log:', path.join(temporary, 'server.log'));
  else fs.rmSync(temporary, {recursive: true, force: true});
});

}

async function verifyEquipmentSuppliers(){
// Check Supplier links to Devices and stock receipts against real HTTPS.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..', '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-equipment-suppliers-'));
const database = path.join(temporary, 'inventory.sqlite3');
const origin = 'https://127.0.0.1:8098';
const password = 'Fictional-Equipment-Supplier-2026!';
let browser, server, reviewPage;
function python(source, args = []) {
  const result = spawnSync('python3', ['-c', source, ...args], {cwd: root, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}
async function verifyAssignmentDiscard(page, openAssignment, supplier, readAssociations) {
  const dialog = page.locator('[data-supplier-dialog]');
  const chooser = dialog.getByRole('combobox', {name: 'Supplier', exact: true});
  const selectedId = dialog.locator('[data-equipment-supplier-id]');
  const confirmation = page.getByRole('alertdialog', {name: 'Discard Unsaved Changes?'});
  const dismissals = [
    ['Cancel', () => dialog.getByRole('button', {name: 'Cancel', exact: true}).click()],
    ['Escape', async () => {
      await dialog.getByRole('button', {name: 'Confirm Assignment'}).focus();
      await page.keyboard.press('Escape');
    }],
    ['Close', () => dialog.getByRole('button', {name: 'Close Dialog'}).click()],
  ];
  const attemptedSaves = [];
  const recordSave = request => {
    if (request.method() === 'POST' && request.url().startsWith(origin + '/api/suppliers/assign/'))
      attemptedSaves.push(request.url());
  };
  const original = await readAssociations();
  page.on('request', recordSave);
  try {
    for (const [label, dismiss] of dismissals) {
      await openAssignment();
      await chooser.fill(supplier.name);
      await dialog.getByRole('option', {name: supplier.name, exact: true}).click();
      assert.equal(await selectedId.inputValue(), String(supplier.id));

      await dismiss();
      await confirmation.getByRole('button', {name: 'Keep Editing'}).click();
      await confirmation.waitFor({state: 'hidden'});
      assert.equal(await chooser.inputValue(), supplier.name, label + ' must preserve the Supplier name');
      assert.equal(await selectedId.inputValue(), String(supplier.id), label + ' must preserve the canonical Supplier');

      await dismiss();
      await confirmation.getByRole('button', {name: 'Discard Changes'}).click();
      await confirmation.waitFor({state: 'hidden'});
      await dialog.waitFor({state: 'hidden'});
      assert.deepEqual(await readAssociations(), original, label + ' must preserve saved associations');
    }
    assert.deepEqual(attemptedSaves, [], 'Leaving the dialog must send no assignment request');
  } finally {
    page.off('request', recordSave);
  }
}
async function main() {
  const secret = python(`
import sqlite3, sys, time
from backend.schema import initialise_database
from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.permissions import create_user
from backend.mfa import code_at
with sqlite3.connect(sys.argv[1]) as db:
    db.execute("PRAGMA foreign_keys=ON")
    initialise_database(db)
    admin, secret = bootstrap_first_admin(db, 'Owner', sys.argv[2])
    confirm_admin_mfa(db, admin, code_at(secret, time.time()))
    for username, grants in [('Equipment Editor', [('Devices','edit'),('IT Assets','edit')]),
                             ('Device Reader', [('Devices','read')]),
                             ('Supplier Reader', [('Suppliers','read')]),
                             ('Receipt Reader', [('Suppliers','read'),('IT Assets','read')])]:
        actor = create_user(db, admin, username, sys.argv[2])
        db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?", (secret, actor))
        db.executemany("INSERT INTO account_permission_overrides VALUES(?,?,?)",
                       [(actor, section, level) for section, level in grants])
        db.commit()
    db.execute("UPDATE organisation_features SET enabled=1 WHERE feature IN ('devices','it_assets','suppliers')")
    db.execute("INSERT INTO suppliers(name,name_key,website,description) VALUES('Northlight Technology Ltd','northlight technology ltd','','')")
    print(secret)
`, [database, password]);
  const logfile = path.join(temporary, 'server.log');
  const log = fs.openSync(logfile, 'w');
  server = spawn('python3', ['-c', 'import backend.server as server; server.PORT=8098; server.main()'], {
    cwd: root, stdio: ['ignore', log, log], env: {...process.env, CAFFOOT_DB_PATH: database,
      CAFFOOT_TLS_DIR: path.join(temporary, 'tls'), CAFFOOT_WEB_ADDRESS: origin,
      CAFFOOT_SERVER_ADDRESS: '127.0.0.1', CAFFOOT_HOST: '127.0.0.1', CAFFOOT_PORT: '8098'},
  });
  fs.closeSync(log);
  browser = await chromium.launch({headless: true, executablePath: process.env.CAFFOOT_CHROMIUM_PATH || undefined});
  const errors = [];
  async function login(username, route) {
    const context = await browser.newContext({ignoreHTTPSErrors: true, locale: 'en-GB', viewport: {width: 1440, height: 1050}});
    for (let attempt = 0; attempt < 50; attempt++) {
      try { if ((await context.request.get(origin + '/health', {timeout: 500})).ok()) break; } catch (_) {}
      if (server.exitCode !== null) throw Error(fs.readFileSync(logfile, 'utf8'));
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const code = python('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))', [secret]);
    const signedIn = await context.request.post(origin + '/api/login', {headers: {Origin: origin},
      data: {username, password, mfa_code: code}});
    assert.equal(signedIn.status(), 200, await signedIn.text());
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(8000);
    await page.goto(origin + '/inventory' + route);
    await page.locator('#app[aria-busy="false"]').waitFor();
    return {page, context};
  }
  const {page, context} = await login('Owner', '#devices');
  reviewPage = page;
  const post = async (p, route, submit) => {
    const next = p.waitForResponse(response => response.url().endsWith(route) && response.request().method() === 'POST');
    await submit.click();
    const result = await next;
    assert.equal(result.status(), 200, await result.text());
    return {response: await result.json(), payload: result.request().postDataJSON()};
  };
  const deviceForm = page.locator('form[data-device-form]');
  const deviceSupplier = deviceForm.getByRole('combobox', {name: 'Supplier (Optional)'});
  const supplierDialog = page.locator('[data-supplier-dialog]');
  await page.getByRole('button', {name: 'Add Device', exact: true}).click();
  await deviceForm.locator('#dev-name').fill('Meeting Room Laptop');
  await deviceForm.locator('#dev-type').selectOption('Laptop');
  await deviceForm.locator('#dev-location').selectOption('Unknown');
  assert.match(await deviceSupplier.locator('xpath=ancestor::div[contains(@class,"form-section-card")]').locator('h3').textContent(), /Device Identity/);
  await deviceSupplier.fill('Northlight Technology Ltd');
  await deviceForm.getByRole('button', {name: '+ Add Supplier', exact: true}).click();
  await supplierDialog.getByLabel('Supplier Name').fill('Unsaved Company');
  await page.keyboard.press('Escape');
  await page.locator('#discard-dialog [data-action="discard-device-form-changes"]').click();
  assert.equal(await deviceForm.locator('#dev-name').inputValue(), 'Meeting Room Laptop');
  assert.equal(await deviceSupplier.inputValue(), 'Northlight Technology Ltd');

  const direct = await post(page, '/api/devices/create', page.locator('.device-review-footer [type="submit"]'));
  assert.deepEqual(direct.payload.supplier, {text: 'Northlight Technology Ltd'});
  await page.locator('#modal-container.hidden').waitFor({state: 'attached'});
  const state = async () => (await context.request.get(origin + '/api/inventory/state')).json();
  const device = (await state()).devices.find(record => record.name === 'Meeting Room Laptop');
  await page.evaluate(id => openDeviceModal(id), device.id);
  await deviceSupplier.waitFor();
  await deviceForm.getByRole('button', {name: '+ Add Supplier', exact: true}).click();
  await supplierDialog.getByLabel('Supplier Name').fill('Dockland Equipment Ltd');
  await supplierDialog.getByRole('button', {name: 'Add Another Contact'}).click();
  assert.equal(await supplierDialog.locator('[data-supplier-contact-entry]').count(), 2);
  const company = await post(page, '/api/suppliers', supplierDialog.getByRole('button', {name: 'Add Supplier', exact: true}));
  await deviceSupplier.waitFor();
  assert.equal(await deviceSupplier.inputValue(), 'Dockland Equipment Ltd');
  assert.equal(await deviceForm.locator('#dev-name').inputValue(), 'Meeting Room Laptop');
  const edit = await post(page, '/api/devices/edit/save', page.locator('.device-review-footer [type="submit"]'));
  assert.deepEqual(edit.payload.supplier, {id: company.response.id});
  await page.locator('#modal-container.hidden').waitFor({state: 'attached'});
  await page.evaluate(id => duplicateDevice(id), device.id);
  assert.equal(await deviceSupplier.inputValue(), '');
  await page.evaluate(() => closeModal(true));

  const editor = await login('Equipment Editor', '#it-assets');
  await editor.page.getByRole('tab', {name: 'Receive Stock', exact: true}).click();
  const receiptForm = editor.page.locator('#stock-receipt-form');
  await receiptForm.locator('#stock-category').selectOption('Keyboard');
  await receiptForm.locator('#stock-model').fill('USB Keyboards');
  await receiptForm.locator('#stock-quantity').fill('50');
  const receiptSupplier = receiptForm.getByRole('combobox', {name: 'Supplier (Optional)'});
  assert.equal(await receiptForm.getByRole('button', {name: '+ Add Supplier', exact: true}).count(), 0);
  await receiptSupplier.fill('Northlight');
  await editor.page.getByRole('option', {name: 'Northlight Technology Ltd'}).waitFor();
  await receiptSupplier.press('ArrowDown');
  await receiptSupplier.press('Enter');
  assert.equal(await receiptSupplier.inputValue(), 'Northlight Technology Ltd');
  const receipt = await post(editor.page, '/api/it-assets/receive', receiptForm.getByRole('button', {name: 'Record Receipt'}));
  assert.equal(receipt.payload.supplierId, 1);
  await editor.page.getByRole('tab', {name: 'Issue Equipment', exact: true}).click();
  assert.equal(await editor.page.getByRole('combobox', {name: 'Supplier (Optional)'}).count(), 0);

  const reader = await login('Device Reader', '#devices');
  await reader.page.evaluate(id => openDeviceDetailView(id), device.id);
  await reader.page.getByText('Dockland Equipment Ltd', {exact: true}).waitFor();
  assert.equal(await reader.page.getByRole('button', {name: 'View Supplier'}).count(), 0);
  assert.equal(await reader.page.locator('[data-select-device-supplier]').count(), 0);
  await page.evaluate(() => { activeDeviceDetailsTab = 'inventory'; switchTab('devices'); });
  const openDeviceAssignment = async () => {
    await page.getByRole('checkbox', {name: 'Select Meeting Room Laptop'}).check();
    await page.getByRole('button', {name: 'Assign Supplier'}).click();
  };
  await verifyAssignmentDiscard(page, openDeviceAssignment, {id: 1, name: 'Northlight Technology Ltd'}, async () =>
    (await state()).deviceSuppliers);
  await openDeviceAssignment();
  await supplierDialog.getByText('1 selected Device').waitFor();
  assert.match(await supplierDialog.innerText(), /will be replaced/);
  await supplierDialog.getByRole('combobox', {name: 'Supplier'}).fill('Northlight');
  await supplierDialog.getByRole('option', {name: 'Northlight Technology Ltd'}).click();
  const assignment = await post(page, '/api/suppliers/assign/devices',
    supplierDialog.getByRole('button', {name: 'Confirm Assignment'}));
  assert.equal(assignment.response.updated, 1);
  assert.equal((await state()).deviceSuppliers[device.id].id, 1);

  await editor.page.getByRole('tab', {name: 'Receipt History'}).click();
  const stockRow = editor.page.locator('#stock-receipt-' + receipt.response.receiptId);
  const openReceiptAssignment = async () => {
    await stockRow.getByRole('checkbox').check();
    await editor.page.getByRole('button', {name: 'Assign Supplier'}).click();
  };
  await verifyAssignmentDiscard(editor.page, openReceiptAssignment, company.response, async () => {
    const response = await editor.context.request.get(origin + '/api/it-assets/stock/' + receipt.response.stockItemId);
    assert.equal(response.status(), 200);
    return (await response.json()).receipts;
  });
  await stockRow.getByRole('button', {name: 'Remove Supplier Association'}).click();
  const receiptDialog = editor.page.locator('[data-supplier-dialog]');
  assert.match(await receiptDialog.innerText(), /retains the original receipt/);
  await post(editor.page, '/api/suppliers/assign/receipts', receiptDialog.getByRole('button', {name: 'Confirm Removal'}));
  await stockRow.getByRole('button', {name: 'Link Supplier'}).waitFor();
  assert.match(await stockRow.innerText(), /Northlight Technology Ltd/);
  await openReceiptAssignment();
  await receiptDialog.getByRole('combobox', {name: 'Supplier'}).fill('Northlight');
  await receiptDialog.getByRole('option', {name: 'Northlight Technology Ltd'}).click();
  await post(editor.page, '/api/suppliers/assign/receipts', receiptDialog.getByRole('button', {name: 'Confirm Assignment'}));
  await stockRow.getByText('Linked Supplier: Northlight Technology Ltd').waitFor();
  await page.goto(origin + '/inventory#suppliers/1/overview');
  const quantity = page.getByRole('button', {name: '51 Supplier Equipment'});
  await quantity.waitFor();
  await quantity.click();
  const rows = page.locator('#supplier-equipment-rows tr');
  assert.equal(await rows.count(), 2);
  await page.getByText('2 Visible Records').waitFor();
  const type = page.getByLabel('Equipment Type');
  await type.selectOption('Keyboard');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.first().innerText(), /USB Keyboards.*IT Assets Receipt/s);
  await rows.getByRole('button', {name: 'View Receipt'}).click();
  const receiptRow = page.locator('#stock-receipt-' + receipt.response.receiptId);
  await receiptRow.waitFor();
  await page.waitForFunction(id => document.activeElement.id === id, 'stock-receipt-' + receipt.response.receiptId);
  await page.goBack();
  await page.getByRole('tab', {name: 'Supplied Equipment', selected: true}).waitFor();
  await page.getByRole('button', {name: 'View Device'}).click();
  await page.locator('.device-details-dialog').getByRole('heading', {name: 'Meeting Room Laptop'}).waitFor();
  await page.goBack();
  await page.getByRole('tab', {name: 'Supplied Equipment', selected: true}).waitFor();
  assert.equal(await page.locator('#modal-container:not(.hidden)').count(), 0);

  const suppliersOnly = await login('Supplier Reader', '#suppliers/1/equipment');
  await suppliersOnly.page.getByRole('tab', {name: 'Overview', selected: true}).waitFor();
  assert.equal(await suppliersOnly.page.getByRole('tab', {name: 'Supplied Equipment'}).count(), 0);
  assert.equal(await suppliersOnly.page.getByRole('button', {name: /Supplier Equipment/}).count(), 0);
  const receiptsOnly = await login('Receipt Reader', '#suppliers/1/overview');
  await receiptsOnly.page.getByRole('button', {name: '50 Supplier Equipment'}).click();
  assert.equal(await receiptsOnly.page.locator('#supplier-equipment-rows tr').count(), 1);
  assert.deepEqual(await receiptsOnly.page.getByLabel('Equipment Type').locator('option').allTextContents(),
    ['All Equipment Types', 'Keyboard']);
  await receiptsOnly.page.getByRole('button', {name: 'View Receipt'}).click();
  await receiptsOnly.page.locator('#stock-receipt-' + receipt.response.receiptId).waitFor();
  assert.equal(await receiptsOnly.page.getByRole('button', {name: 'Change Supplier'}).count(), 0);
  const session = await (await context.request.get(origin + '/api/session')).json();
  async function apiPost(route, data) {
    const response = await context.request.post(origin + route, {data,
      headers: {Origin: origin, 'X-CSRF-Token': session.csrf_token}});
    assert.equal(response.status(), 200, await response.text());
    return response.json();
  }
  async function setSuppliers(enabled) {
    await apiPost('/api/settings/features', {feature: 'suppliers', enabled, confirmDisable: !enabled});
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
  }
  await page.goto(origin + '/inventory#devices');
  await setSuppliers(false);
  await page.evaluate(id => openDeviceModal(id), device.id);
  await deviceForm.waitFor();
  assert.equal(await deviceForm.locator('#dev-supplier').count(), 0);
  await deviceForm.locator('#dev-name').fill('Meeting Room Laptop Renamed');
  const unrelated = await post(page, '/api/devices/edit/save', page.locator('.device-review-footer [type="submit"]'));
  assert.equal(Object.hasOwn(unrelated.payload, 'supplier'), false);
  await page.locator('#modal-container.hidden').waitFor({state: 'attached'});
  assert.equal(Object.hasOwn(await state(), 'deviceSuppliers'), false);

  await page.goto(origin + '/inventory#it-assets');
  await page.getByRole('tab', {name: 'Receive Stock', exact: true}).click();
  const ownerReceipt = page.locator('#stock-receipt-form');
  await ownerReceipt.getByRole('button', {name: 'Receive More Of An Existing Item'}).click();
  await ownerReceipt.locator('#stock-existing').selectOption(receipt.response.stockItemId);
  const legacySupplier = ownerReceipt.getByLabel('Supplier (Optional)');
  assert.equal(await legacySupplier.getAttribute('role'), null);
  await legacySupplier.fill('Invoice Name as Recorded');
  const offReceipt = await post(page, '/api/it-assets/receive', ownerReceipt.getByRole('button', {name: 'Record Receipt'}));
  assert.equal(Object.hasOwn(offReceipt.payload, 'supplierId'), false);
  const offRow = page.locator('#stock-receipt-' + offReceipt.response.receiptId);
  await offRow.getByText('Invoice Name as Recorded').waitFor();
  assert.equal(await offRow.getByRole('button', {name: 'Link Supplier'}).count(), 0);

  await setSuppliers(true);
  assert.equal((await state()).deviceSuppliers[device.id].id, 1);
  await apiPost('/api/devices/create', {record: {id: 'example-switch', name: 'Workshop Switch', type: 'Switch'}});
  await page.getByRole('tab', {name: 'Receive Stock', exact: true}).click();
  await ownerReceipt.locator('#stock-model').fill('USB Keyboards');
  await ownerReceipt.locator('#stock-quantity').fill('25');
  await ownerReceipt.locator('#stock-notes').fill('Second delivery, for the upstairs training room.');
  await ownerReceipt.getByLabel('Supplier (Optional)').fill('Draft invoice name');
  await ownerReceipt.getByRole('button', {name: '+ Add Supplier'}).click();
  await supplierDialog.getByLabel('Supplier Name').fill('Unfinished Receipt Supplier');
  await supplierDialog.getByRole('button', {name: 'Cancel', exact: true}).click();
  await page.getByRole('button', {name: 'Discard Changes'}).click();
  assert.equal(await ownerReceipt.locator('#stock-quantity').inputValue(), '25');
  assert.equal(await ownerReceipt.getByLabel('Supplier (Optional)').inputValue(), 'Draft invoice name');
  await ownerReceipt.getByRole('button', {name: '+ Add Supplier'}).click();
  await supplierDialog.getByLabel('Supplier Name').fill('Harbourside Supplies Ltd');
  await post(page, '/api/suppliers', supplierDialog.getByRole('button', {name: 'Add Supplier', exact: true}));
  assert.equal(await ownerReceipt.getByLabel('Supplier (Optional)').inputValue(), 'Harbourside Supplies Ltd');
  assert.equal(await ownerReceipt.locator('#stock-notes').inputValue(), 'Second delivery, for the upstairs training room.');
  assert.equal(await ownerReceipt.locator('#stock-model').inputValue(), 'USB Keyboards');
  await ownerReceipt.getByRole('button', {name: 'Cancel', exact: true}).click();
  await page.getByRole('button', {name: 'Discard Changes'}).click();

  {
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await checkSupplierLayouts(page, device.id, receipt.response);
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Cancel, Escape and Close preserve a selected Supplier on Keep Editing and leave saved Device and receipt associations intact on Discard Changes.');
  console.log('PASS: disabled-Suppliers edit preserves a Device association; receipt text and Add Supplier draft return work.');
  console.log('PASS: Supplier Equipment counts, filters, canonical drill-down and Back, restricted views.');
  console.log('PASS: real Device and receipt fields, explicit selection, Supplier creation and discard, preserved drafts, duplicate blank, read-only name, and confirmed assignments and removal in the existing lists.');
}
async function checkSupplierLayouts(page, deviceId, receipt) {
  async function checkResponsiveLayout(scene, theme, {fullPage = false} = {}) {
    assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dark')), theme === 'dark');
    if (fullPage) await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    assert.equal(overflow, false, scene + ' overflows the workspace');
  }
  const main = page.locator('#main-content');
  const assignment = page.locator('[data-supplier-dialog]');
  for (const [width, height] of [[1440, 1050], [390, 844]]) {
    await page.setViewportSize({width, height});
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => caffootSetTheme(value), theme);
      await page.goto(origin + '/inventory#devices');
      await main.getByRole('tab', {name: 'Device Inventory', exact: true}).click();
      const panel = main.locator('[data-device-panel="inventory"]');
      assert.deepEqual(await panel.locator('thead th').allTextContents(),
        ['Select', 'Name', 'Type', 'Location Area', 'Primary IP', 'Status', 'Hardware', 'Actions']);
      await panel.getByRole('checkbox', {name: 'Select Meeting Room Laptop Renamed'}).check();
      await panel.getByRole('checkbox', {name: 'Select Workshop Switch'}).check();
      await panel.getByRole('button', {name: 'Assign Supplier'}).scrollIntoViewIfNeeded();
      await checkResponsiveLayout('device-inventory', theme, {fullPage: true});
      await panel.getByRole('button', {name: 'Assign Supplier'}).click();
      await assignment.getByText('2 selected Devices').waitFor();
      await assignment.getByRole('button', {name: 'Cancel', exact: true}).focus();
      await page.mouse.move(0, 0);
      assert.equal(await assignment.getByRole('button', {name: 'Confirm Assignment'}).evaluate(
        button => getComputedStyle(button).backgroundColor), 'rgb(237, 133, 50)');
      await checkResponsiveLayout('device-assignment', theme);
      await assignment.getByRole('button', {name: 'Cancel', exact: true}).click();
      assert.equal(await page.locator('#discard-dialog').count(), 0);
      await assignment.waitFor({state: 'hidden'});

      await page.evaluate(id => openDeviceModal(id), deviceId);
      const deviceForm = page.locator('form[data-device-form]');
      const identity = deviceForm.getByRole('heading', {name: 'Device Identity', exact: false});
      await identity.waitFor();
      const deviceSupplier = deviceForm.getByRole('combobox', {name: 'Supplier (Optional)'});
      assert.equal(await deviceSupplier.inputValue(), 'Northlight Technology Ltd');
      assert.equal(await identity.locator('xpath=..').locator('#dev-supplier').count(), 1);
      assert.equal(await identity.locator('xpath=..').locator('#dev-manufacturer,#dev-model').count(), 0);
      await deviceForm.getByRole('button', {name: '+ Add Supplier'}).scrollIntoViewIfNeeded();
      await checkResponsiveLayout('device-identity', theme);
      await page.evaluate(() => closeModal(true));

      await page.goto(origin + '/inventory#it-assets');
      await main.getByRole('tab', {name: 'Receive Stock', exact: true}).click();
      const form = main.locator('#stock-receipt-form');
      await form.getByRole('button', {name: 'Receive More Of An Existing Item'}).click();
      await form.locator('#stock-existing').selectOption(receipt.stockItemId);
      await form.locator('#stock-quantity').fill('25');
      await form.locator('#stock-notes').fill('Second delivery for the upstairs training room.');
      await form.getByRole('combobox', {name: 'Supplier (Optional)'}).fill('Dockland');
      await form.getByRole('option', {name: 'Dockland Equipment Ltd'}).click();
      assert.deepEqual(await form.locator('#stock-quantity,#stock-receivedOn,#stock-supplier,#stock-notes').evaluateAll(
        fields => fields.map(field => field.id)), ['stock-quantity', 'stock-receivedOn', 'stock-supplier', 'stock-notes']);
      assert.deepEqual(await form.locator('.stock-form-actions button').allTextContents(), ['Cancel', 'Record Receipt']);
      await checkResponsiveLayout('receipt-details', theme, {fullPage: true});
      await form.getByRole('button', {name: 'Cancel', exact: true}).click();
      await page.getByRole('button', {name: 'Discard Changes'}).click();

      await main.getByRole('tab', {name: 'Receipt History'}).click();
      const receiptRow = main.locator('#stock-receipt-' + receipt.receiptId);
      assert.deepEqual(await receiptRow.locator('xpath=ancestor::table').locator('thead th').allTextContents(),
        ['Select', 'Date / Actor', 'Stock Item', 'Supplier', 'Received', 'Ready', 'Awaiting', 'Checks / Notes']);
      await receiptRow.getByRole('checkbox').check();
      await main.locator('[data-select-receipt-supplier]').first().check();
      if (width === 390) await receiptRow.getByText('Linked Supplier: Northlight Technology Ltd').scrollIntoViewIfNeeded();
      await checkResponsiveLayout('receipt-history', theme, {fullPage: true});
      await main.getByRole('button', {name: 'Assign Supplier'}).click();
      await assignment.getByText('2 selected receipts').waitFor();
      await assignment.getByRole('button', {name: 'Cancel', exact: true}).focus();
      await page.mouse.move(0, 0);
      assert.equal(await assignment.getByRole('button', {name: 'Confirm Assignment'}).evaluate(
        button => getComputedStyle(button).backgroundColor), 'rgb(237, 133, 50)');
      await checkResponsiveLayout('receipt-assignment', theme);
      await assignment.getByRole('button', {name: 'Cancel', exact: true}).click();
      assert.equal(await page.locator('#discard-dialog').count(), 0);
      await assignment.waitFor({state: 'hidden'});

      await page.goto(origin + '/inventory#suppliers/1/overview');
      const metric = main.getByRole('button', {name: '51 Supplier Equipment'});
      await metric.waitFor();
      await checkResponsiveLayout('supplier-overview', theme, {fullPage: true});
      await metric.click();
      await main.getByText('2 Visible Records').waitFor();
      assert.deepEqual(await main.locator('.supplier-equipment-table thead th').allTextContents(),
        ['Equipment Name', 'Source', 'Type', 'Identifier', 'Original Quantity', 'Receipt Date', 'Status', 'Actions']);
      await checkResponsiveLayout('supplied-equipment', theme, {fullPage: true});
      if (width === 390) {
        await main.getByRole('button', {name: 'View Receipt'}).scrollIntoViewIfNeeded();
        await checkResponsiveLayout('supplied-equipment-actions', theme, {fullPage: true});
      }
    }
  }
  console.log('PASS: Supplier-linked responsive layouts.');
}
return main().catch(async error => {
  console.error(error);
  if (reviewPage) console.error(await reviewPage.locator('#modal-content').innerText().catch(() => ''));
  if (fs.existsSync(path.join(temporary, 'server.log'))) console.error(fs.readFileSync(path.join(temporary, 'server.log'), 'utf8').split('\n').slice(-10).join('\n'));
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
  server?.kill();
  fs.rmSync(temporary, {recursive: true, force: true});
});

}

async function main(){
 await verifySupplierManagement();
 await verifyEquipmentSuppliers();
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports=main;
