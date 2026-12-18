// Check the approved Topology and Connection List through the authenticated application.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {run} = require('../fixtures/browser-session.cjs');

function prepare({python, tmp}) {
    python(`
import json, sqlite3, sys
from backend.network_connectivity import save_network_cable
from backend.power_connections import save_power_connection
from backend.vlan_memberships import stage_vlan_membership

db = sqlite3.connect(sys.argv[1])
db.execute("PRAGMA foreign_keys=ON")
ids = [('map-switch','Fictional Switch','Switch','Office'),
       ('map-server','Fictional Server','Server - Physical','Office'),
       ('map-ups','Fictional UPS','UPS','Office'),
       ('map-other','Workshop Sentinel','Switch','Workshop')]
for i, (identity,name,kind,location) in enumerate(ids, 900):
    details = {'powerOutlets':4} if kind == 'UPS' else {'powerInputCount':2}
    record = dict(id=identity,name=name,type=kind,location=location,mountType='On A Desk',typeDetails=details)
    db.execute('INSERT INTO inventory_devices VALUES (?,?,?,?,?)',(identity,name,json.dumps(record),0,i))
    if identity != 'map-ups':
        hardware = dict(portGroups=[dict(id='map-ports',count=8,firstPortNumber=25)])
        if identity == 'map-server':
            hardware['networkInterfaces'] = [dict(id='map-ethernet',name='Ethernet 1',addresses=[
                dict(id='map-address',address='192.0.2.8',family=4,mode='managed',subnetId='map-subnet')])]
        db.execute('INSERT INTO inventory_batch1_devices VALUES (?,?)',(identity,json.dumps(hardware)))
subnet = dict(id='map-subnet',name='Fictional LAN',cidr='192.0.2.0/24',kind='network',vlan=42)
vlan = dict(id='map-vlan',name='Fictional VLAN',vlanId=42,parentId=None)
db.execute('INSERT INTO inventory_subnets VALUES (?,?,950)',(subnet['id'],json.dumps(subnet)))
db.execute('INSERT INTO inventory_vlans VALUES (?,?,950)',(vlan['id'],json.dumps(vlan)))
db.execute('INSERT INTO connected_subnet_vlans VALUES (?,?)',(subnet['id'],vlan['id']))
db.execute("INSERT INTO inventory_dependencies VALUES ('map-dependency','map-server','map-switch','Network Infrastructure','Private Note Sentinel')")
actor = db.execute('SELECT id FROM accounts WHERE is_admin=1 ORDER BY id LIMIT 1').fetchone()[0]
db.commit()
port = lambda device, position, **kwargs: dict(kind='group',deviceId=device,groupId='map-ports',
                                               position=position,number=24+position,**kwargs)
cable = save_network_cable(db,actor,endpoint_a=port('map-switch',1),
                            endpoint_b=port('map-server',1,interfaceId='map-ethernet'))
target = db.execute("SELECT id FROM connected_network_endpoints WHERE device_id='map-switch' AND position=1").fetchone()[0]
db.execute('BEGIN IMMEDIATE')
stage_vlan_membership(db,actor,target,dict(untaggedState='selected',untaggedVlanId='map-vlan',
    taggedState='not-a-member',taggedVlanIds=[]),expected=dict(untaggedState='not-recorded',
    untaggedVlanId=None,taggedState='not-recorded',taggedVlanIds=[]))
db.commit()
save_network_cable(db,actor,endpoint_a=port('map-other',1),endpoint_b=port('map-other',2))
save_power_connection(db,actor,dict(id='map-feed',inputDeviceId='map-server',inputAccessoryId=None,inputNumber=2,
    sourceDeviceId='map-ups',sourceAccessoryId=None,sourceSocketId=None,sourceLocationId=None,outletNumber=2))
`, [path.join(tmp,'inventory.sqlite3')]);
}

