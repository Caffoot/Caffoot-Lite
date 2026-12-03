// Functional browser checks for dashboard.

"use strict";

"use strict";

async function verifyDashboardControls(session) {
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
  await page.locator('#main-content #v13-rack-search.rack-text-input').waitFor();
  await page.locator('#sidebar [data-action="tab-dashboard"]').click();
  assert.equal(await page.title(), 'Caffoot Lite — Infrastructure, Simplified.', 'Inventory browser tab must use Caffoot branding');
  await page.locator('#app .header-account').waitFor();
  // Verify the approved computed typeface with the locally served Tailwind preflight.
  assert.ok((await page.locator('html').evaluate(el => getComputedStyle(el).fontFamily)).includes('Inter'), 'Inventory, Users, Settings and My account must inherit Inter typography');
  await page.waitForFunction(() => document.querySelector('#page-title')?.textContent === 'Dashboard');
  for (const selector of ['#sidebar', '#page-title', '#main-content']) {
    assert.ok((await page.locator(selector).evaluate(el => getComputedStyle(el).fontFamily)).includes('Inter'), 'Branded inventory typography should apply to ' + selector);
  }

  // Approved Dashboard Draft 02 Overview must use its source cards rather than legacy panels.
  const draft02Overview = page.locator('#main-content #dashboard-panel-overview');
  await draft02Overview.waitFor({
    state: 'visible'
  });
  assert.equal(await draft02Overview.locator('.db-summary > button.db-metric').count(), 4, 'The original Dashboard Overview has four clickable source metric cards');
  assert.ok((await draft02Overview.locator('.db-summary .db-metric-head .iconwrap svg use').count()) === 4, 'Approved metrics must retain the pinned inline SVG symbols');
  assert.equal(await draft02Overview.locator('.db-two > .db-stack > .card.db-card').count(), 6, 'The pinned Overview has three cards in each stack, including live network allocation');
  assert.ok(await draft02Overview.locator('.db-actionrow [data-action="open-device-modal"].btn').isVisible());
  assert.ok(await draft02Overview.locator('.db-actionrow [data-action="open-rack-modal"].btn').isVisible());
  assert.ok(await draft02Overview.locator('.db-actionrow [data-action="tab-ipam"].btn').isVisible());
  assert.equal(await draft02Overview.locator('.db-stack .db-slimrow').count(), 3, 'Empty inventory must preserve the three pinned Inventory Status rows');
  assert.ok(await draft02Overview.locator('.card-head h3').filter({
    hasText: 'Recent Devices'
  }).isVisible());
  console.log('First administrator, MFA, sign-in and direct Dashboard arrival passed');
  assert.equal(await page.locator('#next-dashboard-mfa-notice').count(), 0, 'Enrolled administrators must not see MFA setup guidance');
  assert.equal(await page.locator('#next-dashboard-inventory-health').count(), 0, 'Healthy administrator Dashboard must hide Inventory Health');
  // Dashboard Draft 02 source four-card grid, rack layout and mobile stacking.
  await page.locator('#main-content [data-dashboard-tab="insights"]').click();
  const draft02Insights = page.locator('#main-content #dashboard-panel-insights');
  await draft02Insights.waitFor({
    state: 'visible'
  });
  assert.equal(await draft02Insights.locator('.db-insights-4 > .card.db-card').count(), 4);
  assert.deepEqual(await draft02Insights.locator('.db-insights-4 .card-head h3').allTextContents(), ['IP Address Utilisation', 'Device Status', 'Hardware Distribution', 'Rack Capacity by Face']);
  assert.equal(await draft02Insights.locator('.db-insights-4 .divider').count(), 4);
  assert.ok(await draft02Insights.locator('.db-section.card.db-card .db-grid').isVisible());
  assert.ok(await draft02Insights.locator('.db-section .db-actionrow [data-action="tab-racks"]').isVisible());
  const draft02Viewport = page.viewportSize();
  await page.setViewportSize({
    width: 390,
    height: 844
  });
  const narrowColumns = await draft02Insights.locator('.db-insights-4').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(narrowColumns, 1, 'Approved four insight cards must stack into one mobile column');
  await page.setViewportSize(draft02Viewport);
  await page.locator('#main-content [data-dashboard-tab="overview"]').click();

  // Pinned Dashboard Draft 02 Activity & Alerts component fidelity and live actions.
  await page.locator('#main-content [data-dashboard-tab="activity"]').click();
  const draft02Activity = page.locator('#main-content #dashboard-panel-activity');
  await draft02Activity.waitFor({
    state: 'visible'
  });
  assert.equal(await draft02Activity.locator('.db-summary > .card.db-card').count(), 2, 'Activity summary must use the two original source cards');
  assert.deepEqual(await draft02Activity.locator('.db-summary .card-head h3').allTextContents(), ['Recent Save Events', 'Network Warnings']);
  assert.deepEqual(await draft02Activity.locator('.db-two .card-head h3').allTextContents(), ['Recent Activity', 'Warnings & Attention'], 'Activity and alert filters must be inside the original two card stacks');
  assert.ok(await draft02Activity.locator('.db-filters select#activity-filter[data-dashboard-filter="activity"]').isVisible());
  assert.ok(await draft02Activity.locator('.db-filters select#alert-filter[data-dashboard-filter="alerts"]').isVisible());
  await draft02Activity.locator('#activity-filter').selectOption('devices');
  assert.equal(await draft02Activity.locator('#activity-filter').inputValue(), 'devices', 'Activity filter must retain its selected value after live redraw');
  await draft02Activity.locator('#activity-filter').selectOption('all');
  await draft02Activity.locator('#alert-filter').selectOption('critical');
  assert.equal(await draft02Activity.locator('#alert-filter').inputValue(), 'critical', 'Severity filter must retain its selected value after live redraw');
  await draft02Activity.locator('#alert-filter').selectOption('all');
  // Enabling all three features for this legacy inventory test creates real audited
  // settings changes. Keep those entries visible, rather than asserting an empty history.
  const firstRunHistory = (await state(page)).changeHistory || [];
  const enabledFeatureChanges = new Set(firstRunHistory.filter(entry => entry.reason === 'Optional feature setting changed').flatMap(entry => Array.isArray(entry.changes) ? entry.changes : []).filter(change => change.kind === 'Settings' && change.after?.enabled === true).map(change => change.label));
  assert.deepEqual([...enabledFeatureChanges].sort(), ['devices', 'ipam', 'racks'], 'First-run feature enablement must have genuine saved audit events');
  assert.equal(await draft02Activity.locator('#activity-empty').isVisible(), false, 'Dashboard must show genuine setup activity, not the empty-state copy');
  assert.ok(await draft02Activity.getByText('Optional feature setting changed').first().isVisible(), 'Dashboard must display the saved feature-setting history');
  assert.ok(await draft02Activity.locator('#alert-empty').isVisible(), 'Fresh inventory must show source empty state without fabricated warnings');
  assert.equal(await draft02Activity.locator('.db-section.card.db-card .db-report-buttons button[data-action="export-selected-inventory-csv"]').count(), 3, 'Pinned report actions must map to all three existing CSV downloads');
  await draft02Activity.locator('[data-action="open-network-reports"]').click();
  assert.ok(await page.locator('#modal-content section[aria-label="Network reports"]').isVisible(), 'Existing detailed Network Reports must remain available from the approved report controls');
  await page.locator('#modal-content [data-action="close-modal"]').click();
  assert.equal(await draft02Activity.locator('[data-action="export-selected-inventory-csv"]').count(), 3, 'There must not be duplicate report export buttons');
  const csvDownload = page.waitForEvent('download');
  await draft02Activity.locator('.db-report-buttons [data-report="devices"]').click();
  assert.match((await csvDownload).suggestedFilename(), /^caffoot_lite_devices_/, 'Original source export button must execute the existing safe CSV downloader');
  const activityViewport = page.viewportSize();
  await page.setViewportSize({
    width: 390,
    height: 844
  });
  assert.equal(await draft02Activity.locator('.db-two').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Original Dashboard Activity columns must stack on narrow mobile');
  await page.setViewportSize(activityViewport);
  await page.locator('#main-content [data-dashboard-tab="overview"]').click();
  assert.equal(await page.getByText('Keep a separate JSON backup', {
    exact: false
  }).count(), 0, 'Docker Dashboard must not show browser-era JSON backup advice');
  assert.equal(await page.getByRole('button', {
    name: 'Refresh inventory'
  }).count(), 0);
}

"use strict";

"use strict";

async function verifyInventoryWarnings(session) {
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

  // A detected inconsistency appears only as an administrator warning; no data
  // is saved. Check the transient in-memory duplicate synchronously: a legitimate
  // asynchronous state refresh can otherwise erase the temporary test input.
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  const inventoryHealth = await page.evaluate(() => {
    switchTab('dashboard');
    const existing = appState.devices.find(d => d.name === 'browser-device');
    if (!existing) throw Error('Browser test device missing');
    appState.devices.push({
      ...existing
    });
    renderContent();
    const health = document.getElementById('next-dashboard-inventory-health');
    const result = {
      present: !!health,
      duplicate: !!health && /Duplicate or missing device ID/.test(health.textContent),
      approvedComponent: !!health && health.classList.contains('db-error-card')
    };
    const duplicates = appState.devices.map((d, i) => d.name === 'browser-device' ? i : -1).filter(i => i >= 0);
    if (duplicates.length > 1) appState.devices.splice(duplicates[duplicates.length - 1], 1);
    renderContent();
    result.cleared = !document.getElementById('next-dashboard-inventory-health');
    return result;
  });
  assert.equal(inventoryHealth.present, true, 'Admin must see actual inventory inconsistencies');
  assert.equal(inventoryHealth.duplicate, true, 'Admin warning must identify duplicate or missing device IDs');
  assert.equal(inventoryHealth.approvedComponent, true, 'Inventory Health must retain the accepted Dashboard warning component');
  assert.equal(inventoryHealth.cleared, true, 'Corrected inventory must hide the warning');
}

"use strict";

"use strict";

async function verifyHardwareDistribution(session) {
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
  const vmState = await state(page);
  // Hardware Distribution uses the same public category names as the Devices page.
  await page.locator('#sidebar [data-action="tab-dashboard"]').click();
  await page.locator('#main-content [data-dashboard-tab="insights"]').click();
  const hardwareDistribution = page.locator('#dashboard-panel-insights .card.db-card').filter({
    hasText: 'Hardware Distribution'
  });
  const categories = await hardwareDistribution.locator('.db-progress-title').evaluateAll(rows => rows.map(row => ({
    label: row.querySelector('span')?.textContent.trim(),
    count: Number(row.querySelector('strong')?.textContent.trim())
  })));
  for (const [internal, label] of [['Server - Physical', 'Server'], ['Server - Virtual', 'Virtual Machine']]) {
    assert.ok(!categories.some(row => row.label === internal), 'Dashboard must not show internal category names.');
    const row = categories.find(row => row.label === label);
    assert.ok(row, 'Dashboard must show ' + label + ' in Hardware Distribution.');
    assert.equal(row.count, vmState.devices.filter(device => device.type === internal).length, 'Changing the displayed name must not change the recorded count.');
  }
  await page.locator('#sidebar [data-action="tab-devices"]').click();
}

"use strict";

"use strict";

async function verifyFeatureVisibilityWarnings(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address,
    python
  } = require('../fixtures/browser-session.cjs');
  const {
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp
  } = session;
  const database = path.join(tmp, 'inventory.sqlite3'),
    output = tmp;
  const identity = JSON.parse(fs.readFileSync(path.join(tmp, 'placement-sessions.json')));
  const snapshot = () => JSON.parse(python(`
import json,sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
 print(json.dumps({table:db.execute('SELECT * FROM '+table+' ORDER BY rowid').fetchall() for table in ['inventory_devices','inventory_racks','inventory_rack_accessories','inventory_ip_allocations','role_grants','account_permission_overrides']}))
`, [database]));
  const records = () => Object.fromEntries(snapshot().inventory_devices.map(row => [row[0], JSON.parse(row[2])]));
  const load = async () => {
    await page.goto(address + '/inventory');
    await page.locator('#app[aria-busy="false"]').waitFor();
  };
  const toggle = async (feature, enabled) => {
    const r = await context.request.post(address + '/api/settings/features', {
      headers: {
        Origin: address,
        'X-CSRF-Token': identity.csrf
      },
      data: {
        feature,
        enabled,
        confirmDisable: true
      }
    });
    assert.equal(r.status(), 200, await r.text());
  };
  const dashboard = async (tab = 'overview') => {
    await page.evaluate(tab => {
      closeModal(true);
      switchTab('dashboard');
      activeDashboardTab = tab;
      renderContent();
    }, tab);
  };
  const waitForErrorNotification = () => page.waitForFunction(() => {
    const toast = document.getElementById('toast'),
      style = getComputedStyle(toast),
      rect = toast.getBoundingClientRect();
    return toast.dataset.notificationType === 'error' && style.opacity === '1' && Number(style.zIndex) >= 10000 && rect.y >= 0 && rect.bottom <= innerHeight;
  });
  const initial = snapshot(),
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (let bits = 1; bits < 8; bits++) {
    for (const [index, key] of ['devices', 'ipam', 'racks'].entries()) await toggle(key, !!(bits & 1 << index));
    await load();
    for (const tab of ['overview', 'insights', 'activity']) {
      await dashboard(tab);
      const root = page.locator('#dashboard-panel-' + tab),
        text = await root.innerText();
      assert.doesNotMatch(text, /missing rack|missing device|missing.*shelf|out of sync|no subnet|not linked correctly/i, 'False Dashboard diagnosis: ' + bits + ' ' + tab);
      for (const [index, title] of ['Recent Devices', 'Subnet Utilisation', 'Rack Details'].entries()) if (!(bits & 1 << index)) assert.equal(await root.getByRole('heading', {
        name: title,
        exact: true
      }).count(), 0);
      if (!(bits & 2)) assert.doesNotMatch(text, /No subnets configured|0 configured|IP Address Utilisation|Network Allocation Overview/);
      if (!(bits & 4)) assert.doesNotMatch(text, /No (network )?racks configured|Rack Capacity/);
      if (!(bits & 1)) assert.doesNotMatch(text, /No devices configured|mounted devices|Rack Capacity/);
    }
  }
  for (const key of ['devices', 'ipam', 'racks']) await toggle(key, true);
  await load();
  await dashboard();
  const genuine = await page.evaluate(() => {
    const a = appState.ipAllocations['10.0.0.10'];
    delete appState.ipAllocations['10.0.0.10'];
    const html = renderDashboardHTML();
    appState.ipAllocations['10.0.0.10'] = a;
    return html;
  });
  assert.match(genuine, /IPAM is out of sync/);
  assert.match(genuine, /has no subnet|is not linked correctly/);
  const missingRack = await page.evaluate(() => {
    const saved = appState.racks;
    appState.racks = [];
    const html = renderDashboardHTML();
    appState.racks = saved;
    return html;
  });
  assert.match(missingRack, /references a missing rack/);
  const missingDevice = await page.evaluate(() => {
    const saved = appState.devices;
    appState.devices = [];
    const html = renderDashboardHTML();
    appState.devices = saved;
    return html;
  });
  assert.match(missingDevice, /references a missing device/);
  for (const name of ['editor', 'ipam', 'both', 'racks']) {
    const c = await browser.newContext({
      ignoreHTTPSErrors: true
    });
    await c.addCookies([{
      name: identity.cookie,
      value: identity[name],
      url: address,
      secure: true,
      httpOnly: true,
      sameSite: 'Strict'
    }]);
    await c.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, r => r.abort());
    const p = await c.newPage();
    await p.goto(address + '/inventory');
    await p.locator('#app[aria-busy="false"]').waitFor();
    await p.evaluate(() => switchTab('dashboard'));
    const text = await p.locator('#main-content').innerText();
    assert.doesNotMatch(text, /missing rack|missing device|missing.*shelf|out of sync|not linked correctly/i);
    if (['racks', 'ipam'].includes(name)) assert.doesNotMatch(text, /Mounted Switch|Shelf Printer|mounted devices|Recent Devices|Device Status|Rack Capacity/);
    if (name === 'editor') assert.doesNotMatch(text, /No subnets configured|No racks configured|Subnet Utilisation|Rack Capacity/);
    const reports = await p.evaluate(() => renderInventoryReportsHtml(false));
    if (name === 'editor') assert.doesNotMatch(reports, /Subnet Utilisation|Rack Occupancy|No subnets recorded|No racks recorded/);
    if (name === 'ipam') assert.doesNotMatch(reports, /Devices By Location|Rack Occupancy|No devices recorded|No racks recorded/);
    if (name === 'racks') assert.doesNotMatch(reports, /Devices By Location|Rack Occupancy|Subnet Utilisation|No devices recorded/);
    await c.close();
  }
  assert.deepEqual(errors, []);
}

"use strict";

"use strict";

async function verifyDashboardSectionNavigation(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address,
    python: py,
    mfaCode,
    state,
    persisted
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
    output = tmp,
    folder = tmp,
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const {
    verifySectionNavigation
  } = require('../settings/navigation.cjs');
  await verifySectionNavigation({
    ...session,
    out: tmp,
    screen: 'dashboard'
  });
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyDashboardControls,{profile:'empty'});},
async()=>{await run(verifyInventoryWarnings,{profile:'compatibility'});},
async()=>{await run(verifyHardwareDistribution,{profile:'compatibility'});},
async()=>{await run(verifyFeatureVisibilityWarnings,{profile:'placement'});},
async()=>{await run(verifyDashboardSectionNavigation,{});}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});

module.exports.runNative=async function(){
await run(verifyFeatureVisibilityWarnings,{profile:'placement'});
};
