// Approved Review 04 panels and generic studies. Use them only for matching recorded equipment.
(() => {
    const graphics = window.CaffootEquipmentGraphics;
    function studyPanel(s) {
        const array =
            s.type === 'Drive Array' &&
            s.manufacturer === 'Lenovo' &&
            s.model === 'ThinkSystem DE4000F' &&
            s.rackUHeight === 2 &&
            s.driveBayCount === 24 &&
            s.installedDriveCount <= 24;
        const recorder =
            s.type === 'NVR' &&
            s.manufacturer === 'Ubiquiti' &&
            s.model === 'UNVR-G2' &&
            s.rackUHeight === 1 &&
            s.portCount === 2 &&
            s.driveCount <= 4;
        const power =
            s.type === 'UPS' &&
            s.manufacturer === 'Ubiquiti' &&
            s.model === 'UPS-2U-US' &&
            s.rackUHeight === 2 &&
            s.powerOutlets === 8;
        if (!array && !recorder && !power) return null;
        const h = recorder ? 92 : 174;
        let svg =
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 ' +
            h +
            '" width="880" height="' +
            h +
            '" aria-hidden="true"><rect x="2" y="3" width="876" height="' +
            (h - 6) +
            '" rx="8" fill="#384553" stroke="#778697" stroke-width="3"/>';
        const rect = (x, y, w, h, c, rad = 3) =>
            '<rect x="' +
            x +
            '" y="' +
            y +
            '" width="' +
            w +
            '" height="' +
            h +
            '" rx="' +
            rad +
            '" fill="' +
            c +
            '"/>';
        const dot = (x, y, d, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + d + '" fill="' + c + '"/>';
        if (array) {
            svg +=
                rect(11, 24, 39, 124, '#26323c') +
                rect(18, 94, 25, 19, '#101822') +
                dot(31, 46, 5, '#8998a2') +
                dot(31, 66, 4, '#8998a2') +
                rect(835, 24, 31, 124, '#26323c');
            for (let i = 0; i < 24; i++) {
                const x = 57 + 32.2 * i;
                svg +=
                    '<g data-bay="' +
                    i +
                    '">' +
                    rect(x, 11, 30, 152, '#131c26') +
                    rect(x + 3, 19, 24, 135, '#52616e') +
                    rect(x + 6, 25, 18, 30, '#26323c') +
                    rect(x + 10, 128, 10, 16, '#26323c');
                for (let j = 0; j < 7; j++) svg += rect(x + 7, 66 + j * 7, 16, 3, '#15232c', 1);
                svg += '</g>';
            }
        } else if (recorder) {
            svg += rect(11, 10, 858, 72, '#101a27') + rect(18, 5, 16, 3, '#a6b6c7');
            for (let i = 0; i < 4; i++) {
                const x = 15 + 214 * i;
                svg +=
                    '<g data-bay="' +
                    (i + 1) +
                    '">' +
                    rect(x, 15, 208, 62, '#a7b4c1') +
                    rect(x + 169, 15, 2, 62, '#354351') +
                    dot(x + 190, 46, 3, '#425362') +
                    '</g>';
            }
        } else {
            svg +=
                dot(58, 48, 20, '#172331') +
                dot(58, 48, 13, '#627180') +
                rect(4, 125, 67, 12, '#131e28') +
                dot(63, 131, 18, '#172331');
            svg += dot(578, 87, 69, '#111c25') + dot(578, 87, 49, '#435464') + dot(578, 87, 22, '#192630');
            for (let j = 0; j < 8; j++)
                svg +=
                    '<path transform="rotate(' +
                    j * 45 +
                    ' 578 87)" d="M578 32V68" stroke="#17232f" stroke-width="5"/>';
            for (const [x, y] of [
                [728, 67],
                [793, 67],
                [793, 120],
            ])
                svg += rect(x, y, 42, 30, '#101a24') + rect(x + 6, y + 3, 30, 4, '#a79369');
            for (let i = 0; i < 8; i++) {
                const n = i + 1,
                    x = [132, 197, 262, 384][i % 4],
                    y = i < 4 ? 15 : 90;
                svg +=
                    '<g data-outlet="' +
                    n +
                    '" data-purpose="Outlet ' +
                    n +
                    ', ' +
                    (i < 4 ? 'battery backup and surge protection' : 'surge protection only') +
                    '" transform="translate(' +
                    x +
                    ' ' +
                    y +
                    ')">' +
                    rect(0, 0, 54, 51, '#101924') +
                    rect(3, 3, 48, 45, '#8696a7') +
                    rect(13, 21, 5, 18, '#101924', 1) +
                    rect(36, 21, 5, 18, '#101924', 1) +
                    '<path d="M21 8h12v6a6 6 0 0 1-12 0Z" fill="#101924"/><text x="27" y="68" text-anchor="middle" fill="#fff" font-weight="700" font-size="19">' +
                    n +
                    '</text></g>';
            }
        }
        return {
            key: 'study-' + s.model,
            svg: svg + '</svg>',
            label:
                s.model +
                ' · ' +
                (power
                    ? 'Rear Outputs · 1–4 Battery And Surge, 5–8 Surge Only'
                    : (array ? '24' : '4') + ' Front Bays · Capacity Only') +
                ' · Schematic',
        };
    }

    function refineFace(svg, layout, n, rack) {
        svg.setAttribute('font-weight', '700');
        const list = [...svg.querySelectorAll('[data-art-port]')];
        svg.setAttribute('font-family', 'Inter, system-ui, sans-serif');
        if (!rack && layout?.layout === '5' && list.length === 5) {
            svg.dataset.layout = 'Documented';
            list.forEach((node, i) => node.setAttribute('transform', 'translate(' + (278 + i * 56) + ',49)'));
            return;
        }
        if (list.length !== n || !rack) return;
        for (const label of svg.querySelectorAll(':scope > text')) label.setAttribute('fill', '#e5edf5');
        const cu = layout ? +layout.layout : n, optic = n - cu;
        const banks = cu <= 8 ? 1 : cu <= 24 ? 2 : Math.ceil(cu / 12);
        const cols = Math.ceil(cu / 2),
            gap = 6,
            pitch = Math.min(33, (892 - (banks - 1) * gap - optic * 17 - (optic ? 22 : 0)) / cols);
        const size = Math.min(1, (pitch - 1.75) / 30),
            len = cols * pitch + (banks - 1) * gap;
        const end = optic ? 910 - Math.ceil(optic / 2) * 33 - 17 : 922;
        const layer = document.createElementNS(svg.namespaceURI, 'g');
        layer.setAttribute('class', 'recesses');
        const old = svg.querySelector('[data-art-port]').parentNode;
        old.querySelectorAll('rect[y="31"][height="80"]').forEach((x) => x.remove());
        old.insertBefore(layer, list[0]);
        let x = end - len,
            idx = 0;
        function drawBank(w, b, limit) {
            let width = w * b;
            layer.insertAdjacentHTML(
                'beforeend',
                '<rect x="' +
                    (x - 2) +
                    '" y="29" width="' +
                    (width + 4) +
                    '" height="85" rx="3" fill="#10171f" stroke="#53616f"/>',
            );
            for (let j = 0; j < w; j++)
                for (let row = 0; row <= 1 && idx < limit; row++) {
                    const el = list[idx++],
                        sc = limit === cu ? size : 1,
                        tx = x + j * b + (b - 30 * sc) / 2;
                    el.setAttribute('transform', 'translate(' + tx + ',' + (row ? 74 : 43) + ')');
                    el.querySelector('g').setAttribute(
                        'transform',
                        'scale(' + sc + ') ' + (row ? 'translate(0,27) scale(1,-1)' : ''),
                    );
                    const l = el.querySelector('text');
                    l.setAttribute('x', 15 * sc);
                    l.setAttribute('y', row ? 37 : -2);
                    l.setAttribute('font-size', Math.min(11.6, b / (0.68 * String(idx).length)));
                    l.setAttribute('fill', '#ffffff');
                }
            x += width + gap;
        }
        for (let j = 0; j < banks; j++) drawBank(Math.floor(cols / banks) + (j < cols % banks ? 1 : 0), pitch, cu);
        if (optic) {
            x = end + 17;
            drawBank(Math.ceil(optic / 2), 33, n);
        }
        svg.dataset.layout = layout ? 'Documented' : 'Schematic';
    }
    const candidates = {
        'Drive Array': ['rack', 'M24 39h18v23H24z M28 46h10M28 52h10 M53 39h18v23H53z M57 46h10M57 52h10', 'ARRAY'],
        'Access Control Controller': ['box', 'M44 48V38a11 11 0 0 1 22 0v10M36 48h38v28H36zM55 58v9', 'ACCESS'],
        'Environmental Sensor': [
            'box',
            'M48 61V34a7 7 0 0 1 14 0v27a12 12 0 1 1-14 0M55 42v27M69 39h7M69 49h5',
            'SENSOR',
        ],
        'IP Intercom': [
            'upright',
            'M46 39a9 9 0 1 0 18 0a9 9 0 1 0-18 0M38 57h34M38 64h34M38 71h34M49 93a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
            '',
        ],
        'Media Converter': ['box', 'M28 41h42l-9-9M70 41l-9 9M82 63H40l9-9M40 63l9 9', 'MEDIA'],
        Modem: ['box', 'M31 66h5v5h-5zM43 55h5v16h-5zM55 44h5v27h-5zM67 33h5v38h-5z', 'MODEM'],
        'VoIP Gateway': ['box', 'M36 31l11 12-7 7q7 13 19 16l6-7 12 10-9 10Q35 73 27 42Z', 'VOICE'],
        'Wireless Bridge': [
            'aerial',
            'M32 56q23 32 46 0M28 45q27 44 54 0M55 71v26M42 97h26M55 57V34M48 32q7-11 14 0M39 27q16-20 32 0',
            '',
        ],
        'Mobile IP Phone': [
            'upright',
            'M35 28h40v40H35zM41 78h3M54 78h3M67 78h3M41 87h3M54 87h3M67 87h3M41 96h3M54 96h3M67 96h3',
            '',
        ],
        'Handheld Scanner': ['scanner', 'M40 42h26M45 47h16M49 53h9', ''],
        'Label Printer': ['label', 'M34 59h42M41 63v32h28V63M47 71h16M47 78h9M47 85h11', ''],
    };
    function concept(title) {
        const [kind, path, tag] = candidates[title],
            rack = kind === 'rack',
            up = kind === 'upright';
        let shell =
            kind === 'aerial'
                ? '<ellipse cx="55" cy="54" rx="41" ry="45"/>'
                : kind === 'scanner'
                  ? '<path d="M17 24L73 21L94 35L85 55L66 60L57 106L36 104L40 60L16 52Z"/>'
                  : up
                    ? '<rect x="25" y="9" width="60" height="108" rx="10"/><rect x="33" y="17" width="44" height="93" rx="5" fill="#222d38"/>'
                    : rack
                      ? '<rect x="4" y="22" width="412" height="62" rx="5"/><rect x="17" y="28" width="385" height="50" rx="3" fill="#20262d"/><path d="M105 34h270v38H105z" fill="#303b48"/>' +
                        Array.from(
                            { length: 42 },
                            (_, i) => '<path d="M' + (114 + i * 6) + ' 40v25" stroke="#647487" stroke-width="2"/>',
                        ).join('')
                      : '<path d="M11 37L30 22H166L187 37V85H11Z" fill="#465666"/><rect x="11" y="37" width="176" height="50" rx="5"/><rect x="17" y="43" width="164" height="38" rx="3" fill="#222d38"/>' +
                        Array.from({ length: 7 }, (_, i) => '<path d="M' + (91 + i * 9) + ' 32l7-6"/>').join('');
        return (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
            (rack ? '420 108' : up || kind === 'aerial' || kind === 'scanner' ? '110 124' : '198 109') +
            '" aria-hidden="true"><g fill="#303b48" stroke="#8291a1" stroke-width="1.8">' +
            shell +
            '</g><path d="' +
            path +
            '" fill="none" stroke="#dce5ed" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" transform="' +
            (kind === 'box' || kind === 'label' ? 'translate(0 23) scale(.73)' : 'translate(0 0)') +
            '"/><text x="' +
            (rack ? 84 : 116) +
            '" y="' +
            (rack ? 58 : 67) +
            '" text-anchor="middle" fill="#dce5ed" font-size="' +
            (rack ? 7 : 12) +
            '" font-weight="700">' +
            tag +
            '</text></svg>'
        );
    }
    function resizeFace(face, main, net, rack, count) {
        const svg = face.firstElementChild,
            v = svg.viewBox.baseVal,
            b = svg.getBBox(),
            mobile = face.dataset.desktop === 'false',
            ratio = v.width / v.height;
        let w;
        if (mobile) {
            let hit = svg.querySelector('.hit'),

                sz = hit?.getBBox();
            let scale = hit ? Math.min(sz.width, sz.height) * Math.abs(hit.getCTM().a / svg.getCTM().a) : 40;
            w = Math.min(60000, Math.max(250, Math.ceil((v.width * 44) / Math.max(0.1, scale))));
            face.style.width = '100%';
            face.style.height = 'auto';
        } else if (face.classList.contains('wide')) {
            let limit = main.clientWidth - 48;
            w = Math.min(limit, ratio * (net || face.dataset.key?.startsWith('study-') ? 128 : 98));
            if (net && rack)
                w = Math.min(limit, Math.max(w, count >= 48 ? (main.clientHeight < 740 ? 980 : 1130) : 990));
            face.style.height = w / ratio + 'px';
        } else {
            const tall = face.classList.contains('tall'),
                cw = tall ? Math.min(184, main.clientWidth * 0.144) : face.clientWidth - 14;
            w = v.width * Math.min((face.clientHeight - (tall ? 2 : 14)) / b.height, cw / b.width);
            if (tall) face.style.width = (b.width * w) / v.width + 2 + 'px';
            svg.style.transform =
                'translate(' +
                ((v.x + v.width / 2 - b.x - b.width / 2) * w) / v.width +
                'px,' +
                ((v.y + v.height / 2 - b.y - b.height / 2) * w) / v.width +
                'px)';
        }
        svg.style.width = w + 'px';
        svg.style.height = w / ratio + 'px';
    }

    // A compatible shape is required independently of the maker and model.
    function studyName(s) {
        const desk = ['On A Desk', 'Shelf Mounted'].includes(s.mountType);
        const wall = s.mountType === 'Wall Mounted';
        if (s.type === 'Drive Array' && s.mountType === 'Rack Mounted') return s.type;
        if (wall && ['Access Control Controller', 'IP Intercom'].includes(s.type)) return s.type;
        if (desk && ['Environmental Sensor', 'Media Converter', 'Modem', 'VoIP Gateway'].includes(s.type))
            return s.type;
        if (desk && s.type === 'Printer' && s.printerType === 'Label Printer') return 'Label Printer';
        // Keep the earlier Mobile IP Phone study for reference. Both phones now use the office drawing.
        if (s.mountType === 'Not Applicable' && s.type === 'Scanner' && s.scannerType === 'Handheld') {
            return 'Handheld Scanner';
        }
        // No inference of a directional enclosure from a pole or wall mount.
        if (s.type === 'Wireless Bridge' && s.directionalAerial && (wall || s.mountType === 'Pole Mounted'))
            return s.type;
        return '';
    }

    function approvedLayout(s, rack) {
        if (s.type !== 'Switch' || s.manufacturer !== 'Ubiquiti' || s.unmapped) return null;
        const layout = new Map([
            ['USW-16-POE', 16],
            ['USW-24-POE', 24],
            ['USW-48-POE', 48],
            ['USW-Flex-Mini', 5],
        ]).get(s.model);
        if (!layout || (layout === 5 ? s.mountType !== 'On A Desk' : !rack || s.rackUHeight !== 1)) return null;
        if (s.portCount !== layout + (layout === 5 ? 0 : layout === 48 ? 4 : 2)) return null;
        for (let n = 1; n <= s.portCount; n++) {
            if (s.socket && s.socket(n).type !== (n <= layout ? 'RJ45' : 'SFP')) return null;
        }
        return { layout: String(layout) };
    }

    function drawing(s, interactive) {
        const rack = s.mountType === 'Rack Mounted';
        const net = ['Switch', 'Layer 3 Switch', 'Router', 'Firewall'].includes(s.type);
        const power = ['UPS', 'PDU', 'PoE Injector'].includes(s.type);
        const loose = net && !rack && !['On A Desk','Shelf Mounted','Tabletop / Shelf Mounted','Desktop'].includes(s.mountType);
        const connectors = loose && interactive && !!s.portCount;
        const special = rack && studyPanel(s);
        const study = studyName(s);
        const layout = net && approvedLayout(s, rack);
        const socket =
            s.socket || ((number) => ({ type: layout ? (number <= Number(layout.layout) ? 'RJ45' : 'SFP') : '' }));
        const mobilePhone = s.ipPhoneType === 'Mobile' && s.mountType === 'Not Applicable';
        let type = s.key;
        if ((s.type === 'IP Phone' && s.ipPhoneType !== 'Desktop' && !mobilePhone) ||
            (s.type === 'Printer' && s.printerType === 'Label Printer') ||
            (s.type === 'Scanner' && s.scannerType === 'Handheld') ||
            (loose && !connectors) || (s.type === 'Print Server' && rack) ||
            (s.type === 'Wireless LAN Controller' && !rack && s.mountType !== 'On A Desk') ||
            (s.type === 'PDU' && (!s.pduMountingOrientation || s.model === 'USP-PDU-HD')) ||
            (s.type === 'PoE Injector' && (s.powerInputCount !== 1 || !s.poeChannelCount || s.poeChannelCount > 48)) ||
            (!net &&
                ((!s.mountType && s.key !== 'Desktop') || s.mountType === 'Unknown') &&
                !['Laptop', 'Tablet', 'Virtual Machine'].includes(s.type))
        )
            type = 'Custom';
        let label = special?.label || '';
        if (loose) label = ((s.mountType && s.mountType !== 'Unknown') ? s.mountType + ' · No Matching Chassis' : 'Mounting Unknown') + (connectors ? ' · Recorded Ports' : '');
        else if (net && s.portCount && !layout) label = 'Generic schematic · physical order unverified';
        const descriptor = {
            ...s, type, deviceForm: true, generalPreview: true,
            portModel: {
                count: s.portCount,
                display: (number) => ({ number, type: socket(number).type }),
                previewRanges: s.previewRanges,
            },
        };
        const key = special?.key || (study ? 'study-' + study : graphics.key(descriptor));
        let svg = special?.svg || (study ? concept(study) : graphics.svg(descriptor));
        // Finish the same local drawing before it can become a form, a diagram image or an export.
        if ((layout || (net && rack)) && s.portCount && s.portCount <= 128) {
            const face = document.createElement('template');
            face.innerHTML = svg;
            refineFace(face.content.firstElementChild, layout, s.portCount, rack);
            svg = face.innerHTML;
        }
        if (power && !label && !key.startsWith('generic') && s.type !== 'PoE Injector')
            label = 'Schematic · recorded outlets · physical order unverified';
        return { key, svg, net, rack, power, loose, connectors, layout, socket, label, controls: interactive && (net || power) };
    }

    // Selection belongs to the open draft. No connection or assignment is made by the drawing.
    function enableSelection(face, nodes, art, s, selection, summary, form) {
        if (!nodes.length) return;
        face.removeAttribute('aria-hidden');
        face.setAttribute('role', 'group');
        face.setAttribute('aria-label', art.net ? 'Individual Ports' : 'Power Connectors');
        face.firstElementChild.removeAttribute('aria-hidden');
        const { selected } = selection;
        const announce = () => {
            nodes.forEach((node, index) => node.setAttribute('aria-checked', String(selected.has(index + 1))));
            summary.textContent = art.net
                ? selected.size
                    ? 'Selected · ' + [...selected].sort((a, b) => a - b).join(', ')
                    : 'No Ports Selected'
                : selected.size
                  ? nodes[[...selected][0] - 1].getAttribute('aria-label') + ' · ' +
                    (form?.powerPeer?.([...selected][0], nodes.length) || 'No connection recorded')
                  : '';
            face.dispatchEvent(new CustomEvent('equipment-selection', { bubbles: true, detail: [...selected] }));
        };
        function move(n) {
            if (!nodes[n - 1]) return;
            nodes[selection.last - 1]?.setAttribute('tabindex', '-1');
            selection.last = n;
            const node = nodes[n - 1];
            node.setAttribute('tabindex', '0');
            node.focus({ preventScroll: true });
            node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        function select(n, event) {
            const add = art.net && (event.ctrlKey || event.metaKey || event.pointerType === 'touch' || selection.multi);
            if (!add) selected.clear();
            if (art.net && event.shiftKey && selection.anchor) {
                for (let i = Math.min(selection.anchor, n); i <= Math.max(selection.anchor, n); i++) selected.add(i);
            } else {
                if (selected.has(n)) selected.delete(n);
                else selected.add(n);
                selection.anchor = n;
            }
            move(n);
            announce();
        }
        nodes.forEach((node, index) => {
            const n = index + 1;
            const socket = art.net && art.socket(n);
            const label =
                node.dataset.purpose ||
                (art.net
                    ? ['Port ' + n, socket.type || 'Type Not Recorded', socket.speed].filter(Boolean).join(', ')
                    : s.type !== 'PoE Injector'
                      ? 'Outlet ' + n
                      : n === nodes.length
                        ? 'Power Input'
                        : (n % 2 ? 'Data Input ' : 'PoE Output ') + Math.ceil(n / 2));
            node.dataset.endpoint = String(n);
            node.setAttribute('tabindex', n === selection.last ? '0' : '-1');
            node.setAttribute('aria-label', label);
            node.setAttribute('role', 'checkbox');
            const a = node.getBBox(),
                scale = art.net ? parseFloat(node.querySelector('g').getAttribute('transform').split('(')[1]) : 1;
            const rect = document.createElementNS(node.namespaceURI, 'rect');
            for (const [key, value] of Object.entries({
                x: art.net ? -0.5 : a.x - 1,
                y: art.net ? -1 : a.y - 1,
                width: art.net ? scale * 31 : a.width + 2,
                height: art.net ? scale * 29 : a.height + 2,
                class: 'hit',
            }))
                rect.setAttribute(key, value);
            node.prepend(rect);
            node.addEventListener('click', (event) => {
                select(n, event);
                // Touch, range selection and explicit multiple selection keep the drawing available.
                if (!art.net && s.type==='PoE Injector' && n===nodes.length)form?.querySelector('[data-connect="power:1"]')?.click();
                if (art.net && !selection.multi && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
                    event.pointerType !== 'touch') form?.editNumberedPorts?.([n], node);
            });
            node.addEventListener('keydown', (event) => {
                const target = {
                    ArrowRight: n + 1,
                    ArrowDown: n + 1,
                    ArrowLeft: n - 1,
                    ArrowUp: n - 1,
                    Home: 1,
                    End: nodes.length,
                }[event.key];
                if (target !== undefined) {
                    event.preventDefault();
                    if (nodes[target - 1] && event.shiftKey && art.net) select(target, event);
                    else move(target);
                } else if (['Enter', ' '].includes(event.key)) {
                    event.preventDefault();
                    select(n, event);
                }
            });
        });
        announce();
    }

    const jack='<svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true"><rect x="1" y="1" width="26" height="20" rx="2" fill="#162c41" stroke="currentColor"/><path d="M4 4h20v11h-5v3H9v-3H4z" fill="#07131d" stroke="#b5c9d8"/><path d="M7 5v4m2-4v4m2-4v4m2-4v4m2-4v4m2-4v4m2-4v4m2-4v4" stroke="#f5b768"/></svg>';

    // Only the verified 28-port front panel locates its jack relative to the
    // copper bank. Keep the original numbered controls and their listeners.
    function mountFrontJack(svg,port){
        const recesses=svg.querySelector('.recesses');
        const group=document.createElementNS(svg.namespaceURI,'g');
        group.setAttribute('transform','translate(-410 0)');
        recesses.before(group);
        group.append(recesses,...svg.querySelectorAll('[data-art-port]'));
        const holder=document.createElementNS(svg.namespaceURI,'foreignObject');
        holder.setAttribute('class','management-front');
        for(const [key,value] of Object.entries({x:610,y:25,width:202,height:75}))holder.setAttribute(key,value);
        holder.append(port);
        svg.append(holder);
    }
    function install(dialog, read, form) {
        const body = dialog.querySelector('.device-review-body');
        const holder = document.createElement('div');
        holder.className = 'equipment-preview';
        const face = document.createElement('div'),
            note = document.createElement('div'),
            summary = document.createElement('div');
        note.className = 'equipment-caption';
        summary.setAttribute('role', 'status');
        holder.append(face, note, summary);
        let signature, selection, frame;
        function render() {
            if (!dialog.isConnected) return;
            const s = read(),
                desk = innerWidth > 1080 && !matchMedia('(pointer:coarse)').matches;
            const hardware = form?.dataset.activeDeviceTab === 'hardware';
            const next = JSON.stringify([s, hardware, desk, dialog.clientWidth, dialog.clientHeight]);
            if (next === signature) return;
            signature = next;
            const button=face.querySelector('[data-management-port]');
            const strip=form?.querySelector('.management-socket');
            if(button&&strip){strip.prepend(button);strip.hidden=false;}
            holder.querySelector('.neutral-key')?.remove();holder.remove();
            body.style.removeProperty('margin-inline-start');
            if (!s || (!desk && !hardware)) return;
            const art = drawing(s, hardware);
            if (!desk && (!art.controls || (art.net && !s.portCount) || art.key.startsWith('generic'))) return;
            const identity = [s.key, s.portCount, s.powerOutlets, s.pduOutletCount, s.poeChannelCount].join('/');
            if (selection?.identity !== identity) selection = { identity, selected: new Set(), last: 1 };
            if (form) form.equipmentSelection = selection;
            face.className = 'equipment-face';
            face.removeAttribute('style');
            face.setAttribute('aria-hidden', 'true');
            face.removeAttribute('role');
            face.removeAttribute('aria-label');
            face.dataset.desktop = String(desk);
            face.dataset.key = art.key;
            holder.className = 'equipment-preview' + (desk ? '' : ' mobile');
            note.textContent = art.label;
            summary.textContent = '';
            // Build the drawing only from local templates, fixed connector shapes and checked numbers.
            face.innerHTML = art.svg;
            if (desk) body.before(holder);
            else body.prepend(holder);
            const svg = face.firstElementChild;
            if (!svg) return;
            // Only Hardware shows individual connectors when the chassis is unresolved.
            if (art.connectors) {
                svg.replaceChildren(...svg.querySelectorAll('[data-art-port]'));
                svg.setAttribute('viewBox', '217 14 390 96');
                face.dataset.key = 'unassigned-connectors';
                const neutral=document.createElement('span');neutral.className='neutral-key';
                neutral.innerHTML=drawing(s,false).svg;neutral.setAttribute('aria-hidden','true');holder.prepend(neutral);
            }
            const bounds = svg.getBBox();
            if (!bounds.height) {
                face.replaceChildren();
                return;
            }
            const ratio = bounds.width / bounds.height;
            const shape = ratio >= 2.15 ? 'wide' : ratio <= 0.58 ? 'tall' : 'compact';
            face.classList.add(shape);
            if (desk && shape === 'tall') holder.classList.add('vertical');
            if (art.controls) {
                let nodes = [...svg.querySelectorAll('[data-art-port]')];
                if (art.power && !art.key.startsWith('generic')) {
                    nodes =
                        s.type === 'PoE Injector'
                            ? [...svg.querySelectorAll(':scope > g')].slice(-(s.poeChannelCount * 2 + 1))
                            : [...svg.querySelectorAll('g')].filter(
                                  (g) =>
                                      g.dataset.outlet ||
                                      (g.querySelector(':scope > text') && g.textContent.includes('Outlet')),
                              );
                }
                if (nodes.length) enableSelection(face, nodes, art, s, selection, summary, form);
                else if (art.net && s.portCount)
                    note.textContent =
                        'Dense preview · individual targets unresolved. The recorded quantity remains unchanged.';
            }
            const info=s.management;
            if(info?.position==='right'&&s.portCount===28&&art.rack&&svg.querySelector('.recesses')&&(!form||hardware)){
                const port=form?strip?.querySelector('[data-management-port]'):document.createElement('span');
                if(port){
                    if(form)strip.hidden=true;
                    else{
                        port.className='management-jack';
                        port.innerHTML=jack;
                        port.append(info.caption);
                    }
                    mountFrontJack(svg,port);
                    note.textContent='Front · Management Ethernet · '+(info.connected?'Connected · ':'')+'Forwarding order unverified';
                }
            }else if(!form&&info)note.textContent+=(note.textContent?' · ':'')+info.caption;
            resizeFace(face, dialog, art.net, art.rack, s.portCount);
            if (!desk) {
                const target = face.querySelector('[tabindex="0"]');
                if (target) face.scrollLeft = target.getBoundingClientRect().left - face.getBoundingClientRect().left - 20;
            }
            if (desk && shape === 'tall') body.style.marginInlineStart = face.offsetWidth + 23 + 'px';
        }
        function schedule() {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(render);
        }
        form?.addEventListener('input', schedule);
        form?.addEventListener('change', schedule);
        dialog.refreshEquipmentPreview = schedule;
        const observer = new ResizeObserver(() => {
            if (!dialog.isConnected) observer.disconnect();
            else schedule();
        });
        observer.observe(dialog);
        schedule();
    }
    window.caffootEquipmentPreview = Object.freeze({ install, drawing, jack });
})();
