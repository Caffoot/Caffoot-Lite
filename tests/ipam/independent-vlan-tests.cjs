// Verify independent VLAN management through the application and the shared port editor.
const assert = require('node:assert/strict');
const {run, persisted} = require('../fixtures/browser-session.cjs');

const name = 'Workshop Training';
const changed = 'Workshop Devices';
const inventoriedGroup = {id:'new-0123456789abcdef',portType:'Ethernet',count:4,firstPortNumber:1};

async function check({page}) {
    await page.evaluate(() => switchTab('ipam'));
    const manage = page.getByRole('tab', {name:'Organise Networks', exact:true});
    await manage.click();
    const catalog = page.getByRole('region', {name:'VLANs', exact:true});
    await catalog.getByRole('button', {name:'Create VLAN', exact:true}).click();
    const form = page.locator('#ipam-vlan-form');
    await form.getByRole('spinbutton', {name:'VLAN ID'}).fill('4095');
    await form.getByRole('button', {name:'Save VLAN'}).click();
    assert.match(await form.getByRole('alert').textContent(), /1 to 4094/);
    await form.getByRole('spinbutton', {name:'VLAN ID'}).fill('310');
    await form.getByRole('textbox', {name:'VLAN Name'}).fill(name);
    await form.getByRole('textbox', {name:'Description'}).fill('Fictional VLAN with no subnet');
    await form.getByRole('button', {name:'Save VLAN'}).click();
    await form.waitFor({state:'hidden'});
    const {vlans, subnets} = await persisted(page, state => state.vlans.some(row => row.name === name), 'independent VLAN');
    const vlan = vlans.find(row => row.name === name);
    assert.equal(vlan.parentId, null);
    assert.ok(!subnets.some(row => Number(row.vlan) === 310));
    await catalog.getByRole('button', {name:'Edit VLAN', exact:true}).click();
    assert.equal(await form.getByRole('spinbutton', {name:'VLAN ID'}).getAttribute('readonly'), '');
    await form.getByRole('textbox', {name:'VLAN Name'}).fill(changed);
    await form.getByRole('button', {name:'Save VLAN'}).click();
    await form.waitFor({state:'hidden'});
    await persisted(page, state => state.vlans.some(row => row.id === vlan.id && row.name === changed), 'VLAN rename');

    await page.evaluate(async identity => {
        const session = await (await fetch('/api/session')).json();
        const post = async (route, body) => {
            const response = await fetch(route, {method:'POST', headers:{'Content-Type':'application/json',
                'X-CSRF-Token':session.csrf_token}, body:JSON.stringify(body)});
            if (!response.ok) throw Error(await response.text());
            return response.json();
        };
        const before = {untaggedState:'not-recorded', untaggedVlanId:null, taggedState:'not-recorded', taggedVlanIds:[]};
        await post('/api/inventory/network-port-details', {
            endpoint:{kind:'group', deviceId:'training-switch', groupId:recordedNetwork('training-switch').portGroups[0].id, position:1},
            vlanMembership:{expected:before, record:{...before, taggedState:'selected', taggedVlanIds:[identity]}}
        });
    }, vlan.id);

    await catalog.getByRole('button', {name:'Edit VLAN', exact:true}).click();
    page.once('dialog', dialog => dialog.accept());
    await form.getByRole('button', {name:'Delete VLAN'}).click();
    await form.getByText(/Resolve existing memberships/).waitFor();
    await form.getByRole('button', {name:'Cancel', exact:true}).click();
    await catalog.getByRole('button', {name:'View Membership', exact:true}).click();
    const members = page.getByRole('region', {name:'VLAN 310 — '+changed});
    await members.waitFor();
    assert.equal(await members.locator('summary').count(), 1);
    assert.equal(await members.locator('details').getAttribute('open'), null);
    for (const theme of ['light','dark']) {
        await page.evaluate(value => caffootSetTheme(value), theme);
        for (const width of [1440,390,320]) {
            await page.setViewportSize({width,height:900});
            const fits = await members.evaluate(node => node.scrollWidth <= node.clientWidth + 1 &&
                document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
            assert.ok(fits, theme+' '+width+' fits');
        }
    }
    await members.getByRole('radio', {name:'Untagged', exact:true}).press('Space');
    assert.match(await members.getByRole('status').textContent(), /No documented/);
    await members.getByRole('radio', {name:'Tagged', exact:true}).press('Space');
    await members.locator('summary').click();
    await members.getByRole('button', {name:'Training Switch, Port 1, Tagged', exact:true}).click();
    const editor = page.locator('[data-vlan-membership-editor]');
    await editor.getByLabel('Tagged VLANs').selectOption('not-a-member');
    await editor.getByRole('button', {name:'Save', exact:true}).click();
    await editor.locator('form').waitFor({state:'hidden'});
    await members.getByText('No documented port memberships match.', {exact:true}).waitFor();
    await page.getByRole('button', {name:'Back To VLANs'}).click();
    assert.equal(await catalog.getByRole('button', {name:'View Membership'}).evaluate(button => button === document.activeElement), true);

    await page.reload();
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(() => switchTab('ipam'));
    await manage.click();
    assert.equal(await catalog.getByText(changed, {exact:true}).count(), 1);
    await catalog.getByRole('button', {name:'Edit VLAN'}).click();
    page.once('dialog', dialog => dialog.accept());
    await form.getByRole('button', {name:'Delete VLAN'}).click();
    await form.waitFor({state:'hidden'});
    await persisted(page, state => !state.vlans.some(row => row.id === vlan.id), 'VLAN deletion');
}

async function prepare({context, address}) {
    const session = await (await context.request.get(address + '/api/session')).json();
    const response = await context.request.post(address + '/api/devices/create', {
        headers:{Origin:address, 'X-CSRF-Token':session.csrf_token}, data:{
            record:{id:'training-switch', name:'Training Switch', type:'Switch', mountType:'Desktop', location:'Office'},
            networking:{details:{portGroups:[inventoriedGroup]}, reviews:{}}
        }
    });
    assert.equal(response.status(), 200, await response.text());
}
run(check, {prepare}).then(() => console.log('Independent VLAN management and membership Chromium checks passed.'))
    .catch(error => { console.error(error); process.exitCode = 1; });
