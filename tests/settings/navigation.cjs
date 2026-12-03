// Functional browser checks for settings.

"use strict";

"use strict";

async function verifySharedNavigation(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';
  assert.equal(await page.locator('script[src*="cdn.tailwindcss.com"]').count(), 0, 'Inventory must not load remote Tailwind JavaScript');
  assert.equal(await page.locator('link[href="/interface/styles/utilities.css"]').count(), 1, 'Inventory must load local utilities without replacing the approved element defaults');
  const staticCSS = await page.request.get(address + '/assets/tailwind.css');
  assert.equal(staticCSS.status(), 200, 'Static stylesheet must be served by the backend');
  assert.match(staticCSS.headers()['content-type'] || '', /text\/css/);
  assert.ok((await staticCSS.text()).includes('bg-white'), 'Compiled inventory utilities must be present');
  assert.equal(await page.locator('#sidebar').evaluate(el => getComputedStyle(el).display), 'flex', 'Tailwind utility layout must remain active');
  const sharedSidebar = await page.locator('#sidebar').elementHandle();
  await page.locator('[data-action="toggle-sidebar"]').click();
  assert.equal(await page.locator('#app').evaluate(el => el.classList.contains('collapsed')), true, 'The approved menu collapse control must work');
  await page.locator('[data-action="toggle-sidebar"]').click();
  assert.equal(await page.locator('#app').evaluate(el => el.classList.contains('collapsed')), false, 'The approved menu must expand again');
  // Check the personal links and the order of all approved destinations.
  assert.equal(await page.locator('#sidebar > .nav-label + [data-tab="equipment"] + [data-tab="my-tickets"] + [data-nav-group="it"]').count(), 1, 'My Equipment and My Tickets must follow Workspace and precede the IT group');
  assert.deepEqual(await page.locator('#sidebar .nav-item[data-tab]').evaluateAll(buttons => buttons.map(button => [button.dataset.tab, button.querySelector('.nav-text').textContent.trim()])), [['equipment', 'My Equipment'], ['my-tickets', 'My Tickets'], ['dashboard', 'IT'], ['devices', 'Devices'], ['it-assets', 'IT Assets'], ['ipam', 'IPAM'], ['racks', 'Network Racks'], ['service-desk', 'Service Desk'], ['staff', 'Staff Members'], ['departments', 'Departments'], ['users', 'Permissions'], ['purchasing', 'Purchasing'], ['suppliers', 'Suppliers'], ['audit', 'Audit Trail'], ['settings', 'Settings & Data']], 'The shared sidebar must contain each approved navigation destination exactly once');
  assert.deepEqual(await page.locator('#sidebar > .nav-bottom > button').evaluateAll(buttons => buttons.map(button => button.dataset.action)), ['tab-settings', 'toggle-sidebar'], 'Settings & Data and Collapse Menu must stay at the bottom');
  assert.equal(await page.locator('#sidebar [data-tab="suppliers"]').isVisible(), false, 'Default-off Suppliers must remain hidden until the feature and access are enabled');
  assert.deepEqual(await page.locator('#nav-group-it .nav-item[data-tab] .nav-text').allTextContents(), ['Devices', 'IT Assets', 'IPAM', 'Network Racks', 'Service Desk']);
  assert.equal(await page.locator('#sidebar [data-tab="it-assets"]').isVisible(), false, 'Default-off IT Assets must remain hidden while existing IT sections stay enabled');
  assert.deepEqual(await page.locator('#sidebar [data-nav-group="staff"] .nav-item[data-tab] .nav-text').allTextContents(), ['Staff Members', 'Departments', 'Permissions']);
  assert.equal(await page.locator('#sidebar [id$="-sidebar-actions"]').count(), 0, 'The old nested section menus must not be shipped');
  assert.ok(await page.locator('#app .header-account').isVisible(), 'Approved My Account control must be in the top-right header');
  assert.equal((await page.request.get(address + '/assets/caffoot-logo-256.png')).status(), 200, 'Approved branding asset must be served by the Python app');
  for (const tab of ['ipam', 'devices', 'racks', 'audit', 'users', 'settings']) {
    const navigation = page.locator('#sidebar [data-action="tab-' + tab + '"]');
    assert.ok(await navigation.isEnabled(), 'Navigation disabled: ' + tab);
    await navigation.click();
    assert.equal(await sharedSidebar.evaluate(el => el.isConnected), true, 'Section navigation must retain the single shared sidebar: ' + tab);
    assert.equal(await page.locator('#app .header-account').count(), 1, 'Each section must retain one shared account control: ' + tab);
    assert.notEqual(await page.locator('#toast-message').textContent(), 'This inventory operation is not yet connected to SQLite.');
  }
}

"use strict";

"use strict";

