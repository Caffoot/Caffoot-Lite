// Confirm the approved table headings, grouped permissions and direct exports from a saved-data projection.
'use strict';

const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const {chromium} = require('playwright');

async function checkConnectionList() {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({acceptDownloads:true});
        await page.setContent('<main id="report"></main>');
        await page.addStyleTag({content:'body{font:16px sans-serif} .dark{color:white;background:#172033;--line:#8497aa}'});
        await page.addStyleTag({path:require.resolve('../../interface/styles/topology-connection-list.css')});
        for (const name of ['topology-exports', 'topology-connection-list', 'topology-model'])
            await page.addScriptTag({path:require.resolve('../../interface/' + name + '.js')});
        await page.evaluate(() => {
            const devices = [
                {id:'switch', name:'Łódź Switch', location:'Office 01'},
                {id:'camera', name:'Camera 01', location:'Office 01'},
                {id:'vm', name:'VM 01', location:'Office 01'},
                {id:'server', name:'Server 01', location:'Office 01'},
                {id:'ups', name:'UPS 01', location:'Office 01'},
                {id:'other', name:'Other Location Sentinel', location:'Workshop'}
            ];
            const inventory = {devices, vlans:[
                {id:'v10', vlanId:10, parentId:null}, {id:'v20', vlanId:20, parentId:null}
            ]};
            const graph = {
                endpoints:[
                    {id:'p5', kind:'group', deviceId:'switch', position:5, number:5},
                    {id:'cam', kind:'interface', deviceId:'camera', interface:'Ethernet 1'},
                    {id:'secret', kind:'group', deviceId:'restricted', position:9},
                    {id:'p1', kind:'group', deviceId:'switch', position:1, number:1},
                    {id:'ups-port', kind:'interface', deviceId:'ups', interface:'LAN'},
                    {id:'p2', kind:'group', deviceId:'switch', position:2, number:2},
                    {id:'server-port', kind:'interface', deviceId:'server', interface:'LAN'}
                ],
                cables:[
                    {id:'visible', endpointA:'p5', endpointB:'cam', poeSource:'p5'},
                    {id:'tagged', endpointA:'p1', endpointB:'ups-port', poeSource:null},
                    {id:'none', endpointA:'p2', endpointB:'server-port', poeSource:null},
                    {id:'hidden', endpointA:'p5', endpointB:'secret', poeSource:null}
                ],
                vlanMemberships:{
                    p1:{taggedState:'selected', taggedVlanIds:['v20','v10','restricted-vlan'], untaggedState:'not-recorded'},
                    p2:{taggedState:'not-a-member', untaggedState:'not-a-member'}
                },
                dependencies:[
                    {id:'vm-host', sourceDeviceId:'vm', targetDeviceId:'server', vmHosting:true},
                    {id:'other', sourceDeviceId:'other', targetDeviceId:'other', dependencyType:'Other Location Sentinel'},
                    {id:'hidden', sourceDeviceId:'server', targetDeviceId:'restricted', dependencyType:'Private Sentinel'}
                ],
                locations:[{id:'office', name:'Office 01'}],
                sockets:[{id:'wall', kind:'power', reference:'Wall A', locationId:'office', location:'Office 01'}],
                powerConnections:[
                    {id:'ups-wall', inputDeviceId:'ups', inputNumber:1, sourceSocketId:'wall', sourceLocationId:'office', outletNumber:null},
                    {id:'server-ups', inputDeviceId:'server', inputNumber:2, sourceDeviceId:'ups', outletNumber:3}
                ],
                poeEdges:[['switch','camera']],
                poePaths:[['switch','camera','p5','cam']]
            };
            window.selectReport = (view, options = {}) => {
                const reportHost = document.querySelector('#report');
                const projection = window.caffootTopologyModel.project(graph, inventory,
                    {view, location:'Office 01', detail:true, ...options});
                window.caffootTopologyConnectionList.mount(reportHost, projection, {view});
                return projection.connectionList;
            };
        });
        const select = (view, options) => page.evaluate(([id, selected]) => window.selectReport(id, selected), [view, options]);
        const expected = [
            ['network',['Equipment / Port','Connected To','VLAN'], '3 Documented Connections', 'Tagged: 10, 20'],
            ['dependencies',['Equipment','Depends On','Dependency Type'], '1 Documented Dependency', 'VM Hosting'],
            ['power',['Equipment / Input','Power Source','Outlet'], '3 Documented Power Connections', 'Port 5']
        ];
        for (const [view, headings, countLabel, known] of expected) {
            const report = await select(view);
            assert.deepEqual(await page.getByRole('columnheader').allTextContents(), headings);
            assert.equal(await page.getByRole('heading', {name:'Office 01', exact:true}).count(), 1);
            assert.equal(await page.getByText(countLabel,{exact:true}).count(), 1);
            assert.ok((await page.locator('tbody').innerText()).includes(known));
            assert.doesNotMatch(await page.locator('main').innerText(), /Sentinel|restricted-vlan/);
            for (const [format, mime] of [['PDF','pdf'], ['CSV','csv'], ['TXT','txt']]) {
                const waiting = page.waitForEvent('download');
                await page.getByRole('button',{name:'Download ' + format, exact:true}).click();
                const file = await waiting;
                assert.equal(file.suggestedFilename(), 'caffoot-connections.' + mime);
                assert.equal(await file.failure(), null);
                const body = await readFile(await file.path(), format === 'PDF' ? 'latin1' : 'utf8');
                assert.doesNotMatch(body, /Sentinel|restricted-vlan/);
                if (format === 'PDF') assert.match(body, /^%PDF-1\.4/);
                if (format === 'CSV') assert.equal(body.split('\r\n').filter(Boolean).length, report.count + 1);
                if (format !== 'PDF') assert.ok(body.includes(known));
            }
        }
        const network = await select('network');
        assert.ok(network.rows.some(row => row[2] === 'Camera 01 / Ethernet 1 · PoE' && row[3] === 'Not Recorded'));
        assert.ok(network.rows.some(row => row[3] === 'Not A Member'));
        const filtered = await select('network', {vlan:'v10'});
        assert.equal(filtered.count, 1);
        assert.equal(filtered.rows[0][3], 'Tagged: 10, 20');
        const denied = await select('dependencies',{location:'Missing'});
        assert.equal(denied.count, 0);
        assert.equal(await page.getByRole('table').count(), 0);
        for (const dark of [false,true]) for (const width of [320,390,1440]) {
            await page.setViewportSize({width, height:800});
            await page.evaluate(value => document.body.classList.toggle('dark', value), dark);
            await select('network');
            const pdf = page.getByRole('button',{name:'Download PDF', exact:true});
            await pdf.focus();
            await page.keyboard.press('Tab');
            assert.equal(await page.evaluate(() => document.activeElement.textContent),'Download CSV');
            await select('network');
            assert.equal(await page.evaluate(() => document.activeElement.textContent),'Download CSV');
            const bounds = await page.evaluate(() => ({width:document.documentElement.clientWidth,
                scroll:document.documentElement.scrollWidth,
                actions:[...document.querySelectorAll('button')].map(element => element.getBoundingClientRect().height)}));
            assert.equal(bounds.scroll, bounds.width);
            if (width < 700) assert.ok(bounds.actions.every(height => height >= 44));
        }
        const handledByKeyboard = page.waitForEvent('download');
        await page.keyboard.press('Enter');
        assert.equal((await handledByKeyboard).suggestedFilename(), 'caffoot-connections.csv');
        console.log('Approved Connection Lists: three projected views, nine downloads, narrow/wide both themes, keyboard and permission-filtered counts passed.');
    } finally {
        await browser.close();
    }
}
checkConnectionList().catch(error => { console.error(error); process.exitCode = 1; });
