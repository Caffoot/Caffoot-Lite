// Present the authorised, selected Topology connections without reading inventory independently.
(() => {
    'use strict';

    const notRecorded = 'Not Recorded';
    const views = Object.freeze({
        network: {title:'Network', columns:['Equipment / Port', 'Connected To', 'VLAN'], singular:'Connection', plural:'Connections'},
        dependencies: {title:'Dependencies', columns:['Equipment', 'Depends On', 'Dependency Type'], singular:'Dependency', plural:'Dependencies'},
        power: {title:'Power', columns:['Equipment / Input', 'Power Source', 'Outlet'], singular:'Power Connection', plural:'Power Connections'}
    });
    const index = records => new Map((records || []).map(row => [row.id, row]));
    const text = value => typeof value === 'string' ? value.trim() : '';
    const recordedNumber = value => Number.isInteger(value) && value > 0 ? value : null;
    const compare = (left, right) => left.localeCompare(right, 'en-GB', {numeric:true});
    const combined = (name, detail) => [name, detail].filter(Boolean).join(' / ');

    function endpointDetail(endpoint) {
        if (!endpoint) return '';
        const number = window.caffootTopologyModel.endpointDisplayNumber(endpoint);
        const numbered = !number ? '' : (endpoint.kind === 'injector-in' ? 'Data In ' :
            endpoint.kind === 'injector-out' ? 'PoE Out ' : 'Port ') + number;
        return [...new Set([numbered, text(endpoint.interface)].filter(Boolean))].join(' · ');
    }

    function equipmentLabel(node) {
        const suffix = ' · ' + node.description;
        return node.kind === 'port' && node.label.endsWith(suffix) ? node.label.slice(0, -suffix.length) : node.label;
    }

    function portVlanSummary(endpointId, graph, vlans) {
        const saved = graph.vlanMemberships?.[endpointId];
        function numbers(state, ids) {
            if (state !== 'selected') return [];
            return [...new Set(ids.map(id => Number(vlans.get(id)?.vlanId ?? vlans.get(id)?.number))
                .filter(value => Number.isInteger(value) && value >= 1 && value <= 4094))].sort((a, b) => a - b);
        }
        const tagged = numbers(saved?.taggedState, Array.isArray(saved?.taggedVlanIds) ? saved.taggedVlanIds : []);
        const untagged = numbers(saved?.untaggedState, [saved?.untaggedVlanId]);
        const state = value => value === 'not-a-member' ? 'Not A Member' : notRecorded;
        const taggedDetail = tagged.length ? 'Tagged: ' + tagged.join(', ') : state(saved?.taggedState);
        const untaggedDetail = untagged.length ? 'Untagged: ' + untagged.join(', ') : state(saved?.untaggedState);
        if ((tagged.length || untagged.length) && taggedDetail !== notRecorded && untaggedDetail !== notRecorded) {
            // Keep an explicitly recorded negative membership distinct from a missing value.
            return [tagged.length ? taggedDetail : 'Tagged: ' + taggedDetail,
                untagged.length ? untaggedDetail : 'Untagged: ' + untaggedDetail].join(' · ');
        }
        if (tagged.length || untagged.length) return tagged.length ? taggedDetail : untaggedDetail;
        return taggedDetail === untaggedDetail ? taggedDetail : 'Tagged: ' + taggedDetail + ' · Untagged: ' + untaggedDetail;
    }

    function projectConnectionList({view, records, graph, inventory}) {
        if (!Object.hasOwn(views, view)) throw new TypeError('Choose a Topology view.');
        const definition = views[view];
        const cables = index(graph.cables);
        const endpoints = index(graph.endpoints);
        const power = index(graph.powerConnections);
        const sockets = index(graph.sockets);
        const vlans = index(inventory.vlans);
        const poe = new Map((graph.poePaths || []).map(path => [path[0] + ':' + path[1], path]));
        const poeConsumers = new Set([...poe.values()].map(path => path[3]).filter(Boolean));
        const groupsByLocation = new Map();
        const seen = new Set();
        for (const record of records) {
            if (seen.has(record.id)) continue;
            seen.add(record.id);
            let cells;
            if (view === 'network' && record.id.startsWith('wireless:')) {
                cells = [record.source.label, 'Wireless', notRecorded];
            } else if (view === 'network') {
                if (!record.id.startsWith('cable:')) continue;
                const cable = cables.get(record.id.slice(6));
                const first = endpoints.get(cable?.endpointA), second = endpoints.get(cable?.endpointB);
                if (!first || !second) continue;
                const firstName = combined(equipmentLabel(record.source), endpointDetail(first));
                const secondName = combined(equipmentLabel(record.target), endpointDetail(second));
                const firstState = portVlanSummary(first.id, graph, vlans), secondState = portVlanSummary(second.id, graph, vlans);
                const vlan = firstState === secondState ? firstState :
                    [firstState !== notRecorded && firstName + ': ' + firstState,
                        secondState !== notRecorded && secondName + ': ' + secondState].filter(Boolean).join(' · ');
                const firstPoe = poeConsumers.has(first.id) || cable.poeSource === second.id &&
                    !['patch', 'socket', 'injector-in'].includes(first.kind);
                const secondPoe = poeConsumers.has(second.id) || cable.poeSource === first.id &&
                    !['patch', 'socket', 'injector-in'].includes(second.kind);
                cells = [firstName + (firstPoe ? ' · PoE' : ''), secondName + (secondPoe ? ' · PoE' : ''), vlan];
            } else if (view === 'dependencies') {
                cells = [record.source.label, record.target.label, record.label];
            } else if (record.id.startsWith('poe:')) {
                const path = record.poePath || poe.get(record.id.slice(4));
                cells = [combined(record.target.label, 'PoE'), equipmentLabel(record.source),
                    endpointDetail(endpoints.get(path?.[2])) || notRecorded];
            } else {
                const feed = power.get(record.id.slice(6));
                if (!feed) continue;
                const input = recordedNumber(feed.inputNumber);
                const outlet = recordedNumber(feed.outletNumber);
                const socket = sockets.get(feed.sourceSocketId);
                const isWall = socket || feed.sourceLocationId && !feed.sourceDeviceId && !feed.sourceAccessoryId;
                const source = isWall ? ['Wall Socket', text(socket?.reference)].filter(Boolean).join(' · ') :
                    record.source.kind === 'outlet' ? record.source.label.split(' · Outlet ').slice(0, -1).join(' · Outlet ') || record.source.label :
                        record.source.label;
                const target = record.target.kind === 'input' ? record.target.label.split(' · Input ').slice(0, -1).join(' · Input ') || record.target.label :
                    record.target.label;
                cells = [combined(target, input ? 'PSU ' + input : notRecorded),
                    source, outlet ? 'Outlet ' + outlet : notRecorded];
            }
            const location = record.locations.join(' · ') || notRecorded;
            const group = groupsByLocation.get(location) || [];
            group.push(cells.map(value => text(value) || notRecorded));
            groupsByLocation.set(location, group);
        }
        const groups = [...groupsByLocation].sort(([left], [right]) => compare(left, right)).map(([location, rows]) => ({
            location, rows: rows.sort((left, right) => compare(left[0], right[0]) || compare(left[1], right[1]) || compare(left[2], right[2]))
        }));
        const rows = groups.flatMap(group => group.rows.map(row => [group.location, ...row]));
        const count = rows.length;
        return {
            title: definition.title + ' Connection List', columns:['Location', ...definition.columns], groups, rows, count,
            countLabel: count + ' Documented ' + (count === 1 ? definition.singular : definition.plural)
        };
    }

    function append(host, tag, label, className) {
        const child = host.ownerDocument.createElement(tag);
        if (label) child.textContent = label;
        if (className) child.className = className;
        host.append(child);
        return child;
    }

    function mountConnectionList(host, projection) {
        const report = projection.connectionList || projection;
        const previousFormat = host.contains(host.ownerDocument.activeElement) ?
            host.ownerDocument.activeElement.dataset.connectionListFormat : null;
        host.replaceChildren();
        const section = append(host, 'section', '', 'topology-connection-list');
        const header = append(section, 'header', '', 'topology-connection-list-header');
        append(header, 'h2', 'Connection List');
        const actions = append(header, 'div', '', 'topology-connection-list-actions');
        for (const [format, label] of [['pdf','PDF'], ['csv','CSV'], ['txt','TXT']]) {
            const button = append(actions, 'button', 'Download ' + label, 'btn btn-outline');
            button.type = 'button';
            button.dataset.connectionListFormat = format;
            button.addEventListener('click', () => window.caffootTopologyExports.downloadProjectedConnectionList(format, report));
            if (previousFormat === format) button.focus({preventScroll:true});
        }
        for (const {location, rows} of report.groups) {
            append(section, 'h3', location);
            const table = append(section, 'table', '', 'topology-connection-list-table');
            table.setAttribute('aria-label', location);
            const head = append(append(table, 'thead'), 'tr');
            for (const column of report.columns.slice(1)) append(head, 'th', column).scope = 'col';
            const body = append(table, 'tbody');
            for (const values of rows) {
                const row = append(body, 'tr');
                for (const value of values) append(row, 'td', value);
            }
        }
        append(section, 'p', report.countLabel);
        append(section, 'p', 'Documented connections only. Not live status.');
    }

    window.caffootTopologyConnectionList = Object.freeze({project:projectConnectionList, mount:mountConnectionList});
})();
