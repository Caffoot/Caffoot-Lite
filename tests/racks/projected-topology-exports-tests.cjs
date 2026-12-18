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
        await page.addScriptTag({path:require.resolve('../../interface/equipment-graphics.js')});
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
        await page.addScriptTag({path:require.resolve('../../interface/topology-connection-list.js')});
        await page.addScriptTag({path:require.resolve('../../interface/topology-diagram.js')});
        await page.evaluate(() => {
            const inventory = {devices:[
                {id:'mixed', name:'Fictional Mixed Laptop', location:'Workshop', wireless:true,
                    graphic:{type:'Laptop'}},
                {id:'switch', name:'Fictional Switch', location:'Workshop',
                    graphic:{type:'Switch', mountType:'Rack Mounted', portCount:24, rackUHeight:2}},
                {id:'away', name:'Other Location Sentinel', location:'Elsewhere', wireless:true,
                    graphic:{type:'Desktop'}}
            ]};
            const graph = {endpoints:[
                {id:'laptop-port', kind:'interface', interface:'Ethernet', deviceId:'mixed'},
                {id:'switch-port', kind:'physical', position:7, deviceId:'switch'}
            ], cables:[{id:'wired', endpointA:'laptop-port', endpointB:'switch-port'}]};
            const projection = caffootTopologyModel.project(graph, inventory, {location:'Workshop'});
            const layout = caffootTopologyDiagram.layout(projection, 'network', false);
            window.expectedEquipmentArtwork = ['mixed', 'switch'].map(id =>
                CaffootEquipmentGraphics.svg(inventory.devices.find(row => row.id === id).graphic));
            window.activateExport = (method, format) => {
                document.querySelector('button').onclick = () => {
                    if (method === 'diagram') caffootTopologyExports.downloadProjectedDiagram(format, projection, layout);
                    else caffootTopologyExports.downloadProjectedConnectionList(format, projection.connectionList);
                };
            };
        });
        for (const [method, format] of [
            ['diagram','drawio'], ['diagram','pdf'], ['list','pdf'], ['list','csv'], ['list','txt']
        ]) {
            await page.evaluate(([kind, type]) => window.activateExport(kind, type), [method, format]);
            const wait = page.waitForEvent('download');
            await page.getByRole('button', {name:'Download'}).click();
            const download = await wait;
            assert.equal(await download.failure(), null);
            const contents = await readFile(await download.path(), format === 'pdf' ? 'latin1' : 'utf8');
            assert.doesNotMatch(contents, /Other Location Sentinel/);
            if (format === 'pdf') {
                assert.match(contents, /^%PDF-1\.4/);
                assert.match(contents, /\(Wireless\)/);
                assert.match(contents, /\(Fictional Mixed Laptop/);
                assert.match(contents, /\(Fictional Switch/);
                if (method === 'diagram') {
                    assert.match(contents, /\[3 5\] 0 d/);
                    assert.equal((contents.match(/\/Subtype \/Image \/Width 520 \/Height /g) || []).length, 2);
                    assert.match(contents, / re W n /, 'Equipment graphics are clipped to the PDF page bounds.');
                    assert.match(contents, /\(2U\)/);
                }
            } else {
                assert.match(contents, /Wireless/);
                assert.match(contents, /Fictional Mixed Laptop/);
                assert.match(contents, /Fictional Switch/);
                if (format === 'drawio') {
                    assert.match(contents, /value="Physical Connection" style="html=0;endArrow=none;/);
                    assert.match(contents, /value="Wireless" style="html=0;dashed=1;dashPattern=3 5;/);
                    assert.match(contents, /shape=image;image=data:image\/svg\+xml,/);
                    const graphics = await page.evaluate(source => {
                        const doc = new DOMParser().parseFromString(source, 'application/xml');
                        return [...doc.querySelectorAll('mxCell[id$="-artwork"]')].map(cell => ({
                            parent: cell.getAttribute('parent'),
                            svg: decodeURIComponent(cell.getAttribute('style').split('data:image/svg+xml,')[1].slice(0,-1))
                        }));
                    }, contents);
                    const expected = await page.evaluate(() => window.expectedEquipmentArtwork);
                    assert.ok(expected.every(value => value.startsWith('<svg')));
                    assert.deepEqual(graphics.map(item => item.svg).sort(), expected.sort());
                    assert.match(contents, /Fictional Switch&#10;2U/);
                    assert.ok(graphics.every(item => /^node-\d+$/.test(item.parent)));
                } else {
                    assert.match(contents, /Port 7/);
                }
            }
        }
        await page.evaluate(() => {
            const inventory = {devices:[
                {id:'one', name:'Rack Server At One Unit', graphic:{type:'Server - Physical',mountType:'Rack Mounted',rackUHeight:1}},
                {id:'four', name:'Rack Server At Four Units', graphic:{type:'Server - Physical',mountType:'Rack Mounted',rackUHeight:4}},
                {id:'hidden', name:'Rack Server With Height Withheld', graphic:{type:'Server - Physical',mountType:'Rack Mounted'}},
            ]};
            const graph = {dependencies:[
                {id:'first', sourceDeviceId:'one', targetDeviceId:'four'},
                {id:'second', sourceDeviceId:'four', targetDeviceId:'hidden'},
            ]};
            const projection = caffootTopologyModel.project(graph, inventory, {view:'dependencies'});
            const layout = caffootTopologyDiagram.layout(projection, 'dependencies', false);
            const diagram = caffootTopologyExports.projectDiagram(projection, layout);
            if (diagram.nodes.length !== 3) throw Error('The rack-height fixture must provide three visible nodes.');
            window.rackHeightExportBytes = async format => {
                let blob;
                const create = URL.createObjectURL;
                URL.createObjectURL = value => { blob = value; return create.call(URL, value); };
                try {
                    await caffootTopologyExports.downloadProjectedDiagram(format, projection, layout);
                    if (!blob) throw Error('The rack-height export did not reach the download handoff.');
                    return [...new Uint8Array(await blob.arrayBuffer())];
                } finally { URL.createObjectURL = create; }
            };
        });
        for (const format of ['drawio', 'pdf']) {
            const bytes = await page.evaluate(type => window.rackHeightExportBytes(type), format);
            const contents = Buffer.from(bytes).toString(format === 'pdf' ? 'latin1' : 'utf8');
            if (format === 'drawio') {
                const found = await page.evaluate(xml => {
                    const doc = new DOMParser().parseFromString(xml, 'application/xml');
                    return [...doc.querySelectorAll('mxCell[id$="-artwork"]')].map(node => [
                        doc.getElementById(node.getAttribute('parent')).getAttribute('value'),
                        Number(node.querySelector('mxGeometry').getAttribute('height')),
                        decodeURIComponent(node.getAttribute('style').split('data:image/svg+xml,')[1].slice(0,-1)),
                    ]);
                }, contents);
                const byName = name => found.find(item => item[0].includes(name));
                assert.ok(byName('Four Units')[0].endsWith('4U'));
                assert.ok(byName('One Unit')[0].endsWith('1U'));
                assert.ok(!byName('Height Withheld')[0].includes('\n'));
                assert.deepEqual([byName('One Unit')[1],byName('Four Units')[1],byName('Height Withheld')[1]], [48,72,48]);
                assert.notEqual(byName('Four Units')[2], byName('One Unit')[2]);
                assert.equal(byName('One Unit')[2], byName('Height Withheld')[2]);
            } else {
                assert.match(contents, /\(1U\)/);
                assert.match(contents, /\(4U\)/);
                const ratios = [...contents.matchAll(/\/Subtype \/Image \/Width (\d+) \/Height (\d+)/g)]
                    .map(match => Number(match[2]) / Number(match[1])).sort((a,b)=>a-b);
                assert.equal(ratios.length, 2, 'The 4U image must not reuse the unscaled cached raster.');
                assert.ok(Math.abs(ratios[1] / ratios[0] - 1.5) < 0.05);
            }
        }
        assert.equal(browser.contexts()[0].pages().length, 1);
        console.log('Five direct downloads used one filtered authorised projection, preserving Unicode and checked geometry.');
    } finally {
        await browser.close();
    }
}
checkProjectedExports().catch(error => { console.error(error); process.exitCode = 1; });
