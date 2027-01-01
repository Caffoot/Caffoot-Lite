/* Offline logic fixture, using Node built-ins only. No browser or network.
   Executes the actual consent source with controlled route/event data and a small DOM/storage fixture.
   The test-only activated configuration and fake collector are NEVER staged. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
const path = require('node:path');
const template = fs.readFileSync(path.join(__dirname, 'assets', 'privacy.js'), 'utf8');
const PRODUCTION = template.match(/const CONFIG = Object\.freeze\(([^\n]+)\);/)[1];
const INACTIVE = "{enabled: false, endpoint: '', websiteId: '', approvedOrigin: ''}";
const SOURCE = template.replace(PRODUCTION, INACTIVE);
const KEY = 'caffoot.analytics-preference.v1';
const ACTIVE = "{enabled: true, endpoint: 'https://collector.example.test/api/send', websiteId: '00000000-0000-4000-8000-000000000001', approvedOrigin: 'https://collector.example.test'}";

class Element {
  constructor(id, document) { this.id = id; this.document = document; this.hidden = false; this.handlers = {}; this.attrs = {}; this.textContent = ''; }
  addEventListener(type, handler) { (this.handlers[type] ||= []).push(handler); }
  fire(type, event = {}) { event.target ||= this; for (const handler of this.handlers[type] || []) handler(event); }
  focus() { this.document.activeElement = this; }
  contains(element) { return element?.id?.startsWith('analytics-') && element.id !== 'analytics-footer-status'; }
  getAttribute(name) { return this.attrs[name]; }
  closest() { return this.link ? this : null; }
}
function fixture({production = false, active = false, early = false, initial, shared = new Map(), dnt, failure, config, fetchFailure = false, url = 'https://caffoot.co.uk/documentation/devices/index.html?private=secret#private', referrer = 'https://referrer.example.test/person/private?q=secret#secret'} = {}) {
  let now = Date.UTC(2026, 10, 30, 12), nextTimer = 0;
  const document = {handlers: {}, activeElement: null, referrer};
  document.addEventListener = Element.prototype.addEventListener;
  document.fire = Element.prototype.fire;
  const elements = Object.fromEntries(['analytics-panel', 'analytics-heading', 'analytics-invitation', 'analytics-details', 'analytics-status', 'analytics-footer-status', 'analytics-close', 'analytics-allow', 'analytics-decline', 'footer', 'brand'].map(id => [id, new Element(id, document)]));
  elements['analytics-panel'].hidden = true;
  if (early) {
    document.readyState = 'loading';
    elements['analytics-panel'].attrs['data-privacy-layout'] = 'inline';
  }
  elements['analytics-details'].hidden = true;
  document.getElementById = id =>
    id === 'analytics-footer-status' && document.readyState === 'loading' ? null : elements[id];
  document.querySelectorAll = selector => selector === '[data-analytics-preferences]' ? [elements.footer] : [];
  document.querySelector = selector => selector === '.brand' ? elements.brand : elements.footer;
  document.activeElement = elements.brand;
  if (initial !== undefined) shared.set(KEY, initial);
  const timers = new Map(), requests = [], handlers = {};
  const storage = {
    getItem(key) { if (failure?.read) throw Error('unavailable'); return shared.get(key) ?? null; },
    setItem(key, value) { if (failure?.write) throw Error('unavailable'); shared.set(key, value); },
    removeItem(key) { if (failure?.remove) throw Error('unavailable'); shared.delete(key); }
  };
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const window = {localStorage: storage, location: new URL(url), screen: {width: 1440, height: 900},
    setTimeout(fn, delay) { const id = ++nextTimer; timers.set(id, {fn, at: now + delay}); return id; },
    clearTimeout(id) { timers.delete(id); }, addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
    fetch(endpoint, options) { requests.push({endpoint, options, body: JSON.parse(options.body)}); return fetchFailure ? Promise.reject(Error('offline endpoint failure')) : new Promise(() => {}); }
  };
  const context = {window, document, navigator: {language: 'en-GB', doNotTrack: dnt}, URL, Date: Clock, AbortController};
  let source = production ? template : SOURCE;
  if (active || config) source = source.replace(INACTIVE, config || ACTIVE);
  vm.runInNewContext(source, context);
  return {elements, window, document, navigator: context.navigator, shared, requests, timers, source, failure,
    finishParsing() { document.readyState = 'interactive'; document.fire('DOMContentLoaded'); },
    choose(choice) { elements['analytics-' + choice].focus(); elements['analytics-' + choice].fire('click'); },
    fire(type, data = {}) { for (const fn of handlers[type] || []) fn(data); },
    open() { const event = {preventDefault() { this.defaultPrevented = true; }}; elements.footer.fire('click', event); assert.equal(event.defaultPrevented, true); },
    advance(time) { now = time; for (let count = 0; count < 30; count++) { const due = [...timers].find(([, timer]) => timer.at <= now); if (!due) break; timers.delete(due[0]); due[1].fn(); } },
    click(name = 'github_repository_click', href = 'https://github.com/Caffoot/Caffoot-Lite', cancelled = false) {
      const element = new Element('link', document); element.link = true; element.attrs['data-analytics-event'] = name; element.href = href;
      document.fire('click', {target: element, defaultPrevented: cancelled});
    }
  };
}
function preference(choice = 'allow', savedAt = Date.UTC(2026, 10, 30, 12), expiresAt = Date.UTC(2027, 4, 30, 12), version = choice === 'allow' ? 3 : 2) {
  return JSON.stringify({version, choice, savedAt, expiresAt});
}

test('analytics retains the tracked Guide Index compatibility route but not About or Server Health', () => {
  const sitemap = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');
  const routes = [...sitemap.matchAll(/<loc>https:\/\/caffoot\.co\.uk([^<]+)<\/loc>/g)].map(match => match[1]);
  const allowed = JSON.parse(template.match(/const ROUTES = Object\.freeze\((\[[^\n]*\])\);/)[1]);
  assert.equal(routes.filter(route => route === '/about/').length, 1);
  const legacyGuideIndex = '/documentation/guides/';
  assert.equal(routes.filter(route => route === legacyGuideIndex).length, 0);
  assert.equal(allowed.filter(route => route === legacyGuideIndex).length, 1);
  const serverHealth = '/documentation/server-health/';
  assert.equal(routes.filter(route => route === serverHealth).length, 1);
  assert.equal(allowed.filter(route => route === serverHealth).length, 0);
  assert.deepEqual(allowed.slice().sort(), [...routes.filter(route => !['/about/', serverHealth].includes(route)), legacyGuideIndex].sort());
  const health = fixture({active: true, initial: preference(), url: 'https://caffoot.co.uk' + serverHealth});
  health.click();
  assert.equal(health.requests.length, 0);
  const about = fixture({active: true, initial: preference(), url: 'https://caffoot.co.uk/about/'});
  about.click();
  assert.equal(about.requests.length, 0);
  const legacy = fixture({active: true, initial: preference(), url: 'https://caffoot.co.uk' + legacyGuideIndex});
  assert.equal(legacy.requests.length, 1);
  assert.equal(legacy.requests[0].body.payload.url, legacyGuideIndex);
  assert.equal(new Set(allowed).size, allowed.length);
});
test('default and ignored invitation make no requests and do not steal focus', () => {
  const f = fixture({active: true}); f.click(); f.fire('focus');
  assert.equal(f.requests.length, 0); assert.equal(f.shared.size, 0);
  assert.equal(f.elements['analytics-panel'].hidden, false); assert.equal(f.document.activeElement.id, 'brand');
});
test('inline startup uses saved-choice validation before the footer or transport starts', () => {
  for (const [initial, invitation, delivered] of [
    [undefined, true, 0],
    [preference(), false, 1],
    [preference('decline'), false, 0],
    [preference('allow', undefined, undefined, 2), true, 0],
    [preference('allow', Date.UTC(2025, 0, 1), Date.UTC(2025, 6, 1)), true, 0],
    ['invalid JSON', true, 0],
  ]) {
    const f = fixture({active: true, early: true, initial});
    assert.equal(f.elements['analytics-panel'].hidden, !invitation);
    assert.equal(f.document.activeElement.id, 'brand');
    assert.equal(f.requests.length, 0);
    f.finishParsing();
    assert.equal(f.elements['analytics-panel'].hidden, !invitation);
    assert.equal(f.requests.length, delivered);
  }
  const f = fixture({active: true, early: true, failure: {read: true, write: true}});
  assert.equal(f.elements['analytics-panel'].hidden, false);
  f.choose('allow');
  f.finishParsing();
  assert.equal(f.requests.length, 0);
  assert.match(f.elements['analytics-footer-status'].textContent, /choice could not be saved/);
  const closed = fixture({active: true, early: true});
  closed.elements['analytics-close'].fire('click');
  closed.finishParsing();
  assert.equal(closed.elements['analytics-panel'].hidden, true);
  assert.equal(closed.requests.length, 0);
  const allowed = fixture({active: true, early: true});
  allowed.choose('allow');
  assert.equal(allowed.requests.length, 0);
  allowed.finishParsing();
  assert.equal(allowed.requests.length, 1);
  assert.equal(allowed.elements['analytics-panel'].hidden, true);
});
test('dismiss and Escape store no consent; footer opens and restores keyboard focus', () => {
  const f = fixture({active: true}); f.elements['analytics-close'].focus(); f.elements['analytics-close'].fire('click');
  assert.equal(f.elements['analytics-panel'].hidden, true); assert.equal(f.shared.size, 0);
  f.open(); assert.equal(f.document.activeElement.id, 'analytics-heading');
  assert.equal(f.elements['analytics-heading'].textContent, 'Analytics Preferences');
  assert.equal(f.elements['analytics-details'].hidden, false);
  let prevented = false; f.elements['analytics-panel'].fire('keydown', {key: 'Escape', preventDefault() { prevented = true; }});
  assert.ok(prevented); assert.equal(f.document.activeElement.id, 'footer'); assert.equal(f.requests.length, 0);
});
test('offline Allow saves preference but never contacts any collector; no runtime override', () => {
  const f = fixture(); f.window.CAFFOOT_ANALYTICS = {enabled: true}; f.choose('allow'); f.click(); f.fire('focus');
  assert.equal(f.requests.length, 0); assert.equal(JSON.parse(f.shared.get(KEY)).choice, 'allow');
  f.open(); assert.match(f.elements['analytics-status'].textContent, /Allow Analytics.*not currently enabled/);
});
test('Decline persists six months and does not restrict ordinary page handlers', () => {
  const f = fixture({active: true}); f.choose('decline'); f.click();
  assert.equal(f.shared.get(KEY), preference('decline')); assert.equal(f.requests.length, 0);
  const next = fixture({active: true, shared: f.shared}); assert.equal(next.elements['analytics-panel'].hidden, true);
  next.open(); assert.match(next.elements['analytics-status'].textContent, /Decline Analytics.*off/);
});
test('deployed preference compatibility preserves valid old declines and requires fresh old allows', () => {
  const offline = fixture(); offline.choose('allow');
  assert.equal(JSON.parse(offline.shared.get(KEY)).version, 2);
  for (const version of [1, 2]) {
    const decline = preference('decline', undefined, undefined, version);
    const kept = fixture({active: true, initial: decline});
    assert.equal(kept.shared.get(KEY), decline); assert.equal(kept.requests.length, 0);
    assert.equal(kept.elements['analytics-panel'].hidden, true);
    const renewed = fixture({active: true, initial: preference('allow', undefined, undefined, version)});
    assert.equal(renewed.requests.length, 0); assert.equal(renewed.elements['analytics-panel'].hidden, false);
    renewed.choose('allow'); assert.equal(renewed.requests.length, 1);
    assert.equal(JSON.parse(renewed.shared.get(KEY)).version, 3);
  }
  const activated = fixture({active: true, shared: offline.shared});
  assert.equal(activated.requests.length, 0); assert.equal(activated.elements['analytics-panel'].hidden, false);
  const oldDecline = preference('decline', undefined, undefined, 1);
  const declined = fixture({active: true, initial: oldDecline});
  declined.click(); declined.fire('focus');
  assert.equal(declined.shared.get(KEY), oldDecline);
  assert.equal(declined.elements['analytics-panel'].hidden, true);
  assert.equal(declined.requests.length, 0);
  const oldAllow = preference('allow', undefined, undefined, 1);
  const allowed = fixture({active: true, initial: oldAllow});
  allowed.click(); allowed.fire('focus');
  assert.equal(allowed.shared.has(KEY), false);
  assert.equal(allowed.elements['analytics-panel'].hidden, false);
  assert.equal(allowed.requests.length, 0);
  allowed.choose('allow');
  assert.equal(allowed.shared.get(KEY), preference());
  assert.equal(allowed.requests.length, 1);
  const expired = fixture({active: true, initial: preference('decline', Date.UTC(2026, 0, 1), Date.UTC(2026, 6, 1), 1)});
  assert.equal(expired.shared.has(KEY), false);
  assert.equal(expired.elements['analytics-panel'].hidden, false);
  assert.equal(expired.requests.length, 0);
});
test('both choices expire at six calendar months; expired record is removed and no further requests occur', () => {
  for (const choice of ['allow', 'decline']) {
    const f = fixture({active: true}); f.choose(choice);
    const before = f.requests.length;
    f.advance(Date.UTC(2027, 4, 30, 12)); f.click();
    assert.equal(f.requests.length, before); assert.equal(f.shared.has(KEY), false);
    const next = fixture({initial: preference(choice, Date.UTC(2026, 0, 31, 12), Date.UTC(2026, 6, 31, 12))});
    assert.equal(next.shared.has(KEY), false); assert.equal(next.requests.length, 0);
  }
});
test('end-of-month expiry clamps to last day; preference survives reload before expiry', () => {
  const f = fixture(); f.advance(Date.UTC(2027, 7, 31, 12)); f.choose('allow');
  assert.equal(JSON.parse(f.shared.get(KEY)).expiresAt, Date.UTC(2028, 1, 29, 12));
  const reload = fixture({active: true, initial: preference()});
  assert.equal(reload.elements['analytics-panel'].hidden, true); assert.equal(reload.requests.length, 1);
});
test('explicit valid consent plus separately activated fixture emits only minimal Umami fields', () => {
  const f = fixture({active: true}); f.choose('allow'); f.click();
  assert.equal(f.requests.length, 2);
  for (const {endpoint, options, body} of f.requests) {
    assert.equal(endpoint, 'https://collector.example.test/api/send'); assert.equal(body.type, 'event');
    assert.equal(body.payload.url, '/documentation/devices/'); assert.equal(body.payload.referrer, 'https://referrer.example.test/');
    assert.equal(body.payload.hostname, 'caffoot.co.uk'); assert.equal(body.payload.screen, '1440x900'); assert.equal(body.payload.language, 'en-GB');
    assert.deepEqual(Object.keys(body.payload).sort(), ['hostname', 'language', ...(body.payload.name ? ['name'] : []), 'referrer', 'screen', 'url', 'website'].sort());
    assert.equal(options.credentials, 'omit'); assert.equal(options.referrerPolicy, 'no-referrer'); assert.equal(options.cache, 'no-store');
    assert.doesNotMatch(options.body, /private|secret|person|title|ip|id\"|data\"/);
  }
  assert.equal(f.requests[0].body.payload.name, undefined);
  assert.equal(f.requests[1].body.payload.name, 'github_repository_click');
});
test('only exact routes and selected event destinations/categories may be collected', () => {
  const events = JSON.parse(template.match(/const EVENTS = Object\.freeze\((\{[^\n]*\})\);/)[1]);
  assert.deepEqual(events, {github_repository_click: ['https://github.com/Caffoot/Caffoot-Lite']});
  const f = fixture({active: true}); f.choose('allow');
  for (const [name, href] of [['arbitrary', 'https://github.com/Caffoot/Caffoot-Lite'], ['github_repository_click', 'https://github.com/Caffoot/Caffoot-Lite?private=secret'], ['download_link_click', 'https://evil.example.test/']]) f.click(name, href);
  f.click(undefined, undefined, true); assert.equal(f.requests.length, 1);
  f.click('download_link_click', 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.1');
  f.click('download_link_click', 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.2.2');
  f.click('download_link_click', 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.0');
  f.click('download_link_click', 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v2.3.1');
  f.click('download_link_click', 'https://caffoot.co.uk/documentation/installation/');
  assert.equal(f.requests.length, 1);
  for (const version of ['1.3.3', '2.3.2']) {
    const href = 'https://github.com/Caffoot/Caffoot-Lite/releases/tag/v' + version;
    f.click('download_link_click', href);
    f.click('github_repository_click', href);
  }
  assert.equal(f.requests.length, 1);
  f.click('download_link_click', 'https://github.com/Caffoot/Caffoot-Lite');
  assert.equal(f.requests.length, 1);
  for (const route of ['/private/', '/documentation/v2.2/devices/', '/documentation/v2.2.1/installation/']) {
    const unknown = fixture({active: true, initial: preference(), url: 'https://caffoot.co.uk' + route}); unknown.click(); assert.equal(unknown.requests.length, 0);
  }
});
test('withdrawal stops future sends and aborts in-flight work including another tab', () => {
  const first = fixture({active: true}); first.choose('allow');
  const second = fixture({active: true, shared: first.shared}); assert.equal(second.requests.length, 1);
  first.open(); first.choose('decline'); second.fire('storage', {key: KEY}); first.click(); second.click();
  assert.equal(first.requests.length, 1); assert.equal(second.requests.length, 1);
  assert.ok(first.requests[0].options.signal.aborted); assert.ok(second.requests[0].options.signal.aborted);
  second.open(); assert.match(second.elements['analytics-status'].textContent, /Decline Analytics/);
});
test('clear-all storage across tabs revokes; foreground rechecks consent even if storage event missed', () => {
  const f = fixture({active: true, initial: preference()}); f.shared.clear(); f.fire('storage', {key: null}); f.click();
  assert.equal(f.requests.length, 1); assert.ok(f.requests[0].options.signal.aborted);
  const g = fixture({active: true, initial: preference()}); g.shared.set(KEY, preference('decline')); g.document.fire('visibilitychange'); g.click();
  assert.equal(g.requests.length, 1); assert.ok(g.requests[0].options.signal.aborted);
});
test('missing, malformed, unsupported, future, expired and extended preferences fail closed', () => {
  for (const initial of [undefined, 'broken', 'null', '{}', '[]', preference('yes'), preference().replace('"version":3', '"version":4'), preference('allow', Date.UTC(2027, 0, 1), Date.UTC(2027, 6, 1)), preference('allow', Date.UTC(2026, 0, 1), Date.UTC(2026, 6, 1)), JSON.stringify({...JSON.parse(preference()), expiresAt: 9999999999999}), JSON.stringify({...JSON.parse(preference()), ip: 'forbidden'})]) {
    const f = fixture({active: true, initial}); f.click(); assert.equal(f.requests.length, 0, initial); assert.equal(f.elements['analytics-panel'].hidden, false);
  }
});
test('unavailable/read-only storage and failed withdrawal remain off even if old allow can still be read', () => {
  for (const failure of [{read: true}, {write: true}, {write: true, remove: true}]) {
    const f = fixture({active: true, failure}); f.choose('allow'); f.click(); assert.equal(f.requests.length, 0); assert.match(f.elements['analytics-status'].textContent, /could not be saved/);
  }
  const failure = {}; const f = fixture({active: true, failure, initial: preference()});
  failure.write = failure.remove = true; f.choose('decline'); f.fire('focus'); f.click();
  assert.equal(f.requests.length, 1); assert.ok(f.requests[0].options.signal.aborted);
  assert.match(f.elements['analytics-status'].textContent, /remain off/);
});
test('Do Not Track is honoured, including a change after consent', () => {
  for (const dnt of ['1', 'yes']) { const f = fixture({active: true, dnt, initial: preference()}); f.click(); assert.equal(f.requests.length, 0); f.open(); assert.match(f.elements['analytics-status'].textContent, /Do Not Track/); }
  const f = fixture({active: true, initial: preference()}); f.navigator.doNotTrack = '1'; f.click();
  assert.equal(f.requests.length, 1); assert.ok(f.requests[0].options.signal.aborted);
});
test('simulated collector failure does not retry, throw into page handlers or block preferences', async () => {
  const f = fixture({active: true, fetchFailure: true}); f.choose('allow'); await new Promise(resolve => setImmediate(resolve));
  f.open(); f.choose('decline'); assert.equal(f.requests.length, 1); assert.equal(f.elements['analytics-panel'].hidden, true);
});
test('unavailable collection APIs leave page and preference controls usable', () => {
  const f = fixture({active: true}); f.window.fetch = undefined; f.choose('allow'); f.click();
  assert.equal(f.requests.length, 0); f.open(); f.choose('decline'); assert.equal(f.elements['analytics-panel'].hidden, true);
});
test('invalid, local, insecure, credentialled or mismatched activation endpoints fail closed', () => {
  for (const endpoint of ['http://collector.example.test/api/send', 'https://127.0.0.1/api/send', 'https://localhost/api/send', 'https://host.internal/api/send', 'https://user:secret@collector.example.test/api/send', 'https://collector.example.test/api/send?secret=x', 'https://collector.example.test/api/send#secret', 'https://collector.example.test/private']) {
    const config = ACTIVE.replace('https://collector.example.test/api/send', endpoint);
    const f = fixture({config, initial: preference()}); f.click(); assert.equal(f.requests.length, 0, endpoint);
  }
  for (const url of ['http://caffoot.co.uk/', 'https://other.example.test/', 'file:///offline/index.html']) { const f = fixture({active: true, initial: preference(), url}); f.click(); assert.equal(f.requests.length, 0); }
});

test('current guide route stays offline and uses only its approved normalised path in the fake active fixture', () => {
  const url = 'https://caffoot.co.uk/documentation/personal-details/index.html?private=secret#private';
  const offline = fixture({url, initial: preference()});
  offline.click(); offline.fire('focus');
  assert.equal(offline.requests.length, 0);
  const active = fixture({active: true, url, initial: preference()});
  assert.equal(active.requests.length, 1);
  assert.equal(active.requests[0].body.payload.url, '/documentation/personal-details/');
  assert.equal(JSON.stringify(active.requests).includes('secret'), false);
});

test('approved production configuration remains consent-gated and local previews never collect', () => {
  const config = vm.runInNewContext('(' + PRODUCTION + ')');
  const endpoint = new URL(config.endpoint);
  assert.deepEqual(Object.keys(config).sort(), ['approvedOrigin', 'enabled', 'endpoint', 'websiteId']);
  assert.equal(config.enabled, true);
  assert.equal(config.approvedOrigin, endpoint.origin);
  assert.equal(endpoint.protocol, 'https:');
  assert.equal(endpoint.username + endpoint.password + endpoint.search + endpoint.hash + endpoint.port, '');
  for (const url of ['http://localhost:8765/', 'https://localhost/', 'http://127.0.0.1:8765/',
    'https://preview.caffoot.co.uk/', 'https://www.caffoot.co.uk/', 'https://caffoot.co.uk:444/',
    'http://caffoot.co.uk/']) {
    const preview = fixture({production: true, url});
    preview.choose('allow');
    preview.click();
    assert.equal(preview.requests.length, 0, url);
  }
  const live = fixture({production: true, url: 'https://caffoot.co.uk/'});
  assert.equal(live.requests.length, 0);
  live.choose('allow');
  assert.equal(live.requests.length, 1);
  live.open();
  live.choose('decline');
  assert.equal(live.requests[0].options.signal.aborted, true);
  live.click();
  assert.equal(live.requests.length, 1);
  const dnt = fixture({production: true, dnt: '1', url: 'https://caffoot.co.uk/'});
  dnt.choose('allow');
  assert.equal(dnt.requests.length, 0);
});