async function verifyValidationFeedback(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address,
    python
  } = require('../fixtures/browser-session.cjs');
  const {
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp
  } = session;
  const database = path.join(tmp, 'inventory.sqlite3'),
    output = tmp;
  const identity = JSON.parse(fs.readFileSync(path.join(tmp, 'placement-sessions.json')));
  const snapshot = () => JSON.parse(python(`
import json,sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
 print(json.dumps({table:db.execute('SELECT * FROM '+table+' ORDER BY rowid').fetchall() for table in ['inventory_devices','inventory_racks','inventory_rack_accessories','inventory_ip_allocations','role_grants','account_permission_overrides']}))
`, [database]));
  const records = () => Object.fromEntries(snapshot().inventory_devices.map(row => [row[0], JSON.parse(row[2])]));
  const load = async () => {
    await page.goto(address + '/inventory');
    await page.locator('#app[aria-busy="false"]').waitFor();
  };
  const toggle = async (feature, enabled) => {
    const r = await context.request.post(address + '/api/settings/features', {
      headers: {
        Origin: address,
        'X-CSRF-Token': identity.csrf
      },
      data: {
        feature,
        enabled,
        confirmDisable: true
      }
    });
    assert.equal(r.status(), 200, await r.text());
  };
  const dashboard = async (tab = 'overview') => {
    await page.evaluate(tab => {
      closeModal(true);
      switchTab('dashboard');
      activeDashboardTab = tab;
      renderContent();
    }, tab);
  };
  const waitForErrorNotification = () => page.waitForFunction(() => {
    const toast = document.getElementById('toast'),
      style = getComputedStyle(toast),
      rect = toast.getBoundingClientRect();
    return toast.dataset.notificationType === 'error' && style.opacity === '1' && Number(style.zIndex) >= 10000 && rect.y >= 0 && rect.bottom <= innerHeight;
  });
  const initial = snapshot(),
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Exercise existing native and application validation across actual form contexts.
  const contextsChecked = [];
  const invalid = async selector => {
    await page.locator(selector).waitFor();
    await page.evaluate(selector => {
      document.getElementById('toast').classList.add('opacity-0');
      document.querySelector(selector).requestSubmit();
    }, selector);
    await page.waitForFunction(() => !document.getElementById('toast').classList.contains('opacity-0') && document.getElementById('toast').dataset.notificationType === 'error');
    assert.ok((await page.locator('#toast-message').innerText()).length > 0);
    assert.ok(await page.locator(selector + ' [aria-invalid="true"]').count());
    await waitForErrorNotification();
    const paintResult = await page.evaluate(async () => {
      const t = document.getElementById('toast'),
        old = t.style.pointerEvents;
      t.style.pointerEvents = 'auto';
      await new Promise(requestAnimationFrame);
      const r = t.getBoundingClientRect(),
        point = document.elementFromPoint(r.right - 8, r.bottom - 8),
        style = getComputedStyle(t),
        result = {
          above: point?.closest('#toast') === t,
          rect: {
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
            right: r.right,
            bottom: r.bottom
          },
          viewport: [innerWidth, innerHeight],
          hit: point?.outerHTML?.slice(0, 350),
          z: style.zIndex,
          opacity: style.opacity,
          transform: style.transform,
          message: t.textContent
        };
      t.style.pointerEvents = old;
      return result;
    });
    if (!paintResult.above) {
      console.error('Paint diagnostics: ' + JSON.stringify(paintResult));
    }
    assert.ok(paintResult.above, 'Notification must paint above ' + selector + ' ' + JSON.stringify(paintResult));
    contextsChecked.push(selector);
  };
  await page.evaluate(() => {
    switchTab('ipam');
    openSubnetModal();
  });
  await invalid('form[data-form-action="subnet"]');
  await page.evaluate(() => closeModal(true));
  await page.evaluate(() => {
    switchTab('racks');
    openRackModal();
  });
  await invalid('form[data-form-action="rack"]');
  await page.evaluate(() => closeModal(true));
  await page.evaluate(() => {
    switchTab('devices');
    openDeviceModal('mounted');
  });
  await page.locator('#device-editor-form').waitFor();
  await page.locator('[data-action="create-rack-from-device"]').click({
    force: true
  });
  await invalid('form[data-form-action="rack"]');
  await page.locator('[data-action="close-modal"]').last().click();
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-location').inputValue(), 'Original Rack Name');
  await page.evaluate(() => closeModal(true));
  await startStaffLoginForm(page);
  await invalid('#staff-record-form');
  await page.evaluate(() => switchTab('users'));
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await page.locator('[data-role-command="create"]').click();
  await invalid('#role-definition-form');
  await page.locator('[data-role-layer] [data-role-command="close"]').click();
  await page.evaluate(() => switchTab('settings'));
  await page.locator('.settings-screen [data-tab="email"]').click();
  await page.waitForFunction(() => document.querySelector('#smtp-settings-form button[type="submit"]')?.disabled === false);
  await invalid('#smtp-settings-form');
  // User password mismatch is an application-level validation error, not a native constraint.
  const invalidLogin = await startStaffLoginForm(page);
  await invalidLogin.locator('#preview-firstName').fill('Alex');
  await invalidLogin.locator('#preview-lastName').fill('Example');
  await invalidLogin.locator('#preview-username').fill('unsaved-colleague');
  await invalidLogin.locator('#preview-password').fill('Fictional-Password-2026!');
  await invalidLogin.locator('#preview-confirmPassword').fill('Different-Password-2026!');
  await invalidLogin.locator('[type="submit"]').click();
  await page.waitForFunction(() => document.getElementById('toast-message').textContent === 'The initial passwords do not match.');
  assert.deepEqual(snapshot(), initial);
  assert.deepEqual(errors, []);
  assert.deepEqual(errors, []);
}

const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {measureOverview,assertOverviewLayout}=require('../racks/rack-overview.cjs');
"use strict";

"use strict";

