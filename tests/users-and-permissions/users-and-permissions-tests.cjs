// Check native role choices and the separate preview/confirmation interface.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkNativePermissions({page}) {
  await page.evaluate(() => switchTab('users'));
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await page.locator('[data-role-command="create"]').click();
  const form = page.locator('#role-definition-form');
  await form.waitFor();
  await page.locator('#role-name').fill('Fictional Readers');
  await form.locator('select[name="Devices"]').selectOption('read');
  assert.equal(await form.locator('select[name="Devices"]').inputValue(), 'read');
  await page.keyboard.press('Escape');
  assert.equal(await form.count(), 0);
  assert.ok(await page.locator('[data-role-command="create"]').evaluate(button => button === document.activeElement));
}

async function checkUsersAndPermissions(session) {
  const {page, context, address} = session;
  await checkNativePermissions(session);
  await page.locator('[data-role-command="create"]').click();
  await page.locator('#role-name').fill('Fictional Readers');
  await page.locator('#role-definition-form select[name="Devices"]').selectOption('read');
  await page.locator('button[form="role-definition-form"]').click();
  await page.locator('[data-role-command="confirm"]').waitFor();
  assert.match(await page.locator('[data-role-layer]').last().innerText(), /Affected Accounts/);
  const before = await (await context.request.get(address + '/api/users')).json();
  assert.ok(!JSON.stringify(before).includes('Fictional Readers'));
  await page.locator('[data-role-command="confirm"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll('.role-catalogue-row')].some(row => row.textContent.includes('Fictional Readers')));
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('users'));
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  assert.ok(await page.getByText('Fictional Readers', {exact: true}).isVisible());
}

module.exports.runNative = () => run(checkNativePermissions);
if (require.main === module) run(checkUsersAndPermissions).catch(error => {console.error(error); process.exitCode = 1;});
