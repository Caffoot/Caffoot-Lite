// Exercise the isolated approved Power Connection controls and schematic projections.
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

async function check(page, width, dark) {
    await page.route('http://localhost/power-controls', route => route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><title>Power Fixture</title><main id="power"></main></html>'
    }));
    await page.goto('http://localhost/power-controls');
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme), dark);
    const root = path.resolve(__dirname, '../../interface');
    for (const name of ['shared', 'components', 'device-details', 'connected-power']) {
        await page.addStyleTag({path: path.join(root, 'styles', name + '.css')});
    }
    await page.addScriptTag({path: path.join(root, 'equipment-graphics.js')});
    await page.addScriptTag({path: path.join(root, 'connected-power.js')});
    const recognised = await page.evaluate(() => {
        const power = window.caffootConnectedPower;
        return [
            power.equipmentKind({type: '__caffoot_builtin_nvr__'}),
            power.equipmentKind({type: 'Network Video Recorder (NVR)'}),
            power.isInjector({type: '__caffoot_builtin_poe_injector__'}),
            power.isInjector({type: 'PoE Injector'})
        ];
    });
    assert.deepEqual(recognised, ['__caffoot_builtin_nvr__', null, true, false]);
    await page.evaluate(() => {
        const host = document.getElementById('power');
        window.caffootConnectedPower.mountSchematic(host, {
            kind: 'PDU', name: 'Fictional PDU',
            outletCount: 8, sourceLabel: 'Fictional UPS · Outlet 2',
            feeds: [{outletNumber: 3, connectedLabel: 'Fictional Server', inputLabel: 'PSU 1'}]
        });
    });
    const outlet = page.getByRole('button', {name: 'Outlet 3 Connected', exact: true});
    assert.equal(await outlet.locator('svg path').getAttribute('d'), 'M16 5H40L45 11V30H11V11Z');
    await outlet.click();
    assert.equal(await page.getByRole('button', {name: 'Outlet 3 Connected', exact: true}).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByText('Fictional Server', {exact: true}).count(), 1);
    assert.equal(await page.getByText('Fictional UPS · Outlet 2', {exact: true}).count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

    const outletArt = [
        {kind: 'PDU', vertical: true, outline: 'M9 3H33L38 9V23H4V9Z'},
        {kind: 'UPS', vertical: false, outline: 'M33 5H61L66 11V30H28V11Z'},
    ];
    for (const {kind, vertical, outline} of outletArt) {
        await page.evaluate(({kind, vertical}) => {
            window.caffootConnectedPower.mountSchematic(document.getElementById('power'), {
                kind, vertical, name: 'Fictional Supply', outletCount: 5, inputCount: 2,
            });
        }, {kind, vertical});
        assert.equal(await page.locator('[data-power-endpoint]').count(), 5);
        assert.equal(await page.locator('[data-power-endpoint="5"] svg path').getAttribute('d'), outline);
        if (kind === 'UPS') assert.equal(await page.getByText('2 Power Inputs · 5 Power Outlets', {exact:true}).count(), 1);
    }

    await page.evaluate(() => {
        window.caffootConnectedPower.mountSchematic(document.getElementById('power'), {
            kind: 'PoE Injector', name: 'Fictional Injector', channelCount: 2,
            sourceLabel: 'Fictional UPS', connections: [{endpoint: 'out:2', label: 'Fictional Camera', detail: 'Ethernet'}],
            inputReadout:{source:'Fictional UPS',connection:'Outlet 4'},
            onEditPort: (direction, number) => { window.selectedPort = [direction, number]; }
        });
    });
    assert.equal(await page.locator('.connected-power-channel').count(), 2);
    assert.equal(await page.locator('.connected-power-injector-symbol').count(), 1);
    const injectorGeometry = await page.locator('.connected-power-injector').evaluate(chassis => {
        const middle = node => {
            const box = node.getBoundingClientRect();
            return [box.left + box.width / 2, box.top + box.height / 2, box.height];
        };
        const rows = Array.from(chassis.querySelectorAll('.connected-power-channel'), row =>
            Array.from(row.querySelectorAll('button'), middle));
        const supply = middle(chassis.querySelector('[data-power-endpoint="power"]'));
        return rows.every(([input, output], i) =>
            input[0] < supply[0] && output[0] > supply[0] && input[1] === output[1] &&
            input[2] >= 44 && output[2] >= 44 && (i === 0 || input[1] - rows[i - 1][0][1] >= 44)) &&
            supply[1] > rows.at(-1)[0][1];
    });
    assert.ok(injectorGeometry, 'One chassis preserves separate, non-overlapping numbered hit targets.');

    assert.equal(await page.locator('[data-power-endpoint="power"]').count(), 1);
    const selected = page.getByRole('button', {name: 'PoE Out 2', exact: true});
    assert.equal(await selected.locator('svg [stroke="#c9ad64"]').count(), 8);
    assert.equal(await page.locator('.connected-power-injector-symbol rect').first().getAttribute('fill'), '#343b43');
    await selected.press('Enter');
    assert.equal(await selected.getAttribute('aria-pressed'), 'true');
    assert.equal(await selected.evaluate(button => button.getBoundingClientRect().width), 50);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await page.getByText('Fictional Camera', {exact: true}).count(), 1);
    assert.equal(await page.getByText('Ethernet · PoE', {exact: true}).count(), 0);
    await page.getByRole('button', {name: 'Network Port Details', exact: true}).press('Enter');
    assert.deepEqual(await page.evaluate(() => window.selectedPort), ['out', 2]);
    await page.getByRole('button',{name:'Power Input',exact:true}).press('Enter');
    const details = page.locator('.connected-power-detail');
    assert.equal(await details.getByText('Fictional UPS',{exact:true}).count(),1);
    assert.equal(await details.getByText('Outlet 4',{exact:true}).count(),1);

    await page.evaluate(() => window.caffootConnectedPower.mountSchematic(document.getElementById('power'), {
        kind:'PoE Injector', name:'Fictional High-Density Injector', channelCount:25,
    }));
    assert.equal(await page.locator('.connected-power-injector-symbol').count(), 1);
    assert.equal(await page.locator('.connected-power-channel').count(), 24);
    await page.getByRole('button', {name:'Next', exact:true}).press('Enter');
    assert.equal(await page.locator('.connected-power-injector-symbol').count(), 1);
    assert.equal(await page.locator('.connected-power-channel').count(), 1);
    assert.equal(await page.locator('[data-power-endpoint="power"]').count(), 1);
    assert.equal(await page.getByRole('button', {name:'PoE Out 25', exact:true}).getAttribute('aria-pressed'), 'true');



    await page.evaluate(async () => {
        const power = window.caffootConnectedPower;
        const root = document.getElementById('power');
        await power.mountEquipment(root, {
            equipment: {id: 'large-switch', name: 'Fictional Large Switch', type: 'Switch',
                typeDetails: {powerInputCount: '1000000'}},
            devices: [], accessories: [], canEdit: () => true,
            getPower: () => ({powerConnections: [], sockets: [], locations: []})
        });
    });
    const inputButtons = page.locator('[data-power-existing-input]');
    assert.equal(await inputButtons.count(), 24);
    assert.equal(await page.getByRole('button', {name: 'Power Connection: PSU 1', exact: true}).count(), 1);
    assert.equal(await page.getByRole('status').textContent(), 'Page 1 of 41667');
    await page.getByRole('button', {name: 'Next', exact: true}).press('Enter');
    assert.equal(await inputButtons.count(), 24);
    assert.equal(await page.getByRole('button', {name: 'Power Connection: PSU 25', exact: true}).count(), 1);
    assert.equal(await page.getByRole('button', {name: 'Power Connection: PSU 1', exact: true}).count(), 0);
    assert.equal(await page.getByRole('status').textContent(), 'Page 2 of 41667');

    await page.evaluate(() => {
        const input = {label: 'Fictional Server · Power Input', deviceId: 'server'};
        window.caffootConnectedPower.mountConnectionForm(document.getElementById('power'), {
            input, sources: [{id: 'ups', kind: 'UPS', label: 'Fictional UPS', outletCount: 1000000}],
            locations: [{id: null, name: 'Fictional Office'}], sockets: [],
            onSave: payload => { window.savedPower = payload; },
            onCancel: () => { window.cancelledPower = true; },
            onAddSocket: (location, reference) => {
                window.addSocketCalls = (window.addSocketCalls || 0) + 1;
                return {id: 'created', locationId: 'office', kind: 'power', reference};
            }
        });
    });
    await page.getByLabel('Power Source').selectOption('Wall Socket');
    await page.getByLabel('Location', {exact: true}).selectOption('Fictional Office');
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    let payload = await page.evaluate(() => window.savedPower);
    assert.equal(payload.sourceLocation, 'Fictional Office');
    assert.equal(payload.record.inputNumber, null);
    assert.equal(payload.record.sourceSocketId, null);
    await page.getByRole('button', {name: 'Add Socket', exact: true}).click();
    const socketReference = page.getByLabel('Socket Reference', {exact: true});
    await page.locator('[data-power-socket-save]').click();
    const socketErrorId = await socketReference.getAttribute('aria-describedby');
    assert.equal(await page.locator('#' + socketErrorId).textContent(), 'Enter a Socket Reference.');
    assert.equal(await page.locator('#' + socketErrorId).getAttribute('role'), 'alert');
    assert.equal(await socketReference.getAttribute('aria-invalid'), 'true');
    assert.ok(await socketReference.evaluate(input => input === document.activeElement));
    await socketReference.fill('   ');
    await page.locator('[data-power-socket-save]').click();
    assert.equal(await socketReference.getAttribute('aria-describedby'), socketErrorId);
    assert.equal(await socketReference.getAttribute('aria-invalid'), 'true');
    assert.equal(await page.evaluate(() => window.addSocketCalls || 0), 0);
    await socketReference.fill('A12');
    assert.equal(await socketReference.getAttribute('aria-describedby'), null);
    assert.equal(await socketReference.getAttribute('aria-invalid'), null);
    await page.locator('[data-power-socket-save]').click();
    assert.equal(await page.evaluate(() => window.addSocketCalls), 1);
    assert.equal(await page.getByLabel('Socket Reference (Optional)', {exact: true}).inputValue(), 'created');
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    payload = await page.evaluate(() => window.savedPower);
    assert.equal(payload.record.sourceLocationId, 'office');
    assert.equal(payload.record.sourceSocketId, 'created');
    await page.getByLabel('Power Source').selectOption('UPS');
    await page.getByLabel('UPS', {exact: true}).selectOption('device:ups');
    assert.equal(await page.getByLabel('Outlet').locator('option').count(), 101);
    await page.getByRole('button', {name: 'Next', exact: true}).click();
    await page.getByLabel('Outlet').selectOption('101');
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    payload = await page.evaluate(() => window.savedPower);
    assert.equal(payload.record.sourceDeviceId, 'ups');
    assert.equal(payload.record.outletNumber, 101);
    assert.equal(payload.record.sourceSocketId, null);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.getByRole('button', {name: 'Cancel', exact: true}).click();
    assert.equal(await page.evaluate(() => window.cancelledPower), true);
}
async function main() {
    const browser = await chromium.launch();
    try {
        for (const width of [1440, 390, 320]) {
            for (const dark of [false, true]) {
                const page = await browser.newPage({viewport: {width, height: 800}});
                try {
                    await check(page, width, dark);
                } finally {
                    await page.close();
                }
            }
        }
        console.log('Power Connection, PDU and PoE Injector component checks passed in Chromium in both themes at 1440, 390 and 320 px.');
    } finally {
        await browser.close();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
