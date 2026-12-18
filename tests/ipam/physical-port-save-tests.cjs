// Exercise the staged Hardware assignments and the single Device save.
'use strict';

const assert = require('node:assert/strict');
const {run, persisted} = require('../fixtures/browser-session.cjs');

run(async ({page, context, address}) => {
    const session = await (await context.request.get(address + '/api/session')).json();
    const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
    const other = await context.request.post(address + '/api/devices/create', {headers, data:{
        record: {id:'remote-rack-switch', name:'Fictional Rack Switch', type:'Switch',
            mountType:'On A Desk', location:'Office', typeDetails:{portCount:8}}
    }});
    assert.equal(other.status(), 200, await other.text());
    const contender = await context.request.post(address + '/api/devices/create', {headers, data:{
        record:{id:'contention-switch',name:'Fictional Contention Switch',type:'Switch',
            mountType:'On A Desk',location:'Office',typeDetails:{portCount:2}}
    }});
    assert.equal(contender.status(), 200, await contender.text());
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(() => openDeviceModal());
    await page.locator('#dev-name').fill('Fictional Studio Switch');
    await page.locator('#dev-type').selectOption({label:'Switch'});
    await page.locator('#dev-location').selectOption('Office');
    await page.locator('#dev-mount-type').selectOption('On A Desk');
    await page.locator('#device-form-tab-hardware').click();
    const hardware = page.locator('#device-form-panel-hardware');
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('48');
    const face = hardware.locator('[data-physical-face]');
    await face.getByRole('button', {name:'Port 48', exact:true}).waitFor();
    assert.equal(await face.locator('.documented-port-tile').count(),48);
    for (const [width, rows] of [[1440,2],[390,4],[320,4]]) {
        await page.setViewportSize({width,height:950});
        const positions = await face.locator('.documented-port-tile').evaluateAll(tiles =>
            [...new Set(tiles.map(tile=>tile.getBoundingClientRect().top))]);
        assert.equal(positions.length,rows);
        assert.ok(await face.evaluate(node=>node.scrollWidth <= node.clientWidth + 1));
    }
    await page.setViewportSize({width:1440,height:950});
    await hardware.getByRole('button', {name:'Add Port Group', exact:true}).click();
    await hardware.getByLabel('Port Type', {exact:true}).fill('sfp+');
    await hardware.getByLabel('Maximum Port Speed', {exact:true}).fill('10 Gbps');
    await face.getByRole('button', {name:'Port 1', exact:true}).click();
    await face.getByRole('button', {name:'Port 8', exact:true}).click();
    await hardware.locator('[data-physical-group]').selectOption({label:'SFP+ · 10 Gbps'});
    await hardware.getByRole('button', {name:'Assign Selected Ports', exact:true}).click();
    await hardware.getByText('SFP+ · 10 Gbps · 2 Ports', {exact:true}).waitFor();
    await page.locator('#device-form-tab-networking').click();
    const network = page.locator('#device-form-panel-networking');
    const inline = network.locator('.documented-port-form:visible');
    await inline.getByRole('heading', {name:'Network — Port 8', exact:true}).waitFor();
    assert.equal(await inline.getByRole('button', {name:'Save',exact:true}).count(),0);
    await inline.getByLabel('Connection Type').selectOption('equipment');
    await inline.getByLabel('Connected To').selectOption('remote-rack-switch');
    await inline.getByLabel('Port', {exact:true}).selectOption({label:'Port 1'});
    await inline.getByLabel('Provides PoE Power').check();
    await inline.getByLabel('Tagged VLANs').selectOption('selected');
    const submit = page.getByRole('button',{name:'Save Device',exact:true});
    await submit.click();
    await page.getByRole('alert').filter({hasText:'Select at least one tagged VLAN.'}).waitFor();
    const tagged = inline.getByLabel('Tagged VLANs');
    assert.equal(await tagged.getAttribute('aria-invalid'), 'true');
    const errorId = await tagged.getAttribute('aria-describedby');
    assert.equal(await inline.locator('#' + errorId).textContent(), 'Select at least one tagged VLAN.');
    assert.ok(await inline.evaluate(form => form.contains(document.activeElement)), 'Focus returns to the invalid form.');
    assert.equal(await inline.getByLabel('Connected To').inputValue(), 'remote-rack-switch');
    assert.ok(await inline.getByLabel('Provides PoE Power').isChecked());
    await inline.getByLabel('Tagged VLANs').selectOption('not-a-member');
    // Occupy the previously visible target after the actual editor has loaded.
    const route = address + '/api/inventory/network-port-details';
    const occupied = await context.request.post(route, {headers, data:{
        endpoint:{kind:'physical',deviceId:'remote-rack-switch',position:1},
        connection:{endpoint:{kind:'physical',deviceId:'contention-switch',position:1},
            expected:null,poeSource:null}
    }});
    assert.equal(occupied.status(),200,await occupied.text());
    const [rejected] = await Promise.all([
        page.waitForResponse(response=>response.url()===address+'/api/devices/create' && response.request().method()==='POST'),
        submit.click()
    ]);
    assert.equal(rejected.status(),400,await rejected.text());
    await page.getByRole('alert').filter({hasText:/occupied|already|available/i}).waitFor();
    assert.equal(await inline.getByLabel('Connected To').inputValue(), 'remote-rack-switch');
    assert.equal(await inline.getByLabel('Tagged VLANs').inputValue(),'not-a-member');
    const beforeRetry = await (await context.request.get(address+'/api/inventory/state')).json();
    assert.ok(!beforeRetry.devices.some(row=>row.name==='Fictional Studio Switch'));
    const held = await occupied.json();
    const released = await context.request.post(route,{headers,data:{
        endpoint:held.endpointId,connection:{endpoint:null,poeSource:null,expected:held.connection}
    }});
    assert.equal(released.status(),200,await released.text());
    for (const theme of ['light','dark']) {
        await page.evaluate(value => caffootSetTheme(value),theme);
        for (const width of [1440,390,320]) {
            await page.setViewportSize({width,height:900});
            assert.ok(await inline.evaluate(node => {
                const box = node.getBoundingClientRect();
                return box.left >= -1 && box.right <= innerWidth + 1 && node.scrollWidth <= node.clientWidth + 1;
            }), theme + ' Networking at ' + width + ' px');
        }
    }
    await submit.click();
    const result = await persisted(page, state=>state.devices.some(row=>row.name==='Fictional Studio Switch'),
        'Device and Physical Port save');
    const created = result.devices.find(row=>row.name==='Fictional Studio Switch');
    const graph = await (await context.request.get(address+'/api/inventory/connected-infrastructure')).json();
    const endpoint = graph.endpoints.find(row=>row.deviceId===created.id && row.physicalPosition===8);
    assert.ok(endpoint, 'Physical Port 8 retains an independent endpoint');
    assert.equal(graph.cables[0].poeSource, endpoint.id);
    assert.equal(graph.vlanMemberships[endpoint.id].taggedState, 'not-a-member');
    assert.deepEqual(graph.physicalPorts.filter(row=>row.deviceId===created.id && row.groupId).map(row=>row.position), [1,8]);
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(id=>openDeviceModal(id),created.id);
    await page.locator('#device-form-tab-hardware').click();
    await face.getByRole('button',{name:'Port 8',exact:true}).click();
    await hardware.getByRole('button', {name:'Unassign Selected Ports',exact:true}).click();
    await submit.click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    const after = await (await context.request.get(address+'/api/inventory/connected-infrastructure')).json();
    assert.deepEqual(after.cables,graph.cables);
    assert.deepEqual(after.vlanMemberships,graph.vlanMemberships);
    const same = after.physicalPorts.find(row=>row.deviceId===created.id && row.position===8);
    assert.equal(same.endpointId, endpoint.id);
    assert.equal(same.groupId,null);
    await page.evaluate(id=>openDeviceModal(id),created.id);
    await page.locator('#device-form-tab-hardware').click();
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('4');
    await submit.click();
    await page.getByRole('alert').filter({hasText:/documented physical ports before reducing/i}).waitFor();
    const protectedGraph = await (await context.request.get(address+'/api/inventory/connected-infrastructure')).json();
    assert.deepEqual(protectedGraph.cables,after.cables);
    assert.deepEqual(protectedGraph.vlanMemberships,after.vlanMemberships);
    assert.ok(protectedGraph.physicalPorts.some(row=>row.endpointId===endpoint.id));
}).catch(error=>{console.error(error);process.exitCode=1;});