async function verifySectionNavigation({
  page,
  context,
  out,
  screen
}) {
  const extrasOnly = false;
  const results = [],
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('https://127.0.0.1:8080/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.bringToFront();
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'
  });
  const initial = await page.evaluate(async () => await (await fetch('/api/inventory/state')).json());
  const icons = {
    devices: {
      overview: 'i-grid',
      inventory: 'i-box',
      types: 'i-box',
      locations: 'i-network',
      manufacturers: 'i-box',
      models: 'i-box',
      software: 'i-tool',
      services: 'i-network'
    },
    ipam: {
      overview: 'i-grid',
      addresses: 'i-network',
      manage: 'i-settings'
    },
    racks: {
      overview: 'i-grid',
      inventory: 'i-rack',
      accessories: 'i-tool'
    },
    users: {
      overview: 'i-grid',
      list: 'i-users',
      add: 'i-user'
    },
    audit: {
      activity: 'i-history',
      assets: 'i-box',
      coverage: 'i-shield'
    },
    'rack-overview': {
      capacity: 'i-rack',
      equipment: 'i-box',
      locations: 'i-network'
    },
    'rack-details': {
      view: 'i-rack',
      equipment: 'i-box',
      settings: 'i-settings'
    }
  };
  const scenarios = [...['overview', 'insights', 'activity'].map(value => ({
    screen: 'dashboard',
    value
  })), ...Object.entries(icons).filter(([screen]) => !screen.startsWith('rack-')).flatMap(([screen, values]) => Object.keys(values).map(value => ({
    screen,
    value
  }))), ...['data', 'email', 'maintenance'].map(value => ({
    screen: 'settings',
    value
  })), ...['overview', 'security', 'help', 'about'].map(value => ({
    screen: 'account',
    value
  })), ...Object.keys(icons['rack-overview']).map(value => ({
    screen: 'racks',
    group: 'overview',
    value
  })), ...Object.keys(icons['rack-details']).map(value => ({
    screen: 'racks',
    group: 'details',
    value
  }))];
  async function selectScreen(item, theme) {
    await page.evaluate(({
      screen,
      value,
      group,
      theme
    }) => {
      caffootSetTheme(theme);
      switchTab(screen);
      if (screen === 'dashboard') activeDashboardTab = value;
      if (screen === 'devices') {
        activeDeviceDetailsTab = value;
        deviceIntelligenceTab = 'overview';
      }
      if (screen === 'ipam') activeIpamTab = value;
      if (screen === 'users') activeUsersTab = value;
      if (screen === 'audit') activeAuditTab = value;
      if (screen === 'settings') activeSettingsTab = value;
      if (screen === 'account') activeAccountSection = value;
      if (screen === 'racks') {
        v13RackSection = group === 'details' ? 'inventory' : group === 'overview' ? 'overview' : value;
        v13RackDetailOpen = group === 'details';
        v13RackOverviewTab = group === 'overview' ? value : 'capacity';
        activeRackTab = group === 'details' ? value : 'view';
        selectedRackId = appState.racks[0]?.id || '';
      }
      renderContent();
      window.scrollTo(0, 0);
    }, {
      ...item,
      theme
    });
    if (item.screen === 'settings' && item.value === 'email') await page.waitForFunction(() => smtpLoaded && !smtpLoading);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  async function measure(item) {
    return page.evaluate(({
      screen,
      value,
      group
    }) => {
      const root = document.getElementById('main-content'),
        visible = e => e && e.getBoundingClientRect().height > 0;
      const first = selector => [...root.querySelectorAll(selector)].find(visible);
      const tabs = first({
        dashboard: '.dashboard-tabs',
        devices: '.section-page-header .device-tabs',
        ipam: '.ipam-tabs',
        racks: '.racks-tabs',
        users: '.section-page-header .tabs',
        settings: '.subnav',
        account: '.subnav',
        audit: '.audit-tabs'
      }[screen]);
      const entry = screen === 'racks' && group === 'details' ? first('.section-page-body > *') : first({
        dashboard: '.dashboard-tab-panel.active > *',
        devices: '.section-page-body > *',
        ipam: '.section-page-body > .ipam-panel.active > *',
        racks: '.section-page-body .racks-panel.active > *',
        users: '.users-live > .section.active > *',
        settings: '.account-panel.active > *',
        account: '.account-panel.active > *',
        audit: '.audit-stats'
      }[screen]);
      const audit = root.querySelector('.audit-screen');
      const navigation = [tabs, ...root.querySelectorAll('.rack-subtabs')].map(strip => ({
        class: strip.className,
        buttons: [...strip.querySelectorAll(':scope > button')].map(button => {
          const svg = button.querySelector('svg'),
            use = svg?.querySelector('use'),
            style = svg ? getComputedStyle(svg) : null;
          return {
            key: button.dataset.tab || button.dataset.view || button.dataset.sectionTab,
            label: button.textContent.trim(),
            icon: use?.getAttribute('href'),
            decorative: svg?.getAttribute('aria-hidden') === 'true' && svg?.getAttribute('focusable') === 'false',
            symbolExists: !!document.querySelector(use?.getAttribute('href') || 'symbol-not-present'),
            width: style?.width,
            height: style?.height,
            gap: getComputedStyle(button).gap
          };
        })
      }));
      const secondary = screen === 'racks' && v13RackSection === 'overview' ? first('.rack-subtabs') : null;
      const heading = screen === 'racks' && v13RackSection === 'overview' ? first('.racks-hub-bar') : null;
      const metrics = screen === 'racks' && v13RackSection === 'overview' ? first('#rack-overview-stats') : null;
      return {
        screen,
        value,
        group,
        entrance: entry.getBoundingClientRect().top - tabs.getBoundingClientRect().bottom,
        overflow: document.documentElement.scrollWidth > innerWidth,
        navigation,
        audit: audit ? {
          order: [...audit.querySelector('main').children].filter(visible).map(e => e.className),
          totals: [...audit.querySelectorAll('.audit-stat .value')].map(e => e.textContent),
          paneGap: first('.audit-pane:not([hidden]) > *').getBoundingClientRect().top - audit.querySelector('.audit-stats').getBoundingClientRect().bottom,
          notice: audit.querySelector('.audit-overview-note').textContent,
          security: audit.querySelector('.audit-warn').textContent
        } : null,
        rack: secondary ? {
          headingGap: secondary.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
          stripHeight: secondary.getBoundingClientRect().height,
          metricsGap: metrics.getBoundingClientRect().top - secondary.getBoundingClientRect().bottom
        } : null
      };
    }, item);
  }
  for (const width of [2560, 1440, 1024, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height: width === 2560 ? 1440 : width === 1440 ? 950 : width === 1024 ? 768 : 844
    });
    let auditTotals, deviceOverview;
    for (const item of scenarios.filter(item => !screen || item.screen === screen)) {
      await selectScreen(item, theme);
      const result = await measure(item);
      assert.ok(Math.abs(result.entrance - 16) < .1, JSON.stringify({
        width,
        theme,
        ...result
      }));
      assert.equal(result.overflow, false, 'No document overflow in ' + item.screen + ' ' + item.value);
      const expected = icons[item.screen];
      if (expected) assert.deepEqual(result.navigation[0].buttons.map(button => [button.key, button.icon]), Object.entries(expected).map(([key, icon]) => [key, '#' + icon]));
      if (item.screen === 'racks') {
        const secondary = item.group === 'details' ? 'rack-details' : item.group === 'overview' || item.value === 'overview' ? 'rack-overview' : null;
        if (secondary) assert.deepEqual(result.navigation[1].buttons.map(button => [button.key, button.icon]), Object.entries(icons[secondary]).map(([key, icon]) => [key, '#' + icon]));
      }
      for (const navigation of result.navigation) for (const button of navigation.buttons) {
        if (!button.icon) continue;
        assert.equal(button.symbolExists, true);
        if (expected) {
          assert.equal(button.width, '18px');
          assert.equal(button.height, '18px');
          assert.equal(button.decorative, true);
          assert.equal(button.gap, '8px');
        }
      }
      if (result.audit) {
        assert.ok(result.audit.order.indexOf('audit-tabs') < result.audit.order.indexOf('audit-stats'));
        assert.equal(result.audit.totals.length, 4);
        if (auditTotals) assert.deepEqual(result.audit.totals, auditTotals);
        auditTotals = result.audit.totals;
        assert.equal(result.audit.paneGap, 20);
        assert.match(result.audit.notice, /View changes you have permission to see/);
        assert.match(result.audit.security, /without storing passwords, authentication codes or other sensitive credentials/);
      }
      if ([1440, 390].includes(width) && item.screen === 'devices' && item.value === 'overview') deviceOverview = await measureOverview(page, true);
      if (result.rack) {
        assert.equal(result.rack.headingGap, width === 390 ? 14 : 17);
        assert.equal(result.rack.stripHeight, 55);
        assert.equal(result.rack.metricsGap, 19);
        if (deviceOverview) assertOverviewLayout(deviceOverview, await measureOverview(page, false));
      }
      if (['dashboard', 'ipam', 'audit', 'racks'].includes(item.screen) && ['overview', 'activity'].includes(item.value) && !item.group && [1440, 390].includes(width)) {}
    }
    console.log('Navigation layout checked', width, theme);
  }
  const keyboard = [];
  const controls = Object.entries(icons).flatMap(([name, values]) => Object.keys(values).map(value => ({
    screen: name.startsWith('rack-') ? 'racks' : name,
    group: name === 'rack-overview' ? 'overview' : name === 'rack-details' ? 'details' : undefined,
    value
  })));
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height: width === 390 ? 844 : 950
    });
    for (const item of controls.filter(item => !screen || item.screen === screen)) for (const key of ['Enter', 'Space']) {
      await selectScreen({
        ...item,
        value: item.group === 'details' ? 'view' : item.group === 'overview' ? 'capacity' : item.screen === 'audit' ? 'activity' : 'overview'
      }, theme);
      const selector = item.group === 'overview' ? '[data-action="v13-overview-tab"][data-tab="' + item.value + '"]' : item.group === 'details' ? '[data-action="select-rack-tab"][data-tab="' + item.value + '"]' : {
        devices: '[data-action="select-device-section"][data-tab="',
        ipam: '[data-action="select-ipam-section"][data-view="',
        racks: '[data-action="select-rack-section"][data-section-tab="',
        users: '[data-action="select-users-section"][data-tab="',
        audit: '[data-action="audit-section"][data-tab="'
      }[item.screen] + item.value + '"]';
      const button = page.locator(selector).first();
      const scroll = await page.evaluate(() => ({
        x: scrollX,
        y: scrollY
      }));
      await button.focus();
      const focused = await button.evaluate(button => {
        const b = button.getBoundingClientRect(),
          s = button.parentElement.getBoundingClientRect();
        return {
          label: button.textContent.trim(),
          focused: document.activeElement === button,
          visible: b.left >= s.left - 1 && b.right <= s.right + 1,
          x: scrollX,
          y: scrollY
        };
      });
      assert.equal(focused.focused, true);
      assert.equal(focused.visible, true, 'Complete focused label: ' + JSON.stringify(item));
      assert.equal(focused.x, scroll.x);
      assert.equal(focused.y, scroll.y);
      const response = item.group ? page.waitForResponse(r => r.url().endsWith('/api/inventory/state') && r.request().method() === 'GET') : null;
      await page.keyboard.press(key);
      if (response) await response;
      await page.waitForFunction(({
        screen,
        group,
        value
      }) => ({
        devices: activeDeviceDetailsTab,
        ipam: activeIpamTab,
        users: activeUsersTab,
        audit: activeAuditTab,
        racks: group === 'overview' ? v13RackOverviewTab : group === 'details' ? activeRackTab : v13RackSection
      })[screen] === value, item);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      keyboard.push({
        ...item,
        width,
        theme,
        key,
        ...focused
      });
    }
    console.log('Navigation keyboard checked', width, theme);
  }
  // Existing button semantics still provide ordinary forward and backward keyboard focus.
  if (!screen || screen === 'devices') {
    await selectScreen({
      screen: 'devices',
      value: 'overview'
    }, 'light');
    await page.locator('.device-tabs > button').first().focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.tab), 'inventory');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.tab), 'overview');
  }
  // Audit export must retain the exact permission-filtered records provided by the server.
  if (!screen || screen === 'audit') {
    await selectScreen({
      screen: 'audit',
      value: 'activity'
    }, 'light');
    const history = await page.evaluate(() => JSON.parse(JSON.stringify(auditHistory)));
    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-action="export-audit"]').click();
    const download = await downloadPromise;
    assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(), 'utf8')).events, history);
  }
  const enlarged = [],
    empty = [];
  {
    const textStyle = await page.addStyleTag({
      content: '#main-content :is(.subnav,.tabs,.ipam-tabs,.racks-tabs,.rack-subtabs,.audit-tabs) > button {font-size:18px;}'
    });
    for (const width of [1024, 390]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({
        width,
        height: width === 390 ? 844 : 768
      });
      for (const item of [{
        screen: 'dashboard',
        value: 'overview'
      }, {
        screen: 'devices',
        value: 'overview'
      }, {
        screen: 'ipam',
        value: 'manage'
      }, {
        screen: 'racks',
        group: 'overview',
        value: 'locations'
      }, {
        screen: 'racks',
        group: 'details',
        value: 'settings'
      }, {
        screen: 'users',
        value: 'list'
      }, {
        screen: 'audit',
        value: 'coverage'
      }, {
        screen: 'settings',
        value: 'email'
      }, {
        screen: 'account',
        value: 'security'
      }].filter(item => !screen || item.screen === screen)) {
        await selectScreen(item, theme);
        const layout = await measure(item);
        assert.equal(layout.entrance, 16);
        assert.equal(layout.overflow, false);
        const labels = await page.locator('#main-content .section-tab-control').evaluateAll(buttons => {
          const visible = buttons.filter(b => b.getBoundingClientRect().height > 0),
            selected = visible.map(b => [b.getAttribute('aria-selected'), b.getAttribute('aria-pressed')]);
          const positions = visible.map(b => {
            b.focus({
              preventScroll: true
            });
            const r = b.getBoundingClientRect(),
              s = b.parentElement.getBoundingClientRect();
            return {
              label: b.textContent.trim(),
              visible: r.left >= s.left - 1 && r.right <= s.right + 1,
              nowrap: getComputedStyle(b).whiteSpace === 'nowrap'
            };
          });
          return {
            positions,
            selectionUnchanged: JSON.stringify(selected) === JSON.stringify(visible.map(b => [b.getAttribute('aria-selected'), b.getAttribute('aria-pressed')]))
          };
        });
        assert.equal(labels.selectionUnchanged, true);
        assert.ok(labels.positions.every(p => p.visible && p.nowrap));
        enlarged.push({
          width,
          theme,
          ...item,
          labels
        });
      }
    }
    await textStyle.evaluate(el => el.remove());
    const saved = await page.evaluate(() => JSON.stringify({
      state: appState,
      history: auditHistory
    }));
    await page.evaluate(() => {
      appState.devices = [];
      appState.racks = [];
      appState.rackAccessories = [];
      appState.subnets = [];
      appState.vlans = [];
      appState.ipAllocations = {};
      auditHistory = [];
    });
    for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({
        width,
        height: width === 390 ? 844 : 950
      });
      for (const item of [{
        screen: 'dashboard',
        value: 'overview'
      }, {
        screen: 'devices',
        value: 'inventory'
      }, {
        screen: 'ipam',
        value: 'overview'
      }, {
        screen: 'racks',
        value: 'overview'
      }, {
        screen: 'audit',
        value: 'activity'
      }].filter(item => !screen || item.screen === screen)) {
        await selectScreen(item, theme);
        const layout = await measure(item);
        assert.equal(layout.entrance, 16);
        assert.equal(layout.overflow, false);
        empty.push({
          width,
          theme,
          ...layout
        });
      }
    }
    await page.evaluate(saved => {
      const data = JSON.parse(saved);
      appState = data.state;
      auditHistory = data.history;
      renderContent();
    }, saved);
  }
  const final = await page.evaluate(async () => await (await fetch('/api/inventory/state')).json());
  assert.deepEqual(final, initial);
  assert.deepEqual(errors, []);
  console.log('Interface consistency passed:', results.length, 'layouts,', keyboard.length, 'keyboard activations,', enlarged.length, 'enlarged-label states and', empty.length, 'empty-inventory states');
};


