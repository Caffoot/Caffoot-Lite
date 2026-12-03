// Check native subnet controls, preview-only actions and the saved IPAM interface.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkNativeIpam({page}) {
  await page.evaluate(() => {switchTab('ipam'); openSubnetModal();});
  await page.locator('#sub-kind').selectOption('container');
  assert.ok(await page.locator('#sub-gw').isDisabled());
  assert.ok(await page.locator('#sub-vlan').isDisabled());
  await page.locator('#sub-kind').selectOption('network');
  await page.locator('#sub-purpose').selectOption('VPN');
  assert.equal(await page.locator('#sub-gw').getAttribute('required'), null);
  await page.locator('#sub-purpose').selectOption('LAN');
  assert.notEqual(await page.locator('#sub-gw').getAttribute('required'), null);
  await page.locator('#modal-content [data-action="cancel-subnet-modal"]').first().click();
}

async function checkIpam(session) {
  const {page} = session;
  await checkNativeIpam(session);
  const before = await state(page);
  await page.evaluate(() => openSubnetModal());
  await page.locator('#sub-cidr').fill('10.80.0.0/24');
  await page.locator('#sub-cidr').dispatchEvent('change');
  await page.locator('#sub-name').fill('Fictional LAN');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-gw').fill('10.80.0.1');
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  const saved = await persisted(page, inventory => inventory.subnets.some(item => item.name === 'Fictional LAN'), 'Subnet creation');
  const subnet = saved.subnets.find(item => item.name === 'Fictional LAN');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const plan = await page.evaluate(id => planBulkSubnetAddressAssignment(appState.subnets.find(item => item.id === id), 1, 3, 'Reserved', 'Spare', 'Keep note'), subnet.id);
  assert.deepEqual(plan.blocked, ['10.80.0.1']);
  assert.equal(plan.changes.length, 2);
  assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
  await page.evaluate(id => openBulkIpModal(id), subnet.id);
  await page.locator('#bulk-start').fill('10.80.0.2');
  await page.locator('#bulk-end').fill('10.80.0.3');
  await page.locator('#bulk-status').selectOption('Reserved');
  await page.locator('form[data-form-action="bulk-ip"]').evaluate(form => form.requestSubmit());
  await page.locator('[data-action="apply-bulk-ip-assignment"]').waitFor();
  assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
  await page.locator('[data-action="apply-bulk-ip-assignment"]').click();
  await persisted(page, inventory => inventory.ipAllocations['10.80.0.3']?.status === 'Reserved', 'Reviewed reservation');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state(page)).ipAllocations['10.80.0.2'].status, 'Reserved');
}

module.exports.runNative = () => run(checkNativeIpam);
if (require.main === module) run(checkIpam).catch(error => {console.error(error); process.exitCode = 1;});
