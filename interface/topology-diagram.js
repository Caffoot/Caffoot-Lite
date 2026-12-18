// Present only the already-authorised, filtered Topology projection.
(() => {
    'use strict';

    const svg = 'http://www.w3.org/2000/svg';
    const cardWidth = 190, gapX = 42, gapY = 75, padding = 22;
    const isMembership = edge => edge.id.startsWith('membership:');
    const isPhysical = edge => edge.id.startsWith('cable:') || edge.id.startsWith('pair:');
    const isWireless = edge => edge.id.startsWith('wireless:');
    const titleCase = key => ({tagged:'Tagged VLANs', untagged:'Untagged VLAN'})[key];
    let nextDiagram = 0;

    function element(tag, className, label) {
        const result = document.createElement(tag);
        if (className) result.className = className;
        if (label !== undefined) result.textContent = label;
        return result;
    }

    function svgElement(tag, attributes = {}) {
        const result = document.createElementNS(svg, tag);
        for (const [key, value] of Object.entries(attributes)) result.setAttribute(key, String(value));
        return result;
    }

    function cardContent(node, detail) {
        const addresses = (Array.isArray(node.addresses) ? node.addresses : [])
            .map(value => typeof value === 'string' ? value : value?.address).filter(Boolean);
        const description = detail ? node.contextLabel || node.description || '' : '';
        const suffix = ' · ' + description;
        const name = description && node.label.endsWith(suffix) ? node.label.slice(0, -suffix.length) : node.label;
        const notes = detail ? [...new Set([description, ...addresses, node.pathLimit].filter(Boolean))]
            .filter(value => !name.endsWith(' · ' + value)) : [];
        if (node.rackHeightLabel) notes.unshift(node.rackHeightLabel);
        return {name, notes};
    }

    function levelRows(nodes, edges, view) {
        const links = new Map(nodes.map(node => [node.id, []]));
        const incoming = new Map(nodes.map(node => [node.id, 0]));
        for (const edge of edges) {
            if (edge.source === edge.target) continue;
            links.get(edge.source).push(edge.target);
            incoming.set(edge.target, incoming.get(edge.target) + 1);
            if (!edge.directed) links.get(edge.target).push(edge.source);
        }
        const remaining = new Set(nodes.map(node => node.id));
        const rows = [];
        for (const node of nodes) links.set(node.id, [...new Set(links.get(node.id))].sort());
        // The layout can choose roots, but never creates a link or changes a stored direction.
        const sorted = [...nodes].sort((left, right) =>
            (view === 'network' ? Number(/firewall/i.test(right.equipmentType ?? right.label)) -
                Number(/firewall/i.test(left.equipmentType ?? left.label)) : 0) ||
            incoming.get(left.id) - incoming.get(right.id) ||
            links.get(right.id).length - links.get(left.id).length ||
            left.label.localeCompare(right.label, 'en-GB') || left.id.localeCompare(right.id, 'en-GB'));
        const root = sorted.find(row => links.get(row.id).length);
        for (const node of root ? [root, ...sorted] : sorted) {
            if (!remaining.delete(node.id)) continue;
            let pending = [node.id], level = 0;
            while (pending.length) {
                (rows[level] ??= []).push(...pending);
                const next = [];
                for (const source of pending)
                    for (const target of links.get(source)) if (remaining.delete(target)) next.push(target);
                pending = next;
                level++;
            }
        }
        return rows;
    }

    function layout(projection, view, detail) {
        const logicalNode = node => ['vlan', 'subnet'].includes(node.kind);
        const physical = projection.nodes.filter(node => !logicalNode(node));
        const physicalIds = new Set(physical.map(node => node.id));
        const groupVlans = new Set();
        if (view === 'network' && detail)
            for (const edge of projection.edges)
                if (isMembership(edge) && physicalIds.has(edge.source)) groupVlans.add(edge.target);
        const grouped = new Set(groupVlans);
        for (const edge of projection.edges)
            if (edge.id.startsWith('subnet-vlan:') && groupVlans.has(edge.target)) grouped.add(edge.source);
        // IPAM-only readers still get the logical network. Retain standalone
        // subnet context in Port Detail without duplicating linked VLAN groups.
        const logical = view === 'network' && (!physical.length || detail)
            ? projection.nodes.filter(node => logicalNode(node) && !grouped.has(node.id)) : [];
        const shown = new Map([...physical, ...logical].map(node => [node.id, node]));
        const edges = projection.edges.filter(edge => shown.has(edge.source) && shown.has(edge.target) &&
            (view !== 'network' || isPhysical(edge) || isWireless(edge) || edge.id.startsWith('subnet-vlan:')))
            .map(edge => edge.id.startsWith('subnet-vlan:') ? {...edge, logical:true} : edge);
        // The symbol is not a traversable root or a path between wireless devices.
        const rows = levelRows([...shown.values()].filter(node => node.kind !== 'wireless'),
            edges.filter(edge => !isWireless(edge)), view);
        const wireless = physical.find(node => node.kind === 'wireless');
        // Bound line lengths rather than shrinking text; a panning canvas holds larger installations.
        const ordered = rows.flatMap(row => Array.from({length: Math.ceil(row.length / 8)}, (_, i) => row.slice(i * 8, i * 8 + 8)));
        const groups = [];
        const groupsByAnchor = new Map();
        const groupCountByMember = new Map();
        const order = new Map(ordered.flat().map((id, index) => [id, index]));
        if (view === 'network' && detail) {
            for (const vlan of projection.nodes.filter(node => node.kind === 'vlan')) {
                const members = projection.edges.filter(edge => isMembership(edge) && edge.target === vlan.id && shown.has(edge.source));
                if (!members.length) continue;
                const subnets = projection.edges.filter(edge => edge.id.startsWith('subnet-vlan:') && edge.target === vlan.id)
                    .map(edge => projection.nodes.find(node => node.id === edge.source)?.label).filter(Boolean);
                const details = [...subnets, ...members.map(edge => shown.get(edge.source).label +
                    ' · ' + (edge.label === 'Tagged VLAN' ? 'Tagged' : 'Untagged'))];
                // Anchor each boundary at a recorded member, favouring its untagged port.
                // A cabled peer or nearby subnet never supplies an implicit member.
                const anchor = [...members].sort((left, right) =>
                    Number(right.label === 'Untagged VLAN') - Number(left.label === 'Untagged VLAN') ||
                    order.get(left.source) - order.get(right.source))[0].source;
                const group = {id:vlan.id, vlanId:vlan.id, label:vlan.label, anchor,
                    memberIds:[...new Set(members.map(edge => edge.source))], details};
                if (!groupsByAnchor.has(anchor)) groupsByAnchor.set(anchor, []);
                groupsByAnchor.get(anchor).push(group);
                for (const member of group.memberIds) groupCountByMember.set(member, (groupCountByMember.get(member) ?? 0) + 1);
                groups.push(group);
            }
        }
        const groupGap = 8;
        const rowWidth = row => row.reduce((size, id) => size + cardWidth + gapX +
            (groupsByAnchor.has(id) ? cardWidth + groupGap : 0), -gapX);
        const contentWidth = Math.max(cardWidth, ...ordered.map(rowWidth)) + 2 * padding;
        const width = contentWidth + (wireless ? cardWidth + gapX : 0);
        let top = padding;
        const nodes = ordered.flatMap(row => {
            let left = (contentWidth - rowWidth(row)) / 2;
            let rowBottom = top;
            const placed = row.map(id => {
                const original = shown.get(id);
                const {name, notes} = cardContent(original, detail);
                if (logicalNode(original)) notes.push('Logical Network');
                const label = [name, ...notes].join('\n');
                const lines = label.split('\n').reduce((count, line) => count + Math.max(1, Math.ceil(line.length / 20)), 0);
                const equipmentImage = ['device', 'accessory'].includes(original.kind) && original.graphic
                    ? window.CaffootEquipmentGraphics?.image(original.graphic) ?? '' : '';
                const equipmentHeight = equipmentImage ? window.CaffootEquipmentGraphics.displayHeight(original.graphic) : 0;
                const item = {...original, label, name, notes, accessibleLabel:original.label, equipmentImage, equipmentHeight,
                    x:left, y:top, width:cardWidth,
                    height:Math.max(44, lines * 19 + 20 + (original.kind === 'wireless' ? 24 : equipmentHeight ? equipmentHeight + 2 : 0))};
                const anchored = groupsByAnchor.get(id) ?? [];
                let groupTop = top;
                for (const group of anchored) {
                    group.x = item.x + item.width + groupGap;
                    group.y = groupTop;
                    group.width = item.width;
                    const lineCount = [group.label, ...group.details].reduce((sum, value) =>
                        sum + Math.max(1, Math.ceil(value.length / 17)), 0);
                    const containsSingleMember = group.memberIds.length === 1 && groupCountByMember.get(id) === 1;
                    group.height = Math.max(containsSingleMember ? item.height : 0, 24 + lineCount * 18);
                    group.containsSingleMember = containsSingleMember;
                    groupTop += group.height + groupGap;
                }
                left += item.width + gapX + (anchored.length ? item.width + groupGap : 0);
                rowBottom = Math.max(rowBottom, top + item.height, groupTop);
                return item;
            });
            top = rowBottom + gapY;
            return placed;
        });
        if (wireless) {
            const members = new Set(edges.filter(isWireless).map(edge =>
                edge.source === wireless.id ? edge.target : edge.source));
            const anchor = nodes.find(node => members.has(node.id));
            // The side lane keeps wireless status links clear of physical equipment.
            nodes.push({...wireless, name:wireless.label, notes:[], accessibleLabel:wireless.label,
                x:contentWidth + gapX - padding, y:anchor?.y ?? padding, width:cardWidth, height:64});
        }
        const height = nodes.reduce((extent, node) => Math.max(extent, node.y + node.height + padding),
            nodes.length ? top - gapY + padding : padding * 2);
        return {title:projection.title, nodes, edges, groups, width, height};
    }

    function wirelessPoints(equipment, symbol) {
        const port = equipment.x + equipment.width * 0.76;
        const lane = symbol.x - gapX / 2;
        const bend = equipment.y - Math.min(16, padding / 2);
        const middle = symbol.y + symbol.height / 2;
        return [[port,equipment.y], [port,bend], [lane,bend], [lane,middle], [symbol.x,middle]];
    }

    function edgePath(source, target, shift) {
        if (source.id === target.id) {
            const x = source.x + source.width, y = source.y + source.height / 2;
            return {d:`M ${x} ${y - 6} C ${x + 20} ${y - 20} ${x + 20} ${y + 20} ${x} ${y + 6}`, x:x - 16, y:y - 18};
        }
        const first = source.y <= target.y ? source : target;
        const last = source.y <= target.y ? target : source;
        if (first.y === last.y) {
            const start = source.x + source.width / 2 + shift;
            const end = target.x + target.width / 2 + shift;
            const bend = Math.max(4, source.y - 14 - Math.abs(shift));
            return {d:`M ${start} ${source.y} V ${bend} H ${end} V ${target.y}`,
                x:(start + end) / 2, y:bend - 10};
        }
        const from = source === first ? source.y + source.height : source.y;
        const to = target === last ? target.y : target.y + target.height;
        const start = source.x + source.width / 2 + shift;
        const end = target.x + target.width / 2 + shift;
        const middle = (from + to) / 2 + shift;
        return {d:`M ${start} ${from} V ${middle} H ${end} V ${to}`, x:(start + end) / 2, y:middle - 5};
    }

    function place(node, box) {
        Object.assign(node.style, {left:box.x + 'px', top:box.y + 'px', width:box.width + 'px', minHeight:box.height + 'px'});
    }

    function membershipTable(projection) {
        const ports = projection.nodes.filter(node => node.kind === 'port' && node.membership);
        if (!ports.length) return null;
        const region = element('div', 'topology-membership');
        const table = element('table');
        table.append(element('caption', '', 'Documented Port Membership'));
        const head = table.createTHead().insertRow();
        for (const name of ['Port', titleCase('untagged'), titleCase('tagged')]) {
            const cell = element('th', '', name);
            cell.scope = 'col';
            head.append(cell);
        }
        const vlans = new Map(projection.nodes.filter(node => node.kind === 'vlan').map(node => [node.id, node.label]));
        for (const port of ports) {
            const row = (table.tBodies[0] ?? table.createTBody()).insertRow();
            const label = element('th', '', port.label);
            label.scope = 'row';
            row.append(label);
            for (const key of ['untagged', 'tagged']) {
                const values = projection.edges.filter(edge => isMembership(edge) && edge.source === port.id &&
                    edge.label === (key === 'tagged' ? 'Tagged VLAN' : 'Untagged VLAN'))
                    .map(edge => vlans.get(edge.target)).filter(Boolean);
                if (values.length || port.membership[key] !== 'Selected')
                    row.append(element('td', '', values.join(', ') || port.membership[key]));
                else row.append(element('td', '', 'No Matching VLAN In This View'));
            }
        }
        region.append(table);
        return region;
    }

    function mount(host, {projection, view = 'network', detail = false, onOpenDevice} = {}) {
        const geometry = layout(projection, view, detail);
        const section = element('section', 'topology-diagram');
        section.setAttribute('aria-label', projection.title);
        const head = element('header', 'topology-diagram-head');
        const zoom = element('div', 'topology-diagram-zoom');
        zoom.setAttribute('role', 'group');
        zoom.setAttribute('aria-label', 'Diagram Zoom');
        const report = element('output', 'topology-zoom-value', '100%');
        report.setAttribute('aria-live', 'polite');
        function control(label, presentation, action) {
            const button = element('button', 'btn btn-outline', presentation);
            button.type = 'button';
            button.setAttribute('aria-label', label);
            button.addEventListener('click', action);
            return button;
        }
        let scale = 1;
        const minScale = 0.25, maxScale = 2;
        const decrease = control('Zoom Out', '−', () => setScale(scale - .15));
        const increase = control('Zoom In', '+', () => setScale(scale + .15));
        zoom.append(decrease, report, increase, control('Fit Diagram', 'Fit', fit));
        head.append(element('h2', '', projection.title), zoom);
        section.append(head);
        const viewport = element('div', 'topology-diagram-viewport');
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', projection.title + ' Diagram');
        viewport.tabIndex = 0;
        const viewportBody = element('div', 'topology-diagram-bounds');
        const chart = element('div', 'topology-diagram-chart');
        chart.style.width = geometry.width + 'px';
        chart.style.height = geometry.height + 'px';
        viewportBody.append(chart);
        viewport.append(viewportBody);
        section.append(viewport);
        if (!geometry.nodes.length) viewport.append(element('p', 'topology-diagram-empty', 'No documented connections match this view.'));
        const points = new Map(geometry.nodes.map(node => [node.id, node]));
        const paths = svgElement('svg', {width:geometry.width, height:geometry.height, 'aria-hidden':true,
            class:'topology-diagram-lines'});
        const defs = svgElement('defs');
        const arrowId = 'topology-diagram-arrow-' + (++nextDiagram);
        const marker = svgElement('marker', {id:arrowId, markerWidth:7, markerHeight:7, refX:6, refY:3.5,
            orient:'auto', markerUnits:'strokeWidth'});
        marker.append(svgElement('path', {d:'M0 0 L7 3.5 L0 7 z', fill:'currentColor'}));
        defs.append(marker);
        paths.append(defs);
        chart.append(paths);
        const parallels = new Map();
        for (const edge of geometry.edges) {
            const key = JSON.stringify([edge.source, edge.target].sort());
            if (!parallels.has(key)) parallels.set(key, []);
            parallels.get(key).push(edge);
        }
        for (const edge of geometry.edges) {
            const family = parallels.get(JSON.stringify([edge.source, edge.target].sort()));
            const shift = Math.max(-35, Math.min(35, (family.indexOf(edge) - (family.length - 1) / 2) * 7));
            const source = points.get(edge.source), target = points.get(edge.target);
            const wirelessRoute = isWireless(edge) ? wirelessPoints(source, target) : null;
            const route = wirelessRoute ? {
                d:wirelessRoute.map(([x,y], i) => (i ? 'L ' : 'M ') + x + ' ' + y).join(' '),
                x:(wirelessRoute[1][0] + wirelessRoute[2][0]) / 2, y:wirelessRoute[1][1] - 4
            } : edgePath(source, target, shift);
            const path = svgElement('path', {d:route.d, class:'topology-diagram-edge' +
                (edge.logical ? ' is-logical' : isWireless(edge) ? ' is-wireless' : ''), fill:'none'});
            if (edge.directed) path.setAttribute('marker-end', 'url(#' + arrowId + ')');
            paths.append(path);
            // Visible captions distinguish related but different recorded edge types.
            if (view !== 'network' || edge.logical || edge.id.startsWith('pair:') || isWireless(edge)) {
                const caption = element('span', 'topology-diagram-edge-label', edge.label);
                caption.style.left = route.x + 'px';
                caption.style.top = route.y + 'px';
                caption.setAttribute('aria-hidden', 'true');
                chart.append(caption);
            }
        }
        const alternatives = element('ul', 'topology-diagram-sr-only');
        alternatives.setAttribute('aria-label', projection.title + ' Relationships');
        for (const edge of geometry.edges)
            alternatives.append(element('li', '', points.get(edge.source).label + (edge.directed ? ' → ' : ' — ') +
                points.get(edge.target).label + ' · ' + edge.label));
        section.append(alternatives);
        for (const item of geometry.nodes) {
            const open = item.deviceId && typeof onOpenDevice === 'function';
            const tag = open ? 'button' : 'div';
            const logical = ['vlan', 'subnet'].includes(item.kind);
            const card = element(tag, 'topology-diagram-node' + (logical ? ' is-logical' : ''));
            place(card, item);
            if (item.kind === 'wireless') {
                const icon = svgElement('svg', {viewBox:'0 0 24 24', width:24, height:24,
                    'aria-hidden':true, fill:'none', stroke:'currentColor', 'stroke-width':1.5});
                for (const line of window.caffootTopologyModel.wirelessSymbol())
                    icon.append(svgElement('polyline', {points:line.map(point => point.join(',')).join(' ')}));
                card.append(icon);
            }
            if (item.equipmentImage) {
                const graphic = element('img', 'topology-diagram-equipment-art');
                graphic.alt = '';
                graphic.style.height = item.equipmentHeight + 'px';
                graphic.src = item.equipmentImage;
                card.append(graphic);
            }
            card.append(element('span', 'topology-diagram-node-label', item.name));
            const context = item.notes.filter(note => note !== item.pathLimit);
            if (context.length) card.append(element('span', 'topology-diagram-node-context', context.join('\n')));
            if (item.pathLimit) card.append(element('span', 'topology-diagram-node-context', item.pathLimit));
            if (tag === 'button') {
                card.type = 'button';
                card.setAttribute('aria-label', 'Open ' + item.accessibleLabel);
                card.onclick = () => onOpenDevice(item.deviceId, card);
            }
            chart.append(card);
        }
        for (const group of geometry.groups) {
            const boundary = element('section', 'topology-diagram-vlan');
            place(boundary, group);
            const anchor = points.get(group.anchor);
            if (group.containsSingleMember) {
                boundary.classList.add('is-single-member');
                boundary.style.setProperty('--topology-vlan-boundary-offset', group.x - anchor.x + 5 + 'px');
            }
            boundary.append(element('h3', '', group.label));
            const list = element('ul');
            for (const item of group.details) list.append(element('li', '', item));
            boundary.append(list);
            chart.append(boundary);
        }
        if (view === 'network' && (detail || geometry.edges.some(isWireless))) {
            const legend = ['Solid line: Physical Connection'];
            if (geometry.edges.some(isWireless)) legend.push('dashed line: Documented Wireless');
            if (detail) legend.push('dashed boundary: Logical VLAN Membership');
            section.append(element('p', 'topology-diagram-legend', legend.join('; ') + '.'));
            if (detail) {
                const table = membershipTable(projection);
                if (table) section.append(table);
            }
        }
        section.append(element('p', 'topology-diagram-note', 'Documented connections only. Not live status.'));
        host.replaceChildren(section);

        function setScale(value, fitting = false) {
            const oldScale = scale;
            // Fit may need a smaller scale than the normal zoom controls use.
            scale = Math.max(fitting ? 1 / 10000 : minScale, Math.min(maxScale, value));
            const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / oldScale;
            const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / oldScale;
            chart.style.transform = 'scale(' + scale + ')';
            viewportBody.style.width = Math.ceil(geometry.width * scale) + 'px';
            viewportBody.style.height = Math.ceil(geometry.height * scale) + 'px';
            viewport.style.height = 'min(' + Math.ceil(geometry.height * scale + 2) + 'px, 64vh, 550px)';
            viewport.scrollLeft = centerX * scale - viewport.clientWidth / 2;
            viewport.scrollTop = centerY * scale - viewport.clientHeight / 2;
            report.value = Math.round(scale * 100) + '%';
            decrease.disabled = scale <= minScale;
            increase.disabled = scale >= maxScale;
        }
        function fit() {
            viewport.style.height = 'min(' + (geometry.height + 2) + 'px, 64vh, 550px)';
            setScale(Math.min(1, (viewport.clientWidth - 4) / geometry.width,
                (viewport.clientHeight - 4) / geometry.height), true);
            viewport.scrollLeft = 0;
            viewport.scrollTop = 0;
        }
        viewport.addEventListener('keydown', event => {
            if (event.target !== viewport) return;
            const direction = {ArrowUp:[0,-56], ArrowRight:[56,0], ArrowDown:[0,56], ArrowLeft:[-56,0]}[event.key];
            if (direction) {
                event.preventDefault();
                viewport.scrollBy(...direction);
            }
        });
        let dragging = null;
        viewport.addEventListener('pointerdown', event => {
            if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button,.topology-diagram-node,.topology-diagram-vlan')) return;
            dragging = [event.clientX, event.clientY, viewport.scrollLeft, viewport.scrollTop];
            viewport.setPointerCapture(event.pointerId);
        });
        viewport.addEventListener('pointermove', event => {
            if (!dragging) return;
            viewport.scrollLeft = dragging[2] - event.clientX + dragging[0];
            viewport.scrollTop = dragging[3] - event.clientY + dragging[1];
        });
        viewport.addEventListener('lostpointercapture', () => { dragging = null; });
        setScale(1);
        return {geometry:() => geometry, destroy:() => section.remove()};
    }

    window.caffootTopologyDiagram = Object.freeze({layout, mount, wirelessPoints});
})();
