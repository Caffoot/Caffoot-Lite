// Verify that direct downloads use the authorised active filters, not layout labels or omitted records.
'use strict';

const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const {chromium} = require('playwright');

async function checkProjectedExports() {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({acceptDownloads:true});
        await page.setContent('<button type="button">Download</button>');
        await page.addScriptTag({path:require.resolve('../../interface/topology-model.js')});
        await page.addScriptTag({path:require.resolve('../../interface/topology-exports.js')});
        const result = await page.evaluate(() => {
            const graph = {dependencies:[
                {id:'approved', sourceDeviceId:'a', targetDeviceId:'b', dependencyType:'Management'},
                {id:'other-location', sourceDeviceId:'c', targetDeviceId:'d', dependencyType:'Other Location Sentinel'},
                {id:'restricted', sourceDeviceId:'a', targetDeviceId:'restricted', dependencyType:'Restricted Sentinel'}
            ]};
            const inventory = {devices:[
                {id:'a', name:'Łódź Café', location:'Workshop'},
                {id:'b', name:'Αθήνα Router', location:'Workshop'},
                {id:'c', name:'Other Equipment', location:'Store'},
                {id:'d', name:'Other Server', location:'Store'}
            ]};
            const projection = window.caffootTopologyModel.project(graph, inventory, {view:'dependencies', location:'Workshop'});
            const layout = [
                {id:'device:a', label:'Spoofed Sentinel', x:20, y:30, width:140, height:40},
                {id:'device:b', x:200, y:40, width:140, height:50},
                {id:'device:c', x:400, y:50, width:140, height:60},
                {id:'device:restricted', label:'Restricted Layout Sentinel', x:500, y:60, width:140, height:80}
            ];
            const exports = window.caffootTopologyExports;
            let incomplete = false;
            try { exports.projectDiagram(projection, layout.slice(0, 1)); } catch (error) {
                incomplete = error.message === 'Topology layout is out of date.';
            }
            window.activateExport = (method, format) => {
                document.querySelector('button').onclick = () => {
                    if (method === 'diagram') exports.downloadProjectedDiagram(format, projection, layout);
                    else exports.downloadProjectedConnectionList(format, projection);
                };
            };
            return {incomplete, diagram:exports.projectDiagram(projection, layout)};
        });
        assert.equal(result.incomplete, true);
        assert.deepEqual(result.diagram.nodes.map(node => [node.label, node.x]), [['Łódź Café', 20], ['Αθήνα Router', 200]]);
        assert.deepEqual(result.diagram.edges, [{id:'dependency:approved', source:'device:a', target:'device:b',
            label:'Management', directed:true}]);
        for (const [method, format, filename] of [
            ['diagram','drawio','caffoot-topology.drawio'], ['diagram','pdf','caffoot-topology.pdf'],
            ['list','pdf','caffoot-connections.pdf'], ['list','csv','caffoot-connections.csv'], ['list','txt','caffoot-connections.txt']
        ]) {
            await page.evaluate(([kind, type]) => window.activateExport(kind, type), [method, format]);
            const wait = page.waitForEvent('download');
            await page.getByRole('button', {name:'Download'}).click();
            const download = await wait;
            assert.equal(download.suggestedFilename(), filename);
            assert.equal(await download.failure(), null);
            const contents = await readFile(await download.path(), format === 'pdf' ? 'latin1' : 'utf8');
            assert.doesNotMatch(contents, /Sentinel|Other Equipment|Other Server/);
            if (format === 'pdf') {
                assert.match(contents, /^%PDF-1\.4/);
                for (const label of ['Łódź Café', 'Αθήνα Router']) {
                    const encoded = Buffer.from(label, 'utf16le').swap16().toString('hex');
                    assert.ok(contents.includes('/ActualText <feff' + encoded + '>'), label);
                }
            } else {
                assert.match(contents, /Łódź Café/);
                assert.match(contents, /Αθήνα Router/);
            }
        }
        assert.equal(browser.contexts()[0].pages().length, 1);
        console.log('Five direct downloads used one filtered authorised projection, preserving Unicode and checked geometry.');
    } finally {
        await browser.close();
    }
}
checkProjectedExports().catch(error => { console.error(error); process.exitCode = 1; });
