// Verify approved connected-infrastructure Device fields in the existing editor.
const assert = require('node:assert/strict');
const path = require('node:path');
const {run, persisted} = require('../fixtures/browser-session.cjs');

run(async ({page, context, address, python, tmp}) => {
  const session = await (await context.request.get(address + '/api/session')).json();
  const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
  for (const kind of ['Network Video Recorder (NVR)', 'PoE Injector', 'IP Camera']) {
    const response = await context.request.post(address + '/api/inventory/device-catalogue/change', {
      headers, data: {kind: 'type', operation: 'add', oldName: '', newName: kind, expectedDevices: []}
    });
    assert.equal(response.status(), 200, await response.text());
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => openDeviceModal());
  const headings = page.locator('#dev-type');
  await headings.selectOption({label: 'Network Video Recorder (NVR) (Custom)'});
  assert.equal(await headings.inputValue(), 'Network Video Recorder (NVR)');
  assert.ok((await page.locator('#dev-mount-type option:not(:disabled)').allTextContents()).includes('Floor Standing'));
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.getByLabel('Number Of Camera Channels', {exact: true}).count(), 0);
  assert.equal(await page.getByRole('button', {name: 'Add Port Group', exact: true}).count(), 0);
  await page.locator('#device-form-tab-general').click();
  await headings.selectOption({label: 'PoE Injector (Custom)'});
  assert.equal(await headings.inputValue(), 'PoE Injector');
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.getByLabel('Number Of PoE Channels', {exact: true}).count(), 0);
  await page.locator('#device-form-tab-general').click();
  await headings.selectOption({label: 'IP Camera (Custom)'});
  assert.equal(await headings.inputValue(), 'IP Camera');
  assert.ok((await page.locator('#dev-mount-type option:not(:disabled)').allTextContents()).includes('Floor Standing'));
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.getByLabel('Camera Type', {exact: true}).count(), 0);
  await page.evaluate(() => closeModal(true));
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-name').fill('Fictional Network Recorder');
  const type = page.locator('#dev-type');
  await type.selectOption({label: 'Network Video Recorder (NVR)'});
  await page.locator('#dev-location').selectOption('Office');
  const mount = page.locator('#dev-mount-type');
  assert.deepEqual(await mount.locator('option:not(:disabled)').allTextContents(), [
    'Rack Mounted', 'On A Shelf', 'On A Desk'
  ]);
  await mount.selectOption('On A Desk');
  await page.locator('#device-form-tab-hardware').click();
  await page.getByLabel('Number Of Camera Channels', {exact: true}).fill('16');
  await page.getByLabel('Storage Type (Optional)', {exact: true}).selectOption('SATA HDD');
  await page.getByLabel('Number Of Hard Drives', {exact: true}).fill('2');
  await page.getByLabel('Storage Size', {exact: true}).fill('8');
  await page.getByLabel('Storage Unit', {exact: true}).selectOption('TB');
  await page.getByRole('button', {name: 'Add Port Group', exact: true}).click();
  assert.equal(await page.getByRole('group', {name: 'Port Group', exact: true}).count(), 1);
  const portType = page.getByLabel('Port Type', {exact: true});
  await portType.fill('rj45');
  assert.equal(await portType.inputValue(), 'RJ45');
  await page.getByLabel('Maximum Port Speed', {exact: true}).fill('1 Gbps');
  await page.getByLabel('Port Count', {exact: true}).fill('8');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  const savedNvr = await persisted(page, state => state.devices.some(device => device.name === 'Fictional Network Recorder'),
    'Network Video Recorder');
  const nvr = savedNvr.devices.find(device => device.name === 'Fictional Network Recorder');
  assert.equal(nvr.type, '__caffoot_builtin_nvr__');
  assert.equal(nvr.typeDetails.cameraChannelCount, '16');
  assert.equal(nvr.typeDetails.storageType, 'SATA HDD');
  assert.equal(nvr.typeDetails.storageUnit, 'TB');
  assert.equal(savedNvr.batch1.devices[nvr.id].portGroups[0].count, 8);
  assert.equal(savedNvr.batch1.devices[nvr.id].portGroups[0].portType, 'RJ45');
  assert.equal(nvr.primaryIp || '', '');
  await page.locator('#modal-container').waitFor({state: 'hidden'});

  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-name').fill('Fictional PoE Injector');
  await type.selectOption({label: 'PoE Injector'});
  await page.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-hardware').click();
  assert.deepEqual(await mount.locator('option:not(:disabled)').allTextContents(), [
    'Unknown', 'On A Desk', 'On A Shelf', 'Rack Mounted', 'Wall Mounted'
  ]);
  await page.getByLabel('Number Of PoE Channels', {exact: true}).fill('4');
  assert.equal(await page.getByRole('button', {name: 'Add Port Group', exact: true}).count(), 0);
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  const savedInjector = await persisted(page, state => state.devices.some(device => device.name === 'Fictional PoE Injector'),
    'PoE Injector');
  const injector = savedInjector.devices.find(device => device.name === 'Fictional PoE Injector');
  assert.equal(injector.type, '__caffoot_builtin_poe_injector__');
  assert.equal(injector.typeDetails.poeChannelCount, '4');
  assert.equal(savedInjector.batch1?.devices?.[injector.id]?.portGroups, undefined);
  assert.equal(savedInjector.batch1?.devices?.[injector.id]?.networkInterfaces, undefined);

  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-name').fill('Fictional Patio Camera');
  await type.selectOption({label: 'IP Camera'});
  await page.locator('#dev-location').selectOption('Office');
  assert.deepEqual(await mount.locator('option:not(:disabled)').allTextContents(), [
    'Wall Mounted', 'Ceiling Mounted', 'Pole Mounted', 'On A Desk'
  ]);
  await mount.selectOption('Pole Mounted');
  const cameraType = page.locator('#device-form-panel-general .device-editor-record-fields')
    .getByLabel('Camera Type', {exact: true});
  assert.equal(await page.locator('#device-form-panel-hardware').getByLabel('Camera Type', {exact:true}).count(), 0);
  assert.deepEqual((await cameraType.locator('option').allTextContents()).slice(1),
    ['Dome', 'Bullet', 'Turret', 'PTZ', 'Other']);
  await cameraType.selectOption('Other');
  for (const theme of ['light','dark']) {
    await page.evaluate(value => caffootSetTheme(value), theme);
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:950});
      await cameraType.scrollIntoViewIfNeeded();
      assert.ok(await cameraType.evaluate(control => {
        const box = control.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && box.height >= 40;
      }), theme + ' Camera Type at ' + width + ' px');
    }
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(() => caffootSetTheme('light'));
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  const savedCamera = await persisted(page, state => state.devices.some(device => device.name === 'Fictional Patio Camera'),
    'IP Camera');
  const camera = savedCamera.devices.find(device => device.name === 'Fictional Patio Camera');
  assert.equal(camera.type, '__caffoot_builtin_ip_camera__');
  assert.equal(camera.mountType, 'Pole Mounted');
  assert.equal(camera.typeDetails.cameraType, 'Other');
  assert.equal(savedCamera.batch1?.devices?.[camera.id]?.networkInterfaces, undefined);
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.evaluate(id => openDeviceDetailView(id), camera.id);
  for (const [record, label] of [[camera, 'IP Camera'], [injector, 'PoE Injector'], [nvr, 'Network Video Recorder (NVR)']]) {
    await page.evaluate(id => openDeviceDetailView(id), record.id);
    const overview = page.locator('#device-details-panel-overview');
    await overview.getByText(label, {exact: true}).waitFor();
    assert.ok(!(await overview.textContent()).includes(record.type));
  }
  await page.evaluate(id => openDeviceDetailView(id), camera.id);
  await page.getByRole('tab', {name: 'Hardware', exact: true}).click();
  await page.locator('#device-details-panel-hardware').getByText('Camera Type', {exact: true}).waitFor();
  await page.evaluate(id => { closeModal(true); openDeviceModal(id); }, camera.id);
  assert.equal(await cameraType.inputValue(), 'Other');
  await page.locator('#dev-name').fill('Unsaved Camera Name');
  python(`
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as connection:
    connection.execute('UPDATE device_edit_reservations SET expires_at=0 WHERE device_id=?', (sys.argv[2],))
`, [path.join(tmp, 'inventory.sqlite3'), camera.id]);
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.getByRole('alert').filter({hasText:'This editing session has ended.'}).waitFor();
  assert.equal(await page.locator('#dev-name').inputValue(), 'Unsaved Camera Name');
  await persisted(page, state => state.devices.some(device => device.id === camera.id &&
    device.name === camera.name), 'unchanged camera after rejected edit');

}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
