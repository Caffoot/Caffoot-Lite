// Check the real Device editor, browser controls and central saves without historical captures.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkNativeDevices({page}) {
  await page.evaluate(() => {switchTab('devices'); openDeviceModal('visual-device-4');});
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  const general = page.locator('#device-form-tab-general');
  await general.focus();
  await page.keyboard.press('End');
  assert.equal(await page.locator('#device-form-tab-notes').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Home');
  assert.equal(await general.getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#dev-name').inputValue(), 'Reception-PC');
  assert.ok(await page.locator('#dev-type').isDisabled());
  await general.click();
  const mount = page.locator('#dev-mount-type');
  await mount.selectOption('Wall Mounted');
  assert.equal(await mount.inputValue(), 'Wall Mounted');
  await mount.selectOption('Desktop');
  await page.locator('.device-editor-dialog [data-action="device-editor-back"]').click();
  await page.getByRole('button', {name: 'Close device details', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
}

// Check inventory figures, filtering and duplication using the existing six-Device fixture.
async function checkInventoryAndDuplication({page}) {
  const before = await state(page);
  await page.evaluate(() => {activeDeviceDetailsTab = 'overview'; deviceIntelligenceTab = 'overview'; switchTab('devices');});
  for (const [label, count] of [['Total Devices', '6'], ['With Primary IP', '5']]) {
    const metric = page.locator('.intelligence-metric').filter({has: page.getByText(label, {exact: true})});
    assert.equal(await metric.locator('.metric-number').innerText(), count);
  }
  await page.getByRole('tab', {name: 'Data Quality', exact: true}).click();
  const missing = page.locator('[data-action="device-intelligence-drilldown"][data-kind="missing"][data-value="ip"]');
  assert.equal(await missing.locator('.quality-number').innerText(), '1');
  await missing.click();
  const inventory = page.locator('[data-device-panel="inventory"]');
  const names = inventory.locator('button.device-name');
  assert.deepEqual(await names.allTextContents(), ['Legacy-Test-01']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('#device-search').fill('WS-0920');
  assert.deepEqual(await names.allTextContents(), ['Reception-PC']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('#device-status-filter').selectOption('Maintenance');
  assert.deepEqual(await names.allTextContents(), ['Storage-01']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('#device-type-filter').selectOption('Server - Physical');
  await inventory.locator('#device-sort').selectOption('name-asc');
  assert.deepEqual(await names.allTextContents(), ['Hypervisor-01', 'Legacy-Test-01']);
  await inventory.locator('#device-sort').selectOption('name-desc');
  assert.deepEqual(await names.allTextContents(), ['Legacy-Test-01', 'Hypervisor-01']);
  await inventory.locator('[data-action="clear-device-filters"]').click();
  await inventory.locator('button.device-name[data-id="visual-device-4"]').click();
  await page.locator('[data-action="duplicate-device-from-details"]').click();
  const form = page.locator('#device-editor-form');
  await form.waitFor();
  // A copy starts with a new identity, retaining the source classification and location.
  assert.equal(await form.getAttribute('data-duplicate-source-id'), 'visual-device-4');
  for (const field of ['name', 'serial', 'ip']) assert.equal(await form.locator('#dev-' + field).inputValue(), '');
  assert.equal(await form.locator('#dev-type').inputValue(), 'Desktop');
  assert.equal(await form.locator('#dev-location').inputValue(), 'Office');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices, before.devices);
}

// Storage controls must preserve the draft pool and VDEV fields when rebuilding the editor.
async function checkStorageControls({page}) {
  const before = await state(page);
  await page.evaluate(() => {switchTab('devices'); duplicateDevice('visual-device-0');});
  await page.locator('#device-form-tab-hardware').click();
  const storage = page.locator('#server-storage-controls');
  await storage.getByRole('button', {name: 'Add Pool', exact: true}).click();
  const poolName = storage.getByLabel('Pool Name', {exact: true});
  await poolName.fill('Fictional Data Pool');
  const vdevs = storage.locator('.server-storage-vdev');
  await vdevs.first().getByLabel('VDEV Layout').selectOption('Mirror');
  await storage.getByRole('button', {name: 'Add VDEV', exact: true}).click();
  assert.equal(await vdevs.count(), 2);
  assert.equal(await poolName.inputValue(), 'Fictional Data Pool');
  assert.equal(await vdevs.first().getByLabel('VDEV Layout').inputValue(), 'Mirror');
  await vdevs.last().getByRole('button', {name: 'Remove VDEV', exact: true}).click();
  assert.equal(await vdevs.count(), 1);
  await storage.locator('[data-server-boot-enabled]').check();
  await storage.getByLabel('Boot Storage Source').selectOption('pool');
  const bootPool = storage.getByLabel('Existing ZFS Boot Pool');
  await bootPool.selectOption({label: 'Fictional Data Pool'});
  assert.ok(await bootPool.inputValue());
  assert.equal(await storage.getByLabel('Number Of Boot Drives').count(), 0);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.deepEqual((await state(page)).devices, before.devices);
}

// Catalogue suggestions must save independently of existing Device records.
async function checkCatalogues({page}) {
  const before = await state(page);
  await page.evaluate(() => {activeDeviceDetailsTab = 'manufacturers'; switchTab('devices'); openHardwareManufacturerManager();});
  await page.locator('#manufacturer-name').fill('Fictional Manufacturer');
  await page.locator('input[name="catalogue-manufacturer-device-type"][value="Desktop"]').check();
  await page.evaluate(() => saveHardwareManufacturer());
  await persisted(page, value => value.settings.hardwareCatalogue?.some(item => item.manufacturer === 'Fictional Manufacturer' && item.type === 'Desktop'), 'Manufacturer association');
  await page.evaluate(() => openHardwareModelManager());
  const type = page.locator('#model-device-type');
  assert.ok(await type.isDisabled());
  await page.locator('#hardware-model-manufacturer-select').selectOption('Fictional Manufacturer');
  assert.deepEqual(await type.locator('option').evaluateAll(options => options.map(option => option.value)), ['', 'Desktop']);
  await type.selectOption('Desktop');
  await page.locator('#model-name').fill('Fictional Desktop Model');
  await page.evaluate(() => saveHardwareModel());
  await persisted(page, value => value.settings.hardwareCatalogue?.some(item => item.manufacturer === 'Fictional Manufacturer' && item.model === 'Fictional Desktop Model' && item.type === 'Desktop'), 'Model suggestion');

  // Archiving an unused suggestion retains its identity for restoration.
  await page.evaluate(() => openSoftwareCatalogueEditor());
  await page.locator('#software-custom-name').fill('Fictional Software');
  await page.evaluate(() => saveCustomSoftwareEntry());
  assert.match(await page.locator('#software-custom-error').innerText(), /Select at least one device type/);
  await page.locator('input[name="software-custom-type"][value="Desktop"]').check();
  await page.evaluate(() => saveCustomSoftwareEntry());
  const software = (await persisted(page, value => value.settings.installedSoftware?.some(item => item.label === 'Fictional Software'), 'Custom software')).settings.installedSoftware.find(item => item.label === 'Fictional Software');
  await page.evaluate(key => archiveSoftwareCatalogueEntry(key), software.key);
  assert.ok((await state(page)).settings.installedSoftware.find(item => item.key === software.key).archived);
  await page.evaluate(key => restoreArchivedSoftwareEntry(key), software.key);
  assert.ok(!(await state(page)).settings.installedSoftware.find(item => item.key === software.key).archived);

  await page.evaluate(() => openServerServiceEditor());
  await page.locator('#server-service-name-input').fill('Fictional Server Service');
  await page.evaluate(() => saveServerServiceEntry(''));
  const service = (await persisted(page, value => value.settings.serverFunctions?.some(item => item.label === 'Fictional Server Service'), 'Custom server service')).settings.serverFunctions.find(item => item.label === 'Fictional Server Service');
  await page.evaluate(key => archiveServerService(key), service.key);
  assert.ok((await state(page)).settings.serverFunctions.find(item => item.key === service.key).archived);
  await page.evaluate(key => restoreArchivedServerService(key), service.key);
  assert.ok(!(await state(page)).settings.serverFunctions.find(item => item.key === service.key).archived);

  await page.evaluate(() => openManageLocationsModal());
  await page.locator('[data-action="rename-device-catalogue-entry"][data-name="Office"]').click();
  const rename = page.locator('#device-catalogue-rename-value');
  await rename.fill('Unsaved Office');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await rename.inputValue(), 'Unsaved Office');
  await page.getByRole('button', {name: 'Done', exact: true}).click();
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual((await state(page)).deviceLocations, before.deviceLocations);

  // Inline catalogue creation selects the new suggestion without saving the Device draft.
  await page.evaluate(() => duplicateDevice('visual-device-4'));
  await page.locator('#dev-name').fill('Unsaved duplicate');
  await page.locator('#device-form-tab-hardware').click();
  await page.evaluate(() => openInlineDeviceQuickAdd('manufacturer'));
  await page.locator('#review-new-manufacturer').fill('Fictional Inline Manufacturer');
  await page.evaluate(() => saveInlineHardwareQuickAdd('manufacturer'));
  assert.equal(await page.locator('#dev-manufacturer').inputValue(), 'Fictional Inline Manufacturer');
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved duplicate');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const current = await state(page);
  assert.ok(current.settings.hardwareCatalogue.some(item => item.manufacturer === 'Fictional Inline Manufacturer' && item.type === 'Desktop'));
  assert.deepEqual(current.devices, before.devices);
}

async function checkDevices(session) {
  const {page} = session;
  await checkInventoryAndDuplication(session);
  await checkStorageControls(session);
  await checkCatalogues(session);
  await checkNativeDevices(session);
  const before = await state(page);
  await page.evaluate(() => openDeviceModal('visual-device-4'));
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-name').fill('Unsaved workstation');
  await page.locator('.device-editor-dialog [data-action="device-editor-back"]').click();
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
