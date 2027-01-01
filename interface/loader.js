/* Load the shared navigation and screen templates before connecting live actions. */
'use strict';
// Keep authenticated API errors as JSON. Only navigate after /api/session
// confirms that a failed application request belongs to an ended session.
const originalApplicationFetch = window.fetch.bind(window);
let applicationSessionProbe = null;
window.caffootSessionRedirectPending = false;
function returnToExistingSignIn() {
    if (window.caffootSessionRedirectPending) return;
    window.caffootSessionRedirectPending = true;
    window.caffootServiceDesk?.stopUnread();
    window.location.replace('/setup#session-ended');
}
window.fetch = async (...args) => {
    const response = await originalApplicationFetch(...args);
    if (window.caffootSessionRedirectPending || ![401, 403].includes(response.status)) return response;
    let url;
    try {
        const input = args[0];
        url = new URL(typeof input === 'string' ? input : input.url, window.location.href);
    } catch (_) { return response; }
    if (url.origin !== window.location.origin ||
        !(url.pathname.startsWith('/api/') || url.pathname.startsWith('/interface/'))) return response;
    if (url.pathname === '/api/session') {
        if (response.status === 401) returnToExistingSignIn();
        return response;
    }
    if (!applicationSessionProbe) {
        applicationSessionProbe = originalApplicationFetch('/api/session', {cache: 'no-store'})
            .then(check => check.status === 401)
            .catch(() => false)
            .finally(() => { applicationSessionProbe = null; });
    }
    if (await applicationSessionProbe) returnToExistingSignIn();
    return response;
};
// Handle unreadable responses without exposing parser errors or implying a write was rejected.
async function readApplicationJson(response, fallback, unknownWriteMessage = '') {
    const result = await response.json().catch(() => null);
    const valid = !!result && typeof result === 'object' && !Array.isArray(result);
    if (response.ok && valid) return result;
    const detail = valid && typeof result.error === 'string' && result.error.trim();
    const outcomeUnknown = !!unknownWriteMessage && (response.ok || (response.status >= 500 && !detail));
    const error = new Error(outcomeUnknown ? unknownWriteMessage : detail || fallback);
    error.status = response.status;
    if (outcomeUnknown) error.outcomeUnknown = true;
    else if (valid) {
        if (typeof result.code === 'string') error.code = result.code;
        if (Number.isInteger(result.row)) error.row = result.row;
        if (typeof result.field === 'string') error.field = result.field;
    }
    throw error;
}

// A lost response does not establish that the server rejected a submitted change.
async function fetchApplicationResponse(path, options, fallback, unknownWriteMessage = '') {
    try { return await fetch(path, options); }
    catch (error) {
        if (options?.signal?.aborted) throw options.signal.reason ?? error;
        const failure=new Error(unknownWriteMessage || fallback);
        if (unknownWriteMessage) failure.outcomeUnknown=true;
        throw failure;
    }
}

// Freeze the submitted controls until a save can safely update the form.
async function withPendingFormControls(form, action) {
    const controls = [...(form?.elements || [])].filter(control =>
        /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(control.tagName) && !control.disabled);
    const focus = document.activeElement;
    controls.forEach(control => { control.disabled = true; });
    try { return await action(); }
    finally {
        controls.forEach(control => { control.disabled = false; });
        if (controls.includes(focus) && focus.isConnected && document.activeElement === document.body) {
            focus.focus({preventScroll: true});
        }
    }
}

