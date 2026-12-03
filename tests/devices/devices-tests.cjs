// Check the real Device editor, browser controls and central saves without historical captures.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkNativeDevices({page}) {
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-4');});
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  const general = form.getByRole('tab', {name: 'General', exact: true});
  await general.focus();
  await page.keyboard.press('End');
  assert.equal(await form.getByRole('tab', {name: 'Notes', exact: true}).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await general.getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#dev-name').inputValue(), 'Reception-PC');
  assert.ok(await page.locator('#dev-type').isDisabled());
  await general.click();
  const mount = page.locator('#dev-mount-type');
  await mount.selectOption('Wall Mounted');
  assert.equal(await mount.inputValue(), 'Wall Mounted');
  await mount.selectOption('Desktop');
  await form.locator('[data-action="close-modal"]').first().click();
}

async function checkDevices(session) {
  const {page} = session;
  await checkNativeDevices(session);
  const before = await state(page);
  await page.evaluate(() => openDeviceModal('visual-device-4'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-name').fill('Unsaved workstation');
  await page.locator('#device-editor-form [data-action="close-modal"]').first().click();
  // Cancelling the discard question preserves the user's draft.
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved workstation');
  await page.locator('#dev-name').fill('Reception Renamed');
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  await persisted(page, inventory => inventory.devices.some(item => item.id === 'visual-device-4' && item.name === 'Reception Renamed'), 'Device rename');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-4');});
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Reception Renamed');
  const current = await state(page);
  assert.deepEqual(current.devices.filter(item => item.id !== 'visual-device-4'), before.devices.filter(item => item.id !== 'visual-device-4'));
  // A rejected server save keeps the form and its editable values available for correction.
  await page.route('**/api/devices/edit/save', route => route.fulfill({status: 409, json: {error: 'Fictional conflicting edit'}}));
  await page.locator('#dev-name').fill('Rejected name');
  await page.locator('#device-editor-form').evaluate(form => form.requestSubmit());
  await page.waitForFunction(() => document.body.textContent.includes('Fictional conflicting edit'));
  assert.equal(await page.locator('#dev-name').inputValue(), 'Rejected name');
  assert.equal((await state(page)).devices.find(item => item.id === 'visual-device-4').name, 'Reception Renamed');
  await page.unroute('**/api/devices/edit/save');
}

module.exports.runNative = () => run(checkNativeDevices);
if (require.main === module) run(checkDevices).catch(error => {console.error(error); process.exitCode = 1;});
