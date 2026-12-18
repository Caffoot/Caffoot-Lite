/* Verify the read-only Rack patch panel path in an authenticated, restricted browser. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {run} = require('../fixtures/browser-session.cjs');

function setup({python, tmp}) {
    python(`
import json, sqlite3, sys
from backend.network_connectivity import save_network_cable
from backend.power_connections import save_power_connection
connection = sqlite3.connect(sys.argv[1])
connection.execute('PRAGMA foreign_keys=ON')
panels = [
    dict(id="panel-a", rackId="rack", name="Alder Panel", type="patch", face="front", startU=7, heightU=1, portCount=12),
    dict(id="panel-b", rackId="rack", name="Birch Panel", type="patch", face="front", startU=8, heightU=1, portCount=12),
    dict(id="panel-24", rackId="rack", name="Fictional 24 Port Panel", type="patch", face="front", startU=10, heightU=1, portCount=24),
    dict(id="panel-48", rackId="rack", name="Fictional 48 Port Panel", type="patch", face="front", startU=11, heightU=1, portCount=48),
    dict(id="horizontal-pdu", rackId="rack", name="Fictional Horizontal PDU", type="pdu_horizontal", face="front", startU=9, heightU=1),
    dict(id="vertical-pdu", rackId="rack", name="Fictional Vertical PDU", type="pdu_vertical", face="front", side="left", startU=1, heightU=10, pduOutletCount=4),
]
connection.executemany("INSERT INTO inventory_rack_accessories VALUES (?,?,?,?)",
                       [(row["id"], row["rackId"], json.dumps(row), 100 + index) for index, row in enumerate(panels)])
connection.execute("INSERT INTO inventory_batch1_devices VALUES (?,?)",
                   ("mounted", json.dumps(dict(portGroups=[dict(id="fixture", count=4, firstPortNumber=1)]))))
connection.commit()
owner = connection.execute("SELECT id FROM accounts WHERE username='owner'").fetchone()[0]
port = lambda identity: dict(kind="patch", accessoryId=identity, position=1)
save_network_cable(connection, owner, endpoint_a=port("panel-a"), endpoint_b=port("panel-b"))
save_network_cable(connection, owner, endpoint_a=port("panel-a"),
                   endpoint_b=dict(kind="group", deviceId="mounted", groupId="fixture", position=1))
save_power_connection(connection, owner, dict(id="restricted-pdu-feed", inputDeviceId="mounted",
    inputAccessoryId=None, inputNumber=None, sourceDeviceId=None, sourceAccessoryId="vertical-pdu",
    sourceSocketId=None, sourceLocationId=None, outletNumber=2))
`, [path.join(tmp, 'inventory.sqlite3')]);
}

async function checkPatchPanels({browser, address, tmp}) {
    const record = JSON.parse(fs.readFileSync(path.join(tmp, 'placement-sessions.json'), 'utf8'));
    const context = await browser.newContext({ignoreHTTPSErrors: true});
    try {
        await context.addCookies([{name: record.cookie, value: record.racks, url: address}]);
        const page = await context.newPage();
        await page.goto(address + '/inventory');
        await page.locator('#app[aria-busy="false"]').waitFor();
        await page.evaluate(() => {
            switchTab('racks');
            activeRackSection = 'inventory';
            selectedRackId = 'rack';
            isRackDetailOpen = true;
            activeRackTab = 'view';
            activeRackFace = 'front';
            renderContent();
        });
        const tile = page.locator('[data-rack-accessory="panel-a"]');
        await tile.getByRole('button', {name: 'View Patch Panel Connections'}).click();
        const dialog = page.getByRole('dialog', {name: 'Alder Panel', exact: true});
        await dialog.getByRole('button', {name: 'Port 1', exact: true}).click();
        await dialog.getByText('Incomplete Documented Path', {exact: true}).waitFor();
        assert.equal(await dialog.getByText('Birch Panel', {exact: true}).count(), 1);
        assert.equal(await dialog.getByText('Mounted Switch', {exact: false}).count(), 0);
        assert.equal(await dialog.locator(':is(input,select,textarea,button[type=submit])').count(), 0);
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
        const readOnlyBefore = await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json();
        for (const [name, selector, outlet] of [
            ['Fictional Horizontal PDU','[data-rack-accessory="horizontal-pdu"]',null],
            ['Fictional Vertical PDU','[data-vertical-accessory="vertical-pdu"]','Outlet 2 Not Recorded']
        ]) {
            const accessory = page.locator(selector);
            assert.equal(await accessory.getAttribute('aria-label'),'View ' + name);
            assert.equal(await accessory.getAttribute('draggable'),'false');
            await accessory.press('Enter');
            const schematic = page.getByRole('dialog',{name,exact:true});
            await schematic.locator('[data-rack-pdu-schematic] .connected-power-schematic').waitFor();
            assert.equal(await schematic.getByText(name,{exact:true}).count(),1);
            if (outlet) {
                const control = schematic.getByRole('button',{name:outlet,exact:true});
                await control.press('Space');
                assert.equal(await control.getAttribute('aria-pressed'),'true');
            } else {
                await schematic.getByText('Outlet Count Not Recorded',{exact:true}).waitFor();
            }
            assert.equal(await schematic.getByText('Mounted Switch',{exact:false}).count(),0);
            assert.equal(await schematic.locator(':is(input,select,textarea,button[type=submit])').count(),0);
            assert.equal(await schematic.getByRole('button',{name:'Power Connection',exact:true}).count(),0);
            assert.equal(await schematic.getByRole('button',{name:/^Disconnect/}).count(),0);
            for (const theme of ['light','dark']) {
                await page.evaluate(value => caffootSetTheme(value),theme);
                for (const width of [1440,390,320]) {
                    await page.setViewportSize({width,height:900});
                    assert.ok(await schematic.evaluate(dialog => {
                        const bounds = dialog.getBoundingClientRect();
                        return bounds.left >= -1 && bounds.right <= innerWidth + 1 &&
                            dialog.scrollWidth <= dialog.clientWidth + 1;
                    }), theme + ' Rack PDU schematic at ' + width + ' px');
                }
            }
            await page.setViewportSize({width:1440,height:900});
            await page.keyboard.press('Escape');
            await schematic.waitFor({state:'hidden'});
        }
        assert.deepEqual(await (await context.request.get(address + '/api/inventory/connected-infrastructure')).json(),readOnlyBefore);
    } finally {
        await context.close();
    }
}

async function checkPhysicalPatchRows({page}) {
    for (const count of [24, 48]) {
        await page.evaluate(id => openRackAccessoryEditor('rack', 11, id), 'panel-' + count);
        const modal = page.getByRole('dialog', {name: 'Rack accessory'});
        const grid = modal.locator('.documented-port-grid-fixed');
        assert.equal(await grid.getByRole('button').count(), count);
        assert.equal(await grid.locator('g[data-art-port]').count(), count);
        assert.equal(await grid.locator('.documented-artwork-port').count(), count);
        assert.ok(await modal.locator('#rack-accessory-form').evaluate(form =>
            !!(form.querySelector('[data-accessory-patch]').compareDocumentPosition(form.querySelector('[type="submit"]')) &
                Node.DOCUMENT_POSITION_FOLLOWING)));
        for (const theme of ['light', 'dark']) {
            await page.evaluate(value => caffootSetTheme(value), theme);
            for (const width of [1440, 390, 320]) {
                await page.setViewportSize({width, height: 900});
                const rows = await grid.getByRole('button').evaluateAll(ports =>
                    [...new Set(ports.map(port => port.getBoundingClientRect().top))]);
                assert.equal(rows.length, count / 24, theme + ' at ' + width + ' px');
                assert.ok(await modal.evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth + 1));
                await grid.focus();
                await grid.getByRole('button', {name: 'Port ' + count, exact: true}).focus();
                assert.ok(await grid.getByRole('button', {name: 'Port ' + count, exact: true}).evaluate(port => {
                    const outer = port.closest('.documented-port-grid').getBoundingClientRect();
                    const inner = port.getBoundingClientRect();
                    return inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
                }));
                if (process.env.CAFFOOT_STAGE1_CAPTURES && count === 48 &&
                        (theme === 'light' && width === 1440 || theme === 'dark' && width === 390)) {
                    await grid.evaluate(node => { node.scrollLeft = 0; node.blur(); });
                    await page.screenshot({path: path.join(process.env.CAFFOOT_STAGE1_CAPTURES,
                        width === 1440 ? 'patch-panel-48-port-editor.png' : 'patch-panel-48-port-editor-mobile-dark.png')});
                }
            }
        }
        await modal.getByRole('button', {name:'Cancel', exact:true}).click();
    }
}

module.exports = {checkPatchPanels};
if (require.main === module) run(async session => { await checkPatchPanels(session); await checkPhysicalPatchRows(session); }, {profile: 'placement', prepare: setup}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
