// Exercise the staged Hardware assignments and the single Device save.
'use strict';

const assert = require('node:assert/strict');
const {run, persisted} = require('../fixtures/browser-session.cjs');

async function checkUntouchedEditors({page, context, address}) {
    const session = await (await context.request.get(address + '/api/session')).json();
    const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
    for (const [type, mountType, typeDetails] of [
        ['Switch','On A Desk',{portCount:8}], ['Laptop','Desktop',{}], ['Router','On A Desk',{portCount:4}],
        ['Firewall','On A Desk',{portCount:4}], ['Layer 3 Switch','On A Desk',{portCount:4}],
        ['__caffoot_builtin_ip_camera__','Pole Mounted',{}], ['__caffoot_builtin_nvr__','On A Desk',{}],
        ['__caffoot_builtin_poe_injector__','On A Desk',{poeChannelCount:2}], ['UPS','Desktop',{powerOutlets:4}]
    ]) {
        const id = type === 'Switch' ? 'remote-rack-switch' : 'draft-fixture-' + type;
        const response = await context.request.post(address + '/api/devices/create', {headers, data:{
            record:{id,name:'Fictional Draft '+type,type,mountType,location:'Office',typeDetails}
        }});
        assert.equal(response.status(),200,type + ': ' + await response.text());
    }
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    const beforeEdits = await (await context.request.get(address + '/api/inventory/state')).json();
    const editor = page.locator('#device-editor-form');
    const back = page.locator('.device-review-footer [data-action="device-editor-back"]');
    for (const record of beforeEdits.devices) {
        for (const exit of ['Back To Details', 'Escape']) {
            await page.evaluate(id => openDeviceModal(id), record.id);
            if (['Switch', 'Router', 'Firewall', 'Layer 3 Switch'].includes(record.type) &&
                    record.typeDetails?.portCount) {
                await page.locator('#device-form-tab-hardware').click();
                await editor.locator('[data-physical-face] button').first().waitFor();
            } else if (await editor.evaluate(form => window.caffootNetworkConnectivity.supportsOrdinaryConnection({
                id:form.dataset.deviceId,type:form.querySelector('#dev-type').value,
                isVirtual:form.querySelector('#dev-form-kind')?.value === 'virtual' ||
                    form.querySelector('#dev-type').value === 'Server - Virtual'
            }))) {
                await editor.locator('[data-physical-port-editor] .documented-port-form').waitFor({state:'attached'});
            }
            assert.ok(!await editor.evaluate(form => formHasChanges(form)), record.type);
            if (exit === 'Back To Details') await back.click();
            else await page.keyboard.press('Escape');
            await editor.waitFor({state:'hidden'});
            assert.equal(await page.locator('#discard-dialog').count(),0, record.type + ' · ' + exit);
            if (exit === 'Back To Details') await page.keyboard.press('Escape');
        }
    }
    let continueGraph;
    const graphGate = new Promise(resolve => { continueGraph = resolve; });
    await page.route('**/api/inventory/connected-infrastructure', async routing => {
        await graphGate;
        await routing.continue();
    });
    await page.evaluate(() => openDeviceModal('remote-rack-switch'));
    await page.locator('#dev-name').fill('Fictional Unsaved Name');
    continueGraph();
    await page.locator('#device-form-tab-hardware').click();
    await editor.locator('[data-physical-face] button').first().waitFor();
    await page.unroute('**/api/inventory/connected-infrastructure');
    await back.click();
    const discard = page.getByRole('alertdialog');
    await discard.getByRole('button',{name:'Keep Editing',exact:true}).click();
    assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Unsaved Name');
    await page.keyboard.press('Escape');
    await discard.getByRole('button',{name:'Discard Changes',exact:true}).click();
    await editor.waitFor({state:'hidden'});
    const afterDiscard = await (await context.request.get(address + '/api/inventory/state')).json();
    assert.deepEqual(afterDiscard.devices, beforeEdits.devices);
    assert.deepEqual(afterDiscard.ipAllocations, beforeEdits.ipAllocations);
    assert.deepEqual(afterDiscard.deviceEditors, beforeEdits.deviceEditors);
    console.log(`Untouched Back To Details and Escape: ${beforeEdits.devices.length} records; types: ${[...new Set(beforeEdits.devices.map(row=>row.type))].join(', ')}.`);

}

