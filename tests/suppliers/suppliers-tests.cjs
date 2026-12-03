// Check Supplier form cancellation, safe labels and saved directory navigation.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkSuppliers({page, context, address}) {
  const session = await (await context.request.get(address + '/api/session')).json();
  const response = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature: 'suppliers', enabled: true}});
  assert.equal(response.status(), 200, await response.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('suppliers'));
  await page.locator('[data-supplier-action="supplier-form"]').first().click();
  await page.locator('#supplier-name').fill('Cancelled supplier');
  await page.locator('[data-supplier-form] [data-action="close-modal"]').click();
  assert.equal((await (await context.request.get(address + '/api/suppliers')).json()).suppliers.length, 0);
  await page.locator('[data-supplier-action="supplier-form"]').first().click();
  await page.locator('#supplier-name').fill('Fictional <img src=x> Supplier');
  await page.locator('#supplier-website').fill('https://example.test');
  await page.locator('[data-supplier-form] button[type="submit"]').click();
  await page.getByRole('heading', {name: 'Fictional <img src=x> Supplier', exact: true}).waitFor();
  assert.equal(await page.locator('#main-content img[src="x"]').count(), 0);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('suppliers'));
  assert.ok(await page.getByText('Fictional <img src=x> Supplier', {exact: true}).first().isVisible());
}

if (require.main === module) run(checkSuppliers).catch(error => {console.error(error); process.exitCode = 1;});