module.exports.verifySectionNavigation=verifySectionNavigation;

"use strict";

"use strict";

async function verifySharedSectionNavigation(session) {for(const screen of ['settings','ipam','users','account'])await verifySectionNavigation({...session,out:session.tmp,screen});}

"use strict";

"use strict";

async function verifySidebarReachability(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address,
    python: py,
    mfaCode,
    state,
    persisted
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    output = tmp,
    folder = tmp,
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const fixture = Object.fromEntries((await state(page)).devices.map(d => [d.name, d.id]));
  const current = await (await context.request.get(address + '/api/session')).json(),
    headers = {
      Origin: address,
      'X-CSRF-Token': current.csrf_token
    };
  const read = async route => {
    const r = await context.request.get(address + route);
    assert.equal(r.status(), 200, await r.text());
    return r.json();
  };
  const post = async (route, data) => {
    const r = await context.request.post(address + route, {
      headers,
      data
    });
    assert.equal(r.status(), 200, await r.text());
    return r.json();
  };
  async function login(ctx, username, password) {
    const response = await ctx.request.post(address + '/api/login', {
      headers: {
        Origin: address
      },
      data: {
        username,
        password,
        mfa_code: mfaCode(credentials.secret)
      }
    });
    assert.equal(response.status(), 200, await response.text());
    return (await ctx.request.get(address + '/api/session')).json();
  }
  async function waitForNavigation(p) {
    await p.locator('#app[aria-busy="false"] #sidebar:not([data-session-permissions-pending]):not([data-inventory-permissions-pending])').waitFor();
  }
  async function expand(p) {
    await waitForNavigation(p);
    for (const group of ['it', 'staff', 'purchasing']) {
      const button = p.locator('#sidebar [data-action="toggle-nav-group"][data-group="' + group + '"]');
      if ((await button.isVisible()) && (await button.getAttribute('aria-expanded')) !== 'true') await button.click();
    }
  }
  async function metrics(p) {
    return p.locator('#sidebar').evaluate(sidebar => {
      const bounds = sidebar.getBoundingClientRect(),
        style = getComputedStyle(sidebar);
      const collapse = sidebar.querySelector('[data-action="toggle-sidebar"]').getBoundingClientRect();
      const settings = sidebar.querySelector('#next-settings-nav').getBoundingClientRect();
      return {
        overflow: style.overflowY,
        height: sidebar.clientHeight,
        scrollHeight: sidebar.scrollHeight,
        top: bounds.top,
        bottom: bounds.bottom,
        scrollTop: sidebar.scrollTop,
        collapseTop: collapse.top,
        collapseBottom: collapse.bottom,
        settingsTop: settings.top,
        settingsBottom: settings.bottom,
        windowY: scrollY,
        viewportHeight: innerHeight,
        position: style.position
      };
    });
  }
  async function checkLayout(name, p = page) {
    if (!output) return;
  }
  async function checkScroll(p, requireOverflow = true, requireSettings = true) {
    await waitForNavigation(p);
    const sidebar = p.locator('#sidebar');
    if (requireSettings) await sidebar.locator('#next-settings-nav').waitFor();
    await sidebar.evaluate(e => e.scrollTop = 0);
    const before = await metrics(p);
    assert.equal(before.overflow, 'auto', JSON.stringify(before));
    assert.equal(before.position, 'sticky');
    assert.ok(before.bottom <= before.viewportHeight + 1, JSON.stringify(before));
    if (!requireOverflow && before.scrollHeight <= before.height) return;
    assert.ok(before.scrollHeight > before.height, JSON.stringify(before));
    await p.mouse.move(80, Math.min(350, before.viewportHeight - 30));
    await p.mouse.wheel(0, 2000);
    await p.waitForFunction(() => document.getElementById('sidebar').scrollTop > 0);
    const after = await metrics(p);
    assert.equal(after.windowY, before.windowY, 'Sidebar wheel must not move the main page');
    assert.ok(after.collapseTop >= after.top - 1 && after.collapseBottom <= after.bottom + 1, JSON.stringify(after));
    if (requireSettings) assert.ok(after.settingsTop >= after.top - 1 && after.settingsBottom <= after.bottom + 1, JSON.stringify(after));
    const collapse = sidebar.locator('[data-action="toggle-sidebar"]');
    // Each theme/route must test a fresh focus transition, not refocus the same element.
    await collapse.evaluate(e => e.blur());
    await sidebar.evaluate(e => e.scrollTop = 0);
    await collapse.focus();
    assert.equal(await collapse.evaluate(e => document.activeElement === e), true);
    const keyboard = await metrics(p);
    assert.ok(keyboard.collapseBottom <= keyboard.bottom + 1 && keyboard.collapseTop >= keyboard.top - 1, JSON.stringify(keyboard));
    console.log('Sidebar reachability', JSON.stringify({
      before,
      after,
      keyboard
    }));
  }
  async function openInventory() {
    await page.locator('#sidebar [data-tab="devices"]').click();
    await page.getByRole('tab', {
      name: 'Device Inventory',
      exact: true
    }).click();
    await page.locator('[data-action="view-device"][data-id="' + fixture['Reception-PC'] + '"]').first().waitFor();
    await expand(page);
  }
  // The two reported routes, with identical short desktop viewport and expanded groups.
  for (const [route, label] of [['it-assets', 'it-assets-overview'], ['devices', 'device-inventory']]) {
    if (route === 'devices') await openInventory();
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => caffootSetTheme(theme), theme);
      await checkScroll(page);
      await checkLayout('sidebar-' + label + '-' + theme);
    }
  }
  // Check only shared sidebar reachability, not unrelated page workflows.
  for (const tab of ['dashboard', 'ipam', 'racks', 'staff', 'departments', 'users', 'purchasing', 'suppliers', 'audit', 'settings', 'service-desk', 'equipment']) {
    await waitForNavigation(page);
    const nav = page.locator('#sidebar [data-tab="' + tab + '"]');
    if (!(await nav.isVisible())) continue;
    await nav.click();
    await page.locator('#sidebar [data-tab="' + tab + '"][aria-current="page"]').waitFor();
    await waitForNavigation(page);
    await expand(page);
    console.log('Checking sidebar on route:', tab);
    await checkScroll(page);
  }
  const toggle = page.locator('#sidebar [data-action="toggle-sidebar"]');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await checkScroll(page);
  // A restricted Devices reader must retain only their permitted navigation.
  const restricted = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: {
      width: 1440,
      height: 600
    }
  });
  await login(restricted, 'batch2-reader', 'Fictional-Reader-Password-2026!');
  const reader = await restricted.newPage();
  reader.on('pageerror', error => errors.push(error.message));
  await reader.goto(address + '/inventory#devices');
  await waitForNavigation(reader);
  assert.equal(await reader.locator('#sidebar [data-tab="devices"]').isVisible(), true);
  for (const tab of ['it-assets', 'suppliers', 'users', 'settings', 'staff', 'departments']) {
    assert.equal(await reader.locator('#sidebar [data-tab="' + tab + '"]').isVisible(), false, tab);
  }
  await checkScroll(reader, false, false);
  await restricted.close();
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.evaluate(() => caffootSetTheme('light'));
  assert.deepEqual(errors, []);
}

