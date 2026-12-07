// Check native subnet controls, preview-only actions and the saved IPAM interface.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkNativeIpam({page}) {
  await page.evaluate(() => {switchTab('ipam'); openSubnetModal();});
  assert.equal(await page.locator('#main-content .ipam-tabs [aria-selected="true"]').count(), 1);
  assert.equal(await page.locator('#main-content .subnav, #main-content .footer, #modal-container .subnav, #modal-container .footer').count(), 0);
  await page.locator('#sub-kind').selectOption('container');
  assert.ok(await page.locator('#sub-gw').isDisabled());
  assert.ok(await page.locator('#sub-vlan').isDisabled());
  await page.locator('#sub-kind').selectOption('network');
  await page.locator('#sub-purpose').selectOption('VPN');
  assert.equal(await page.locator('#sub-gw').getAttribute('required'), null);
  await page.locator('#sub-purpose').selectOption('LAN');
  assert.notEqual(await page.locator('#sub-gw').getAttribute('required'), null);
  await page.locator('#modal-content [data-action="cancel-subnet-modal"]').first().click();
  await page.locator('#discard-dialog').getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.getByRole('tab', {name: 'IP Addresses', exact: true}).click();
  const summary = page.locator('#ipam-network-identity .ipam-network-details');
  await summary.waitFor();
  assert.deepEqual(await summary.locator('dt').allTextContents(), ['Purpose', 'Gateway', 'IP Address Block', 'Subnet Mask', 'Usable Range']);
  assert.equal(await summary.locator('dd').count(), 5);
  assert.ok((await summary.locator('dd').allTextContents()).every(value => value.trim()));
  assert.equal(await summary.locator('dd').first().evaluate(value => getComputedStyle(value).fontSize), '14px');
  assert.ok(await page.locator('#ipam-util [role="progressbar"]').isVisible());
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
  await page.locator('#sub-dhcp-enabled').check();
  await page.locator('input[name="sub-dhcp-mode"][value="custom"]').check();
  await page.locator('#sub-dhcp-from').fill('10.80.0.100');
  await page.locator('#sub-dhcp-to').fill('10.80.0.200');
  assert.match(await page.locator('#sub-dhcp-hint').innerText(), /101/);
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  const saved = await persisted(page, inventory => inventory.subnets.some(item => item.name === 'Fictional LAN'), 'Subnet creation');
  const subnet = saved.subnets.find(item => item.name === 'Fictional LAN');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(subnet.dhcpPool, {mode:'custom',from:'10.80.0.100',to:'10.80.0.200'});
  await page.evaluate(id => {selectedSubnetId=id;activeIpamTab='addresses';ipViewRange='65-128';renderContent();}, subnet.id);
  assert.equal(await page.locator('#ipam-util .ipam-pool-count strong').innerText(), '101');
  await page.locator('#ipam-status-filter').selectOption('DHCP Pool');
  const poolCard = page.locator('.ipam-address-card.dhcp-pool[data-ip="10.80.0.100"]');
  await poolCard.waitFor();
  assert.match(await poolCard.innerText(), /DHCP Pool/);
  await poolCard.click();
  assert.ok(await page.locator('#ip-status').isDisabled());
  assert.ok(await page.locator('#ip-hostname').isDisabled());
  assert.deepEqual((await state(page)).ipAllocations, before.ipAllocations);
  await page.evaluate(() => closeModal(true));
  await page.locator('#ipam-status-filter').selectOption('All');
  const poolPlan = await page.evaluate(id => planBulkSubnetAddressAssignment(appState.subnets.find(item => item.id === id),99,101,'Reserved','Spare',''), subnet.id);
  assert.deepEqual(poolPlan.blocked, ['10.80.0.100','10.80.0.101']);
  assert.equal(poolPlan.changes.length,1);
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
  await page.evaluate(id => {switchTab('ipam'); openSubnetModal(id);}, subnet.id);
  await page.locator('#sub-name').fill('Unsaved subnet name');
  await page.locator('[data-action="delete-subnet"]').click();
  assert.equal(await page.locator('[data-action="confirm-delete-subnet"]').count(), 0);
  assert.match(await page.locator('#modal-content').innerText(), /10\.80\.0\.2/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved subnet name');
  assert.equal((await state(page)).subnets.find(item => item.id === subnet.id).name, 'Fictional LAN');
  await page.evaluate(() => closeModal(true));
  // Individual address editing keeps the notes and protects the gateway.
  await page.evaluate(() => openIpModal('10.80.0.2'));
  await page.locator('#ip-notes').fill('Fictional address note');
  await page.locator('form[data-form-action="ip"]').evaluate(form => form.requestSubmit());
  await persisted(page, value => value.ipAllocations['10.80.0.2']?.notes === 'Fictional address note', 'Address notes');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const beforeGateway = await state(page);
  await page.evaluate(() => openIpModal('10.80.0.1'));
  // The closed modal retains its previous form; the gateway must not reopen it.
  assert.ok(await page.locator('#modal-container').isHidden());
  assert.equal(await page.locator('#toast-message').textContent(), 'Gateway 10.80.0.1 is protected. Edit the network device instead.');
  assert.deepEqual((await state(page)).ipAllocations, beforeGateway.ipAllocations);
  await page.evaluate(id => openSubnetModal(id), subnet.id);
  assert.ok(await page.locator('#sub-dhcp-enabled').isChecked());
  assert.equal(await page.locator('#sub-dhcp-from').inputValue(), '10.80.0.100');
  await page.locator('input[name="sub-dhcp-mode"][value="all"]').check();
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  assert.match(await page.locator('#modal-content [data-form-error]').innerText(), /DHCP pool conflicts/);
  assert.deepEqual((await state(page)).subnets, beforeGateway.subnets);
  await page.locator('#sub-dhcp-enabled').uncheck();
  await page.locator('form[data-form-action="subnet"]').evaluate(form => form.requestSubmit());
  const poolRemoved = await persisted(page, value => value.subnets.some(item => item.id === subnet.id && !item.dhcpPool), 'Remove DHCP pool');
  assert.deepEqual(poolRemoved.ipAllocations, beforeGateway.ipAllocations);
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  // Multiple-subnet preview creates neither networks nor VLANs until all rows are valid.
  const beforeBatch = await state(page);
  await page.evaluate(() => openMultipleSubnets());
  await page.locator('#subnet-batch-start').fill('10.81.0.0');
  await page.locator('#subnet-batch-count').fill('2');
  await page.locator('#subnet-batch-convention').selectOption('First usable IP');
  await page.locator('#subnet-batch-generator').evaluate(form => form.requestSubmit());
  const rows = page.locator('#subnet-batch-preview [data-subnet-row]');
  await rows.last().waitFor();
  assert.equal(await rows.count(), 2);
  assert.deepEqual(await rows.locator('[data-subnet-field="gateway"]').evaluateAll(inputs => inputs.map(input => input.value)), ['10.81.0.1', '10.81.1.1']);
  await page.locator('#subnet-batch-preview').evaluate(form => form.requestSubmit());
  assert.deepEqual(await state(page), beforeBatch);
  for (let index = 0; index < 2; index++) {
    await rows.nth(index).locator('[data-subnet-field="name"]').fill('Fictional Batch ' + index);
    await rows.nth(index).locator('[data-subnet-field="purpose"]').selectOption('LAN');
  }
  await rows.first().locator('[data-subnet-field="vlan"]').fill('81');
  await page.locator('#subnet-batch-preview').evaluate(form => form.requestSubmit());
  const batch = await persisted(page, value => value.subnets.some(item => item.cidr === '10.81.1.0/24'), 'Subnet batch');
  assert.ok(batch.vlans.some(item => item.vlanId === 81 && item.name === 'Fictional Batch 0'));
  const vlan = batch.vlans.find(item => item.vlanId === 81);
  await page.evaluate(id => deleteVlan(id), vlan.id);
  assert.ok((await state(page)).vlans.some(item => item.id === vlan.id));

  // A cancellable, empty subnet exercises the real deletion review without altering other records.
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  const emptySubnet = batch.subnets.find(item => item.cidr === '10.81.1.0/24');
  await page.evaluate(id => openSubnetModal(id), emptySubnet.id);
  const deleteButton = page.locator('[data-action="delete-subnet"]');
  const confirmation = page.locator('[data-action="confirm-delete-subnet"]');
  await page.locator('#sub-name').fill('Unsaved batch name');
  await deleteButton.click();
  await confirmation.waitFor();
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');
  assert.deepEqual((await state(page)).subnets, batch.subnets);

  await deleteButton.click();
  await confirmation.waitFor();
  await page.evaluate(id => {appState.subnets.find(item => item.id === id).name = 'Changed since preview';}, emptySubnet.id);
  await confirmation.click();
  assert.ok(await confirmation.isVisible());
  assert.ok(await confirmation.isDisabled());
  assert.match(await page.locator('#toast-message').textContent(), /changed after preview/);
  assert.deepEqual((await state(page)).subnets, batch.subnets);
  await page.evaluate(id => {appState.subnets.find(item => item.id === id).name = 'Fictional Batch 1';}, emptySubnet.id);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');

  await page.route('**/api/ipam/subnets/delete', route => route.fulfill({status: 409, json: {error: 'Fictional subnet conflict'}}));
  await deleteButton.click();
  await confirmation.click();
  await page.waitForFunction(() => document.querySelector('#toast-message').textContent.includes('Fictional subnet conflict'));
  assert.ok(await confirmation.isVisible());
  assert.ok(await confirmation.isDisabled());
  assert.deepEqual((await state(page)).subnets, batch.subnets);
  await page.unroute('**/api/ipam/subnets/delete');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#sub-name').inputValue(), 'Unsaved batch name');

  await deleteButton.click();
  await confirmation.click();
  await persisted(page, inventory => !inventory.subnets.some(item => item.id === emptySubnet.id), 'Subnet deletion');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
}

module.exports.runNative = () => run(checkNativeIpam);
if (require.main === module) run(checkIpam).catch(error => {console.error(error); process.exitCode = 1;});
