// Check ticket form rendering, safe text and keyboard navigation in the real workspace.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkServiceDesk({page}) {
  await page.evaluate(() => switchTab('service-desk'));
  await page.locator('[data-ticket-create]').click();
  const form = page.locator('#service-desk-create-form');
  await form.waitFor();
  await form.locator('[name="equipment"]').selectOption('0');
  await form.locator('[name="categoryId"]').selectOption({index: 1});
  await form.locator('[name="subject"]').fill('Fictional <img src=x> fault');
  await form.locator('[name="description"]').fill('Original fault description');
  await page.locator('button[form="service-desk-create-form"]').click();
  await page.locator('[data-ticket-tabs]').waitFor();
  assert.equal(await page.locator('[data-ticket-window] img[src="x"]').count(), 0);
  const tabs = page.locator('[data-ticket-tabs] [role="tab"]');
  await tabs.first().focus();
  await page.keyboard.press('End');
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
  await page.locator('[data-ticket-start="close"]').click();
  await page.locator('[data-ticket-form="close"] [name="resolutionNote"]').fill('Fictional resolution');
  await page.locator('[data-ticket-form="close"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="reopen"]'));
  await page.locator('[data-ticket-start="reopen"]').click();
  await page.locator('[data-ticket-form="reopen"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="close"]'));
}

if (require.main === module) run(checkServiceDesk).catch(error => {console.error(error); process.exitCode = 1;});
