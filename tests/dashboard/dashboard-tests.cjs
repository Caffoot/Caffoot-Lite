// Dashboard figures and reports are generated in the browser from authorised inventory.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {run, state} = require('../fixtures/browser-session.cjs');

async function checkNativeDashboard({page}) {
  await page.evaluate(() => switchTab('dashboard'));
  const overview = page.getByRole('tab', {name: 'Overview', exact: true});
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab', {name: 'Network Insights'}).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('tab', {name: 'Activity & Alerts'}).getAttribute('aria-selected'), 'true');
  const activity = page.locator('#activity-filter');
  await activity.selectOption('devices');
  assert.ok(await page.locator('#activity-filter').evaluate(control => control === document.activeElement));
  assert.equal(await page.locator('#activity-filter').inputValue(), 'devices');
  await page.keyboard.press('Home');
  await overview.click();
}

async function checkDashboard(session) {
  const {page} = session;
  const before = await state(page);
  await checkNativeDashboard(session);
  for (const [name, count] of [['Devices', 6], ['Subnets', 3], ['Racks', 3]]) {
    assert.ok(await page.getByRole('button', {name: `${name}: ${count}. Open section`, exact: true}).isVisible());
  }
  const reports = await page.evaluate(() => buildInventoryReportData());
  assert.equal(reports.devices.length, 6);
  assert.equal(reports.racks[0].front, 3);
  assert.equal(reports.racks[0].rear, 0);
  assert.equal(reports.subnets[0].capacity, 254);
  assert.equal(reports.subnets[0].assigned, 4);
  assert.equal(reports.subnets[0].reserved, 0);
  // The report writer must protect spreadsheets from executable formula cells.
  const cells = await page.evaluate(() => ['=SUM(A1)', ' +1', '-1', '@command', 'Quote " and comma,']
    .map(value => escapeCsvCellAndNeutraliseSpreadsheetFormula(value)));
  assert.deepEqual(cells, ['"\'=SUM(A1)"', '"\' +1"', '"\'-1"', '"\'@command"', '"Quote "" and comma,"']);
  await page.getByRole('tab', {name: 'Activity & Alerts'}).click();
  for (const [kind, heading] of [['devices', 'Hostname'], ['subnets', 'Name'], ['racks', 'Rack']]) {
    const pending = page.waitForEvent('download');
    await page.locator(`[data-action="export-selected-inventory-csv"][data-report="${kind}"]`).click();
    const download = await pending;
    assert.match(download.suggestedFilename(), new RegExp(`^caffoot_lite_${kind}_.*\\.csv$`));
    const csv = await fs.readFile(await download.path(), 'utf8');
    assert.ok(csv.includes(`"${heading}"`));
    assert.equal(csv.split('\r\n').length, kind === 'devices' ? 7 : 4);
  }
  await page.getByRole('button', {name: 'Network Reports', exact: true}).click();
  assert.match(await page.locator('#modal-container').innerText(), /Network Reports/);
  await page.locator('#modal-container [data-action="close-modal"]').click();
  // These are display-only checks: switching tabs and exporting cannot alter saved data.
  assert.deepEqual(await state(page), before);
  const restricted = await page.evaluate(() => {
    const root = document.createElement('div');
    root.innerHTML = filterDashboardReadAccess(renderDashboardHTML(), {Devices: false, IPAM: true, Racks: false});
    return {text: root.textContent, actions: [...root.querySelectorAll('[data-action]')].map(item => item.dataset.action)};
  });
  assert.ok(!restricted.actions.includes('tab-devices'));
  assert.ok(!restricted.actions.includes('tab-racks'));
  assert.ok(!restricted.text.includes('Reception-PC'));
  for (const width of [390, 1440]) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(() => switchTab('dashboard'));
    assert.ok(await page.getByRole('tab', {name: 'Overview', exact: true}).isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
}

module.exports.runNative = () => run(checkNativeDashboard);
if (require.main === module) run(checkDashboard).catch(error => {console.error(error); process.exitCode = 1;});