async function measurePresentation(page){return page.evaluate(()=>{
 const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
 const visible=e=>e&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden';
 const samples={};
 for(const selector of ['body','.header h1','.crumb','.card','.card h3','.card p','.device-toolbar','.device-toolbar h2','.device-filter select','.device-table th','.device-table td','.device-empty strong','.device-review-panel','.device-review-panel h3','.device-review-field label','.device-review-field input','.device-review-field select','.app-modal-close','.personal-card','.personal-card h3','.audit-overview-note','.audit-warn','.intelligence-metric','.catalog-record','.catalog-record strong','.ipam-stat','.rack-directory-item','.users-live .card','.context']){
  const e=[...document.querySelectorAll(selector)].find(visible);if(!e)continue;const s=getComputedStyle(e);
  let background='';for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p).backgroundColor;if(c!=='rgba(0, 0, 0, 0)'&&c!=='transparent'){background=c;break;}}
  samples[selector]={...rect(e),color:s.color,background:s.backgroundColor,effectiveBackground:background,border:s.borderColor,font:s.fontSize,lineHeight:s.lineHeight};
 }
 const lowContrast=[];
 const rgb=c=>(c.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
 const luminance=c=>rgb(c).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 for(const e of document.querySelectorAll('body *')){
  if(!visible(e)||e.children.length||!e.textContent.trim()||e.closest('script,style,svg'))continue;
  let background=null,skip=false;
  for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.opacity==='0')skip=true;if(s.backgroundImage!=='none'&&!background)skip=true;if(!background&&s.backgroundColor.startsWith('rgb('))background=s.backgroundColor;}
  const s=getComputedStyle(e);if(skip||!background||!s.color.startsWith('rgb('))continue;
  const a=luminance(s.color),b=luminance(background),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const large=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&Number(s.fontWeight)>=700);
  if(ratio<(large?3:4.5))lowContrast.push({text:e.textContent.trim().slice(0,70),class:e.className,color:s.color,background,ratio:Number(ratio.toFixed(2)),large});
 }
 const nav=[...document.querySelectorAll('#sidebar .nav-item')].map(e=>{const s=getComputedStyle(e);return {label:e.dataset.tab,...rect(e),gap:s.gap,padding:s.padding,font:s.fontSize,lineHeight:s.lineHeight,icon:rect(e.querySelector('svg')),background:s.backgroundColor,color:s.color};});
 const tabs=document.querySelector('.section-page-header .device-tabs,.section-page-header .racks-tabs');
 const heading=[...document.querySelectorAll('#main-content h2')].find(visible),metrics=document.querySelector('.intelligence-grid,.racks-grid');
 const spacing=tabs&&heading?{tabs:rect(tabs),heading:rect(heading),metrics:visible(metrics)?rect(metrics):null,gap:heading.getBoundingClientRect().top-tabs.getBoundingClientRect().bottom}:null;
 const allocation=[...document.querySelectorAll('[data-action="tab-ipam"].btn')].find(e=>e.textContent==='View IP Allocations');
 const stats=allocation?.closest('.card').querySelector('.db-legend');
 return {lowContrast,dark:document.documentElement.classList.contains('dark'),overflow:document.documentElement.scrollWidth>innerWidth,samples,nav,spacing,allocation:allocation?{action:rect(allocation),stats:rect(stats),counts:[...stats.querySelectorAll('strong')].map(e=>Number(e.textContent))}:null};
});}