// Return focus after an explicit recovery only if the user has not moved on.
function captureRecoveryFocus(trigger = document.activeElement) {
    let ownsFocus = trigger === document.activeElement;
    const moved = event => { if (event.target !== trigger) ownsFocus = false; };
    const events = ['focusin', 'pointerdown', 'input'];
    for (const event of events) document.addEventListener(event, moved, true);
    return target => {
        for (const event of events) document.removeEventListener(event, moved, true);
        if (!ownsFocus || !target?.isConnected ||
                ![trigger, document.body, target].includes(document.activeElement)) return;
        focusRecoveryControl(target);
    };
}
// Remember a newer control so a necessary redraw can keep the user's place.
function captureNewerRecoveryControl(root, trigger) {
    const focused=document.activeElement;
    if(!root?.contains(focused)||focused===trigger)return ()=>{};
    let selector=focused.id?'#'+CSS.escape(focused.id):'';
    if(!selector){
        const attributes=['data-staff-action','data-id','data-account-tab','data-action','data-stock-action','data-tab','name']
            .filter(name=>focused.hasAttribute(name));
        selector=attributes.map(name=>'['+name+'="'+CSS.escape(focused.getAttribute(name))+'"]').join('');
    }
    if(!selector||root.querySelectorAll(selector).length!==1)return ()=>{};
    return replacement=>{
        if(!focused.isConnected&&document.activeElement===document.body)
            focusRecoveryControl(replacement?.querySelector(selector));
    };
}
function focusRecoveryControl(target) {
    const control = target && visibleValidationControl(target);
    if (!control?.isConnected || control.matches(':disabled') || !control.getClientRects().length ||
            control.closest('[hidden],[inert]')) return;
    if (control.matches('h1,h2,h3') && !control.hasAttribute('tabindex')) control.tabIndex = -1;
    control.focus({preventScroll:true});
    control.scrollIntoView({block:'nearest',inline:'nearest'});
}

// Keep field descriptions and invalid state independent of the visible focus ring.
function associateValidationError(control, message, styleError = true) {
    const invalid = control.getAttribute('aria-invalid');
    const description = control.getAttribute('aria-describedby');
    const marked = control.hasAttribute('data-validation-invalid');
    control.setAttribute('aria-invalid', 'true');
    if (styleError) control.setAttribute('data-validation-invalid', '');
    control.setAttribute('aria-describedby', [...new Set([...(description || '').split(/\s+/), message.id].filter(Boolean))].join(' '));
    return () => {
        if (invalid === null) control.removeAttribute('aria-invalid'); else control.setAttribute('aria-invalid', invalid);
        if (!marked) control.removeAttribute('data-validation-invalid');
        const remaining = (control.getAttribute('aria-describedby') || '').split(/\s+/)
            .filter(id => id && (id !== message.id || (description || '').split(/\s+/).includes(id)));
        if (remaining.length) control.setAttribute('aria-describedby', remaining.join(' '));
        else control.removeAttribute('aria-describedby');
    };
}

// Native and application-specific local checks use the same associated messages.
function visibleValidationControl(field) {
    if(field.classList.contains('caffoot-search-native'))
        return field.nextElementSibling?.querySelector('.caffoot-search-trigger') || field;
    if(field.classList.contains('caffoot-uk-date-source'))
        return field.parentElement.querySelector('.caffoot-uk-date-text') || field;
    return field;
}

// Keep the native field beside its searchable control so both describe the same error.
function showFieldValidationError(field,hint){
    const target=visibleValidationControl(field);
    (target.closest('.caffoot-select-host')||target).after(hint);
    const releases=[...new Set([field,target])].map(control=>associateValidationError(control,hint));
    hint.releaseValidationError=()=>releases.forEach(release=>release());
    target.focus();
}

function localFieldErrors(form,messageFor=(field)=>field.validationMessage,trimRequired=()=>false) {
    return [...form.elements].filter(field=>field.willValidate&&
        (!field.validity.valid||(trimRequired(field)&&!field.value.trim()))).map(field=>({
        field,message:messageFor(field)||'Enter a value for this field.',
        corrected:()=>!field.willValidate||(field.validity.valid&&(!trimRequired(field)||!!field.value.trim()))
    }));
}

