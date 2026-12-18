'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

const source = readFileSync(require.resolve('../../interface/topology-model.js'), 'utf8');
const sandbox = {window:{}};
runInNewContext(source, sandbox);
runInNewContext(readFileSync(require.resolve('../../interface/topology-connection-list.js'), 'utf8'), sandbox);
const project = (graph, inventory, options) => JSON.parse(JSON.stringify(
    sandbox.window.caffootTopologyModel.project(graph, inventory, options)));

const inventory = {
    devices:[
        {id:'router', name:'Willow Router', location:'Workshop'},
        {id:'switch', name:'Birch Switch', location:'Office'},
        {id:'vm', name:'Alder Test VM'},
        {id:'server', name:'Alder Server'},
        {id:'camera', name:'Birch Camera', location:'Office'},
        {id:'ups', name:'Workshop UPS', location:'Workshop'}
    ],
    racks:[{id:'rack', name:'Willow Rack', location:'Workshop'}],
    accessories:[{id:'pdu', name:'Vertical PDU', rackId:'rack'}],
    subnets:[
        {id:'block', kind:'container', name:'Lab Networks', cidr:'192.0.2.0/24'},
        {id:'subnet', kind:'network', name:'Workshop LAN', cidr:'192.0.2.0/26', parentId:'block', vlan:20},
        {id:'other', kind:'network', name:'Other LAN', cidr:'198.51.100.0/24', vlan:'20'}
    ],
    vlans:[
        {id:'workshop-vlan', vlanId:20, name:'Workshop', parentId:'block'},
        {id:'other-vlan', vlanId:20, name:'Separate Workshop', parentId:null}
    ],
    subnetVlanAssociations:{subnet:'workshop-vlan', other:'other-vlan'},
    addresses:[{deviceId:'router', endpointId:'port-1', subnetId:'subnet', address:'192.0.2.9'}]
};

const graph = {
    endpoints:[
        {id:'port-1', kind:'group', deviceId:'router', equipment:'Willow Router', position:1, number:25, interface:'SFP+'},
        {id:'port-2', kind:'interface', deviceId:'switch', equipment:'Birch Switch', interface:'Uplink'},
        {id:'port-3', kind:'group', deviceId:'switch', equipment:'Birch Switch', position:2, number:2},
        {id:'port-4', kind:'group', deviceId:'switch', equipment:'Birch Switch', position:3, number:3}
    ],
    cables:[{id:'cable', endpointA:'port-1', endpointB:'port-2'}],
    injectorPairs:[],
    vlanMemberships:{
        'port-1':{untaggedState:'not-recorded', taggedState:'selected', taggedVlanIds:['workshop-vlan']},
        'port-3':{untaggedState:'not-recorded', taggedState:'not-a-member', taggedVlanIds:[]}
    },
    locations:[{id:'workshop', name:'Workshop'}, {id:'private', name:'Unrepresented Location'}],
    sockets:[{id:'wall-p1', kind:'power', locationId:'workshop', location:'Workshop', reference:'A1'}],
    powerConnections:[
        {id:'feed', inputAccessoryId:'pdu', inputNumber:null, sourceDeviceId:'ups', outletNumber:2},
        {id:'backup', inputDeviceId:'ups', inputNumber:null, sourceSocketId:'wall-p1', outletNumber:null},
        {id:'wall', inputDeviceId:'server', inputNumber:1, sourceLocationId:'workshop', outletNumber:null}
    ],
    poeEdges:[['switch','camera']],
    dependencies:[
        {id:'vm-host:vm', sourceDeviceId:'vm', targetDeviceId:'server', vmHosting:true, notes:'Do not export this note'},
        {id:'dependency', sourceDeviceId:'router', targetDeviceId:'switch', dependencyType:'Connectivity'}
    ]
};

