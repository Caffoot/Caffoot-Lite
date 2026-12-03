// Check receipt controls, exact stock summaries and accessible report drill-downs.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkStock({page, context, address}) {
  const session = await (await context.request.get(address + '/api/session')).json();
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature: 'it_assets', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-receive').click();
  const form = page.locator('#stock-receipt-form');
  await form.waitFor();
  await page.locator('#stock-category').selectOption('Mouse');
  await page.locator('#stock-model').fill('Fictional Mouse');
  await page.locator('#stock-quantity').fill('5');
  await form.locator('[name="itemsChecked"]').check();
  await form.locator('[name="conditionChecked"]').check();
  await page.locator('#stock-readyQuantity').fill('3');
  assert.equal(await page.locator('[data-stock-summary="awaiting"]').innerText(), '2');
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !document.getElementById('stock-receipt-form'));
  await page.locator('#stock-tab-overview').click();
  await page.locator('#stock-overview').waitFor();
  assert.match(await page.locator('.stock-readiness-donut').getAttribute('aria-label'), /3 ready and 2 awaiting/);
  await page.getByText('Equipment Distribution — Data Table', {exact: true}).click();
  assert.ok(await page.getByRole('cell', {name: '5', exact: true}).first().isVisible());
  await page.locator('[data-stock-action="report-drill"][data-status="ready"]').first().click();
  assert.equal(await page.locator('#stock-tab-inventory').getAttribute('aria-selected'), 'true');
  assert.match(await page.locator('#stock-panel').innerText(), /Dashboard selection/);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('it-assets'));
  await page.locator('#stock-tab-overview').click();
  const reportResponse = page.waitForResponse(response => response.url().includes('/api/it-assets/report') && response.url().includes('90'));
  await page.locator('#stock-report-days').selectOption('90');
  assert.equal((await reportResponse).status(), 200);
}

if (require.main === module) run(checkStock).catch(error => {console.error(error); process.exitCode = 1;});
