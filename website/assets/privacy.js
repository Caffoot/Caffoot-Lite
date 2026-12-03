/* Consent and minimal Umami transport. Collection requires affirmative consent.
   No remotely loaded tracker, identifiers, cookies, forms or automatic events.
   Activation values are source configuration, never visitor/runtime inputs. */
(function () {
  'use strict';
  const CONFIG = Object.freeze({enabled: false, endpoint: '', websiteId: '', approvedOrigin: ''});
  const ROUTES = Object.freeze(["/","/documentation/","/documentation/associated-equipment/","/documentation/audit-trail/","/documentation/connected-equipment-journey/","/documentation/connected-service-desk-journey/","/documentation/departments-and-shared-equipment/","/documentation/device-assignments-and-my-equipment/","/documentation/device-stock-registration-and-reissue/","/documentation/devices/","/documentation/email-templates-and-company-branding/","/documentation/equipment-lifecycle/","/documentation/equipment-supplier-integration/","/documentation/guides/","/documentation/installation/","/documentation/ipam/","/documentation/it-assets-correct-movement/","/documentation/it-assets-dashboard/","/documentation/it-assets-issue-return-and-write-off/","/documentation/it-assets-stock-intake/","/documentation/legacy-import-and-docker-upgrade/","/documentation/network-racks/","/documentation/optional-features-and-link-to-ipam/","/documentation/personal-details/","/documentation/roles-section-permissions-and-mfa/","/documentation/service-desk-administration/","/documentation/service-desk-tickets/","/documentation/service-desk-time-zone/","/documentation/sign-in-throttling/","/documentation/staff-members/","/documentation/supplier-issues-and-purchasing/","/documentation/supplier-management/","/documentation/v2.2.1/","/documentation/v2.2.1/associated-equipment/","/documentation/v2.2.1/audit-trail/","/documentation/v2.2.1/connected-equipment-journey/","/documentation/v2.2.1/connected-service-desk-journey/","/documentation/v2.2.1/departments-and-shared-equipment/","/documentation/v2.2.1/device-assignments-and-my-equipment/","/documentation/v2.2.1/device-stock-registration-and-reissue/","/documentation/v2.2.1/devices/","/documentation/v2.2.1/email-templates-and-company-branding/","/documentation/v2.2.1/equipment-lifecycle/","/documentation/v2.2.1/equipment-supplier-integration/","/documentation/v2.2.1/installation/","/documentation/v2.2.1/ipam/","/documentation/v2.2.1/it-assets-correct-movement/","/documentation/v2.2.1/it-assets-dashboard/","/documentation/v2.2.1/it-assets-issue-return-and-write-off/","/documentation/v2.2.1/it-assets-stock-intake/","/documentation/v2.2.1/legacy-import-and-docker-upgrade/","/documentation/v2.2.1/network-racks/","/documentation/v2.2.1/optional-features-and-link-to-ipam/","/documentation/v2.2.1/personal-details/","/documentation/v2.2.1/roles-section-permissions-and-mfa/","/documentation/v2.2.1/service-desk-administration/","/documentation/v2.2.1/service-desk-tickets/","/documentation/v2.2.1/service-desk-time-zone/","/documentation/v2.2.1/sign-in-throttling/","/documentation/v2.2.1/staff-members/","/documentation/v2.2.1/supplier-issues-and-purchasing/","/documentation/v2.2.1/supplier-management/","/documentation/v2.2/","/documentation/v2.2/associated-equipment/","/documentation/v2.2/audit-trail/","/documentation/v2.2/connected-equipment-journey/","/documentation/v2.2/connected-service-desk-journey/","/documentation/v2.2/departments-and-shared-equipment/","/documentation/v2.2/device-assignments-and-my-equipment/","/documentation/v2.2/device-stock-registration-and-reissue/","/documentation/v2.2/devices/","/documentation/v2.2/email-templates-and-company-branding/","/documentation/v2.2/equipment-lifecycle/","/documentation/v2.2/equipment-supplier-integration/","/documentation/v2.2/installation/","/documentation/v2.2/ipam/","/documentation/v2.2/it-assets-correct-movement/","/documentation/v2.2/it-assets-dashboard/","/documentation/v2.2/it-assets-issue-return-and-write-off/","/documentation/v2.2/it-assets-stock-intake/","/documentation/v2.2/legacy-import-and-docker-upgrade/","/documentation/v2.2/network-racks/","/documentation/v2.2/optional-features-and-link-to-ipam/","/documentation/v2.2/roles-section-permissions-and-mfa/","/documentation/v2.2/service-desk-administration/","/documentation/v2.2/service-desk-tickets/","/documentation/v2.2/service-desk-time-zone/","/documentation/v2.2/staff-members/","/documentation/v2.2/supplier-issues-and-purchasing/","/documentation/v2.2/supplier-management/","/faq/","/features/device-inventory/","/features/equipment-lifecycle/","/features/ip-address-management/","/features/it-assets-and-stock/","/features/it-service-desk/","/features/network-racks/","/features/staff-and-departments/","/features/suppliers-and-purchasing/","/features/users-and-permissions/","/privacy/"]);
  const EVENTS = Object.freeze({"download_link_click":["https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1","https://github.com/Caffoot/Caffoot-Lite/releases/tag/v1.3.3"],"github_repository_click":["https://github.com/Caffoot/Caffoot-Lite"]});
  const KEY = 'caffoot.analytics-preference.v1';
  const panel = document.getElementById('analytics-panel');
  if (!panel) return;
  const heading = document.getElementById('analytics-heading');
  const invitation = document.getElementById('analytics-invitation');
  const preferences = document.getElementById('analytics-details');
  const status = document.getElementById('analytics-status');
  const footerStatus = document.getElementById('analytics-footer-status');
  let opener = null, expiryTimer = null, generation = 0, pageSent = false, storageFailed = false;
  const pending = new Set();

  function sixMonths(time) {
    const date = new Date(time), day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 6);
    const last = new Date(date.getTime());
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
    date.setUTCDate(Math.min(day, last.getUTCDate()));
    return date.getTime();
  }
  function read() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw === null) return null;
      let value;
      try { value = JSON.parse(raw); } catch (_) { window.localStorage.removeItem(KEY); return null; }
      if (!value || Object.keys(value).sort().join(',') !== 'choice,expiresAt,savedAt,version' ||
          (value.version !== 2 && !(value.version === 1 && value.choice === 'decline')) || !['allow', 'decline'].includes(value.choice) ||
          !Number.isSafeInteger(value.savedAt) || value.savedAt <= 0 || value.savedAt > Date.now() ||
          value.expiresAt !== sixMonths(value.savedAt) || value.expiresAt <= Date.now()) {
        window.localStorage.removeItem(KEY); return null;
      }
      return value;
    } catch (_) { return null; }
  }
  function configured() {
    try {
      const url = new URL(CONFIG.endpoint), origin = new URL(CONFIG.approvedOrigin);
      // Public endpoint validation is a separate activation gate. Reject obvious
      // local/IP endpoints here as well as credentials, queries and other paths.
      return CONFIG.enabled === true && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(CONFIG.websiteId) &&
        url.protocol === 'https:' && url.origin === origin.origin && CONFIG.approvedOrigin === origin.origin &&
        !url.username && !url.password && !url.port && !url.search && !url.hash && url.pathname === '/api/send' &&
        /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url.hostname) &&
        !/^(?:[\d.]+)$/.test(url.hostname) && !/(?:^|\.)(?:localhost|local|internal)$/i.test(url.hostname) &&
        window.location.protocol === 'https:' && window.location.hostname === 'caffoot.co.uk' && !window.location.port;
    } catch (_) { return false; }
  }
  function dnt() {
    return [navigator.doNotTrack, window.doNotTrack, navigator.msDoNotTrack]
      .some(value => value === '1' || value === 'yes');
  }
  function allowed() { const value = read(); return !storageFailed && !!value && value.choice === 'allow' && configured() && !dnt(); }
  function stop() {
    generation += 1;
    pending.forEach(controller => controller.abort());
    pending.clear();
  }
  function state() {
    const value = read();
    if (storageFailed) {
      status.textContent = footerStatus.textContent = 'Your choice could not be saved. Analytics remain off.';
      return null;
    }
    let message = !value ? 'No saved analytics preference.' : value.choice === 'allow' ?
      'Your saved preference: Allow Analytics.' : 'Your saved preference: Decline Analytics.';
    message += !configured() ? ' Analytics are not currently enabled; no analytics are collected.' :
      dnt() ? ' Analytics are off because Do Not Track is enabled.' :
      value && value.choice === 'allow' ? ' Optional website analytics are allowed.' : ' Analytics are off.';
    status.textContent = message;
    footerStatus.textContent = message;
    return value;
  }
  function schedule(value) {
    window.clearTimeout(expiryTimer);
    if (value) expiryTimer = window.setTimeout(refresh, Math.min(value.expiresAt - Date.now() + 1, 2147483647));
  }
  function close() {
    const containedFocus = panel.contains(document.activeElement);
    panel.hidden = true;
    if (containedFocus) (opener || document.querySelector('.brand')).focus({preventScroll: true});
    opener = null;
  }
  function open(preferenceMode, trigger) {
    opener = trigger || null;
    heading.textContent = preferenceMode ? 'Analytics Preferences' : 'Your Privacy Matters';
    invitation.hidden = preferenceMode;
    preferences.hidden = !preferenceMode;
    state();
    panel.hidden = false;
    // A first-visit invitation does not steal focus from the page. An explicit
    // footer action moves focus into this non-modal panel; there is no trap.
    if (trigger) heading.focus();
  }
  function route() {
    let path = window.location.pathname.replace(/index\.html$/, '');
    if (!path.endsWith('/')) path += '/';
    return ROUTES.includes(path) ? path : null;
  }
  function referrer() {
    try {
      const url = new URL(document.referrer);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
      return url.protocol + '//' + url.hostname + '/';
    } catch (_) { return ''; }
  }
  function payload(name) {
    const path = route();
    if (!path) return null;
    const value = {website: CONFIG.websiteId, hostname: 'caffoot.co.uk', url: path, referrer: referrer()};
    if (typeof navigator.language === 'string' && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(navigator.language)) value.language = navigator.language;
    const screen = window.screen;
    if (screen && [screen.width, screen.height].every(n => Number.isInteger(n) && n > 0 && n <= 16384)) value.screen = screen.width + 'x' + screen.height;
    if (name) value.name = name;
    return {type: 'event', payload: value};
  }
  function send(name) {
    if (!allowed() || typeof window.fetch !== 'function' || typeof AbortController !== 'function') { stop(); return; }
    const body = payload(name);
    if (!body) return;
    const controller = new AbortController(), token = generation;
    pending.add(controller);
    // No persistent server cache/session token, keepalive, retry queue or beacons.
    // Aborting on withdrawal cancels in-flight work where the browser permits it;
    // a request already received by a server cannot be retroactively withdrawn.
    try {
      Promise.resolve(window.fetch(CONFIG.endpoint, {method: 'POST', credentials: 'omit',
        referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal,
        headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}))
        .catch(() => {}).finally(() => { pending.delete(controller); if (token !== generation) controller.abort(); });
    } catch (_) { pending.delete(controller); }
  }
  function refresh() {
    const value = state();
    schedule(value);
    if (!allowed()) stop();
    else if (!pageSent) { pageSent = true; send(); }
  }
  function choose(choice) {
    stop();
    const savedAt = Date.now();
    try {
      window.localStorage.setItem(KEY, JSON.stringify({version: 2, choice, savedAt, expiresAt: sixMonths(savedAt)}));
      const saved = read();
      if (!saved || saved.choice !== choice || saved.savedAt !== savedAt) throw new Error('Preference unavailable');
    } catch (_) {
      // A failed withdrawal write must also invalidate any old allow record.
      try { window.localStorage.removeItem(KEY); } catch (_) { /* unavailable */ }
      storageFailed = true;
      status.textContent = 'Your choice could not be saved. Analytics remain off.';
      footerStatus.textContent = status.textContent;
      return;
    }
    storageFailed = false;
    refresh();
    close();
  }
  document.querySelectorAll('[data-analytics-preferences]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault(); open(true, link);
  }));
  document.getElementById('analytics-close').addEventListener('click', close);
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); close(); } });
  document.getElementById('analytics-allow').addEventListener('click', () => choose('allow'));
  document.getElementById('analytics-decline').addEventListener('click', () => choose('decline'));
  document.addEventListener('click', event => {
    const link = event.target.closest && event.target.closest('a[data-analytics-event]');
    if (!link || event.defaultPrevented) return;
    const name = link.getAttribute('data-analytics-event');
    if (Object.hasOwn(EVENTS, name) && EVENTS[name].includes(link.href)) send(name);
  });
  window.addEventListener('storage', event => { if (event.key === KEY || event.key === null) refresh(); });
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  const initial = read();
  refresh();
  if (!initial) open(false);
})();
