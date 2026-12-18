// Exercise individual and atomic bulk wall socket creation through Manage Locations.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {run} = require('../fixtures/browser-session.cjs');

async function checkLocationSockets({page, context, address, browser, tmp}) {
    const endpoint = '/api/inventory/wall-sockets';
    const existing = async () => (await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json()).sockets;
    await page.evaluate(() => {
        activeDeviceDetailsTab = 'locations';
        switchTab('devices');
    });
    await page.getByRole('button', {name: 'Manage Locations', exact: true}).click();
    const dialog = page.locator('#modal-content');
    const fields = dialog.locator('#location-socket-form');
    const choose = async (label, type) => {
        await dialog.getByRole('button', {name: label, exact: true}).click();
        await fields.getByLabel('Socket Type', {exact: true}).selectOption(type);
        await fields.getByRole('button', {name: 'Location', exact: true}).click();
        const list = page.getByRole('listbox');
        assert.equal(await list.getByRole('option', {name: 'Unknown', exact: true}).count(), 0);
        await list.getByRole('option', {name: 'Office', exact: true}).click();
    };
    const save = async label => (await Promise.all([
        page.waitForResponse(response => response.url().endsWith(endpoint) && response.request().method() === 'POST'),
        fields.getByRole('button', {name: label, exact: true}).click()
    ]))[0];

    await choose('Add Socket', 'network');
    await fields.getByLabel('Socket Reference', {exact: true}).fill('A3');
    const single = await save('Add Socket');
    assert.equal(single.status(), 200, await single.text());
    await dialog.getByRole('heading', {name: 'Manage Locations', exact: true}).waitFor();
    const original = (await existing()).find(socket => socket.reference === 'A3' && socket.kind === 'network');
    assert(original);

    await choose('Add Sockets', 'network');
    const prefix = fields.getByLabel('Socket Prefix (Optional)', {exact: true});
    const start = fields.getByLabel('Start Number', {exact: true});
    const end = fields.getByLabel('End Number', {exact: true});
    const submit = fields.getByRole('button', {name: 'Add Sockets', exact: true});
    await prefix.fill('A');
    await start.fill('2');
    await end.fill('1');
    assert.match(await fields.getByRole('alert').textContent(), /End Number/);
    assert(await submit.isDisabled());
    await start.fill('1');
    await end.fill('101');
    assert.match(await fields.getByRole('alert').textContent(), /in one save/);
    assert(await submit.isDisabled());
    await end.fill('4');
    assert.equal(await fields.locator('#location-socket-preview-count').textContent(), '4 sockets');
    assert.equal(await fields.locator('#location-socket-preview-values').textContent(), 'A1, A2, A3, A4');

    for (const theme of ['light', 'dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        for (const width of [1440, 390, 320]) {
            await page.setViewportSize({width, height: 844});
            const fits = await fields.evaluate(form => {
                const frame = form.closest('#modal-content');
                return frame.scrollWidth <= frame.clientWidth + 1 &&
                    [...form.querySelectorAll('input,select,button')].filter(node => node.getClientRects().length)
                        .every(control => {
                            const area = control.getBoundingClientRect();
                            return area.width > 0 && area.left >= -1 && area.right <= innerWidth + 1;
                        });
            });
            assert(fits, `${theme} at ${width} px`);
        }
    }
    const conflict = await save('Add Sockets');
    assert.equal(conflict.status(), 400, await conflict.text());
    assert.match(await fields.getByRole('alert').textContent(), /already exists/);
    assert.deepEqual((await existing()).filter(socket => socket.reference.startsWith('A')), [original]);
    await prefix.fill('');
    await end.fill('3');
    assert.equal(await fields.locator('#location-socket-preview-values').textContent(), '1, 2, 3');
    const batch = await save('Add Sockets');
    assert.equal(batch.status(), 200, await batch.text());
    assert.equal((await batch.json()).sockets.length, 3);
    await dialog.getByRole('heading', {name: 'Manage Locations', exact: true}).waitFor();

    await choose('Add Socket', 'power');
    await fields.getByLabel('Socket Reference', {exact: true}).fill('A3');
    const power = await save('Add Socket');
    assert.equal(power.status(), 200, await power.text());
    assert.notEqual((await power.json()).sockets[0].id, original.id);
    assert.deepEqual((await existing()).filter(socket => socket.reference === 'A3').map(socket => socket.kind).sort(),
        ['network', 'power']);

    const sessions = JSON.parse(fs.readFileSync(path.join(tmp, 'placement-sessions.json')));
    const readOnly = await browser.newContext({ignoreHTTPSErrors: true});
    try {
        await readOnly.addCookies([{name: sessions.cookie, value: sessions.both, url: address}]);
        const pageForReader = await readOnly.newPage();
        await pageForReader.goto(address + '/inventory');
        await pageForReader.locator('#app[aria-busy="false"]').waitFor();
        await pageForReader.evaluate(() => {
            activeDeviceDetailsTab = 'locations';
            switchTab('devices');
        });
        const manage = pageForReader.getByRole('button', {name: 'Manage Locations', exact: true});
        if (await manage.isVisible()) await manage.click();
        assert.equal(await pageForReader.getByRole('button', {name: 'Add Socket', exact: true}).count(), 0);
        assert.equal(await pageForReader.getByRole('button', {name: 'Add Sockets', exact: true}).count(), 0);
        const session = await (await readOnly.request.get(address + '/api/session')).json();
        const denied = await readOnly.request.post(address + endpoint, {
            headers: {Origin: address, 'X-CSRF-Token': session.csrf_token},
            data: {kind: 'power', location: 'Office', references: ['Forbidden Socket']}
        });
        assert.equal(denied.status(), 403, await denied.text());
        assert(!(await existing()).some(socket => socket.reference === 'Forbidden Socket'));
    } finally {
        await readOnly.close();
    }

}

module.exports = {checkLocationSockets};
if (require.main === module) run(checkLocationSockets, {profile: 'placement'}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
