// Exercise the actual renderer with documented edges and filtered read-only fixtures.
const assert = require('node:assert/strict');
const path = require('node:path');
const browsers = require('playwright');

async function checkTopologyDiagram() {
    const engine = process.env.CAFFOOT_BROWSER_ENGINE || 'chromium';
    assert.ok(['chromium','firefox','webkit'].includes(engine));
    const browser = await browsers[engine].launch(engine === 'chromium' ? {args:['--no-sandbox']} : {});
    try {
        const page = await browser.newPage({viewport:{width:1440,height:900}});
        await page.setContent('<!doctype html><html lang="en"><main id="test-root"></main></html>');
        await page.addStyleTag({path:path.resolve('interface/styles/shared.css')});
        await page.addStyleTag({path:path.resolve('interface/styles/themes.css')});
        await page.addStyleTag({path:path.resolve('interface/styles/topology-diagram.css')});
        await page.addScriptTag({path:path.resolve('interface/topology-model.js')});
        await page.addScriptTag({path:path.resolve('interface/topology-diagram.js')});
        const result = await page.evaluate(() => {
            const equipment = {devices:[
                {id:'switch',name:'Fictional Switch',location:'Test Office'},
                {id:'server',name:'Fictional Server',location:'Test Office'},
                {id:'camera',name:'Fictional Camera',location:'Test Office'}
            ], vlans:[
                {id:'ten',name:'Servers',vlanId:10},
                {id:'twenty',name:'CCTV',vlanId:20}
            ], subnets:[{id:'standalone',name:'Fictional Standalone Subnet',cidr:'192.0.2.0/24'}]};
            const graph = {
                endpoints:[
                    {id:'port1',kind:'group',deviceId:'switch',number:1},
                    {id:'port3',kind:'group',deviceId:'switch',number:3},
                    {id:'port4',kind:'group',deviceId:'switch',number:4},
                    {id:'port5',kind:'group',deviceId:'switch',number:5},
                    {id:'server-port',kind:'group',deviceId:'server',number:1},
                    {id:'camera-port',kind:'group',deviceId:'camera',number:1}
                ],
                cables:[{id:'wire3',endpointA:'port3',endpointB:'server-port'},{id:'wire4',endpointA:'port4',endpointB:'camera-port'}],
                vlanMemberships:{
                    port1:{taggedState:'selected',taggedVlanIds:['ten','twenty'],untaggedState:'not-a-member'},
                    port3:{taggedState:'not-a-member',untaggedState:'selected',untaggedVlanId:'ten'},
                    port4:{taggedState:'not-a-member',untaggedState:'selected',untaggedVlanId:'twenty'}
                }
            };
            const projection = caffootTopologyModel.project(graph,equipment,{view:'network',detail:true});
            window.events = [];
            window.renderer = caffootTopologyDiagram.mount(document.querySelector('#test-root'),{
                projection, view:'network', detail:true,
                onOpenDevice:id=>window.events.push(['open',id])
            });
            return renderer.geometry();
        });
        assert.deepEqual(result.edges.map(edge=>edge.id).sort(), ['cable:wire3','cable:wire4']);
        assert.deepEqual(result.groups.map(group=>[group.vlanId,group.memberIds.sort()]), [
            ['vlan:ten',['port:port1','port:port3']],['vlan:twenty',['port:port1','port:port4']]
        ]);
        assert.ok(result.groups.every(group => group.details.every(line => !line.includes('Fictional Server') &&
            !line.includes('Fictional Camera'))), 'A cable peer is never implicitly a VLAN member');
        assert.deepEqual(result.groups.map(group => group.anchor), ['port:port3', 'port:port4']);
        for (const group of result.groups) {
            const member = result.nodes.find(node => node.id === group.anchor);
            assert.equal(group.y, member.y);
            assert.ok(group.x > member.x + member.width, 'VLAN context sits beside a recorded port');
            for (const node of result.nodes)
                assert.ok(group.x + group.width <= node.x || node.x + node.width <= group.x ||
                    group.y + group.height <= node.y || node.y + node.height <= group.y,
                'A logical caption cannot cover any equipment card');
        }
        assert.ok(result.nodes.every(node=>node.width>=44&&node.height>=44&&Number.isFinite(node.x+node.y)));
        assert.ok(result.nodes.some(node=>node.id==='subnet:standalone'&&node.label.includes('192.0.2.0/24')));
        const standalone = page.locator('.topology-diagram-node.is-logical').filter({hasText:'Fictional Standalone Subnet'});
        assert.match(await standalone.innerText(), /Fictional Standalone Subnet · 192\.0\.2\.0\/24\s+Logical Network/);
        assert.equal(await page.getByRole('button', {name:/^Trace/}).count(),0);
        assert.equal(await page.locator('.topology-diagram-edge').count(),2);
        assert.equal(await page.getByText('Documented path ends here in this view.', {exact:true}).count(),4);
        const openControl = page.getByRole('button', {name:'Open Fictional Switch · Port 3'});
        assert.match(await openControl.getAttribute('class'), /\btopology-diagram-node\b/);
        assert.equal(await openControl.locator('button').count(),0);
        assert.equal(await page.getByRole('button',{name:'View Device',exact:true}).count(),0);
        assert.ok((await openControl.boundingBox()).height >= 44);
        const table = page.getByRole('table', {name:'Documented Port Membership'});
        assert.match(await table.getByRole('row', {name:/Switch · Port 1/}).innerText(), /Not A Member\s+VLAN 10.*VLAN 20/s);
        assert.match(await table.getByRole('row', {name:/Switch · Port 5/}).innerText(), /Not Recorded\s+Not Recorded/);
        await openControl.focus();
        await page.keyboard.press('Enter');
        await page.getByRole('button',{name:'Open Fictional Server · Port 1'}).focus();
        await page.keyboard.press('Space');
        assert.deepEqual(await page.evaluate(()=>window.events), [['open','switch'],['open','server']]);
        await page.getByRole('button',{name:'Zoom In'}).click();
        assert.equal(await page.locator('.topology-zoom-value').innerText(),'115%');
        await page.getByRole('button',{name:'Fit Diagram'}).click();
        await page.setViewportSize({width:320,height:844});
        const viewport = page.getByRole('region',{name:'Network Topology Diagram'});
        await page.getByRole('button',{name:'Fit Diagram'}).click();
        assert.ok(await viewport.evaluate(node => node.scrollWidth<=node.clientWidth&&node.scrollHeight<=node.clientHeight),
            'Fit displays all geometry within the diagram viewport');
        await page.getByRole('button',{name:'Zoom In'}).click();
        await viewport.focus();
        const before = await viewport.evaluate(node => node.scrollLeft);
        await page.keyboard.press('ArrowRight');
        assert.ok(await viewport.evaluate(node => node.scrollLeft) > before, 'Arrow key pans inside the focused diagram');
        for (const width of [320,390,1440]) {
            await page.setViewportSize({width,height:844});
            for (const dark of [false,true]) {
                await page.evaluate(value=>document.documentElement.classList.toggle('dark',value),dark);
                const facts = await page.evaluate(() => {
                    const viewport = document.querySelector('.topology-diagram-viewport');
                    const control = document.querySelector('.topology-diagram-zoom button');
                    return {pageFits:document.documentElement.scrollWidth<=innerWidth,
                        viewportFits:viewport.getBoundingClientRect().right<=innerWidth,
                        touch:control.getBoundingClientRect().height,
                        logicalStyle:getComputedStyle(document.querySelector('.topology-diagram-vlan')).borderTopStyle};
                });
                assert.ok(facts.pageFits&&facts.viewportFits&&facts.touch>=44,JSON.stringify({width,dark,facts}));
                assert.equal(facts.logicalStyle,'dashed');
            }
        }
        const simple = await page.evaluate(() => {
            renderer.destroy();
            const host = document.querySelector('#test-root');
            const nodes = [{id:'one',kind:'outlet',label:'Fictional PDU · Outlet 2'},
                {id:'two',kind:'input',label:'Fictional Server · Input 1'}];
            const power = caffootTopologyDiagram.mount(host,{view:'power',detail:true,projection:{
                title:'Power Topology',nodes,edges:[{id:'power:1',source:'one',target:'two',directed:true,label:'Power Connection'}]}});
            const powerEdges = power.geometry().edges;
            const markers = host.querySelectorAll('.topology-diagram-edge[marker-end]').length;
            const powerLabels = power.geometry().nodes.map(node=>node.label);
            power.destroy();
            const dependencies = caffootTopologyDiagram.mount(host,{view:'dependencies',projection:{
                title:'Dependencies Topology',nodes,edges:[
                    {id:'dep:1',source:'one',target:'two',directed:true,label:'Storage'},
                    {id:'dep:2',source:'two',target:'one',directed:true,label:'Network Infrastructure'}
                ]
            }});
            return {powerEdges,markers,powerLabels,dependencies:dependencies.geometry().edges,
                dependencyMarkers:host.querySelectorAll('.topology-diagram-edge[marker-end]').length,
                manualControls:[...host.querySelectorAll('button')].some(button => button.textContent.includes('Trace'))};
        });
        assert.equal(simple.powerEdges[0].directed,true);
        assert.deepEqual(simple.powerLabels,['Fictional PDU · Outlet 2','Fictional Server · Input 1']);
        assert.equal(simple.markers,1);
        assert.deepEqual(simple.dependencies.map(edge=>[edge.source,edge.target]),[['one','two'],['two','one']]);
        assert.equal(simple.dependencyMarkers,2);
        assert.equal(simple.manualControls,false);
        const logical = await page.evaluate(() => {
            const projection = caffootTopologyModel.project({},{
                subnets:[{id:'logical',name:'Fictional Logical Subnet',cidr:'198.51.100.0/24'}],
                vlans:[{id:'forty',name:'Fictional VLAN',vlanId:40}],subnetVlanAssociations:{logical:'forty'}
            },{view:'network',detail:false});
            return caffootTopologyDiagram.mount(document.querySelector('#test-root'),{projection}).geometry();
        });
        assert.deepEqual(logical.nodes.map(node=>node.id).sort(),['subnet:logical','vlan:forty']);
        assert.deepEqual(logical.edges.map(edge=>[edge.id,edge.logical]),[['subnet-vlan:logical:forty',true]]);
        assert.equal(await page.locator('.topology-diagram-node.is-logical').count(),2);
        assert.equal(await page.locator('.topology-diagram-edge:not(.is-logical)').count(),0);
        assert.equal(await page.getByRole('button',{name:/^Open /}).count(),0);
        const wireless = await page.evaluate(() => {
            const inventory = {devices:[
                {id:'laptop',name:'Fictional Laptop',wireless:true},
                {id:'switch',name:'Fictional Switch'},
                {id:'tablet',name:'Fictional Tablet',wireless:true}
            ]};
            const graph = {endpoints:[
                {id:'first',kind:'interface',interface:'Wired',deviceId:'laptop'},
                {id:'second',kind:'physical',position:4,deviceId:'switch'}
            ], cables:[{id:'wired',endpointA:'first',endpointB:'second'}]};
            const projection = caffootTopologyModel.project(graph, inventory);
            return caffootTopologyDiagram.mount(document.querySelector('#test-root'),{projection}).geometry();
        });
        assert.deepEqual(wireless.edges.map(edge => edge.id).sort(), ['cable:wired','wireless:laptop','wireless:tablet']);
        assert.equal(await page.locator('.topology-diagram-node').filter({hasText:'Wireless'}).locator('svg polyline').count(), 4);
        assert.equal(await page.locator('.topology-diagram-edge.is-wireless').count(), 2);
        assert.equal(await page.locator('.topology-diagram-edge:not(.is-wireless)').count(), 1);
        assert.match(await page.locator('.topology-diagram-legend').innerText(), /dashed line: Documented Wireless/);
        for (const dark of [false,true]) {
            await page.evaluate(value => document.documentElement.classList.toggle('dark',value), dark);
            assert.equal(await page.locator('.topology-diagram-edge.is-wireless').first().evaluate(
                node => getComputedStyle(node).strokeDasharray), '3px, 5px');
        }
    } finally {
        await browser.close();
    }
}

checkTopologyDiagram().then(() => console.log('Approved Topology diagram: physical paths, logical groups, export geometry and accessible controls passed.'))
    .catch(error => {console.error(error);process.exitCode=1;});