module.exports.measurePresentation=measurePresentation;

"use strict";

async function verifyPageThemeAndOverflow(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  const {
    measurePresentation: measure
  } = require('../settings/navigation.cjs');
  const screens = [['dashboard', 'dashboard'], ['my-account', 'account'], ['settings', 'settings'], ['devices-overview', 'devices', 'overview'], ['device-inventory', 'devices', 'inventory'], ['device-editor', 'devices', 'overview', 'editor'], ['device-management', 'devices', 'manufacturers'], ['ipam', 'ipam'], ['racks', 'racks'], ['users', 'users'], ['audit', 'audit']];
  const baseline = false;
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
await page.evaluate(theme=>caffootSetTheme(theme),theme);

    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await page.evaluate(theme => caffootSetTheme(theme), theme);
    let navigationReference;
for (const [name, tab, section, modal] of screens) {
      await page.evaluate(({
        tab,
        section,
        modal
      }) => {
        closeModal(true);
        switchTab(tab);
        if (tab === 'devices') {
          activeDeviceDetailsTab = section;
          renderContent();
        }
        if (tab === 'racks') {
          v13RackSection = 'overview';
          renderContent();
        }
        if (modal === 'editor') openDeviceModal();
      }, {
        tab,
        section,
        modal
      });
      if (modal) await page.locator('#device-editor-form').waitFor();
      const values = await measure(page);
const navigationMetrics=values.nav.map(({label,x,y,width,height,gap,padding,font,lineHeight,icon})=>({label,x,y,width,height,gap,padding,font,lineHeight,icon}));
if(navigationReference)assert.deepEqual(navigationMetrics,navigationReference,name+' shared sidebar geometry');else navigationReference=navigationMetrics;

      {
        assert.equal(values.dark, theme === 'dark', name + ' theme');
        assert.equal(values.overflow, false, name + ' page overflow');
      }
      if (name === 'my-account') assert.ok(await page.locator('.appearance-buttons').evaluate(e => getComputedStyle(e.querySelector('[aria-pressed="true"]')).backgroundColor !== getComputedStyle(e.querySelector('[aria-pressed="false"]')).backgroundColor), 'Selected appearance preference remains visibly distinct');
    }
  }
  assert.deepEqual(errors, []);
}