// Collect every independent correction before focusing the first applicable control.
function showIndependentFieldErrors(form,errors,options) {
    if(!form?.isConnected)return;
    form.clearLocalFieldFeedback?.();
    const entries=[];
    let first=null;
    for(const error of errors){
        const field=error.field;
        if(!field||field.disabled||!field.isConnected)continue;
        first??=field;
        const target=visibleValidationControl(field);
        const descriptions=(target.getAttribute('aria-describedby')||'').split(/\s+/).map(id=>document.getElementById(id));
        // The existing date control owns the persistent message, including a missing date.
        const dateHint=descriptions.find(hint=>hint?.matches('.caffoot-uk-date-error'));
        if(dateHint){
            dateHint.textContent ||= target.validity.valueMissing?'Enter a date in DD/MM/YYYY format.':target.validationMessage||error.message;
            target.setAttribute('aria-invalid','true');continue;
        }
        // Existing live field guidance must not be duplicated on submission.
        const existing=descriptions.find(hint=>hint?.matches('[data-validation-message]:not([hidden])')&&hint.textContent.trim());
        if(existing)continue;
        const retained=options.messageElement?.(field,entries.length);
        const hint=retained||document.createElement(options.tag||'small');
        hint.localFieldFeedback=true;
        const base=typeof options.id==='function'?options.id(field,entries.length):options.id;
        let id=base;for(let index=2;document.getElementById(id)&&document.getElementById(id)!==hint;index++)id=base+'-'+index;
        hint.id=id;hint.className=options.className;
        hint.setAttribute('role','alert');hint.setAttribute('data-validation-message','');
        hint.textContent=error.message;hint.hidden=false;
        options.decorate?.(hint,field);
        if(options.place)options.place(hint,field,target,error);else (target.closest('label')||target).after(hint);
        const releases=[...new Set([field,target])].map(control=>associateValidationError(control,hint));
        for(const control of error.extraControls||[])releases.push(associateValidationError(control,hint,false));
        entries.push({field,hint,retained,corrected:error.corrected||(()=>!field.willValidate||field.validity.valid),currentMessage:error.currentMessage,releases,onClear:error.onClear});
    }
    const clear=(resolved=()=>true)=>{
        for(let i=entries.length-1;i>=0;i--){
            const entry=entries[i];if(!resolved(entry))continue;
            if(entry.retained){entry.hint.hidden=true;entry.hint.textContent='';}else entry.hint.remove();
            entry.releases.forEach(release=>release());entry.onClear?.();entries.splice(i,1);
        }
        if(!entries.length){
            form.removeEventListener('input',correct);form.removeEventListener('change',correct);
            form.removeEventListener('reset',reset);delete form.clearLocalFieldFeedback;
        }
    };
    const correct=()=>clear(entry=>{
        if(!entry.field.isConnected||entry.field.disabled)return true;
        if(entry.currentMessage){
            const message=entry.currentMessage();
            if(!message)return true;
            if(entry.hint.textContent!==message)entry.hint.textContent=message;
            return false;
        }
        return entry.corrected();
    });
    const reset=()=>clear();
    if(entries.length){
        form.clearLocalFieldFeedback=clear;
        form.addEventListener('input',correct);form.addEventListener('change',correct);form.addEventListener('reset',reset);
    }
    if(first&&options.focus!==false){
        options.reveal?.(first);
        const target=visibleValidationControl(first);
        target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest'});
    }
}

const interfaceTemplates = new Map();
const interfaceStyles = new Map();
// Escape untrusted text and quoted HTML attributes before inserting template values.
function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// A contextual image is decorative; keep the recorded name and initials even
// if the image is missing, removed or no longer authorised.
function contextualProfileAvatar(name, photoUrl, initial) {
    const letter = initial || Array.from(String(name || '').trim())[0] || '?';
    return '<span class="initial context-profile-avatar" aria-hidden="true"><span>' +
        escapeHtml(letter) + '</span>' + (photoUrl ?
        '<img data-context-profile-photo alt="" loading="lazy" src="' + escapeHtml(photoUrl) + '">' : '') + '</span>';
}
document.addEventListener('load', event => {
    if (event.target.matches?.('img[data-context-profile-photo]')) event.target.classList.add('loaded');
}, true);
document.addEventListener('error', event => {
    if (event.target.matches?.('img[data-context-profile-photo]')) event.target.remove();
}, true);