test('projects one saved network graph, preserves port states and never merges same-number VLANs', () => {
    const network = project(graph, inventory, {view:'network', detail:true});
    assert.deepEqual(network.edges.map(row => row.label).sort(), [
        'Physical Connection', 'Recorded Address', 'Subnet VLAN', 'Subnet VLAN', 'Tagged VLAN'
    ]);
    assert.ok(network.rows.some(row => row.includes('Port 25 · SFP+')));
    assert.ok(network.rows.some(row => row.includes('192.0.2.9 · Port 25 · SFP+')));
    assert.equal(network.nodes.find(row => row.id === 'port:port-3').membership.tagged, 'Not A Member');
    assert.equal(network.nodes.find(row => row.id === 'port:port-4').membership.tagged, 'Not Recorded');
    assert.equal(network.nodes.find(row => row.id === 'port:port-1').membership.untagged, 'Not Recorded');

    const filtered = project(graph, inventory, {view:'network', detail:true, network:'block', vlan:'workshop-vlan'});
    assert.deepEqual(filtered.edges.map(row => row.label).sort(), ['Physical Connection', 'Recorded Address', 'Subnet VLAN', 'Tagged VLAN']);
    assert.ok(filtered.nodes.some(row => row.id === 'vlan:workshop-vlan'));
    assert.ok(filtered.nodes.every(row => row.id !== 'vlan:other-vlan'));
    const other = project(graph, inventory, {view:'network', vlan:'other-vlan'});
    assert.deepEqual(other.edges.map(row => row.label), ['Subnet VLAN']);
    assert.ok(other.nodes.every(row => row.id !== 'device:router'));
    assert.equal(project(graph, inventory, {view:'network', location:'Unrepresented Location'}).edges.length, 0);
});

test('uses one durable physical endpoint for saved cables and VLAN membership in overview and detail', () => {
    const mixed = structuredClone(graph);
    const [physical] = mixed.endpoints;
    Object.assign(physical, {kind:'physical', position:25, physicalPosition:25});
    for (const detail of [false, true]) {
        const result = project(mixed, inventory, {view:'network', detail});
        assert.ok(result.edges.some(edge => edge.id === 'cable:cable'));
        assert.ok(result.edges.some(edge => edge.id === 'membership:port-1:workshop-vlan'));
        assert.equal(result.connectionList.rows.length, 1);
        assert.match(result.connectionList.rows[0][1], /Port 25 · SFP\+/);
        assert.ok(result.nodes.some(node => node.id === (detail ? 'port:port-1' : 'device:router')));
    }
    const filtered = project(mixed, inventory, {view:'network', detail:true, vlan:'workshop-vlan'});
    assert.equal(filtered.edges.find(edge => edge.id === 'cable:cable').source, 'port:port-1');
    assert.equal(filtered.nodes.find(node => node.id === 'port:port-1').contextLabel, '192.0.2.9 · Port 25 · SFP+');
    Object.assign(physical, {kind:'group', groupId:'different-group', position:1, number:1});
    const mapped = project(mixed, inventory, {view:'network', detail:true});
    assert.equal(mapped.nodes.find(node => node.id === 'port:port-1').contextLabel, '192.0.2.9 · Port 25 · SFP+');
    assert.equal(mapped.connectionList.rows[0][1], 'Willow Router / Port 25 · SFP+');
    delete physical.physicalPosition;
    delete physical.number;
    const unmapped = project(mixed, inventory, {view:'network', detail:true});
    assert.equal(unmapped.nodes.find(node => node.id === 'port:port-1').contextLabel, '192.0.2.9 · SFP+');
    assert.ok(unmapped.edges.some(edge => edge.id === 'cable:cable'));
});

test('documented wireless is separate from a mixed device’s cable, IP and VLAN evidence', () => {
    const saved = structuredClone(inventory);
    saved.devices.find(device => device.id === 'router').wireless = true;
    saved.devices.find(device => device.id === 'camera').wireless = true;
    for (const detail of [false, true]) {
        const result = project(graph, saved, {view:'network', detail});
        assert.ok(result.edges.some(edge => edge.id === 'cable:cable'));
        const annotations = result.edges.filter(edge => edge.id.startsWith('wireless:'));
        assert.deepEqual(annotations.map(({source, target, label}) => [source, target, label]), [
            ['device:camera', 'annotation:wireless', 'Wireless'],
            ['device:router', 'annotation:wireless', 'Wireless']
        ]);
        const symbol = result.nodes.find(node => node.id === 'annotation:wireless');
        assert.equal(symbol.kind, 'wireless');
        assert.equal(symbol.deviceId, undefined);
        assert.equal(result.connectionList.rows.length, 3);
        assert.ok(result.connectionList.rows.some(row => row.slice(1).join(' / ') ===
            'Willow Router / Wireless / Not Recorded'));
    }
    const location = project(graph, saved, {view:'network', location:'Workshop'});
    assert.deepEqual(location.edges.filter(edge => edge.id.startsWith('wireless:')).map(edge => edge.id), ['wireless:router']);
    for (const filters of [{network:'block'}, {vlan:'workshop-vlan'}, {view:'power'}]) {
        const result = project(graph, saved, filters);
        assert.ok(!result.nodes.some(node => node.kind === 'wireless'));
    }
    const noDevices = project(graph, {...saved, devices:[]}, {view:'network'});
    assert.ok(!noDevices.nodes.some(node => node.kind === 'wireless'));
    const restricted = project(graph, {...saved, devices:saved.devices.filter(device => device.id !== 'router')});
    assert.ok(!restricted.edges.some(edge => edge.id === 'wireless:router' || edge.id === 'cable:cable'));
});