async function checkWorkspace({page, context, address, browser, tmp}) {
    const before = await (await context.request.get(address + '/api/inventory/topology')).json();
    const nav = page.locator('#nav-group-it [data-tab="topology"]');
    assert.equal(await nav.evaluate(node => node.previousElementSibling.dataset.tab), 'racks');
    await nav.click();
    const root = page.locator('[data-topology-workspace]');
    await root.getByRole('heading',{name:'Network Topology',exact:true}).waitFor();
    await root.getByLabel('Location',{exact:true}).selectOption('Office');
    await root.getByRole('button',{name:'Port Detail',exact:true}).click();
    await root.getByRole('table',{name:'Documented Port Membership'}).waitFor();
    assert.match(await root.getByRole('table',{name:'Documented Port Membership'}).innerText(), /Fictional Switch.*Port 25.*VLAN 42/s);
    assert.doesNotMatch(await root.innerText(), /Workshop Sentinel|Private Note Sentinel/);
    for (const theme of ['light','dark']) {
        await page.evaluate(value => caffootSetTheme(value),theme);
        for (const width of [1440,390,320]) {
            await page.setViewportSize({width,height:950});
            await root.locator('.topology-diagram-vlan.is-single-member').waitFor();
            const facts = await root.evaluate(workspace => {
                const heading = workspace.querySelector('.topology-diagram-node-label');
                const boundary = workspace.querySelector('.topology-diagram-vlan.is-single-member');
                const control = workspace.querySelector('button.topology-diagram-node');
                const physical = workspace.querySelector('.topology-diagram-edge');
                const member = [...workspace.querySelectorAll('.topology-diagram-node')]
                    .find(node => node.textContent.includes('Fictional Switch'));
                const boundaryBox = boundary.getBoundingClientRect();
                const memberBox = member.getBoundingClientRect();
                return {
                    pageFits:document.documentElement.scrollWidth <= innerWidth,
                    style:getComputedStyle(boundary,'::before').borderTopStyle,
                    physicalStyle:getComputedStyle(physical).strokeDasharray,
                    typography:getComputedStyle(heading).fontSize,
                    sameRow:Math.abs(boundaryBox.y - memberBox.y) < 1 && boundaryBox.x > memberBox.right,
                    controlHeight:control.getBoundingClientRect().height,
                    selectableCard:control.matches('button.topology-diagram-node') && !control.querySelector('button')
                };
            });
            assert.ok(facts.controlHeight >= 44, 'The equipment card retains the 44 px minimum at normal scale');
            const {controlHeight, ...layout} = facts;
            assert.deepEqual(layout,
                {pageFits:true,style:'dashed',physicalStyle:'none',typography:'14px',sameRow:true,
                    selectableCard:true}, theme + ' ' + width + ' px');
        }
    }
    await page.setViewportSize({width:1440,height:950});
    await page.evaluate(() => caffootSetTheme('light'));

    await root.locator('.topology-diagram-edge').first().waitFor();
    assert.equal(await root.getByRole('button',{name:/^Trace/}).count(),0);
    assert.equal(await root.getByText('View Device',{exact:true}).count(),0);
    assert.equal(await root.locator('.topology-diagram-edge').count(),1);
    assert.equal(await root.getByText('Documented path ends here in this view.', {exact:true}).count(),2);
    const equipment = root.getByRole('button',{name:/Open Fictional Server · Port 25/});
    await equipment.focus();
    await page.keyboard.press('Enter');
    await page.locator('#modal-container .device-review-dialog').waitFor();
    assert.match(await page.locator('#modal-container').innerText(), /Fictional Server/);
    await page.keyboard.press('Escape');
    await page.locator('#modal-container').waitFor({state:'hidden'});
    assert.equal(await equipment.evaluate(node => node === document.activeElement),true);
    const download = async (button, suffix) => {
        const pending = page.waitForEvent('download');
        await button.click();
        const item = await pending;
        assert.ok(item.suggestedFilename().endsWith('.' + suffix));
        assert.equal(await item.failure(),null);
        return fs.readFile(await item.path(), suffix === 'pdf' ? 'latin1' : 'utf8');
    };
    await root.getByText('Export',{exact:true}).click();
    const diagram = await download(root.getByRole('button',{name:'Download Draw.io',exact:true}),'drawio');
    assert.match(diagram,/Fictional Switch/);
    assert.match(diagram,/dashed=1/);
    assert.match(diagram,/192\.0\.2\.8/);
    assert.match(diagram,/Documented path ends here in this view/);
    assert.match(diagram,/edge="1".*source="node-/);
    assert.doesNotMatch(diagram,/Workshop Sentinel|Private Note Sentinel/);
    await root.getByText('Export',{exact:true}).click();
    assert.match(await download(root.getByRole('button',{name:'Download PDF',exact:true}),'pdf'),/^%PDF-/);
    await root.getByRole('button',{name:'Connection List',exact:true}).click();
    assert.match(await root.locator('tbody').innerText(), /Fictional Switch.*Port 25/s);
    const text = await download(root.getByRole('button',{name:'Download TXT',exact:true}),'txt');
    assert.match(text,/Fictional Switch \/ Port 25: Tagged: Not A Member · Untagged: 42/);
    assert.doesNotMatch(text,/Workshop Sentinel/);
    const csv = await download(root.getByRole('button',{name:'Download CSV',exact:true}),'csv');
    assert.match(csv,/Fictional Switch \/ Port 25: Tagged: Not A Member · Untagged: 42/);
    const pdf = await download(root.getByRole('button',{name:'Download PDF',exact:true}),'pdf');
    const attributed = Buffer.from('Untagged: 42','utf16le').swap16().toString('hex');
    assert.ok(pdf.includes(attributed), 'PDF includes the same endpoint attribution');
    await root.getByRole('tab',{name:'Network',exact:true}).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await root.getByRole('tab',{name:'Dependencies',exact:true}).getAttribute('aria-selected'),'true');
    await root.getByText('Network Infrastructure',{exact:true}).waitFor();
    assert.equal(await root.locator('#topology-filter-network').isVisible(),false);
    await root.getByRole('tab',{name:'Power',exact:true}).click();
    assert.match(await root.locator('tbody').innerText(), /PSU 2.*Fictional UPS.*Outlet 2/s);
    assert.equal(await root.getByRole('button',{name:'Outlet Detail',exact:true}).isVisible(),false);
    await root.getByRole('button',{name:'Back To Diagram',exact:true}).click();
    await root.getByRole('button',{name:'Outlet Detail',exact:true}).click();
    await root.getByRole('heading',{name:'Power Topology',exact:true}).waitFor();
    for (const theme of ['light','dark']) {
        await page.evaluate(value => caffootSetTheme(value),theme);
        for (const width of [1440,390,320]) {
            await page.setViewportSize({width,height:900});
            const fit = await root.evaluate(() => {
                const bad = [...document.querySelectorAll('body *')].filter(element => {
                    const rect = element.getBoundingClientRect();
                    return rect.width && rect.right > innerWidth && !element.closest('.topology-diagram-chart');
                }).slice(0,20).map(element => [element.nodeName, element.className, element.getBoundingClientRect().right]);
                return {fits:document.documentElement.scrollWidth <= innerWidth, bad};
            });
            assert.ok(fit.fits, theme + ' ' + width + ' px ' + JSON.stringify(fit.bad));
        }
    }
    const after = await (await context.request.get(address + '/api/inventory/topology')).json();
    assert.deepEqual(after,before,'Topology must not change the recorded inventory.');
    const access = JSON.parse(await fs.readFile(path.join(tmp,'placement-sessions.json'),'utf8'));
    const restricted = await browser.newContext({ignoreHTTPSErrors:true});
    try {
        await restricted.addCookies([{name:access.cookie,value:access.ipam,url:address}]);
        const reader = await restricted.newPage();
        await reader.goto(address + '/inventory#topology');
        const region = reader.locator('[data-topology-workspace]');
        await region.getByRole('heading',{name:'Network Topology',exact:true}).waitFor();
        const logicalNetwork = region.locator('.topology-diagram-node.is-logical').filter({hasText:'Fictional LAN'});
        await logicalNetwork.waitFor();
        assert.match(await logicalNetwork.innerText(), /Fictional LAN · 192\.0\.2\.0\/24\s+Logical Network/);
        assert.equal(await reader.locator('#sidebar [data-tab="racks"]').isVisible(),false);
        assert.equal(await region.getByRole('tab',{name:'Power',exact:true}).isVisible(),false);
        assert.equal(await region.getByRole('tab',{name:'Dependencies',exact:true}).isVisible(),false);
        assert.doesNotMatch(await region.innerText(), /Fictional Switch|Fictional UPS|Workshop Sentinel/);
        await region.getByText('Export',{exact:true}).click();
        const waiting = reader.waitForEvent('download');
        await region.getByRole('button',{name:'Download Draw.io',exact:true}).click();
        const exportFile = await waiting;
        assert.equal(await exportFile.failure(),null);
        const xml = await fs.readFile(await exportFile.path(),'utf8');
        assert.match(xml, /Fictional LAN/);
        assert.match(xml, /dashed=1/);
        assert.doesNotMatch(xml, /Fictional Switch|Fictional UPS|Workshop Sentinel/);
    } finally {
        await restricted.close();
    }

}

run(checkWorkspace,{prepare,profile:'placement'}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
