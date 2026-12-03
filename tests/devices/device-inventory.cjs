// Functional browser checks for devices.

"use strict";

"use strict";

async function verifyDeviceInventory(session) {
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

  // Approved intelligence chart rows open the *real*, permission-aware inventory.
  await page.locator('#sidebar [data-action="tab-devices"]').click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="overview"]').click();
  const desktopTypeBreakdown = page.locator('#main-content [data-insight-panel="overview"] .intelligence-chart-row[data-kind="type"][data-value="Desktop"]');
  await desktopTypeBreakdown.waitFor();
  assert.ok(await desktopTypeBreakdown.isVisible(), 'The approved Devices by Type chart must use saved inventory rather than preview data');
  await desktopTypeBreakdown.click();
  // Pinned Device Inventory Draft 02, not the old toolbar/table arrangement.
  const approvedInventory = page.locator('#main-content [data-device-panel="inventory"]');
  await approvedInventory.waitFor();
  assert.equal(await approvedInventory.locator('.device-toolbar .device-filters select').count(), 5, 'The approved Device Inventory has exactly five primary search filters');
  assert.ok(await approvedInventory.locator('.device-results-head #device-sort').isVisible(), 'Sort must be inside the approved results header, not an extra toolbar filter');
  assert.ok(await approvedInventory.locator('.device-toolbar .device-search-wrap #device-search').isVisible(), 'Approved Search Devices input must remain connected to live inventory');
  assert.ok(await approvedInventory.locator('.device-table-card .device-table-scroll .device-table').isVisible(), 'Device table must use the original Draft 02 table/card structure');
  assert.ok(await approvedInventory.locator('.device-results-head #device-result-count').isVisible(), 'The approved device results header must show actual saved-record counts');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await approvedInventory.locator('.device-filters').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'The five approved Device Inventory filters must stack on mobile');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.waitForFunction(() => activeDeviceDetailsTab === 'inventory' && deviceTypeFilter === 'Desktop');
  assert.ok(await page.locator('#main-content [data-device-panel="inventory"] .device-table').getByText('browser-device').isVisible(), 'Clicking the approved chart row must open the filtered live Device Inventory');
  await approvedInventory.locator('#device-search').fill('no-device-with-this-name-2026');
  assert.equal(await approvedInventory.locator('.device-table tbody .device-name').count(), 0, 'Approved search input must filter live records without preview script handlers');
  await approvedInventory.locator('#device-search').fill('');
  assert.ok(await approvedInventory.locator('.device-table tbody .device-name').filter({
    hasText: 'browser-device'
  }).isVisible(), 'Clearing approved inventory search must restore saved records');
  await approvedInventory.locator('#device-sort').selectOption('name-desc');
  assert.equal(await approvedInventory.locator('#device-sort').inputValue(), 'name-desc', 'Moving the approved Sort control must retain the existing sort interaction');
  await page.locator('#main-content [data-action="clear-device-filters"]').first().click();

  // Draft 03's Hardware panel must render its original metric, card and chart structure.
  await page.locator('#main-content [data-action="select-device-section"][data-tab="overview"]').click();
  await page.locator('#main-content [data-action="device-intelligence-tab"][data-tab="hardware"]').click();
  const approvedHardware = page.locator('#main-content .intelligence-panel[data-insight-panel="hardware"]');
  await approvedHardware.waitFor();
  assert.ok(await approvedHardware.isVisible(), 'Approved Hardware panel should be selected');
  assert.equal(await approvedHardware.locator('#hardware-metrics .intelligence-metric').count(), 3, 'Approved Hardware overview must show the three live recorded-field totals');
  assert.equal(await approvedHardware.locator('article.intelligence-card').count(), 3, 'Approved Hardware overview must retain the manufacturer, model and mounting cards');
  assert.deepEqual(await approvedHardware.locator('article.intelligence-card h3').allTextContents(), ['Manufacturers', 'Models', 'Mounting Methods']);
  assert.equal(await approvedHardware.locator('.intelligence-chart').count(), 3, 'Every Hardware card needs the original approved chart-row structure');
  const mountingRow = approvedHardware.locator('.intelligence-chart-row[data-field="mountType"][data-value="Tabletop / Shelf Mounted"]');
  assert.ok(await mountingRow.isVisible(), 'Hardware chart must show real recorded mounting methods');
  await mountingRow.click();
  await page.waitForFunction(() => activeDeviceDetailsTab === 'inventory' && deviceHardwareFilter?.field === 'mountType' && deviceHardwareFilter?.value === 'Tabletop / Shelf Mounted');
  assert.ok(await page.locator('#main-content [data-device-panel="inventory"] .device-table').getByText('browser-device').isVisible(), 'Approved Mounting Methods chart must open matching saved devices');
  await page.locator('#main-content [data-action="clear-device-filters"]').first().click();

  // Remaining approved Draft 03 tabs use their source cards and real inventory.
  await page.locator('#main-content [data-action="select-device-section"][data-tab="overview"]').click();
  await page.locator('#main-content [data-action="device-intelligence-tab"][data-tab="os"]').click();
  const approvedOs = page.locator('#main-content .intelligence-panel[data-insight-panel="os"]');
  await approvedOs.waitFor();
  assert.ok(await approvedOs.isVisible(), 'Approved Operating Systems panel must be visible');
  assert.deepEqual(await approvedOs.locator('article.intelligence-card h3').allTextContents(), ['Operating Systems', 'Platform information'], 'Operating Systems must use both original Draft 03 cards');
  const osRow = approvedOs.locator('#insight-operating-systems .intelligence-chart-row').first();
  assert.ok(await osRow.isVisible(), 'Operating Systems must use actual recorded platforms');
  const osValue = await osRow.getAttribute('data-os');
  await osRow.click();
  await page.waitForFunction(value => activeDeviceDetailsTab === 'inventory' && deviceOsFilter === value, osValue);
  assert.ok((await page.evaluate(() => getVisibleDevices().map(d => getEffectiveDevicePlatform(d)))).every(value => value === osValue), 'Operating Systems chart must filter the actual saved device platforms');
  await page.locator('#main-content [data-action="clear-device-filters"]').first().click();
  await page.locator('#main-content [data-action="select-device-section"][data-tab="overview"]').click();
  await page.locator('#main-content [data-action="device-intelligence-tab"][data-tab="software"]').click();
  const approvedSoftware = page.locator('#main-content .intelligence-panel[data-insight-panel="software"]');
  await approvedSoftware.waitFor({
    state: 'visible'
  });
  assert.ok(await approvedSoftware.isVisible(), 'Approved Software & Services panel must be visible');
  assert.deepEqual(await approvedSoftware.locator('article.intelligence-card h3').allTextContents(), ['Software & Services', 'Installed software', 'Devices with Archived Software'], 'Software & Services must use the original three-card structure');
  assert.ok(await approvedSoftware.locator('#insight-software.intelligence-chart').isVisible());
  assert.ok(await approvedSoftware.locator('#insight-archived').isVisible(), 'Archived-software references must remain in the approved card');
  const serviceRows = approvedSoftware.locator('#insight-software .intelligence-chart-row');
  if (await serviceRows.count()) {
    const firstService = serviceRows.first(),
      serviceValue = await firstService.getAttribute('data-value');
    await firstService.click();
    await page.waitForFunction(value => activeDeviceDetailsTab === 'inventory' && deviceServiceFilter === value, serviceValue);
    await page.locator('#main-content [data-action="clear-device-filters"]').first().click();
    await page.locator('#main-content [data-action="select-device-section"][data-tab="overview"]').click();
  } else {
    assert.ok(await approvedSoftware.locator('#insight-software .intelligence-empty').isVisible(), 'Without recorded software, the approved empty-state must appear');
  }
  await page.locator('#main-content [data-action="device-intelligence-tab"][data-tab="quality"]').click();
  const approvedQuality = page.locator('#main-content .intelligence-panel[data-insight-panel="quality"]');
  await approvedQuality.waitFor({
    state: 'visible'
  });
  assert.ok(await approvedQuality.isVisible(), 'Approved Data Quality panel must be visible');
  assert.equal(await approvedQuality.locator('article.intelligence-card').count(), 1);
  assert.equal(await approvedQuality.locator('#insight-quality .intelligence-quality-card').count(), 3, 'Data Quality must use three original approved quality cards');
  const qualityIp = approvedQuality.locator('.intelligence-quality-card[data-value="ip"]');
  assert.equal(Number(await qualityIp.locator('.quality-number').textContent()), await page.evaluate(() => appState.devices.filter(d => !String(d.primaryIp || '').trim()).length), 'Approved Data Quality count must reflect actual saved inventory');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await approvedQuality.locator('.intelligence-breakdown').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2, 'Draft 03 mobile quality cards must use two-column responsive grid');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await qualityIp.click();
  await page.waitForFunction(() => activeDeviceDetailsTab === 'inventory' && deviceMissingFilter === 'ip');
  assert.ok((await page.evaluate(() => getVisibleDevices().map(d => d.primaryIp))).every(value => !String(value || '').trim()), 'Data Quality action must open actual devices with missing IP addresses');
  await page.locator('#main-content [data-action="clear-device-filters"]').first().click();
}

"use strict";

"use strict";

async function verifyDevicesSectionNavigation(session) {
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
    screen: 'devices'
  });
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyDeviceInventory,{profile:'compatibility'});},
async()=>{await run(verifyDevicesSectionNavigation,{});}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
