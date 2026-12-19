// Check the Device Details Power controls using disposable HTTPS and SQLite.
'use strict';

const assert = require('node:assert/strict');
const {run, persisted} = require('../fixtures/browser-session.cjs');

async function checkPower({context, address, page}) {
    const token = (await (await context.request.get(address + '/api/session')).json()).csrf_token;
    const headers = {Origin: address, 'X-CSRF-Token': token};
    for (const [id, type, typeDetails] of [
        ['Fictional Power Switch', 'Switch', {}], ['Fictional Power UPS', 'UPS', {powerOutlets: 6}]
    ]) {
        const response = await context.request.post(address + '/api/devices/create', {
            headers, data: {record: {id, name: id, type, typeDetails, mountType: 'Desktop', location: 'Office'}}
        });
        assert.equal(response.status(), 200, await response.text());
    }
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    async function openPower(id) {
        await page.evaluate(deviceId => openDeviceDetailView(deviceId), id);
        await page.getByRole('tab', {name: 'Hardware', exact: true}).click();
        await page.locator('[data-device-power]').getByRole('button', {name: 'Power Connection', exact: true}).waitFor();
    }
    await openPower('Fictional Power Switch');
    await page.locator('[data-device-power]').getByRole('button', {name: 'Power Connection', exact: true}).click();
    const form = page.locator('#connected-power-form');
    await form.getByLabel('Power Source').selectOption('UPS');
    await form.getByRole('button', {name: 'UPS', exact: true}).click();
    await page.getByRole('listbox').getByRole('option', {name: 'Fictional Power UPS', exact: true}).click();
    await form.getByLabel('Outlet').selectOption('3');
    for (const theme of ['light', 'dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        for (const width of [1440, 390, 320]) {
            await page.setViewportSize({width, height: 850});
            const fit = await form.evaluate(root => {
                const modal = root.closest('#modal-content');
                return modal.scrollWidth <= modal.clientWidth + 1 &&
                    [...root.querySelectorAll('select,button')].filter(control => control.getClientRects().length)
                    .every(control => {
                        const edges = control.getBoundingClientRect();
                        return edges.width > 0 && edges.left >= -1 && edges.right <= innerWidth + 1;
                    });
            });
            assert.ok(fit, `${theme} at ${width} px`);
        }
    }
    const [result] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/inventory/power-connections') &&
            response.request().method() === 'POST'),
        form.getByRole('button', {name: 'Save', exact: true}).click()
    ]);
    assert.equal(result.status(), 200, await result.text());
    assert.equal((await result.json()).record.inputNumber, null);
    await page.locator('[data-device-power]').getByText('Fictional Power UPS · Outlet 3', {exact: true}).waitFor();
    await openPower('Fictional Power UPS');
    assert.equal(await page.locator('[data-device-power]').getByText('Fictional Power UPS',{exact:true}).count(),1);
    for (const theme of ['light', 'dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        const name = page.locator('[data-device-power] .connected-power-capacity h3');
        const ratio = await name.evaluate(node => {
            const luminance = colour => {
                const channels = colour.match(/[\d.]+/g).slice(0, 3).map(value => {
                    const level = Number(value) / 255;
                    return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
                });
                return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
            };
            const text = luminance(getComputedStyle(node).color);
            const surface = luminance(getComputedStyle(node.closest('.connected-power-chassis')).backgroundColor);
            return (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
        });
        assert.ok(ratio >= 4.5, `UPS name is ${ratio.toFixed(2)}:1 in ${theme} mode`);
    }
    await page.getByRole('button', {name: 'Outlet 3 Connected', exact: true}).click();
    await page.locator('[data-device-power]').getByText('Fictional Power Switch', {exact: true}).waitFor();

    await openPower('Fictional Power Switch');
    await page.locator('[data-device-power]').getByRole('button', {name: 'Power Connection', exact: true}).click();
    await form.getByLabel('Outlet').selectOption('');
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    await page.locator('[data-device-power]').getByText('Fictional Power UPS · Outlet Not Recorded', {exact: true}).waitFor();
    await openPower('Fictional Power UPS');
    await page.locator('[data-device-power]').getByRole('heading', {name: 'Outlet Not Recorded', exact: true}).waitFor();
    await page.locator('[data-device-power]').getByText('Fictional Power Switch', {exact: true}).waitFor();
    await openPower('Fictional Power Switch');
    await page.locator('[data-device-power]').getByRole('button', {name: 'Power Connection', exact: true}).click();
    await form.getByLabel('Power Source').selectOption('Wall Socket');
    await form.getByRole('button', {name: 'Location', exact: true}).click();
    await page.getByRole('listbox').getByRole('option', {name: 'Office', exact: true}).click();
    await form.getByRole('button', {name: 'Add Socket', exact: true}).click();
    const reference = form.getByLabel('Socket Reference', {exact: true});
    const addSocket = form.locator('[data-power-socket-save]');
    const requests = [];
    const trackSocket = request => {
        if (request.method() === 'POST' && request.url().endsWith('/api/inventory/wall-sockets'))
            requests.push(request);
    };
    page.on('request', trackSocket);
    await addSocket.click();
    const referenceError = form.locator('#connected-power-new-socket-error');
    assert.equal(await reference.getAttribute('aria-invalid'), 'true');
    assert.equal(await reference.getAttribute('aria-describedby'), await referenceError.getAttribute('id'));
    assert.ok(await reference.evaluate(field => field === document.activeElement));
    await reference.press('Space');
    assert.equal(await reference.inputValue(), ' ');
    assert.equal(await reference.getAttribute('aria-invalid'), 'true');
    assert.equal(await reference.getAttribute('aria-describedby'), await referenceError.getAttribute('id'));
    assert.ok(await referenceError.isVisible());
    assert.equal(await referenceError.textContent(), 'Enter a Socket Reference.');
    assert.deepEqual(requests, []);
    await reference.fill('Fictional A12');
    assert.equal(await reference.getAttribute('aria-invalid'), null);
    assert.equal(await reference.getAttribute('aria-describedby'), null);
    assert.ok(await referenceError.isHidden());
    page.off('request', trackSocket);
    const [socket] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/inventory/wall-sockets') &&
            response.request().method() === 'POST'),
        form.locator('[data-power-socket-save]').click()
    ]);
    assert.equal(socket.status(), 200, await socket.text());
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    await page.locator('[data-device-power]').getByText('Office · Fictional A12', {exact: true}).waitFor();
    const savedPower = await (await context.request.get(address + '/api/inventory/power-connections')).json();
    const feed = savedPower.powerConnections.find(row => row.inputDeviceId === 'Fictional Power Switch');
    assert.equal(feed.sourceSocketId, (await socket.json()).sockets[0].id);
    assert.equal(feed.sourceDeviceId, null);
    assert.equal(feed.outletNumber, null);


    // A confirmed Hardware count does not convert the existing equipment-level feed.
    const switchId = 'Fictional Power Switch';
    await page.evaluate(id => { closeModal(true); openDeviceModal(id); }, switchId);
    await page.locator('#device-form-tab-hardware').click();
    const count = page.getByLabel('Number Of Power Inputs', {exact: true});
    assert.equal(await count.inputValue(), '');
    await count.fill('2');
    const saveDevice = page.locator('button[form="device-editor-form"][type="submit"]');
    await saveDevice.click();
    await persisted(page, state => state.devices.some(device => device.id === switchId &&
        device.typeDetails?.powerInputCount === '2'), 'confirmed Power Input count');
    await page.locator('#modal-container').waitFor({state: 'hidden'});
    let feeds = (await (await context.request.get(address + '/api/inventory/power-connections')).json()).powerConnections;
    assert.deepEqual(feeds.filter(row => row.inputDeviceId === switchId), [feed]);

    await page.evaluate(id => openDeviceDetailView(id), switchId);
    await page.getByRole('tab', {name: 'Hardware', exact: true}).click();
    const details = page.locator('[data-device-power]');
    await details.getByText('Office · Fictional A12', {exact: true}).waitFor();
    await details.getByRole('button', {name: 'Power Connection: PSU 2', exact: true}).click();
    assert.equal(await form.getByText('Fictional Power Switch · PSU 2', {exact: true}).count(), 1);
    assert.equal(await form.getByLabel('Power Source').inputValue(), '');
    await form.getByLabel('Power Source').selectOption('UPS');
    await form.getByRole('button', {name: 'UPS', exact: true}).click();
    await page.getByRole('listbox').getByRole('option', {name: 'Fictional Power UPS', exact: true}).click();
    await form.getByLabel('Outlet', {exact: true}).selectOption('5');
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    await details.getByText('Fictional Power UPS · Outlet 5', {exact: true}).waitFor();
    feeds = (await (await context.request.get(address + '/api/inventory/power-connections')).json()).powerConnections;
    assert.deepEqual(feeds.find(row => row.id === feed.id), feed);
    assert.equal(feeds.find(row => row.inputDeviceId === switchId && row.inputNumber === 2)?.outletNumber, 5);
    await page.evaluate(id => { closeModal(true); openDeviceModal(id); }, switchId);
    await page.locator('#device-form-tab-hardware').click();
    assert.equal(await count.inputValue(), '2');
    await count.fill('1');
    await saveDevice.click();
    await page.getByText(/resolve the documented power input connections/i).waitFor();
    assert.equal((await (await context.request.get(address + '/api/inventory/state')).json()).devices
        .find(device => device.id === switchId).typeDetails.powerInputCount, '2');
    await page.evaluate(() => closeModal(true));
    await page.evaluate(id => openDeviceDetailView(id), switchId);
    await page.getByRole('tab', {name:'Hardware',exact:true}).click();
    const disconnect = details.getByRole('button',{name:'Disconnect PSU 2',exact:true});
    page.once('dialog', dialog => dialog.dismiss());
    await disconnect.click();
    assert.deepEqual((await (await context.request.get(address + '/api/inventory/power-connections')).json()).powerConnections,feeds);
    page.once('dialog', dialog => dialog.accept());
    const [removed] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/inventory/power-connections/delete') &&
            response.request().method() === 'POST'), disconnect.click()
    ]);
    assert.equal(removed.status(),200,await removed.text());
    await disconnect.waitFor({state:'hidden'});
    assert.deepEqual((await (await context.request.get(address + '/api/inventory/power-connections')).json())
        .powerConnections.filter(row => row.inputDeviceId === switchId), [feed]);
    await page.evaluate(() => closeModal(true));

    const rackId = 'rack';
    const accessory = {id: 'power-fixture-pdu', name: 'Fictional Rack PDU', rackId, face: 'front',
        side: 'left', type: 'pdu_vertical', startU: 1, heightU: 2, pduOutletCount: 4};
    const created = await context.request.post(address + '/api/inventory/record/save', {
        headers, data: {collection: 'rackAccessories', id: accessory.id, record: accessory}
    });
    assert.equal(created.status(), 200, await created.text());
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id => {
        switchTab('racks');
        activeRackSection = 'inventory';
        isRackDetailOpen = true;
        selectedRackId = id;
        activeRackTab = 'view';
        activeRackFace = 'front';
        renderContent();
    }, rackId);
    await page.locator(`[data-vertical-accessory="${accessory.id}"]`).click();
    const rackPower = page.locator('[data-rack-accessory-power]');
    const rackPowerDetails = page.locator('[data-rack-accessory-power-details]');
    for (const width of [1440, 390, 320]) {
        await page.setViewportSize({width, height: 900});
        assert.ok(await rackPowerDetails.evaluate((details, viewport) => {
            const diagram = details.closest('form').querySelector('[data-rack-accessory-power]');
            const a = diagram.getBoundingClientRect();
            const b = details.getBoundingClientRect();
            return viewport === 1440 ? b.left > a.right : b.top > a.bottom;
        }, width), 'Vertical PDU field and details placement at ' + width + ' px');
    }

    await rackPower.getByRole('button', {name: 'Outlet 4 Not Recorded', exact: true}).waitFor();
    assert.equal(await rackPower.getByText('4 Outlets', {exact: true}).count(), 1);
    // Opening Power cannot silently discard an existing Rack placement draft.
    const nameField = page.locator('#rack-accessory-form [name="name"]');
    await nameField.fill('Unsaved Draft');
    await rackPowerDetails.getByRole('button', {name: 'Power Connection', exact: true}).click();
    await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
    assert.equal(await nameField.inputValue(), 'Unsaved Draft');
    await rackPowerDetails.getByRole('button', {name: 'Power Connection', exact: true}).click();
    await page.locator('#discard-dialog [data-action="discard-device-form-changes"]').click();
    await form.getByLabel('Power Source').selectOption('UPS');
    await form.getByRole('button', {name: 'UPS', exact: true}).click();
    await page.getByRole('listbox').getByRole('option', {name: 'Fictional Power UPS', exact: true}).click();
    await form.getByLabel('Outlet', {exact: true}).selectOption('4');
    const [rackFeed] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/inventory/power-connections') &&
            response.request().method() === 'POST'),
        form.getByRole('button', {name: 'Save', exact: true}).click()
    ]);
    assert.equal(rackFeed.status(), 200, await rackFeed.text());
    assert.equal((await rackFeed.json()).record.inputAccessoryId, accessory.id);
    await rackPowerDetails.getByText('Fictional Power UPS · Outlet 4', {exact: true}).waitFor();
    assert.equal(await nameField.inputValue(), accessory.name);

    // Record the outgoing outlet as one feed on the receiving Device, not a second PDU supply.
    await rackPower.getByRole('button', {name: 'Outlet 2 Not Recorded', exact: true}).click();
    await rackPowerDetails.getByRole('button', {name: 'Connect Receiving Device', exact: true}).click();
    await form.getByRole('button', {name: 'Receiving Device', exact: true}).click();
    await page.getByRole('listbox').getByRole('option', {name: 'Fictional Power Switch', exact: true}).click();
    await form.getByLabel('Device Power Input', {exact: true}).selectOption('2');
    const [outgoing] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/inventory/power-connections') &&
            response.request().method() === 'POST'),
        form.getByRole('button', {name: 'Save', exact: true}).click()
    ]);
    assert.equal(outgoing.status(), 200, await outgoing.text());
    const outgoingFeed = (await outgoing.json()).record;
    assert.equal(outgoingFeed.sourceAccessoryId, accessory.id);
    assert.equal(outgoingFeed.inputDeviceId, switchId);
    assert.equal(outgoingFeed.inputNumber, 2);
    assert.equal(outgoingFeed.outletNumber, 2);
    await rackPower.getByRole('button', {name: 'Outlet 2 Connected', exact: true}).click();
    await rackPowerDetails.getByText(switchId, {exact: true}).waitFor();
    await rackPowerDetails.getByText('Fictional Power UPS · Outlet 4', {exact: true}).waitFor();
    await page.evaluate(id => { closeModal(true); openDeviceDetailView(id); }, switchId);
    await page.getByRole('tab', {name:'Hardware',exact:true}).click();
    await details.getByText('Fictional Rack PDU · Outlet 2', {exact:true}).waitFor();
    assert.deepEqual((await (await context.request.get(address + '/api/inventory/power-connections')).json())
        .powerConnections.filter(row => row.sourceAccessoryId === accessory.id), [outgoingFeed]);

    await page.evaluate(id => { closeModal(true); openRackSlotPlacementDialog(id, 12, 'accessory'); }, rackId);
    const placement = page.locator('#rack-placement-form');
    await placement.locator('#place-accessory-type').selectOption('pdu_horizontal');
    const accessoryName = placement.locator('#place-accessory-name-input');
    assert.equal(await accessoryName.getAttribute('placeholder'), 'Horizontal Rack PDU');
    assert.equal(await accessoryName.inputValue(), '', 'The type hint does not set a saved accessory name.');
    const outletCount = placement.getByLabel('Number Of Power Outlets (Optional)', {exact:true});
    assert.equal(await outletCount.inputValue(), '');
    const draftGraphic = placement.locator('.device-general-graphic img');
    const draftOutlets = () => draftGraphic.evaluate(async image => {
        await image.decode();
        return decodeURIComponent(image.src.split(',')[1]).match(/>Outlet \d+<\/text>/g)?.length ?? 0;
    });
    assert.equal(await draftOutlets(), 0, 'The blank draft renders an unpopulated chassis.');
    for (const width of [1440, 390, 320]) {
        await page.setViewportSize({width, height: 950});
        const graphic = await draftGraphic.boundingBox();
        const fields = await placement.locator('.rack-form-grid').boundingBox();
        assert.ok(graphic && fields && graphic.y + graphic.height <= fields.y &&
            Math.abs(graphic.x + graphic.width / 2 - (fields.x + fields.width / 2)) <= 2,
            'Horizontal draft is centred above the fields at ' + width + ' px.');
    }
    await page.setViewportSize({width: 1440, height: 950});
    const chassis = () => draftGraphic.evaluate(image =>
        decodeURIComponent(image.src.split(',')[1]).match(/<rect[^>]*>/)?.[0]);
    assert.equal(await chassis(), '<rect width="480" height="72" rx="4" fill="#252a30"/>');
    await outletCount.fill('8');
    assert.equal(await draftOutlets(), 8, 'Draft outlets update before placing the accessory.');
    assert.equal(await chassis(), '<rect width="480" height="72" rx="4" fill="#252a30"/>');
    await outletCount.fill('9');
    assert.equal(await draftOutlets(), 9);
    assert.equal(await placement.locator('.device-general-graphic').getByRole('button').count(), 0);
    assert.match(await draftGraphic.evaluate(image => decodeURIComponent(image.src.split(',')[1])), />Outlet 9</);
    assert.equal(await chassis(), '<rect width="480" height="72" rx="4" fill="#252a30"/>');
    assert.equal(await outletCount.inputValue(), '9');
    await outletCount.fill('8');
    assert.equal(await draftOutlets(), 8);

    await placement.locator('#place-accessory-name-input').fill('Fictional Horizontal Rack PDU');
    const available = placement.locator('#assign-u-start option').nth(1);
    await placement.locator('#assign-u-start').selectOption(await available.getAttribute('value'));
    await placement.getByRole('button', {name:'Place Equipment',exact:true}).click();
    const inventory = await persisted(page, state => state.rackAccessories.some(row =>
        row.name === 'Fictional Horizontal Rack PDU' && row.pduOutletCount === 8), 'horizontal PDU count');
    const horizontal = inventory.rackAccessories.find(row => row.name === 'Fictional Horizontal Rack PDU');
    const importChecks = await page.evaluate(({rack, accessory}) => {
        const check = changed => findRackImportConflicts({devices:[], racks:[rack], rackAccessories:[changed]});
        return {valid:check(accessory), invalidCount:check({...accessory, pduOutletCount:0}),
            invalidType:check({...accessory, type:'brush'})};
    }, {rack:inventory.racks.find(row => row.id === horizontal.rackId), accessory:horizontal});
    assert.deepEqual(importChecks.valid, [], 'A saved horizontal PDU count is valid in backup review.');
    assert.match(importChecks.invalidCount.join(' '), /invalid number of power outlets/);
    assert.match(importChecks.invalidType.join(' '), /invalid number of power outlets/);
    await placement.waitFor({state:'hidden'});
    await page.evaluate(row => openRackAccessoryEditor(row.rackId, row.startU, row.id), horizontal);
    const horizontalEditor = page.locator('#rack-accessory-form');
    assert.equal(await horizontalEditor.getByLabel('Number Of Power Outlets (Optional)').inputValue(), '8');
    const horizontalPower = horizontalEditor.locator('[data-rack-accessory-power]');
    await horizontalPower.getByRole('button', {name:'Outlet 8 Not Recorded',exact:true}).waitFor();
    assert.equal(await horizontalPower.locator('[data-orientation="horizontal"]').count(), 1);
    for (const theme of ['light', 'dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        for (const width of [1440, 390, 320]) {
            await page.setViewportSize({width, height: 950});
            const graphic = await horizontalPower.locator('.connected-power-chassis').boundingBox();
            const fields = await horizontalEditor.locator('.rack-form-grid').boundingBox();
            assert.ok(graphic && fields, 'Power graphic and placement fields remain visible.');
            assert.ok(graphic.y + graphic.height <= fields.y &&
                Math.abs(graphic.x + graphic.width / 2 - (fields.x + fields.width / 2)) <= 2,
                'Horizontal PDU is centred above the fields at every width.');
            assert.ok(await horizontalEditor.locator('.rack-field').evaluateAll(fields => fields.every(field => {
                const box = field.getBoundingClientRect();
                const control = field.querySelector('input,select,.caffoot-search-trigger');
                const input = control?.getBoundingClientRect();
                return !input?.width || input.right <= box.right + 1;
            })), 'Placement controls remain inside their fields.');
            const outlet = horizontalPower.getByRole('button', {name:'Outlet 8 Not Recorded',exact:true});
            await outlet.focus();
            await page.keyboard.press('Enter');
            await horizontalEditor.locator('[data-rack-accessory-power-details]').getByRole('heading', {name:'Outlet 8',exact:true}).waitFor();
        }
    }
    await page.setViewportSize({width:1440,height:950});
    await page.evaluate(() => caffootSetTheme('light'));
    await openPower('Fictional Power UPS');
    const ups = page.locator('[data-device-power]');
    await ups.getByRole('button', {name:'Outlet 5 Not Recorded',exact:true}).click();
    await ups.getByRole('button', {name:'Connect Receiving Device',exact:true}).click();
    await form.getByRole('button', {name:'Receiving Device',exact:true}).click();
    await page.getByRole('listbox').getByRole('option', {name:horizontal.name,exact:true}).click();
    await form.getByText('Device Power Input: Not Recorded', {exact:true}).waitFor();
    await form.getByRole('button', {name:'Save',exact:true}).click();
    await ups.getByRole('button', {name:'Outlet 5 Connected',exact:true}).click();
    await ups.getByText(horizontal.name, {exact:true}).waitFor();
    const powerGraph = (await (await context.request.get(address + '/api/inventory/power-connections')).json()).powerConnections;
    const supply = powerGraph.find(row => row.inputAccessoryId === horizontal.id);
    assert.equal(supply.sourceDeviceId, 'Fictional Power UPS');
    assert.equal(supply.outletNumber, 5);
    assert.equal(supply.inputNumber, null);
    await page.evaluate(row => { closeModal(true); openRackAccessoryEditor(row.rackId, row.startU, row.id); }, horizontal);
    await horizontalEditor.locator('[data-rack-accessory-power-details]').getByText('Fictional Power UPS · Outlet 5', {exact:true}).waitFor();
}
module.exports = {checkPower};
if (require.main === module) run(checkPower, {profile: 'placement'}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
