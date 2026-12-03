// Functional browser checks for settings.

"use strict";

"use strict";

async function verifySettingsAndEmail(session) {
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
  await page.locator('#sidebar [data-action="tab-settings"]').click();
  assert.ok(await page.getByRole('heading', {
    name: 'Settings & Data',
    exact: true
  }).isVisible(), 'Settings & Data must use the owner-approved Draft 02 page');
  const settingsTabs = page.locator('.settings-screen .subnav [data-action="select-settings-tab"]');
  const approvedSettingsTabs = ['data', 'email', 'email-templates', 'maintenance', 'features', 'service-desk'];
  assert.equal(await settingsTabs.count(), approvedSettingsTabs.length, 'Settings & Data must contain exactly the six approved tabs');
  for (const tab of approvedSettingsTabs) {
    assert.equal(await page.locator('.settings-screen .subnav [data-action="select-settings-tab"][data-tab="' + tab + '"]').count(), 1, 'Settings & Data must contain exactly one approved tab with this identifier: ' + tab);
  }
  assert.ok(await page.getByRole('heading', {
    name: 'Import Existing Inventory',
    exact: true
  }).isVisible(), 'The approved Import Existing Inventory panel must remain');
  assert.ok(await page.locator('[data-action="next-import-pick"]').isEnabled(), 'Administrator legacy migration picker must remain');

  // Approved email configuration must persist without disclosing its password.
  await page.locator('.settings-screen .subnav [data-tab="email"]').click();
  await page.waitForFunction(() => document.querySelector('#smtp-config-status')?.textContent === 'Not Configured');
  await page.locator('#smtp-settings-form [name="host"]').fill('mail.example.test');
  await page.locator('#smtp-settings-form [name="port"]').fill('587');
  await page.locator('#smtp-settings-form [name="username"]').fill('smtp-owner');
  await page.locator('#smtp-settings-form [name="password"]').fill('test-smtp-browser-password');
  await page.locator('#smtp-settings-form [name="fromName"]').fill('Caffoot Lite');
  await page.locator('#smtp-settings-form [name="fromEmail"]').fill('caffoot@example.test');
  await page.locator('#smtp-settings-form button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('#smtp-config-status')?.textContent === 'Configured');
  const smtpDetails = await page.evaluate(async () => {
    const response = await fetch('/api/settings/email', {
      cache: 'no-store'
    });
    if (!response.ok) throw Error('SMTP configuration not readable');
    return response.json();
  });
  assert.equal(smtpDetails.host, 'mail.example.test');
  assert.equal(smtpDetails.passwordConfigured, true);
  assert.equal(smtpDetails.password, undefined, 'SMTP credentials must never be returned to the browser');
  assert.ok((await page.locator('#smtp-settings-form [name="password"]').inputValue()) === '', 'Saved SMTP passwords must never be reinserted into form fields');
  await page.locator('.settings-screen .subnav [data-tab="maintenance"]').click();
  assert.ok(await page.locator('[data-action="clear-inventory-data"]').isEnabled(), 'Administrator Clear System safeguard must remain');
  const safetyResult = new Promise(resolve => page.once('dialog', async dialog => {
    const message = dialog.message();
    await dialog.accept();
    resolve(message);
  }));
  await page.locator('[data-action="check-inventory-safety"]').click();
  assert.match(await safetyResult, /INVENTORY SAFETY CHECK PASSED/, 'Manual safety check must still reload and validate central inventory');
}

"use strict";

"use strict";

async function verifyCleanStart(session) {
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
  await page.evaluate(() => switchTab('settings'));
  await page.locator('.settings-screen .subnav [data-tab="maintenance"]').click();
  await page.locator('[data-action="clear-inventory-data"]').waitFor();
  page.once('dialog', d => d.accept());
  await page.locator('[data-action="clear-inventory-data"]').click();
  await persisted(page, s => !s.devices.length && !s.subnets.length && !s.racks.length, 'Clean Start');
  await page.reload();
  const clean = await state(page);
  assert.equal(clean.devices.length, 0);
  assert.deepEqual(clean.settings.deviceLocations, ['Unknown']);
  assert.equal(clean.changeHistory.at(-1).reason, 'Clean inventory reset');
  console.log('Confirmed Clean Start persisted with central Change History');
}

"use strict";

"use strict";

async function verifyAboutBranding(session) {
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
  for (const width of [1440, 1280, 390, 320]) for (const dark of [false, true]) {
    await page.setViewportSize({
      width,
      height: 844
    });
    await page.evaluate(dark => {
      caffootSetTheme(dark ? 'dark' : 'light');
      switchTab('account');
      activeAccountSection = 'about';
      renderContent();
    }, dark);
    const tagline = page.locator('.account-panel[data-section="about"] .card-head .sub');
    assert.equal(await tagline.textContent(), 'Simplicity in everything.Your infrastructure. Your users. Your data.');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.locator('.account-panel[data-section="about"] .info-row').count(), 3);
    if (width === 1440 || width === 390) {}
    await page.locator('.account-panel[data-section="about"] .card-head .sub').evaluate(el => {
      const sizes = [el, ...el.querySelectorAll('*')].map(node => [node, getComputedStyle(node).fontSize]);
      sizes.forEach(([node, size]) => {
        node.style.fontSize = parseFloat(size) * 2 + 'px';
      });
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Doubled About tagline must fit ' + width);
  }
}

"use strict";

async function verifyMaintenanceLayout(session) {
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
  async function dismiss() {
    await page.locator('#modal-content .app-modal-close').first().click();
    if (await page.locator('#discard-dialog').isVisible()) await page.locator('[data-action="discard-device-form-changes"]').click();
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
  }
  async function height(selector) {
    const el = page.locator(selector).first();
    await el.waitFor();
    const value = await el.evaluate(e => {
      if (e.classList.contains('caffoot-search-native')) e = e.nextElementSibling.querySelector('.caffoot-search-trigger');
      return {
        height: e.getBoundingClientRect().height,
        font: getComputedStyle(e).fontFamily,
        padding: getComputedStyle(e).padding,
        border: getComputedStyle(e).borderColor
      };
    });
    assert.equal(Math.round(value.height), 42, 'Approved-derived single-line height: ' + selector);
    return value;
  }
  async function checkLayout(name) {

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No document overflow: ' + name);
    const modal = page.locator('#modal-content:visible,.users-management-modal .modal').first();
    let modalBounds = null;
    if (await modal.count()) {
      modalBounds = await modal.evaluate(e => {
        const r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          viewportHeight: innerHeight
        };
      });
      assert.ok(modalBounds.y >= -1 && modalBounds.y + modalBounds.height <= modalBounds.viewportHeight + 1, 'Modal must stay within the actual viewport: ' + name);
    }
    console.log('Checked', name);
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await go('settings');
    await page.locator('.settings-screen [data-tab="maintenance"]').click();
    await page.locator('.settings-maintenance-grid > .card').first().locator('.card-copy').evaluate(e => {
      e.textContent += ' ' + e.textContent.repeat(5);
    });
    const cards = await page.locator('.settings-maintenance-grid > .card').evaluateAll(nodes => nodes.map(e => {
      const r = e.getBoundingClientRect();
      return {
        x: r.x,
        y: r.y,
        height: r.height
      };
    }));
    if (width === 1440) {
      assert.equal(cards[0].y, cards[1].y);
      assert.equal(cards[0].height, cards[1].height);
      assert.equal(cards[2].y, cards[3].y);
      assert.equal(cards[2].height, cards[3].height);
    } else for (let i = 1; i < cards.length; i++) assert.ok(cards[i].y >= cards[i - 1].y + cards[i - 1].height);
    assert.ok(await page.locator('[data-action="clear-inventory-data"]').count());
    assert.ok(await page.getByText('Before considering this operation, make and verify a database backup.', {
      exact: false
    }).count());
    await checkLayout('10-maintenance-rows-' + width);
    await go('audit');
    await page.locator('.audit-tab[data-tab="coverage"]').click();
    // Audit names the Recording Coverage tab "coverage" in the live layout.
    assert.equal(await page.locator('.coverage-footnote,.audit-screen > .foot').count(), 0);
    assert.ok(await page.getByText('V2.1 · PRIVATE ACCEPTANCE', {
      exact: true
    }).count());
    assert.ok(await page.locator('.audit-warn').count());
    await page.locator('.audit-tab[data-tab="activity"]').click();
    await page.locator('[data-action="audit-view-detail"]').first().click();
    const auditClose = page.locator('[data-action="audit-close-detail"]');
    await auditClose.waitFor();
    assert.equal(await auditClose.textContent(), 'Close ×');
    await auditClose.press('Enter');
  }
  assert.deepEqual(errors, []);
}

"use strict";

async function verifyResetCancellation(session) {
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
    await go('settings');
    await page.locator('.settings-screen .subnav [data-tab="maintenance"]').click();
    const before = await page.evaluate(() => JSON.stringify({
      devices: appState.devices,
      racks: appState.racks,
      subnets: appState.subnets
    }));
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('[data-action="clear-inventory-data"]').click();
    assert.equal(await page.evaluate(() => JSON.stringify({
      devices: appState.devices,
      racks: appState.racks,
      subnets: appState.subnets
    })), before, 'Dismissing the protected reset prompt preserves data');
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifySettingsAndEmail,{profile:'empty'});},
async()=>{await run(verifyCleanStart,{profile:'compatibility'});},
async()=>{await run(verifyAboutBranding,{});},
async()=>{await run(verifyMaintenanceLayout);},
async()=>{await run(verifyResetCancellation);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
