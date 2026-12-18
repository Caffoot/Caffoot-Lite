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
connection = sqlite3.connect(sys.argv[1])
connection.execute('PRAGMA foreign_keys=ON')
panels = [
    dict(id="panel-a", rackId="rack", name="Alder Panel", type="patch", face="front", startU=7, heightU=1, portCount=12),
    dict(id="panel-b", rackId="rack", name="Birch Panel", type="patch", face="front", startU=8, heightU=1, portCount=12),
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
    } finally {
        await context.close();
    }
}

module.exports = {checkPatchPanels};
if (require.main === module) run(checkPatchPanels, {profile: 'placement', prepare: setup}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
