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
  await form.locator('[name="attachments"]').setInputFiles({name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from('Fictional original file')});
  const created = page.waitForResponse(r => r.url().endsWith('/api/service-desk/it/tickets') && r.request().method() === 'POST');
  await page.locator('button[form="service-desk-create-form"]').click();
  const response = await created;
  assert.equal(response.status(), 201, await response.text());
  const ticket = await response.json();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.locator('[data-ticket-rows] [data-ticket-open="' + ticket.id + '"]').first().click();
  await page.locator('[data-ticket-tabs]').waitFor();
  assert.equal(await page.locator('.service-desk-dialog img[src="x"]').count(), 0);
  const tabs = page.locator('[data-ticket-tabs] [role="tab"]');
  await tabs.first().focus();
  await page.keyboard.press('End');
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');
  // The assignment form requires an eligible technician and changes the ticket status.
  await page.locator('[data-ticket-start="assign"]').click();
  const assign = page.locator('[data-ticket-form="assign"]');
  await assign.waitFor();
  assert.ok(await assign.locator('[type="submit"]').isDisabled());
  await assign.locator('[name="technicianId"]').selectOption({index: 1});
  await assign.locator('[type="submit"]').click();
  await page.getByRole('button', {name: 'Reassign Ticket', exact: true}).waitFor();
  assert.match(await page.locator('[data-ticket-subtitle]').innerText(), /In Progress/);
  // Updates are internal by default; original and new attachments are accessible.
  await page.locator('[data-ticket-tab="Updates"]').click();
  const original = page.getByRole('link', {name: 'original.txt', exact: true});
  await original.waitFor();
  const downloadPromise = page.waitForEvent('download');
  await original.click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'original.txt');
  assert.equal(require('node:fs').readFileSync(await download.path(), 'utf8'), 'Fictional original file');
  const update = page.locator('[data-ticket-form="messages"]');
  assert.equal(await update.locator('[name="employeeVisible"]').isChecked(), false);
  await update.locator('[name="body"]').fill('Fictional progress update');
  await update.locator('[name="employeeVisible"]').check();
  await update.locator('[name="attachments"]').setInputFiles({name: 'steps.txt', mimeType: 'text/plain', buffer: Buffer.from('Fictional steps')});
  await update.locator('[type="submit"]').click();
  await page.getByText('Fictional progress update', {exact: true}).waitFor();
  await page.getByRole('link', {name: 'steps.txt', exact: true}).waitFor();
  await page.locator('[data-ticket-tab="Overview"]').click();
  await page.locator('[data-ticket-start="close"]').click();
  await page.locator('[data-ticket-form="close"] [name="resolutionNote"]').fill('Fictional resolution');
  await page.locator('[data-ticket-form="close"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="reopen"]'));
  await page.locator('[data-ticket-start="reopen"]').click();
  await page.locator('[data-ticket-form="reopen"] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[data-ticket-start="close"]'));
}

if (require.main === module) run(checkServiceDesk).catch(error => {console.error(error); process.exitCode = 1;});
