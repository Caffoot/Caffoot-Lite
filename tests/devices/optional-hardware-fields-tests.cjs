// Save both optional Hardware fields together through the existing Device editor.
const assert = require('node:assert/strict');
const {run, persisted} = require('../fixtures/browser-session.cjs');

run(async ({page, context, address}) => {
    const name = 'Fictional Mixed-Port Switch';
    const hardware = page.locator('#device-form-panel-hardware');
    const save = page.locator('button[form="device-editor-form"][type="submit"]');
    const powerInputs = hardware.getByLabel(/Number Of Power Inputs/);
    const groups = hardware.locator('[data-network-port-group]');
    const first = group => groups.nth(group).getByLabel(/First Port Number/);
    const connections = async () => {
        const result = await context.request.get(address + '/api/inventory/connected-infrastructure');
        assert.equal(result.status(), 200);
        return result.json();
    };

    await page.evaluate(() => openDeviceModal());
    await page.locator('#dev-name').fill(name);
    await page.locator('#dev-type').selectOption({label:'Switch'});
    await page.locator('#dev-location').selectOption('Office');
    await page.locator('#dev-mount-type').selectOption('On A Desk');
    await page.locator('#device-form-tab-hardware').click();
    assert.equal(await powerInputs.inputValue(), '');

    for (const [index, type, count, startingPort] of [[0,'RJ45','24','1'],[1,'SFP+','4','25']]) {
        await hardware.getByRole('button', {name:'Add Port Group', exact:true}).click();
        const group = groups.nth(index);
        await group.getByLabel('Port Type', {exact:true}).fill(type);
        await group.getByLabel('Maximum Port Speed', {exact:true}).fill('10 Gbps');
        await group.getByLabel('Port Count', {exact:true}).fill(count);
        assert.equal(await first(index).inputValue(), '');
        await first(index).fill(startingPort);
    }
    await powerInputs.fill('2');
    const before = await connections();
    await save.click();
    const created = await persisted(page, data => data.devices.some(device => device.name === name), name);
    const device = created.devices.find(record => record.name === name);
    const portGroups = created.batch1.devices[device.id].portGroups;
    assert.equal(Number(device.typeDetails.powerInputCount), 2);
    assert.deepEqual(portGroups.map(group => [group.count,group.firstPortNumber]), [[24,1],[4,25]]);
    const after = await connections();
    assert.deepEqual(after.endpoints,before.endpoints);
    assert.deepEqual(after.cables,before.cables);
    assert.deepEqual(after.powerConnections,before.powerConnections);

    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(id => openDeviceModal(id),device.id);
    await page.locator('#device-form-tab-hardware').click();
    assert.equal(await powerInputs.inputValue(),'2');
    assert.equal(await first(0).inputValue(),'1');
    assert.equal(await first(1).inputValue(),'25');

    for (const theme of ['light','dark']) {
        await page.evaluate(value => caffootSetTheme(value),theme);
        for (const width of [1440,390,320]) {
            await page.setViewportSize({width,height:950});
            for (const input of [powerInputs,first(0),first(1)]) {
                assert.ok(await input.isVisible());
                assert.ok(await input.evaluate(element => {
                    const rect = element.getBoundingClientRect();
                    const modal = element.closest('#modal-content');
                    return rect.width > 0 && rect.left >= -1 && rect.right <= innerWidth + 1 &&
                        modal.scrollWidth <= modal.clientWidth + 1;
                }), theme + ' at ' + width + ' px');
            }
        }
    }
    await first(1).fill('29');
    await save.click();
    const edited = await persisted(page, data =>
        data.batch1.devices[device.id].portGroups[1].firstPortNumber === 29, 'changed confirmed port range');
    assert.equal(Number(edited.devices.find(row => row.id === device.id).typeDetails.powerInputCount),2);
    assert.deepEqual(edited.batch1.devices[device.id].portGroups.map(group => group.id), portGroups.map(group => group.id));
    const end = await connections();
    assert.deepEqual(end.cables,after.cables);
    assert.deepEqual(end.powerConnections,after.powerConnections);
    console.log('Both optional Hardware fields persist together without creating connections.');
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
