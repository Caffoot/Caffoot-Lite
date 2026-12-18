/* Check isolated, callback-driven Network Port Details controls in a real browser. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

async function main() {
    const browser = await chromium.launch(process.env.CAFFOOT_TEST_CHROMIUM ?
        {executablePath: process.env.CAFFOOT_TEST_CHROMIUM} : {});
    try {
        const page = await browser.newPage({viewport: {width: 320, height: 800}});
        await page.setContent('<main><div id="switch"></div><div id="patch"></div><div id="form"></div></main>');
        await page.addStyleTag({path: path.join(__dirname, '../../interface/styles/network-connectivity.css')});
        await page.addScriptTag({path: path.join(__dirname, '../../interface/network-connectivity.js')});
        await page.evaluate(() => {
            const api = window.caffootNetworkConnectivity;
            api.renderSchematic(document.querySelector('#switch'), {
                name: 'Willow Switch', count: 1000000,
                portAt(position) { return {number: position, label: 'Port ' + position}; },
                selectPort(record) { return {connection: 'Documented connection ' + record.number}; },
            });
            api.renderPatchPath(document.querySelector('#patch'), {
                panel: 'Alder Patch Panel', port: 'Port 1',
                connections: [
                    {equipment: 'Willow Switch', port: 'Port 12'},
                    {equipment: 'Fictional Office', port: 'Socket A1', socket: true},
                ],
            });
            api.renderPortForm(document.querySelector('#form'), {
                equipment: 'Willow Switch', port: 'Port 12', portType: 'Ethernet',
                endpoint: {kind: 'group', deviceId: 'switch', groupId: 'g', position: 12},
                candidates: [{id: 'panel', label: 'Alder Patch Panel',
                    ports: [{id: 'panel-port', label: 'Port 1', endpoint: {kind: 'patch', accessoryId: 'panel', position: 1}}]}],
                vlans: [{id: 'voice', label: '30 — Voice'}, {id: 'staff', label: '20 — Staff'}],
                canProvidePoe: true,
                save(payload) { window.savedPort = payload; },
                cancel() {},
            });
        });
        const tiles = page.locator('.documented-port-tile');
        assert.equal(await tiles.count(), 48, 'The large historical count is displayed through a bounded window.');
        await page.locator('#switch').getByRole('button', {name: 'Next Ports'}).click();
        assert.equal(await tiles.count(), 48);
        const port = page.getByRole('button', {name: 'Port 49', exact: true});
        await port.focus();
        await page.keyboard.press('Enter');
        assert.equal(await port.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.getByText('Documented connection 49', {exact: true}).count(), 1);
        assert.equal(await page.getByText('Complete Documented Path', {exact: true}).count(), 1);
        assert.equal(await page.locator('#patch :is(input,select,button)').count(), 0, 'The path does not solicit front/rear or entry.');
        await page.getByLabel('Connection Type').selectOption('equipment');
        await page.getByLabel('Connected To').selectOption('panel');
        const portField = page.getByLabel('Port', {exact: true});
        await page.getByRole('button', {name: 'Save', exact: true}).click();
        assert.equal(await page.getByRole('alert').textContent(), 'Choose a port.');
        assert.equal(await portField.getAttribute('aria-invalid'), 'true');
        assert.equal(await portField.getAttribute('aria-describedby'), await page.getByRole('alert').getAttribute('id'));
        assert.ok(await portField.evaluate(field => field === document.activeElement));
        await portField.selectOption('panel-port');
        assert.equal(await portField.getAttribute('aria-invalid'), null);
        await page.getByLabel('Untagged VLAN').selectOption('staff');
        await page.getByLabel('Tagged VLANs').selectOption('selected');
        await page.getByLabel('Provides PoE Power').check();
        assert.equal(await page.getByRole('checkbox', {name: '20 — Staff'}).isDisabled(), true);
        await page.getByRole('button', {name: 'Save', exact: true}).click();
        assert.equal(await page.getByRole('alert').textContent(), 'Select at least one tagged VLAN.');
        const tagged = page.getByLabel('Tagged VLANs');
        assert.equal(await tagged.getAttribute('aria-invalid'), 'true');
        assert.equal(await tagged.getAttribute('aria-describedby'), await page.getByRole('alert').getAttribute('id'));
        assert.ok(await tagged.evaluate(field => field === document.activeElement));
        assert.equal(await page.evaluate(() => window.savedPort), undefined);
        await page.getByRole('checkbox', {name: '30 — Voice'}).check();
        await page.getByRole('button', {name: 'Save', exact: true}).click();
        const payload = await page.evaluate(() => window.savedPort);
        assert.deepEqual(payload.connection, {endpoint: {kind: 'patch', accessoryId: 'panel', position: 1}, poeSource: 'a', expected: null});
        assert.deepEqual(payload.vlanMembership.record, {
            untaggedState: 'selected', untaggedVlanId: 'staff', taggedState: 'selected', taggedVlanIds: ['voice'],
        });
        await page.getByLabel('Untagged VLAN').selectOption('not-recorded');
        await page.getByRole('checkbox', {name:'20 — Staff'}).check();
        await page.getByLabel('Untagged VLAN').selectOption('staff');
        assert.equal(await page.getByRole('checkbox',{name:'20 — Staff'}).isChecked(), false);
        await page.getByLabel('Untagged VLAN').selectOption('not-recorded');
        assert.equal(await page.getByRole('checkbox',{name:'20 — Staff'}).isChecked(), true);
        await page.getByLabel('Connection Type').selectOption('');
        await page.getByRole('button',{name:'Save',exact:true}).click();
        assert.match(await page.getByRole('alert').textContent(), /Choose a connection before recording PoE power/);
        assert.deepEqual(await page.evaluate(() => window.savedPort),payload);

        await page.evaluate(() => {
            const endpoint = {kind:'patch',accessoryId:'panel',position:1};
            window.caffootNetworkConnectivity.renderPortForm(document.querySelector('#form'), {
                equipment:'Willow Switch', port:'Port 12', portType:'Ethernet', currentPortId:'switch-port',
                endpoint:'switch-port', currentCable:{id:'saved',endpointA:'switch-port',endpointB:'patch-port',poeSource:'switch-port'},
                currentTarget:{kind:'equipment',equipmentId:'panel',portId:'panel-port'},
                candidates:[{id:'panel',label:'Alder Patch Panel',ports:[{id:'panel-port',label:'Port 1',endpoint}]}],
                vlans:[{id:'staff',label:'20 — Staff'}], canProvidePoe:true,
                save(payload) { window.savedPort = payload; }, cancel() {}
            });
        });
        await page.getByLabel('Untagged VLAN').selectOption('staff');
        await page.getByRole('button',{name:'Save',exact:true}).click();
        const membershipOnly = await page.evaluate(() => window.savedPort);
        assert.equal(Object.hasOwn(membershipOnly,'connection'),false);
        assert.equal(membershipOnly.vlanMembership.record.untaggedVlanId,'staff');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    } finally {
        await browser.close();
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
