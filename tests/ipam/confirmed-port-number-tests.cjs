/* Verify confirmed Hardware Port Group numbering in the saved application. */
'use strict';

const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkConfirmedPortNumbers({page, context, address}) {
    const session = await (await context.request.get(address + '/api/session')).json();
    const headers = {Origin: address, 'X-CSRF-Token': session.csrf_token};
    const source = 'confirmed-switch';
    const group = (number, name, count) => ({
        id: 'new-0123456789abcdef-' + number, portType: name, count,
    });
    const response = await context.request.post(address + '/api/devices/create', {headers, data: {
        record: {id: source, name: 'Cedar Switch', type: 'Switch', mountType: 'On A Desk', location: 'Office'},
        networking: {details: {portGroups: [group(1, 'Ethernet', 24), group(2, 'SFP+', 4), group(3, 'Legacy Group', 2)]}, reviews: {}},
    }});
    assert.equal(response.status(), 200, await response.text());
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id => {switchTab('devices'); openDeviceModal(id);}, source);
    const form = page.locator('#device-editor-form');
    await form.waitFor();
    await page.locator('#device-form-tab-hardware').click();
    const starts = form.getByLabel('First Port Number', {exact: true});
    assert.equal(await starts.count(), 3);
    assert.deepEqual(await starts.evaluateAll(rows => rows.map(row => row.value)), ['', '', '']);
    assert.equal(await form.locator('[data-documentation-port-schematic] button').count(), 0,
        'Legacy counts do not create guessed manufacturer numbers.');
    await starts.nth(0).fill('1');
    await starts.nth(1).fill('25');
    const preview = form.locator('[data-documentation-port-schematic]');
    await preview.getByRole('button', {name: 'Port 25', exact: true}).waitFor();
    assert.equal(await preview.getByRole('button', {name: 'Port 1', exact: true}).count(), 1);
    assert.equal(await preview.getByRole('button', {name: 'Port 29', exact: true}).count(), 0);
    for (const theme of ['light', 'dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        for (const width of [1440, 390, 320]) {
            await page.setViewportSize({width, height: 844});
            const measured = await starts.nth(1).evaluate(node => {
                const modal = node.closest('.device-editor-dialog');
                const input = node.getBoundingClientRect(), boundary = modal.getBoundingClientRect();
                return {modalOverflow:modal.scrollWidth - modal.clientWidth, inputWidth:input.width,
                    left:input.left - boundary.left, right:boundary.right - input.right,
                    pageOverflow:document.documentElement.scrollWidth - innerWidth};
            });
            assert.ok(measured.modalOverflow <= 1 && measured.inputWidth > 0 &&
                measured.left >= -1 && measured.right >= -1 && measured.pageOverflow <= 1,
                JSON.stringify({theme, width, measured}));
        }
    }
    const save = page.locator('button[form="device-editor-form"][type="submit"]');
    const [saved] = await Promise.all([
        page.waitForResponse(reply => reply.url().endsWith('/api/devices/edit/save') && reply.request().method() === 'POST'),
        save.click(),
    ]).catch(async error => {
        const details = await form.evaluate(node => ({
            status: [...node.querySelectorAll('[role=alert], [aria-invalid=true], :invalid')].map(el =>
                [el.id, el.textContent?.trim().slice(0, 120), el.validationMessage]),
        }));
        throw Error(error.message + ' ' + JSON.stringify(details) + ' ' + await page.locator('#toast-message').textContent());
    });
    assert.equal(saved.status(), 200, await saved.text());
    await form.waitFor({state: 'hidden'});
    await page.evaluate(id => openDeviceModal(id), source);
    await page.locator('#device-form-tab-hardware').click();
    assert.deepEqual(await starts.evaluateAll(rows => rows.map(row => row.value)), ['1', '25', '']);
    await starts.nth(1).fill('24');
    const [overlap] = await Promise.all([
        page.waitForResponse(reply => reply.url().endsWith('/api/devices/edit/save') && reply.request().method() === 'POST'),
        save.click(),
    ]);
    assert.equal(overlap.status(), 400);
    assert.match((await overlap.json()).error, /ranges must not overlap/);
    await page.evaluate(() => closeModal(true));
    const graph = await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json();
    assert.equal(graph.cables.length, 0, 'Documenting manufacturer numbering does not create connections.');
    assert.equal(graph.endpoints.length, 0, 'Documenting manufacturer numbering does not materialise ports.');

    const target = 'connected-target-switch';
    const created = await context.request.post(address + '/api/devices/create', {headers, data: {
        record: {id: target, name: 'Birch Endpoint', type: 'Switch', mountType: 'On A Desk', location: 'Office'},
        networking: {details: {portGroups: [{...group(4, 'Ethernet', 4), firstPortNumber: 1}]}, reviews: {}},
    }});
    assert.equal(created.status(), 200, await created.text());
    const state = await (await context.request.get(address + '/api/inventory/state')).json();
    const descriptor = id => ({deviceId: id, kind: 'group', groupId: state.batch1.devices[id].portGroups[0].id,
        position: 1, number: 1});
    const recorded = await context.request.post(address + '/api/inventory/network-port-details', {headers, data: {
        endpoint: descriptor(source), connection: {endpoint: descriptor(target), expected: null, poeSource: null},
    }});
    assert.equal(recorded.status(), 200, await recorded.text());
    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id => openDeviceModal(id), source);
    await page.locator('#device-form-tab-hardware').click();
    await preview.getByRole('button', {name: 'Port 1', exact: true}).click();
    await preview.getByText('Birch Endpoint · Port 1', {exact: true}).waitFor();
    await starts.nth(0).fill('101');
    await preview.getByRole('button', {name: 'Port 101', exact: true}).click();
    await preview.locator('.documented-port-details dd').first().getByText('Not Recorded', {exact: true}).waitFor();
    assert.equal(await preview.getByText('Birch Endpoint · Port 1', {exact: true}).count(), 0,
        'Unsaved numbering never presents an existing connection under a different number.');
}

module.exports = {checkConfirmedPortNumbers};
if (require.main === module) run(checkConfirmedPortNumbers).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
