// Check optional login fields, combined-save feedback and preserved Staff drafts.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkStaff({page, context, address}) {
  await page.evaluate(() => switchTab('staff'));
  await page.locator('[data-staff-action="staff-add"]').click();
  const form = page.locator('#staff-record-form');
  await page.locator('#preview-firstName').fill('Morgan');
  await page.locator('#preview-lastName').fill('Reed');
  assert.ok(await page.locator('#staff-login-fields').isHidden());
  await page.locator('#staff-create-login').check();
  await page.locator('#preview-username').fill('morgan');
  await page.locator('#preview-password').fill('Fictional staff password');
  await page.locator('#preview-confirmPassword').fill('Mismatch');
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => document.getElementById('preview-form-feedback').textContent.includes('passwords do not match'));
  assert.equal(await page.locator('#preview-firstName').inputValue(), 'Morgan');
  await page.locator('#preview-confirmPassword').fill('Fictional staff password');
  await form.locator('button[type="submit"]').click();
  await page.getByRole('heading', {name: 'Morgan Reed', exact: true}).waitFor();
  const response = await context.request.get(address + '/api/staff-members?q=Morgan');
  const saved = (await response.json()).staffMembers.find(item => item.firstName === 'Morgan');
  assert.ok(saved.accountId);
  await page.locator('[data-staff-action="staff-edit"]').click();
  await page.locator('#preview-jobTitle').fill('Unsaved engineer');
  await page.route(`**/api/staff-members/${saved.id}`, async route => {
    if (route.request().method() === 'POST') await route.fulfill({status: 409, json: {error: 'Fictional stale Staff edit', code: 'stale_staff_edit'}});
    else await route.continue();
  });
  await page.locator('#staff-record-form button[type="submit"]').click();
  await page.waitForFunction(() => document.body.textContent.includes('Fictional stale Staff edit'));
  assert.equal(await page.locator('#preview-jobTitle').inputValue(), 'Unsaved engineer');
}

if (require.main === module) run(checkStaff).catch(error => {console.error(error); process.exitCode = 1;});