test('dependency and power lists use the same visible edges, including only documented PoE and VM hosting', () => {
    const power = project(graph, inventory, {view:'power', detail:true});
    assert.equal(power.rows.length, power.edges.length);
    assert.ok(power.nodes.some(row => row.id === 'device:ups:outlet:2'));
    assert.ok(power.nodes.some(row => row.id === 'device:server:input:1'));
    assert.ok(power.edges.some(row => row.label === 'PoE' && row.source === 'device:switch' && row.target === 'device:camera'));
    assert.ok(power.rows.some(row => row.includes('Not Recorded')));
    assert.equal(power.nodes.filter(row => row.kind === 'socket').length, 1);
    assert.equal(power.nodes.filter(row => row.kind === 'wall').length, 1);
    assert.equal(project({...graph, poeEdges:[]}, inventory, {view:'power'}).edges.some(row => row.label === 'PoE'), false);

    const deps = project(graph, inventory, {view:'dependencies'});
    assert.equal(deps.rows.length, deps.edges.length);
    assert.ok(deps.edges.some(row => row.directed && row.source === 'device:vm' && row.target === 'device:server' && row.label === 'VM Hosting'));
    assert.doesNotMatch(JSON.stringify(deps), /Do not export this note|Unrepresented Location/);
});

test('suppresses missing counterpart data and unrecognised memberships without guessing', () => {
    const restricted = {...inventory, vlans:undefined, devices:[inventory.devices[0]], racks:[], accessories:[],
        subnets:[], addresses:[]};
    const limited = {...graph, endpoints:[graph.endpoints[0]], locations:[], sockets:[]};
    const network = project(limited, restricted, {view:'network', detail:true});
    assert.equal(network.edges.length, 0);
    assert.deepEqual(network.filters.vlans, []);
    assert.equal(network.nodes.length, 1);
    assert.equal(Object.hasOwn(network.nodes[0], 'membership'), false);
    assert.doesNotMatch(JSON.stringify(network), /Birch|Separate Workshop|Unrepresented Location/);
    assert.deepEqual(project(limited, restricted, {view:'dependencies'}).nodes, []);
    assert.deepEqual(project(limited, restricted, {view:'power'}).nodes, []);
});

test('deterministic across source order; supplied view and filter do not mutate source data', () => {
    const before = JSON.stringify({graph, inventory});
    const options = {view:'network', detail:true};
    const reorder = input => Object.fromEntries(Object.entries(input).map(([key, value]) =>
        [key, Array.isArray(value) ? [...value].reverse() : value]));
    assert.deepEqual(project(graph, inventory, options), project(reorder(graph), reorder(inventory), options));
    assert.equal(JSON.stringify({graph, inventory}), before);
    assert.throws(() => project(graph, inventory, {view:'constructor'}), /Choose a Topology view/);
});

test('does not assign a historical unscoped VLAN or ambiguously matched scope', () => {
    const snapshot = {...inventory, vlans:[{id:'old', vlanId:20, name:'Historical VLAN'},
        {id:'same-one', vlanId:20, name:'Ambiguous One', parentId:'block'},
        {id:'same-two', vlanId:20, name:'Ambiguous Two', parentId:'block'}]};
    const result = project({...graph, vlanMemberships:{}}, snapshot, {view:'network'});
    assert.ok(result.edges.every(row => row.label !== 'Subnet VLAN'));
    assert.deepEqual(result.filters.vlans, []);
});

