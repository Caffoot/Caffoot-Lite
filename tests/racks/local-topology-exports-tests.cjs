// Exercise real local downloads without inventing an application screen.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');

async function verifyLocalTopologyExports() {
    const browser = await chromium.launch({headless:true,
        ...(process.env.CAFFOOT_CHROMIUM_PATH ? {executablePath:process.env.CAFFOOT_CHROMIUM_PATH} : {}),
        args:['--no-sandbox']});
    try {
        const context = await browser.newContext({acceptDownloads:true});
        const page = await context.newPage();
        const pageErrors = [], requests = [];
        page.on('pageerror', error => pageErrors.push(error.message));
        page.on('request', request => {
            if (/^https?:/.test(request.url())) requests.push(request.url());
        });
        await page.setContent('<button id="download" type="button">Download</button>');
        await page.addScriptTag({path:path.resolve(__dirname, '../../interface/topology-exports.js')});
        await page.evaluate(() => {
            window.unexpectedPrintCalls = 0;
            window.print = () => { window.unexpectedPrintCalls += 1; };
            window.open = () => { throw new Error('Export must not open a second tab.'); };
        });
        const diagram = {
            title:'Network Topology',
            nodes:[
                {id:'r-1',label:'Router (A)&<1>',x:10,y:20,width:160,height:48},
                {id:'s-2',label:'Łódź – Αθήνα – Café',x:260,y:120,width:220,height:48},
                {id:'d-3',label:'Remote Switch',x:1100,y:610,width:130,height:48}
            ],
            edges:[
                {source:'r-1',target:'s-2',label:'Port 1 to Port 8',directed:true},
                {source:'s-2',target:'d-3',label:'Known Connection'},
                {source:'s-2',target:'not-in-authorised-projection',label:'Restricted Sentinel'}
            ]
        };
        const list = {
            title:'Power Connection List',
            columns:['Location', 'Source', 'Destination'],
            rows:[
                [' Étage 2', 'Łódź – Αθήνα – Café', 'Outlet Not Recorded'],
                ['Site "A", Room 6','\t=EXAMPLE()', 'Stored detail\nSecond line'],
                ...Array.from({length:24}, (_, index) => ['Training Room', 'Source ' + (index + 1), 'Device ' + (index + 1)])
            ]
        };
        const rack = {pages:['Front', 'Rear'].map((face, index) => ({
            width:612, height:792, items:[
                {kind:'text', x:36, y:42, size:17, text:'Rack A — ' + face},
                {kind:'rect', x:36, y:90, width:540, height:550, fill:'#ffffff'},
                {kind:'line', x:36, y:126, x2:576, y2:126},
                {kind:'text', x:50, y:114, text:index === 0 ? 'Café Server U04' : 'Vertical PDU – outlet 2'}
            ]
        }))};
        async function capture(method, args, name) {
            await page.evaluate(({method, args}) => {
                document.querySelector('#download').onclick = () => window.caffootTopologyExports[method](...args);
            }, {method, args});
            const downloadReady = page.waitForEvent('download');
            await page.getByRole('button', {name:'Download'}).click();
            const download = await downloadReady;
            assert.equal(download.suggestedFilename(), name);
            assert.equal(await download.failure(), null);
            const artefact = await download.path();
            if (process.env.CAFFOOT_EXPORT_TEST_OUTPUT) await fs.copyFile(artefact,
                path.join(process.env.CAFFOOT_EXPORT_TEST_OUTPUT, name));
            return fs.readFile(artefact);
        }
        const drawio = await capture('downloadDiagram', ['drawio', diagram], 'caffoot-topology.drawio');
        const xml = await page.evaluate(source => {
            const doc = new DOMParser().parseFromString(source, 'application/xml');
            const vertices = [...doc.querySelectorAll('[vertex="1"]')];
            const links = [...doc.querySelectorAll('[edge="1"]')];
            return {error:!!doc.querySelector('parsererror'),
                vertices:vertices.map(node => [node.getAttribute('id'), node.getAttribute('value')]),
                links:links.map(node => ['source','target','value','style'].map(key => node.getAttribute(key)))};
        }, drawio.toString('utf8'));
        assert.equal(xml.error, false);
        assert.deepEqual(xml.vertices.map(([, name]) => name), diagram.nodes.map(node => node.label));
        assert.equal(xml.links.length, 2);
        assert.deepEqual(xml.links[0], [xml.vertices[0][0], xml.vertices[1][0], diagram.edges[0].label, 'html=0;endArrow=classic;']);
        assert.doesNotMatch(drawio.toString('utf8'), /Restricted Sentinel|foreignObject/i);

        const report = await capture('downloadConnectionList', ['csv', list], 'caffoot-connections.csv');
        assert.match(report.toString('utf8'), /^\ufeff"Location","Source","Destination"\r\n/);
        assert.match(report.toString('utf8'), /"Site ""A"", Room 6","'\t=EXAMPLE\(\)","Stored detail\nSecond line"/);
        const plain = await capture('downloadConnectionList', ['txt', list], 'caffoot-connections.txt');
        assert.match(plain.toString('utf8'), /Destination: Outlet Not Recorded/);
        assert.match(plain.toString('utf8'), /Source: \t=EXAMPLE\(\)/);

        const topologyPdf = await capture('downloadDiagram', ['pdf', diagram], 'caffoot-topology.pdf');
        const rackPdf = await capture('downloadPdfPages', [rack], 'caffoot-rack.pdf');
        const listPdf = await capture('downloadConnectionList', ['pdf', list], 'caffoot-connections.pdf');
        for (const pdf of [topologyPdf, rackPdf, listPdf]) {
            const raw = pdf.toString('latin1');
            assert.match(raw, /^%PDF-1\.4/);
            assert.match(raw, /\/ActualText <feff[0-9a-f]+>/);
            assert.match(raw, /\/Filter \/DCTDecode/);
            assert.match(raw, /%%EOF\n$/);
        }
        assert.match(topologyPdf.toString('latin1'), /\/Count [2-9]/);
        assert.match(rackPdf.toString('latin1'), /\/Count 2/);
        assert.match(listPdf.toString('latin1'), /\/Count [2-9]/);
        assert.equal(context.pages().length, 1);
        assert.equal(await page.evaluate(() => window.unexpectedPrintCalls), 0);
        assert.deepEqual(pageErrors, []);
        assert.deepEqual(requests, []);
        console.log('Local export adapter: six real Chromium downloads passed, no print dialogue, extra tab or external request.');
    } finally {
        await browser.close();
    }
}

verifyLocalTopologyExports().catch(error => { console.error(error); process.exitCode = 1; });
