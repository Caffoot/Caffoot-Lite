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
let installedSoftwareCatalogue;
async function initialiseInterface() {
    const screenNames = [
        'audit-trail', 'dashboard', 'migration', 'my-account', 'users',
        'settings', 'racks', 'ipam', 'device-management', 'device-details',
        'devices', 'device-inventory', 'service-desk', 'topology', 'shared'
    ];
    const [catalogueText, ...files] = await Promise.all([
        loadInterfaceText('installed-software-catalogue.json'),
        ...screenNames.map(name => loadInterfaceText('screens/' + name + '.html'))
    ]);
    installedSoftwareCatalogue = JSON.parse(catalogueText);
    for (const text of files) {
        for (const match of text.matchAll(/<!-- interface-template:([^ ]+) -->([\s\S]*?)<!-- \/interface-template -->/g)) {
            if (interfaceTemplates.has(match[1])) throw new Error('Duplicate interface template: ' + match[1]);
            interfaceTemplates.set(match[1], match[2]);
        }
    }
    const pageStylesheetNames = [
        'dashboard', 'my-account', 'settings', 'device-details', 'devices',
        'device-inventory', 'device-management', 'ipam', 'racks', 'users',
        'audit-trail', 'staff', 'equipment', 'stock', 'suppliers', 'connected-power',
        'dashboard-lifecycle', 'settings-lifecycle', 'device-details-lifecycle', 'device-management-lifecycle', 'service-desk',
        'settings-email-templates', 'topology', 'topology-diagram', 'topology-connection-list'
    ];
    await Promise.all(pageStylesheetNames.map(async name => {
        interfaceStyles.set(name, await loadInterfaceText('styles/' + name + '.css'));
    }));
    // Append the Lifecycle styles after each page’s base styles so the page keeps its existing style order.
    for (const name of ['dashboard', 'settings', 'device-details', 'device-management'])
        interfaceStyles.set(name, interfaceStyles.get(name) + interfaceStyles.get(name + '-lifecycle'));
    interfaceStyles.set('settings', interfaceStyles.get('settings') + interfaceStyles.get('settings-email-templates'));
    interfaceStyles.set('service-desk-queue', interfaceStyles.get('device-inventory'));
    interfaceStyles.set('topology', ['topology','topology-diagram','topology-connection-list']
        .map(name => interfaceStyles.get(name)).join('\n'));
    const serviceDeskStyle = document.createElement('style');
    serviceDeskStyle.textContent = interfaceStyles.get('service-desk');
    document.head.append(serviceDeskStyle);
    const equipmentStyle = document.createElement('style');
    equipmentStyle.textContent = interfaceStyles.get('equipment');
    document.head.append(equipmentStyle);
    const connectedPowerStyle = document.createElement('style');
    connectedPowerStyle.textContent = interfaceStyles.get('connected-power');
    document.head.append(connectedPowerStyle);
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
                                emailTemplatesScript.onload = () => {
                                    const exportScript = document.createElement('script');
                                    exportScript.src = '/interface/topology-exports.js';
                                    exportScript.onerror = showInterfaceLoadError;
                                    exportScript.onload = () => {
                                        const connectedPowerScript = document.createElement('script');
                                        connectedPowerScript.src = '/interface/connected-power.js';
                                        connectedPowerScript.onerror = showInterfaceLoadError;
                                        connectedPowerScript.onload = loadApplication;
                                        document.body.append(connectedPowerScript);
                                    };
                                    document.body.append(exportScript);
                                };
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
    if (!root) return;
    root.replaceChildren();
    const message = document.createElement('p');
    message.textContent = 'Unable to load the interface. Please reload or sign in again.';
    root.append(message);
    root.setAttribute('aria-busy', 'false');
}
void initialiseInterface().catch(showInterfaceLoadError);