"use strict";

async function verifySidebarStates(session) {
let width,theme;

  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  async function checkLayout(name, modal = false) {
    await page.waitForTimeout(50);
    const values = await measure(page);
    assert.equal(values.overflow, false, name + ' page overflow');
    assert.equal(values.dark, theme === 'dark', name + ' theme');
    const inline = page.locator('#main-content .modal[role="dialog"]:visible').first();
    const inlineVisible = await inline.count();
    modal = modal || !!inlineVisible;
    if (modal) {
      const r = await (inlineVisible ? inline : page.locator('#modal-content')).evaluate(e => {
        if (getComputedStyle(e).display === 'contents') e = e.firstElementChild;
        const r = e.getBoundingClientRect();
        return {
          y: r.y,
          bottom: r.bottom
        };
      });
      assert.ok(r.y >= -1 && r.bottom <= page.viewportSize().height + 1, name + ' dialog within viewport');
    }
  }
  const {
    measurePresentation: measure
  } = require('../settings/navigation.cjs');
   async function navigation(){
  await go('dashboard');
  for(const collapsed of [false,true]){
   if(await page.locator('#sidebar').evaluate(e=>e.classList.contains('collapsed'))!==collapsed)
    await page.locator('[data-action="toggle-sidebar"]').click();
   let navigationGeometry,hoverReference,selectedReference;
   for(const tab of ['dashboard','devices','ipam','racks','audit','users','account','settings']){
    await go(tab);
    const other=page.locator('#sidebar .nav-item:not(.current)').first();await other.hover();
    const colours=async locator=>locator.evaluate(e=>({background:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color,icon:getComputedStyle(e.querySelector('svg')).color}));
    const hover=await colours(other);
    if(!hoverReference)hoverReference=hover;
    assert.deepEqual(hover,hoverReference,tab+' shared hover treatment');
    const selected=page.locator('#sidebar .nav-item.current');
    let selectedColours=null;
    if(tab==='account')assert.equal(await selected.count(),0,'Account remains a header destination');
    else{
     assert.equal(await selected.getAttribute('data-tab'),tab,'Selected menu follows destination');
     selectedColours=await colours(selected);
     if(!selectedReference)selectedReference=selectedColours;
     assert.deepEqual(selectedColours,selectedReference,tab+' shared selected treatment');
    }
    const values=await measure(page);
    const geometry=values.nav.map(({label,x,y,width,height,gap,padding,font,lineHeight,icon})=>({label,x,y,width,height,gap,padding,font,lineHeight,icon}));
    if(!navigationGeometry)navigationGeometry=geometry;
    assert.deepEqual(geometry,navigationGeometry,tab+' shared '+(collapsed?'collapsed':'expanded')+' geometry');
    results.push({screen:'sidebar-'+(collapsed?'collapsed':'expanded')+'-'+tab,width,theme,hover,selectedColours,...values});
   }
  }
  await page.locator('[data-action="toggle-sidebar"]').click();
  await page.locator('#sidebar [data-tab="dashboard"]').click();await page.waitForFunction(()=>currentTab==='dashboard');
 }

  for (width of [1440, 390]) for (theme of ['light', 'dark']) {
await page.evaluate(theme=>caffootSetTheme(theme),theme);

    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await navigation();
  }
  assert.deepEqual(errors, []);
}

