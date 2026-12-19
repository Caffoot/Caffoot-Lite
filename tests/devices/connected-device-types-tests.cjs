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



  await page.evaluate(() => { closeModal(true); openDeviceModal(); });
  const general = page.locator('#device-form-panel-general');
  const hardware = page.locator('#device-form-panel-hardware');
  const save = page.locator('button[form="device-editor-form"][type="submit"]');
  for (const label of ['IP Phone', 'Print Server', 'Tape Drive']) {
    assert.equal((await type.locator('option').allTextContents()).filter(text => text === label).length, 1);
  }
  await page.locator('#dev-name').fill('Fictional Tape Library');
  await type.selectOption({label: 'Tape Drive'});
  await page.locator('#dev-location').selectOption('Office');
  await mount.selectOption('On A Desk');
  const maker = general.locator('#dev-manufacturer-select');
  const model = general.locator('#dev-model-select');
  const subtype = general.getByLabel('Tape Drive Type', {exact: true});
  assert.equal(await subtype.inputValue(), '');
  await maker.selectOption({label: 'IBM'});
  await model.selectOption({label: 'TS4300'});
  assert.equal(await subtype.inputValue(), '');
  assert.deepEqual(await subtype.locator('option').allTextContents(),
    ['Not Recorded', 'Standalone Tape Drive', 'Tape Library']);
  assert.equal(await hardware.getByLabel('Number Of Tape Slots', {exact: true}).count(), 0);
  await subtype.selectOption('Tape Library');
  await page.locator('#device-form-tab-hardware').click();
  const slots = hardware.getByLabel('Number Of Tape Slots', {exact: true});
  assert.equal(await slots.inputValue(), '');
  await slots.fill('32');
  await save.click();
  const tapeState = await persisted(page, state => state.devices.some(row => row.name === 'Fictional Tape Library'),
    'Tape Library');
  const tape = tapeState.devices.find(row => row.name === 'Fictional Tape Library');
  assert.deepEqual([tape.type, tape.manufacturer, tape.model, tape.typeDetails.tapeDriveType, tape.typeDetails.tapeSlotCount],
    ['__caffoot_builtin_tape_drive__', 'IBM', 'TS4300', 'Tape Library', '32']);
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.evaluate(id => openDeviceModal(id), tape.id);
  await subtype.selectOption('Standalone Tape Drive');
  await save.click();
  await page.getByRole('alert').filter({hasText: 'Clear Number Of Tape Slots or select Tape Library.'}).waitFor();
  assert.equal(await slots.inputValue(), '32');
  await slots.fill('');
  await save.click();
  const changed = await persisted(page,
    state => state.devices.find(row => row.id === tape.id).typeDetails.tapeDriveType === 'Standalone Tape Drive',
    'updated tape subtype');
  assert.equal(changed.devices.find(row => row.id === tape.id).typeDetails.tapeSlotCount, undefined);
  await page.locator('#modal-container').waitFor({state: 'hidden'});

  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-name').fill('Fictional Multifunction Printer');
  await type.selectOption({label: 'Printer'});
  await page.locator('#dev-location').selectOption('Office');
  await mount.selectOption('On A Desk');
  const printerType = general.getByLabel('Printer Type', {exact: true});
  assert.deepEqual(await printerType.locator('option').allTextContents(), ['Not Recorded', 'Standard', 'Multifunction']);
  assert.equal(await printerType.inputValue(), '');
  await printerType.selectOption('Multifunction');
  await save.click();
  const printed = await persisted(page, state => state.devices.some(row => row.name === 'Fictional Multifunction Printer'),
    'Multifunction Printer');
  const printer = printed.devices.find(row => row.name === 'Fictional Multifunction Printer');
  assert.equal(printer.type, 'Printer');
  assert.equal(printer.typeDetails.printerType, 'Multifunction');
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  await page.evaluate(id => openDeviceDetailView(id), printer.id);
  const overview = page.locator('#device-details-panel-overview');
  await overview.getByText('Multifunction', {exact: true}).waitFor();

  // Use the same approved chassis before and after the draft records a port count.
  await page.evaluate(() => closeModal(true));
  await page.evaluate(() => openDeviceModal());
  await type.selectOption({label: 'Switch'});
  const graphic = page.locator('#device-form-panel-general .device-general-graphic img');
  const portNumbers = () => graphic.evaluate(async image => {
    await image.decode();
    const svg = decodeURIComponent(image.getAttribute('src').split(',')[1]);
    return [...svg.matchAll(/data-art-port="(\d+)"/g)].map(match => Number(match[1]));
  });
  await graphic.waitFor();
  assert.deepEqual(await portNumbers(), []);
  const dimensions = () => graphic.evaluate(async image => {
    await image.decode();
    const bounds = image.getBoundingClientRect();
    return [image.naturalWidth, image.naturalHeight, bounds.width, bounds.height];
  });
  const rackSize = await dimensions();
  const portCount = page.locator('#device-detail-portCount');
  assert.equal(await portCount.inputValue(), '');
  for (const count of ['7', '24', '48', '']) {
    await page.locator('#device-form-tab-hardware').click();
    await portCount.fill(count);
    await page.locator('#device-form-tab-general').click();
    assert.deepEqual(await portNumbers(), Array.from({length:Number(count)}, (_, index) => index + 1));
    assert.deepEqual(await dimensions(), rackSize, 'Adding or clearing ports must not resize the approved rack chassis.');
  }

  await page.locator('#device-form-tab-hardware').click();
  await portCount.fill('49');
  await page.locator('#device-form-tab-general').click();
  const previewContainer = general.locator('.device-general-graphic');
  assert.deepEqual(await portNumbers(), Array.from({length:49}, (_, index) => index + 1));
  assert.deepEqual(await dimensions(), rackSize);
  assert.equal(await previewContainer.getByRole('button').count(), 0);
  await page.locator('#device-form-tab-hardware').click();
  await portCount.fill('52');
  const addGroup = hardware.getByRole('button', {name:'Add Port Group', exact:true});
  const groups = hardware.getByRole('group', {name:'Port Group', exact:true});
  for (const [name, first, quantity] of [['RJ45', '1', '48'], ['SFP', '49', '4']]) {
    await addGroup.click();
    const last = groups.last();
    await last.getByLabel('Port Type', {exact:true}).fill(name);
    await last.getByLabel('First Port Number', {exact:true}).fill(first);
    await last.getByLabel('Port Count', {exact:true}).fill(quantity);
  }
  await page.locator('#device-form-tab-general').click();
  const symbols = await graphic.evaluate(async image => {
    await image.decode();
    const svg = decodeURIComponent(image.src.split(',')[1]);
    return [...svg.matchAll(/data-art-port="(\d+)" data-art-connector="([a-z0-9]+)"/g)]
      .map(match => [Number(match[1]), match[2]]);
  });
  assert.deepEqual(symbols, Array.from({length:52}, (_, index) => [index + 1, index < 48 ? 'rj45' : 'sfp']));
  assert.deepEqual(await dimensions(), rackSize);
  assert.equal(await previewContainer.getByRole('button').count(), 0);
  assert.equal(await previewContainer.getByRole('status').isVisible(), false);
  await page.locator('#device-form-tab-hardware').click();
  await portCount.fill('60');
  await groups.last().getByLabel('Port Count', {exact:true}).fill('12');
  await page.locator('#device-form-tab-general').click();
  assert.deepEqual(await portNumbers(), Array.from({length:60}, (_, index) => index + 1));
  assert.deepEqual(await dimensions(), rackSize);
  assert.equal(await previewContainer.getByRole('button').count(), 0);
  assert.equal(await previewContainer.getByRole('status').isVisible(), false);

  await page.locator('#device-form-tab-hardware').click();
  await portCount.fill('96');
  await groups.last().getByLabel('Port Count', {exact:true}).fill('48');
  await page.locator('#device-form-tab-general').click();
  const densePorts = await graphic.evaluate(async image => {
    await image.decode();
    const svg = new DOMParser().parseFromString(decodeURIComponent(image.getAttribute('src').split(',')[1]), 'image/svg+xml');
    return Array.from(svg.querySelectorAll('[data-art-port]'), node => ({
      number:Number(node.dataset.artPort), connector:node.dataset.artConnector,
      row:node.getAttribute('transform').split(',')[1].slice(0, -1),
      label:Number(node.querySelector('text').textContent),
    }));
  });
  assert.deepEqual(densePorts.map(({number, label, connector}) => [number, label, connector]),
    Array.from({length:96}, (_, index) => [index + 1, index + 1, index < 48 ? 'rj45' : 'sfp']));
  assert.deepEqual([...new Set(densePorts.map(port => port.row))].sort(), ['43', '75']);
  assert.deepEqual(await dimensions(), rackSize);
  assert.equal(await previewContainer.getByRole('status').isVisible(), false);
  assert.equal(await previewContainer.getByRole('button').count(), 0);

  // Sub-pixel repeat runs preserve type and exact recorded numbering without truncation.
  const extreme = await page.evaluate(() => {
    const total = Number.MAX_SAFE_INTEGER;
    const groups = [{id:'first', firstPortNumber:1, count:48, portType:'RJ45'},
      {id:'last', firstPortNumber:49, count:total - 48, portType:'SFP'}];
    const portModel = window.caffootNetworkConnectivity.groupPortOwner(groups, 'fictional');
    const svg = new DOMParser().parseFromString(window.CaffootEquipmentGraphics.svg(
      {type:'Switch', mountType:'Rack Mounted', deviceForm:true, generalPreview:true, portModel}), 'image/svg+xml');
    const runs = [...svg.querySelectorAll('[data-connector-count]')];
    return {counts:runs.reduce((counts, node) => {
      const kind = node.dataset.artConnector;
      counts[kind] = (counts[kind] || 0) + Number(node.dataset.connectorCount);
      return counts;
    }, {}), first:Math.min(...runs.map(node => Number(node.dataset.connectorFirst))),
    last:Math.max(...runs.map(node => Number(node.dataset.connectorLast))), size:svg.documentElement.getAttribute('viewBox')};
  });
  assert.deepEqual(extreme, {counts:{rj45:48, sfp:Number.MAX_SAFE_INTEGER - 48},
    first:1, last:Number.MAX_SAFE_INTEGER, size:'0 0 960 126'});
  await page.locator('#device-form-tab-hardware').click();
  await portCount.fill('60');
  await groups.last().getByLabel('Port Count', {exact:true}).fill('12');
  await page.locator('#device-form-tab-general').click();

  const checkDesktopPreview = async panel => {
    const preview = panel.locator('.device-general-desktop-preview');
    await preview.waitFor({state:'attached'});
    await preview.waitFor();
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => caffootSetTheme(value), theme);
      for (const width of [1440, 1200, 1199, 1024, 768, 390, 320]) {
        await page.setViewportSize({width, height:950});
        assert.equal(await preview.isVisible(), width >= 1200, theme + ' preview at ' + width);
        if (width < 1200) {
          assert.equal(await preview.evaluate(node => {
            const panel = node.parentElement;
            const measure = () => [panel.offsetHeight, ...Array.from(panel.children)
              .filter(child => child !== node).map(child => child.offsetTop)].join(',');
            const withPreview = measure();
            node.remove();
            const withoutPreview = measure();
            panel.prepend(node);
            return withPreview === withoutPreview;
          }), true, theme + ' no reserved preview space at ' + width);
        }
      }
    }
    await page.setViewportSize({width:1440, height:950});
    await page.evaluate(() => caffootSetTheme('light'));
    await preview.waitFor();
    assert.equal(await preview.getByRole('button').count(), 0);
  };
  await checkDesktopPreview(general);

  await page.locator('#dev-name').fill('Fictional Mixed Rack Switch');
  await page.locator('#dev-rack-id').selectOption('rack-0');
  await page.locator('#dev-rack-u').selectOption('20');
  await page.locator('#dev-location').selectOption('Office');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  const mixed = await persisted(page, state => state.devices.some(device => Number(device.typeDetails?.portCount) === 60),
    'Mixed Rack Switch');
  const switchDevice = mixed.devices.find(row => Number(row.typeDetails?.portCount) === 60);
  assert.equal(switchDevice.typeDetails.portCount, '60');
  for (const editing of [true, false]) {
    await page.evaluate(({id, editing}) => editing ? openDeviceModal(id) : openDeviceDetailView(id),
      {id:switchDevice.id, editing});
    const panel = editing ? general : overview;
    await checkDesktopPreview(panel);
    const image = panel.locator('.device-general-desktop-preview img');
    await page.waitForFunction(() => {
      const image = document.querySelector('.device-general-desktop-preview img');
      return image?.src.includes('data-art-connector%3D%22sfp%22');
    });
    const connectors = await image.evaluate(async image => {
      await image.decode();
      return [...decodeURIComponent(image.getAttribute('src').split(',')[1])
        .matchAll(/data-art-port="(\d+)" data-art-connector="([a-z0-9]+)"/g)]
        .map(match => [Number(match[1]), match[2]]);
    });
    assert.deepEqual(connectors, Array.from({length:60}, (_, index) => [index + 1, index < 48 ? 'rj45' : 'sfp']));
    await page.setViewportSize({width:390, height:950});
    await page.locator(editing ? '#device-form-tab-hardware' : '#device-details-tab-hardware').click();
    const hardware = page.locator(editing ? '#device-form-panel-hardware' : '#device-details-panel-hardware');
    await hardware.getByRole('heading', {name:'Network Ports', exact:true}).waitFor();
    await page.evaluate(() => closeModal(true));
    await page.setViewportSize({width:1440, height:950});
  }
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers, data: {feature: 'suppliers', enabled: true}
  });
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => openDeviceModal());
  const preview = general.locator('.device-general-graphic img');
  const readPreview = () => preview.evaluate(async image => {
    await image.decode();
    return decodeURIComponent(image.src.split(',')[1]);
  });
  for (const [label, field, pattern] of [
    ['UPS', 'powerOutlets', /<text [^>]+>Outlet \d+<\/text>/g],
    ['PDU', 'pduOutletCount', /<text [^>]+>Outlet \d+<\/text>/g],
    ['PoE Injector', 'poeChannelCount', /<text [^>]+>Data In(?: \d+)?<\/text>/g]
  ]) {
    await type.selectOption({label});
    assert.equal((await readPreview()).match(pattern)?.length ?? 0, 0, label + ' blank preview');
    const emptyChassis = label === 'PoE Injector' ? null : (await readPreview()).match(/<rect[^>]*>/)?.[0];
    await page.locator('#device-form-tab-hardware').click();
    const quantity = page.locator('[data-device-detail-field="' + field + '"]');
    assert.equal(await quantity.inputValue(), '', label + ' has no default quantity');
    for (const value of label === 'PoE Injector' ? ['4', '8', ''] : ['4', '8', '24', '']) {
      await quantity.fill(value);
      await page.locator('#device-form-tab-general').click();
      const svg = await readPreview();
      assert.equal(svg.match(pattern)?.length ?? 0, Number(value), label + ' draft quantity');
      if (emptyChassis) assert.equal(svg.match(/<rect[^>]*>/)?.[0], emptyChassis, label + ' fixed chassis');
      if (label === 'PoE Injector') {
        assert.equal(svg.match(/>PoE Out(?: \d+)?<\/text>/g)?.length ?? 0, Number(value));
        assert.equal(svg.match(/>Power Input<\/text>/g)?.length, 1);
      }
      await page.locator('#device-form-tab-hardware').click();
    }
    await page.locator('#device-form-tab-general').click();
  }
  await type.selectOption({label: 'Router'});
  await mount.selectOption('Wall Mounted');
  assert.doesNotMatch(await readPreview(), /cx="951"/);
  await page.locator('#device-form-tab-hardware').click();
  await portCount.fill('8');
  await page.locator('#device-form-tab-general').click();
  assert.equal((await readPreview()).match(/data-art-port=/g)?.length, 8);
  await mount.selectOption('Rack Mounted');
  assert.match(await readPreview(), /cx="951"/);
  assert.equal((await readPreview()).match(/data-art-port=/g)?.length, 8);
  await page.evaluate(() => closeModal(true));

  const compactActions = [
    ['#dev-location', '+ Add Location'], ['#dev-supplier', '+ Add Supplier']
  ];
  for (const id of [null, printer.id]) {
    await page.evaluate(id => openDeviceModal(id), id);
    await page.locator('#device-editor-form').waitFor();
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => caffootSetTheme(value), theme);
      for (const width of [1440, 1200, 390, 320]) {
        await page.setViewportSize({width, height: 950});
        for (const [selector, label] of compactActions) {
          const input = general.locator(selector);
          const action = general.getByRole('button', {name: label, exact: true});
          const box = await input.boundingBox();
          const target = await action.boundingBox();
          assert.ok(box && target, label + ' visible');
          assert.ok(target.x >= 0 && target.x + target.width <= width + 0.1, label + ' within the viewport');
          if (width >= 1200) {
            assert.ok(target.x >= box.x + box.width && Math.abs(target.y - box.y) <= 4, label + ' beside its field');
          } else assert.ok(target.y >= box.y + box.height, label + ' stacked on mobile');
          assert.ok(target.height >= 38, label + ' retains its control height');
          await input.focus();
          await page.keyboard.press('Tab');
          assert.equal(await action.evaluate(el => el === document.activeElement), true, label + ' follows its input');
        }
      }
    }
    await page.evaluate(() => closeModal(true));
  }

}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
