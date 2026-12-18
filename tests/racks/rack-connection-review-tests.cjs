/* Verify the approved one-step rack review against authenticated HTTPS and real SQLite saves. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {run, persisted, state} = require('../fixtures/browser-session.cjs');

function prepare({python, tmp}) {
    python(`
import json, sqlite3, sys
from backend.network_connectivity import save_network_cable
from backend.power_connections import save_power_connection
db = sqlite3.connect(sys.argv[1])
db.execute("PRAGMA foreign_keys=ON")
for identity in ("visual-device-2", "visual-device-0"):
    db.execute("INSERT INTO inventory_batch1_devices VALUES (?,?)",
               (identity, json.dumps(dict(portGroups=[dict(id="ports", count=24, firstPortNumber=1)]))))
power = dict(id="rack-pdu-test", rackId="rack-0", type="pdu_vertical", name="Birch PDU",
             pduOutletCount=8, face="front", side="left", startU=1, heightU=5)
db.execute("INSERT INTO inventory_rack_accessories VALUES (?,?,?,0)",
           (power["id"], "rack-0", json.dumps(power)))
db.commit()
owner = db.execute("SELECT id FROM accounts WHERE username='owner'").fetchone()[0]
port = lambda identity, position: dict(kind="group", deviceId=identity, groupId="ports", position=position, number=position)
save_network_cable(db, owner, endpoint_a=port("visual-device-2", 1), endpoint_b=port("visual-device-0", 8))
save_power_connection(db, owner, dict(id="switch-feed", inputDeviceId="visual-device-2", inputAccessoryId=None,
                      inputNumber=None, sourceDeviceId=None, sourceAccessoryId=power["id"], sourceLocationId=None,
                      sourceSocketId=None, outletNumber=3))
`, [path.join(tmp, 'inventory.sqlite3')]);
}

async function checkRackReview({page, context, address}) {
    const identity = 'visual-device-2';
    const dialog = page.getByRole('dialog', {name:'Review Connections', exact:true});
    const readGraph = async () => {
        const response = await context.request.get(address + '/api/inventory/connected-infrastructure');
        assert.equal(response.status(), 200, await response.text());
        return response.json();
    };
    const currentRack = async () => (await state(page)).devices.find(row => row.id === identity).rackId;
    async function startMove(rack, u) {
        await page.evaluate(({rack, u, identity}) => {
            activeRackFace = 'front';
            window.testRackMove = moveDeviceToRackPosition(identity, rack, u);
        }, {rack,u,identity});
    }
    const result = () => page.evaluate(() => window.testRackMove);
    const before = await readGraph();
    await startMove('rack-1', 3);
    await dialog.waitFor();
    assert.equal(await currentRack(), 'rack-0');
    assert.equal(await page.evaluate(id => getDeviceById(id).rackId, identity), 'rack-0');
    assert.equal(await dialog.getByText('Core-Switch-01', {exact:true}).count(), 1);
    assert.equal(await dialog.getByText('Current Rack', {exact:true}).count(), 1);
    assert.equal(await dialog.getByText('Destination Rack', {exact:true}).count(), 1);
    assert.equal(await dialog.getByText('Hypervisor-01 · Port 8', {exact:true}).count(), 1);
    assert.equal(await dialog.getByText('Birch PDU · Outlet 3', {exact:true}).count(), 1);
    assert.equal(await dialog.getByText('You can update them through Device Details.', {exact:true}).count(), 1);
    for (const theme of ['light','dark']) {
        await page.evaluate(value => caffootSetTheme(value),theme);
        for (const width of [1440,390,320]) {
            await page.setViewportSize({width,height:844});
            const bounds = await dialog.evaluate(node => {
                const area = node.getBoundingClientRect();
                return {scroll: node.scrollWidth - node.clientWidth, left:area.left, margin:innerWidth-area.right,
                    footer:node.querySelector('footer').getBoundingClientRect().bottom,
                    visible:innerHeight};
            });
            assert.ok(bounds.scroll <= 1 && bounds.left >= -1 && bounds.margin >= -1 &&
                bounds.footer <= bounds.visible + 1, JSON.stringify({theme,width,bounds}));
        }
    }
    await dialog.getByRole('button', {name:'Cancel',exact:true}).click();
    assert.equal(await result(),false);
    assert.equal(await currentRack(),'rack-0');
    await startMove('rack-1', 3);
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await result(),false);
    assert.equal(await currentRack(),'rack-0');

    await startMove('rack-1', 3);
    await dialog.waitFor();
    const session = await (await context.request.get(address + '/api/session')).json();
    const headers = {Origin:address, 'X-CSRF-Token':session.csrf_token};
    const changed = await context.request.post(address + '/api/inventory/network-port-details', {headers, data:{
        endpoint:before.endpoints.find(row => row.deviceId === identity).id,
        connection:{endpoint:{kind:'group', deviceId:'visual-device-0', groupId:'ports', position:12, number:12},
            expected:before.cables[0], poeSource:null},
    }});
    assert.equal(changed.status(),200,await changed.text());
    const [stale] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/devices/edit/save')),
        dialog.getByRole('button',{name:'Confirm Move',exact:true}).click(),
    ]);
    assert.equal(stale.status(),409,await stale.text());
    assert.equal(await result(),false);
    assert.equal(await currentRack(),'rack-0');

    await startMove('rack-1', 3);
    await dialog.waitFor();
    await dialog.getByText('Hypervisor-01 · Port 12',{exact:true}).waitFor();
    const active = await readGraph();
    await dialog.getByRole('button',{name:'Confirm Move',exact:true}).click();
    assert.equal(await result(),true);
    assert.equal(await currentRack(),'rack-1');
    const after = await readGraph();
    assert.deepEqual(after.cables,active.cables);
    assert.deepEqual(after.powerConnections,before.powerConnections);

    const requests = [];
    page.on('request', request => {
        if (request.url().includes('/api/inventory/rack-connection-review?')) requests.push(request.url());
    });
    await startMove('rack-1', 4);
    assert.equal(await result(),true);
    assert.equal(requests.length,0,'Same-Rack placement bypasses Review Connections.');
    assert.equal(await dialog.count(),0);

    await page.evaluate(id=>openDeviceModal(id),identity);
    await page.locator('#dev-rack-id').selectOption('rack-2');
    const save = page.locator('button[form="device-editor-form"][type="submit"]');
    await save.click();
    await dialog.waitFor();
    assert.equal(await currentRack(),'rack-1');
    await dialog.getByRole('button',{name:'Confirm Move',exact:true}).click();
    await persisted(page,data=>data.devices.some(row=>row.id===identity&&row.rackId==='rack-2'),'Device editor Rack change');
    const final = await readGraph();
    assert.deepEqual(final.cables,active.cables);
    assert.deepEqual(final.powerConnections,before.powerConnections);
}

module.exports = {checkRackReview};
if (require.main === module) run(checkRackReview, {prepare}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
