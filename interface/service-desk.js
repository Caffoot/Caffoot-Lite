// Connect the Service Desk screens to the same access checks used by ticket history.
window.caffootServiceDesk = (() => {
    'use strict';
    const apiRoot = '/api/service-desk/';
    const statuses = ['Open', 'In Progress', 'On Hold', 'Closed'];
    const priorities = ['Low', 'Medium', 'High'];
    const holdReasons = ['Waiting for User', 'Waiting for Supplier', 'Waiting for Parts', 'Other'];
    const reassignmentReasons = ['Sickness', 'Annual Leave / Holiday', 'Other Absence', 'Required Skill Set',
        'Workload / Availability', 'Other / Not Listed'];
    const tabs = ['Overview', 'Updates', 'History'];
    const pageSize = 50;
    const maximumFileBytes = 10000000;
    const maximumRetainedBytes = 100000000;
    const fileFormats = '.png,.jpg,.jpeg,.pdf,.txt,.docx,.xlsx';
    const dates = new Intl.DateTimeFormat('en-GB', {dateStyle:'medium', timeStyle:'short'});
    let config, currentDialog, queueRefresh, employeeQueueRefresh;
    let unreadRequest, unreadTimer, unreadStopped = true;

    async function requestServiceDesk(path, payload, signal) {
        const fallback='Unable to complete the Service Desk request.';
        const unknown=payload===undefined?'':path===apiRoot+'it/report'?'Unable to confirm the reporting period. Reload the report and check its saved period before trying again.':'The result could not be confirmed. Reload the ticket or settings and check before repeating the action.';
        const response = await fetchApplicationResponse(path, {
            cache:'no-store', signal,
            ...(payload === undefined ? (path.endsWith('/unread') ? {headers:{'X-CSRF-Token':config.csrf}} : {}) : {method:'POST', headers:{
                'Content-Type':'application/json', 'X-CSRF-Token':config.csrf
            }, body:JSON.stringify(payload)})
        },fallback,unknown);
        try {
            return await readApplicationJson(response,fallback,unknown);
        } catch (error) {
            if (signal?.aborted) throw signal.reason;
            if (error.status === 403) error.message = 'You no longer have permission for this Service Desk action.';
            if (error.status === 401) error.message = 'Sign in again to use Service Desk.';
            throw error;
        }
    }

    function requestTickets(path, payload, signal, scope = 'it') {
        return requestServiceDesk(apiRoot + scope + '/' + path, payload, signal);
    }

    function unreadLabel(value, type) {
        return value + ' unread ' + (type === 'item' ? (value === 1 ? 'item' : 'items') : type === 'reply' ? (value === 1 ? 'reply' : 'replies')
            : (value === 1 ? 'ticket' : 'tickets'));
    }

    function unreadBadge(value, type, attributes = '') {
        const count = Number.isSafeInteger(value) && value > 0 ? value : 0;
        const label = unreadLabel(count, type);
        return `<span class="service-desk-unread" ${attributes} ${count ? '' : 'hidden'} aria-label="${label}" title="${label}">${count || ''}</span>`;
    }

    function setUnreadBadge(badge, value, type) {
        if (!badge) return;
        const count = Number.isSafeInteger(value) && value > 0 ? value : 0;
        const label = unreadLabel(count, type);
        if (badge.textContent !== String(count || '')) badge.textContent = count || '';
        badge.hidden = !count;
        badge.setAttribute('aria-label', label);
        badge.title = label;
    }

    function setNavigationUnread(tab, title, count) {
        const button = document.querySelector('#sidebar [data-tab="' + tab + '"]');
        if (!button) return;
        setUnreadBadge(button.querySelector('[data-unread-nav]'), count, 'ticket');
        button.setAttribute('aria-label', title + (count > 0 ? ', ' + unreadLabel(count, 'ticket') : ''));
    }

    function applyUnread(scope, data = {}) {
        const employee = scope !== 'it';
        if (employee) {
            setNavigationUnread('my-tickets', 'My Tickets', data.combined || 0);
            for (const audience of ['personal','department']) {
                setUnreadBadge(document.querySelector('[data-ticket-scope="' + audience + '"] [data-unread-scope-count]'),
                    data[audience], 'ticket');
            }
        } else setNavigationUnread('service-desk', 'Service Desk', data.it || 0);
        for (const audience of employee ? ['personal','department'] : ['it']) {
            const tickets = data.tickets?.[audience] || {};
            for (const badge of document.querySelectorAll('[data-unread-ticket][data-unread-scope="' + audience + '"]'))
                setUnreadBadge(badge, tickets[badge.dataset.unreadTicket], audience === 'it' ? 'item' : 'reply');
            const dialog = currentDialog;
            if (dialog?.scope === audience && dialog.ticket && ticketDialogActive(dialog)) {
                dialog.ticket.unreadCount = tickets[dialog.id] || 0;
                setUnreadBadge(dialog.root.querySelector('[data-unread-updates]'), dialog.ticket.unreadCount, dialog.scope === 'it' ? 'item' : 'reply');
            }
        }
    }

    async function refreshUnread() {
        if (!config || unreadStopped || document.hidden || window.caffootSessionRedirectPending ||
            document.getElementById('app')?.inert) return;
        unreadRequest?.abort();
        unreadRequest = new AbortController();
        const signal = unreadRequest.signal;
        await Promise.all(['personal','it'].map(async scope => {
            const allowed = () => scope === 'it' ? config.canRead() : config.canUseEmployee();
            if (!allowed()) { applyUnread(scope); return; }
            try {
                const data = await requestTickets('unread', undefined, signal, scope);
                if (!signal.aborted && !unreadStopped && !document.hidden)
                    applyUnread(scope, allowed() ? data : {});
            } catch (error) {
                if (!signal.aborted && !unreadStopped && [401,403].includes(error.status))
                    applyUnread(scope);
            }
        }));
    }

    function stopQueue() {
        queueRefresh?.stop();
        queueRefresh = undefined;
    }

    function stopUnread() {
        stopQueue();
        unreadStopped = true;
        unreadRequest?.abort();
        clearInterval(unreadTimer);
        applyUnread('personal');
        applyUnread('it');
    }

    function startUnread() {
        clearInterval(unreadTimer);
        unreadStopped = false;
        unreadTimer = setInterval(() => void refreshUnread(), 30000);
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            unreadRequest?.abort();
            queueRefresh?.pause();
        } else if (!unreadStopped) {
            queueRefresh?.resume();
            void refreshUnread();
            const dialog = currentDialog;
            if (dialog?.pendingRead) void acknowledgeDisplayed(dialog, dialog.pendingRead);
        }
    });
    window.addEventListener('pagehide', () => {
        queueRefresh?.pause();
        unreadRequest?.abort();
        applyUnread('personal');
        applyUnread('it');
    });
    window.addEventListener('pageshow', () => {
        queueRefresh?.resume();
        void refreshUnread();
    });

    function ticketNumber(id) {
        return 'SD-' + String(id).padStart(4, '0');
    }

    function ticketOptions(choices, selected = '') {
        return choices.map(choice => {
            const [value, label] = Array.isArray(choice) ? choice : [choice, choice];
            return `<option value="${escapeHtml(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        }).join('');
    }

    function ticketDate(value) {
        return value ? dates.format(new Date(value)) : '—';
    }

    function ticketTag(value) {
        return `<span class="service-desk-tag" data-ticket-tag="${escapeHtml(value)}">${escapeHtml(value)}</span>`;
    }

    function renderTicketQueue() {
        return renderInterfaceTemplate('service-desk/queue', [
            config.canEdit() ? '' : 'hidden', ticketOptions(statuses, 'Open'), ticketOptions(priorities)
        ]);
    }

    function renderEmployeeTicketQueue() {
        return renderInterfaceTemplate('service-desk/employee-queue', [ticketOptions(statuses, 'Open')]);
    }

    function ticketCreator(ticket, scope) {
        return '<span class="service-desk-person">' +
            contextualProfileAvatar(ticket.author, ticket.creatorHasPhoto ?
                apiRoot + scope + '/tickets/' + ticket.id + '/creatorphoto' : '') +
            '<span>' + escapeHtml(ticket.author) + '</span></span>';
    }

    function ticketEquipmentType(ticket) {
        return typeof ticket.equipmentType === 'string' && ticket.equipmentType.trim() ? ticket.equipmentType : '';
    }

    function ticketDevicePreview(preview) {
        if (!preview?.art || !preview.name || !preview.type) return '';
        // Only the safe ticket preview may supply drawing details, even for an IT user.
        const {svg} = window.caffootEquipmentPreview.drawing({...preview.art, key:preview.art.type, type:preview.type}, false);
        const fields = [preview.type, preview.manufacturer, preview.model].filter(Boolean);
        const image = svg ? '<img alt="" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">' : '';
        return '<div class="ticket-device-preview">' + image + '<div><strong>' + escapeHtml(preview.name) +
            '</strong><span>' + escapeHtml(fields.join(' · ')) + '</span></div></div>';
    }

    function ticketEquipmentFact(ticket) {
        const preview = ticket.equipmentKind === 'device' && ticketDevicePreview(ticket.preview);
        return preview ? '<div><dt>Device / Asset</dt><dd>' + preview + '</dd></div>' :
            ticketFact('Device / Asset', ticket.equipmentLabel || 'Not Recorded');
    }

    function ticketEquipmentHeading(ticket) {
        if (ticket.ticketKind === 'general') return 'General IT Request';
        const name = ticket.equipmentLabel || 'Not Recorded';
        const type = ticket.equipmentKind !== 'device' && ticketEquipmentType(ticket);
        return type ? name + ' — ' + type : name;
    }

    function renderTicketRows(tickets, scope) {
        const employee = scope !== 'it';
        const assignment = scope === 'personal' ? 'Assigned To Me' : 'Shared With My Department';
        return tickets.map(ticket => `<tr>
          <td><div class="ticket-number-line"><button class="device-name" type="button" data-ticket-open="${ticket.id}">${ticketNumber(ticket.id)}</button>${unreadBadge(ticket.unreadCount, scope === 'it' ? 'item' : 'reply', `data-unread-ticket="${ticket.id}" data-unread-scope="${scope}"`)}</div><div class="device-detail">${escapeHtml(ticket.subject)}</div></td>
          <td>${ticketCreator(ticket, scope)}</td><td>${escapeHtml(ticketEquipmentHeading(ticket))}
            ${employee && ticket.ticketKind !== 'general' ? `<div class="device-detail">${assignment}</div>` : ''}</td>
          <td>${ticketTag(ticket.priority)}</td><td>${ticketTag(ticket.status)}</td>
          <td>${escapeHtml(ticket.technician || 'Unassigned')}</td>${employee ? '' : '<td>' + ticketDate(ticket.updatedAt) + '</td>'}
          <td><button class="btn btn-small btn-outline" type="button" data-ticket-open="${ticket.id}" aria-label="Open Details For ${ticketNumber(ticket.id)}">${employee ? 'Open' : 'Open Details'}</button></td>
        </tr>`).join('') || `<tr><td colspan="${employee ? 7 : 8}" class="service-desk-empty">No tickets match the selected filters.</td></tr>`;
    }

    const supportWeekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    function renderSupportWeek(form, hours) {
        form.querySelector('[data-support-week]').innerHTML = hours.map((day, index) => {
            const name = supportWeekdays[index];
            return `<div class="support-day" data-support-day>
                <strong>${name}</strong>
                <label class="support-availability"><input type="checkbox" name="enabled" aria-label="${name} Open" ${day.enabled ? 'checked' : ''}>
                    <span data-support-availability></span></label>
                <label class="service-desk-field"><span class="sr-only support-time-label">Start Time</span>
                    <input type="time" name="start" aria-label="${name} Start Time" value="${escapeHtml(day.start)}" required></label>
                <label class="service-desk-field"><span class="sr-only support-time-label">End Time</span>
                    <input type="time" name="end" aria-label="${name} End Time" value="${escapeHtml(day.end)}" required></label>
            </div>`;
        }).join('');
    }

    function readSupportWeek(form, summary) {
        const schedule = [...form.querySelectorAll('[data-support-day]')].map(row => {
            const enabled = row.querySelector('[name="enabled"]').checked;
            const start = row.querySelector('[name="start"]');
            const end = row.querySelector('[name="end"]');
            row.querySelector('[data-support-availability]').textContent = enabled ? 'Open' : 'Closed';
            start.disabled = end.disabled = !enabled;
            end.setCustomValidity(enabled && start.value && end.value && start.value >= end.value
                ? 'Enter an end time later than the start time.' : '');
            return {enabled, start:start.value, end:end.value};
        });
        summary.innerHTML = schedule.map((day, index) => `<dt>${supportWeekdays[index]}</dt>
            <dd>${day.enabled ? `${escapeHtml(day.start || '—')}–${escapeHtml(day.end || '—')}` : 'Closed'}</dd>`).join('');
        return schedule;
    }

    function renderSupportLists(section, settings) {
        const exclusions = section.querySelector('[data-support-exclusions]');
        exclusions.innerHTML = settings.excludedDates.map(entry => {
            const label = entry.date.split('-').reverse().join('/');
            return `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(entry.reason)}</td>
                <td><button class="btn btn-small btn-outline" type="button" data-support-action="remove-date"
                    data-date="${escapeHtml(entry.date)}" aria-label="Remove Excluded Date ${escapeHtml(label)}">Remove</button></td></tr>`;
        }).join('') || '<tr><td colspan="3">No excluded dates have been added.</td></tr>';
        section.querySelector('[data-support-categories]').innerHTML = settings.categories.map(category => {
            const fixed = category.id === settings.fixedCategoryId;
            const visibility = category.hidden ? 'Restore' : 'Hide';
            return `<tr><th scope="row">${escapeHtml(category.name)}</th><td><span class="service-desk-visibility" data-internal="${Boolean(category.hidden)}">${category.hidden ? 'Hidden' : 'Active'}</span></td>
                <td><div class="support-list-actions">${fixed ? 'Fixed' : `
                    <button type="button" class="btn btn-small btn-outline" data-support-action="rename-category"
                        data-id="${category.id}" aria-label="Rename ${escapeHtml(category.name)}">Rename</button>
                    <button type="button" class="btn btn-small btn-outline" data-support-action="${visibility.toLowerCase()}-category"
                        data-id="${category.id}" aria-label="${visibility} ${escapeHtml(category.name)}">${visibility}</button>`}</div></td></tr>`;
        }).join('');
    }

    function bindSupportTabs(section) {
        const tabs = [...section.querySelectorAll('[data-support-tab]')];
        function selectSupportTab(selected) {
            tabs.forEach(tab => {
                const active = tab === selected;
                tab.tabIndex = active ? 0 : -1;
                tab.classList.toggle('active', active);
                tab.setAttribute('aria-selected', active);
                section.querySelector('#' + tab.getAttribute('aria-controls')).hidden = !active;
            });
            selected.focus();
        }
        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => selectSupportTab(tab));
            tab.addEventListener('keydown', event => {
                const next = {ArrowLeft:(index - 1 + tabs.length) % tabs.length, ArrowRight:(index + 1) % tabs.length,
                    Home:0, End:tabs.length - 1}[event.key];
                if (next === undefined) return;
                event.preventDefault();
                selectSupportTab(tabs[next]);
            });
        });
    }

    function supportValidationFields(form,error) {
        if (!form || error.status !== 400) return [];
        const message = error.message;
        if (form.dataset.supportForm === 'working-hours') {
            const day = supportWeekdays.find(name => message.includes(name + '.') || message.includes(name + ' must'));
            const row = day && form.querySelectorAll('[data-support-day]')[supportWeekdays.indexOf(day)];
            if (!row) return [];
            if (message.startsWith('Choose whether ')) return [row.querySelector('[name="enabled"]')];
            if (message.startsWith('Enter valid start and end times')) return [...row.querySelectorAll('[name="start"],[name="end"]')];
            if (message.startsWith('The end time for ')) return [row.querySelector('[name="end"]')];
        } else if (form.dataset.supportForm === 'add-date') {
            if (/^(Enter a valid date\.|This date is already excluded\.)$/.test(message))
                return [form.querySelector('.caffoot-uk-date-text') || form.elements.date];
            if (/^Reason (?:is required|must be text|must contain)/.test(message)) return [form.elements.reason];
        } else if (form.elements.name && /^(Enter a category name\.|A category with this name already exists, including hidden categories\.|Category Name (?:is required|must be text|must contain))/.test(message)) {
            return [form.elements.name];
        }
        return [];
    }

    async function hydrateServiceDeskSettings(container) {
        const section = container.querySelector('.service-desk-settings');
        const feedback = section.querySelector('[data-support-feedback]');
        const content = section.querySelector('[data-support-settings]');
        const warning = section.querySelector('[data-support-timezone]');
        const hoursForm = section.querySelector('[data-support-form="working-hours"]');
        const summary = section.querySelector('[data-support-summary]');
        const dialog = section.querySelector('dialog');
        const rename = dialog.querySelector('[name="name"]');
        const confirmError = dialog.querySelector('[data-support-confirm-error]');
        const confirmButton = dialog.querySelector('[data-support-confirm-button]');
        const refreshButton = dialog.querySelector('[data-support-refresh]');
        let settings, hoursRevision, saving = false, confirmation;

        function showSupportFeedback(message, error = false) {
            feedback.textContent = message;
            feedback.dataset.error = String(error);
            feedback.hidden = !message;
        }

        function updateSupportHours() {
            renderSupportWeek(hoursForm, settings.workingHours);
            readSupportWeek(hoursForm, summary);
            hoursRevision = settings.calendarRevision;
            config.remember(hoursForm);
        }

        function updateSupportTimezone() {
            warning.hidden = Boolean(settings.timezone);
            warning.textContent = 'Set a valid time zone (TZ) in your deployment configuration, then recreate the Caffoot Lite container. You can still use tickets, but reports and working-time calculations are unavailable until the time zone is set.';
            section.querySelector('[data-support-timezone-description]').textContent = settings.timezone
                ? `Installation Time Zone — ${settings.timezone}` : 'Installation Time Zone — Unavailable';
        }

        async function saveSupportSettings(payload, message, form, updateForm) {
            if (saving) return false;
            saving = true;
            section.setAttribute('aria-busy', 'true');
            showSupportFeedback('');
            confirmError.hidden = true;
            let confirmed = false;
            try {
                const {serviceDesk} = await withPendingFormControls(form, async () => {
                    const result = await requestServiceDesk('/api/settings/service-desk', payload);
                    confirmed = true;
                    return result;
                });
                if (!section.isConnected) return false;
                if (form) config.clearSettingsFeedback(form);
                const hoursUnchanged = JSON.stringify(settings.workingHours) === JSON.stringify(serviceDesk.workingHours);
                if (hoursUnchanged && hoursRevision === settings.calendarRevision) hoursRevision = serviceDesk.calendarRevision;
                settings = serviceDesk;
                if (payload.action === 'working-hours') updateSupportHours();
                if (payload.action !== 'working-hours') renderSupportLists(section, settings);
                if (updateForm) updateForm();
                showSupportFeedback(message);
                return true;
            } catch (error) {
                if (!section.isConnected) return false;
                if (confirmed) {
                    showSupportFeedback(message + ' Reload to see the saved settings.');
                    return true;
                }
                const fields = supportValidationFields(form, error).filter(field => field && !field.disabled && field.getClientRects().length);
                if (fields.length) {
                    // Keep server feedback until the submitted change is revalidated.
                    config.showSettingsFeedback(form, error.message, fields, null, true, () => false);
                } else if (dialog.open) {
                    confirmError.textContent = error.message;
                    confirmError.hidden = false;
                    if (error.status === 409 && ['remove-date', 'hide-category', 'restore-category'].includes(payload.action)) {
                        refreshButton.hidden = false;
                        confirmButton.disabled = true;
                    }
                    confirmError.tabIndex = -1;
                    confirmError.focus();
                } else {
                    showSupportFeedback(error.message, true);
                    feedback.tabIndex = -1;
                    feedback.focus();
                }
                return false;
            } finally {
                saving = false;
                section.removeAttribute('aria-busy');
            }
        }

        try {
            ({serviceDesk:settings} = await requestServiceDesk('/api/settings/service-desk'));
        } catch (error) {
            showSupportFeedback(error.message, true);
            return;
        }
        if (!section.isConnected) return;
        updateSupportTimezone();
        updateSupportHours();
        renderSupportLists(section, settings);
        section.querySelectorAll('[data-support-form]:not([data-support-form="working-hours"])').forEach(config.remember);
        bindSupportTabs(section);
        showSupportFeedback('');
        content.hidden = false;

        section.addEventListener('invalid', event => {
            const field = event.target, form = field.form;
            if (!form?.matches('[data-support-form],[data-support-confirm]')) return;
            event.preventDefault();
            if (form.supportValidationPending) return;
            form.supportValidationPending = true;
            queueMicrotask(() => {
                delete form.supportValidationPending;
                if (!form.isConnected) return;
                showSupportFeedback('');
                confirmError.hidden = true;
                config.clearSettingsFeedback(form);
                const invalid = [...form.elements].filter(control => control.willValidate && !control.validity.valid &&
                    control.getClientRects().length && !control.closest('[hidden],[inert]'));
                const first = invalid[0];
                if (!first) return;
                // Keep the date adapter's existing description, even for a missing date.
                for (const date of invalid.filter(control => control.matches('.caffoot-uk-date-text'))) {
                    const hint = date.closest('.caffoot-uk-date-wrap')?.nextElementSibling;
                    if (hint?.matches('.caffoot-uk-date-error')) {
                        hint.textContent = date.value.trim() ? date.validationMessage : 'Enter a date in DD/MM/YYYY format.';date.setAttribute('aria-invalid','true');
                    }
                }
                const groups=new Map();
                for(const control of invalid.filter(field=>!field.matches('.caffoot-uk-date-text'))){
                    const group=control.closest('[data-support-day]')||control;
                    if(!groups.has(group))groups.set(group,[]);
                    groups.get(group).push(control);
                }
                for(const [group,controls] of groups){
                    const message=controls.length>1?'Enter a start and end time.':controls[0].validationMessage;
                    config.showSettingsFeedback(form,message,controls,null,false,
                        edited=>group.contains(edited)&&controls.every(field=>!field.willValidate||field.validity.valid),true);
                }
                first.focus();
            });
        }, true);
        hoursForm.addEventListener('input', event => {
            readSupportWeek(hoursForm, summary);
            const row = event.target.closest('[data-support-day]');
            if(row)config.clearSettingsFeedback(hoursForm,entry=>!entry.canClear&&entry.controls.length&&
                entry.controls.every(field=>row.contains(field)&&(!field.willValidate||field.validity.valid)));
        });
        hoursForm.addEventListener('reset', event => {
            event.preventDefault();
            if (saving) return;
            config.clearSettingsFeedback(hoursForm);
            updateSupportHours();
            showSupportFeedback('Unsaved working hours discarded.');
        });
        section.addEventListener('submit', async event => {
            const form = event.target;
            if (!form.matches('[data-support-form]')) return;
            event.preventDefault();
            const action = form.dataset.supportForm;
            if (action === 'working-hours') {
                const workingHours = readSupportWeek(form, summary);
                if (form.reportValidity()) {
                    await saveSupportSettings({action, calendarRevision:hoursRevision, workingHours}, 'Working hours saved.', form);
                }
                return;
            }
            const payload = {action, ...Object.fromEntries(new FormData(form))};
            await saveSupportSettings(payload, action === 'add-date' ? 'Excluded date added.' : 'Category added.', form, () => form.reset());
        });
        section.addEventListener('click', event => {
            const button = event.target.closest('[data-support-action]');
            if (!button || saving) return;
            const action = button.dataset.supportAction;
            const category = settings.categories.find(item => item.id === Number(button.dataset.id));
            const isRename = action === 'rename-category';
            const [title, description, buttonLabel, success] = {
                'remove-date':['Remove Excluded Date', 'The date will count towards working time from now on if it falls within Working Hours.', 'Remove Date', 'Excluded date removed.'],
                'rename-category':['Rename Category', 'Existing tickets retain their recorded category label.', 'Save Category', 'Category renamed.'],
                'hide-category':['Hide Category', 'The category will be removed from new ticket selections. Existing tickets retain it.', 'Hide Category', 'Category hidden.'],
                'restore-category':['Restore Category', 'The category will appear in new ticket selections again.', 'Restore Category', 'Category restored.']
            }[action];
            const exclusion = settings.excludedDates.find(entry => entry.date === button.dataset.date);
            confirmation = {action, category:category ? {...category} : null, date:button.dataset.date,
                calendarRevision:settings.calendarRevision, success};
            dialog.querySelector('h3').textContent = title;
            const reviewed = exclusion ? exclusion.date.split('-').reverse().join('/') + ' — ' + exclusion.reason :
                category && !isRename ? category.name + ' — ' + (category.hidden ? 'Hidden' : 'Active') : '';
            dialog.querySelector('[data-support-confirm-description]').textContent = reviewed ? reviewed + '. ' + description : description;
            rename.closest('label').hidden = !isRename;
            rename.disabled = !isRename;
            rename.required = isRename;
            rename.value = isRename ? category.name : '';
            config.clearSettingsFeedback(dialog.querySelector('form'));
            config.remember(dialog.querySelector('form'));
            confirmError.hidden = true;
            refreshButton.hidden = true;
            confirmButton.disabled = false;
            confirmButton.textContent = buttonLabel;
            dialog.showModal();
            if (isRename) rename.select();
        });
        const dismiss = () => {
            if (saving) return;
            if (config.hasChanges(dialog.querySelector('form'))) config.discard(() => dialog.close(), true);
            else dialog.close();
        };
        dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
        dialog.querySelector('[data-support-cancel]').addEventListener('click', dismiss);
        refreshButton.addEventListener('click', async () => {
            if (saving || refreshButton.hidden) return;
            saving = true;
            section.setAttribute('aria-busy', 'true');
            const reviewed = confirmation;
            try {
                const {serviceDesk} = await withPendingFormControls(dialog.querySelector('form'),
                    () => requestServiceDesk('/api/settings/service-desk'));
                if (!section.isConnected || !dialog.open || confirmation !== reviewed) return;
                const hoursDirty = config.hasChanges(hoursForm);
                const hoursUnchanged = JSON.stringify(settings.workingHours) === JSON.stringify(serviceDesk.workingHours);
                if (hoursUnchanged && hoursRevision === settings.calendarRevision) hoursRevision = serviceDesk.calendarRevision;
                settings = serviceDesk;
                if (!hoursDirty) updateSupportHours();
                updateSupportTimezone();
                renderSupportLists(section, settings);
                dialog.close();
                const currentCategory = reviewed.category && settings.categories.find(item => item.id === reviewed.category.id);
                const rowAction = currentCategory ? section.querySelector(`[data-id="${currentCategory.id}"][data-support-action="${currentCategory.hidden ? 'restore' : 'hide'}-category"]`) :
                    reviewed.date && section.querySelector(`[data-date="${reviewed.date}"][data-support-action="remove-date"]`);
                const fallback = reviewed.category ? section.querySelector('[data-support-form="add-category"] [name="name"]') :
                    section.querySelector('[data-support-form="add-date"] .caffoot-uk-date-text, [data-support-form="add-date"] input[type=date]:not([aria-hidden=true])');
                (rowAction || fallback)?.focus();
                showSupportFeedback('Current settings loaded. Review the record before confirming again.');
            } catch (error) {
                if (section.isConnected && dialog.open && confirmation === reviewed) {
                    confirmError.textContent = error.message + ' Refresh the current details before confirming again.';
                    confirmError.hidden = false;
                }
            } finally {
                saving = false;
                section.removeAttribute('aria-busy');
            }
        });
        dialog.querySelector('form').addEventListener('submit', async event => {
            event.preventDefault();
            if (saving || confirmButton.disabled) return;
            const {action, category, date, calendarRevision, success} = confirmation;
            const payload = category ? {action, id:category.id} : {action, date};
            if (action === 'rename-category') Object.assign(payload, {name:rename.value, previousName:category.name});
            if (action === 'remove-date') payload.calendarRevision = calendarRevision;
            if (action === 'hide-category' || action === 'restore-category')
                Object.assign(payload, {previousName:category.name, previousHidden:Boolean(category.hidden)});
            await saveSupportSettings(payload, success, dialog.querySelector('form'), () => {
                dialog.close();
                const nextAction = action === 'hide-category' ? 'restore-category' : action === 'restore-category' ? 'hide-category' : action;
                const rowAction = category && section.querySelector(`[data-id="${category.id}"][data-support-action="${nextAction}"]`);
                (rowAction || section.querySelector('[data-support-form="add-date"] .caffoot-uk-date-text, [data-support-form="add-date"] input[type=date]:not([aria-hidden=true])'))?.focus();
            });
        });
    }

    function renderReportActivity(report, values, rows, notice, message = '') {
        const available = report?.available;
        for (const key of ['created', 'closed', 'reopened']) {
            values[key].textContent = available ? report.counts[key] : '—';
        }
        const minutes = available && report.averageSeconds !== null ? Math.floor(report.averageSeconds / 60) : null;
        values.average.textContent = minutes === null ? '—' : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
        notice.textContent = message || (report?.timezoneWarning
            ? 'Reports are unavailable until you set a valid time zone (TZ) in your deployment configuration and recreate the Caffoot Lite container.'
            : report && !available ? 'Reports for the selected dates are unavailable until your administrator sets the installation time zone.'
            : report?.durationUnavailable ? 'Average resolution time is unavailable because at least one ticket closed in this period has no complete record of working time.'
            : '');
        notice.hidden = !notice.textContent;
        rows.innerHTML = available && report.technicians.length
            ? report.technicians.map(person => `<tr><th scope="row">${escapeHtml(person.name)}</th>
                <td>${person.started}</td><td>${person.closed}</td></tr>`).join('')
            : `<tr><td colspan="3">${available ? 'No technicians are available.' : '—'}</td></tr>`;
    }

    function hydrateTicketReporting(page) {
        const panel = page.querySelector('.service-desk-report');
        const period = panel.querySelector('[data-report-period]');
        const dates = panel.querySelector('[data-report-dates]');
        const from = dates.querySelector('[name="from"]');
        const to = dates.querySelector('[name="to"]');
        const rows = panel.querySelector('[data-report-technicians]');
        const notice = panel.querySelector('[data-report-notice]');
        const values = Object.fromEntries([...panel.querySelectorAll('[data-report-metric]')]
            .map(element => [element.dataset.reportMetric, element]));
        let latest = 0, pending = Promise.resolve(), initialised = false, today, stopped = false;

        function requestReport(payload) {
            if (stopped) return;
            const version = ++latest;
            panel.setAttribute('aria-busy', 'true');
            pending = pending.then(async () => {
                if (stopped || !page.isConnected) return;
                try {
                    const report = await requestTickets('report', payload);
                    if (!page.isConnected || version !== latest) return;
                    if (!initialised) {
                        period.value = report.preference.period;
                        from.value = report.preference.from || '';
                        to.value = report.preference.to || '';
                        dates.hidden = period.value !== 'custom';
                        window.caffootUkDates?.sync(dates);
                        initialised = true;
                    }
                    today = report.today;
                    notice.removeAttribute('data-validation-message');
                    renderReportActivity(report, values, rows, notice);
                } catch (error) {
                    if (page.isConnected && version === latest) {
                        notice.setAttribute('data-validation-message','');
                        renderReportActivity(null, values, rows, notice, error.message);
                    }
                } finally {
                    if (version === latest) {
                        panel.removeAttribute('aria-busy');
                        period.disabled = false;
                    }
                }
            });
        }

        let releaseDateError;
        const dateError = document.createElement('small');
        dateError.id='service-desk-report-date-error';
        dateError.setAttribute('role','alert');
        dateError.setAttribute('data-validation-message','');
        function clearReportDateError(){
            releaseDateError?.();releaseDateError=null;dateError.remove();
        }
        function selectReportPeriod() {
            if (stopped) return;
            const custom = period.value === 'custom';
            dates.hidden = !custom;
            if (!custom) {clearReportDateError();return requestReport({period: period.value});}
            if (!from.value && !to.value && today) {
                from.value = today.slice(0, 8) + '01';
                to.value = today;
                window.caffootUkDates?.sync(dates);
            }
            if (!from.value || !to.value || from.value > to.value || !from.validity.valid || !to.validity.valid) {
                ++latest;
                panel.removeAttribute('aria-busy');
                renderReportActivity(null, values, rows, notice);
                clearReportDateError();
                const date = !from.value || !from.validity.valid ? from : to;
                const wrapper=date.closest('.caffoot-uk-date-wrap');
                const control=wrapper?.querySelector('.caffoot-uk-date-text') || date;
                const standardError=wrapper?.nextElementSibling;
                if (!standardError?.matches('.caffoot-uk-date-error:not(:empty)')){
                    const field = date === from ? 'From' : 'To';
                    dateError.textContent = from.value && to.value && from.value > to.value
                        ? 'The To date must be on or after the From date.'
                        : 'Enter a valid ' + field + ' date.';
                    (standardError?.matches('.caffoot-uk-date-error') ? standardError : wrapper || date).after(dateError);
                    releaseDateError=associateValidationError(control,dateError);
                }
                return;
            }
            clearReportDateError();
            requestReport({period:'custom', from:from.value, to:to.value});
        }

        period.addEventListener('change', selectReportPeriod);
        dates.addEventListener('change', selectReportPeriod);
        requestReport();
        return {
            refresh() {
                if (!stopped && page.isConnected && (dates.hidden || (from.value && to.value && from.value <= to.value))) requestReport();
            },
            stop(message) {
                stopped = true;
                ++latest;
                if (!message || !page.isConnected) return;
                panel.removeAttribute('aria-busy');
                period.disabled = true;
                clearReportDateError();
                from.value = to.value = '';
                dates.hidden = true;
                window.caffootUkDates?.sync(dates);
                renderReportActivity(null, values, rows, notice, message);
            }
        };
    }

    function hydrateTicketQueue(container) {
        stopQueue();
        const page = container.querySelector('.service-desk-page');
        const employee = page.classList.contains('employee-tickets');
        const filters = page.querySelector('form[role="search"]');
        const counts = page.querySelector('[data-ticket-workload]');
        const rows = page.querySelector('[data-ticket-rows]');
        const count = page.querySelector('[data-ticket-count]');
        const pagination = page.querySelector('[data-ticket-pagination]');
        const shortcuts = ['Awaiting IT attention', 'Being worked on', 'Waiting for the next step'];
        const shortcutIcons = ['i-box', 'i-tool', 'i-history'];
        let scope = employee ? 'personal' : 'it';
        let offset = 0, pendingSearch, request, backgroundRequest = false;
        let timer, stopped = false, report, observer, lastCount = '';

        function pause() {
            clearInterval(timer);
            timer = undefined;
            if (backgroundRequest) {
                request?.abort();
                request = undefined;
                backgroundRequest = false;
            }
        }

        function stop(message) {
            stopped = true;
            pause();
            observer?.disconnect();
            clearTimeout(pendingSearch);
            pendingSearch = undefined;
            request?.abort();
            page.removeAttribute('aria-busy');
            report?.stop(message);
            if (queueRefresh?.stop === stop) queueRefresh = undefined;
        }

        function deny(message) {
            stop(message);
            counts.replaceChildren();
            rows.replaceChildren();
            pagination.hidden = true;
            count.textContent = message;
            filters.elements.technician.innerHTML = ticketOptions([['', 'All Technicians']]);
            page.querySelector('[data-ticket-create]').hidden = true;
        }

        function accessLost() {
            if (window.caffootSessionRedirectPending || unreadStopped) {
                deny('Sign in again to use Service Desk.');
                return true;
            }
            if (!config?.canRead()) {
                deny('You no longer have permission for this Service Desk action.');
                return true;
            }
            return false;
        }

        function safeToRefresh() {
            const focused = document.activeElement;
            return !document.hidden && !document.getElementById('app')?.inert &&
                !document.querySelector('#modal-container:not(.hidden)') && !pendingSearch &&
                !(page.contains(focused) && ((focused.matches('input,select,textarea,[contenteditable="true"]') &&
                    focused !== page.querySelector('.service-desk-report select[data-report-period]')) ||
                    rows.contains(focused) || pagination.contains(focused)));
        }

        function autoRefresh() {
            if (stopped) return;
            if (!page.isConnected) return stop();
            if (accessLost()) return;
            if (!request && safeToRefresh()) void refreshQueue(true);
        }

        function resume(immediate = true) {
            if (stopped || document.hidden) return;
            if (!timer) timer = setInterval(autoRefresh, 30000);
            if (immediate) autoRefresh();
        }

        async function refreshQueue(background = false) {
            if (stopped || !page.isConnected || (!employee && accessLost())) return;
            clearTimeout(pendingSearch);
            pendingSearch = undefined;
            request?.abort();
            const controller = new AbortController();
            request = controller;
            backgroundRequest = background;
            const signal = controller.signal;
            const params = new URLSearchParams();
            for (const [key, value] of new FormData(filters)) {
                if (!value) continue;
                if (key === 'equipment') {
                    const [kind, id] = JSON.parse(value);
                    params.set('equipmentKind', kind);
                    params.set('equipmentId', id);
                } else params.set(key, value);
            }
            params.set('offset', offset);
            if (!background) page.setAttribute('aria-busy', 'true');
            try {
                const data = await requestTickets('tickets?' + params, undefined, signal, scope);
                if (signal.aborted || stopped || !page.isConnected) return;
                if (!employee && accessLost()) return;
                if (background && !safeToRefresh()) return;
                if (offset > 0 && !data.tickets.length) {
                    offset = Math.max(0, offset - pageSize);
                    void refreshQueue(background);
                    return;
                }
                if (!employee) {
                    const technician = filters.elements.technician;
                    const selected = technician.value;
                    const choices = data.technicians.map(entry => [entry.id, entry.name]);
                    if (selected && !choices.some(([id]) => String(id) === selected)) {
                        choices.push([selected, technician.selectedOptions[0].textContent]);
                    }
                    technician.innerHTML = ticketOptions([['', 'All Technicians'], ...choices], selected);
                }
                if (background && counts.children.length === 3) {
                    for (const button of counts.querySelectorAll('[data-workload-status]')) {
                        const strong = button.querySelector('strong');
                        const value = String(data.workloadCounts[button.dataset.workloadStatus]);
                        if (strong.textContent !== value) strong.textContent = value;
                    }
                } else counts.innerHTML = statuses.slice(0, 3).map((status, index) => `
                    <button type="button" class="service-desk-workload-card" data-workload-status="${status}" aria-pressed="${status === filters.elements.status.value}">
                        <span class="service-desk-stat-head">${status}<span aria-hidden="true">${employee
                            ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><use href="#${shortcutIcons[index]}"/></svg>`
                            : ['◫','⚒','Ⅱ'][index]}</span></span>
                        <strong>${data.workloadCounts[status]}</strong><small>${employee ? shortcuts[index] : 'View Matching Tickets →'}</small>
                    </button>`).join('');
                rows.innerHTML = renderTicketRows(data.tickets, scope);
                if (!background) void refreshUnread();
                const first = data.tickets.length ? offset + 1 : 0;
                const total = Object.values(data.workloadCounts).reduce((sum, value) => sum + value, 0);
                lastCount = employee && data.filteredTotal <= pageSize
                    ? `Showing ${data.tickets.length} of ${total} ${total === 1 ? 'ticket' : 'tickets'}`
                    : `Showing ${first}–${offset + data.tickets.length} of ${data.filteredTotal} ${data.filteredTotal === 1 ? 'ticket' : 'tickets'}`;
                if (count.textContent !== lastCount) count.textContent = lastCount;
                const focusedPager = pagination.contains(document.activeElement);
                const pager = document.activeElement;
                pagination.hidden = data.filteredTotal <= pageSize;
                pagination.querySelector('[data-ticket-page="-1"]').disabled = offset === 0;
                pagination.querySelector('[data-ticket-page="1"]').disabled = offset + pageSize >= data.filteredTotal;
                if (focusedPager && (pagination.hidden || pager.disabled)) {
                    count.tabIndex = -1;
                    ((!pagination.hidden && pagination.querySelector('[data-ticket-page]:enabled')) || count).focus({preventScroll:true});
                }
            } catch (error) {
                if (signal.aborted || stopped || !page.isConnected) return;
                if (!employee && [401,403].includes(error.status)) return deny(error.message);
                if (background) {
                    if (!safeToRefresh()) return;
                    const message = (lastCount ? lastCount + ' · ' : '') + 'Automatic refresh failed. Retrying…';
                    if (count.textContent !== message) count.textContent = message;
                    return;
                }
                lastCount = '';
                counts.replaceChildren();
                rows.replaceChildren();
                const focusedPager = pagination.contains(document.activeElement);
                pagination.hidden = true;
                count.textContent = error.message;
                if (focusedPager) { count.tabIndex = -1; count.focus({preventScroll:true}); }
                if (error.status === 403) page.querySelector('[data-ticket-create],[data-employee-ticket-create]').hidden = true;
            } finally {
                if (request === controller) {
                    request = undefined;
                    backgroundRequest = false;
                    page.removeAttribute('aria-busy');
                }
            }
        }
        function changeTicketFilters() {
            offset = 0;
            void refreshQueue();
        }
        filters.addEventListener('submit', event => {
            event.preventDefault();
            changeTicketFilters();
        });
        function resetTicketFilters(status = 'Open') {
            const fields = employee ? ['search','equipment'] : ['search','priority','assignment','technician'];
            for (const field of fields) filters.elements[field].value = '';
            filters.elements.status.value = status;
            filters.elements.sort.value = 'newest';
            changeTicketFilters();
        }
        filters.addEventListener('reset', event => {
            event.preventDefault();
            resetTicketFilters(employee ? '' : 'Open');
        });
        page.addEventListener('change', event => {
            if (event.target.form === filters && event.target.name !== 'search') changeTicketFilters();
        });
        filters.elements.search.addEventListener('input', () => {
            clearTimeout(pendingSearch);
            request?.abort();
            pendingSearch = setTimeout(changeTicketFilters, 220);
        });
        page.addEventListener('click', event => {
            const shortcut = event.target.closest('[data-workload-status]');
            const navigation = event.target.closest('[data-ticket-page]');
            if (shortcut) {
                filters.elements.status.value = shortcut.dataset.workloadStatus;
                if (!employee) filters.elements.assignment.value = '';
                changeTicketFilters();
                if (!employee) {
                    page.querySelector('#service-desk-queue').scrollIntoView({block:'start'});
                    filters.elements.status.focus({preventScroll:true});
                }
            } else if (navigation) {
                offset += Number(navigation.dataset.ticketPage) * pageSize;
                void refreshQueue();
            }
        });
        if (!employee) {
            report = hydrateTicketReporting(page);
            queueRefresh = {refresh:refreshQueue, reset:resetTicketFilters, report:report.refresh, stop, pause, resume};
            observer = new MutationObserver(() => { if (!page.isConnected) stop(); });
            observer.observe(container, {childList:true});
            void refreshQueue();
            resume(false);
            return;
        }
        const scopeTabs = [...page.querySelectorAll('[data-ticket-scope]')];
        const context = page.querySelector('[data-ticket-context]');
        const caption = page.querySelector('[data-ticket-scope-caption]');
        const panel = page.querySelector('[role="tabpanel"]');
        let equipmentRequest;
        async function selectEmployeeScope(next, focus = false) {
            if (!page.isConnected) return;
            scope = next;
            page.dataset.employeeScope = next;
            const department = next === 'department';
            for (const tab of scopeTabs) {
                const selected = tab.dataset.ticketScope === next;
                tab.setAttribute('aria-selected', selected);
                tab.tabIndex = selected ? 0 : -1;
                if (selected) {
                    panel.setAttribute('aria-labelledby', tab.id);
                    if (focus) tab.focus();
                }
            }
            page.querySelector('[data-ticket-list-heading]').textContent = department ? 'Department Ticket List' : 'My Ticket List';
            caption.textContent = department ? 'Shared Equipment' : 'My Requests & Equipment';
            context.textContent = department ? 'Tickets for equipment shared with your current Department.'
                : 'Your General IT Requests and tickets linked to equipment assigned to you, including requests raised by IT Support.';
            counts.replaceChildren();
            rows.replaceChildren();
            count.textContent = 'Loading Tickets…';
            pagination.hidden = true;
            filters.elements.equipment.innerHTML = ticketOptions([['', 'All Equipment']]);
            resetTicketFilters();
            equipmentRequest?.abort();
            equipmentRequest = new AbortController();
            const signal = equipmentRequest.signal;
            try {
                const result = await requestTickets('equipment', undefined, signal, next);
                if (signal.aborted || !page.isConnected) return;
                if (department) {
                    caption.textContent = result.department ? result.department + ' · Shared Equipment' : 'Shared Equipment';
                    context.textContent = result.department
                        ? `Current members of ${result.department} can view permitted conversations for shared equipment, including requests raised by colleagues.`
                        : 'Your Staff record has no current Department.';
                }
                const choices = new Map();
                for (const item of result.equipment) {
                    const key = JSON.stringify([item.kind, item.id]);
                    choices.set(key, item.label.replace(/ · Issue \d+$/, ''));
                }
                filters.elements.equipment.innerHTML = ticketOptions([['', 'All Equipment'], ...choices]);
            } catch (error) {
                if (!signal.aborted && page.isConnected) context.textContent = error.message;
            }
        }
        for (const tab of scopeTabs) {
            tab.addEventListener('click', () => void selectEmployeeScope(tab.dataset.ticketScope));
            tab.addEventListener('keydown', event => {
                if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
                event.preventDefault();
                const index = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - scopeTabs.indexOf(tab);
                void selectEmployeeScope(scopeTabs[index].dataset.ticketScope, true);
            });
        }
        employeeQueueRefresh = {refresh:refreshQueue, select:selectEmployeeScope};
        void selectEmployeeScope(scope);
    }

    function renderTicketEquipmentPanel(kind, id) {
        if (!config?.canRead()) return '';
        const panelClass = kind === 'device' ? 'device-review-panel full' : 'card card-padded';
        return `<section class="${panelClass} service-desk-equipment" tabindex="-1" data-ticket-equipment-kind="${kind}" data-ticket-equipment-id="${escapeHtml(id)}">
          <h3 tabindex="-1">Linked Tickets</h3><div data-ticket-equipment-results aria-live="polite">Loading Tickets…</div>
        </section>`;
    }

    function hydrateTicketEquipment(root) {
        for (const panel of root.querySelectorAll('[data-ticket-equipment-kind]:not([data-ticket-equipment-ready])')) {
            panel.dataset.ticketEquipmentReady = '';
            const result = panel.querySelector('[data-ticket-equipment-results]');
            const query = new URLSearchParams({equipmentKind:panel.dataset.ticketEquipmentKind,
                equipmentId:panel.dataset.ticketEquipmentId, limit:10});
            const linkedPages = {offset:Number(panel.dataset.ticketEquipmentOffset || 0)};
            let pageVersion=0;
            async function refreshEquipmentTickets(navigation = null, restoreFocus = false) {
                const version=++pageVersion;
                function shouldRestoreFocus() {
                    return restoreFocus && (document.activeElement === document.body ||
                        document.activeElement === navigation || panel.contains(document.activeElement));
                }
                query.set('offset', linkedPages.offset);
                try {
                    const {tickets, filteredTotal} = await requestTickets('tickets?' + query);
                    if (!panel.isConnected || version!==pageVersion) return;
                    if (linkedPages.offset && linkedPages.offset >= filteredTotal) {
                        linkedPages.offset=Math.max(0,Math.ceil(filteredTotal/10)*10-10);
                        panel.dataset.ticketEquipmentOffset=String(linkedPages.offset);
                        return refreshEquipmentTickets(navigation, restoreFocus);
                    }
                    const restore = shouldRestoreFocus() || result.contains(document.activeElement);
                    result.innerHTML = tickets.length ? `<ul>${tickets.map(ticket => `<li>
                      <button type="button" class="btn btn-small btn-outline" data-ticket-open="${ticket.id}">${ticketNumber(ticket.id)} · ${escapeHtml(ticket.subject)}</button>
                      ${ticketTag(ticket.status)}</li>`).join('')}</ul>
                      ${filteredTotal > 10 ? `<div class="service-desk-pagination">
                        <button type="button" class="btn btn-small btn-outline" data-linked-page="-1" ${linkedPages.offset === 0 ? 'disabled' : ''}>Previous</button>
                        <button type="button" class="btn btn-small btn-outline" data-linked-page="1" ${linkedPages.offset + 10 >= filteredTotal ? 'disabled' : ''}>Next</button>
                      </div>` : ''}` : 'No linked tickets.';
                    if (restore) {
                        const direction = navigation?.dataset.linkedPage;
                        const sameDirection = direction && result.querySelector(`[data-linked-page="${direction}"]:enabled`);
                        (sameDirection || result.querySelector('[data-linked-page]:enabled') || panel.querySelector('h3')).focus({preventScroll:true});
                    }
                } catch (error) {
                    if (!panel.isConnected || version!==pageVersion) return;
                    const restore = shouldRestoreFocus() || result.contains(document.activeElement);
                    if (error.status === 403 || error.status === 404) {
                        result.replaceChildren();
                        panel.hidden = true;
                    } else {
                        result.innerHTML = '<p>Linked tickets could not be loaded.</p><button type="button" class="btn btn-small btn-outline" data-linked-retry>Retry</button>';
                        if (restore) result.querySelector('[data-linked-retry]').focus({preventScroll:true});
                    }
                }
            }
            panel.addEventListener('click', event => {
                const navigation = event.target.closest('[data-linked-page],[data-linked-retry]');
                if (!navigation || navigation.disabled) return;
                const restoreFocus = navigation === document.activeElement;
                result.querySelectorAll('[data-linked-page],[data-linked-retry]').forEach(button=>{button.disabled=true;});
                if (navigation.hasAttribute('data-linked-page')) {
                    linkedPages.offset = Math.max(0,linkedPages.offset + Number(navigation.dataset.linkedPage) * 10);
                    panel.dataset.ticketEquipmentOffset = String(linkedPages.offset);
                }
                void refreshEquipmentTickets(navigation, restoreFocus);
            });
            panel.addEventListener('ticket-refresh', () => void refreshEquipmentTickets());
            void refreshEquipmentTickets();
        }
    }

    function openTicketWindow(eyebrow, title, subtitle = '', employee = false) {
        config.openModal(renderInterfaceTemplate('service-desk/dialog', [
            eyebrow, escapeHtml(title), escapeHtml(subtitle), employee ? 'My Workspace' : 'Service Desk'
        ]));
        return document.querySelector('.service-desk-dialog');
    }

    function showTicketError(dialog, message) {
        const alert = dialog.root.querySelector('[data-ticket-error]');
        alert.hidden = !message;
        alert.textContent = message || '';
    }

    function clearTicketFieldFeedback(form) {
        const feedback = form?.ticketFieldFeedback;
        if (!feedback) return;
        const {hint, release} = feedback;

        // Restore the field's original help separately from the visible message.
        release();

        hint.remove();
        delete form.ticketFieldFeedback;
    }

    function ticketErrorField(form, error) {
        if (error.status !== undefined && error.status !== 400 &&
            !(error.status === 409 && error.message === 'Reopen the ticket before adding an employee-visible reply.')) return null;
        const rules = [
            [/^Select a Device or IT Asset\.$|^Invalid IT Asset issue\.$|^Invalid equipment association\.$|^Select the specific issue for this IT Asset\.$/, 'equipment'],
            [/^Select an? (?:available )?ticket category\.$/, 'categoryId'],
            [/^Select an active Staff requester\.$/, 'requesterStaffId'],
            [/^Subject (?:is required|must be text)/, 'subject'],
            [/^Description (?:is required|must be text)/, 'description'],
            [/^Affected Software applies|^Select software recorded/, 'affectedSoftware'],
            [/^Message (?:is required|must be text)/, 'body'],
            [/^Invalid message visibility\.$|^Reopen the ticket before adding an employee-visible reply\.$/, 'employeeVisible'],
            [/^Select an eligible technician\.$/, 'technicianId'],
            [/^Select a reassignment reason\.$|^Select an On Hold reason\.$/, 'reason'],
            [/^Explanation (?:is required|must be text)/, 'explanation'],
            [/^Resolution note (?:is required|must be text)/, 'resolutionNote'],
            [/^Select a ticket priority\.$/, 'priority'],
            [/^Each attachment must be|^A ticket can retain up to|^Send a list of attachments\.$|^Invalid attachment fields\.$|^Select a file with a valid attachment name\.$|^The attachment could not be read\.$|^Could not read |^Office document XML |is not a valid PNG, JPEG, PDF, TXT, DOCX or XLSX attachment\.$/, 'attachments']
        ];
        const name = rules.find(([pattern]) => pattern.test(error.message))?.[1];
        return name ? form?.elements.namedItem(name) : null;
    }

    function showTicketFormFeedback(dialog, form, message, field, focus = true) {
        clearTicketFieldFeedback(form);
        if (!form?.isConnected || !field || field.disabled || !field.getClientRects().length) {
            showTicketError(dialog, message);
            if (focus) {
                const alert = dialog.root.querySelector('[data-ticket-error]');
                alert.tabIndex = -1;
                alert.focus();
            }
            return;
        }
        showTicketError(dialog);
        const hint = document.createElement('small');
        hint.id = 'service-desk-field-error';
        hint.className = 'service-desk-field-error';
        hint.setAttribute('role', 'alert');
        hint.textContent = message;
        hint.setAttribute('data-validation-message', '');
        const release = associateValidationError(field, hint);
        // Keep the message after the label so it does not become part of the field name.
        const anchor = field.closest('label') || field;
        anchor.after(hint);
        form.ticketFieldFeedback = {field, hint, release, message};
        if (focus) field.focus();
    }

    function ticketDialogActive(dialog) {
        return dialog === currentDialog && dialog.root.isConnected;
    }

    function confirmTicketDeparture(dialog, next, includeUpdate = true) {
        const forms = [...dialog.root.querySelectorAll('[data-ticket-form]:not([data-ticket-form="messages"])')];
        if (includeUpdate && dialog.updateForm) forms.push(dialog.updateForm);
        if (forms.some(config.hasChanges)) return config.discard(next);
        next();
    }

    async function openCreateTicket(employee = false, linkedEquipment = null) {
        if (!(employee ? config.canUseEmployee() : config.canEdit())) return;
        const subtitle = employee ? 'Ask IT a question or report an equipment problem.'
            : 'Record a problem, maintenance task or support request.';
        const dialog = {employee, equipment:[], root:openTicketWindow('Create Ticket', 'Create Ticket', subtitle, employee)};
        dialog.root.classList.toggle('employee-ticket-dialog', employee);
        currentDialog = dialog;
        try {
            const scope = employee ? 'personal' : 'it';
            const [{equipment, requesters = []}, {categories, softwareCategoryId}, shared] = await Promise.all([requestTickets('equipment', undefined, undefined, scope),
                requestTickets('categories', undefined, undefined, scope),
                employee ? requestTickets('equipment', undefined, undefined, 'department') : null]);
            if (!ticketDialogActive(dialog)) return;
            dialog.equipment = employee ? [
                ...equipment.map(item => ({...item, scope:'personal', label:item.label + ' · Assigned To Me'})),
                ...shared.equipment.map(item => ({...item, scope:'department', label:item.label + ' · Shared With ' + shared.department}))
            ] : equipment;
            const choices = dialog.equipment;
            const selected = linkedEquipment ? choices.findIndex(item => item.scope === linkedEquipment.scope
                && (linkedEquipment.asset ? 'stock-issue-' + item.stockIssueId : item.id) === linkedEquipment.id) : -1;
            const equipmentField = `<label class="service-desk-field">Device / Asset <span aria-hidden="true">*</span><select name="equipment" required>
                ${ticketOptions([['','Select a Device / Asset…'], ...choices.map((entry,index) => [index,entry.label])], selected)}</select></label><div data-ticket-preview hidden></div>`;
            const categoryField = `<label class="service-desk-field">${employee ? 'Ticket Category <span aria-hidden="true">*</span>' : '<span class="ticket-field-caption">Ticket Category <span class="ticket-required" aria-hidden="true">*</span></span>'}<select name="categoryId" required>
                ${ticketOptions([['','Select a Category…'], ...categories.map(entry => [entry.id, entry.name])])}</select></label>`;
            const equipmentHelp = choices.length ? '' : `<p>${employee
                ? 'No equipment is available. Ask IT to check your personal or Department assignment.'
                : 'No authorised equipment is available. Add or check the equipment record before creating a ticket.'}</p>`;
            const body = dialog.root.querySelector('[data-ticket-body]');
            const ticketTypeField = `<label class="service-desk-field">${employee ? 'Ticket Type' : '<span class="ticket-field-caption">Ticket Type</span>'}<select name="ticketKind">
                <option value="equipment" ${choices.length || linkedEquipment ? 'selected' : ''}>Equipment-Linked Ticket</option>
                <option value="general" ${!choices.length && !linkedEquipment ? 'selected' : ''}>General IT Request</option></select></label>`;
            body.innerHTML = `<form id="service-desk-create-form" data-ticket-form="create">
              <div class="device-review-grid"><section class="device-review-panel full">
              <h3>${employee ? 'New Support Request' : 'New Support Ticket'}</h3>
              ${employee ? ticketTypeField : '<div class="aligned-field-row ticket-create-classification">' + ticketTypeField + categoryField + '</div>'}
              ${employee ? '' : `<label class="service-desk-field" data-ticket-requester hidden>Requester <span aria-hidden="true">*</span><select name="requesterStaffId" disabled required>
                ${ticketOptions([['','Select a Staff Member…'], ...requesters.map(entry=>[entry.id,entry.name || 'Unnamed Staff Member'])])}</select></label>`}
              <p data-ticket-general-help hidden>General IT Requests are visible to the requester and authorised Service Desk users. They do not appear in Department Tickets.</p>
              ${employee ? '<div class="employee-ticket-create-fields">' + '<div data-ticket-equipment-fields>' + equipmentField + equipmentHelp + '</div>' + categoryField + '</div>'
                  : '<div data-ticket-equipment-fields>' + equipmentField + '<p>Employee access follows the equipment’s verified assignment.</p>' + equipmentHelp + '</div>'}
              ${employee ? `<div class="device-review-warning service-desk-confidentiality" data-ticket-confidentiality role="status" hidden>
                  <strong>Department Ticket — Confidentiality Warning</strong>
                  <p data-ticket-confidentiality-audience></p>
                  <p><strong>Do not include or attach confidential, personal or sensitive information.</strong></p>
                </div><div data-ticket-software-field hidden>
                  <label class="service-desk-field">Affected Software (Optional)<select name="affectedSoftware" disabled></select></label>
                  <p data-ticket-software-help aria-live="polite"></p>
                </div>` : ''}
              <label class="service-desk-field">Subject <span aria-hidden="true">*</span><input name="subject" maxlength="${employee ? 120 : 200}" required placeholder="Briefly describe the issue"></label>
              <label class="service-desk-field">Description <span aria-hidden="true">*</span><textarea name="description" maxlength="${employee ? 3000 : 16000}" rows="5" required placeholder="Describe the issue or work required…"></textarea></label>
              ${ticketFileInput(employee)}
              <p class="service-desk-info">New tickets start <strong>Open</strong> · <strong>Medium Priority</strong> · <strong>Unassigned</strong>.</p>
              </section></div></form>`;
            dialog.root.querySelector('[data-ticket-footer]').innerHTML = `
              <button type="button" class="btn btn-outline" data-ticket-dismiss>Cancel</button>
              <button type="submit" class="btn btn-primary" form="service-desk-create-form" ${linkedEquipment && selected === -1 ? 'disabled' : ''}>Create Ticket</button>`;
            const form = body.querySelector('form');
            const staleWarning = linkedEquipment && selected === -1 ? (choices.length
                ? 'This equipment is no longer available for a new ticket. Select another Device or IT Asset to continue.'
                : 'This equipment is no longer available for a new ticket.') : '';
            const updateCreateAvailability = () => {
                const general = form.elements.ticketKind.value === 'general';
                const index = form.elements.equipment.value;
                const item = !general && index !== '' && choices[Number(index)];
                const preview = form.querySelector('[data-ticket-preview]');
                preview.innerHTML = item?.kind === 'device' ? ticketDevicePreview(item.preview) : '';
                preview.hidden = !preview.firstElementChild;
                const waitingForReplacement = !!staleWarning && form.elements.equipment.value === '';
                dialog.root.querySelector('button[form="service-desk-create-form"]').disabled = !general
                    && (!choices.length || waitingForReplacement);
                if (staleWarning) {
                    const alert = dialog.root.querySelector('[data-ticket-error]');
                    if (!alert.textContent || alert.textContent === staleWarning)
                        showTicketError(dialog, !general && waitingForReplacement ? staleWarning : '');
                }
            };
            const updateKind = () => {
                const general = form.elements.ticketKind.value === 'general';
                form.querySelector('[data-ticket-equipment-fields]').hidden = general;
                form.elements.equipment.disabled = general;
                form.querySelector('[data-ticket-general-help]').hidden = !general;
                const requester = form.querySelector('[data-ticket-requester]');
                if (requester) { requester.hidden = !general; form.elements.requesterStaffId.disabled = !general; }
                if (employee) {
                    form.querySelector('[data-ticket-confidentiality]').hidden = true;
                    void updateTicketSoftware(dialog, form, softwareCategoryId);
                }
                updateCreateAvailability();
            };
            form.elements.ticketKind.addEventListener('change', updateKind);
            form.elements.equipment.addEventListener('change', updateCreateAvailability);
            updateKind();
            config.remember(form);
            if (employee) {
                const form = body.querySelector('form');
                const updateConfidentiality = () => {
                    const index = form.elements.equipment.value;
                    const item = index === '' ? null : dialog.equipment[Number(index)];
                    const warning = form.querySelector('[data-ticket-confidentiality]');
                    warning.hidden = form.elements.ticketKind.value === 'general' || item?.scope !== 'department' || !(item.kind === 'device' || item.associationId);
                    if (!warning.hidden) {
                        const device = item.associationId ? 'the Device this equipment is associated with' : 'this Device';
                        warning.querySelector('[data-ticket-confidentiality-audience]').textContent =
                            'This ticket, employee-visible replies and permitted attachments will be visible to authorised Staff Members in any Department currently or subsequently assigned to ' + device + '.';
                    }
                };
                updateConfidentiality();
                form.addEventListener('change', event => {
                    if (['equipment','ticketKind'].includes(event.target.name)) updateConfidentiality();
                    if (['equipment','categoryId'].includes(event.target.name))
                        void updateTicketSoftware(dialog, form, softwareCategoryId);
                });
            }
        } catch (error) {
            if (ticketDialogActive(dialog)) {
                dialog.root.querySelector('[data-ticket-body]').replaceChildren();
                showTicketError(dialog, error.message);
            }
        }
    }

    async function updateTicketSoftware(dialog, form, categoryId) {
        dialog.softwareRequest?.abort();
        const select = form.elements.affectedSoftware;
        const field = select.closest('[data-ticket-software-field]');
        const help = field.querySelector('[data-ticket-software-help]');
        const equipment = form.elements.equipment.value;
        const item = equipment === '' ? null : dialog.equipment[Number(equipment)];
        field.hidden = form.elements.ticketKind.value === 'general' || !(item?.kind === 'device' && ['Laptop', 'Desktop'].includes(item.type) &&
            Number(form.elements.categoryId.value) === categoryId);
        select.disabled = true;
        select.innerHTML = ticketOptions([['','Select Software…']]);
        help.removeAttribute('data-validation-message');
        if (field.hidden) return;
        dialog.softwareRequest = new AbortController();
        const signal = dialog.softwareRequest.signal;
        help.textContent = 'Loading recorded software…';
        try {
            const {software} = await requestTickets('software?' + new URLSearchParams({deviceId:item.id}), undefined, signal, item.scope);
            if (!ticketDialogActive(dialog) || signal.aborted) return;
            select.innerHTML = ticketOptions([['','Select Software…'], ...software.map(entry => [entry.key, entry.label])]);
            select.disabled = false;
            help.textContent = 'Choose software recorded on this Device or Other / Not Listed.';
        } catch (error) {
            if (ticketDialogActive(dialog) && !signal.aborted) {
                help.setAttribute('data-validation-message','');
                help.textContent = error.message;
            }
        }
    }

    async function openTicketDetails(id, source, scope = 'it') {
        const employee = scope !== 'it';
        const dialog = {id, scope, employee, tab:'Overview', root:openTicketWindow('Ticket Details', ticketNumber(id), '', employee), source};
        dialog.root.classList.toggle('employee-ticket-dialog', employee);
        currentDialog = dialog;
        await refreshTicketDetails(dialog);
    }

    const ticketAccessFailed = error => [401,403,404].includes(error.status);

    function clearTicketDetails(dialog) {
        const root = dialog.root;
        dialog.ticket = dialog.updates = dialog.action = dialog.pendingRead = dialog.tabLoad = null;
        root.querySelector('h2').textContent = ticketNumber(dialog.id);
        root.querySelector('[data-ticket-equipment]')?.remove();
        root.querySelector('[data-ticket-subtitle]').textContent = '';
        root.querySelector('[data-ticket-body]').replaceChildren();
        const nav = root.querySelector('[data-ticket-tabs]');
        nav.replaceChildren();
        nav.hidden = true;
        root.querySelector('[data-ticket-footer]').innerHTML = closeTicketWindowButton;
    }

    async function refreshTicketDetails(dialog) {
        clearTicketDetails(dialog);
        try {
            const ticket = await requestTickets('tickets/' + dialog.id, undefined, undefined, dialog.scope);
            if (!ticketDialogActive(dialog)) return false;
            dialog.ticket = ticket;
            if (!dialog.employee && !ticket.canEdit) dialog.updateForm = null;
            dialog.root.querySelector('h2').textContent = ticketNumber(ticket.id) + ' — ' + ticket.subject;
            return await showTicketTab(dialog);
        } catch (error) {
            if (ticketDialogActive(dialog)) {
                if (ticketAccessFailed(error)) dialog.updateForm = null;
                showTicketError(dialog, error.message);
            }
            return false;
        }
    }

    function ticketRequester(ticket) {
        // A selected person can have a blank name. Equipment can also have no individual requester.
        return ticket.employee == null ? ticket.author : ticket.employee || 'Unnamed Staff Member';
    }

    function requesterFact(ticket) {
        return ticket.redundantRequester === true ? '' : ticketFact('Requester', ticketRequester(ticket));
    }

    // The cards replace the summary only while Overview is on screen.
    function showTicketContext(dialog, overview = false) {
        const {root, ticket, employee} = dialog;
        const general = ticket.ticketKind === 'general';
        const equipment = ticketEquipmentHeading(ticket);
        const subtitle = root.querySelector('[data-ticket-subtitle]');
        if (employee) {
            const assignment = ticket.technician || 'Unassigned';
            subtitle.textContent = overview
                ? (general ? equipment + ' · ' : '') + assignment
                : `${equipment} · ${ticket.status} · ${assignment}`;
            return;
        }
        let line = root.querySelector('[data-ticket-equipment]');
        if (!line) {
            line = document.createElement('p');
            line.className = 'service-desk-ticket-equipment';
            line.dataset.ticketEquipment = '';
            root.querySelector('h2').after(line);
        }
        line.textContent = general ? equipment : `Device / Asset: ${equipment}`;
        line.hidden = overview && !general;
        subtitle.hidden = overview;
        subtitle.textContent = `Requester: ${ticketRequester(ticket)} · ${ticket.status} · ${ticket.priority} Priority`;
    }

    function ticketFact(label, value, edit = '') {
        return `<div><dt${edit ? ' class="service-desk-edit-heading"' : ''}>${label}${edit}</dt><dd>${escapeHtml(value)}</dd></div>`;
    }

    function ticketCreatorFact(ticket, scope) {
        return '<div><dt>Created By</dt><dd>' + ticketCreator(ticket, scope) + '</dd></div>';
    }

    function renderTicketOverview(ticket) {
        const edit = (key, label) => ticket.canEdit ? ` <button type="button" class="device-review-smallbtn" data-ticket-edit-field="${key}" aria-label="Edit ${label}"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19l-5 1z"/></svg> Edit</button>` : '';
        return `<div class="device-review-grid">
          <section class="device-review-panel"><h3>Ticket Information</h3><p>Current support request and classification.</p>
            <dl class="device-review-facts">
              ${ticketFact('Ticket Number', ticketNumber(ticket.id))}${ticketCreatorFact(ticket, 'it')}${ticketFact('Status', ticket.status)}
              ${ticketFact('Ticket Category', ticket.category, edit('category', 'Ticket Category'))}
              ${ticket.affectedSoftware ? ticketFact('Affected Software', ticket.affectedSoftware) : ''}
              ${ticketFact('Priority', ticket.priority, edit('priority', 'Priority'))}
              ${ticketFact('Assigned Technician', ticket.technician || 'Unassigned')}${ticketFact('Last Updated', ticketDate(ticket.updatedAt))}
            </dl><div data-ticket-classification></div></section>
          ${ticket.ticketKind === 'general' ? `<section class="device-review-panel"><h3>General IT Request</h3>
            <dl class="device-review-facts">${requesterFact(ticket)}${ticketFact('Ticket Audience', 'Requester and authorised Service Desk users')}</dl></section>` : `          <section class="device-review-panel"><h3>Equipment${ticket.redundantRequester === true ? '' : ' &amp; Requester'}</h3><p>This ticket stays linked to its canonical Device / IT Asset.</p>
            <dl class="device-review-facts">${ticketEquipmentFact(ticket)}
              ${ticket.equipmentKind !== 'device' ? ticketFact('Equipment Type', ticketEquipmentType(ticket) || 'Not Recorded') : ''}${requesterFact(ticket)}${ticketFact('Equipment Record', 'Linked To IT Inventory')}
              ${ticketFact('Ticket Audience', 'Derived from verified equipment assignment')}</dl></section>
`}
          <section class="device-review-panel full"><h3>${ticket.ticketKind === 'general' ? 'Original Request' : 'Original Problem'}</h3><p class="service-desk-message-text">${escapeHtml(ticket.description)}</p></section>
          </div>`;
    }

    function renderEmployeeTicketOverview(ticket, scope, statusDetails) {
        const notice = ticket.status === 'On Hold' && statusDetails?.reason
            ? `<section class="device-review-panel full"><h3>On Hold</h3><p>Reason <strong>${escapeHtml(statusDetails.reason)}</strong></p>
                ${statusDetails.explanation ? `<p class="service-desk-message-text">${escapeHtml(statusDetails.explanation)}</p>` : ''}</section>`
            : ticket.status === 'Closed' && statusDetails?.body
                ? `<section class="device-review-panel full"><h3>Resolution Note</h3><p class="service-desk-message-text">${escapeHtml(statusDetails.body)}</p></section>`
                : '';
        return `<div class="device-review-grid">
          <section class="device-review-panel"><h3>Ticket Information</h3><p>Current status and the people involved in your support request.</p>
            <dl class="device-review-facts">
              ${ticketFact('Ticket Number', ticketNumber(ticket.id))}${requesterFact(ticket)}${ticketCreatorFact(ticket, scope)}
              ${ticketFact('Status', ticket.status)}${ticketFact('Priority', ticket.priority)}
              ${ticketFact('Assigned To', ticket.technician || 'Unassigned')}${ticketFact('Category', ticket.category)}
              ${ticket.affectedSoftware ? ticketFact('Affected Software', ticket.affectedSoftware) : ''}
            </dl></section>
          ${ticket.ticketKind === 'general' ? `<section class="device-review-panel"><h3>General IT Request</h3>
            <p>Visible to you and authorised Service Desk users.</p></section>` : `          <section class="device-review-panel"><h3>Linked Equipment</h3><p>Each ticket remains linked to its original Device or IT Asset.</p>
            <dl class="device-review-facts">${ticketEquipmentFact(ticket)}
              ${ticketFact('Assignment', scope === 'personal' ? 'Assigned To Me' : 'Shared With My Department')}
              ${ticketFact('Equipment Type', ticket.equipmentKind === 'device' ? ticket.preview?.type || window.caffootPublicDeviceTypeName(ticket.equipmentType || '—') : ticketEquipmentType(ticket) || 'Not Recorded')}${ticketFact('Last Updated', ticketDate(ticket.updatedAt))}
            </dl></section>
`}
          <section class="device-review-panel full"><h3>${ticket.ticketKind === 'general' ? 'Original Request' : 'Reported Problem'}</h3><p class="service-desk-message-text">${escapeHtml(ticket.description)}</p></section>
          ${notice}</div>`;
    }

    function ticketFileInput(employee = false) {
        return `<label class="service-desk-field">${employee ? 'Attachment' : 'Attachments'} (Optional)<input name="attachments" type="file" ${employee ? '' : 'multiple'} accept="${fileFormats}"></label>
          <p>PNG, JPEG, PDF, TXT, DOCX or XLSX. Up to 10 MB per file and 100 MB retained per ticket.</p>`;
    }

    function renderTicketUpdates(ticket, messages, attachments, scope, originalRequest, visibleDraft) {
        const employee = scope !== 'it';
        if (!employee && (!originalRequest || ['author','body','createdAt'].some(key => typeof originalRequest[key] !== 'string')))
            throw new Error('The original request could not be loaded. Reopen Updates to try again.');
        const conversation = employee ? [
            {author:ticket.author, kind:'Original Request', body:ticket.description, createdAt:ticket.createdAt}, ...messages
        ] : [{...originalRequest, kind:'Original Request', employeeVisible:true}, ...messages];
        const entries = conversation.map(message => {
            const files = attachments.filter(attachment => attachment.messageId === message.id);
            const label = employee || ['Resolution Note','Original Request'].includes(message.kind) ? ' · ' + message.kind : '';
            const original = message.kind === 'Original Request';
            const photo = original ? ticket.creatorHasPhoto && 'creatorphoto' : message.hasPhoto && 'messagephoto/' + message.id;
            const avatar = contextualProfileAvatar(message.author, photo ? apiRoot + scope + '/tickets/' + ticket.id + '/' + photo : '');
            return `<article class="service-desk-message">
              <div class="service-desk-message-head"><div class="service-desk-person">${avatar}<div><strong>${escapeHtml(message.author + label)}</strong>
              <small>${ticketDate(message.createdAt)}${message.editedAt ? ' · Edited (Audited)' : ''}</small></div></div>
              ${ticket.canEdit && message.editable ? `<button type="button" class="device-review-smallbtn" data-ticket-edit-message="${message.id}">Edit</button>` : ''}</div>
              <p class="service-desk-message-text">${escapeHtml(message.body)}</p>
              ${employee ? '' : `<div class="service-desk-visibility" data-internal="${!message.employeeVisible}">${message.employeeVisible ? '◉ Employee Visible' : '▣ Internal · IT Only'}</div>`}
              ${files.length ? `<ul class="service-desk-files">${files.map(file => `<li>
                <a href="${apiRoot}${scope}/tickets/${ticket.id}/attachments/${file.id}">${escapeHtml(file.filename)}</a>
                ${ticket.canEdit ? `<button type="button" class="device-review-smallbtn" data-ticket-remove-file="${file.id}" aria-label="Remove ${escapeHtml(file.filename)}">Remove</button>` : ''}
                </li>`).join('')}</ul>` : ''}
            </article>`;
        }).join('');
        if (employee) {
            return `<div class="device-review-grid"><section class="device-review-panel full">
              <h3>Ticket Conversation</h3><p>${ticket.ticketKind === 'general'
                ? 'Follow replies and updates shared with you by IT.'
                : 'Updates shared with you and other currently authorised Department members, where applicable.'}</p>
              ${entries}
              ${ticket.status === 'Closed' ? '<p class="service-desk-info">Select <strong>Reopen Ticket</strong> before sending a reply or adding an attachment.</p>'
                : `<form data-ticket-form="messages">
                    <label class="service-desk-field">Reply To IT <span aria-hidden="true">*</span>
                    <textarea name="body" rows="4" maxlength="3000" required placeholder="Write your message to the IT team…"></textarea></label>
                    ${ticketFileInput(true)}
                    <div class="service-desk-form-actions"><button type="submit" class="btn btn-primary">Send Reply</button></div>
                  </form>`}
              </section></div>`;
        }
        return `<div class="device-review-grid">
          <section class="device-review-panel full"><h3>Ticket Updates</h3><p>Original request, employee replies and technician notes, with permitted visibility.</p>
            ${entries || '<p>No updates have been added to this ticket yet.</p>'}</section>
          ${ticket.canEdit ? `<section class="device-review-panel full"><h3>${ticket.status === 'Closed' ? 'Add Internal Note' : 'Add Ticket Update'}</h3>
            <form data-ticket-form="messages">
              <label class="service-desk-field">Update<textarea name="body" rows="4" maxlength="16000" required placeholder="Record progress or write a message to the employee…"></textarea></label>
              ${ticket.status === 'Closed' ? '<p>Closed tickets accept internal IT notes. Reopen before adding an employee-visible update.</p>' : ''}
              ${ticket.status !== 'Closed' || visibleDraft ? '<label class="device-review-checkbox"><input name="employeeVisible" type="checkbox"> Make Update Visible To Employee</label><p>Updates and their attachments are internal to IT by default. Authorised employees can read employee-visible updates and download their attachments.</p>' : ''}
              ${ticketFileInput()}
            </form></section>` : ''}
        </div>`;
    }

    function ticketHistoryText(event) {
        const details = event.details;
        switch (event.kind) {
            case 'Created': return 'Created the ticket as Open, Medium and Unassigned.'
                + (details.affectedSoftware ? ' Affected software was ' + details.affectedSoftware + '.' : '');
            case 'Status Changed':
                return `Changed status from ${details.before} to ${details.status}.${details.reason ? ' Reason: ' + details.reason + '.' : ''}${details.explanation ? ' Explanation: ' + details.explanation : ''}`;
            case 'Assignment Changed':
                return details.previousTechnician ? `Reassigned the ticket from ${details.previousTechnician} to ${details.technician}. Reason (IT Only): ${details.reason}.${details.explanation ? ' Explanation: ' + details.explanation : ''}`
                    : `Assigned the ticket to ${details.technician}.`;
            case 'Priority Changed': return `Changed priority from ${details.before} to ${details.priority}.`;
            case 'Category Changed': return `Changed category from ${details.previousCategory} to ${details.category}.`
                + (details.previousAffectedSoftware ? ' Affected software was ' + details.previousAffectedSoftware + '.' : '');
            case 'Closed': return 'Closed the ticket with an employee-visible Resolution Note.';
            case 'Reopened': return 'Reopened the ticket as Open and retained its previous assignee and closure history.';
            case 'Message Added': return 'Added a ticket update.';
            case 'Message Edited':
                return details.removedAttachmentId ? `Removed the attachment “${details.filename}”.`
                    : `Corrected a ticket update.${details.previousBody ? ' Previous text: ' + details.previousBody : ''}`;
            default: return event.kind;
        }
    }

    function renderTicketHistory(history, employee) {
        return `<div class="device-review-grid"><section class="device-review-panel full"><h3>Ticket History</h3>
          <p>${employee ? 'See who raised the ticket and when its status or other details changed.'
            : 'Audit of ticket lifecycle changes, including technician attribution and timestamps.'}</p>
          <ol class="service-desk-timeline">${history.map(event => `<li><strong>${escapeHtml(event.author)}</strong> ${escapeHtml(ticketHistoryText(event))}
          <small>${ticketDate(event.at)}</small></li>`).join('')}</ol></section></div>`;
    }

    const closeTicketWindowButton = '<button type="button" class="btn btn-outline" data-ticket-dismiss>Close Window</button>';
    const saveTicketWindowButton = '<button type="button" class="btn btn-primary" data-ticket-save-close>Close Window</button>';

    function syncTicketSaveCloseLabel(dialog) {
        const button = dialog.root.querySelector('[data-ticket-save-close]');
        if (!button) return;
        const form = dialog.updateForm;
        const validPendingUpdate = form && config.hasChanges(form) && !ticketUpdateValidation(dialog, form);
        button.textContent = validPendingUpdate ? 'Save & Close Window' : 'Close Window';
    }

    function ticketActions(ticket) {
        if (!ticket.canEdit) return [];
        if (ticket.status === 'Closed') return [['reopen','Reopen Ticket']];
        if (ticket.status === 'On Hold') return [['resume','Resume Ticket']];
        return [['close','Close Ticket'], ['assign',ticket.technicianId ? 'Reassign Ticket' : 'Assign Ticket'], ['hold','Place On Hold']];
    }

    async function showTicketTab(dialog, focusTab = false) {
        const ticket = dialog.ticket;
        const tab = dialog.tab;
        dialog.action = null;
        dialog.pendingRead = null;
        const root = dialog.root;
        showTicketContext(dialog);
        const nav = root.querySelector('[data-ticket-tabs]');
        const body = root.querySelector('[data-ticket-body]');
        showTicketError(dialog);
        nav.hidden = false;
        nav.innerHTML = tabs.map(name => `<button type="button" class="device-review-tab" role="tab"
          id="ticket-tab-${name.toLowerCase()}" aria-controls="service-desk-tab-panel" data-ticket-tab="${name}"
          tabindex="${name === tab ? 0 : -1}" aria-selected="${name === tab}">${name}${name === 'Updates' ? unreadBadge(ticket.unreadCount, dialog.scope === 'it' ? 'item' : 'reply', 'data-unread-updates') : ''}</button>`).join('');
        if (focusTab) nav.querySelector('[aria-selected="true"]').focus();
        const employeeAction = ticket.status === 'Closed'
            ? '<form id="reopen-employee-ticket" data-ticket-form="reopen"></form><button type="submit" form="reopen-employee-ticket" class="btn btn-primary">Reopen Ticket</button>'
            : tab !== 'Updates' ? '<button type="button" class="btn btn-primary" data-ticket-reply>Reply To IT</button>' : '';
        root.querySelector('[data-ticket-footer]').innerHTML = dialog.employee
            ? closeTicketWindowButton + employeeAction
            : ticketActions(ticket).map(([action, label]) => `<button type="button" class="btn btn-outline" data-ticket-start="${action}">${label}</button>`).join('') +
                (ticket.canEdit ? saveTicketWindowButton : closeTicketWindowButton);
        syncTicketSaveCloseLabel(dialog);
        body.id = 'service-desk-tab-panel';
        body.setAttribute('role', 'tabpanel');
        body.setAttribute('aria-labelledby', 'ticket-tab-' + tab.toLowerCase());
        body.scrollTop = 0;
        if (tab === 'Overview' && !dialog.employee) {
            body.innerHTML = renderTicketOverview(ticket);
            showTicketContext(dialog, true);
            return true;
        }
        body.innerHTML = '<p role="status">Loading…</p>';
        const load = Symbol();
        dialog.tabLoad = load;
        try {
            const path = 'tickets/' + dialog.id + '/';
            if (tab === 'Overview') {
                let statusDetails;
                if (ticket.status === 'On Hold') {
                    const {history} = await requestTickets(path + 'history', undefined, undefined, dialog.scope);
                    statusDetails = history.findLast(event => event.kind === 'Status Changed' && event.details.status === 'On Hold')?.details;
                } else if (ticket.status === 'Closed') {
                    const {messages} = await requestTickets(path + 'messages', undefined, undefined, dialog.scope);
                    statusDetails = messages.findLast(message => message.kind === 'Resolution Note');
                }
                if (!ticketDialogActive(dialog) || tab !== dialog.tab || load !== dialog.tabLoad || dialog.action) return false;
                body.innerHTML = renderEmployeeTicketOverview(ticket, dialog.scope, statusDetails);
                showTicketContext(dialog, true);
                return true;
            }
            const data = await requestTickets(path + (tab === 'Updates' ? 'messages' : 'history'), undefined, undefined, dialog.scope);
            if (!ticketDialogActive(dialog) || tab !== dialog.tab || load !== dialog.tabLoad || dialog.action) return false;
            if (tab === 'Updates') dialog.updates = data;
            body.innerHTML = tab === 'Updates' ? renderTicketUpdates(ticket, data.messages, data.attachments, dialog.scope, data.originalRequest,
                dialog.updateForm?.elements.employeeVisible?.checked)
                : renderTicketHistory(data.history, dialog.employee);
            const update = body.querySelector('[data-ticket-form="messages"]');
            if (update) {
                config.remember(update);
                const previousFeedback = dialog.updateForm?.ticketFieldFeedback;
                const hadLocalFeedback=!!dialog.updateForm?.querySelector('[data-ticket-local-field]');
                dialog.updateForm?.clearLocalFieldFeedback?.();
                clearTicketFieldFeedback(dialog.updateForm);
                for (const name of ['body','attachments','employeeVisible']) {
                    const previous = dialog.updateForm?.elements[name];
                    if (previous) update.elements[name]?.replaceWith(previous);
                }
                dialog.updateForm = update;
                if (previousFeedback) showTicketFormFeedback(dialog, update, previousFeedback.message,
                    update.elements.namedItem(previousFeedback.field.name), false);
                if(hadLocalFeedback)showTicketLocalErrors(dialog,update,ticketLocalErrors(dialog,update),false);
                if (!dialog.employee) {
                    update.addEventListener('input', () => syncTicketSaveCloseLabel(dialog));
                    update.addEventListener('change', () => syncTicketSaveCloseLabel(dialog));
                    syncTicketSaveCloseLabel(dialog);
                }
            }
            if (tab === 'Updates' && data.readProof) {
                dialog.pendingRead = {load, proof:data.readProof};
                void acknowledgeDisplayed(dialog, dialog.pendingRead);
            }
            return true;
        } catch (error) {
            if (ticketDialogActive(dialog) && dialog.tab === tab && load === dialog.tabLoad && !dialog.action) {
                body.replaceChildren();
                if (ticketAccessFailed(error)) {
                    dialog.updateForm = null;
                    clearTicketDetails(dialog);
                } else if (tab === 'Updates' && dialog.updateForm && (dialog.employee ? ticket.status !== 'Closed' : ticket.canEdit)) {
                    // The editor holds only the user's own text and selected files.
                    body.append(dialog.updateForm);
                }
                showTicketError(dialog, error.message);
            }
            return false;
        }
    }

    async function acknowledgeDisplayed(dialog, pending) {
        if (unreadStopped || document.hidden || window.caffootSessionRedirectPending ||
            !ticketDialogActive(dialog) || dialog.tab !== 'Updates' || dialog.action ||
            dialog.tabLoad !== pending.load || dialog.pendingRead !== pending) return;
        // Only the successful Updates render supplies this proof. Overview and
        // background requests never acknowledge a conversation.
        dialog.pendingRead = null;
        const ticket = dialog.ticket;
        try {
            const result = await requestTickets('tickets/' + dialog.id + '/read',
                {proof:pending.proof}, undefined, dialog.scope);
            if (!unreadStopped && !window.caffootSessionRedirectPending && ticketDialogActive(dialog) && dialog.ticket === ticket) {
                dialog.ticket.unreadCount = result.unreadCount;
                setUnreadBadge(dialog.root.querySelector('[data-unread-updates]'), result.unreadCount, dialog.scope === 'it' ? 'item' : 'reply');
            }
            void refreshUnread();
        } catch (error) {
            if (ticketDialogActive(dialog) && dialog.tabLoad === pending.load && dialog.tab === 'Updates' && !dialog.action)
                showTicketError(dialog, dialog.scope === 'it' ? 'Unable to mark items as read. Reopen Updates to try again.' : 'Unable to mark replies as read. Reopen Updates to try again.');
            if ([401,403,404].includes(error.status)) void refreshUnread();
        }
    }

    function ticketActionForm(action, label, fields) {
        return `<div class="device-review-grid"><section class="device-review-panel full service-desk-action">
          <h3>${label}</h3><form data-ticket-form="${action}">${fields}
          <div class="service-desk-form-actions"><button type="button" class="btn btn-outline" data-ticket-cancel>Cancel</button>
            <button type="submit" class="btn btn-primary">${label}</button></div></form></section></div>`;
    }

    function ticketSelect(name, label, placeholder, choices) {
        return `<label class="service-desk-field">${label} <span aria-hidden="true">*</span><select name="${name}" required>
          ${ticketOptions([['', placeholder], ...choices])}</select></label>`;
    }

    async function openTicketAction(dialog, action, id) {
        const ticket = dialog.ticket;
        showTicketContext(dialog);
        const body = dialog.root.querySelector('[data-ticket-body]');
        const footer = dialog.root.querySelector('[data-ticket-footer]');
        const label = ticketActions(ticket).find(([key]) => key === action)?.[1];
        dialog.action = {action, id};
        const requestedAction = dialog.action;
        showTicketError(dialog);
        footer.innerHTML = closeTicketWindowButton;
        let fields = '', title = label;
        const explanation = '<label class="service-desk-field">Additional Explanation (Optional)<textarea name="explanation" rows="3" maxlength="2000"></textarea></label>';
        const restoreAssignment=action==='assign'?captureRecoveryFocus():null;
        if (action === 'assign') {
            body.innerHTML = '<p role="status">Loading Technicians…</p>';
            const reassign = !!ticket.technicianId;
            try {
                const {technicians} = await requestTickets(`tickets/${ticket.id}/technicians`);
                if (!ticketDialogActive(dialog) || dialog.action !== requestedAction) {restoreAssignment(null);return;}
                fields = ticketSelect('technicianId', reassign ? 'Reassign To' : 'Assign To', 'Select a Technician…',
                    technicians.map(entry => [entry.id, entry.name]));
                if (reassign) {
                    fields += ticketSelect('reason', 'Reason For Reassignment', 'Select a Reason…', reassignmentReasons)
                      + explanation + '<p>The reason and explanation remain internal to IT.</p>';
                } else fields += '<p>Assigning an Open ticket moves it to In Progress.</p>';
                if (!technicians.length) fields += '<p>No other authorised technician is available.</p>';
            } catch (error) {
                if (ticketDialogActive(dialog) && dialog.action === requestedAction) {
                    body.innerHTML = '<button type="button" class="btn btn-outline" data-ticket-cancel>Cancel</button>';
                    showTicketError(dialog, error.message);
                    restoreAssignment(body.querySelector('[data-ticket-cancel]'));
                }
                restoreAssignment(null);
                return;
            }
        } else if (action === 'hold') {
            fields = ticketSelect('reason', 'Reason For On Hold', 'Select a Reason…', holdReasons) + explanation
              + '<label class="device-review-checkbox"><input name="employeeVisible" type="checkbox"> Make Explanation Visible To Employee</label><p>The On Hold reason is employee-visible. The explanation is internal to IT by default.</p>';
        } else if (action === 'resume') {
            fields = `<p>The ticket will return to its recorded previous status <strong>${escapeHtml(ticket.statusBeforeHold)}</strong>.</p>`;
        } else if (action === 'close') {
            fields = '<label class="service-desk-field">Resolution Note <span aria-hidden="true">*</span><textarea name="resolutionNote" rows="5" maxlength="16000" required placeholder="Explain how the problem was resolved…"></textarea></label><p class="service-desk-info">The Resolution Note is visible to the currently authorised employee audience.</p>';
        } else if (action === 'reopen') {
            fields = '<p>Reopen this ticket as <strong>Open</strong>, keeping the previous assigned technician, prior closure attempts and full history.</p>';
        } else if (action === 'edit-message') {
            const message = dialog.updates.messages.find(entry => entry.id === id && entry.editable);
            if (!message) return;
            title = 'Save Correction';
            dialog.action.expectedEditedAt = message.editedAt;
            fields = `<label class="service-desk-field">Correct Update<textarea name="body" rows="5" maxlength="16000" required>${escapeHtml(message.body)}</textarea></label><p>The original text is retained in the IT ticket history.</p>`;
        } else if (action === 'remove-file') {
            const file = dialog.updates.attachments.find(entry => entry.id === id);
            if (!file) return;
            title = 'Remove Attachment';
            fields = `<p>Remove <strong>${escapeHtml(file.filename)}</strong> from the ticket. The removal is recorded in its history.</p>`;
        }
        body.innerHTML = ticketActionForm(action, title, fields);
        config.remember(body.querySelector('form'));
        body.scrollTop = 0;
        if (action === 'assign') {
            const form = body.querySelector('form');
            const submit = form.querySelector('button[type="submit"]');
            const checkAssignment = () => { submit.disabled = !form.matches(':valid'); };
            form.addEventListener('change', checkAssignment);
            checkAssignment();
        }
        const first=body.querySelector('select,textarea,button');
        if(restoreAssignment)restoreAssignment(first);
        else first?.focus();
    }

    async function editTicketClassification(dialog, field) {
        const slot = dialog.root.querySelector('[data-ticket-classification]');
        if (!slot) return;
        const ticket = dialog.ticket;
        showTicketError(dialog);
        try {
            const priority = field === 'priority';
            const choices = priority ? priorities : (await requestTickets('categories')).categories.map(entry => [entry.id,entry.name || 'Unnamed Category']);
            if (!ticketDialogActive(dialog) || !slot.isConnected) return;
            const label = priority ? 'Priority' : 'Ticket Category';
            const selected = priority ? ticket.priority : ticket.categoryId;
            if (!priority && !choices.some(([id]) => id === selected)) choices.unshift(['', 'Select a Category…']);
            slot.innerHTML = `<form data-ticket-form="${field}" class="service-desk-classification">
              <label class="service-desk-field">${label}<select name="${priority ? 'priority' : 'categoryId'}" required>${ticketOptions(choices, selected)}</select></label>
              <div class="service-desk-form-actions"><button type="button" class="device-review-smallbtn" data-ticket-cancel-field="${field}">Cancel</button>
              <button type="submit" class="device-review-smallbtn primary">Save</button></div></form>`;
            config.remember(slot.querySelector('form'));
            slot.querySelector('select').focus();
        } catch (error) {
            if (ticketDialogActive(dialog)) showTicketError(dialog, error.message);
        }
    }

    function ticketAttachmentSizeError(files) {
        if (files.some(file => !file.size || file.size > maximumFileBytes))
            return 'Each attachment must be between 1 byte and 10 MB.';
        if (files.reduce((total, file) => total + file.size, 0) > maximumRetainedBytes)
            return 'A ticket can retain up to 100 MB of attachments.';
        return '';
    }

    function ticketLocalErrors(dialog,form){
        const trim=field=>field.required&&['subject','description','body','explanation','resolutionNote'].includes(field.name);
        const errors=localFieldErrors(form,field=>{
            if(field.name==='categoryId'&&form.elements.ticketKind?.value==='general'&&field.validity.valueMissing)return 'Select a category for this request.';
            if(field.name==='body'&&!field.value.trim())return 'Enter an update before saving.';
            return field.validationMessage||'Complete this required field.';
        },trim);
        const add=(field,message,corrected)=>{
            if(field&&!field.disabled&&!corrected()&&!errors.some(error=>error.field===field))errors.push({field,message,corrected});
        };
        if(form.dataset.ticketForm==='messages'){
            add(form.elements.employeeVisible,'Clear Make Update Visible To Employee to save this update as an internal note.',
                ()=>dialog.ticket.status!=='Closed'||!form.elements.employeeVisible?.checked);
            add(form.elements.body,'Enter an update before saving.',()=>!!form.elements.body?.value.trim());
        }
        const attachments=form.elements.attachments;
        if(attachments){
            const message=ticketAttachmentSizeError([...attachments.files]);
            if(message)add(attachments,message,()=>!ticketAttachmentSizeError([...attachments.files]));
        }
        const fields=[...form.elements];
        return errors.sort((a,b)=>fields.indexOf(a.field)-fields.indexOf(b.field));
    }
    function showTicketLocalErrors(dialog,form,errors,focus=true){
        showIndependentFieldErrors(form,errors,{id:'service-desk-field-error',className:'service-desk-field-error',focus,
            decorate:(hint,field)=>{hint.dataset.ticketLocalField=field.name;},
            place:(hint,field,target)=>{
                const label=target.closest('label'),caption=label?.querySelector('.ticket-field-caption');
                if(caption&&label.closest('.aligned-field-row')){
                    caption.id ||= 'ticket-'+field.name+'-label';field.setAttribute('aria-labelledby',caption.id);label.append(hint);
                }else (label||target).after(hint);
            }});
    }
    function ticketUpdateValidation(dialog,form){
        const first=ticketLocalErrors(dialog,form)[0];
        return first?{field:first.field.name,message:first.message}:null;
    }

    async function ticketAttachmentPayload(input) {
        const files = [...(input?.files || [])];
        if (!files.length) return {};
        const sizeError = ticketAttachmentSizeError(files);
        if (sizeError) throw new Error(sizeError);
        const attachments = [];
        for (const file of files) {
            const contents = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(',')[1]);
                reader.onerror = () => reject(new Error('Could not read ' + file.name + '.'));
                reader.readAsDataURL(file);
            });
            attachments.push({filename:file.name, contents});
        }
        return {attachments};
    }

    async function saveTicketForm(dialog, form, closeAfterSave = false) {
        const action = form.dataset.ticketForm;
        const invalid=ticketLocalErrors(dialog,form);
        if(invalid.length){showTicketLocalErrors(dialog,form,invalid);return;}
        form.clearLocalFieldFeedback?.();
        // Keep the previous feedback while the server checks the current draft.
        const data = new FormData(form);
        dialog.root.dataset.saving = 'true';
        const controls = [...new Set([...dialog.root.querySelectorAll('button:enabled, input:enabled, select:enabled, textarea:enabled'),
            ...form.querySelectorAll('input:enabled, textarea:enabled')])];
        controls.forEach(control => { control.disabled = true; });

        let result;
        let scope = dialog.scope || 'it';
        try {
            let path = 'tickets', payload = {};
            if (action === 'create') {
                payload = {categoryId:Number(data.get('categoryId')), subject:data.get('subject'),
                    description:data.get('description'), ...await ticketAttachmentPayload(form.elements.attachments)};
                if (data.get('ticketKind') === 'general') {
                    payload.ticketKind = 'general';
                    if (dialog.employee) scope = 'personal';
                    else payload.requesterStaffId = data.get('requesterStaffId');
                } else {
                    const selected = data.get('equipment') === '' ? null : dialog.equipment[Number(data.get('equipment'))];
                    if (!selected) throw new Error('Select a Device or IT Asset.');
                    if (dialog.employee) scope = selected.scope;
                    Object.assign(payload, {equipmentId:selected.id, equipmentKind:selected.kind});
                    if (selected.stockIssueId) payload.stockIssueId = selected.stockIssueId;
                    if (selected.associationId) payload.associationId = selected.associationId;
                    if (dialog.employee && data.get('affectedSoftware')) payload.affectedSoftware = data.get('affectedSoftware');
                }
            } else {
                path += '/' + dialog.id + '/';
                const subresource = action === 'edit-message' ? 'messages/' + dialog.action.id
                    : action === 'remove-file' ? 'attachments/' + dialog.action.id : action;
                path += subresource;
                for (const [key, value] of data) {
                    if (key === 'attachments') continue;
                    payload[key] = ['categoryId', 'technicianId'].includes(key) ? Number(value)
                        : key === 'employeeVisible' ? true : value;
                }
                if (action === 'messages') Object.assign(payload, await ticketAttachmentPayload(form.elements.attachments));
                else if (action === 'edit-message') payload.expectedEditedAt = dialog.action.expectedEditedAt;
                else if (!dialog.employee && action !== 'remove-file') payload.expectedUpdatedAt = dialog.ticket.updatedAt;
            }
            result = await requestTickets(path, payload, undefined, scope);
        } catch (error) {
            if (!ticketDialogActive(dialog)) return;
            controls.forEach(control => { control.disabled = false; });
            if (dialog.id && (ticketAccessFailed(error) || (error.status === 409 && action !== 'edit-message'))) {
                if (action === 'messages') dialog.tab = 'Updates';
                if (!await refreshTicketDetails(dialog)) return;
            } else if (closeAfterSave && !form.isConnected) {
                dialog.tab = 'Updates';
                await showTicketTab(dialog);
                if (!dialog.ticket) return;
            }
            const activeForm = action === 'messages' ? dialog.updateForm : form;
            showTicketFormFeedback(dialog, activeForm, error.message, ticketErrorField(activeForm, error));
            return;
        } finally {
            dialog.root.dataset.saving = 'false';
            controls.forEach(control => { control.disabled = false; });
        }
        // The change is saved. Clear the submitted draft and feedback before loading the updated ticket.
        if (!ticketDialogActive(dialog)) return;
        clearTicketFieldFeedback(form); showTicketError(dialog); void refreshUnread();
        if (action === 'create') {
            if (dialog.employee) void employeeQueueRefresh?.select(scope);
            else {
                queueRefresh?.reset();
                queueRefresh?.report();
            }
            config.closeModal(true);
            config.notify(ticketNumber(result.id) + ' created.', 'success');
            return;
        }
        if (action === 'messages') dialog.updateForm = null;
        if (dialog.employee) void employeeQueueRefresh?.refresh();
        else {
            void queueRefresh?.refresh();
            queueRefresh?.report();
        }
        dialog.source?.dispatchEvent(new Event('ticket-refresh'));
        const message = dialog.employee ? (action === 'reopen' ? 'Ticket reopened.' : 'Reply sent.') : 'Ticket updated.';
        if (closeAfterSave) {
            config.closeModal(true);
            config.notify(message, 'success');
        } else {
            const refreshed = await refreshTicketDetails(dialog);
            if (ticketDialogActive(dialog)) {
                if (!dialog.root.contains(document.activeElement)) {
                    const heading = dialog.root.querySelector('h2');
                    heading.tabIndex = -1;
                    heading.focus({preventScroll:true});
                }
                config.notify(refreshed ? message : message + ' The latest ticket details could not be loaded.', refreshed ? 'success' : 'error');
            }
        }
    }

    async function saveAndCloseTicket(dialog) {
        const form = dialog.updateForm;
        if (!form || !config.hasChanges(form)) {
            config.closeModal();
            return;
        }
        const validation = ticketUpdateValidation(dialog, form);
        if (validation) {
            if (!form.isConnected) {
                dialog.tab = 'Updates';
                await showTicketTab(dialog);
                if (!dialog.ticket) return;
            }
            const activeForm = dialog.updateForm;
            showTicketLocalErrors(dialog,activeForm,ticketLocalErrors(dialog,activeForm));
            return;
        }
        await saveTicketForm(dialog, form, true);
    }

    function selectTicketTab(dialog, tab) {
        confirmTicketDeparture(dialog, () => {
            dialog.tab = tab;
            void showTicketTab(dialog, true);
        }, false);
    }

    document.addEventListener('click', event => {
        const trigger = event.target.closest('button');
        if (!trigger || !config) return;
        if (trigger.matches('[data-ticket-create]')) return void openCreateTicket();
        if (trigger.matches('[data-employee-ticket-create]')) return void openCreateTicket(true);
        if (trigger.matches('[data-ticket-report-equipment]')) return void openCreateTicket(true, {
            id:trigger.dataset.ticketReportEquipment, scope:trigger.dataset.equipmentScope, asset:trigger.hasAttribute('data-ticket-report-asset')
        });
        if (trigger.matches('[data-ticket-open]')) return void openTicketDetails(Number(trigger.dataset.ticketOpen),
            trigger.closest('[data-ticket-equipment-kind]'), trigger.closest('[data-employee-scope]')?.dataset.employeeScope);
        const dialog = currentDialog;
        if (!dialog || !dialog.root.contains(trigger) || dialog.root.dataset.saving === 'true') return;
        if (trigger.matches('[data-ticket-dismiss]')) config.closeModal();
        else if (trigger.matches('[data-ticket-save-close]')) void saveAndCloseTicket(dialog);
        else if (trigger.matches('[data-ticket-reply]')) selectTicketTab(dialog, 'Updates');
        else if (trigger.matches('[data-ticket-tab]')) selectTicketTab(dialog, trigger.dataset.ticketTab);
        else if (trigger.matches('[data-ticket-start],[data-ticket-edit-message],[data-ticket-remove-file],[data-ticket-edit-field]')) {
            confirmTicketDeparture(dialog, () => {
                dialog.updateForm = null;
                if (trigger.matches('[data-ticket-start]')) void openTicketAction(dialog, trigger.dataset.ticketStart);
                else if (trigger.matches('[data-ticket-edit-message]')) void openTicketAction(dialog, 'edit-message', Number(trigger.dataset.ticketEditMessage));
                else if (trigger.matches('[data-ticket-remove-file]')) void openTicketAction(dialog, 'remove-file', Number(trigger.dataset.ticketRemoveFile));
                else void editTicketClassification(dialog, trigger.dataset.ticketEditField);
            });
        }
        else if (trigger.matches('[data-ticket-cancel]')) selectTicketTab(dialog, dialog.tab);
        else if (trigger.matches('[data-ticket-cancel-field]')) {
            confirmTicketDeparture(dialog, () => {
                dialog.root.querySelector('[data-ticket-classification]').replaceChildren();
                dialog.root.querySelector(`[data-ticket-edit-field="${trigger.dataset.ticketCancelField}"]`).focus();
            }, false);
        }
    });

    document.addEventListener('invalid', event => {
        const form=event.target.form,dialog=currentDialog;
        if(!form?.matches('[data-ticket-form]')||!dialog?.root.contains(form))return;
        event.preventDefault();
        if(form.ticketValidationPending)return;
        form.ticketValidationPending=true;
        queueMicrotask(()=>{
            delete form.ticketValidationPending;
            if(ticketDialogActive(dialog)&&form.isConnected)showTicketLocalErrors(dialog,form,ticketLocalErrors(dialog,form));
        });
    },true);

    function clearCorrectedTicketFeedback(event) {
        const form = event.target.form;
        if (form?.ticketFieldFeedback?.field !== event.target || !event.target.validity.valid || (!event.target.value.trim() && / is required\.$/i.test(form.ticketFieldFeedback.message))) return;
        if (form.dataset.ticketForm === 'messages' && currentDialog?.updateForm === form &&
            !currentDialog.employee && ticketLocalErrors(currentDialog,form).some(error=>error.field===event.target)) return;
        clearTicketFieldFeedback(form);
    }
    document.addEventListener('input', clearCorrectedTicketFeedback);
    document.addEventListener('change', clearCorrectedTicketFeedback);

    document.addEventListener('submit', event => {
        if (!event.target.matches('[data-ticket-form]')) return;
        event.preventDefault();
        if (currentDialog?.root.contains(event.target) && currentDialog.root.dataset.saving !== 'true')
            void saveTicketForm(currentDialog, event.target);
    });

    document.addEventListener('keydown', event => {
        if (!currentDialog?.root.contains(event.target) || currentDialog.root.dataset.saving === 'true' || !event.target.matches('[data-ticket-tab]')) return;
        const changes = {ArrowLeft:-1, ArrowRight:1, Home:-tabs.length, End:tabs.length};
        const change = changes[event.key];
        if (!change) return;
        event.preventDefault();
        const index = tabs.indexOf(currentDialog.tab);
        selectTicketTab(currentDialog, tabs[change === -tabs.length ? 0 : change === tabs.length ? tabs.length - 1 : (index + change + tabs.length) % tabs.length]);
    });

    function closeTicketDialog(restoreSource) {
        const source = currentDialog?.source;
        currentDialog?.softwareRequest?.abort();
        currentDialog = null;
        if (restoreSource && source?.dataset.ticketEquipmentKind === 'device') {
            config.restoreDevice(source.dataset.ticketEquipmentId, source.dataset.ticketEquipmentOffset);
        } else if (restoreSource) {
            source?.dispatchEvent(new Event('ticket-refresh'));
        }
    }

    return {
        configure: options => { stopUnread(); config = options; startUnread(); },
        refreshUnread, stopUnread,
        canRead: () => !!config?.canRead(),
        canUseEmployee: () => !!config?.canUseEmployee(),
        render: renderTicketQueue,
        renderEmployee: renderEmployeeTicketQueue,
        hydrateQueue: hydrateTicketQueue,
        openLinkedTicket: (id, scope) => {
            if (scope === 'department') void employeeQueueRefresh?.select(scope);
            void openTicketDetails(id, undefined, scope);
        },
        hydrateSettings: hydrateServiceDeskSettings,
        equipmentPanel: renderTicketEquipmentPanel,
        hydrateEquipment: hydrateTicketEquipment,
        closed: closeTicketDialog,
        dismiss: next => currentDialog && ticketDialogActive(currentDialog)
            ? confirmTicketDeparture(currentDialog, next) : next()
    };
})();
