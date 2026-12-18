// Use one read-only projection for the diagram, connection list and their exports.
(() => {
    'use strict';

    const notRecorded = 'Not Recorded';
    const titles = Object.freeze({network:'Network', dependencies:'Dependencies', power:'Power'});
    const text = value => typeof value === 'string' ? value.trim() : '';
    const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
    const order = (a, b) => compare(a.label, b.label) || compare(a.id, b.id);
    const records = rows => Array.isArray(rows) ? rows.filter(row => row && typeof row === 'object') : [];
    const index = rows => new Map(records(rows).filter(row => text(row.id)).map(row => [row.id, row]));
    const endpointNumber = value => Number.isInteger(value) && value > 0 ? value : null;
    const membershipStates = Object.freeze({'not-recorded':notRecorded, 'not-a-member':'Not A Member', selected:'Selected'});

    function vlanNumber(value) {
        const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
        return Number.isInteger(number) && number >= 1 && number <= 4094 ? number : null;
    }

    function vlanLabel(row) {
        return [`VLAN ${vlanNumber(row.vlanId ?? row.number)}`, text(row.name)].filter(Boolean).join(' · ');
    }

    function topologyProject(graph = {}, inventory = {}, options = {}) {
        const {view = 'network', detail = false, location, network, vlan} = options;
        if (!Object.hasOwn(titles, view)) throw new TypeError('Choose a Topology view.');

        // All inventory collections must already be authorised for the current account.
        const devices = index(inventory.devices);
        const racks = index(inventory.racks);
        const accessories = index(inventory.accessories);
        const subnets = index(inventory.subnets);
        const vlans = index(inventory.vlans);
        const sockets = index(graph.sockets);
        const locations = index(graph.locations);
        const endpoints = index(graph.endpoints);
        const membershipById = graph.vlanMemberships ?? {};
        const connected = [];
        const standalone = [];
        const savedAddresses = records(inventory.addresses).filter(row => {
            const subnet = subnets.get(row.subnetId);
            return subnet && subnet.kind !== 'container' && text(row.address) && devices.has(row.deviceId) &&
                (!row.endpointId || endpoints.get(row.endpointId)?.deviceId === row.deviceId);
        });
        const networksByDevice = new Map();
        const networksByEndpoint = new Map();
        for (const row of savedAddresses) {
            const byIdentity = row.endpointId ? networksByEndpoint : networksByDevice;
            const key = row.endpointId || row.deviceId;
            const values = byIdentity.get(key) ?? [];
            values.push(row.subnetId, parentScope(subnets.get(row.subnetId)));
            byIdentity.set(key, values);
        }

        function place(...values) {
            return [...new Set(values.map(text).filter(Boolean))].sort(compare);
        }
        function equipmentNode(kind, id) {
            if (!text(id)) return null;
            const row = (kind === 'device' ? devices : accessories).get(id);
            const label = text(row?.name);
            if (!label) return null;
            const rack = racks.get(row?.rackId);
            return {id:`${kind}:${id}`, kind, label, locations:place(row?.location, rack?.location),
                ...(kind === 'device' ? {deviceId:id} : {})};
        }
        function socketNode(id, kind) {
            const row = sockets.get(id);
            if (row?.kind !== kind || !text(row.reference)) return null;
            return {id:`socket:${id}`, kind:'socket', label:text(row.reference),
                locations:place(row.location, locations.get(row.locationId)?.name)};
        }
        function endpointNode(endpoint) {
            if (!endpoint) return null;
            const {id, kind, deviceId, accessoryId, socketId, position} = endpoint;
            if (kind === 'socket') return socketNode(socketId, 'network');
            if (!['patch', 'group', 'interface', 'injector-in', 'injector-out'].includes(kind)) return null;
            const owner = equipmentNode(accessoryId ? 'accessory' : 'device', accessoryId || deviceId);
            if (!owner) return null;
            const number = endpointNumber(kind === 'group' ? endpoint.number : position);
            const interfaceName = text(endpoint.interface);
            const port = number ? `${kind === 'injector-in' ? 'Data In' :
                kind === 'injector-out' ? 'PoE Out' : 'Port'} ${number}` : '';
            const description = [port, interfaceName].filter(Boolean).join(' · ') || notRecorded;
            return detail
                ? {...owner, id:`port:${id}`, kind:'port', label:`${owner.label} · ${description}`, description}
                : {...owner, description};
        }
        function subnetNode(row) {
            const label = [text(row.name), text(row.cidr)].filter(Boolean).join(' · ');
            return label ? {id:`subnet:${row.id}`, kind:'subnet', label, locations:[]} : null;
        }
        function vlanNode(row) {
            if (vlanNumber(row?.vlanId ?? row?.number) === null) return null;
            return {id:`vlan:${row.id}`, kind:'vlan', label:vlanLabel(row), locations:[]};
        }
        function parentScope(subnet) {
            return subnets.get(subnet?.parentId)?.kind === 'container' ? subnet.parentId : null;
        }
        function associatedVlan(subnet) {
            const scope = parentScope(subnet);
            const links = inventory.subnetVlanAssociations ?? {};
            if ((subnet.parentId && !scope) || !Object.hasOwn(links, subnet.id)) return null;
            const recorded = vlans.get(links[subnet.id]);
            return recorded && (recorded.parentId ?? null) === scope && vlanNode(recorded) ? recorded : null;
        }
        function memberships(endpointId) {
            if (!Object.hasOwn(membershipById, endpointId)) return [];
            const row = membershipById[endpointId];
            if (!row || typeof row !== 'object') return [];
            const tagged = row.taggedState === 'selected' && Array.isArray(row.taggedVlanIds)
                ? row.taggedVlanIds.map(id => [id, 'Tagged VLAN']) : [];
            const untagged = row.untaggedState === 'selected' ? [[row.untaggedVlanId, 'Untagged VLAN']] : [];
            return [...untagged, ...tagged].filter(([id]) => vlanNode(vlans.get(id)));
        }
        function endpointContext(endpoint) {
            const vlanIds = memberships(endpoint.id).map(([id]) => id);
            return {
                vlanIds,
                networks:[...(networksByDevice.get(endpoint.deviceId) ?? []),
                    ...(networksByEndpoint.get(endpoint.id) ?? []), ...vlanIds.map(id => vlans.get(id).parentId)]
            };
        }
        function add(id, source, target, label, {directed = false, networks = [], vlanIds = []} = {}) {
            if (!text(id) || !source || !target) return;
            connected.push({id, source, target, label, directed,
                locations:place(...source.locations, ...target.locations),
                networks:[...new Set(networks.filter(id => subnets.has(id)))],
                vlans:[...new Set(vlanIds.filter(id => vlans.has(id)))]});
        }

        if (view === 'network') {
            for (const row of records(graph.cables)) {
                const first = endpoints.get(row.endpointA);
                const second = endpoints.get(row.endpointB);
                if (!text(row.id) || !first || !second || first.id === second.id) continue;
                const left = endpointContext(first), right = endpointContext(second);
                add(`cable:${row.id}`, endpointNode(first), endpointNode(second), 'Physical Connection',
                    {vlanIds:[...left.vlanIds, ...right.vlanIds], networks:[...left.networks, ...right.networks]});
            }
            // Injector pairs are explicit authorised endpoint relationships, not switch forwarding.
            for (const pair of Array.isArray(graph.injectorPairs) ? graph.injectorPairs : []) {
                if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]) continue;
                const first = endpoints.get(pair[0]), second = endpoints.get(pair[1]);
                if (first?.kind !== 'injector-in' || second?.kind !== 'injector-out' ||
                        !first.deviceId || first.deviceId !== second.deviceId) continue;
                if (detail) add(`pair:${first.id}:${second.id}`, endpointNode(first), endpointNode(second), 'PoE Injector Channel');
            }
            for (const endpoint of endpoints.values()) {
                const source = endpointNode(endpoint);
                const choices = Object.hasOwn(membershipById, endpoint.id) ? membershipById[endpoint.id] : null;
                if (detail && source && ['group', 'interface', 'patch'].includes(endpoint.kind))
                    standalone.push({node:{...source, ...(Array.isArray(inventory.vlans) ? {membership:{
                        tagged:membershipStates[choices?.taggedState] ?? notRecorded,
                        untagged:membershipStates[choices?.untaggedState] ?? notRecorded
                    }} : {})}, ...endpointContext(endpoint)});
                for (const [id, label] of memberships(endpoint.id)) {
                    const row = vlans.get(id);
                    add(`membership:${endpoint.id}:${id}`, source, vlanNode(row), label,
                        {vlanIds:[id], networks:[row.parentId]});
                }
            }
            // The input is the existing authorised address projection, not a scan or subnet guess.
            for (const row of savedAddresses) {
                const subnet = subnets.get(row.subnetId);
                const address = text(row.address);
                if (!address || !subnet || subnet.kind === 'container') continue;
                const owner = equipmentNode('device', row.deviceId);
                const endpoint = endpoints.get(row.endpointId);
                if (endpoint && endpoint.deviceId !== row.deviceId) continue;
                const source = endpoint ? endpointNode(endpoint) : owner;
                if (!source) continue;
                add(`address:${row.deviceId}:${row.subnetId}:${address}`,
                    {...source, description:[address, source.description].filter(Boolean).join(' · ')},
                    subnetNode(subnet), 'Recorded Address',
                    {networks:[subnet.id, parentScope(subnet)], vlanIds:[associatedVlan(subnet)?.id]});
            }
            // A subnet-to-VLAN association is logical and requires one explicit authorised identity.
            for (const row of subnets.values()) {
                if (row.kind === 'container') continue;
                const owner = parentScope(row);
                const savedVlan = associatedVlan(row);
                const node = subnetNode(row);
                if (node) standalone.push({node, networks:[row.id, owner], vlanIds:savedVlan ? [savedVlan.id] : []});
                if (savedVlan)
                    add(`subnet-vlan:${row.id}:${savedVlan.id}`, subnetNode(row), vlanNode(savedVlan), 'Subnet VLAN',
                        {networks:[row.id, owner], vlanIds:[savedVlan.id]});
            }
        } else if (view === 'dependencies') {
            for (const row of records(graph.dependencies)) {
                if (!text(row.id) || row.sourceDeviceId === row.targetDeviceId) continue;
                add(`dependency:${row.id || ''}`, equipmentNode('device', row.sourceDeviceId),
                    equipmentNode('device', row.targetDeviceId),
                    row.vmHosting ? 'VM Hosting' : text(row.dependencyType) || notRecorded, {directed:true});
            }
        } else {
            for (const row of records(graph.powerConnections)) {
                const source = row.sourceSocketId ? socketNode(row.sourceSocketId, 'power') :
                    row.sourceDeviceId ? equipmentNode('device', row.sourceDeviceId) :
                    row.sourceAccessoryId ? equipmentNode('accessory', row.sourceAccessoryId) : null;
                const wallLocation = locations.get(row.sourceLocationId);
                const supply = source ?? (!row.sourceSocketId && !row.sourceDeviceId && !row.sourceAccessoryId && text(wallLocation?.name)
                    ? {id:`wall:${wallLocation.id}`, kind:'wall', label:text(wallLocation.name), locations:place(wallLocation.name)} : null);
                const consumer = row.inputDeviceId ? equipmentNode('device', row.inputDeviceId) :
                    equipmentNode('accessory', row.inputAccessoryId);
                if (!text(row.id) || !supply || !consumer) continue;
                const outlet = endpointNumber(row.outletNumber);
                const input = endpointNumber(row.inputNumber);
                const sourceDescription = outlet ? `Outlet ${outlet}` : row.sourceSocketId ? supply.label : notRecorded;
                const targetDescription = input ? `Input ${input}` : notRecorded;
                const powerNode = (node, kind, number, description) => detail && number
                    ? {...node, id:`${node.id}:${kind}:${number}`, kind, label:`${node.label} · ${description}`, description}
                    : {...node, description};
                add(`power:${row.id || ''}`, powerNode(supply, 'outlet', outlet, sourceDescription),
                    powerNode(consumer, 'input', input, targetDescription),
                    row.sourceSocketId || (!source && wallLocation) ? 'Wall Power' : 'Power Connection', {directed:true});
            }
            for (const pair of Array.isArray(graph.poeEdges) ? graph.poeEdges : []) {
                if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]) continue;
                add(`poe:${pair[0]}:${pair[1]}`, equipmentNode('device', pair[0]),
                    equipmentNode('device', pair[1]), 'PoE', {directed:true});
            }
        }

        const locationOptions = place(...connected.flatMap(row => row.locations),
            ...standalone.flatMap(row => row.node.locations)).map(id => ({id, label:id}));
        const networkOptions = [...new Set([...connected, ...standalone].flatMap(row => row.networks))]
            .filter(id => subnets.has(id) && subnetNode(subnets.get(id))).map(id => ({
                id, label:subnetNode(subnets.get(id)).label
            })).sort(order);
        const vlanOptions = [...new Set(connected.flatMap(row => row.vlans))].map(id => ({
            id, label:vlanLabel(vlans.get(id))
        })).sort(order);
        function matches(locations, networks, vlanIds) {
            return (!location || locations.includes(location)) && (!network || networks.includes(network)) &&
                (!vlan || vlanIds.includes(vlan));
        }
        const selected = connected.filter(row => matches(row.locations, row.networks, row.vlans))
            .sort((a, b) => compare(a.source.label, b.source.label) || compare(a.target.label, b.target.label) ||
                compare(a.label, b.label) || compare(a.id, b.id));
        const seen = new Map();
        const edges = selected.map(row => {
            for (const node of [row.source, row.target]) {
                const {description, ...summary} = node;
                seen.set(node.id, summary);
            }
            return {id:row.id, source:row.source.id, target:row.target.id, label:row.label, directed:row.directed};
        });
        const columns = view === 'dependencies' ? ['Location', 'Equipment', 'Depends On', 'Dependency Type'] :
            ['Location', 'From', 'From Details', 'To', 'To Details', 'Connection Type'];
        const rows = selected.map(row => {
            const locationLabel = row.locations.join(' · ') || notRecorded;
            return view === 'dependencies' ? [locationLabel, row.source.label, row.target.label, row.label] :
                [locationLabel, row.source.label, row.source.description || notRecorded,
                    row.target.label, row.target.description || notRecorded, row.label];
        });
        for (const {node, networks, vlanIds} of standalone) {
            if (matches(node.locations, networks, vlanIds)) {
                const {description, ...summary} = node;
                seen.set(node.id, {...seen.get(node.id), ...summary});
            }
        }
        return {title:`${titles[view]} Topology`, nodes:[...seen.values()].sort(order), edges, columns, rows,
            filters:{locations:locationOptions, networks:networkOptions, vlans:vlanOptions}};
    }

    window.caffootTopologyModel = Object.freeze({project:topologyProject, membershipStates});
})();