test('does not infer an unrecorded association or reuse stale unauthorised endpoint labels', () => {
    const unrecorded = project(graph, {...inventory, subnetVlanAssociations:{}}, {view:'network', detail:true});
    assert.equal(unrecorded.edges.some(row => row.label === 'Subnet VLAN'), false);
    const stale = project(graph, {...inventory, devices:[inventory.devices[0]]}, {view:'network', detail:true});
    assert.doesNotMatch(JSON.stringify(stale), /Birch Switch/);
    assert.equal(stale.edges.some(row => row.label === 'Physical Connection'), false);
});

test('automatically draws the recorded patch pass-through and labels physical path limits', () => {
    const projectedGraph = {...graph, endpoints:[
        ...graph.endpoints,
        {id:'patch',kind:'patch',accessoryId:'panel',position:1},
        {id:'server-port',kind:'interface',deviceId:'server',interface:'Internet'},
        {id:'other-switch-port',kind:'group',deviceId:'switch',number:4}
    ], cables:[
        {id:'start',endpointA:'port-1',endpointB:'patch'},
        {id:'passive',endpointA:'patch',endpointB:'port-2'},
        {id:'unrelated',endpointA:'other-switch-port',endpointB:'server-port'}
    ]};
    const scoped = {...inventory, accessories:[{id:'panel',name:'Office Panel'}]};
    const view = project(projectedGraph, scoped, {view:'network',detail:true});
    const edgesAt = id => view.edges.filter(row => row.id.startsWith('cable:') &&
        [row.source,row.target].includes('port:' + id)).map(row => row.id).sort();
    assert.deepEqual(edgesAt('patch'), ['cable:passive','cable:start']);
    assert.deepEqual(edgesAt('port-2'), ['cable:passive']);
    assert.ok(view.edges.every(row => ![row.source,row.target].includes('port:port-2') ||
        ![row.source,row.target].includes('port:other-switch-port')));
    const limit = id => view.nodes.find(row => row.id === 'port:' + id).pathLimit;
    assert.equal(limit('patch'), undefined);
    assert.match(limit('port-2'), /ends here/);
    assert.match(limit('port-4'), /No documented connection/);
});

test('filters documented injector channels and subnet memberships without exposing other endpoints', () => {
    const connected = {...graph, endpoints:[...graph.endpoints,
        {id:'in', kind:'injector-in', deviceId:'injector', position:1},
        {id:'out', kind:'injector-out', deviceId:'injector', position:1},
        {id:'consumer', kind:'interface', deviceId:'camera', interface:'Camera Input'}
    ], cables:[{id:'in',endpointA:'port-1', endpointB:'in'},
        {id:'out',endpointA:'out', endpointB:'consumer'}],
    injectorPairs:[['in','out']],
    poePaths:[['injector','camera','out','consumer']]};
    const fixtures = {...inventory, devices:[...inventory.devices,{id:'injector',name:'Fictional Injector'}],
        addresses:[...inventory.addresses,{deviceId:'camera',endpointId:'consumer',subnetId:'subnet',address:'192.0.2.11'}]};
    const filter = {view:'network', detail:true, network:'subnet'};
    const result = project(connected, fixtures, filter);
    assert.deepEqual(result.edges.filter(edge => /^(cable|pair):/.test(edge.id)).map(edge => edge.id).sort(),
        ['cable:in','cable:out','pair:in:out']);
    assert.ok(result.edges.some(edge => edge.id === 'membership:port-1:workshop-vlan'));
    assert.ok(result.connectionList.rows.some(row => row.at(-1) === 'Willow Router / Port 25 · SFP+: Tagged: 20'));
    assert.equal(result.nodes.find(node => node.id === 'port:out').pathLimit,undefined);

    const hidden = {...fixtures, devices:fixtures.devices.filter(device => device.id !== 'camera')};
    const limited = project(connected, hidden, filter);
    assert.equal(limited.edges.some(edge => /^(cable:out|pair:)/.test(edge.id)),false);
    assert.doesNotMatch(JSON.stringify(limited), /Birch Camera|Camera Input/);
    assert.match(limited.nodes.find(node => node.id === 'port:in').pathLimit, /ends here/);

    const power = project(connected, fixtures, {view:'power', detail:true});
    assert.ok(power.connectionList.rows.some(row => row.slice(1).join('|') ===
        'Birch Camera / PoE|Fictional Injector|PoE Out 1'));
    const overview = project(connected, fixtures, {view:'power'});
    assert.deepEqual(overview.connectionList.rows,power.connectionList.rows);
});