"use strict";

async function verifySectionTabStates(session) {
let width,theme;

  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  async function checkLayout(name, modal = false) {
    await page.waitForTimeout(50);
    const values = await measure(page);
    assert.equal(values.overflow, false, name + ' page overflow');
    assert.equal(values.dark, theme === 'dark', name + ' theme');
    const inline = page.locator('#main-content .modal[role="dialog"]:visible').first();
    const inlineVisible = await inline.count();
    modal = modal || !!inlineVisible;
    if (modal) {
      const r = await (inlineVisible ? inline : page.locator('#modal-content')).evaluate(e => {
        if (getComputedStyle(e).display === 'contents') e = e.firstElementChild;
        const r = e.getBoundingClientRect();
        return {
          y: r.y,
          bottom: r.bottom
        };
      });
      assert.ok(r.y >= -1 && r.bottom <= page.viewportSize().height + 1, name + ' dialog within viewport');
    }
  }
  const {
    measurePresentation: measure
  } = require('../settings/navigation.cjs');
  for (width of [1440, 390]) for (theme of ['light', 'dark']) {
await page.evaluate(theme=>caffootSetTheme(theme),theme);

    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    for (const [tab, selector, values] of [['account', '.account-screen .subnav [data-tab="VALUE"]', ['security', 'help', 'about']], ['settings', '.settings-screen .subnav [data-tab="VALUE"]', ['email', 'maintenance']], ['ipam', '.ipam-tab[data-view="VALUE"]', ['addresses', 'manage']], ['audit', '.audit-tab[data-tab="VALUE"]', ['assets', 'coverage']], ['users', '.section-page-header .tabs [data-tab="VALUE"]', ['list', 'add']]]) {
      await go(tab);
      for (const value of values) {
        await page.locator(selector.replace('VALUE', value)).click();
        await checkLayout(tab + '-' + value);
      }
    }
    await go('audit');
    await page.locator('.audit-tab[data-tab="coverage"]').click();
    assert.equal(await page.locator('.audit-warn').textContent(), 'Your security matters. Audit records track changes without storing passwords, authentication codes or other sensitive credentials.');
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifySharedNavigation,{profile:'empty'});},
async()=>{await run(verifyValidationFeedback,{profile:'placement'});},
async()=>{await run(verifySharedSectionNavigation,{});},
async()=>{await run(verifySidebarReachability,{profile:'milestone'});},
async()=>{await run(verifyPageThemeAndOverflow);},
async()=>{await run(verifySidebarStates);},
async()=>{await run(verifySectionTabStates);},
async()=>{await run(verifySupplementaryNavigationStates);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});

module.exports.runNative=async function(){
await run(verifyValidationFeedback,{profile:'placement'});
};

async function verifySupplementaryNavigationStates({page,context,tmp}) {
 const assert=require('node:assert/strict');
 const {openStaffAccount}=require('../fixtures/staff-account.cjs');
 const {address}=require('../fixtures/browser-session.cjs');
 for(const width of [1440,390])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:width===1440?950:844});
  await page.evaluate(theme=>{closeModal(true);caffootSetTheme(theme);switchTab('devices');openDeviceDetailView(appState.devices[0].id);},theme);
  const checkLayout=async(name,modal=false)=>{
   const values=await measurePresentation(page);
   assert.equal(values.overflow,false,name+' page overflow');
   assert.equal(values.dark,theme==='dark',name+' theme');
   const inline=page.locator('#main-content .modal[role="dialog"]:visible').first();
   const inlineVisible=await inline.count();
   if(modal||inlineVisible){
    const bounds=await(inlineVisible?inline:page.locator('#modal-content')).evaluate(element=>{
     if(getComputedStyle(element).display==='contents')element=element.firstElementChild;
     const rect=element.getBoundingClientRect();return{y:rect.y,bottom:rect.bottom};
    });
    assert.ok(bounds.y>=-1&&bounds.bottom<=page.viewportSize().height+1,name+' dialog within viewport');
   }
  };
  for(const tab of ['hardware','network','software','location','virtual-machines']){
   await page.locator('#device-details-tab-'+tab).click();await checkLayout('device-details-'+tab,true);
  }
  await page.evaluate(()=>{closeModal(true);switchTab('audit');auditHistory=[{at:'2026-11-05T12:00:00Z',actor:'owner',outcome:'Succeeded',reason:'Fictional device renamed',changes:[{kind:'Device',action:'Updated',label:'Hypervisor-01',fields:['name'],before:{name:'Previous Hypervisor'},after:{name:'Hypervisor-01'}}],omitted:0}];activeAuditTab='activity';renderContent();});
  await page.locator('[data-action="audit-view-detail"]').first().click();await checkLayout('audit-event-detail');
  await page.locator('[data-action="audit-close-detail"]').click();
  await openStaffAccount(page,(await(await page.request.get(address+'/api/session')).json()).username);
  await checkLayout('user-workspace');await page.locator('[data-action="users-close-editor"]').first().click();
 }
}