async function checkPhysicalPorts({page, context, address}) {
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
    const face = hardware.locator('[data-physical-face]');
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('8');
    await face.getByRole('button', {name:'Port 8', exact:true}).and(face.locator('.documented-artwork-port')).waitFor();
    assert.equal(await face.locator('g[data-art-port]').count(), 8);
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('48');
    await face.getByRole('button', {name:'Port 48', exact:true}).waitFor();
    assert.equal(await face.locator('.documented-artwork-port').count(), 0,
        'A desktop mount does not inherit the approved 48-port rack artwork.');
    assert.equal(await face.locator('.documented-port-tile').count(),48);
    for (const [width, rows] of [[1440,2],[390,4],[320,4]]) {
        await page.setViewportSize({width,height:950});
        const positions = await face.locator('.documented-port-tile').evaluateAll(tiles =>
            [...new Set(tiles.map(tile=>tile.getBoundingClientRect().top))]);
        assert.equal(positions.length,rows);
        assert.ok(await face.evaluate(node=>node.scrollWidth <= node.clientWidth + 1));
    }
    await page.setViewportSize({width:1440,height:950});
    const selected = hardware.locator('[data-physical-selection]');
    const selectAll = hardware.getByRole('button', {name:'Select All', exact:true});
    const clearSelection = hardware.getByRole('button', {name:'Clear Selection', exact:true});
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('120');
    await selectAll.click();
    assert.equal(await selected.textContent(), '120 Ports Selected');
    const nextPorts = face.getByRole('button', {name:'Next Ports', exact:true});
    await nextPorts.click();
    await nextPorts.click();
    assert.equal(await face.getByRole('button', {name:'Port 120', exact:true}).getAttribute('aria-pressed'), 'true');
    await clearSelection.click();
    assert.equal(await selected.textContent(), '0 Ports Selected');
    assert.equal(await face.getByRole('button', {name:'Port 120', exact:true}).getAttribute('aria-pressed'), 'false');
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('48');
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
    await inline.getByLabel('Untagged VLAN').selectOption('not-a-member');
    assert.equal(await tagged.getAttribute('aria-invalid'), 'true');
    assert.equal(await tagged.getAttribute('aria-describedby'), errorId);
    assert.ok(await inline.locator('#' + errorId).isVisible());
    assert.equal(await inline.locator('#' + errorId).textContent(), 'Select at least one tagged VLAN.');
    await inline.getByLabel('Untagged VLAN').selectOption('not-recorded');
    await tagged.selectOption('not-a-member');
    assert.equal(await tagged.getAttribute('aria-invalid'), null);
    assert.equal(await tagged.getAttribute('aria-describedby'), null);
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
    const selectGroup = hardware.getByRole('button', {name:'Select Ports: SFP+ · 10 Gbps', exact:true});
    await selectGroup.click();
    assert.equal(await selected.textContent(), '2 Ports Selected');
    assert.equal(await face.getByRole('button',{name:'Port 1',exact:true}).getAttribute('aria-pressed'), 'true');
    assert.equal(await face.getByRole('button',{name:'Port 8',exact:true}).getAttribute('aria-pressed'), 'true');
    await face.getByRole('button',{name:'Port 1',exact:true}).click();
    await hardware.getByRole('button', {name:'Unassign Selected Ports',exact:true}).click();
    await submit.click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    const after = await (await context.request.get(address+'/api/inventory/connected-infrastructure')).json();
    assert.deepEqual(after.cables,graph.cables);
    assert.deepEqual(after.vlanMemberships,graph.vlanMemberships);
    const same = after.physicalPorts.find(row=>row.deviceId===created.id && row.position===8);
    assert.equal(same.endpointId, endpoint.id);
    assert.equal(same.groupId,null);
    await page.evaluate(id=>openDeviceDetailView(id),created.id);
    await page.getByRole('tab', {name:'Hardware', exact:true}).click();
    const details = page.locator('#device-details-panel-hardware .device-details-section').filter({
        has:page.getByRole('heading', {name:'Port Groups', exact:true})
    });
    await details.getByText('SFP+ · 10 Gbps · 1 port', {exact:true}).waitFor();
    await page.evaluate(() => closeModal(true));
    await page.evaluate(id=>openDeviceModal(id),created.id);
    await page.locator('#device-form-tab-hardware').click();
    await hardware.getByLabel('Number Of Ports', {exact:true}).fill('4');
    await submit.click();
    await page.getByRole('alert').filter({hasText:/documented physical ports before reducing/i}).waitFor();
    const protectedGraph = await (await context.request.get(address+'/api/inventory/connected-infrastructure')).json();
    assert.deepEqual(protectedGraph.cables,after.cables);
    assert.deepEqual(protectedGraph.vlanMemberships,after.vlanMemberships);
    assert.ok(protectedGraph.physicalPorts.some(row=>row.endpointId===endpoint.id));
    await page.evaluate(() => closeModal(true));

    const mappedName = 'Fictional Mapped Switch';
    const mapped = await context.request.post(address + '/api/devices/create', {headers, data:{
        record: {id:'named-switch', name:mappedName, type:'Switch',
            mountType:'On A Desk', location:'Office', typeDetails:{portCount:8}},
        networking: {details:{
            networkInterfaces:[
                {id:'new-11111111111111111111111111111111', name:'Existing LAN', addresses:[]},
                {id:'new-22222222222222222222222222222222', name:'Management LAN', addresses:[]}
            ],
            portGroups:[{id:'new-33333333333333333333333333333333', portType:'RJ45', count:4, firstPortNumber:1}]
        }, reviews:{}}
    }});
    assert.equal(mapped.status(), 200, await mapped.text());
    const mappedState = await (await context.request.get(address+'/api/inventory/state')).json();
    const mappedHardware = mappedState.batch1.devices['named-switch'];
    const recorded = await context.request.post(route, {headers, data:{
        endpoint: {kind:'group', deviceId:'named-switch', groupId:mappedHardware.portGroups[0].id,
            position:1, number:1, interfaceId:mappedHardware.networkInterfaces[0].id},
        connection: {endpoint:{kind:'physical', deviceId:'remote-rack-switch', position:2}, poeSource:null, expected:null}
    }});
    assert.equal(recorded.status(), 200, await recorded.text());
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(() => openDeviceDetailView('named-switch'));
    await page.getByRole('tab', {name:'Network', exact:true}).click();
    const networkDetails = page.locator('#device-details-panel-network');
    await networkDetails.getByRole('heading', {name:'Port 1 · Existing LAN', exact:true}).waitFor();
    await networkDetails.getByRole('heading', {name:'Network Interfaces', exact:true}).waitFor();
    await networkDetails.getByRole('button', {name:'Management LAN', exact:true}).waitFor();
    assert.equal(await networkDetails.getByRole('button', {name:'Existing LAN', exact:true}).count(), 0);
    assert.equal(await networkDetails.getByText('Fictional Rack Switch · Port 2', {exact:true}).count(), 1);
    await page.evaluate(() => closeModal(true));
    await page.evaluate(() => openDeviceModal('named-switch'));
    await page.locator('#device-form-tab-hardware').click();
    await face.getByRole('button', {name:'Port 1', exact:true}).click();
    await hardware.getByRole('button', {name:'Unassign Selected Ports', exact:true}).click();
    await hardware.getByText('RJ45 · 3 Ports', {exact:true}).waitFor();
    await page.locator('.device-review-footer [data-action="device-editor-back"]').click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Keep Editing',exact:true}).click();
    await hardware.getByText('RJ45 · 3 Ports', {exact:true}).waitFor();
    await submit.click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(() => openDeviceDetailView('named-switch'));
    await page.getByRole('tab', {name:'Hardware', exact:true}).click();
    await details.getByText('RJ45 · 3 ports · First Port Number: 1', {exact:true}).waitFor();
    const mappedAfter = await (await context.request.get(address+'/api/inventory/connected-infrastructure')).json();
    const original = await recorded.json();
    assert.ok(mappedAfter.cables.some(cable => cable.id === original.connection.id &&
        [cable.endpointA, cable.endpointB].includes(original.endpointId)));
    // The approved chassis variants retain original connector positions and use the live button layer.
    const variants = await page.evaluate(() => {
        const host = document.createElement('div');
        document.body.append(host);
        const layouts = [
            ...['Switch', 'Router', 'Firewall'].flatMap(type =>
                [4, 5, 8, 16].map(count => [type, 'On A Desk', count, count === 16 ? 2 : 1])),
            ...['Switch', 'Router', 'Firewall'].flatMap(type =>
                (type === 'Switch' ? [16, 24, 48] : [24, 48]).map(count => [type, 'Rack Mounted', count, 2])),
            ['patch', '', 24, 1], ['patch', '', 48, 2], ['Layer 3 Switch', 'Rack Mounted', 48, 2],
        ];
        const result = layouts.map(([type, mountType, count, rows]) => {
            let selected = 0;
            window.caffootNetworkConnectivity.renderSchematic(host, {
                name: type, count, physical: type !== 'patch', artwork: {type, mountType, portCount: count},
                portAt: number => ({number, type: number === 1 ? 'SFP+' : 'RJ45'}),
                selection: new Set(), onSelection: value => { selected = value; }
            });
            const buttons = [...host.querySelectorAll('.documented-artwork-port')];
            const art = host.querySelector('.documented-port-artwork');
            buttons.at(-1)?.click();
            return {type, mountType, count, rows, selected, buttons: buttons.length,
                actualRows: new Set(buttons.map(button => button.style.top)).size,
                presses: buttons.filter(button => button.getAttribute('aria-pressed') === 'true').length,
                connectors: art?.querySelectorAll('g[data-art-port]').length,
                sfp: !!art?.querySelector('g[data-art-port="1"] .documented-port-face')};
        });
        host.remove();
        return result;
    });
    assert.equal(variants.length, 22);
    for (const {type, mountType, count, rows, selected, buttons, actualRows, presses, connectors, sfp} of variants) {
        assert.deepEqual({selected, buttons, actualRows, presses, connectors, sfp},
            {selected:count, buttons:count, actualRows:rows, presses:1, connectors:count, sfp:type !== 'patch'},
            `${type} ${mountType} ${count}`);
    }

}

run(checkUntouchedEditors).then(() => run(checkPhysicalPorts))
    .catch(error => { console.error(error); process.exitCode = 1; });