function renderInterfaceTemplate(name, values = []) {
    if (!interfaceTemplates.has(name)) throw new Error('Missing interface template: ' + name);
    const template = interfaceTemplates.get(name).replace(/<!-- interface-include:([^ ]+) -->/g, (_, child) => {
        if (!interfaceTemplates.has(child)) throw new Error('Missing included template: ' + child);
        return interfaceTemplates.get(child);
    });
    return template.replace(/\{\{slot:(\d+)\}\}/g, (_, index) => String(values[Number(index)]));
}
async function loadInterfaceText(path) {
    const response = await fetch('/interface/' + path, {cache: 'no-store'});
    if (!response.ok) throw new Error('Unable to load the interface. Please sign in again.');
    return response.text();
}
let installedSoftwareCatalogue, deviceTypeProfiles, deviceHardwarePolicy, deviceModelFacts;
async function initialiseInterface() {
    const screenNames = [
        'audit-trail', 'dashboard', 'migration', 'my-account', 'users',
        'settings', 'racks', 'ipam', 'device-management', 'device-details',
        'devices', 'device-inventory', 'service-desk', 'shared'
    ];
    const [catalogueText, profilesText, factsText, ...files] = await Promise.all([
        loadInterfaceText('installed-software-catalogue.json'),
        loadInterfaceText('device-type-profiles.json'),
        loadInterfaceText('device-model-facts.json'),
        ...screenNames.map(name => loadInterfaceText('screens/' + name + '.html'))
    ]);
    installedSoftwareCatalogue = JSON.parse(catalogueText);
    deviceModelFacts = JSON.parse(factsText);
    if (deviceModelFacts.version !== 1) throw new Error('Unsupported Device model facts.');
    deviceHardwarePolicy = JSON.parse(profilesText);
    deviceTypeProfiles = deviceHardwarePolicy.profiles;
    for (const text of files) {
        for (const match of text.matchAll(/<!-- interface-template:([^ ]+) -->([\s\S]*?)<!-- \/interface-template -->/g)) {
            if (interfaceTemplates.has(match[1])) throw new Error('Duplicate interface template: ' + match[1]);
            interfaceTemplates.set(match[1], match[2]);
        }
    }
    const pageStylesheetNames = [
        'dashboard', 'my-account', 'settings', 'device-details', 'devices',
        'device-inventory', 'device-management', 'ipam', 'racks', 'users',
        'audit-trail', 'staff', 'equipment', 'stock', 'suppliers',
        'dashboard-lifecycle', 'settings-lifecycle', 'device-details-lifecycle', 'device-management-lifecycle', 'service-desk',
        'settings-email-templates'
    ];
    await Promise.all(pageStylesheetNames.map(async name => {
        interfaceStyles.set(name, await loadInterfaceText('styles/' + name + '.css'));
    }));
    // Append the Lifecycle styles after each page’s base styles so the page keeps its existing style order.
    for (const name of ['dashboard', 'settings', 'device-details', 'device-management'])
        interfaceStyles.set(name, interfaceStyles.get(name) + interfaceStyles.get(name + '-lifecycle'));
    interfaceStyles.set('settings', interfaceStyles.get('settings') + interfaceStyles.get('settings-email-templates'));
    interfaceStyles.set('service-desk-queue', interfaceStyles.get('device-inventory'));
    const serviceDeskStyle = document.createElement('style');
    serviceDeskStyle.textContent = interfaceStyles.get('service-desk');
    document.head.append(serviceDeskStyle);
    const equipmentStyle = document.createElement('style');
    equipmentStyle.textContent = interfaceStyles.get('equipment');
    document.head.append(equipmentStyle);
    const supplierStyle = document.createElement('style');
    supplierStyle.textContent = interfaceStyles.get('suppliers');
    document.head.append(supplierStyle);
    const staffStyle = interfaceStyles.get('users') + '\n' + interfaceStyles.get('staff');
    interfaceStyles.set('staff', staffStyle);
    interfaceStyles.set('departments', staffStyle);
    interfaceStyles.set('it-assets', staffStyle + '\n' + interfaceStyles.get('stock'));
    interfaceStyles.set('suppliers', interfaceStyles.get('device-inventory') + '\n' + staffStyle +
        '\n' + interfaceStyles.get('stock'));
    interfaceStyles.set('purchasing', interfaceStyles.get('dashboard'));
    const currentStyle = document.getElementById('interface-page-style');
    const pageStyle = document.createElement('style');
    pageStyle.id = currentStyle.id;
    currentStyle.replaceWith(pageStyle);
    const root = document.getElementById('interface-root');
    root.innerHTML = await loadInterfaceText('screens/navigation.html');
    root.replaceWith(...root.childNodes);
    const staffScript = document.createElement('script');
    staffScript.src = '/interface/staff-directory.js';
    staffScript.onerror = () => showInterfaceLoadError();
    staffScript.onload = () => {
        const equipmentScript = document.createElement('script');
        equipmentScript.src = '/interface/equipment.js';
        equipmentScript.onerror = () => showInterfaceLoadError();
        equipmentScript.onload = () => {
            const stockScript = document.createElement('script');
            stockScript.src = '/interface/stock-intake.js';
            stockScript.onerror = () => showInterfaceLoadError();
            stockScript.onload = () => {
                const supplierScript = document.createElement('script');
                supplierScript.src = '/interface/suppliers.js';
                supplierScript.onerror = () => showInterfaceLoadError();
                supplierScript.onload = () => {
                    const lifecycleScript = document.createElement('script');
                    lifecycleScript.src = '/interface/lifecycle.js';
                    lifecycleScript.onerror = () => showInterfaceLoadError();
                    lifecycleScript.onload = () => {
                        const ukDatesScript = document.createElement('script');
                        ukDatesScript.src = '/interface/uk-date-controls.js';
                        ukDatesScript.onerror = () => showInterfaceLoadError();
                        ukDatesScript.onload = () => {
                            const serviceDeskScript = document.createElement('script');
                            serviceDeskScript.src = '/interface/service-desk.js';
                            serviceDeskScript.onerror = showInterfaceLoadError;
                            serviceDeskScript.onload = () => {
                                const emailTemplatesScript = document.createElement('script');
                                emailTemplatesScript.src = '/interface/email-templates.js';
                                emailTemplatesScript.onerror = showInterfaceLoadError;
                                emailTemplatesScript.onload = loadApplication;
                                document.body.append(emailTemplatesScript);
                            };
                            document.body.append(serviceDeskScript);
                        };
                        document.body.append(ukDatesScript);
                    };
                    document.body.append(lifecycleScript);
                };
                document.body.append(supplierScript);
            };
            function loadApplication() {
                const applicationScript = document.createElement('script');
                applicationScript.src = '/interface/application.js';
                applicationScript.onerror = () => showInterfaceLoadError();
                document.body.append(applicationScript);
            }
            document.body.append(stockScript);
        };
        document.body.append(equipmentScript);
    };
    document.body.append(staffScript);
}
function showInterfaceLoadError() {
    if (window.caffootSessionRedirectPending) return;
    const root = document.getElementById('interface-root') || document.getElementById('main-content');
    const app = document.getElementById('app');
    if (!root || document.getElementById('interface-load-error')) return;
    if (app) app.inert = true;
    const message = document.createElement('p');
    message.id = 'interface-load-error';
    message.textContent = 'Caffoot Lite could not open. Reload the page or sign in again.';
    message.className = 'interface-load-error';
    message.setAttribute('role', 'alert');
    message.tabIndex = -1;
    document.body.prepend(message);
    root.setAttribute('aria-busy', 'false');
    message.focus();
}
void initialiseInterface().catch(showInterfaceLoadError);
