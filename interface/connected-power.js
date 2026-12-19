/* Connected Infrastructure: record conventional power once and display documented endpoints. */
'use strict';
(function () {
    const notRecorded = 'Not Recorded';
    const schematicWindow = 24;
    const pickerWindow = 100;
    const escapeText = value => String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
    const batteryArt = '<svg viewBox="0 0 32 24" aria-hidden="true"><rect x="1" y="4" width="25" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M29 9 V15 M15 7 L10 13 H15 L13 17 L19 11 H14Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

    function button(label, key, art, status = '') {
        return `<button type="button" class="connected-power-endpoint" data-power-endpoint="${key}" aria-pressed="false">
            ${art}<span>${escapeText(label)}</span>${status ? `<small data-connected="${status === 'Connected'}">${escapeText(status)}</small>` : ''}
        </button>`;
    }

    function detailsRow(label, value) {
        return `<div class="connected-power-readout"><dt>${escapeText(label)}</dt><dd>${escapeText(value || notRecorded)}</dd></div>`;
    }

    function paging(page, pages, kind) {
        if (pages < 2) return '';
        return `<div class="connected-power-paging" data-power-paging="${kind}">
            <button class="btn btn-outline" type="button" data-power-page="-1"${page === 0 ? ' disabled' : ''}>Previous</button>
            <span role="status">Page ${page + 1} of ${pages}</span>
            <button class="btn btn-outline" type="button" data-power-page="1"${page + 1 === pages ? ' disabled' : ''}>Next</button>
        </div>`;
    }

    function mountSchematic(host, {
        kind, name, outletCount = 0, vertical = false, capacityText, feeds = [], sourceLabel, inputReadout, showName = true,
        channelCount = 0, inputCount = 0, connections = [], onEditInput, onDisconnectInput, onEditPort, onEditOutlet, initialEndpoint, summaryHost
    }) {
        if (!['UPS', 'PDU', 'PoE Injector'].includes(kind)) throw Error('Unsupported power schematic.');
        const injector = kind === 'PoE Injector';
        const graphics = window.CaffootEquipmentGraphics;
        const selectedDetails = new Map();
        const feedByOutlet = new Map(feeds.filter(feed => feed.outletNumber != null).map(feed => [feed.outletNumber, feed]));
        const connectionByEndpoint = new Map(connections.map(connection => [connection.endpoint, connection]));
        function injectorPort(direction, number) {
            const endpoint = `${direction}:${number}`;
            const label = (direction === 'in' ? 'Data In' : 'PoE Out') + (channelCount === 1 ? '' : ` ${number}`);
            const connection = connectionByEndpoint.get(endpoint);
            selectedDetails.set(endpoint, {
                label,
                rows: detailsRow(direction === 'in' ? 'Connected From' : 'Connected To', connection?.label) +
                    (connection?.detail && !connection.poe ? detailsRow('Connection', connection.detail) : '') +
                    (direction === 'out' ? detailsRow('PoE Connection', connection?.poe ?
                        [connection.detail, 'Provides PoE Power'].filter(Boolean).join(' · ') : '') : ''),
                edit: onEditPort ? trigger => onEditPort(direction, number, trigger) : null
            });
            return button(label, endpoint, graphics.injectorPort());
        }

        const count = injector ? channelCount : outletCount;
        const pageCount = Math.ceil(count / schematicWindow);
        const initialNumber = Number(initialEndpoint?.split(':').at(-1));
        let schematicPage = Number.isSafeInteger(initialNumber) && initialNumber > 0 && initialNumber <= count ?
            Math.floor((initialNumber - 1) / schematicWindow) : 0;
        function schematicMarkup(current = 1) {
            selectedDetails.clear();
            const first = Math.floor((current - 1) / schematicWindow) * schematicWindow + 1;
            const last = Math.min(count, first + schematicWindow - 1);
            if (injector) {
                const countOnPage = Math.max(0, last - first + 1);
                const {width, height, input, channels} = graphics.injectorGeometry(countOnPage);
                const rows = channels.map((row, index) =>
                    `<div class="connected-power-channel" style="--injector-row:${row.y}px;--injector-in:${row.inX / width * 100}%;--injector-out:${row.outX / width * 100}%">
                        ${injectorPort('in', first + index)}${injectorPort('out', first + index)}</div>`);
                selectedDetails.set('power', {label: 'Power Input', rows: detailsRow('Power Source', inputReadout?.source) +
                    detailsRow('Connection', inputReadout?.connection), edit: onEditInput, disconnect: onDisconnectInput});
                return `<div class="connected-power-injector" style="--injector-height:${countOnPage ? height : 72}px;--injector-power:${countOnPage ? input.y : 22}px">
                    ${countOnPage ? `<div class="connected-power-injector-symbol">${graphics.injectorChassis(countOnPage)}</div>` : ''}
                    ${rows.join('')}<div class="connected-power-input">${button('Power Input', 'power', graphics.injectorInput())}</div></div>`;
            }
            const outlets = [];
            const socketArt = graphics.outlet(kind, vertical);
            for (let n = first; n <= last; n++) {
                const feed = feedByOutlet.get(n);
                selectedDetails.set(String(n), {
                    label: `Outlet ${n}`,
                    rows: detailsRow('Connected To', feed?.connectedLabel) + (feed?.inputLabel ? detailsRow('Power Input', feed.inputLabel) : ''),
                    edit: !feed && onEditOutlet ? () => onEditOutlet(n) : null
                });
                outlets.push(button(`Outlet ${n}`, n, socketArt, feed ? 'Connected' : notRecorded));
            }
            return (kind === 'UPS' ? `<div class="connected-power-capacity">${batteryArt}<div>
                ${showName ? `<h3>${escapeText(name)}</h3>` : ''}${capacityText ? `<small>${escapeText(capacityText)} · Documented Capacity</small>` : ''}</div></div>` : '') +
                `<div class="connected-power-outlets" data-orientation="${vertical ? 'vertical' : 'horizontal'}" data-equipment="${kind}">
                    ${outlets.join('') || `<p>${notRecorded}</p>`}</div>`;
        }

        const countLabel = (count, label) => `${count} ${label}${count === 1 ? '' : 's'}`;
        const counts = injector ? (channelCount ? [
            countLabel(channelCount, 'Data Input'), countLabel(channelCount, 'PoE Output'),
            ...(inputCount ? [countLabel(inputCount, 'Power Input')] : []),
        ].join(' · ') : 'Channel Count Not Recorded') : [
            ...(kind === 'UPS' && inputCount ? [countLabel(inputCount, 'Power Input')] : []),
            outletCount ? countLabel(outletCount, kind === 'UPS' ? 'Power Outlet' : 'Outlet') : 'Outlet Count Not Recorded',
        ].join(' · ');
        host.innerHTML = `<section class="connected-power-schematic">
            ${!showName ? '' : `<h3>${escapeText(name)}${kind === 'UPS' ? ' — Power' : ''}</h3>`}
            <p>${counts}</p>
            <div data-power-schematic-paging>${paging(schematicPage, pageCount, 'schematic')}</div>
            <div class="connected-power-chassis">${schematicMarkup(schematicPage * schematicWindow + 1)}</div>
            <div class="connected-power-summary">
                ${injector ? '' : `<dl>${detailsRow(`${kind} Power Source`, sourceLabel)}</dl>
                    ${onEditInput ? '<button class="btn btn-outline" type="button" data-power-source-edit>Power Connection</button>' : ''}
                    ${onDisconnectInput ? '<button class="btn btn-outline danger-button" type="button" data-power-source-disconnect>Disconnect</button>' : ''}`}
                <div class="connected-power-detail" aria-live="polite"></div>
            </div>
        </section>`;
        const detail = host.querySelector('.connected-power-detail');
        let selected;
        function showEndpoint(key) {
            selected = selectedDetails.get(key);
            if (!selected) return;
            for (const endpoint of host.querySelectorAll('[data-power-endpoint]')) {
                endpoint.setAttribute('aria-pressed', String(endpoint.dataset.powerEndpoint === key));
            }
            detail.innerHTML = `<h4>${escapeText(selected.label)}</h4><dl>${selected.rows}</dl>
                ${selected.edit ? `<button class="btn btn-outline" type="button" data-power-detail-edit>${!injector ? 'Connect Receiving Device' : key === 'power' ? 'Power Connection' : 'Network Port Details'}</button>` : ''}
                ${selected.disconnect ? '<button class="btn btn-outline danger-button" type="button" data-power-detail-disconnect>Disconnect</button>' : ''}`;
        }
        const chassis = host.querySelector('.connected-power-chassis');
        chassis.addEventListener('click', event => {
            const endpoint = event.target.closest('[data-power-endpoint]');
            if (endpoint) showEndpoint(endpoint.dataset.powerEndpoint);
        });
        const schematicPaging = host.querySelector('[data-power-schematic-paging]');
        schematicPaging.addEventListener('click', event => {
            const pressed = event.target.closest('[data-power-page]');
            if (!pressed) return;
            const direction = Number(pressed.dataset.powerPage);
            schematicPage += direction;
            const first = schematicPage * schematicWindow + 1;
            chassis.innerHTML = schematicMarkup(first);
            schematicPaging.innerHTML = paging(schematicPage, pageCount, 'schematic');
            showEndpoint(injector ? `out:${first}` : String(first));
            const replacement = schematicPaging.querySelector(`[data-power-page="${direction}"]:not(:disabled)`);
            (replacement || chassis.querySelector('[data-power-endpoint]'))?.focus();
        });
        detail.addEventListener('click', event => {
            const trigger = event.target.closest('[data-power-detail-edit]');
            if (trigger) selected?.edit?.(trigger);
            const disconnect = event.target.closest('[data-power-detail-disconnect]');
            if (disconnect) selected?.disconnect?.(disconnect);
        });
        host.querySelector('[data-power-source-edit]')?.addEventListener('click', onEditInput);
        host.querySelector('[data-power-source-disconnect]')?.addEventListener('click',
            event => onDisconnectInput(event.currentTarget));
        showEndpoint(selectedDetails.has(initialEndpoint) ? initialEndpoint :
            injector ? (selectedDetails.has('out:1') ? 'out:1' : 'power') : '1');
        if (summaryHost) summaryHost.replaceChildren(host.querySelector('.connected-power-summary'));
    }

    function options(items, value) {
        return items.map(item => `<option value="${escapeText(item.id)}"${String(item.id) === String(value ?? '') ? ' selected' : ''}>${escapeText(item.label)}</option>`).join('');
    }

    function mountConnectionForm(host, {
        input, expected = null, sources = [], locations = [], sockets = [], receiving, onSave, onAddSocket, onCancel, enhance
    }) {
        const recordId = expected?.id ?? globalThis.crypto.randomUUID();
        const initialSource = sources.find(item => item.id === (expected?.sourceDeviceId ?? expected?.sourceAccessoryId) &&
            Boolean(item.accessory) === Boolean(expected?.sourceAccessoryId));
        const initialKind = expected?.sourceLocationId ? 'Wall Socket' : initialSource?.kind || '';
        host.innerHTML = `<form id="connected-power-form" class="device-review-dialog" data-power-owner-section="${(receiving ? receiving.source.accessory : input.accessoryId) ? 'Racks' : 'Devices'}">
            <header class="device-review-head"><h2>Power Connection</h2></header>
            <div class="device-review-body connected-power-form-fields">
                <p>${escapeText(receiving ? receiving.source.label : input.label)}</p>
                ${receiving ? `<div class="device-review-field"><label for="connected-power-kind">Receiving Device</label>
                    <select id="connected-power-kind" name="kind" required data-connected-power-search>
                    ${options([{id: '', label: 'Select Receiving Device'}, ...receiving.targets], '')}
                    </select></div>` : `<div class="device-review-field"><label for="connected-power-kind">Power Source</label><select id="connected-power-kind" name="kind" required>
                    ${options([{id: '', label: 'Select Power Source'}, ...['PDU', 'UPS', 'Wall Socket'].map(kind => ({id: kind, label: kind}))], initialKind)}
                </select></div>`}
                <div class="connected-power-form-fields" data-power-source-fields></div>
                <p class="device-review-quiet" role="alert" data-power-error hidden></p>
            </div>
            <footer class="device-review-footer">
                <button type="button" class="btn btn-outline" data-power-cancel>Cancel</button>
                <button type="submit" class="btn btn-primary">Save</button>
            </footer>
        </form>`;
        const form = host.querySelector('form');
        const error = form.querySelector('[data-power-error]');
        const fields = form.querySelector('[data-power-source-fields]');
        const kindField = form.elements.namedItem('kind');
        const locationsByKey = new Map(locations.map(location => [location.id || location.name, location]));
        const sourceKey = item => (item.accessory ? 'accessory:' : 'device:') + item.id;
        const sourcesByKey = new Map(sources.map(item => [sourceKey(item), item]));
        let availableSockets = [...sockets];
        let source = initialSource ? sourceKey(initialSource) : '';
        let outlet = expected?.outletNumber ?? '';
        let outletPage = outlet ? Math.floor((outlet - 1) / pickerWindow) : 0;
        let locationKey = expected?.sourceLocationId ?? '';
        let socketId = expected?.sourceSocketId ?? '';
        let pending = false;
        let receivingPage = 0;
        let receivingInput = '';

        function availableLocationSockets() {
            const location = locationsByKey.get(locationKey);
            return location ? availableSockets.filter(item => item.kind === 'power' &&
                (location.id ? item.locationId === location.id : item.locationName === location.name)) : [];
        }

        function renderOutlet() {
            const outletField = form.elements.namedItem('outlet');
            if (!outletField) return;
            const count = sourcesByKey.get(source)?.outletCount || 0;
            const available = [{id: '', label: notRecorded}];
            const start = outletPage * pickerWindow + 1;
            const end = Math.min(count, start + pickerWindow - 1);
            // Keep the current selection when visiting a range that does not contain it.
            if (outlet && (outlet < start || outlet > end)) available.push({id: outlet, label: `Outlet ${outlet}`});
            for (let n = start; n <= end; n++) available.push({id: n, label: `Outlet ${n}`});
            form.querySelector('[data-power-outlet-paging]').innerHTML = paging(outletPage, Math.ceil(count / pickerWindow), 'outlet');
            outletField.innerHTML = options(available, outlet);
        }

        function renderFields() {
            const kind = kindField.value;
            if (receiving) {
                const target = receiving.targets.find(item => item.id === kind);
                fields.replaceChildren();
                if (target?.inputCount) {
                    const start = receivingPage * pickerWindow + 1;
                    const end = Math.min(target.inputCount, start + pickerWindow - 1);
                    const choices = [{id: '', label: 'Select Device Power Input'}];
                    if (receivingInput && (+receivingInput < start || +receivingInput > end))
                        choices.push({id: receivingInput, label: `PSU ${receivingInput}`});
                    for (let offset = 0; offset <= end - start; offset++) {
                        const number = start + offset;
                        choices.push({id: number, label: `PSU ${number}`});
                    }
                    fields.innerHTML = `<div class="device-review-field">
                        <label for="connected-power-receiving-input">Device Power Input</label>
                        <select id="connected-power-receiving-input" name="receivingInput" required>
                            ${options(choices, receivingInput)}
                        </select>
                        ${paging(receivingPage, Math.ceil(target.inputCount / pickerWindow), 'receiving')}
                        </div>`;
                } else if (target) {
                    const readout = window.document.createElement('p');
                    readout.textContent = 'Device Power Input: Not Recorded';
                    fields.append(readout);
                }
                enhance?.();
                return;
            }
            fields.innerHTML = kind === 'Wall Socket' ? `
                <div class="device-review-field"><label for="connected-power-location">Location</label><select id="connected-power-location" name="location" data-connected-power-search required>
                    ${options([{id: '', label: 'Select Location'}, ...locations.map(item => ({id: item.id || item.name, label: item.name}))], locationKey)}
                </select></div>
                <div class="device-review-field"><label for="connected-power-socket">Socket Reference (Optional)</label><select id="connected-power-socket" name="socket" data-connected-power-search></select></div>
                ${onAddSocket ? `<button type="button" class="btn btn-outline" data-power-add-socket${locationKey ? '' : ' disabled'}>Add Socket</button>
                    <div class="connected-power-form-fields" data-power-new-socket hidden><div class="device-review-field"><label for="connected-power-new-socket">Socket Reference</label>
                    <span id="connected-power-new-socket-error" class="form-error device-editor-field-error" role="alert" hidden></span>
                    <input id="connected-power-new-socket" name="newSocket" type="text" data-field-validation></div>
                    <div class="device-review-actions"><button type="button" class="btn btn-outline" data-power-socket-cancel>Cancel</button>
                    <button type="button" class="btn btn-primary" data-power-socket-save>Add Socket</button></div></div>` : ''}` :
                kind ? `<div class="device-review-field"><label for="connected-power-equipment">${kind}</label><select id="connected-power-equipment" name="equipment" data-connected-power-search required>
                    ${options([{id: '', label: `Select ${kind}`}, ...sources.filter(item => item.kind === kind).map(item => ({id: sourceKey(item), label: item.label}))], source)}
                </select></div>
                <div class="device-review-field" data-power-outlet-field><label for="connected-power-outlet">Outlet</label><select id="connected-power-outlet" name="outlet"></select><div data-power-outlet-paging></div></div>` : '';
            if (kind === 'Wall Socket') {
                form.elements.namedItem('socket').innerHTML = options([{id: '', label: notRecorded},
                    ...availableLocationSockets().map(item => ({id: item.id, label: item.reference +
                        (item.status ? ` · ${item.status}` : '')}))], socketId);
            } else renderOutlet();
            enhance?.();
        }

        function reportError(message) {
            error.textContent = message || '';
            error.hidden = !message;
        }

        function reportSocketReferenceError(inputField, message) {
            const socketError = form.querySelector('#connected-power-new-socket-error');
            socketError.textContent = message;
            socketError.hidden = !message;
            const descriptions = (inputField.getAttribute('aria-describedby') || '').split(/\s+/)
                .filter(id => id && id !== socketError.id);
            if (message) {
                descriptions.push(socketError.id);
                inputField.setAttribute('aria-invalid', 'true');
            } else {
                inputField.removeAttribute('aria-invalid');
            }
            if (descriptions.length) inputField.setAttribute('aria-describedby', descriptions.join(' '));
            else inputField.removeAttribute('aria-describedby');
        }

        form.addEventListener('input', event => {
            if (event.target.name === 'newSocket' && event.target.value.trim())
                reportSocketReferenceError(event.target, '');
        });

        function restorePickerFocus(name) {
            const select = form.elements.namedItem(name);
            (select?.nextElementSibling?.querySelector('.caffoot-search-trigger') || select)?.focus();
        }

        form.addEventListener('change', event => {
            switch (event.target.name) {
                case 'kind':
                    receivingPage = 0;
                    receivingInput = '';
                    source = outlet = locationKey = socketId = '';
                    outletPage = 0;
                    renderFields();
                    break;
                case 'location':
                    locationKey = event.target.value;
                    socketId = '';
                    renderFields();
                    restorePickerFocus('location');
                    break;
                case 'socket': socketId = event.target.value; break;
                case 'equipment':
                    source = event.target.value;
                    outlet = '';
                    outletPage = 0;
                    renderFields();
                    restorePickerFocus('equipment');
                    break;
                case 'outlet': outlet = event.target.value; break;
                case 'receivingInput': receivingInput = event.target.value; break;
            }
        });
        form.addEventListener('click', async event => {
            if (event.target.closest('[data-power-cancel]')) {
                if (!pending) onCancel();
                return;
            }
            const page = event.target.closest('[data-power-paging="outlet"] [data-power-page], [data-power-paging="receiving"] [data-power-page]');
            if (page) {
                const direction = Number(page.dataset.powerPage);
                if (receiving) receivingPage += direction;
                else outletPage += direction;
                renderFields();
                const replacement = fields.querySelector(`[data-power-page="${direction}"]:not(:disabled)`);
                if (replacement) replacement.focus();
                else restorePickerFocus(receiving ? 'receivingInput' : 'outlet');
                return;
            }
            const socketFields = form.querySelector('[data-power-new-socket]');
            const show = event.target.closest('[data-power-add-socket]');
            const cancel = event.target.closest('[data-power-socket-cancel]');
            const save = event.target.closest('[data-power-socket-save]');
            if (pending || !socketFields) return;
            if (show || cancel) {
                socketFields.hidden = Boolean(cancel);
                const inputField = form.elements.namedItem('newSocket');
                if (show) inputField.focus();
                else {
                    reportSocketReferenceError(inputField, '');
                    form.querySelector('[data-power-add-socket]').focus();
                }
                return;
            }
            if (!save) return;
            const inputField = form.elements.namedItem('newSocket');
            const reference = inputField.value.trim();
            if (!reference) {
                reportSocketReferenceError(inputField, 'Enter a Socket Reference.');
                inputField.focus();
                return;
            }
            reportSocketReferenceError(inputField, '');
            pending = true;
            reportError('');
            try {
                const newSocketLocation = locationKey;
                const selectedLocation = locationsByKey.get(newSocketLocation);
                const socket = await onAddSocket(selectedLocation, reference);
                availableSockets.push({...socket, locationName: selectedLocation.name});
                if (kindField.value === 'Wall Socket' && locationKey === newSocketLocation) {
                    socketId = socket.id;
                    renderFields();
                    restorePickerFocus('socket');
                }
            } catch (failure) {
                reportError(failure.message);
            } finally {
                pending = false;
            }
        });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (pending) return;
            if (form.querySelector('[data-power-new-socket]:not([hidden])')) {
                form.querySelector('[data-power-socket-save]').click();
                return;
            }
            if (receiving) {
                const target = receiving.targets.find(item => item.id === kindField.value);
                const number = target?.inputCount ? Number(form.elements.namedItem('receivingInput')?.value) : null;
                if (!target || (target.inputCount && (!Number.isSafeInteger(number) || number < 1 || number > target.inputCount))) {
                    reportError('Select an available Device Power Input.');
                    return;
                }
                pending = true;
                reportError('');
                try {
                    await onSave({expected: null, record: {
                        id: recordId, inputDeviceId: target.accessory ? null : target.recordId,
                        inputAccessoryId: target.accessory ? target.recordId : null, inputNumber: number,
                        sourceDeviceId: receiving.source.accessory ? null : receiving.source.id,
                        sourceAccessoryId: receiving.source.accessory ? receiving.source.id : null,
                        sourceLocationId: null, sourceSocketId: null, outletNumber: receiving.source.outlet,
                    }});
                } catch (failure) {
                    reportError(failure.message);
                } finally {
                    pending = false;
                }
                return;
            }
            const wall = kindField.value === 'Wall Socket';
            const sourceItem = sourcesByKey.get(source);
            const location = locationsByKey.get(locationKey);
            const socket = availableLocationSockets().find(item => item.id === socketId);
            outlet = form.elements.namedItem('outlet')?.value || '';
            const record = {
                id: recordId,
                inputDeviceId: input.deviceId ?? null,
                inputAccessoryId: input.accessoryId ?? null,
                inputNumber: input.number ?? null,
                sourceDeviceId: !wall && sourceItem && !sourceItem.accessory ? sourceItem.id : null,
                sourceAccessoryId: !wall && sourceItem?.accessory ? sourceItem.id : null,
                sourceLocationId: wall ? location?.id || socket?.locationId || null : null,
                sourceSocketId: wall ? socket?.id ?? null : null,
                outletNumber: !wall && outlet ? Number(outlet) : null
            };
            pending = true;
            reportError('');
            try {
                await onSave({record, expected, ...(wall && !record.sourceLocationId ? {sourceLocation: location?.name} : {})});
            } catch (failure) {
                reportError(failure.message);
            } finally {
                pending = false;
            }
        });
        renderFields();
    }

    const injectorType = '__caffoot_builtin_poe_injector__';
    const nvrType = '__caffoot_builtin_nvr__';
    const cameraType = '__caffoot_builtin_ip_camera__';
    const deviceKinds = new Set([
        'Server - Physical', 'NAS', 'Switch', 'Layer 3 Switch', 'Router', 'Firewall',
        'Access Point', 'Wireless LAN Controller', 'UPS', 'PDU', injectorType,
        cameraType, nvrType
    ]);
    const accessoryLabels = {pdu_horizontal:'Horizontal Rack PDU', pdu_vertical:'Vertical PDU'};
    const accessoryKinds = new Set(Object.keys(accessoryLabels));
    function readoutCount(value) {
        const count = typeof value === 'string' && /^[0-9]{1,16}$/.test(value) ? Number(value) : value;
        return Number.isSafeInteger(count) && count > 0 ? count : 0;
    }

    function equipmentKind(record, accessory = false) {
        if (accessory) return accessoryKinds.has(record.type) ? 'PDU' : null;
        return !record.isVirtual && deviceKinds.has(record.type) ? record.type : null;
    }

    function recordedOutletCount(record, accessory = false) {
        return readoutCount(accessory ? record.pduOutletCount : record.type === 'UPS' ?
            record.typeDetails?.powerOutlets : record.typeDetails?.pduOutletCount);
    }

    async function mountEquipment(host, {
        equipment, accessory = false, devices, accessories, canRead, canEdit, canAddSocket, enhance,
        getPower, openEditor, closeEditor, savePower, disconnectPower, createSocket,
        networkConnections = [], openNetworkPort, initialEndpoint, showSchematicName = true, summaryHost
    }) {
        const storedKind = equipmentKind(equipment, accessory);
        if (!storedKind) return;
        const kind = storedKind === injectorType ? 'PoE Injector' : storedKind;
        host.innerHTML = '<p role="status">Loading Power Connections…</p>';
        summaryHost?.replaceChildren();
        let document;
        try { document = await getPower(); }
        catch (failure) {
            if (host.isConnected) host.querySelector('[role="status"]').textContent = failure.message;
            return;
        }
        if (!host.isConnected) return;
        const power = document.powerConnections || [];
        const endpoints = new Map((document.endpoints || []).map(endpoint => [endpoint.id, endpoint]));
        if (kind === 'PoE Injector') {
            networkConnections = (document.cables || []).flatMap(cable => {
                const first = endpoints.get(cable.endpointA);
                const second = endpoints.get(cable.endpointB);
                const local = first?.deviceId === equipment.id ? first : second;
                const other = local === first ? second : first;
                if (local?.deviceId !== equipment.id || !['injector-in', 'injector-out'].includes(local.kind) || !other) return [];
                const direction = local.kind === 'injector-in' ? 'in' : 'out';
                const number = other.kind === 'group' ? other.number : other.position;
                const prefix = other.kind === 'injector-in' ? 'Data In' : other.kind === 'injector-out' ? 'PoE Out' : 'Port';
                const description = other.interface || (number ? `${prefix} ${number}` : other.reference);
                return [{
                    endpoint: `${direction}:${local.position}`,
                    label: other.equipment || other.location,
                    detail: description,
                    poe: direction === 'out' && cable.poeSource === local.id
                }];
            });
        }
        const devicesById = new Map(devices.map(item => [item.id, item]));
        const accessoriesById = new Map(accessories.map(item => [item.id, item]));
        const socketsById = new Map(document.sockets.map(item => [item.id, item]));
        const locationsById = new Map(document.locations.filter(item => item.id).map(item => [item.id, item]));
        const sourceKind = accessory ? 'Racks' : 'Devices';
        const inputKey = accessory ? 'inputAccessoryId' : 'inputDeviceId';
        const sourceKey = accessory ? 'sourceAccessoryId' : 'sourceDeviceId';
        const occupiedSockets = new Set(power.map(feed => feed.sourceSocketId));
        const ownFeeds = power.filter(feed => feed[inputKey] === equipment.id);
        const downstreamFeeds = power.filter(feed => feed[sourceKey] === equipment.id);
        const sources = [
            ...devices.filter(item => canEdit('Devices') && !item.isVirtual && ['PDU', 'UPS'].includes(item.type) &&
                (accessory || item.id !== equipment.id)).map(item => ({
                id: item.id, label: item.name, kind: item.type, outletCount: recordedOutletCount(item)
            })),
            ...accessories.filter(item => canEdit('Racks') && accessoryKinds.has(item.type) &&
                (!accessory || item.id !== equipment.id)).map(item => ({
                id: item.id, label: item.label || item.name || accessoryLabels[item.type], kind: 'PDU', accessory: true, outletCount: recordedOutletCount(item, true)
            }))
        ].sort((left, right) => String(left.label).localeCompare(String(right.label), 'en-GB'));
        const physicalLabel = (deviceId, accessoryId) => {
            const item = deviceId ? devicesById.get(deviceId) : accessoriesById.get(accessoryId);
            return item?.label || item?.name || (!deviceId && item ? accessoryLabels[item.type] : '');
        };
        const inputLabel = number => number == null ? 'Power Input' : `PSU ${number}`;
        function recordedSource(feed) {
            if (feed.sourceLocationId) return {
                source:locationsById.get(feed.sourceLocationId)?.name,
                connection:socketsById.get(feed.sourceSocketId)?.reference
            };
            const source = physicalLabel(feed.sourceDeviceId, feed.sourceAccessoryId);
            return {source, connection:source ?
                (feed.outletNumber == null ? 'Outlet Not Recorded' : `Outlet ${feed.outletNumber}`) : ''};
        }
        const sourceLabel = feed => {
            const {source, connection} = recordedSource(feed);
            return [source, connection].filter(Boolean).join(' · ');
        };
        const storedInputCount = equipment.typeDetails?.powerInputCount;
        const inputCount = !accessory && (typeof storedInputCount === 'number' ||
            typeof storedInputCount === 'string' && /^[0-9]+$/.test(storedInputCount)) ? readoutCount(storedInputCount) : 0;
        const inputsByNumber = new Map(ownFeeds.map(feed => [feed.inputNumber, feed]));
        const inputPageCount = Math.ceil(inputCount / schematicWindow);
        let inputPage = 0;
        function displayedInputs() {
            if (!inputCount) return ownFeeds.length ? ownFeeds.map(feed => ({number: feed.inputNumber, feed})) :
                [{number: null, feed: null}];
            const first = inputPage * schematicWindow + 1;
            const last = Math.min(inputCount, first + schematicWindow - 1);
            const entries = [];
            if (inputsByNumber.has(null)) entries.push({number: null, feed: inputsByNumber.get(null)});
            for (let number = first; number <= last; number++) entries.push({number, feed: inputsByNumber.get(number)});
            return entries;
        }
        const canEditFeed = feed => canEdit(sourceKind) && (!feed?.sourceDeviceId || canEdit('Devices')) &&
            (!feed?.sourceAccessoryId || canEdit('Racks')) && (!feed?.sourceSocketId || canEdit('Devices'));
        let disconnecting = false;
        async function disconnectFeed(feed, trigger) {
            if (!feed || !disconnectPower || !canEditFeed(feed) || disconnecting) return;
            if (!window.confirm('Disconnect this documented power feed? Equipment, outlets and sockets will be retained.')) return;
            disconnecting = true;
            trigger.disabled = true;
            try {
                await disconnectPower(feed);
            } catch (error) {
                const feedback = window.document.createElement('p');
                feedback.setAttribute('role','alert');
                feedback.textContent = error.message;
                host.querySelector('[data-power-disconnect-error]')?.remove();
                feedback.dataset.powerDisconnectError = '';
                host.append(feedback);
            } finally {
                disconnecting = false;
                trigger.disabled = false;
            }
        }
        const displayName = equipment.label || equipment.name || (accessory && accessoryLabels[equipment.type]) || (storedKind === nvrType ? 'Network Video Recorder (NVR)' : kind);
        function editInput(number = null, existing = null) {
            if (!canEdit(sourceKind)) return;
            if (existing?.sourceDeviceId && !canEdit('Devices') || existing?.sourceAccessoryId && !canEdit('Racks')
                || existing?.sourceSocketId && !canEdit('Devices')) return;
            openEditor(editor => mountConnectionForm(editor, {
                input: {
                    label: displayName + ' · ' + inputLabel(number),
                    ...(accessory ? {accessoryId: equipment.id} : {deviceId: equipment.id}),
                    number
                },
                expected: existing, sources, locations: document.locations,
                sockets: canEdit('Devices') ? document.sockets.map(socket => ({
                    ...socket,
                    status: occupiedSockets.has(socket.id) ? 'Connected' :
                        (canRead('Devices') && canRead('Racks') ? 'Available' : null)
                })) : [],
                onSave: async payload => { await savePower(payload); closeEditor(true); },
                onAddSocket: canAddSocket() ? createSocket : null,
                onCancel: () => closeEditor(false), enhance
            }));
        }
        if (['PDU', 'UPS', 'PoE Injector'].includes(kind)) {
            const capacities = [['upsRatingVA', 'VA'], ['upsRatingW', 'W']].map(([key, unit]) => {
                const value = Number(equipment.typeDetails?.[key]);
                return Number.isFinite(value) && value > 0 ? `${value} ${unit}` : null;
            }).filter(Boolean);
            const defaultInputs = displayedInputs();
            const source = ownFeeds.map(sourceLabel).filter(Boolean).join(' / ');
            const capturedInputs = ownFeeds.map(recordedSource);
            const inputReadout = {
                source:capturedInputs.map(input => input.source || notRecorded).join(' / '),
                connection:capturedInputs.map(input => input.connection || notRecorded).join(' / ')
            };
            const editableInput = !inputCount && defaultInputs.length === 1 && canEditFeed(defaultInputs[0].feed) ?
                () => editInput(defaultInputs[0].number, defaultInputs[0].feed) : null;
            function editOutlet(outlet) {
                const targets = [
                    ...devices.filter(item => canEdit('Devices') && equipmentKind(item) &&
                        (accessory || item.id !== equipment.id)).map(item => ({
                        id: 'device:' + item.id, recordId: item.id, label: item.name,
                        inputCount: readoutCount(item.typeDetails?.powerInputCount)
                    })),
                    ...accessories.filter(item => canEdit('Racks') && equipmentKind(item, true) &&
                        (!accessory || item.id !== equipment.id)).map(item => ({
                        id: 'accessory:' + item.id, recordId: item.id,
                        label: item.name || accessoryLabels[item.type], accessory: true, inputCount: 0
                    }))
                ].sort((left, right) => String(left.label).localeCompare(String(right.label), 'en-GB'));
                if (!canEdit(sourceKind) || !targets.length) return;
                openEditor(editor => mountConnectionForm(editor, {
                    receiving: {source: {id: equipment.id, accessory, outlet,
                        label: displayName + ' · Outlet ' + outlet}, targets},
                    onSave: async payload => { await savePower(payload); closeEditor(true); },
                    onCancel: () => closeEditor(false), enhance
                }));
            }
            mountSchematic(host, {
                kind, name: displayName, outletCount: recordedOutletCount(equipment, accessory), showName: showSchematicName,
                vertical: equipment.pduMountingOrientation === 'Vertical (0U)' || equipment.type === 'pdu_vertical',
                capacityText: capacities.join(' · '),
                feeds: downstreamFeeds.map(feed => ({
                    outletNumber: feed.outletNumber,
                    connectedLabel: physicalLabel(feed.inputDeviceId, feed.inputAccessoryId),
                    inputLabel: inputLabel(feed.inputNumber)
                })).filter(feed => feed.connectedLabel),
                sourceLabel: source, inputReadout, inputCount, channelCount: readoutCount(equipment.typeDetails?.poeChannelCount),
                connections: networkConnections, onEditPort: openNetworkPort, onEditInput: editableInput,
                onEditOutlet: canEdit(sourceKind) && (canEdit('Devices') || canEdit('Racks')) ? editOutlet : null,
                onDisconnectInput: editableInput && defaultInputs[0].feed && disconnectPower ?
                    trigger => disconnectFeed(defaultInputs[0].feed, trigger) : null, initialEndpoint, summaryHost
            });
            const outletsNotRecorded = downstreamFeeds.filter(feed => feed.outletNumber == null)
                .map(feed => {
                    const label = physicalLabel(feed.inputDeviceId, feed.inputAccessoryId);
                    return label ? detailsRow(label, inputLabel(feed.inputNumber)) : '';
                }).join('');
            if (outletsNotRecorded) {
                (summaryHost || host.querySelector('.connected-power-schematic')).insertAdjacentHTML('beforeend',
                    `<section><h4>Outlet Not Recorded</h4><dl>${outletsNotRecorded}</dl></section>`);
            }
            if (!inputCount && defaultInputs.length === 1 && !document.poeEdges?.some(edge => edge.includes(equipment.id))) return;
        } else host.innerHTML = '';
        const inputs = window.document.createElement('div');
        const poe = accessory ? [] : (document.poeEdges || []).filter(edge => edge.includes(equipment.id));
        function drawInputs() {
            inputs.innerHTML = displayedInputs().map(({number, feed}, index) =>
                '<dl>' + detailsRow(inputLabel(number), feed && sourceLabel(feed)) + '</dl>' +
                (canEditFeed(feed) ? `<button class="btn btn-outline" type="button" data-power-existing-input="${index}"
                    ${inputCount || number != null ? `aria-label="Power Connection: ${inputLabel(number)}"` : ''}>Power Connection</button>` : '') +
                (feed && disconnectPower && canEditFeed(feed) ?
                    `<button class="btn btn-outline danger-button" type="button" data-power-disconnect-input="${index}"
                        aria-label="Disconnect ${inputLabel(number)}">Disconnect</button>` : '')
            ).join('') + paging(inputPage, inputPageCount, 'input') + poe.map(([source, target]) => '<dl>' + detailsRow(
                source === equipment.id ? 'Provides PoE Power To' : 'Receives PoE Power From',
                devicesById.get(source === equipment.id ? target : source)?.name
            ) + '</dl>').join('');
        }
        drawInputs();
        host.append(inputs);
        inputs.addEventListener('click', event => {
            const button = event.target.closest('[data-power-existing-input]');
            if (button) {
                const {number, feed} = displayedInputs()[Number(button.dataset.powerExistingInput)];
                editInput(number, feed ?? null);
                return;
            }
            const disconnect = event.target.closest('[data-power-disconnect-input]');
            if (disconnect) {
                const {feed} = displayedInputs()[Number(disconnect.dataset.powerDisconnectInput)];
                void disconnectFeed(feed, disconnect);
                return;
            }
            const next = event.target.closest('[data-power-paging="input"] [data-power-page]');
            if (!next) return;
            inputPage += Number(next.dataset.powerPage);
            drawInputs();
            (inputs.querySelector(`[data-power-page="${next.dataset.powerPage}"]:not(:disabled)`) ||
                inputs.querySelector('[data-power-existing-input]'))?.focus();
        });
    }

    window.caffootConnectedPower = {paging, mountSchematic, mountConnectionForm, mountEquipment, equipmentKind, isInjector: equipment => equipmentKind(equipment) === injectorType};
}());
