/* Verify the approved network editor against authenticated HTTPS and persisted SQLite. */
'use strict';

const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkNetworkConnectivity({page, context, address}) {
    const session = await (await context.request.get(address + '/api/session')).json();
    const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
    for (const id of ['willow', 'birch']) {
        const response = await context.request.post(address + '/api/devices/create', {headers, data: {
            record: {id, name: id === 'willow' ? 'Willow Switch' : 'Birch Switch',
                type: 'Switch', mountType: 'Desktop', location: 'Office'},
            networking: {details: {portGroups: [{id: 'new-0123456789abcdef', portType: 'Ethernet', count: 12, firstPortNumber: 1}]}, reviews: {}},
        }});
        assert.equal(response.status(), 200, await response.text());
    }
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(() => openDeviceDetailView('willow'));
    await page.getByRole('tab', {name: 'Hardware', exact: true}).click();
    const hardware = page.locator('#device-details-panel-hardware');
    assert.equal(await hardware.getByRole('button', {name: 'Port 12', exact: true}).count(), 1);
    await page.getByRole('tab', {name: 'Network', exact: true}).click();
    const networking = page.locator('#device-details-panel-network');
    await networking.getByRole('button', {name: 'Port 12', exact: true}).click();
    const form = networking.locator('.documented-port-form');
    await form.waitFor();
    for (const theme of ['light', 'dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        for (const width of [1440, 390, 320]) {
            await page.setViewportSize({width, height: 844});
            assert.ok(await form.evaluate(node => {
                const paper = node.closest('#modal-content');
                return paper.scrollWidth <= paper.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1;
            }), JSON.stringify({theme, width}));
        }
    }
    await form.getByLabel('Connection Type').selectOption('equipment');
    await form.getByLabel('Connected To').selectOption('birch');
    await form.getByLabel('Port', {exact: true}).selectOption({label: 'Port 1'});
    const url = address + '/api/inventory/network-port-details';
    const [saved] = await Promise.all([
        page.waitForResponse(response => response.url() === url && response.request().method() === 'POST'),
        form.getByRole('button', {name: 'Save', exact: true}).click(),
    ]).catch(async error => {
        throw Error(error.message + ': ' + await form.getByRole('alert', {includeHidden: true}).textContent() +
            ' selects ' + JSON.stringify(await form.locator('select').evaluateAll(items => items.map(item => [item.getAttribute('aria-label'), item.value]))));
    });
    assert.equal(saved.status(), 200, await saved.text());
    await form.waitFor({state: 'hidden'});
    await networking.locator('.documented-port-summary').getByText('Birch Switch · Port 1',{exact:true}).waitFor();
    await networking.getByRole('button', {name: 'Port 12', exact: true}).click();
    await form.waitFor();
    assert.equal(await form.getByLabel('Connected To').inputValue(), 'birch');
    assert.equal(await form.locator('select[aria-label="Port"]').locator(':checked').textContent(), 'Port 1');
    const graphBefore = await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json();
    const current = graphBefore.cables[0];
    const oldTarget = graphBefore.endpoints.find(row => row.deviceId === 'birch');
    const edit = await context.request.post(url, {headers, data: {
        endpoint: graphBefore.endpoints.find(row => row.deviceId === 'willow').id,
        connection: {endpoint: {kind: 'group', deviceId: 'birch', groupId: oldTarget.groupId, position: 2},
            poeSource: null, expected: current},
    }});
    assert.equal(edit.status(), 200, await edit.text());
    // Submit an actual attempted cable change; a VLAN-only save must not re-save an untouched cable.
    await form.getByLabel('Port', {exact:true}).selectOption({label:'Port 3'});
    const [stale] = await Promise.all([
        page.waitForResponse(response => response.url() === url && response.request().method() === 'POST'),
        form.getByRole('button', {name: 'Save', exact: true}).click(),
    ]);
    assert.notEqual(stale.status(), 200);
    await form.getByRole('alert').waitFor();
    assert.match(await form.getByRole('alert').textContent(), /no longer available|reopen|changed/i);
    await form.getByRole('button', {name: 'Cancel'}).click();
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Port 12');
    const graphResponse = await context.request.get(address + '/api/inventory/connected-infrastructure');
    assert.equal(graphResponse.status(), 200);
    const graph = await graphResponse.json();
    assert.equal(graph.cables.length, 1);
    const destination = graph.endpoints.find(row => row.deviceId === 'birch' &&
        [graph.cables[0].endpointA, graph.cables[0].endpointB].includes(row.id));
    assert.equal(destination.position, 2, 'Rejected stale form did not overwrite the new destination.');
    const id = 'fictional-injector';
    const injector = await context.request.post(address + '/api/devices/create', {headers, data:{
        record:{id,name:'Fictional Injector',type:'__caffoot_builtin_poe_injector__',mountType:'On A Desk',
            location:'Office',typeDetails:{poeChannelCount:'48'}}
    }});
    assert.equal(injector.status(),200,await injector.text());
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(() => openDeviceDetailView('willow'));
    await page.getByRole('tab',{name:'Network',exact:true}).click();
    await networking.getByRole('button',{name:'Port 12',exact:true}).click();
    await form.getByLabel('Connected To').selectOption(id);
    await form.getByRole('button',{name:'Next Ports',exact:true}).click();
    await form.getByLabel('Port',{exact:true}).selectOption({label:'Data In 25'});
    const [injectorSave] = await Promise.all([
        page.waitForResponse(response => response.url() === url && response.request().method() === 'POST'),
        form.getByRole('button',{name:'Save',exact:true}).click()
    ]);
    assert.equal(injectorSave.status(),200,await injectorSave.text());
    await form.waitFor({state:'hidden'});
    await networking.getByRole('button',{name:'Port 12',exact:true}).click();
    assert.equal(await form.getByLabel('Connected To').inputValue(),id);
    assert.equal(await form.getByLabel('Port',{exact:true}).locator(':checked').textContent(),'Data In 25');

    // Save explicit PoE from the injector Hardware editor rather than the receiving port.
    await page.evaluate(deviceId => openDeviceDetailView(deviceId), id);
    await page.getByRole('tab', {name:'Hardware', exact:true}).click();
    const injectorPower = page.locator('[data-device-power]');
    await injectorPower.getByRole('button', {name:'PoE Out 1', exact:true}).click();
    await injectorPower.getByRole('button', {name:'Network Port Details', exact:true}).click();
    const injectorForm = page.locator('[data-connected-injector-editor] .documented-port-form');
    await injectorForm.getByLabel('Connection Type').selectOption('equipment');
    await injectorForm.getByLabel('Connected To').selectOption('birch');
    await injectorForm.getByLabel('Port', {exact:true}).selectOption({label:'Port 3'});
    await injectorForm.getByLabel('Provides PoE Power').check();
    const [poeSaved] = await Promise.all([
        page.waitForResponse(response => response.url() === url && response.request().method() === 'POST'),
        injectorForm.getByRole('button', {name:'Save', exact:true}).click()
    ]);
    assert.equal(poeSaved.status(), 200, await poeSaved.text());
    await injectorPower.getByText('Port 3 · Provides PoE Power', {exact:true}).waitFor();
    const afterPoe = await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json();
    const source = afterPoe.endpoints.find(row => row.deviceId === id && row.kind === 'injector-out' && row.position === 1);
    const cable = afterPoe.cables.find(row => row.poeSource === source?.id);
    assert.ok(cable, 'The explicitly documented injector outlet is persisted as the PoE source.');
    const receiver = afterPoe.endpoints.find(row => row.deviceId === 'birch' && row.position === 3);
    assert.ok([cable.endpointA, cable.endpointB].includes(receiver?.id));
    await injectorPower.getByRole('button', {name:'Network Port Details', exact:true}).click();
    assert.equal(await injectorForm.getByLabel('Connected To').inputValue(), 'birch');
    assert.ok(await injectorForm.getByLabel('Provides PoE Power').isChecked());

    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(() => openDeviceModal());
    await page.locator('#dev-name').fill('Fictional Workstation');
    await page.locator('#dev-type').selectOption({label:'Workstation PC'});
    await page.locator('#dev-location').selectOption('Office');
    await page.locator('#dev-mount-type').selectOption('On A Desk');
    await page.locator('#device-form-tab-networking').click();
    const ordinary = page.locator('#device-form-panel-networking .documented-port-form:visible');
    await ordinary.getByLabel('Connection Type').selectOption('equipment');
    await ordinary.getByLabel('Connected To').selectOption('birch');
    await ordinary.getByLabel('Port', {exact:true}).selectOption({label:'Port 4'});
    const [ordinarySave] = await Promise.all([
        page.waitForResponse(response => response.url() === address + '/api/devices/create' && response.request().method() === 'POST'),
        page.getByRole('button', {name:'Save Device', exact:true}).click()
    ]);
    assert.equal(ordinarySave.status(), 200, await ordinarySave.text());
    await page.locator('[data-device-form="true"]').waitFor({state:'hidden'});
    const savedGraph = await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json();
    const ordinaryEnd = savedGraph.endpoints.find(row => row.equipment === 'Fictional Workstation');
    assert.ok(ordinaryEnd?.ordinary);
    assert.equal(ordinaryEnd.interfaceId, undefined);
    assert.equal(ordinaryEnd.position, undefined);
    assert.equal(savedGraph.physicalPorts.some(row => row.deviceId === ordinaryEnd.deviceId), false);
    const ordinaryCable = savedGraph.cables.find(row => [row.endpointA, row.endpointB].includes(ordinaryEnd.id));
    assert.ok(ordinaryCable);
    await page.evaluate(deviceId => openDeviceDetailView(deviceId), ordinaryEnd.deviceId);
    await page.getByRole('tab', {name:'Network', exact:true}).click();
    await page.getByText('Birch Switch · Port 4', {exact:true}).waitFor();
    await page.evaluate(deviceId => { closeModal(true); openDeviceModal(deviceId); }, ordinaryEnd.deviceId);
    await page.locator('#device-form-tab-hardware').click();
    const hardwareFields = page.locator('#device-interface-hardware');
    const addInterface = hardwareFields.getByRole('button', {name:'Add Network Interface', exact:true});
    await addInterface.click();
    assert.equal(await hardwareFields.getByLabel('Interface Name').inputValue(), 'Port 1');
    await hardwareFields.getByLabel('Interface Name').fill('Workshop LAN');
    await addInterface.click();
    assert.deepEqual(await hardwareFields.getByLabel('Interface Name').evaluateAll(fields =>
        fields.map(field => field.value)), ['Workshop LAN', 'Port 2']);
    const [namedSave] = await Promise.all([
        page.waitForResponse(response => response.url() === address + '/api/devices/edit/save' && response.request().method() === 'POST'),
        page.getByRole('button', {name:'Save Device', exact:true}).click()
    ]);
    assert.equal(namedSave.status(), 200, await namedSave.text());
    const namedGraph = await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json();
    assert.deepEqual(namedGraph.cables.find(row => row.id === ordinaryCable.id), ordinaryCable);
}

module.exports = {checkNetworkConnectivity};
if (require.main === module) run(checkNetworkConnectivity).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
