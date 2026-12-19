/* Shared hardware port schematics and the documented Network Port Details form. */
'use strict';
(function () {
    const pageSize = 48;
    const undocumentedMembership = {
        untaggedState: 'not-recorded', untaggedVlanId: null, taggedState: 'not-recorded', taggedVlanIds: [],
    };
    const notRecorded = 'Not Recorded';
    let portFormIndex = 0;
    let portControlIndex = 0;

    function element(tag, text = '', attributes = {}) {
        const node = document.createElement(tag);
        node.textContent = text;
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        return node;
    }

    function portIcon(type = 'RJ45') {
        const namespace = 'http://www.w3.org/2000/svg';
        const icon = document.createElementNS(namespace, 'svg');
        icon.setAttribute('viewBox', '0 0 30 27');
        icon.setAttribute('aria-hidden', 'true');
        const path = (tag, properties) => {
            const node = document.createElementNS(namespace, tag);
            for (const [key, value] of Object.entries(properties)) node.setAttribute(key, value);
            icon.append(node);
        };
        path('rect', {x: '2', y: '2', width: '26', height: '23', rx: '2', class: 'documented-port-face'});
        if (/^(?:Q?SFP)/i.test(type)) {
            path('rect', {x:'5', y:'6', width:'20', height:'14', fill:'#15191e'});
            path('path', {d:'M8 10H22M10 16H20', stroke:'#b1bdc9', 'stroke-width':'2'});
        } else if (type && /(?:RJ.?45|ETHERNET)/i.test(type)) {
            path('path', {d: 'M6 6H24V18H19V22H11V18H6Z', fill: '#15191e'});
            path('path', {d: 'M9 6V11M12 6V11M15 6V11M18 6V11M21 6V11', stroke: '#b8a779', 'stroke-width': '1.3'});
        } else {
            path('rect', {x:'6', y:'6', width:'18', height:'15', rx:'2', fill:'#242c37'});
        }
        return icon;
    }

    function describePort(port, details) {
        const label = port.label || 'Port ' + port.number;
        const fragment = document.createDocumentFragment();
        fragment.append(element('h4', label));
        const list = element('dl', '', {class: 'documented-port-details'});
        for (const [caption, value] of [
            ['Network Connection', details?.connection],
            ['Untagged VLAN', details?.untagged],
            ['Tagged VLANs', details?.tagged],
            ['PoE Power', details?.poe],
        ]) {
            list.append(element('dt', caption), element('dd', value || notRecorded));
        }
        fragment.append(list);
        return fragment;
    }

    function approvedPortArtwork(descriptor, count) {
        const source = descriptor && window.CaffootEquipmentGraphics?.svg(descriptor);
        if (!source) return null;
        // Only the local, approved artwork definitions supply markup here.
        const frame = element('div', '', {class: 'documented-port-artwork'});
        frame.innerHTML = source;
        const svg = frame.querySelector('svg');
        const ports = svg && [...svg.querySelectorAll('g[data-art-port]')];
        if (!ports || ports.length !== count) return null;
        svg.setAttribute('aria-hidden', 'true');
        const {width, height} = svg.viewBox.baseVal;
        const slots = new Map();
        let narrowWidth = 0;
        for (const group of ports) {
            const face = group.querySelector('rect');
            const number = Number(group.dataset.artPort);
            if (!face || !Number.isSafeInteger(number) || number < 1 || number > count || slots.has(number)) return null;
            let x = 0, y = 0;
            for (let current = group; current !== svg; current = current.parentElement) {
                const offset = current.getAttribute('transform');
                if (!offset) continue;
                const match = /^translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\)$/.exec(offset);
                if (!match) return null;
                x += Number(match[1]);
                y += Number(match[2]);
            }
            const w = face.width.baseVal.value, h = face.height.baseVal.value;
            const label = group.querySelector('text');
            if (!w || !h || !label) return null;
            const hitW = w + 4, hitH = h + 4;
            slots.set(number, {group, face, label, w, h,
                left: (x + face.x.baseVal.value - 2) / width * 100,
                top: (y + face.y.baseVal.value - 2) / height * 100,
                width: hitW / width * 100, height: hitH / height * 100});
            narrowWidth = Math.max(narrowWidth, Math.ceil(24 * width / hitW), Math.ceil(24 * width / hitH));
        }
        frame.style.setProperty('--artwork-port-min-width', narrowWidth + 'px');
        return {frame, slots};
    }

    function styleArtworkPort(button, slot, record, patch) {
        const {group, face, label, w, h, left, top, width, height} = slot;
        label.textContent = String(record.number);
        if (!patch && !/(?:RJ.?45|ETHERNET)/i.test(record.type || '')) {
            // The original panel is decorative; use the shared connector icon for other recorded types and neutral ports.
            const connector = portIcon(record.type || '');
            connector.setAttribute('x', face.getAttribute('x') || '0');
            connector.setAttribute('y', face.getAttribute('y') || '0');
            connector.setAttribute('width', String(w));
            connector.setAttribute('height', String(h));
            for (const path of group.querySelectorAll(':scope > path')) path.remove();
            face.replaceWith(connector);
            if (record.colour) connector.style.setProperty('--recorded-port-colour', record.colour);
        } else if (record.colour) {
            face.setAttribute('fill', record.colour);
        }
        button.classList.add('documented-artwork-port');
        for (const [property, value] of Object.entries({left, top, width, height}))
            button.style.setProperty(property, value + '%');
    }

    function renderSchematic(root, {name, count, portAt, selectPort, portsPerRow, physical = false, selection, onSelection, artwork}) {
        if (!Number.isSafeInteger(count) || count < 1) return;
        const face = element('section', '', {class: 'documented-port-schematic' + (physical ? ' documented-physical-face' : ''), 'aria-label': name});
        const heading = element('div', '', {class: 'documented-port-heading'});
        heading.append(element('strong', name), element('span', count + (count === 1 ? ' Port' : ' Ports')));
        const grid = element('div', '', {class: 'documented-port-grid'});
        if (portsPerRow) {
            grid.classList.add('documented-port-grid-fixed');
            grid.style.setProperty('--ports-per-row', portsPerRow);
            grid.tabIndex = 0;
            grid.setAttribute('aria-label', 'Port Layout');
            grid.setAttribute('role', 'group');
        }
        const details = element('div', '', {class: 'documented-port-summary'});
        const paging = element('div', '', {class: 'documented-port-paging'});
        let selected = 0;
        let start = 1;
        let currentPage;
        let generation = 0;
        function show() {
            const end = Math.min(count, start + pageSize - 1);
            grid.replaceChildren();
            const art = start === 1 && end === count ? approvedPortArtwork(artwork, count) : null;
            grid.classList.toggle('documented-port-grid-artwork', !!art);
            if (art) grid.append(art.frame);
            currentPage = new Map();
            for (let position = start; position <= end; position++) {
                const record = portAt(position);
                if (!record) continue;
                const label = record.label || 'Port ' + record.number;
                const button = element('button', '', {
                    type: 'button', class: 'documented-port-tile', 'aria-label': label,
                    'aria-pressed': String(selection ? selection.has(position) : selected === position),
                });
                if (art) styleArtworkPort(button, art.slots.get(position), record, artwork.type === 'patch');
                else {
                    button.append(portIcon(physical ? record.type || '' : record.type || 'RJ45'), element('span', String(record.number)));
                    if (record.colour) button.style.setProperty('--recorded-port-colour', record.colour);
                }
                button.addEventListener('click', async event => {
                    if (selection) {
                        if (event.shiftKey && selected) {
                            // Keep range operations bounded to the currently displayed page.
                            const first = Math.max(start, Math.min(selected, position));
                            const last = Math.min(end, Math.max(selected, position));
                            for (let value = first; value <= last; value++) selection.add(value);
                        } else if (selection.has(position)) selection.delete(position);
                        else selection.add(position);
                        selected = position;
                        for (const [number, tile] of currentPage)
                            tile.setAttribute('aria-pressed', String(selection.has(number)));
                        onSelection?.(position);
                        return;
                    }
                    const active = ++generation;
                    currentPage.get(selected)?.setAttribute('aria-pressed', 'false');
                    selected = position;
                    button.setAttribute('aria-pressed', 'true');
                    details.replaceChildren(describePort(record));
                    try {
                        const updateSummary = value => {
                            if (active === generation && value) details.replaceChildren(describePort(record, value));
                        };
                        const value = await selectPort(record, button, updateSummary);
                        updateSummary(value);
                    } catch (error) {
                        if (active === generation) details.append(element('p', error.message, {role: 'alert'}));
                    }
                });
                (art ? art.frame : grid).append(button);
                currentPage.set(position, button);
            }
            if (count > pageSize) {
                range.textContent = start + '–' + end + ' of ' + count;
                previous.disabled = start === 1;
                next.disabled = end === count;
            }
        }
        const previous = element('button', 'Previous Ports', {type: 'button', class: 'btn btn-outline'});
        const next = element('button', 'Next Ports', {type: 'button', class: 'btn btn-outline'});
        const range = element('span', '', {role: 'status'});
        previous.addEventListener('click', () => { start = Math.max(1, start - pageSize); show(); });
        next.addEventListener('click', () => { if (start + pageSize <= count) start += pageSize; show(); });
        if (count > pageSize) paging.append(previous, range, next);
        face.append(heading, grid, paging);
        root.replaceChildren(face, element('p', 'Select a port to view its details.', {class: 'sub'}), details);
        show();
        return {
            refreshSelection(clearAnchor = false) {
                if (clearAnchor) selected = 0;
                for (const [number, tile] of currentPage)
                    tile.setAttribute('aria-pressed', String(selection.has(number)));
            }
        };
    }

    function renderPatchPath(root, {panel, port, connections}) {
        const list = element('ol', '', {class: 'documented-patch-path'});
        const ends = connections.slice(0, 2);
        const ordered = [ends[0], {equipment: panel, port}, ends[1]];
        for (const [index, item] of ordered.entries()) {
            const position = index === 1 ? 'Patch Panel' : 'Connection';
            const label = item ? item.equipment : notRecorded;
            const node = element('li', '', {class: 'documented-patch-position', 'aria-label': position});
            const tile = element('div', '', {class: 'documented-patch-tile'});
            if (item?.socket) tile.classList.add('documented-patch-socket');
            if (item) node.dataset.documented = 'true';
            tile.append(element('span', label));
            if (item && !item.socket) tile.append(portIcon());
            if (item?.socket) tile.append(element('span', '', {class: 'documented-wall-icon', 'aria-hidden': 'true'}));
            node.append(tile, element('span', item?.port || (item ? notRecorded : '')));
            list.append(node);
        }
        const status = ends.length === 2 ? 'Complete Documented Path' : 'Incomplete Documented Path';
        root.replaceChildren(element('h4', panel + ' — ' + port), list,
            element('p', status, {class: 'documented-patch-status', 'data-complete': String(ends.length === 2)}),
            element('p', 'Automatically generated from existing connections.', {class: 'sub'}));
    }

    function labelledControl(caption, control) {
        const field = element('div', '', {class: 'device-review-field'});
        control.id = 'network-port-field-' + ++portControlIndex;
        field.append(element('label', caption, {for: control.id}), control);
        return field;
    }

    function labelledSelect(caption, choices) {
        const select = element('select', '', {class: 'select input', 'aria-label': caption});
        for (const [value, title] of choices) select.add(element('option', title, {value}));
        return {label: labelledControl(caption, select), select};
    }

    function fieldset(title) {
        const section = element('fieldset', '', {class: 'form-section-card documented-port-fieldset'});
        section.append(element('legend', title));
        return section;
    }

    function renderPortForm(root, options) {
        const {
            equipment, port, portType, endpoint, candidates = [], locations = [],
            sockets = [], vlans = [], currentCable = null, currentTarget = null, currentMembership = null,
            canEditConnection = true, canEditMembership = true, canProvidePoe = false, canAddSocket = false,
            addSocket, save, cancel, inline = false,
        } = options;
        const form = element(inline ? 'section' : 'form', '', {class: 'documented-port-form'});
        const title = element('h3', port);
        const caption = element('p', [equipment, inventory?.displayInterfaceType?.(portType) ?? portType]
            .filter(Boolean).join(' · '), {class: 'sub'});
        const error = element('span', '', {role: 'alert', class: 'form-error documented-port-error device-editor-field-error',
            id: 'network-port-error-' + ++portFormIndex});
        error.hidden = true;
        const formError = element('span', '', {role: 'alert', class: 'form-error documented-port-error device-editor-field-error'});
        formError.hidden = true;
        form.append(title, caption, formError, error);

        const connection = fieldset('Network Connection');
        const connectionType = labelledSelect('Connection Type', [
            ['', notRecorded], ['equipment', 'Equipment'], ['socket', 'Wall Socket'],
        ]);
        const targetEquipment = labelledSelect('Connected To', [
            ['', 'Select Equipment'], ...candidates.map(item => [item.id, item.label]),
        ]);
        const targetPort = labelledSelect('Port', [['', 'Select Port']]);
        // This finite, pageable selector remains native. Keep its option and
        // focus behaviour independent of the shared long-list search overlay.
        targetPort.select.dataset.caffootSearch = 'native';
        const portPages = element('div', '', {class: 'documented-port-paging'});
        const previousPorts = element('button', 'Previous Ports', {type: 'button', class: 'btn btn-outline'});
        const nextPorts = element('button', 'Next Ports', {type: 'button', class: 'btn btn-outline'});
        const portRange = element('span', '', {role: 'status'});
        portPages.append(previousPorts, portRange, nextPorts);
        let portStart = 1;
        let currentPorts = [];

        const location = labelledSelect('Location', [
            ['', 'Select Location'], ...locations.map(item => [item.id, item.name]),
        ]);
        const socketSearch = element('input', '', {class: 'input', type: 'search', maxlength: '100'});
        const socketLabel = labelledControl('Socket Reference', socketSearch);
        const socketOptions = labelledSelect('Matching Sockets', [['', 'Select Socket']]);
        // Socket Reference already supplies its own live search.
        socketOptions.select.dataset.caffootSearch = 'native';
        const add = element('button', 'Add Socket', {type: 'button', class: 'btn btn-outline'});
        let clearFieldError;
        let revalidateFieldError;
        function reportFormError(message) {
            formError.textContent = message;
            formError.hidden = !message;
        }
        function showErrors(message, control, stillInvalid) {
            clearFieldError?.();
            if (!control) {
                reportFormError(message);
                return;
            }
            reportFormError('');
            error.textContent = message;
            error.hidden = false;
            const field = control.closest('.device-review-field');
            control.before(error);
            const describedBy = control.getAttribute('aria-describedby');
            const invalid = control.getAttribute('aria-invalid');
            control.setAttribute('aria-describedby', [describedBy, error.id].filter(Boolean).join(' '));
            control.setAttribute('aria-invalid', 'true');
            clearFieldError = () => {
                if (describedBy === null) control.removeAttribute('aria-describedby');
                else control.setAttribute('aria-describedby', describedBy);
                if (invalid === null) control.removeAttribute('aria-invalid');
                else control.setAttribute('aria-invalid', invalid);
                error.textContent = '';
                error.hidden = true;
                clearFieldError = revalidateFieldError = undefined;
            };
            revalidateFieldError = () => {
                if (!stillInvalid()) clearFieldError?.();
            };
            if (inventory?.focusControl) inventory.focusControl(control);
            else control.focus();
            field.scrollIntoView({block: 'nearest', inline: 'nearest'});
        }
        function portFieldError(message, control, stillInvalid) {
            const failure = Error(message);
            failure.showPortFieldError = () => showErrors(message, control, stillInvalid);
            return failure;
        }
        function updatePortChoices() {
            const record = candidates.find(item => item.id === targetEquipment.select.value);
            const count = record?.numbered?.count || 0;
            currentPorts = [...(record?.ports || []), ...(record?.numbered?.ports(portStart) || [])];
            targetPort.select.replaceChildren(element('option', 'Select Port', {value: ''}));
            for (const item of currentPorts) targetPort.select.add(element('option', item.label, {value: item.id}));
            previousPorts.disabled = portStart === 1;
            nextPorts.disabled = portStart + pageSize > count;
            portPages.hidden = count <= pageSize || connectionType.select.value !== 'equipment';
            portRange.textContent = count ? portStart + '–' + Math.min(count, portStart + pageSize - 1) + ' of ' + count : '';
        }
        function updateSocketChoices(preferred = socketOptions.select.value) {
            const search = socketSearch.value.trim().toLocaleLowerCase('en-GB');
            socketOptions.select.replaceChildren(element('option', 'Select Socket', {value: ''}));
            for (const item of sockets) {
                if (item.locationId !== location.select.value ||
                    !item.reference.toLocaleLowerCase('en-GB').includes(search)) continue;
                const label = item.status ? item.reference + ' — ' + item.status : item.reference;
                socketOptions.select.add(element('option', label, {value: item.id}));
            }
            if ([...socketOptions.select.options].some(option => option.value === preferred)) {
                socketOptions.select.value = preferred;
            }
            add.disabled = !location.select.value || !socketSearch.value.trim();
        }
        function updateConnectionType() {
            const type = connectionType.select.value;
            for (const target of [targetEquipment, targetPort]) target.label.hidden = type !== 'equipment';
            for (const target of [location.label, socketLabel, socketOptions.label]) target.hidden = type !== 'socket';
            add.hidden = type !== 'socket' || !canAddSocket || typeof addSocket !== 'function';
            updatePortChoices();
        }
        connectionType.select.addEventListener('change', updateConnectionType);
        targetEquipment.select.addEventListener('change', () => { portStart = 1; updatePortChoices(); });
        previousPorts.addEventListener('click', () => { portStart = Math.max(1, portStart - pageSize); updatePortChoices(); });
        nextPorts.addEventListener('click', () => { portStart += pageSize; updatePortChoices(); });
        location.select.addEventListener('change', () => updateSocketChoices(''));
        socketSearch.addEventListener('input', () => updateSocketChoices());
        add.addEventListener('click', async () => {
            const selectedLocation = locations.find(item => item.id === location.select.value);
            if (!selectedLocation) return;
            const reference = socketSearch.value.trim();
            add.disabled = true;
            try {
                const recorded = await addSocket(selectedLocation.name, reference);
                if (!recorded?.id) throw Error('Unable to add this socket.');
                sockets.push(recorded);
                socketSearch.value = '';
                updateSocketChoices(recorded.id);
                socketOptions.select.focus();
                revalidateFieldError?.();
                reportFormError('');
            } catch (failure) {
                reportFormError(failure.message);
                updateSocketChoices();
            }
        });
        if (currentTarget) {
            connectionType.select.value = currentTarget.kind;
            targetEquipment.select.value = currentTarget.equipmentId || '';
            location.select.value = currentTarget.locationId || '';
        }
        if (currentTarget?.number) portStart = Math.floor((currentTarget.number - 1) / pageSize) * pageSize + 1;
        updateSocketChoices(currentTarget?.socketId || '');
        updateConnectionType();
        targetPort.select.value = currentTarget?.portId || '';
        if (canEditConnection) {
            connection.append(connectionType.label, targetEquipment.label, targetPort.label, portPages, location.label,
                socketLabel, socketOptions.label, add);
            form.append(connection);
        }

        const memberSection = fieldset('VLAN Membership');
        const rules = [['not-recorded', notRecorded], ['not-a-member', 'Not A Member']];
        const untagged = labelledSelect('Untagged VLAN', [...rules, ...vlans.map(item => [item.id, item.label])]);
        const tagged = labelledSelect('Tagged VLANs', [...rules, ['selected', 'Select VLANs']]);
        const choices = element('div', '', {class: 'documented-tagged-vlans'});
        const selected = new Set(currentMembership?.taggedVlanIds || []);
        const vlanChoices = vlans.map(item => {
            const label = element('label', item.label, {class: 'device-review-checkbox'});
            const input = element('input', '', {type: 'checkbox'});
            label.prepend(input);
            choices.append(label);
            return {item, input};
        });
        for (const {item, input} of vlanChoices) {
            input.checked = selected.has(item.id);
            input.addEventListener('change', () => input.checked ? selected.add(item.id) : selected.delete(item.id));
        }
        untagged.select.value = currentMembership?.untaggedVlanId || currentMembership?.untaggedState || 'not-recorded';
        tagged.select.value = currentMembership?.taggedState || 'not-recorded';
        function updateMembershipChoices() {
            choices.hidden = tagged.select.value !== 'selected';
            for (const {item, input} of vlanChoices) {
                input.disabled = untagged.select.value === item.id;
                input.checked = !input.disabled && selected.has(item.id);
            }
        }
        untagged.select.addEventListener('change', updateMembershipChoices);
        tagged.select.addEventListener('change', updateMembershipChoices);
        // Clear a field error only after its recorded condition no longer applies.
        form.addEventListener('change', () => revalidateFieldError?.());
        updateMembershipChoices();
        if (canEditMembership) {
            memberSection.append(untagged.label, tagged.label, choices);
            form.append(memberSection);
        }

        const power = fieldset('Power');
        const poeLabel = element('label', 'Provides PoE Power', {class: 'device-review-checkbox'});
        const poe = element('input', '', {type: 'checkbox'});
        poe.checked = !!currentCable && currentCable.poeSource === options.currentPortId;
        poeLabel.prepend(poe);
        power.append(poeLabel);
        if (canEditConnection && canProvidePoe) form.append(power);
        const actions = element('div', '', {class: 'form-actions'});
        const cancelButton = element('button', 'Cancel', {class: 'btn btn-outline', type: 'button'});
        cancelButton.addEventListener('click', cancel);
        const submit = element('button', 'Save', {class: 'btn btn-primary', type: 'submit'});
        actions.append(cancelButton, submit);
        if (!inline) form.append(actions);
        function selectedTarget() {
            const type = connectionType.select.value;
            if (type === 'equipment') {
                return currentPorts.find(item => item.id === targetPort.select.value)?.endpoint;
            }
            const selectedSocket = sockets.find(item => item.id === socketOptions.select.value);
            return type === 'socket' && selectedSocket ? {kind: 'socket', socketId: selectedSocket.id} : null;
        }
        function selectedTaggedVlanIds() {
            return [...selected].filter(id => id !== untagged.select.value).sort();
        }
        function payloadForPort() {
            const payload = {endpoint};
            if (canEditConnection) {
                const type = connectionType.select.value;
                const target = selectedTarget();
                if (type === 'equipment' && !target) {
                    if (!targetEquipment.select.value) throw portFieldError('Choose equipment.', targetEquipment.select,
                        () => connectionType.select.value === 'equipment' && !targetEquipment.select.value);
                    throw portFieldError('Choose a port.', targetPort.select,
                        () => connectionType.select.value === 'equipment' && !selectedTarget());
                }
                if (type === 'socket' && !target) {
                    if (!location.select.value) throw portFieldError('Choose a Location.', location.select,
                        () => connectionType.select.value === 'socket' && !location.select.value);
                    throw portFieldError('Choose a socket.', socketOptions.select,
                        () => connectionType.select.value === 'socket' && !selectedTarget());
                }
                if (currentPortIsPoeSource() && !target && !currentCable)
                    throw portFieldError('Choose a connection before recording PoE power.', connectionType.select,
                        () => currentPortIsPoeSource() && !selectedTarget() && !currentCable);
                if (target || currentCable) {
                    const sameTarget = type === currentTarget?.kind && (type === 'equipment' ?
                        targetPort.select.value === currentTarget.portId && targetEquipment.select.value === currentTarget.equipmentId :
                        socketOptions.select.value === currentTarget.socketId);
                    const source = currentPortIsPoeSource() ? 'a' : sameTarget && currentCable?.poeSource ?
                        (currentCable.poeSource !== options.currentPortId ? 'b' : canProvidePoe ? null : 'a') : null;
                    const recorded = currentCable?.poeSource ?
                        (currentCable.poeSource === options.currentPortId ? 'a' : 'b') : null;
                    if (!sameTarget || recorded !== source)
                        payload.connection = {endpoint: target, poeSource: target ? source : null, expected: currentCable};
                }
            }
            if (canEditMembership) {
                const chosen = untagged.select.value;
                const untaggedState = rules.some(([key]) => key === chosen) ? chosen : 'selected';
                const taggedState = tagged.select.value;
                const taggedVlanIds = selectedTaggedVlanIds();
                if (taggedState === 'selected' && !taggedVlanIds.length)
                    throw portFieldError('Select at least one tagged VLAN.', tagged.select,
                        () => tagged.select.value === 'selected' && !selectedTaggedVlanIds().length);
                payload.vlanMembership = {
                    expected: currentMembership || undocumentedMembership,
                    record: {
                        untaggedState, untaggedVlanId: untaggedState === 'selected' ? chosen : null,
                        taggedState, taggedVlanIds: taggedState === 'selected' ? taggedVlanIds : [],
                    },
                };
            }
            if (inline && payload.vlanMembership) {
                const {expected, record} = payload.vlanMembership;
                const sorted = [...expected.taggedVlanIds].sort();
                if (['untaggedState','untaggedVlanId','taggedState'].every(key => expected[key] === record[key]) &&
                    sorted.length === record.taggedVlanIds.length &&
                    sorted.every((value,index) => value === record.taggedVlanIds[index]))
                    delete payload.vlanMembership;
            }
            return payload.connection || payload.vlanMembership ? payload : null;
        }
        form.portPayload = payloadForPort;
        if (!inline) form.addEventListener('submit', async event => {
            event.preventDefault();
            let payload;
            try { payload = payloadForPort(); }
            catch (failure) {
                if (failure.showPortFieldError) failure.showPortFieldError();
                else showErrors(failure.message);
                return;
            }
            if (!payload) return cancel();
            showErrors('');
            if (form.dataset.saving === 'true') return;
            form.dataset.saving = 'true';
            cancelButton.disabled = submit.disabled = true;
            try {
                await save(payload);
            } catch (failure) {
                showErrors(failure.message);
            } finally {
                cancelButton.disabled = submit.disabled = false;
                delete form.dataset.saving;
            }
        });
        function currentPortIsPoeSource() {
            return canProvidePoe && poe.checked;
        }
        root.replaceChildren(form);
        return form;
    }

    let inventory;
    const configure = options => { inventory = options; };

    async function request(path, data) {
        const body = data && {method: 'POST', body: JSON.stringify(data), headers: {
            'Content-Type': 'application/json', 'X-CSRF-Token': inventory.csrf,
        }};
        const response = await fetch('/api/inventory/' + path, {cache: 'no-store', ...body});
        const payload = await response.json();
        if (!response.ok) throw Error(payload.error || 'Unable to load the documented connections.');
        return payload;
    }

    function stableEndpoint(graph, descriptor) {
        if (typeof descriptor === 'string') return graph.endpoints.find(row => row.id === descriptor);
        const match = graph.endpoints.find(row => {
            if (descriptor.kind === 'ordinary') return row.ordinary && row.deviceId === descriptor.deviceId;
            if (descriptor.kind === 'interface') return row.deviceId === descriptor.deviceId &&
                row.interfaceId === descriptor.interfaceId;
            if (descriptor.kind === 'physical') return row.deviceId === descriptor.deviceId &&
                (row.physicalPosition === descriptor.position || row.kind === 'physical' && row.position === descriptor.position);
            if (row.kind !== descriptor.kind) return false;
            return row.kind === 'group' ? row.deviceId === descriptor.deviceId &&
                row.groupId === descriptor.groupId && row.position === descriptor.position &&
                (descriptor.number === undefined || row.number === descriptor.number) :
                row.kind === 'patch' ? row.accessoryId === descriptor.accessoryId && row.position === descriptor.position :
                row.kind === 'socket' ? row.socketId === descriptor.socketId :
                row.deviceId === descriptor.deviceId && row.position === descriptor.position;
        });
        return match || (descriptor.kind === 'group' && descriptor.number !== undefined ?
            graph.endpoints.find(row => row.deviceId === descriptor.deviceId && row.physicalPosition === descriptor.number) :
            undefined);
    }

    function groupPortOwner(groups, deviceId) {
        let count = 0;
        const ranges = [];
        for (const group of groups.map(row => ({...row, first: Number(row.firstPortNumber), count: Number(row.count)}))
            .filter(row => Number.isSafeInteger(row.first) && row.first > 0 &&
                Number.isSafeInteger(row.count) && row.count > 0 &&
                Number.isSafeInteger(row.first + (row.count - 1)))
            .sort((a, b) => a.first - b.first)) {
            const previous = ranges.at(-1);
            if (previous && previous.first + (previous.count - 1) >= group.first) return null;
            ranges.push({...group, offset: count});
            count += group.count;
        }
        if (!count) return null;
        return {
            count,
            previewRanges() {
                return ranges.map(row => ({start:row.offset + 1, end:row.offset + row.count,
                    first:row.first, type:row.portType}));
            },
            display(index) {
                const group = ranges.find(row => row.offset < index && index - row.offset <= row.count);
                if (!group) return null;
                const position = index - group.offset;
                const number = group.first + (position - 1);
                return {number, label: 'Port ' + number, type: group.portType,
                    endpoint: {kind: 'group', deviceId, groupId: group.id, position, number}};
            },
            index(groupId, position) {
                const group = ranges.find(row => row.id === groupId);
                return group && position > 0 && position <= group.count ? group.offset + position : null;
            },
        };
    }

    const portColours = ['#6394ba', '#69ab94', '#cf9856', '#a897cc', '#ca91ac'];
    function physicalPortOwner(device, groups, graph, changes = new Map()) {
        if (inventory?.hasPhysicalPortCount?.(device) === false) return null;
        const count = Number(device.typeDetails?.portCount);
        if (!Number.isSafeInteger(count) || count < 1) return null;
        const rows = new Map((graph?.physicalPorts || []).filter(row => row.deviceId === device.id)
            .map(row => [row.position, row]));
        const ranges = groups.flatMap(group => {
            const start = Number(group.firstPortNumber), length = Number(group.count);
            if (!Number.isSafeInteger(start) || start < 1 || !Number.isSafeInteger(length) || length < 1 || start > count)
                return [];
            return [{id:group.id, start, end:start + Math.min(length - 1, count - start)}];
        });
        function confirmedGroup(number) {
            const matches = ranges.filter(row => row.start <= number && number <= row.end);
            return matches.length === 1 ? matches[0].id : null;
        }
        function recordedGroup(number) {
            return rows.has(number) ? rows.get(number).groupId : confirmedGroup(number);
        }
        function membershipRanges() {
            const ports = [...new Set([...rows.keys(), ...changes.keys()])].filter(number => number >= 1 && number <= count);
            const boundaries = [...new Set([1, count + 1, ...ranges.flatMap(row => [row.start, row.end + 1]),
                ...ports.flatMap(number => [number, number + 1])])].sort((a, b) => a - b);
            return boundaries.slice(1).map((end, index) => {
                const start = boundaries[index];
                return {start, end: end - 1, id: changes.has(start) ? changes.get(start).groupId : recordedGroup(start)};
            });
        }
        return {
            count, recordedGroup,
            previewRanges() {
                return membershipRanges().map(row => ({start:row.start, end:row.end, first:row.start,
                    type:groups.find(group => group.id === row.id)?.portType}));
            },
            groupCounts() {
                const counts = new Map(groups.map(group => [group.id, 0]));
                for (const {start, end, id} of membershipRanges())
                    if (counts.has(id)) counts.set(id, counts.get(id) + (end - start + 1));
                return counts;
            },
            groupRanges(groupId) {
                return membershipRanges().filter(row => row.id === groupId).map(row => [row.start, row.end]);
            },
            display(number) {
                if (number < 1 || number > count) return null;
                const groupId = changes.has(number) ? changes.get(number).groupId : this.recordedGroup(number);
                const index = groups.findIndex(group => group.id === groupId);
                return {number, label: 'Port ' + number, type: groups[index]?.portType,
                    colour: index < 0 ? '' : portColours[index % portColours.length],
                    endpoint: {kind: 'physical', deviceId: device.id, position: number}};
            },
            index(kind, position) { return position > 0 && position <= count ? position : null; },
        };
    }

    function injectorPortOwner(device) {
        const value = device.typeDetails?.poeChannelCount;
        const channels = typeof value === 'string' && /^[0-9]{1,16}$/.test(value) ? Number(value) : value;
        if (!Number.isSafeInteger(channels) || channels < 1 || !Number.isSafeInteger(channels * 2)) return null;
        return {
            count:channels * 2,
            display(index) {
                const kind = index % 2 ? 'injector-in' : 'injector-out';
                const position = Math.ceil(index / 2);
                return {label:endpointLabel({kind, position}), endpoint:{kind, deviceId:device.id, position}};
            },
            index(kind, position) {
                return position > 0 && position <= channels ? position * 2 - Number(kind === 'injector-in') : null;
            },
        };
    }

    function numberedPortId(endpoint) {
        return (endpoint.groupId || endpoint.kind) + ':' + endpoint.position;
    }

    function endpointLabel(row) {
        const value = row.kind === 'group' ? row.number : row.position;
        if (row.interface) return row.interface;
        if (!value) return 'Port Number Not Recorded';
        const prefix = {'injector-in': 'Data In', 'injector-out': 'PoE Out'}[row.kind] || 'Port';
        return prefix + ' ' + value;
    }

    function listedEnd(row) {
        return row?.kind === 'socket' ? row.location + ' · ' + row.reference :
            row ? [row.equipment, endpointLabel(row)].filter(Boolean).join(' · ') : '';
    }

    function touching(graph, id) {
        return id ? graph.cables.filter(row => row.endpointA === id || row.endpointB === id) : [];
    }

    function otherEnd(graph, cable, id) {
        return graph.endpoints.find(row => row.id === (cable.endpointA === id ? cable.endpointB : cable.endpointA));
    }

    function locateMembership(graph, id) {
        return id ? graph.vlanMemberships?.[id] : undefined;
    }

    function vlanLabel(vlan) {
        return [vlan.number, vlan.name, vlan.scope].filter(Boolean).join(' — ');
    }

    function membershipLabel(state, values) {
        return state === 'not-a-member' ? 'Not A Member' : state === 'selected' && values.length ?
            values.map(vlanLabel).join(', ') : notRecorded;
    }

    function portSummary(graph, descriptor) {
        const endpoint = stableEndpoint(graph, descriptor);
        const cables = touching(graph, endpoint?.id);
        const membership = locateMembership(graph, endpoint?.id);
        const vlans = inventory.vlans();
        return {
            connection: cables.map(cable => listedEnd(otherEnd(graph, cable, endpoint.id))).filter(Boolean).join(', '),
            untagged: membershipLabel(membership?.untaggedState, vlans.filter(row => row.id === membership?.untaggedVlanId)),
            tagged: membershipLabel(membership?.taggedState, vlans.filter(row => membership?.taggedVlanIds.includes(row.id))),
            poe: cables.some(cable => cable.poeSource === endpoint.id) ? 'Provides PoE Power' :
                (graph.poePaths || []).some(path => path[3] === endpoint?.id) ? 'Receives PoE Power' : notRecorded,
        };
    }

    function supportsOrdinaryConnection(device) {
        return device.type && !inventory.isVirtual(device) &&
            !['Switch', 'Layer 3 Switch', 'Router', 'Firewall'].includes(device.type) && !inventory.isInjector(device);
    }

    function portCandidates(graph, source, local, localDeviceId) {
        const targets = [];
        function available(descriptor) {
            const row = stableEndpoint(graph, descriptor);
            return !row || row.id !== local && (row.id === source || !touching(graph, row.id).length);
        }
        function endpoints(records, descriptor) {
            return records.filter(record => available(descriptor(record))).map(record => ({
                id: record.id, label: record.label, endpoint: descriptor(record),
            }));
        }
        if (inventory.canEdit('Devices')) {
            for (const device of inventory.devices()) {
                const hardware = inventory.hardware(device.id);
                if (inventory.isVirtual(device)) continue;
                const interfaces = (hardware.networkInterfaces || []).filter(row => row.name);
                const ports = endpoints(interfaces.map(row => ({id: row.id, label: row.name})),
                row => ({kind: 'interface', deviceId: device.id, interfaceId: row.id}));
                const physical = physicalPortOwner(device, hardware.portGroups || [], graph);
                const known = inventory.isInjector(device) ? injectorPortOwner(device) :
                    physical || groupPortOwner(hardware.portGroups || [], device.id);
                const numbered = known && {
                    count: known.count, index: known.index,
                    ports(start) {
                        const visible = [];
                        const remaining = Math.min(pageSize, known.count - start + 1);
                        for (let offset = 0; offset < remaining; offset++) {
                            const port = known.display(start + offset);
                            if (port && available(port.endpoint)) visible.push({
                                id: numberedPortId(port.endpoint),
                                label: port.label, endpoint: port.endpoint,
                            });
                        }
                        return visible;
                    },
                };
                const ordinary = {kind: 'ordinary', deviceId: device.id};
                const ordinaryExists = stableEndpoint(graph, ordinary);
                if (device.id !== localDeviceId && supportsOrdinaryConnection(device) &&
                        (ordinaryExists && ordinaryExists.id === source || !interfaces.length && !numbered) && available(ordinary))
                    ports.push({id: 'ordinary', label: notRecorded, endpoint: ordinary});
                const existing = graph.endpoints.find(row => row.id === source && row.deviceId === device.id &&
                    row.kind === 'group' && !row.physicalPosition && !row.interfaceId &&
                    (!row.number || physical || !known));
                if (existing) ports.push({id: existing.id, label: endpointLabel(existing), endpoint: existing.id});
                if (ports.length || numbered) targets.push({id: device.id, label: device.name, ports, numbered});
            }
        }
        if (inventory.canEdit('Racks')) {
            for (const accessory of inventory.accessories().filter(row => row.type === 'patch')) {
                const ports = [];
                for (let position = 1; position <= Math.min(Number(accessory.portCount) || 0, 100); position++) {
                    const descriptor = {kind: 'patch', accessoryId: accessory.id, position};
                    const row = stableEndpoint(graph, descriptor);
                    if (!row || row.id === source || touching(graph, row.id).length < 2) {
                        ports.push({id: accessory.id + ':' + position, label: 'Port ' + position, endpoint: descriptor});
                    }
                }
                if (ports.length) targets.push({id: accessory.id, label: accessory.name || 'Patch Panel', ports});
            }
        }
        return targets;
    }

    function openDocumentedPort(root, device, port, graph, button, onSaved, inline = false) {
        const stable = stableEndpoint(graph, port.endpoint);
        const currentCable = touching(graph, stable?.id)[0] || null;
        const remote = currentCable && otherEnd(graph, currentCable, stable.id);
        const candidates = portCandidates(graph, remote?.id, stable?.id, device.id);
        if (stable) {
            for (const target of candidates) target.ports = target.ports.filter(item =>
                stableEndpoint(graph, item.endpoint)?.id !== stable.id);
        }
        const existingEquipment = remote && candidates.find(item => item.id === (remote.deviceId || remote.accessoryId));
        const existingPort = existingEquipment?.ports.find(item => stableEndpoint(graph, item.endpoint)?.id === remote.id);
        const sockets = (graph.sockets || []).filter(row => row.kind === 'network').map(row => ({...row}));
        const targetSocket = remote?.socketId && sockets.find(row => row.id === remote.socketId);
        const physicalPosition = remote?.physicalPosition || (remote?.kind === 'physical' ? remote.position : null);
        const savedIndex = ['group', 'physical', 'injector-in', 'injector-out'].includes(remote?.kind) &&
            existingEquipment?.numbered?.index(remote.groupId || remote.kind, physicalPosition || remote.position);
        const remotePickerKey = physicalPosition ? numberedPortId({kind:'physical', position:physicalPosition}) :
            remote && numberedPortId(remote);
        const currentTarget = targetSocket ? {kind: 'socket', locationId: targetSocket.locationId,
            socketId: targetSocket.id} : existingPort ? {kind: 'equipment',
            equipmentId: existingEquipment.id, portId: existingPort.id} : savedIndex ?
            {kind: 'equipment', equipmentId: existingEquipment.id, portId: remotePickerKey, number: savedIndex} : null;
        const locations = (graph.locations || []).map(row => ({...row, id: row.id || row.name}));
        const review = locateMembership(graph, stable?.id);
        const membership = review ? {
            untaggedState: review.untaggedState, untaggedVlanId: review.untaggedVlanId,
            taggedState: review.taggedState, taggedVlanIds: review.taggedVlanIds,
        } : null;
        const canEditConnection = !remote || !!currentTarget && inventory.canEdit(remote.kind === 'patch' ? 'Racks' : 'Devices');
        const canEditMembership = inventory.canRead('IPAM') && !review?.restricted &&
            ['interface', 'group', 'patch', 'physical', 'ordinary'].includes(stable?.kind || port.endpoint.kind);
        if (!canEditConnection && !canEditMembership) return;
        const close = () => { root.replaceChildren(); button?.focus({preventScroll: true}); };
        const form = renderPortForm(root, {
            equipment: device.name, port: inline ? 'Network — ' + port.label : port.label,
            portType: port.type, endpoint: stable ? stable.id : port.endpoint, inline,
            candidates, locations, sockets, currentCable, currentTarget, currentMembership: membership,
            currentPortId: stable?.id, canEditConnection, canEditMembership,
            canProvidePoe: inventory.canProvidePoe(device, port.endpoint), vlans: inventory.vlans().map(row => ({id: row.id, label: vlanLabel(row)})),
            canAddSocket: !inline && inventory.canEdit('Devices'),
            async addSocket(location, reference) {
                const response = await request('wall-sockets', {location, kind: 'network', references: [reference]});
                return {...response.sockets[0], locationId: locations.find(row => row.name === location)?.id || location};
            },
            async save(payload) {
                await request('network-port-details', payload);
                close();
                await onSaved?.();
            },
            cancel: close,
        });
        if (!inline) {
            inventory.rememberForm?.(form);
            form.querySelector('select, button')?.focus({preventScroll: true});
        }
        return form;
    }

    function devicePorts(device, groups, placement, editable) {
        if (!placement || !inventory || inventory.isVirtual(device)) return;
        const section = element('section', '', {class: 'device-details-section device-review-panel full'});
        section.append(element('h3', 'Network Ports'));
        const physical = physicalPortOwner(device, groups);
        const ports = physical || groupPortOwner(groups, device.id);
        if (!ports) return;
        const diagram = element('div');
        const editor = element('div');
        section.append(diagram, editor);
        placement.prepend(section);
        let model = ports;
        const artwork = physical ? {type: device.type, mountType: device.mountType, portCount: physical.count} : null;
        renderSchematic(diagram, {
            artwork,
            name: device.name, count: ports.count, physical: !!physical, portAt: number => model.display(number),
            async selectPort(port, button, updateSummary) {
                const graph = await request('connected-infrastructure');
                if (editable && editor.isConnected && button.getAttribute('aria-pressed') === 'true') {
                    openDocumentedPort(editor, device, port, graph, button, async () => {
                        // A successful write remains successful even if the read-back fails.
                        try { updateSummary(portSummary(await request('connected-infrastructure'), port.endpoint)); }
                        catch { updateSummary({connection:'Saved. Reselect the port to refresh its details.'}); }
                    });
                }
                return portSummary(graph, port.endpoint);
            },
        });
        if (physical) void request('connected-infrastructure').then(graph => {
            if (!diagram.isConnected || diagram.querySelector('[aria-pressed="true"]')) return;
            model = physicalPortOwner(device, groups, graph);
            renderSchematic(diagram, {
                artwork,
                name: device.name, count: model.count, physical: true, portAt: number => model.display(number),
                async selectPort(port) { return portSummary(await request('connected-infrastructure'), port.endpoint); },
            });
        }).catch(() => {});
        if (!diagram.childElementCount) section.remove();
    }

    async function openRecordedPort(root, {deviceId, portId, trigger, onSaved}) {
        if (!inventory?.canEdit('Devices')) return;
        const device = inventory.devices().find(row => row.id === deviceId);
        if (!device || inventory.isVirtual(device)) return;
        const graph = await request('connected-infrastructure');
        const endpoint = graph.endpoints.find(row => row.deviceId === deviceId && row.id === portId);
        if (!endpoint) throw Error('Open Device Details and select a documented network port.');
        const groupId = endpoint.physicalPosition ? endpoint.physicalGroupId : endpoint.groupId;
        const group = inventory.hardware(deviceId).portGroups?.find(row => row.id === groupId);
        openDocumentedPort(root, device, {
            label: endpointLabel(endpoint),
            type: group?.portType, endpoint: endpoint.id,
        }, graph, trigger, onSaved);
    }

    async function openRecordedPatchMembership(root, {accessoryId, portId, trigger, onSaved}) {
        if (!inventory?.canEdit('Racks') || !inventory.canRead('IPAM')) return;
        const graph = await request('connected-infrastructure');
        const port = graph.endpoints.find(row => row.kind === 'patch' && row.accessoryId === accessoryId && row.id === portId);
        if (!port) throw Error('Choose a documented patch panel port.');
        const currentMembership = locateMembership(graph, portId);
        if (currentMembership?.restricted) throw Error('VLAN membership is unavailable with your current access.');
        const close = () => { root.replaceChildren(); trigger.focus({preventScroll:true}); };
        const form = renderPortForm(root, {
            equipment:port.equipment, port:'Port '+port.position, endpoint:portId,
            canEditConnection:false, currentMembership,
            vlans:inventory.vlans().map(row => ({id:row.id, label:vlanLabel(row)})),
            async save(payload) {
                await request('network-port-details', payload);
                close();
                await onSaved?.();
            },
            cancel:close
        });
        inventory.rememberForm?.(form);
        form.querySelector('select')?.focus({preventScroll:true});
    }

    async function openInjectorPort(root, {deviceId, direction, position, trigger, onSaved}) {
        const device = inventory?.devices().find(row => row.id === deviceId && inventory.isInjector(row));
        if (!device || !inventory.canEdit('Devices') || !['in', 'out'].includes(direction) ||
                !Number.isSafeInteger(position) || position < 1) return;
        const endpoint = {kind: direction === 'in' ? 'injector-in' : 'injector-out', deviceId, position};
        const graph = await request('connected-infrastructure');
        openDocumentedPort(root, device, {
            label: (direction === 'in' ? 'Data In ' : 'PoE Out ') + position,
            type: 'Ethernet', endpoint,
        }, graph, trigger, onSaved);
    }

    function mountPreview(root, device, groups) {
        root.replaceChildren();
        const ports = groupPortOwner(groups, device.id);
        if (!ports || inventory?.isVirtual(device)) return;
        renderSchematic(root, {
            name: device.name || 'Network Equipment', count: ports.count, portAt: ports.display,
            selectPort(record) {
                if (!inventory?.canRead('Devices') || !device.id) return {};
                const {groupId, position, number} = record.endpoint;
                const saved = inventory.hardware(device.id).portGroups?.find(row => row.id === groupId);
                const base = Number(saved?.firstPortNumber), count = Number(saved?.count);
                if (!Number.isSafeInteger(base) || base < 1 || !Number.isSafeInteger(count) ||
                        position > count || base + (position - 1) !== number) return {};
                return request('connected-infrastructure').then(graph => portSummary(graph, record.endpoint));
            },
        });
    }

    function mountDevice(device, hardware, networking, renderPortGroups, renderPreviewPorts) {
        if (!inventory?.canRead('Devices') || inventory.isVirtual(device)) return;
        const record = inventory.hardware(device.id);
        const groups = record.portGroups || [];
        devicePorts(device, groups, hardware, false);
        const physical = physicalPortOwner(device, groups);
        if (!physical) {
            devicePorts(device, groups, networking, inventory.canEdit('Devices'));
            renderPortGroups?.();
        }
        const ordinary = supportsOrdinaryConnection(device);
        const graphReady = (physical || groups.length || ordinary) && request('connected-infrastructure');
        if (physical) {
            renderPreviewPorts?.(physical);
            void graphReady.then(graph => {
                const model = physicalPortOwner(device, groups, graph);
                renderPreviewPorts?.(model);
                if (hardware?.isConnected && groups.length)
                    renderPortGroups?.(model.groupCounts());
                if (!networking?.isConnected) return;
                const saved = graph.endpoints.filter(row => row.deviceId === device.id && row.physicalPosition);
                if (!saved.length) return;
                const summary = element('section', '', {class:'device-details-section device-review-panel full'});
                summary.append(element('h3', 'Documented Physical Ports'));
                for (const row of saved) {
                    const port = 'Port ' + row.physicalPosition;
                    const label = row.interface ? port + ' · ' + row.interface : port;
                    summary.append(describePort({label}, portSummary(graph, row.id)));
                }
                networking.append(summary);
            }).catch(() => {
                if (hardware?.isConnected && groups.length) renderPortGroups?.(null);
            });
        }
        const inputs = (record.networkInterfaces || []).filter(row => row.name);
        const numbered = groupPortOwner(groups, device.id);
        if (!physical) renderPreviewPorts?.(numbered);
        if (!networking || !inputs.length && !groups.length && !ordinary) return;
        const section = element('section', '', {class: 'device-details-section device-review-panel full'});
        const list = element('ul');
        const details = element('div', '', {class: 'documented-port-summary'});
        const editor = element('div');
        section.append(element('h3', 'Recorded Network Ports'), list, details, editor);
        let generation = 0;
        function addPort(port) {
            const row = element('li');
            const button = element('button', port.label, {type: 'button', class: 'btn btn-outline'});
            button.addEventListener('click', async () => {
                const active = ++generation;
                editor.replaceChildren();
                try {
                    const graph = await request('connected-infrastructure');
                    if (active !== generation || !editor.isConnected) return;
                    details.replaceChildren(describePort(port, portSummary(graph, port.endpoint)));
                    if (!stableEndpoint(graph, port.endpoint)?.physicalPosition && inventory.canEdit('Devices'))
                        openDocumentedPort(editor, device, port, graph, button);
                } catch (failure) {
                    if (active === generation) details.replaceChildren(element('p', failure.message, {role: 'alert'}));
                }
            });
            row.append(button);
            list.append(row);
        }
        function showRecordedPorts(graph) {
            if (!networking.isConnected) return;
            const mappedInterfaces = new Set(physical ? (graph?.endpoints || []).filter(row =>
                row.deviceId === device.id && row.physicalPosition && row.interfaceId).map(row => row.interfaceId) : []);
            for (const input of inputs) {
                if (!mappedInterfaces.has(input.id)) addPort({label: input.name, type: input.portType,
                    endpoint: {kind: 'interface', deviceId: device.id, interfaceId: input.id}});
            }
            for (const endpoint of (graph?.endpoints || []).filter(row => row.kind === 'group' &&
                    row.deviceId === device.id && !row.physicalPosition && !row.interfaceId &&
                    (!row.number || physical || !numbered))) {
                addPort({label: endpointLabel(endpoint), endpoint: endpoint.id});
            }
            const ordinaryEndpoint = graph?.endpoints.find(row => row.ordinary && row.deviceId === device.id);
            if (ordinaryEndpoint) {
                const summary = element('section', '', {class: 'device-details-section device-review-panel full'});
                summary.append(describePort({label: 'Network Connection'}, portSummary(graph, ordinaryEndpoint.id)));
                networking.append(summary);
            }
            if (list.childElementCount) networking.append(section);
        }
        if (graphReady) void graphReady.then(showRecordedPorts, () => showRecordedPorts());
        else showRecordedPorts();

    }

    function canViewPatch() {
        return !!inventory?.canRead('Racks');
    }

    function mountPatch(placement, accessory) {
        if (!placement || !canViewPatch() || accessory?.type !== 'patch') return;
        const region = element('section', '', {class: 'documented-patch-section'});
        const diagram = element('div');
        const path = element('div');
        region.append(element('h3', 'Documented Connections'), diagram, path);
        placement.append(region);
        renderSchematic(diagram, {
            name: accessory.name || 'Patch Panel', count: Number(accessory.portCount),
            portsPerRow: [24, 48].includes(Number(accessory.portCount)) ? 24 : undefined,
            artwork: {type: accessory.type, portCount: accessory.portCount},
            portAt(position) { return {number: position}; },
            async selectPort(port, button) {
                const graph = await request('connected-infrastructure');
                const endpoint = stableEndpoint(graph, {kind: 'patch', accessoryId: accessory.id, position: port.number});
                const connections = touching(graph, endpoint?.id).map(cable => otherEnd(graph, cable, endpoint.id))
                    .map(row => ({
                        equipment: row.kind === 'socket' ? row.location : row.equipment,
                        port: row.kind === 'socket' ? row.reference : endpointLabel(row),
                        socket: row.kind === 'socket',
                    }));
                if (path.isConnected && button.getAttribute('aria-pressed') === 'true') {
                    renderPatchPath(path, {panel: accessory.name || 'Patch Panel', port: 'Port ' + port.number, connections});
                }
                return portSummary(graph, endpoint?.id ?? {kind: 'patch', accessoryId: accessory.id, position: port.number});
            },
        });
    }

    window.caffootNetworkConnectivity = {configure, mountDevice, canViewPatch, mountPatch, mountPreview, openInjectorPort, openRecordedPort, openRecordedPatchMembership, renderSchematic, renderPatchPath, renderPortForm, physicalPortOwner, groupPortOwner, portIcon, supportsOrdinaryConnection, openDocumentedPort, readGraph: () => request('connected-infrastructure')};
})();
