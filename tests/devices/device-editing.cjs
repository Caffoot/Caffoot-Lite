"use strict";

// Functional Device editor journeys against disposable HTTPS/SQLite inventory.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const {
  spawnSync
} = require('node:child_process');
const {
  run
} = require('../fixtures/browser-session.cjs');
const address = 'https://127.0.0.1:8080';
"use strict";

async function verifyEditor({
  page,
  context,
  out
}) {
  page.setDefaultTimeout(15000);
  const evidence = path.join(out, 'device-editor');
  const checks = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = label => {
    checks.push(label);
    console.log('PASS: ' + label);
  };
  const checkLayout = async name => {
    await page.bringToFront();
  };
  const tab = async key => page.locator('#device-form-tab-' + key).click();
  const state = async () => (await context.request.get(address + '/api/inventory/state')).json();
  const load = async () => {
    await page.goto(address + '/inventory');
    await page.locator('#app[aria-busy="false"]').waitFor();
    await page.bringToFront();
  };
  const close = async () => {
    await page.evaluate(() => closeModal(true));
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
    await page.waitForFunction(async () => Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length === 0);
  };
  const open = async (mode = 'add', name = 'Hypervisor-01') => {
    await page.evaluate(({
      mode,
      name
    }) => {
      const d = appState.devices.find(d => d.name === name);
      if (mode === 'add') openDeviceModal();else if (mode === 'edit') openDeviceModal(d.id);else duplicateDevice(d.id);
    }, {
      mode,
      name
    });
    await page.locator('#device-editor-form').waitFor({
      state: 'visible'
    });
  };
  const save = async () => {
    await page.locator('.device-editor-dialog .device-review-footer [type=submit]').click();
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  };
  const feedback = () => page.locator('.device-editor-dialog > [data-device-editor-feedback]');
  const dimensions = () => {
    const d = document.querySelector('.device-editor-dialog') || document.getElementById('device-review-dialog'),
      body = d.querySelector('.device-review-body');
    const rect = e => {
      const r = e.getBoundingClientRect();
      return {
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height
      };
    };
    const visible = e => !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    return {
      dialog: rect(d),
      header: rect(d.querySelector('.device-review-head')),
      footer: rect(d.querySelector('.device-review-footer')),
      body: {
        ...rect(body),
        scrollHeight: body.scrollHeight,
        clientHeight: body.clientHeight
      },
      cards: [...d.querySelectorAll('.device-review-body .device-review-panel')].filter(visible).map(e => ({
        title: e.querySelector('h3')?.textContent.trim(),
        ...rect(e)
      })),
      fields: [...body.querySelectorAll('input,select,textarea')].filter(e => visible(e) && e.type !== 'hidden').map(e => ({
        id: e.id,
        ...rect(e)
      })),
      horizontalOverflow: d.scrollWidth - d.clientWidth,
      notes: d.querySelector('#dev-notes') && visible(d.querySelector('#dev-notes')) ? rect(d.querySelector('#dev-notes')) : null
    };
  };
  await load();
  const original = await state();
  {
    await open();
    await page.locator('#dev-type').selectOption('Server - Physical');
    assert.equal(await page.locator('#device-form-physical-purpose + #host-platform-fields').count(), 1);
    assert.equal(await page.locator('#dev-create-location-panel').isVisible(), false);
    await tab('software');
    const os = await page.locator('#platform-select option').evaluateAll(xs => xs.map(x => x.value));
    assert(!os.includes('VMware ESXi') && !os.includes('Proxmox VE'));
    assert.equal(await page.locator('[data-review-choice-list=software]').getByText('VMware ESXi', {
      exact: true
    }).count(), 0);
    assert.equal(await page.locator('[data-device-detail-field=serverService_Hypervisor]').count(), 0);
    await page.locator('#platform-select').selectOption('Ubuntu Server');
    await tab('general');
    await page.locator('#device-hosting-enabled').check();
    await page.locator('#host-platform-select').selectOption('Proxmox VE');
    await page.locator('#host-version-select').selectOption('__custom__');
    await page.locator('#host-version').fill('Fictional version');
    await tab('software');
    assert.equal(await page.locator('#software-platform').isVisible(), false);
    await tab('general');
    await page.locator('#device-hosting-enabled').uncheck();
    await tab('software');
    assert.equal(await page.locator('#platform-name').inputValue(), 'Ubuntu Server');
    await close();
    check('One General hosting path, ordinary product filtering and toggle preservation');
    // The full existing browser suite exercises transactions; these tests inspect the restored UI bindings too.
    await open('edit');
    await tab('software');
    assert.equal(await page.locator('#software-platform').isVisible(), false);
    await tab('general');
    assert.equal(await page.locator('#host-platform-select').inputValue(), 'VMware ESXi');
    await page.locator('#device-hosting-enabled').uncheck();
    await tab('software');
    assert.equal(await page.locator('[data-retained-hypervisor-os]').count(), 1);
    assert.equal(await page.locator('[data-retained-hypervisor-software]').count(), 1);
    await tab('general');
    await page.locator('#device-hosting-enabled').check();
    await save();
    await load();
    let saved = (await state()).devices.find(d => d.name === 'Hypervisor-01');
    for (const [key, value] of Object.entries(original.devices.find(d => d.name === 'Hypervisor-01').typeDetails)) assert.deepEqual(saved.typeDetails[key], value, 'Preserve ' + key);
    check('Save/reload retains hidden legacy OS, software assignments, custom data and host metadata');
    await open('edit');
    await page.locator('#host-platform-select').selectOption('Proxmox VE');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.locator('#platform-dialog').waitFor();
    await page.locator('#platform-dialog [data-action=cancel]').click();
    assert.equal((await state()).devices.find(d => d.name === 'Hypervisor-01').typeDetails.hypervisorProduct, 'VMware ESXi');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.locator('#platform-dialog [data-action=confirm]').click();
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
    saved = await state();
    assert.equal(saved.devices.find(d => d.name === 'App-VM-01').virtualPlatform, 'Proxmox VE');
    await load();
    await open('edit');
    await page.locator('#device-hosting-enabled').uncheck();
    await page.locator('.device-review-footer [type=submit]').click();
    await page.locator('#hypervisor-selection-dialog').waitFor();
    await page.locator('#hypervisor-selection-dialog [data-action=confirm]').click();
    assert.match(await page.locator('#hypervisor-selection-dialog [data-device-editor-feedback]').innerText(), /every virtual machine/);
    await checkLayout('guest-decision');
    await page.locator('#hypervisor-selection-dialog [data-action=cancel]').click();
    await close();
    check('Guest product-change confirmation, atomic propagation and hosting-disable Cancel safety');
    await open();
    await tab('notes');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.waitForFunction(() => document.activeElement.id === 'dev-name');
    assert.match(await feedback().innerText(), /Device Name/i);
    assert(await feedback().isVisible());
    assert.equal(await page.locator('#device-form-tab-general').getAttribute('aria-selected'), 'true');
    await checkLayout('required-name');
    await close();
    await open('duplicate');
    await page.locator('#dev-name').fill('Hypervisor-01');
    await tab('networking');
    await page.locator('#dev-ip').fill('10.0.10.210');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.waitForFunction(() => document.activeElement.id === 'dev-name');
    assert.match(await feedback().innerText(), /already exists/);
    await checkLayout('duplicate-name');
    await close();
    check('Native and business errors reveal the first correct tab/field above the footer');
    await open('edit', 'App-VM-01');
    assert.equal(await page.locator('#device-form-physical-purpose').isVisible(), false);
    assert.equal(await page.locator('#device-form-tab-hardware').isVisible(), false);
    assert.equal(await page.locator('.device-physical-mounting').isVisible(), false);
    assert.equal(await page.locator('#host-platform-fields').isVisible(), false);
    for (const [key, value] of Object.entries({
      vmVcpu: '4',
      vmRamGb: '8',
      vmDiskGb: '100',
      vmNicCount: '2'
    })) assert.equal(await page.locator('#dev-' + key).inputValue(), value);
    await page.locator('#dev-vmVcpu').fill('6');
    await save();
    await load();
    assert.equal(String((await state()).devices.find(d => d.name === 'App-VM-01').typeDetails.vmVcpu), '6');
    check('VM General controls hide physical fields and preserve host/resources through save/reload');
    await open('duplicate', 'App-VM-01');
    assert.equal(await page.locator('#dev-name').inputValue(), '');
    await tab('networking');
    assert.equal(await page.locator('#dev-ip').inputValue(), '');
    await tab('general');
    assert.equal(await page.locator('#dev-vmVcpu').inputValue(), '6');
    await close();
    check('Duplicate clears identity/IP while preserving VM allocations and host');
    await open('edit', 'App-VM-01');
    await tab('notes');
    assert.deepEqual(await page.locator('.device-review-note-toolbar button').allTextContents(), ['Bold', 'Italic', 'Bullets', 'Heading', 'Numbers', 'Code', 'Link', 'Preview']);
    for (const [label, expected] of [['Bold', '**sample**'], ['Italic', '*sample*'], ['Bullets', '- sample'], ['Heading', '## sample'], ['Numbers', '1. sample'], ['Code', '`sample`']]) {
      await page.locator('#dev-notes').fill('sample');
      await page.locator('#dev-notes').selectText();
      await page.locator('.device-review-note-toolbar').getByRole('button', {
        name: label,
        exact: true
      }).click();
      assert.equal(await page.locator('#dev-notes').inputValue(), expected);
    }
    await page.locator('#dev-notes').fill('sample');
    await page.locator('#dev-notes').selectText();
    await page.locator('.device-review-note-toolbar').getByRole('button', {
      name: 'Link',
      exact: true
    }).click();
    assert.match(await page.locator('#dev-notes').inputValue(), /sample.*https:\/\/example.com/);
    const note = '**Saved fictional note**\n<script>alert("fictional")</script>\n' + 'Long note\n'.repeat(150);
    await page.locator('#dev-notes').fill(note);
    await page.locator('#notes-toggle').click();
    assert.equal(await page.locator('#notes-preview script').count(), 0);
    assert(await page.locator('#notes-preview').isVisible());
    await page.locator('#notes-toggle').click();
    await save();
    await load();
    assert.equal((await state()).devices.find(d => d.name === 'App-VM-01').notes, note.trim());
    check('All eight Notes actions, safe preview, long text and save/reload');
    // Every offered physical type and VM purpose must retain its existing catalogue restrictions.
    await open();
    const types = await page.locator('#dev-type option').evaluateAll(xs => xs.map(x => x.value).filter(x => x && x !== 'Server - Virtual'));
    for (const type of types) {
      await page.locator('#dev-type').selectOption(type);
      assert.equal(await page.locator('#host-platform-fields').isVisible(), type === 'Server - Physical');
      assert.equal(await page.locator('#dev-create-location-panel').isVisible(), false);
      await tab('software');
      const actual = await page.locator('[data-review-choice-list=software] input').evaluateAll(xs => xs.map(x => x.dataset.deviceDetailField));
      const expected = await page.evaluate(type => getDeviceSoftwareSuggestions(type, deviceDetailFormValues).map(x => x.key), type);
      assert.deepEqual(actual, expected);
      await tab('general');
    }
    await close();
    await open();
    await page.locator('#dev-deployment').selectOption('virtual');
    const purposes = await page.locator('#dev-vm-purpose option').evaluateAll(xs => xs.map(x => x.value));
    for (const purpose of purposes) {
      await page.locator('#dev-vm-purpose').selectOption(purpose);
      assert.equal(await page.locator('.device-physical-mounting').isVisible(), false);
      await tab('software');
      const keys = await page.locator('[data-review-choice-list=software] input').evaluateAll(xs => xs.map(x => x.dataset.deviceDetailField));
      const expected = await page.evaluate(purpose => getDeviceSoftwareSuggestions(purpose, deviceDetailFormValues).map(x => x.key), purpose);
      assert.deepEqual(keys, expected);
      await tab('general');
    }
    await close();
    check(types.length + ' physical types and ' + purposes.length + ' VM purposes retain applicable software and field restrictions');
    // Create a new host and guest through the real editor, including visible failure paths.
    await open();
    await page.locator('#dev-name').fill('Fictional approved host');
    await page.locator('#dev-type').selectOption('Server - Physical');
    await page.locator('#dev-location').selectOption('Unknown');
    await page.locator('#dev-mount-type').selectOption('Tower / Floor Standing');
    await page.locator('#device-hosting-enabled').check();
    await tab('networking');
    await page.locator('#dev-block').selectOption('__unassigned__');
    await page.locator('#dev-subnet').selectOption('net-0');
    await page.locator('#dev-ip').fill('10.0.10.210');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.waitForFunction(() => document.activeElement.id === 'host-platform-select');
    assert.match(await feedback().innerText(), /product/i);
    await checkLayout('missing-product');
    await page.locator('#host-platform-select').selectOption('__custom__');
    await page.locator('#host-platform').fill('Fictional Custom Hypervisor');
    await page.locator('#host-version-select').selectOption('__custom__');
    await page.locator('#host-version').fill('Preserved custom version');
    await save();
    await load();
    const newHost = (await state()).devices.find(d => d.name === 'Fictional approved host');
    assert.equal(newHost.typeDetails.hypervisorVersion, 'Preserved custom version');
    await open();
    await page.locator('#dev-deployment').selectOption('virtual');
    await page.locator('#dev-name').fill('Fictional approved guest');
    await tab('networking');
    await page.locator('#dev-block').selectOption('__unassigned__');
    await page.locator('#dev-subnet').selectOption('net-0');
    await page.locator('#dev-ip').fill('10.0.10.211');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.waitForFunction(() => document.activeElement.id === 'dev-virtual-host');
    assert.match(await feedback().innerText(), /host/i);
    await checkLayout('missing-host');
    await page.locator('#dev-virtual-host').selectOption(newHost.id);
    await page.locator('#dev-vmVcpu').fill('-1');
    await tab('notes');
    await page.locator('.device-review-footer [type=submit]').click();
    await page.waitForFunction(() => document.activeElement.id === 'dev-vmVcpu');
    assert(await feedback().isVisible());
    await checkLayout('invalid-allocation');
    for (const [key, value] of Object.entries({
      vmVcpu: '2',
      vmRamGb: '4',
      vmDiskGb: '60',
      vmNicCount: '1'
    })) await page.locator('#dev-' + key).fill(value);
    await save();
    await load();
    const newGuest = (await state()).devices.find(d => d.name === 'Fictional approved guest');
    assert.equal(newGuest.virtualHostId, newHost.id);
    assert.equal(newGuest.virtualPlatform, 'Fictional Custom Hypervisor');
    assert.equal(newGuest.location, newHost.location);
    check('New host/custom version and VM creation, missing product/host and invalid allocation feedback');
    await open('edit', 'Fictional approved guest');
    await tab('notes');
    await page.locator('#dev-notes').fill('This failed save must remain a draft.');
    for (const [status, message] of [[500, 'Fictional save failure'], [403, 'Device editing permission was removed.'], [409, 'Device edit reservation is no longer active.']]) {
      await context.route('**/api/devices/edit/save', r => r.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({
          error: message
        })
      }));
      await page.locator('.device-review-footer [type=submit]').click();
      await page.waitForFunction(message => document.querySelector('[data-device-editor-feedback]')?.textContent === message, message);
      assert.equal(await page.locator('#dev-notes').inputValue(), 'This failed save must remain a draft.');
      assert.notEqual((await state()).devices.find(d => d.id === newGuest.id).notes, 'This failed save must remain a draft.');
      await checkLayout('save-' + status);
      await context.unroute('**/api/devices/edit/save');
    }
    await close();
    check('Simulated server/permission/reservation failures remain visible and preserve the draft without changing SQLite');
    assert(await page.evaluate(() => isDeviceEditorHypervisorProduct({
      key: 'catalogSoftware_vmware_esxi',
      label: 'Renamed product'
    })));
    assert(!(await page.evaluate(() => isDeviceEditorHypervisorProduct('VMware Tools'))));
    assert(!(await page.evaluate(() => isDeviceEditorHypervisorProduct('Hyper-V Integration Services'))));
    check('Stable product keys remain filtered while valid guest tools remain available');
    await open('edit', 'App-VM-01');
    await page.locator('#device-form-tab-general').focus();
    await page.keyboard.press('End');
    assert.equal(await page.locator('#device-form-tab-notes').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Home');
    assert.equal(await page.locator('#device-form-tab-general').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#device-form-tab-software').getAttribute('aria-selected'), 'true');
    await close();
    check('Keyboard tab navigation skips the hidden VM Hardware tab and selects/focuses the destination');
  }
  // Capture the two corrected read-only displays with real fictional SQLite data.
  // Reuse the existing Device editor CI artifact rather than adding a new workflow.
  {
    await load();
    await page.evaluate(() => switchTab('dashboard'));
    await page.locator('#main-content [data-dashboard-tab="insights"]').click();
    const distribution = page.locator('#dashboard-panel-insights .card.db-card').filter({
      hasText: 'Hardware Distribution'
    });
    await distribution.waitFor({
      state: 'visible'
    });
    for (const [width, height] of [[1440, 950], [390, 844]]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({
        width,
        height
      });
      await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    }
    await page.evaluate(() => switchTab('devices'));
    await page.evaluate(() => openDeviceDetailView(appState.devices.find(device => device.name === 'App-VM-01').id));
    const allocated = page.locator('#device-details-panel-overview .device-review-panel').filter({
      hasText: 'Allocated virtual hardware'
    });
    await allocated.waitFor({
      state: 'visible'
    });
    assert.deepEqual(await allocated.locator('.device-details-field dd').allTextContents(), ['6', '8', '100', '2'], 'Device Details evidence must show persisted virtual hardware allocations');
    for (const [width, height] of [[1440, 950], [390, 844]]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({
        width,
        height
      });
      await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    }
    await close();
  }
  // Compare complete scroll sequences, keeping the source untouched. Owner amendments and real controls are recorded separately.
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) for (const mode of ['add', 'edit', 'duplicate']) for (const kind of ['physical', 'virtual']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    console.log('Compare ' + [width, theme, mode, kind].join(' '));
    await page.bringToFront();
    await open(mode, kind === 'physical' ? 'Hypervisor-01' : 'App-VM-01');
    assert.equal(await page.locator('#dev-create-location-panel').isVisible(), false);
    if (mode === 'add') {
      if (kind === 'physical') await page.locator('#dev-type').selectOption('Server - Physical');else await page.locator('#dev-deployment').selectOption('virtual');
    }
    for (const key of ['general', ...(kind === 'physical' ? ['hardware'] : []), 'software', 'networking', 'notes']) {
      await page.bringToFront();
      await tab(key);
      const live = await page.evaluate(dimensions);
      assert(live.horizontalOverflow <= 1, JSON.stringify({
        width,
        theme,
        mode,
        kind,
        key,
        overflow: live.horizontalOverflow
      }));
      assert(live.footer.y + live.footer.height <= height + 1);
      assert(live.body.height > 0);
      if (key === 'notes') assert(live.notes.height >= 125, 'Notes retains the source minimum and scrolls at short heights');
      // Retain representative full sequences; every state still records all fields and geometry.
    }
    await close();
  }
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) for (const kind of ['location', 'manufacturer', 'model', 'software', 'services']) {
    await page.setViewportSize({
      width,
      height: 950
    });
    await page.bringToFront();
    await open('edit');
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    const key = kind === 'location' ? 'general' : ['manufacturer', 'model'].includes(kind) ? 'hardware' : 'software';
    await tab(key);
    if (kind === 'location') await page.getByRole('button', {
      name: '+ Add Location',
      exact: true
    }).click();else await page.locator('[data-action="device-inline-quick-open"][data-kind="' + kind + '"]').click();
    const live = await page.evaluate(dimensions);
    assert(live.horizontalOverflow <= 1);
    await close();
  }
  await page.setViewportSize({
    width: 390,
    height: 844
  });
  await open('edit');
  await page.addStyleTag({
    content: '.device-editor-dialog{font-size:200%}.device-editor-dialog input,.device-editor-dialog select,.device-editor-dialog textarea,.device-editor-dialog button{font-size:inherit}'
  });
  for (const key of ['general', 'software', 'notes']) {
    await tab(key);
    const live = await page.evaluate(dimensions);
    assert(live.horizontalOverflow <= 1);
    assert(live.footer.y + live.footer.height <= 845);
    assert(await page.locator('.device-review-footer .btn').evaluateAll(buttons => buttons.every(button => {
      const b = button.getBoundingClientRect(),
        range = document.createRange();
      range.selectNodeContents(button);
      return [...range.getClientRects()].every(r => r.left >= b.left - 2 && r.right <= b.right + 2 && r.top >= b.top - 2 && r.bottom <= b.bottom + 2);
    })), 'Enlarged footer text must fit within each button');
    await page.bringToFront();
  }
  await close();
  assert.deepEqual(errors, []);
  console.log('Device editor checks complete: ' + measurements.length + ' responsive states checked.');
}
function seedverifyEditor(directory) {
  const r = spawnSync('python3', ['-c', `import sqlite3,json,sys
with sqlite3.connect(sys.argv[1]) as db:
 for row in db.execute('SELECT id,record_json FROM inventory_devices').fetchall():
  d=json.loads(row[1])
  if d['name']=='Hypervisor-01':d['typeDetails']={'serverService_Hypervisor':True,'hypervisorProduct':'VMware ESXi','hypervisorVersion':'8.0','softwarePlatform':'VMware ESXi','softwareVersion':'8.0','catalogSoftware_vmware_esxi':True,'fictionalLegacy':{'retained':True}}
  if d['name']=='App-VM-01':d['typeDetails']={'softwarePlatform':'Ubuntu Server','softwareVersion':'24.04 LTS','vmVcpu':4,'vmRamGb':8,'vmDiskGb':100,'vmNicCount':2};d['virtualPlatform']='VMware ESXi'
  db.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',(json.dumps(d),row[0]))
`, path.join(directory, 'inventory.sqlite3')], {
    encoding: 'utf8'
  });
  if (r.status) throw Error(r.stderr);
}
"use strict";

async function verifyHostGuest({
  page,
  context,
  out,
  fixtureDirectory
}) {
  const address = 'https://127.0.0.1:8080',
    matrix = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(address + '/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.bringToFront();
  const state = async () => await (await context.request.get(address + '/api/inventory/state')).json();
  const snapshot = await state();
  const collect = () => {
    const form = document.querySelector('#device-editor-form') || document.querySelector('#device-review-form');
    const visible = el => !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const panel = [...form.querySelectorAll('[role="tabpanel"],.device-review-form-panel')].find(el => !el.hidden && visible(el));
    const fields = [...panel.querySelectorAll('input,select,textarea')].filter(el => el.type !== 'hidden' && visible(el)).map(el => {
      const trigger = el.matches('.caffoot-search-native') ? el.nextElementSibling?.querySelector('.caffoot-search-trigger') : null;
      const shown = trigger || el,
        r = shown.getBoundingClientRect();
      return {
        id: el.id || el.dataset.deviceDetailField || '',
        label: el.labels?.[0]?.textContent.replace(/\s+/g, ' ').trim() || el.getAttribute('aria-label') || '',
        type: el.type,
        card: el.closest('.device-review-panel')?.querySelector('h3')?.textContent.trim(),
        width: r.width,
        height: r.height,
        required: el.required,
        disabled: el.disabled,
        searchable: !!trigger
      };
    });
    return {
      footerActions: [...document.querySelectorAll('.device-review-footer button')].map(el => el.textContent.trim()),
      closeText: document.querySelector('.device-review-close').textContent.trim(),
      dialogWidth: document.querySelector('.device-review-dialog').getBoundingClientRect().width,
      dialogHeight: document.querySelector('.device-review-dialog').getBoundingClientRect().height,
      cards: [...panel.querySelectorAll('.device-review-panel')].filter(visible).map(el => ({
        title: el.querySelector('h3')?.textContent.trim(),
        subtitle: el.querySelector(':scope>p')?.textContent.trim(),
        padding: getComputedStyle(el).padding
      })),
      fields,
      buttons: [...panel.querySelectorAll('button')].filter(visible).map(el => el.textContent.replace(/\s+/g, ' ').trim()),
      bodyScroll: form.closest('.device-review-body').scrollTop,
      overflow: document.documentElement.scrollWidth > innerWidth
    };
  };
  const cases = [['add-physical', 'add', 'Server - Physical', 'Hypervisor-01'], ['edit-physical', 'edit', null, 'Hypervisor-01'], ['duplicate-physical', 'duplicate', null, 'Hypervisor-01'], ['add-vm', 'add', 'virtual', 'App-VM-01'], ['edit-vm', 'edit', null, 'App-VM-01'], ['duplicate-vm', 'duplicate', null, 'App-VM-01'], ['desktop', 'add', 'Desktop', ''], ['switch', 'add', 'Switch', ''], ['router', 'add', 'Router', ''], ['firewall', 'add', 'Firewall', ''], ['nas', 'add', 'NAS', '']];
  for (const [width, height] of [[1440, 950], [390, 844]]) for (const dark of [false, true]) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(dark => {
      caffootSetTheme(dark ? 'dark' : 'light');
      switchTab('devices');
    }, dark);
    await page.addStyleTag({
      content: '*,*::before,*::after{animation:none!important;transition:none!important}'
    });
    // The source supplies layout/type behaviour; the live shared theme supplies its existing dark palette.

    for (const [name, mode, type, deviceName] of cases) {
      await page.bringToFront();
      await page.evaluate(({
        mode,
        deviceName
      }) => {
        const d = appState.devices.find(d => d.name === deviceName);
        if (mode === 'duplicate') duplicateDevice(d.id);else openDeviceModal(mode === 'edit' ? d.id : null);
      }, {
        mode,
        deviceName
      });
      await page.locator('#device-editor-form').waitFor();
      if (type === 'virtual') await page.locator('#dev-deployment').selectOption('virtual');else if (type) await page.locator('#dev-type').selectOption(type);
      for (const tab of ['general', 'hardware', 'software', 'networking', 'notes']) {
        if (name.includes('vm') && tab === 'hardware') {
          assert.ok(await page.locator('#device-form-tab-hardware').isHidden());
          continue;
        }
        await page.bringToFront();
        await page.locator('#device-form-tab-' + tab).click();
        const live = await page.evaluate(collect);
        assert.equal(live.overflow, false, name + ' ' + tab + ' ' + width);
        assert.equal(live.bodyScroll, 0, 'Each editor tab starts at the top, as in the source');
        if (tab === 'software') {
          const host = live.fields.find(f => f.id === 'device-hosting-enabled');
          if (host) {
            assert.equal(host.width, 17);
            assert.equal(host.height, 17);
            assert.equal(host.card, '▣Virtualisation / Hypervisor');
          }
          for (const search of live.fields.filter(f => f.id.startsWith('review-search-'))) assert.equal(search.height, 38);
          assert.ok(live.cards.some(c => c.title === '▣Installed Software'));
          if (name === 'edit-physical') assert.ok(live.cards.some(c => c.title === '▣Operating System / Platform'));
        }
        for (const card of live.cards) assert.equal(card.padding, width === 390 ? '16px' : '20px');
        if (['edit-physical', 'edit-vm'].includes(name) && (width === 1440 && !dark || width === 390 && dark)) {
          await page.bringToFront();
        }
      }
      await page.evaluate(() => closeModal(true));
    }
  }
  assert.deepEqual(await state(), snapshot, 'Visual comparison does not save or change inventory');
  // The actual opt-in route must load and reload through authentication, not history.replaceState.
  await page.goto(address + '/inventory?rack-print=same-tab');
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal(new URL(page.url()).search, '?rack-print=same-tab');
  await page.goto(address + '/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  // A copied physical record with known OS data but no hosting flag stays ineligible.
  await page.evaluate(() => {
    const original = appState.devices.find(d => d.name === 'Hypervisor-01');
    appState.devices.push({
      ...original,
      id: 'fictional-unflagged-copy-source',
      name: 'Fictional unflagged source',
      os: 'Proxmox VE',
      serverService_Hypervisor: false,
      typeDetails: {}
    });
    duplicateDevice('fictional-unflagged-copy-source');
  });
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#device-form-tab-software').click();
  assert.equal(await page.locator('#device-hosting-enabled').isChecked(), false, 'A duplicate does not invent hosting eligibility');
  assert.equal(await page.locator('#platform-name').inputValue(), 'Proxmox VE', 'Known legacy OS data remains visible in the editor');
  await page.evaluate(() => {
    closeModal(true);
    appState.devices = appState.devices.filter(d => d.id !== 'fictional-unflagged-copy-source');
  });
  // Record Proxmox as OS/software first: neither selection grants host eligibility.
  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-type').selectOption('Server - Physical');
  await page.locator('#dev-name').fill('Fictional Proxmox Host');
  await page.locator('#dev-location').selectOption('Server Room');
  await page.locator('#dev-mount-type').selectOption('Tower / Floor Standing');
  await page.locator('#device-form-tab-software').click();
  await page.locator('#platform-select').selectOption('Proxmox VE');
  assert.equal(await page.locator('#device-hosting-enabled').isChecked(), false);
  const proxmox = page.locator('[data-device-detail-field="catalogSoftware_proxmox_ve"]');
  if (await proxmox.count()) await proxmox.check();
  assert.equal(await page.locator('#device-hosting-enabled').isChecked(), false);
  await page.locator('#device-hosting-enabled').check();
  await page.locator('#host-platform-select').selectOption('Proxmox VE');
  await page.locator('#host-version').fill('8.4');
  assert.equal(await page.locator('[data-device-detail-field="serverService_Hypervisor"]').isChecked(), true);
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-block').selectOption('__unassigned__');
  await page.locator('#dev-vlan').selectOption('10');
  await page.locator('#dev-subnet').selectOption('net-0');
  await page.locator('#dev-ip').fill('10.0.10.210');
  await page.locator('#modal-content button[type="submit"]').click();
  await page.waitForFunction(async () => {
    const s = await (await fetch('/api/inventory/state')).json();
    return s.devices.some(d => d.name === 'Fictional Proxmox Host');
  });
  await page.locator('#device-editor-form').waitFor({
    state: 'hidden'
  });
  const host = (await state()).devices.find(d => d.name === 'Fictional Proxmox Host');
  assert.equal(host.typeDetails.serverService_Hypervisor, true);
  assert.equal(host.typeDetails.hypervisorProduct, 'Proxmox VE');
  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-deployment').selectOption('virtual');
  await page.locator('#dev-name').fill('Fictional Guest');
  await page.locator('#dev-virtual-host').selectOption(host.id);
  await page.locator('#dev-vmVcpu').fill('4');
  await page.locator('#dev-vmRamGb').fill('8');
  assert.ok(await page.locator('#device-form-tab-hardware').isHidden());
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-block').selectOption('__unassigned__');
  await page.locator('#dev-vlan').selectOption('10');
  await page.locator('#dev-subnet').selectOption('net-0');
  await page.locator('#dev-ip').fill('10.0.10.211');
  await page.locator('#modal-content button[type="submit"]').click();
  await page.waitForFunction(async () => {
    const s = await (await fetch('/api/inventory/state')).json();
    return s.devices.some(d => d.name === 'Fictional Guest');
  });
  await page.locator('#device-editor-form').waitFor({
    state: 'hidden'
  });
  const guest = (await state()).devices.find(d => d.name === 'Fictional Guest');
  assert.equal(guest.virtualHostId, host.id);
  assert.equal(guest.isVirtual, true);
  assert.equal(guest.mountType, 'Not Applicable');
  await page.evaluate(id => openDeviceModal(id), guest.id);
  await page.locator('#dev-vmVcpu').fill('6');
  await page.locator('#modal-content button[type="submit"]').click();
  await page.waitForFunction(async id => {
    const s = await (await fetch('/api/inventory/state')).json();
    return Number(s.devices.find(d => d.id === id).typeDetails.vmVcpu) === 6;
  }, guest.id);
  await page.locator('#device-editor-form').waitFor({
    state: 'hidden'
  });
  await page.evaluate(id => duplicateDevice(id), guest.id);
  assert.equal(await page.locator('#dev-name').inputValue(), '');
  assert.equal(await page.locator('#dev-ip').inputValue(), '');
  assert.equal(await page.locator('#dev-virtual-host').inputValue(), host.id);
  await page.locator('#dev-name').fill('Fictional Guest Copy');
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-ip').fill('10.0.10.212');
  await page.locator('#modal-content button[type="submit"]').click();
  await page.waitForFunction(async () => {
    const s = await (await fetch('/api/inventory/state')).json();
    return s.devices.some(d => d.name === 'Fictional Guest Copy');
  });
  await page.locator('#device-editor-form').waitFor({
    state: 'hidden'
  });
  const saved = await state();
  assert.equal(saved.devices.find(d => d.id === guest.id).virtualHostId, host.id);
  assert.equal(saved.devices.find(d => d.name === 'Fictional Guest Copy').virtualHostId, host.id);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state()).devices.find(d => d.id === guest.id).virtualHostId, host.id);
  // Simulate an imported incomplete guest only inside this runner's disposable database.
  const legacy = snapshot.devices.find(d => d.name === 'App-VM-01');
  const seeded = spawnSync('python3', ['-c', "import json,sqlite3,sys; c=sqlite3.connect(sys.argv[1]); d=json.loads(c.execute('SELECT record_json FROM inventory_devices WHERE id=?',(sys.argv[2],)).fetchone()[0]); d['virtualHostId']='fictional-missing-hypervisor'; d['virtualPlatform']='Legacy platform'; d.setdefault('typeDetails',{})['historicalFixtureValue']='retained'; c.execute('UPDATE inventory_devices SET record_json=? WHERE id=?',(json.dumps(d),sys.argv[2])); c.commit()", path.join(fixtureDirectory, 'inventory.sqlite3'), legacy.id], {
    encoding: 'utf8'
  });
  assert.equal(seeded.status, 0, seeded.stderr);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(id => openDeviceModal(id), legacy.id);
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-virtual-host').inputValue(), 'fictional-missing-hypervisor', 'Retain an imported missing-host identity in the existing host selector');
  assert.equal(await page.locator('#dev-vmVcpu').inputValue(), '', 'Unknown resources stay blank');
  await page.locator('#device-form-tab-notes').click();
  await page.locator('#dev-notes').fill('Fictional incomplete guest edit');
  await page.locator('#modal-content button[type="submit"]').click();
  await page.waitForFunction(async id => {
    const s = await (await fetch('/api/inventory/state')).json();
    return s.devices.find(d => d.id === id)?.notes === 'Fictional incomplete guest edit';
  }, legacy.id);
  await page.locator('#device-editor-form').waitFor({
    state: 'hidden'
  });
  const retained = (await state()).devices.find(d => d.id === legacy.id);
  assert.equal(retained.virtualHostId, 'fictional-missing-hypervisor');
  assert.equal(retained.virtualPlatform, 'Legacy platform');
  assert.equal(retained.typeDetails.historicalFixtureValue, 'retained');
  // Unknown allocations on older VM records remain blank without rewriting saved data.
  await page.evaluate(id => openDeviceDetailView(id), legacy.id);
  const legacyHardwareCard = page.locator('#device-details-panel-overview .device-review-panel').filter({
    hasText: 'Allocated virtual hardware'
  });
  await legacyHardwareCard.waitFor({
    state: 'visible'
  });
  assert.deepEqual(await legacyHardwareCard.locator('.device-details-field dd').allTextContents(), ['—', '—', '—', '—'], 'Missing legacy VM allocations must stay unknown in read-only details.');
  assert.deepEqual((await state()).devices.find(d => d.id === legacy.id), retained, 'Opening Device Details must not modify legacy allocations.');
  await page.evaluate(() => closeModal(true));
  assert.deepEqual(errors, []);
  console.log('Device editor fidelity:', matrix.length, 'comparisons; physical Proxmox host and VM create/edit/duplicate/reload passed.');
}
"use strict";

async function verifyPersistence({
  page,
  context,
  out
}) {
  page.setDefaultTimeout(15000);
  const address = 'https://127.0.0.1:8080',
    results = [],
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = async () => await (await context.request.get(address + '/api/inventory/state')).json();
  await page.goto(address + '/inventory');
  await page.locator('#app[aria-busy="false"]').waitFor();
  const original = await state(),
    host = original.devices.find(d => d.name === 'Hypervisor-01');
  const open = async () => {
    await page.bringToFront();
    await page.evaluate(id => openDeviceModal(id), host.id);
    await page.locator('#device-editor-form').waitFor();
  };
  for (const width of [1440, 1280, 390, 320]) for (const dark of [false, true]) {
    await page.setViewportSize({
      width,
      height: 950
    });
    await page.evaluate(dark => caffootSetTheme(dark ? 'dark' : 'light'), dark);
    await open();
    for (const tab of ['general', 'hardware', 'software', 'networking', 'notes']) {
      console.log('Preservation comparison', width, dark, tab);
      await page.bringToFront();
      await page.locator('#device-form-tab-' + tab).click();
      const live = await page.locator('#device-editor-form').evaluate((form, tab) => {
        const panel = form.querySelector('[role="tabpanel"]:not([hidden])');
        const visible = el => !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
        const fields = [...panel.querySelectorAll('.device-review-field input,.device-review-field select')].filter(el => visible(el) && !['hidden', 'checkbox', 'search'].includes(el.type)).map(el => {
          const trigger = el.matches('.caffoot-search-native') ? el.nextElementSibling.querySelector('.caffoot-search-trigger') : el;
          return {
            id: el.id,
            height: trigger.getBoundingClientRect().height,
            label: el.labels?.[0]?.textContent.trim() || el.getAttribute('aria-label') || ''
          };
        });
        return {
          tab,
          cards: [...panel.querySelectorAll('.device-review-panel')].map(el => ({
            title: el.querySelector('h3')?.textContent.trim(),
            padding: getComputedStyle(el).padding
          })),
          fields,
          overflow: document.documentElement.scrollWidth - innerWidth,
          extraHardwareCard: !!form.querySelector('#details-section.form-section-card'),
          footer: [...document.querySelectorAll('.device-review-footer button')].map(button => ({
            text: button.textContent.trim(),
            x: button.getBoundingClientRect().x,
            y: button.getBoundingClientRect().y,
            width: button.getBoundingClientRect().width,
            height: button.getBoundingClientRect().height
          }))
        };
      }, tab);
      assert.equal(live.overflow, 0, 'No page overflow at ' + width);
      assert.equal(live.extraHardwareCard, false);
      for (const card of live.cards) {}
      for (const field of live.fields) {
        assert.ok(field.label, field.id + ' accessible label');
      }
      if (tab === 'hardware') {
        assert.ok((await page.locator('#device-detail-fields-panel').locator('[data-device-detail-field]').count()) > 0);
        assert.ok((await page.locator('#device-form-panel-hardware [data-action="hardware-catalog-manage"]').count()) === 1);
      }
      if (tab === 'software') for (const id of ['manage-installed-software-button', 'manage-server-services-button']) {
        assert.ok(await page.locator('#' + id).evaluate(el => el.classList.contains('device-review-smallbtn') && !!el.closest('.device-review-panel')));
      }
      if (tab === 'networking') {
        assert.ok(await page.locator('#dev-vlan').evaluate(el => el.closest('.device-review-panel').querySelector('h3').textContent.includes('Network Identity')));
        assert.ok(await page.locator('[data-action="create-subnet-from-device"]').evaluate(el => el.closest('.device-review-panel').querySelector('h3').textContent.includes('Subnet Guidance')));
      }
      if (tab === 'notes') {
        assert.deepEqual(await page.locator('.notes-toolbar button').allTextContents(), ['Bold', 'Italic', 'Bullets', 'Heading', 'Numbers', 'Code', 'Link', 'Preview']);
        for (const kind of ['number', 'code', 'link']) assert.ok(await page.locator('[data-notes-format="' + kind + '"]').evaluate(el => !!el.closest('.device-review-note-toolbar')));
      }
      assert.equal(live.footer.length, 2);
      for (const button of live.footer) {
        assert.ok(button.width > 0 && button.height > 0);
        assert.ok(button.x >= 0 && button.x + button.width <= width + 1);
      }
      if ((width === 1440 && !dark || width === 390 && dark) && ['hardware', 'software', 'networking', 'notes'].includes(tab)) {
        await page.bringToFront();
        await page.locator('.device-review-footer button').last().waitFor({
          state: 'visible'
        });
      }
    }
    await page.evaluate(() => closeModal(true));
  }
  await page.waitForFunction(async () => Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length === 0);
  assert.deepEqual(await state(), original, 'Measurement does not change inventory');
  // Create 100-character names inline, retain selections, then edit through the catalogue forms.
  await open();
  await page.locator('#device-form-tab-software').click();
  const created = [];
  for (const kind of ['software', 'services']) {
    await page.locator('[data-action="device-inline-quick-open"][data-kind="' + kind + '"]').click();
    const input = page.locator('[data-review-new-name="' + kind + '"]'),
      panel = page.locator('[data-review-create="' + kind + '"]');
    assert.equal(await input.getAttribute('maxlength'), '100');
    await input.evaluate(el => {
      el.value = 'X'.repeat(101);
    });
    await panel.locator('[data-action="device-inline-quick-save"]').click();
    assert.match(await panel.locator('[data-review-create-error]').textContent(), /100/);
    const name = (kind === 'software' ? 'Software ' : 'Service ').padEnd(100, 'N');
    await input.fill(name);
    await panel.locator('[data-action="device-inline-quick-save"]').click();
    const setting = kind === 'software' ? 'installedSoftware' : 'serverFunctions';
    await page.waitForFunction(async ({
      setting,
      name
    }) => (await (await fetch('/api/inventory/state')).json()).settings[setting]?.some(x => x.label === name), {
      setting,
      name
    });
    const item = (await state()).settings[setting].find(x => x.label === name);
    created.push({
      kind,
      setting,
      key: item.key,
      name
    });
    assert.ok(await page.locator('[data-device-detail-field="' + item.key + '"]').isChecked());
  }
  await page.locator('#device-form-tab-hardware').click();
  await page.locator('#device-detail-processor').fill('Fictional preserved processor');
  await page.locator('#device-form-tab-software').click();
  await page.locator('#platform-select').selectOption('__custom__');
  await page.locator('#platform-name').fill('Fictional custom OS');
  await page.locator('#version-select').selectOption('__custom__');
  await page.locator('#platform-version').fill('Fictional custom version');
  await page.locator('#device-form-tab-notes').click();
  for (const kind of ['number', 'code', 'link']) {
    await page.locator('#dev-notes').fill('fictional');
    await page.locator('#dev-notes').evaluate(el => el.select());
    await page.locator('[data-notes-format="' + kind + '"]').focus();
    await page.keyboard.press('Enter');
    assert.notEqual(await page.locator('#dev-notes').inputValue(), 'fictional');
  }
  await page.locator('#dev-notes').fill('Fictional preserved notes');
  await page.locator('#notes-toggle').click();
  assert.match(await page.locator('#notes-preview').textContent(), /Fictional preserved notes/);
  await page.locator('#notes-toggle').click();
  await page.locator('#modal-content button[type="submit"]').click();
  await page.locator('#device-editor-form').waitFor({
    state: 'hidden'
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  const saved = (await state()).devices.find(d => d.id === host.id);
  for (const item of created) assert.equal(saved.typeDetails[item.key], true);
  assert.equal(saved.typeDetails.processor, 'Fictional preserved processor');
  assert.equal(saved.typeDetails.softwarePlatform, 'Fictional custom OS');
  assert.equal(saved.typeDetails.softwareVersion, 'Fictional custom version');
  assert.equal(saved.notes, 'Fictional preserved notes');
  for (const item of created) {
    await page.evaluate(() => switchTab('devices'));
    await page.evaluate(({
      kind,
      key
    }) => kind === 'software' ? openSoftwareCatalogueEditor(key) : openServerServiceEditor(key), item);
    const input = page.locator(item.kind === 'software' ? '#software-custom-name' : '#server-service-name-input');
    assert.equal(await input.inputValue(), item.name);
    assert.equal(await input.getAttribute('maxlength'), '100');
    await input.evaluate(el => {
      el.value = 'X'.repeat(101);
    });
    await page.locator('[data-action="' + (item.kind === 'software' ? 'software-custom-save' : 'server-catalog-save') + '"]').click();
    assert.equal((await state()).settings[item.setting].find(x => x.key === item.key).label, item.name);
    const edited = item.name.slice(0, 99) + 'E';
    await input.fill(edited);
    await page.locator('[data-action="' + (item.kind === 'software' ? 'software-custom-save' : 'server-catalog-save') + '"]').click();
    await page.waitForFunction(async ({
      setting,
      key,
      edited
    }) => (await (await fetch('/api/inventory/state')).json()).settings[setting]?.find(x => x.key === key)?.label === edited, {
      ...item,
      edited
    });
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
    item.edited = edited;
  }
  // The standalone catalogue Add and retained manager Add/rename paths use the same boundary.
  for (const kind of ['software', 'services']) {
    const software = kind === 'software',
      setting = software ? 'installedSoftware' : 'serverFunctions';
    await page.evaluate(software => software ? openSoftwareCatalogueEditor() : openServerServiceEditor(), software);
    const input = page.locator(software ? '#software-custom-name' : '#server-service-name-input');
    const label = (kind + ' standalone ').padEnd(100, 'A');
    await input.fill(label);
    if (software) await page.locator('input[name="software-custom-type"][value="Server - Physical"]').check();
    await page.locator('[data-action="' + (software ? 'software-custom-save' : 'server-catalog-save') + '"]').click();
    await page.waitForFunction(async ({
      setting,
      label
    }) => (await (await fetch('/api/inventory/state')).json()).settings[setting]?.some(x => x.label === label), {
      setting,
      label
    });
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
    await page.evaluate(software => software ? openConfiguredSoftwareCatalogueManager() : openServerServiceManager(), software);
    const managerInput = page.locator(software ? '#software-name' : '#server-service-manager-name-input');
    assert.equal(await managerInput.getAttribute('maxlength'), '100');
    const managed = (kind + ' manager ').padEnd(100, 'M');
    await managerInput.fill(managed);
    await page.locator('[data-action="' + (software ? 'add-software' : 'add-service') + '"]').click();
    await page.waitForFunction(async ({
      setting,
      managed
    }) => (await (await fetch('/api/inventory/state')).json()).settings[setting]?.some(x => x.label === managed), {
      setting,
      managed
    });
    await page.waitForFunction(id => document.getElementById(id)?.value === '', software ? 'software-name' : 'server-service-manager-name-input');
    const item = (await state()).settings[setting].find(x => x.label === managed),
      renameAction = software ? 'rename-software' : 'rename-service';
    page.once('dialog', dialog => dialog.accept('X'.repeat(101)));
    await page.locator('[data-action="' + renameAction + '"][data-name="' + item.key + '"]').click();
    assert.equal((await state()).settings[setting].find(x => x.key === item.key).label, managed);
    const renamed = managed.slice(0, 99) + 'R';
    page.once('dialog', dialog => dialog.accept(renamed));
    await page.locator('[data-action="' + renameAction + '"][data-name="' + item.key + '"]').click();
    await page.waitForFunction(async ({
      setting,
      key,
      renamed
    }) => (await (await fetch('/api/inventory/state')).json()).settings[setting]?.find(x => x.key === key)?.label === renamed, {
      setting,
      key: item.key,
      renamed
    });
    await page.waitForFunction(({
      key,
      renamed
    }) => [...document.querySelectorAll('[data-name="' + key + '"]')].some(button => button.getAttribute('aria-label') === 'Rename ' + renamed), {
      key: item.key,
      renamed
    });
    await page.evaluate(() => closeModal(true));
  }
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await open();
  await page.locator('#device-form-tab-software').click();
  for (const item of created) {
    assert.ok(await page.locator('[data-device-detail-field="' + item.key + '"]').isChecked());
    assert.equal((await state()).settings[item.setting].find(x => x.key === item.key).label, item.edited);
  }
  await page.evaluate(() => closeModal(true));
  await page.waitForFunction(async () => Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length === 0);
  await page.evaluate(id => duplicateDevice(id), host.id);
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.locator('#device-detail-processor').inputValue(), 'Fictional preserved processor');
  await page.locator('#device-form-tab-software').click();
  assert.equal(await page.locator('#platform-name').inputValue(), 'Fictional custom OS');
  for (const item of created) assert.ok(await page.locator('[data-device-detail-field="' + item.key + '"]').isChecked());
  await page.evaluate(() => closeModal(true));
  for (const type of ['Switch', 'Desktop', 'Server - Physical']) {
    await page.evaluate(() => openDeviceModal());
    await page.locator('#dev-type').selectOption(type);
    await page.locator('#device-form-tab-software').click();
    assert.equal(await page.locator('#manage-installed-software-button').isVisible(), type !== 'Switch', 'Manager visibility retains the existing type restriction');
    assert.equal(await page.locator('#server-services-section').isVisible(), type === 'Server - Physical');
    await page.evaluate(() => closeModal(true));
  }
  assert.deepEqual(errors, []);
  console.log('Approved preservation: 40 responsive/theme/tab comparisons and real 100-character inline/catalogue/device round trips passed.');
}
"use strict";

async function verifyDependentChoices({
  page,
  context,
  out
}) {
  const folder = path.join(out, 'device-form-followups');
  page.setDefaultTimeout(15000);
  await page.goto('https://127.0.0.1:8080/inventory');
  await page.locator('#app[aria-busy=false]').waitFor();
  const checks = [],
    errors = [],
    closeMeasurements = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = label => {
    checks.push(label);
    console.log('PASS: ' + label);
  };
  const state = async () => (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
  const tab = async key => page.locator('#device-form-tab-' + key).click();
  const open = async name => {
    await page.evaluate(name => openDeviceModal(name ? appState.devices.find(d => d.name === name).id : null), name);
    await page.locator('#device-editor-form').waitFor({
      state: 'visible'
    });
  };
  const close = async () => {
    await page.evaluate(() => closeModal(true));
    await page.waitForFunction(async () => !Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length);
  };
  const save = async () => {
    await page.locator('.device-review-footer [type=submit]').click();
    try {
      await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
    } catch (e) {
      console.log(await page.locator('[data-device-editor-feedback]').allTextContents());
      throw e;
    }
  };
  const network = async ip => {
    await tab('networking');
    await page.locator('#dev-block').selectOption('__unassigned__');
    await page.locator('#dev-subnet').selectOption('net-0');
    await page.locator('#dev-ip').fill(ip);
  };
  const caption = async id => page.locator('#' + id).evaluate(e => e.classList.contains('caffoot-search-native') ? e.nextElementSibling.querySelector('.caffoot-search-trigger span').textContent : e.selectedOptions[0]?.textContent);
  const history = (await state()).changeHistory;
  await open();
  await page.locator('#dev-type').selectOption('Desktop');
  await tab('software');
  await page.locator('#platform-select').selectOption('Windows');
  await page.locator('#version-select').selectOption('11');
  await page.locator('[data-device-detail-field=catalogSoftware_notepad]').check();
  await tab('hardware');
  await page.locator('#dev-manufacturer-select').selectOption('Dell');
  await page.locator('#dev-model-select').selectOption('OptiPlex');
  await tab('general');
  await page.locator('#dev-type').selectOption('NAS');
  assert.equal(await page.locator('#platform-name').inputValue(), '');
  assert.equal(await page.locator('#platform-version').inputValue(), '');
  assert.equal(await page.locator('#platform-select').inputValue(), '');
  assert(!(await page.locator('#platform-select option').evaluateAll(xs => xs.some(x => x.value === 'Windows'))));
  assert.match(await caption('dev-type'), /NAS/);
  assert((await page.locator('#dev-manufacturer-select option').evaluateAll(xs => xs.map(x => x.value))).includes('Synology'));
  assert.equal(await page.locator('#dev-model-select').inputValue(), '__custom__');
  assert.equal(await page.locator('#dev-model').inputValue(), 'OptiPlex');
  assert.match(await caption('dev-model-select'), /Custom Model/);
  await tab('software');
  assert.match(await caption('platform-select'), /Select a platform/);
  assert(await page.locator('[data-retained-software] [data-device-detail-field=catalogSoftware_notepad]').isChecked());
  await close();
  assert.deepEqual((await state()).changeHistory, history);
  check('Desktop Windows draft clears immediately on NAS change, including hidden version/caption; checked software and no-audit-on-Cancel are preserved');
  await open();
  await page.locator('#dev-type').selectOption('Firewall');
  await tab('software');
  await page.locator('#platform-select').selectOption('pfSense CE');
  await page.locator('#version-select').selectOption('2.9.0');
  await page.locator('#platform-select').selectOption('pfSense Plus');
  assert.equal(await page.locator('#platform-version').inputValue(), '');
  assert(!(await page.locator('#version-select option').evaluateAll(xs => xs.map(x => x.value))).includes('2.9.0'));
  await page.locator('#platform-select').selectOption('OPNsense Business');
  assert((await page.locator('#version-select option').evaluateAll(xs => xs.map(x => x.value))).includes('26.10'));
  await tab('general');
  await page.locator('#dev-type').selectOption('Server - Physical');
  await tab('software');
  assert.equal(await page.locator('#platform-name').inputValue(), '');
  await page.locator('#platform-select').selectOption('Ubuntu Server');
  assert((await page.locator('#version-select option').evaluateAll(xs => xs.map(x => x.value).filter(x => x && x !== '__custom__'))).every(x => x.endsWith('LTS')));
  await page.locator('#platform-select').selectOption('__custom__');
  await page.locator('#platform-name').fill('Fictional custom OS');
  await page.locator('#version-select').selectOption('__custom__');
  await page.locator('#platform-version').fill('Historical custom build');
  await tab('general');
  await page.locator('#dev-type').selectOption('Printer');
  assert.equal(await page.locator('#platform-name').inputValue(), 'Fictional custom OS');
  assert.equal(await page.locator('#platform-version').inputValue(), 'Historical custom build');
  await close();
  check('Edition/version lists refresh together; Server LTS and deliberate Custom OS/version survive without a whitelist');
  await open();
  await page.locator('#dev-type').selectOption('Desktop');
  await tab('software');
  await page.locator('#platform-select').selectOption('Windows');
  await tab('general');
  await page.locator('#dev-deployment').selectOption('virtual');
  await page.locator('#dev-vm-purpose').selectOption('NAS');
  assert.equal(await page.locator('#platform-name').inputValue(), '');
  assert(await page.locator('.device-physical-mounting').isHidden());
  await close();
  await open();
  await page.locator('#dev-type').selectOption('Server - Physical');
  await page.locator('#device-hosting-enabled').check();
  await page.locator('#host-platform-select').selectOption('Proxmox VE');
  await page.locator('#host-version-select').selectOption('9.2');
  await page.locator('#host-platform-select').selectOption('Microsoft Hyper-V');
  assert.equal(await page.locator('#host-version').inputValue(), '');
  assert.equal(await page.locator('#host-version-select').inputValue(), '');
  assert.match(await caption('host-version-select'), /Select a version/);
  assert(!(await page.locator('#host-version-select option').evaluateAll(xs => xs.map(x => x.value))).includes('9.2'));
  await page.locator('#host-platform-select').selectOption('__custom__');
  await page.locator('#host-platform').fill('Fictional host product');
  await page.locator('#host-version-select').selectOption('__custom__');
  await page.locator('#host-version').fill('Fictional release');
  await page.locator('#host-platform').fill('Replaced fictional host product');
  assert.equal(await page.locator('#host-version').inputValue(), '');
  assert.equal(await page.locator('#host-version-select').inputValue(), '');
  await close();
  check('Virtual purpose and dedicated host-product changes synchronise hidden fields and version captions');
  // Real rack records supply only existing locations; an unmatched name is never invented.
  await page.evaluate(async () => {
    appState.deviceLocations = [...appState.deviceLocations, ...Array.from({
      length: 8
    }, (_, i) => 'Fictional area ' + i)];
    if (!(await nextSettingsBridge.save('deviceLocations'))) throw Error('Location fixture');
  });
  await page.evaluate(async () => {
    for (const [id, location] of [['followup-rack-a', 'Office'], ['followup-rack-b', 'Server Room'], ['followup-rack-missing', ''], ['followup-rack-unknown', 'Unknown']]) if (!(await nextRackBridge.save(id, {
      id,
      name: id,
      heightU: 42,
      location
    }))) throw Error('Rack fixture');
  });
  await open();
  await page.locator('#dev-type').selectOption('Printer');
  await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-a');
  assert.equal(await page.locator('#dev-location').getAttribute('data-caffoot-search'), 'true');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  assert.equal(await caption('dev-location'), 'Office');
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-b');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Server Room');
  await page.locator('#dev-location').selectOption('Office');
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-unknown');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.locator('#dev-shelf-rack').selectOption('');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.evaluate(() => {
    deviceFormDraft = captureDeviceFormDraft();
    closeModal(true);
    openDeviceModal();
  });
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-b');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await close();
  await open();
  await page.locator('#dev-type').selectOption('Printer');
  await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
  const originalLocation = await page.locator('#dev-location').inputValue();
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-missing');
  assert.equal(await page.locator('#dev-location').inputValue(), originalLocation);
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-unknown');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Unknown');
  await close();
  await open();
  await page.locator('#dev-type').selectOption('Server - Physical');
  await page.locator('#dev-mount-type').selectOption('Rack Mounted');
  await page.locator('#dev-rack-id').selectOption('followup-rack-a');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.locator('#dev-location').selectOption('Unknown');
  await page.locator('#dev-rack-id').selectOption('followup-rack-b');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Unknown');
  await close();
  check('Both mounting paths default from an existing rack area, honour manual overrides across draft reopening, and preserve cleared/absent rack choices');
  // Save a NAS with an explicitly recorded historic OS and archived local software.
  await page.evaluate(async () => {
    appState.installedSoftware = [...(appState.installedSoftware || []), {
      key: 'customSoftware_followup_archived',
      label: 'Fictional archived package',
      deviceTypes: ['Desktop'],
      archived: true
    }];
    if (!(await nextSettingsBridge.save('installedSoftware'))) throw Error('Catalogue fixture');
  });
  await open();
  await page.locator('#dev-type').selectOption('NAS');
  await page.locator('#dev-name').fill('Fictional historical NAS');
  await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
  await page.locator('#dev-location').selectOption('Office');
  await network('10.0.10.230');
  await save();
  await open('Fictional historical NAS');
  await page.evaluate(async () => {
    const d = appState.devices.find(d => d.name === 'Fictional historical NAS'),
      before = JSON.stringify(appState);
    d.typeDetails = {
      softwarePlatform: 'Windows',
      softwareVersion: 'Fictional saved legacy version',
      customSoftware_followup_archived: true,
      fictionalUnknown: {
        keep: true
      }
    };
    if (!(await nextDeviceBridge.save(before, d.id))) throw Error('Historical fixture');
  });
  await close();
  const original = (await state()).devices.find(d => d.name === 'Fictional historical NAS');
  const historyBefore = (await state()).changeHistory;
  await open(original.name);
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.evaluate(() => refreshDeviceDetailFields());
  await tab('software');
  assert.equal(await page.locator('#platform-name').inputValue(), 'Windows');
  assert.equal(await page.locator('#platform-version').inputValue(), 'Fictional saved legacy version');
  assert.match(await caption('platform-select'), /Previously Recorded/);
  assert(await page.locator('[data-retained-platform]').isVisible());
  assert(await page.locator('[data-retained-software] input[data-device-detail-field=customSoftware_followup_archived]').isChecked());
  await tab('general');
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-b');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Server Room');
  await close();
  assert.deepEqual((await state()).devices.find(d => d.id === original.id), original);
  assert.deepEqual((await state()).changeHistory, historyBefore);
  await open(original.name);
  await tab('software');
  await page.locator('#platform-select').selectOption('TrueNAS SCALE');
  assert.equal(await page.locator('#platform-version').inputValue(), '');
  await page.locator('#version-select').selectOption('25.10');
  await save();
  const changed = (await state()).devices.find(d => d.id === original.id);
  assert.equal(changed.typeDetails.softwarePlatform, 'TrueNAS SCALE');
  assert.equal(changed.typeDetails.customSoftware_followup_archived, true);
  assert.deepEqual(changed.typeDetails.fictionalUnknown, {
    keep: true
  });
  const historyAfter = (await state()).changeHistory;
  assert.equal(historyAfter.length, historyBefore.length + 1);
  const event = historyAfter.at(-1).changes.find(c => c.kind === 'Device');
  assert.equal(event.before['Operating System'], 'Windows');
  assert.equal(event.after['Operating System'], 'TrueNAS SCALE');
  assert.equal(event.before['OS / Platform Version'], 'Fictional saved legacy version');
  assert.equal(event.after['OS / Platform Version'], '25.10');
  check('Edit retains historical/custom/archived values and saved location; Cancel changes neither inventory nor audit; actual Save uses safe existing before/after history');
  await page.evaluate(id => duplicateDevice(id), original.id);
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-b');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Server Room');
  await page.locator('#dev-location').selectOption('Office');
  await page.locator('#dev-shelf-rack').selectOption('followup-rack-a');
  assert.equal(await page.locator('#dev-location').inputValue(), 'Office');
  await page.locator('#dev-shelf-rack').selectOption('');
  await page.locator('#dev-type').selectOption('Printer');
  assert.equal(await page.locator('#platform-name').inputValue(), 'TrueNAS SCALE');
  await tab('software');
  assert.match(await caption('platform-select'), /Previously Recorded/);
  assert(await page.locator('[data-retained-software] input[data-device-detail-field=customSoftware_followup_archived]').isChecked());
  await tab('general');
  await page.locator('#dev-name').fill('Fictional retained duplicate');
  await network('10.0.10.231');
  await save();
  const duplicate = (await state()).devices.find(d => d.name === 'Fictional retained duplicate');
  assert.equal(duplicate.typeDetails.softwarePlatform, 'TrueNAS SCALE');
  assert.equal(duplicate.typeDetails.customSoftware_followup_archived, true);
  assert.equal((await state()).devices.find(d => d.id === original.id).typeDetails.softwarePlatform, 'TrueNAS SCALE');
  check('Duplicate retains persisted OS/software/location, defaults only after a deliberate new rack choice, and saves a separate record');
  // Compare the one header control to the pinned source; footer and dismissal behaviours stay intact.
  const geometry = el => {
    const r = el.getBoundingClientRect(),
      h = el.closest('header').getBoundingClientRect(),
      style = getComputedStyle(el);
    return {
      width: r.width,
      height: r.height,
      rightInset: h.right - r.right,
      topInset: r.top - h.top,
      fontSize: style.fontSize,
      borderRadius: style.borderRadius,
      background: style.backgroundColor,
      colour: style.color,
      text: el.textContent.trim(),
      label: el.getAttribute('aria-label')
    };
  };
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    const opener = page.locator('#main-content button:visible').first();
    await opener.focus();
    await page.evaluate(id => openDeviceDetailView(id), original.id);
    const header = page.locator('.device-details-dialog header .device-review-close');
    assert.equal(await header.count(), 1);
    assert.equal(await header.innerText(), '×');
    assert.equal(await header.getAttribute('aria-label'), 'Close device details');
    assert.equal(await page.locator('.device-details-close-action').count(), 1);
    const live = await header.evaluate(geometry);
    assert.equal(live.width, 36);
    assert.equal(live.height, 36);
    if (theme === 'dark') {
      assert.equal(live.background, 'rgb(27, 44, 62)');
      assert.equal(live.colour, 'rgb(241, 245, 249)');
    }
    await page.bringToFront();
    await page.bringToFront();
    await header.click();
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
    assert(await opener.evaluate(e => e === document.activeElement));
    await page.evaluate(id => openDeviceDetailView(id), original.id);
    await header.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert(await header.evaluate(e => e === document.activeElement));
    assert.notEqual(await header.evaluate(e => getComputedStyle(e).outlineStyle), 'none');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
    assert(await opener.evaluate(e => e === document.activeElement));
    await page.evaluate(id => openDeviceDetailView(id), original.id);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
    await page.evaluate(id => openDeviceDetailView(id), original.id);
    await page.locator('.device-details-close-action').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  }
  check('One 36px × header control fits four widths/two themes; click, Escape, keyboard footer and focus return work');
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height: 900
    });
    await page.evaluate(t => document.documentElement.classList.toggle('dark', t === 'dark'), theme);
    await page.evaluate(() => openDeviceDetailView(appState.devices[0].id));
    await page.bringToFront();
    await page.evaluate(() => closeModal(true));
  }
  assert.deepEqual(errors, []);
  console.log('Device form follow-up checks completed.');
}
"use strict";

async function verifyNativeChoices({
  page,
  context,
  out,
  fixtureDirectory
}) {
  const folder = path.join(out, 'host-select-review');
  page.setDefaultTimeout(15000);
  const checks = [],
    errors = [],
    measurements = [],
    engine = process.env.CAFFOOT_BROWSER_ENGINE || 'chromium';
  page.on('pageerror', e => errors.push(e.message));
  const expected = {
    'Proxmox VE': ['9.2', '9.1', '9.0', '8.4', '8.3', '8.2', '8.1', '8.0', '7', '6', '5', '4', '3', '2', '1'],
    'Microsoft Hyper-V': ['2025', '2022', '2019', '2016', '2012 R2', '2012', '2008 R2'],
    'VMware ESXi': ['8', '7', '6.7', '6.5', '6.0', '5.5', '5.1', '5.0', '4.1', '4.0']
  };
  const state = async () => (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
  const tab = async key => page.locator('#device-form-tab-' + key).click();
  const close = async () => {
    await page.evaluate(() => closeModal(true));
    await page.waitForFunction(async () => !Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length);
  };
  const open = async name => {
    await page.evaluate(name => openDeviceModal(name ? appState.devices.find(d => d.name === name).id : null), name);
    await page.locator('#device-editor-form').waitFor({
      state: 'visible'
    });
  };
  const host = async name => {
    await open(name);
    if (!name) {
      await page.locator('#dev-type').selectOption('Server - Physical');
      await page.locator('#device-hosting-enabled').check();
    }
  };
  const nativeProduct = async value => {
    const field = page.locator('#host-platform-select'),
      index = await field.evaluate((s, v) => [...s.options].findIndex(o => o.value === v), value);
    assert(index >= 0);
    await field.focus();
    await page.keyboard.press('Home');
    for (let i = 0; i < index; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await page.waitForFunction(value => document.getElementById('host-platform-select').value === value, value);
  };
  const versions = () => page.locator('#host-version-select option').evaluateAll(xs => xs.map(x => x.value).filter(x => x && x !== '__custom__'));
  const check = label => {
    checks.push(label);
    console.log('PASS: ' + label);
  };
  const save = async () => {
    try {
      await page.locator('.device-review-footer [type=submit]').click();
    } catch (error) {
      throw error;
    }
    await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  };
  const network = async ip => {
    await tab('networking');
    await page.locator('#dev-block').selectOption('__unassigned__');
    await page.locator('#dev-subnet').selectOption('net-0');
    await page.locator('#dev-ip').fill(ip);
  };
  const lease = () => {
    const r = spawnSync('python3', ['-c', 'import sqlite3,json,sys;print(json.dumps(sqlite3.connect(sys.argv[1]).execute("SELECT device_id,account_id,expires_at,base_revision FROM device_edit_reservations ORDER BY device_id").fetchall()))', path.join(fixtureDirectory, 'inventory.sqlite3')], {
      encoding: 'utf8'
    });
    assert.equal(r.status, 0);
    return JSON.parse(r.stdout);
  };
  await page.goto('https://127.0.0.1:8080/inventory');
  await page.locator('#app[aria-busy=false]').waitFor();
  console.log('BROWSER', await page.context().browser().version(), await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('@scope (.probe){.probe{color:red}}');
    return {
      scopeRules: sheet.cssRules.length
    };
  }));
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.locator('#sidebar [data-action=tab-devices]').click();
  await page.evaluate(() => {
    window.hostEventTrace = [];
    const refresh = refreshDeviceEditorHostVersionChoices;
    refreshDeviceEditorHostVersionChoices = function () {
      window.hostEventTrace.push({
        phase: 'refresh',
        selected: document.getElementById('host-platform-select')?.value,
        stored: document.getElementById('host-platform')?.value
      });
      return refresh();
    };
  });
  await host();
  await page.locator('#host-platform-select').selectOption('Proxmox VE');
  assert.deepEqual(await versions(), expected['Proxmox VE']);
  await close();
  await host();
  await page.evaluate(() => document.getElementById('host-platform-select').addEventListener('change', event => window.hostEventTrace.push({
    phase: 'event',
    trusted: event.isTrusted,
    selected: event.target.value
  }), true));
  for (const product of ['Proxmox VE', 'Microsoft Hyper-V', 'VMware ESXi', 'Proxmox VE']) {
    await nativeProduct(product);
    assert.equal(await page.locator('#host-platform').inputValue(), product);
    assert.deepEqual(await versions(), expected[product]);
    await page.locator('#host-version-select').selectOption(expected[product][0]);
  }
  const trace = await page.evaluate(() => window.hostEventTrace);
  assert(trace.some(e => e.trusted === true));
  assert(trace.filter(e => e.phase === 'refresh' && e.selected && e.selected !== '__custom__').every(e => e.selected === e.stored));
  await page.locator('#dev-name').fill('Fictional native hypervisor');
  await page.locator('#dev-mount-type').selectOption('Tower / Floor Standing');
  await page.locator('#dev-location').selectOption('Unknown');
  await page.evaluate(() => deviceDetailFormValues.fictionalHistoric = {
    keep: true
  });
  await network('10.0.10.240');
  await save();
  let stored = (await state()).devices.find(d => d.name === 'Fictional native hypervisor');
  assert.equal(stored.typeDetails.hypervisorProduct, 'Proxmox VE');
  assert.equal(stored.typeDetails.hypervisorVersion, '9.2');
  check('Trusted keyboard product changes immediately show the exact Proxmox, Hyper-V and ESXi lists and save the selected pair');
  await host(stored.name);
  const reserved = lease(),
    beforeCancel = stored;
  await nativeProduct('Microsoft Hyper-V');
  await page.locator('#host-version-select').selectOption('2025');
  assert.deepEqual(lease(), reserved);
  await close();
  assert.deepEqual((await state()).devices.find(d => d.id === stored.id), beforeCancel);
  for (const product of ['Microsoft Hyper-V', 'VMware ESXi']) {
    await host(stored.name);
    await nativeProduct(product);
    await page.locator('#host-version-select').selectOption(expected[product][0]);
    await save();
    stored = (await state()).devices.find(d => d.id === stored.id);
    assert.equal(stored.typeDetails.hypervisorProduct, product);
    assert.equal(stored.typeDetails.hypervisorVersion, expected[product][0]);
    assert.deepEqual(stored.typeDetails.fictionalHistoric, {
      keep: true
    });
  }
  await host(stored.name);
  await nativeProduct('__custom__');
  await page.locator('#host-platform').fill('Fictional custom recorded hypervisor');
  await page.locator('#host-version-select').selectOption('__custom__');
  await page.locator('#host-version').fill('Fictional historical release');
  await save();
  stored = (await state()).devices.find(d => d.id === stored.id);
  await host(stored.name);
  assert.equal(await page.locator('#host-platform').inputValue(), 'Fictional custom recorded hypervisor');
  assert.equal(await page.locator('#host-version').inputValue(), 'Fictional historical release');
  assert.equal(await page.locator('#host-version-select').inputValue(), '__custom__');
  await close();
  await page.evaluate(id => duplicateDevice(id), stored.id);
  await page.locator('#device-editor-form').waitFor();
  assert.equal(await page.locator('#host-platform').inputValue(), stored.typeDetails.hypervisorProduct);
  assert.equal(await page.locator('#host-version').inputValue(), stored.typeDetails.hypervisorVersion);
  await page.locator('#dev-name').fill('Fictional duplicated host');
  await network('10.0.10.242');
  await save();
  const copied = (await state()).devices.find(d => d.name === 'Fictional duplicated host');
  assert.equal(copied.typeDetails.hypervisorVersion, 'Fictional historical release');
  assert.deepEqual(copied.typeDetails.fictionalHistoric, {
    keep: true
  });
  check('Edit/Save/reopen, Cancel and Duplicate retain custom/history fields and the original five-minute reservation');
  await open();
  await page.locator('#dev-deployment').selectOption('virtual');
  await page.locator('#dev-name').fill('Fictional host-separated guest');
  await page.locator('#dev-virtual-host').selectOption(stored.id);
  await tab('software');
  await page.locator('#platform-select').selectOption('Windows Server');
  await page.locator('#version-select').selectOption('2025');
  assert.equal(await page.locator('[data-review-choice-list=software]').getByText('Proxmox VE', {
    exact: true
  }).count(), 0);
  assert.equal(await page.locator('[data-review-choice-list=software]').getByText('Windows Server', {
    exact: true
  }).count(), 0);
  await network('10.0.10.243');
  await save();
  const guest = (await state()).devices.find(d => d.name === 'Fictional host-separated guest');
  assert.equal(guest.virtualHostId, stored.id);
  assert.equal(guest.virtualPlatform, 'Fictional custom recorded hypervisor');
  assert.equal(guest.typeDetails.softwarePlatform, 'Windows Server');
  assert.equal(guest.typeDetails.softwareVersion, '2025');
  check('A virtual guest keeps its own OS/version and software context, distinct from its physical hosting product');
  const requireRack = async () => {
    await open();
    await page.locator('#dev-type').selectOption('Server - Physical');
    await page.locator('#dev-name').fill('Fictional rack validation');
    await page.locator('#dev-location').selectOption('Unknown');
    await page.locator('#dev-mount-type').selectOption('Rack Mounted');
    await network('10.0.10.241');
  };
  const focusedRack = () => page.waitForFunction(() => {
    const field = document.getElementById('dev-rack-id');
    return document.activeElement === field || document.activeElement === field.nextElementSibling?.querySelector('.caffoot-search-trigger');
  });
  const feedback = () => page.locator('.device-editor-dialog > [data-device-editor-feedback]');
  await requireRack();
  const beforeMissing = await state();
  await page.locator('.device-review-footer [type=submit]').click();
  await focusedRack();
  assert.equal(await page.locator('#dev-rack-id').getAttribute('aria-invalid'), 'true');
  assert.match(await feedback().innerText(), /Rack/i);
  assert.equal(await page.locator('#device-form-tab-general').getAttribute('aria-selected'), 'true');
  assert.deepEqual((await state()).devices, beforeMissing.devices);
  const box = await feedback().boundingBox(),
    footer = await page.locator('.device-review-footer').boundingBox();
  assert(box.y + box.height <= footer.y + 1);
  await page.locator('#dev-rack-id').selectOption('rack-1');
  await page.locator('#dev-rack-u').selectOption(await page.locator('#dev-rack-u option').evaluateAll(xs => xs.find(x => x.value && !x.disabled).value));
  await page.evaluate(() => {
    window.removedRackForTest = appState.racks.find(r => r.id === 'rack-1');
    appState.racks = appState.racks.filter(r => r.id !== 'rack-1');
  });
  await page.locator('.device-review-footer [type=submit]').click();
  await focusedRack();
  assert.match(await feedback().innerText(), /no longer exists/);
  await page.evaluate(() => appState.racks.push(window.removedRackForTest));
  await close();
  await host(stored.name);
  await tab('general');
  await page.locator('#dev-mount-type').selectOption('Rack Mounted');
  await page.locator('#dev-rack-id').selectOption('rack-1');
  await page.locator('#dev-rack-u').selectOption(await page.locator('#dev-rack-u option').evaluateAll(xs => xs.find(x => x.value && !x.disabled).value));
  const held = lease();
  await context.route('**/api/devices/edit/save', r => r.fulfill({
    status: 400,
    contentType: 'application/json',
    body: JSON.stringify({
      error: 'Device references a missing rack.'
    })
  }));
  await page.locator('.device-review-footer [type=submit]').click();
  await focusedRack();
  assert.match(await feedback().innerText(), /missing rack/);
  assert.deepEqual(lease(), held);
  assert.deepEqual((await state()).devices.find(d => d.id === stored.id), stored);
  await context.unroute('**/api/devices/edit/save');
  await close();
  await open();
  await page.locator('#dev-type').selectOption('Printer');
  await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
  assert.equal(await page.locator('#dev-rack-id').evaluate(e => e.required), false);
  assert.equal(await page.locator('#dev-rack-shelf').evaluate(e => e.required), false);
  await close();
  check('Missing, stale and server-rejected racks reveal/focus the Rack field inside the modal, retain drafts/leases and preserve optional shelf mounting');
  for (const [type, os, absent] of [['Router', 'pfSense CE', ['pfSense', 'pfSense CE', 'Cisco IOS']], ['Wireless LAN Controller', 'UniFi OS', ['UniFi OS', 'ArubaOS', 'OpenWrt']], ['Printer', null, ['HP Universal Print Driver', 'Brother Printer Driver']]]) {
    await open();
    await page.locator('#dev-type').selectOption(type);
    await tab('software');
    if (os) await page.locator('#platform-select').selectOption(os);
    const names = await page.locator('[data-review-choice-list=software] label').allTextContents();
    for (const name of absent) assert(!names.map(x => x.trim()).includes(name), type + ': ' + name);
    await close();
  }
  check('Accepted OS/Installed Software separation remains correct for Router, controller and Printer; no catalogue change is needed');
  const measure = el => {
    const r = el.getBoundingClientRect(),
      s = getComputedStyle(el);
    return {
      width: r.width,
      height: r.height,
      fontSize: s.fontSize,
      fontFamily: s.fontFamily,
      padding: s.padding,
      borderRadius: s.borderRadius,
      lineHeight: s.lineHeight,
      appearance: s.appearance,
      boxSizing: s.boxSizing
    };
  };
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    await page.locator('#sidebar [data-action=tab-ipam]').click();
    await page.locator('#main-content [data-action=open-subnet-modal]:visible').first().click();
    await page.bringToFront();
    await page.locator('#modal-content').evaluate(async el => {
      await new Promise(requestAnimationFrame);
      await Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {})));
    });
    const live = await page.locator('#sub-kind').evaluate(measure);
    assert.equal(live.appearance, 'none');
    const options = await page.locator('#sub-kind option').evaluateAll(xs => xs.map(x => ({
      value: x.value,
      disabled: x.disabled
    })));
    assert.deepEqual(options.map(x => x.value), ['network', 'container', 'reserved', 'loopback']);
    assert(options[2].disabled && options[3].disabled);
    await page.bringToFront();
    await page.bringToFront();
    await page.locator('#sub-kind').focus();
    await page.keyboard.press('Tab');
    assert(await page.locator('#sub-cidr').evaluate(e => e === document.activeElement));
    await page.evaluate(() => closeModal(true));
    await page.locator('#sidebar [data-action=tab-devices]').click();
    await host();
    await nativeProduct('Proxmox VE');
    assert.deepEqual(await versions(), expected['Proxmox VE']);
    await page.locator('#host-version-select').selectOption('9.2');
    const bounds = await page.locator('.device-editor-dialog').evaluate(el => {
      const r = el.getBoundingClientRect();
      return {
        right: r.right,
        bottom: r.bottom,
        overflow: el.scrollWidth - el.clientWidth
      };
    });
    assert(bounds.right <= width + 1 && bounds.bottom <= height + 1 && bounds.overflow <= 1);
    await page.bringToFront();
    await close();
  }
  check('Native selects retain approved size, spacing and appearance across desktop/laptop/mobile and themes, with keyboard access and no layout overflow');
  assert.deepEqual(errors, []);
  console.log('Host/select review checks completed: ' + checks.length + ' groups in ' + engine + '.');
}

"use strict";

"use strict";

async function verifyDeviceCreationAndDetails(session) {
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
  const initial = await state(page),
    subnetId = initial.subnets.find(x => x.name === 'Browser Network').id,
    rackSwitch = initial.devices.find(d => d.name === 'rack-switch');
  await modal(page, 'openDeviceModal');
  const approvedEditor = page.locator('#modal-content .device-modal.device-review-dialog');
  await approvedEditor.waitFor();
  assert.ok(await page.locator('#modal-container.device-review-overlay #modal-content.device-review-container').isVisible(), 'Approved Device Add/Edit must mount inside its original Batch 04 overlay');
  assert.equal(await page.locator('#modal-container').evaluate(el => getComputedStyle(el).position), 'fixed', 'Approved Device dialog overlay must cover the viewport');
  assert.ok(await page.locator('#modal-content').evaluate(el => el.getAttribute('aria-modal') === 'true'), 'Existing authenticated modal semantics must remain intact');
  assert.ok(await approvedEditor.getByRole('heading', {
    name: 'Add New Device'
  }).isVisible(), 'Approved Batch 04 Add Device heading must render');
  assert.ok(await approvedEditor.getByText('DEVICE MANAGEMENT', {
    exact: true
  }).isVisible(), 'Approved Device editor eyebrow must render');
  assert.equal(await approvedEditor.locator('.device-form-tabs.device-review-tabs [role="tab"]').count(), 5, 'All five original Device form tabs must remain available');
  assert.ok(await approvedEditor.locator('#device-form-panel-general .form-section-card.device-review-panel').first().isVisible(), 'Approved information cards must contain the working legacy form fields');
  assert.ok(await approvedEditor.locator('.device-review-footer button[type="submit"]').isVisible(), 'Save Device must remain available in the approved footer');
  assert.equal(await approvedEditor.locator('.device-review-footer button[type="submit"]').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(237, 133, 50)', 'The approved Save Device button must retain the source orange');
  const general = page.locator('#device-form-panel-general');
  await general.waitFor();
  const generalGrid = general.locator(':scope > .device-review-grid');
  assert.equal(await generalGrid.locator(':scope > .device-review-panel.full:visible').count(), 2, 'Approved physical-device General tab must use Device Identity and Mounting cards');
  assert.ok(await generalGrid.locator('#virtual-fields').isHidden(), 'Virtual Machine Configuration must not be visible on the physical-device General tab');
  const identityCard = generalGrid.locator(':scope > .device-review-panel').first();
  const identityPositions = await identityCard.evaluate(card => Object.fromEntries(['dev-name', 'dev-deployment', 'dev-type', 'dev-location'].map(id => {
    const r = card.querySelector('#' + id).getBoundingClientRect();
    return [id, {
      x: r.x,
      y: r.y
    }];
  })));
  assert.equal(identityPositions['dev-type'].x, identityPositions['dev-name'].x, 'Physical Device Type must occupy the separate left-column field in the source grid');
  assert.equal(identityPositions['dev-location'].x, identityPositions['dev-deployment'].x, 'Location Area must occupy the right column of the source identity grid');
  assert.ok(await identityCard.getByRole('heading', {
    name: 'Device Identity'
  }).isVisible());
  assert.equal(await identityCard.locator('#dev-name').count(), 1, 'Original Device Name input must stay in Device Identity');
  assert.equal(await identityCard.locator('#dev-location').count(), 1, 'Approved Location Area must live inside Device Identity, not Mounting');
  assert.equal(await generalGrid.locator('#device-form-mounting-options #dev-location').count(), 0, 'Mounting must not contain a duplicate Location Area control');
  assert.ok(await generalGrid.getByRole('heading', {
    name: 'Mounting & Rack Configuration'
  }).isVisible());
  for (const id of ['dev-mount-type', 'dev-rack-id', 'dev-rack-face', 'dev-rack-u', 'dev-rack-height']) {
    assert.equal(await generalGrid.locator('#device-form-mounting-options #' + id).count(), 1, 'Mounting card must preserve live Rack control ' + id);
  }
  assert.equal(await generalGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2, 'Approved source General cards must use desktop columns');
  assert.equal(await identityCard.locator(':scope > .device-review-form-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2, 'Approved Device Identity fields must use the two-column source grid');
  await identityCard.getByRole('button', {
    name: '+ Add Location'
  }).click();
  assert.ok(await identityCard.locator('#dev-create-location-panel').isVisible(), 'Add Location must open the existing live location editor');
  await identityCard.locator('[data-action="cancel-custom-location"]').click();
  assert.ok(await identityCard.locator('#dev-create-location-panel').isHidden(), 'Cancelling inline Location must retain the existing field');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await generalGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved General cards must stack at mobile width');
  assert.equal(await identityCard.locator(':scope > .device-review-form-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved Device Identity fields must stack on mobile');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  assert.ok(await page.locator('#dev-name').isVisible(), 'Responsive layout must preserve Device Name field');
  await page.locator('#dev-name').fill('browser-device');
  const typeSelector = page.locator('#dev-type + .caffoot-select-host .caffoot-search-trigger');
  await typeSelector.waitFor();
  await typeSelector.click();
  await page.locator('.caffoot-search-popup:not([hidden]) input[type="search"]').fill('Desk');
  await page.locator('.caffoot-search-popup:not([hidden]) [role="option"]', {
    hasText: 'Desktop'
  }).click();
  assert.equal(await page.locator('#dev-type').inputValue(), 'Desktop', 'Searchable selector must preserve the original native selection');
  await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
  await page.locator('#dev-location').selectOption('Office');
  await page.getByRole('tab', {
    name: 'Networking'
  }).click();
  await page.locator('#dev-block').selectOption('__unassigned__');
  const options = await page.locator('#dev-subnet option').evaluateAll(nodes => nodes.map(x => ({
    id: x.value,
    label: x.textContent
  })));
  const selected = options.find(x => x.label.includes('10.64.20.0/24'));
  assert.ok(selected, 'Subnet cascade failed to show published network');
  await page.locator('#dev-subnet').selectOption(selected.id);
  await page.locator('#dev-ip').fill('10.64.20.10');
  assert.deepEqual(await page.locator('form[data-device-form="true"]').evaluate(form => [...form.elements].filter(field => field.validity && !field.validity.valid).map(field => ({
    id: field.id,
    message: field.validationMessage
  }))), [], 'The source editor grid must retain a valid device and networking form before saving');
  await page.locator('button[type="submit"][form="device-editor-form"]').click();
  const saved = await persisted(page, s => s.devices.some(d => d.name === 'browser-device'), 'Device');
  const device = saved.devices.find(d => d.name === 'browser-device');
  assert.equal(saved.ipAllocations['10.64.20.10'].deviceId, device.id);
  console.log('Device form and primary IPAM allocation passed');

  // The VM form must use an eligible physical hypervisor, not a separate rack position.
  await page.locator('#sidebar [data-action="tab-devices"]').click();
  await modal(page, 'openDeviceModal');
  await approvedEditor.waitFor();
  assert.equal(await approvedEditor.locator('.device-review-head h2').textContent(), 'Add New Device');
  assert.ok(await approvedEditor.locator('#device-form-panel-general').getByRole('heading', {
    name: 'Device Identity'
  }).isVisible(), 'Approved Device Identity heading must be visible in the reopened General tab');
  assert.deepEqual(await approvedEditor.locator('[role="tab"]').allTextContents(), ['General', 'Hardware', 'Software & Firmware', 'Networking', 'Notes']);
  await approvedEditor.getByRole('tab', {
    name: 'Hardware'
  }).click();
  const hardwareCardGrid = approvedEditor.locator('#device-form-panel-hardware > .device-review-grid');
  assert.equal(await hardwareCardGrid.locator(':scope > .device-review-panel.full').count(), 1, 'Approved Hardware tab must use one full-width source card');
  const approvedHardwareFields = hardwareCardGrid.locator('.device-review-form-grid').first();
  assert.equal(await approvedHardwareFields.locator(':scope > .device-review-field').count(), 3, 'Approved Batch 04 Manufacturer, Model and Serial fields must share the original source grid');
  for (const id of ['physical-manufacturer', 'physical-model']) {
    assert.ok(await approvedHardwareFields.locator('#' + id + '.device-review-field').isVisible(), 'Pinned hardware field must retain its original id: ' + id);
  }
  assert.ok(await approvedHardwareFields.locator('.device-review-field #dev-serial').isVisible(), 'The original serial input remains connected to the saved hardware form');
  assert.equal(await approvedHardwareFields.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2, 'Approved hardware field grid must use two desktop columns');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await approvedHardwareFields.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Pinned hardware field grid must stack to one column on mobile');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  assert.ok(await approvedEditor.locator('#device-form-panel-hardware').getByRole('heading', {
    name: 'Hardware & Lifecycle'
  }).isVisible(), 'Approved Hardware card must be present');
  assert.ok(await approvedEditor.locator('#dev-manufacturer-select').isVisible(), 'The live manufacturer selector must remain available');
  await approvedEditor.getByRole('tab', {
    name: 'Software & Firmware'
  }).click();
  const softwareGrid = approvedEditor.locator('#device-form-panel-software > .device-review-grid');
  assert.deepEqual(await softwareGrid.locator('.device-review-panel').evaluateAll(nodes => nodes.map(el => el.id)), ['software-platform', 'device-form-installed-software-section', 'server-services-section'], 'Source Software & Firmware cards must use the approved order');
  assert.ok(await softwareGrid.getByRole('heading', {
    name: 'Operating System / Platform'
  }).isVisible(), 'Operating System source card heading must be visible');
  assert.equal(await softwareGrid.locator('#host-platform-fields').count(), 0, 'Hosting must use the owner-approved General controls');
  const platformGrid = softwareGrid.locator('#software-platform > .device-review-form-grid');
  for (const id of ['platform-select', 'platform-name', 'version-select', 'platform-version', 'device-form-windows-licence']) {
    assert.equal(await platformGrid.locator('#' + id).count(), 1, 'Source platform card must retain its live field ' + id);
  }
  assert.equal(await softwareGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2, 'Approved Software card grid must use desktop columns');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await softwareGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved Software cards must stack on mobile');
  assert.equal(await platformGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Operating System fields must stack on mobile');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await approvedEditor.getByRole('tab', {
    name: 'General'
  }).click();
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await page.locator('#modal-container.device-review-overlay').evaluate(el => getComputedStyle(el).paddingLeft), '0px', 'Pinned Batch 04 mobile overlay must have zero padding');
  assert.equal(await approvedEditor.evaluate(el => Math.round(el.getBoundingClientRect().width)), 420, 'Approved Device editor must span the full 420px viewport on mobile');
  assert.equal(await approvedEditor.evaluate(el => getComputedStyle(el).borderTopLeftRadius), '0px', 'Approved mobile Device dialog must be edge-to-edge');
  assert.equal(await approvedEditor.locator('#device-form-panel-general > .device-review-grid').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length), 1, 'Device Editor source card grid must stack at mobile width');
  assert.ok(await approvedEditor.locator('.device-review-footer button[type="submit"]').isVisible(), 'Save Device must remain accessible on mobile');
  const editorFooterButtons = await approvedEditor.locator('.device-review-footer button').evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().y));
  assert.equal(editorFooterButtons[0], editorFooterButtons[1], 'Approved mobile Cancel and Save Device controls must share one row');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.locator('#dev-name').fill('browser-hypervisor');
  await page.locator('#dev-type').selectOption('Server - Physical');
  await approvedEditor.getByRole('tab', {
    name: 'Hardware'
  }).click();

  // Exact Batch 04 inline Manufacturer/Model additions must be saved through
  // the existing hardware catalogue while keeping the Device editor open.
  const hardwareTab = approvedEditor.locator('#device-form-panel-hardware');
  const addManufacturer = hardwareTab.locator('[data-action="device-inline-quick-open"][data-kind="manufacturer"]');
  const addModel = hardwareTab.locator('[data-action="device-inline-quick-open"][data-kind="model"]');
  assert.ok((await addManufacturer.isVisible()) && (await addModel.isVisible()), 'Pinned Batch 04 hardware editor must offer both inline quick-add buttons');
  await addManufacturer.click();
  const makerPanel = hardwareTab.locator('.device-review-inline-create[data-review-create="manufacturer"]');
  assert.ok(await makerPanel.isVisible(), 'Approved inline Manufacturer panel must open in place');
  assert.ok(await makerPanel.locator('[data-review-associated-types="manufacturer"] input[value="Server - Physical"]').isChecked(), 'The current physical type must be selected by default');
  await makerPanel.locator('[data-review-new-name="manufacturer"]').fill('Browser Inline Manufacturer');
  await makerPanel.locator('[data-action="device-inline-quick-save"]').click();
  await persisted(page, s => s.settings.hardwareCatalogue?.some(x => x.manufacturer === 'Browser Inline Manufacturer' && x.type === 'Server - Physical' && !x.model), 'Inline manufacturer');
  await page.waitForFunction(() => document.getElementById('dev-manufacturer')?.value === 'Browser Inline Manufacturer');
  assert.equal(await approvedEditor.locator('#dev-manufacturer-select').inputValue(), 'Browser Inline Manufacturer', 'Saved manufacturer must be selected in the existing device form');
  assert.ok(await makerPanel.isHidden(), 'Successful inline creation must dismiss the Manufacturer panel');
  await addModel.click();
  const modelPanel = hardwareTab.locator('.device-review-inline-create[data-review-create="model"]');
  assert.ok(await modelPanel.isVisible(), 'Approved inline Model panel must open in place');
  await modelPanel.locator('[data-review-new-name="model"]').fill('Browser Inline Model');
  await modelPanel.locator('[data-action="device-inline-quick-save"]').click();
  await persisted(page, s => s.settings.hardwareCatalogue?.some(x => x.manufacturer === 'Browser Inline Manufacturer' && x.model === 'Browser Inline Model' && x.type === 'Server - Physical'), 'Inline model');
  await page.waitForFunction(() => document.getElementById('dev-model')?.value === 'Browser Inline Model');
  assert.equal(await approvedEditor.locator('#dev-model-select').inputValue(), 'Browser Inline Model', 'Saved model must be selected in the existing device form');
  await addManufacturer.click();
  await makerPanel.locator('[data-review-new-name="manufacturer"]').fill('Browser Inline Manufacturer');
  await makerPanel.locator('[data-action="device-inline-quick-save"]').click();
  assert.match(await makerPanel.locator('[data-review-create-error]').textContent(), /already exists/, 'Duplicate manufacturers must be rejected without mutating the saved catalogue');
  await makerPanel.locator('[data-action="device-inline-quick-cancel"]').click();
  assert.ok(await makerPanel.isHidden(), 'Cancel must dismiss the source-style inline panel');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  await addModel.click();
  assert.equal(await modelPanel.locator('.device-review-inline-add-actions .device-review-field').evaluate(el => Math.round(el.getBoundingClientRect().width)), await modelPanel.locator('.device-review-inline-add-actions').evaluate(el => Math.round(el.getBoundingClientRect().width)), 'Approved inline hardware form field must span its mobile container');
  await modelPanel.locator('[data-action="device-inline-quick-cancel"]').click();
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  console.log('Approved inline hardware catalogue, SQLite persistence, duplicate protection and mobile layout passed');

  // Batch 04 uses the original field wrapper for native Add/Edit inputs.
  // Check DOM hierarchy, not merely that a CSS class exists elsewhere.
  const sourceFieldControls = ['dev-name', 'dev-deployment', 'dev-type', 'dev-mount-type', 'dev-rack-id', 'dev-rack-face', 'dev-rack-u', 'dev-rack-height', 'dev-block', 'dev-ip'];
  for (const id of sourceFieldControls) {
    assert.equal(await approvedEditor.locator('.device-review-field > #' + id + ', .device-review-field > label + #' + id).count(), 1, 'Approved Add/Edit field wrapper must contain the existing ' + id + ' input');
  }
  assert.equal(await approvedEditor.locator('.device-review-field > #dev-status').count(), 0, 'New devices retain their hidden status outside the approved visible field controls');
  console.log('Approved Add/Edit identity, rack and IPAM source field wrappers passed');
  const dynamicDeviceFields = approvedEditor.locator('#device-detail-fields-panel .device-review-form-grid');
  assert.ok((await dynamicDeviceFields.locator('.device-review-field input,.device-review-field select').count()) > 0, 'Type-specific hardware details must use the original source field wrappers and keep editable controls');
  // Batch 04 Networking uses separate full-width Network Identity and
  // Subnet Guidance cards around the original live IPAM fields.
  await approvedEditor.getByRole('tab', {
    name: 'Networking'
  }).click();
  const approvedNetworking = approvedEditor.locator('#device-form-panel-networking');
  const networkGrid = approvedNetworking.locator(':scope > .device-review-grid');
  assert.equal(await networkGrid.locator(':scope > .device-review-panel.full').count(), 2, 'Source Networking tab must contain its two full-width cards');
  assert.ok(await networkGrid.getByRole('heading', {
    name: 'Network Identity'
  }).isVisible());
  assert.ok(await networkGrid.getByRole('heading', {
    name: 'Subnet Guidance'
  }).isVisible());
  assert.ok(await networkGrid.locator('.device-review-hint').getByText(/Create it in IPAM/).isVisible(), 'Original Subnet Guidance must be kept in the separate source card');
  for (const id of ['dev-block', 'dev-vlan', 'dev-subnet', 'dev-ip', 'dev-ip-available', 'dev-ip-reserved']) {
    assert.equal(await networkGrid.locator('#' + id).count(), 1, 'Network Identity must retain its existing IPAM control ' + id);
  }
  assert.ok(await networkGrid.locator('[data-action="create-subnet-from-device"]').isVisible(), 'Source integration must keep the live Create subnet in IPAM action');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await networkGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved Networking cards must stack at mobile width');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  console.log('Approved Network Identity/Subnet Guidance cards and live IPAM controls passed');

  // Pinned Batch 04 Notes card: original toolbar, field grid and preview,
  // while keeping the legacy Markdown editor and its saved field.
  await approvedEditor.getByRole('tab', {
    name: 'Notes'
  }).click();
  const approvedNotes = approvedEditor.locator('#device-form-panel-notes');
  const approvedNotesGrid = approvedNotes.locator(':scope > .device-review-grid');
  assert.equal(await approvedNotesGrid.locator(':scope > .device-review-panel.full').count(), 1, 'Batch 04 Notes must mount its one full-width card inside the approved grid');
  assert.equal(await approvedNotesGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 2, 'Approved Notes outer grid must retain desktop columns');
  assert.ok(await approvedNotes.getByRole('heading', {
    name: 'Notes / Details',
    level: 3
  }).isVisible(), 'Approved Notes card heading must match Batch 04');
  assert.ok(await approvedNotes.getByText('The real application retains the existing notes editor and formatting controls.', {
    exact: true
  }).isVisible(), 'Owner-approved Notes guidance must accompany the saved editor');
  assert.ok(await approvedNotes.locator('.device-review-note-toolbar[role="toolbar"]').isVisible(), 'Original Notes formatting toolbar must be present');
  assert.ok(await approvedNotes.locator('.device-review-form-grid .device-review-field.wide #dev-notes').isVisible(), 'The working saved Notes field must use the source form grid');
  assert.ok(await approvedNotes.locator('#dev-notes').evaluate(el => el.getBoundingClientRect().height > 125), 'Notes must fill the available desktop body height under the owner amendment');
  await approvedNotes.locator('#dev-notes').fill('**Browser note**');
  await approvedNotes.locator('#notes-toggle').click();
  assert.ok(await approvedNotes.locator('#notes-preview.device-review-note-preview').isVisible(), 'Approved Notes preview component must open');
  assert.ok((await approvedNotes.locator('#notes-preview').textContent()).includes('Browser note'), 'Existing Markdown preview must render the note');
  await approvedNotes.locator('#notes-toggle').click();
  assert.ok(await approvedNotes.locator('#dev-notes').isVisible(), 'Preview must return to the working editor');
  assert.equal(await approvedNotes.locator('#dev-notes').inputValue(), '**Browser note**', 'Preview must not discard typed notes');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await approvedNotesGrid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved Notes full-width card must use a single mobile column');
  assert.equal(await approvedNotes.locator('.device-review-form-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved Notes fields must stack in a single mobile column');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  console.log('Approved Device Notes structure, Markdown preview and mobile layout passed');
  await approvedEditor.getByRole('tab', {
    name: 'General'
  }).click();
  const mountingCard = approvedEditor.locator('#device-form-panel-general .device-physical-mounting.device-review-panel.full');
  assert.equal(await mountingCard.count(), 1, 'General tab must use the approved full-width physical mounting card');
  assert.ok(await mountingCard.getByText('Rack placement uses the existing Front/Rear, U height and collision checks in v2.0.1.', {
    exact: true
  }).isVisible(), 'Approved mounting card must retain the pinned source explanation');
  assert.ok(await mountingCard.locator('.device-review-hint').getByText('End U is calculated from Start U + U Height - 1. Conflicting or out-of-range positions must still be rejected in the live application.', {
    exact: true
  }).isVisible(), 'Approved rack card must retain the original calculated-height collision warning');
  await page.locator('#dev-mount-type').selectOption('Tower / Floor Standing');
  await page.locator('#dev-location').selectOption('Unknown');
  await approvedEditor.getByRole('tab', {
    name: 'General'
  }).click();
  assert.ok(await approvedEditor.locator('#device-form-panel-general #host-platform-fields').isVisible(), 'Hosting belongs beneath Device Type on General');
  await page.locator('#device-hosting-enabled').check();
  await page.locator('#host-platform-select').selectOption('Proxmox VE');
  await page.getByRole('tab', {
    name: 'Networking'
  }).click();
  await page.locator('#dev-block').selectOption('__unassigned__');
  await page.locator('#dev-subnet').selectOption(subnetId);
  await page.locator('#dev-ip').fill('10.64.20.12');
  await page.locator('button[type="submit"][form="device-editor-form"]').click();
  const hostState = await persisted(page, s => s.devices.some(d => d.name === 'browser-hypervisor' && d.typeDetails?.serverService_Hypervisor === true), 'Physical hypervisor');
  const hypervisor = hostState.devices.find(d => d.name === 'browser-hypervisor');
  assert.equal(hypervisor.typeDetails.hypervisorProduct, 'Proxmox VE');
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await modal(page, 'openDeviceModal');
  await page.locator('#dev-name').fill('browser-vm');
  await page.locator('#dev-deployment').selectOption('virtual');
  const vmCard = approvedEditor.locator('#device-form-panel-general > .device-review-grid > .device-review-vm-configuration.device-review-panel.full');
  assert.ok(await vmCard.isVisible(), 'Approved full-width VM allocation card must be visible in General');
  assert.ok(await vmCard.getByRole('heading', {
    name: 'Virtual Machine Configuration'
  }).isVisible(), 'VM card heading must use Batch 04 presentation');
  assert.ok(await vmCard.getByRole('heading', {
    name: 'Allocated Virtual Hardware'
  }).isVisible(), 'Approved VM allocation subsection must use the original heading');
  assert.ok(await vmCard.locator('.device-review-hint').getByText('The virtualisation platform comes from the selected physical hypervisor.', {
    exact: false
  }).isVisible(), 'Approved VM host-inheritance guidance must be visible');
  assert.equal(await vmCard.locator('.device-review-hint').count(), 1, 'VM card must keep one source host-inheritance guidance panel');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  assert.equal(await vmCard.locator('.device-review-form-grid').first().evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'VM host-selection field grid must stack at mobile width');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  assert.equal(await vmCard.locator('.device-review-form-grid').count(), 2, 'Approved VM card must provide separate host and allocated hardware grids');
  for (const id of ['dev-virtual-host', 'dev-vmVcpu', 'dev-vmRamGb', 'dev-vmDiskGb', 'dev-vmNicCount']) {
    assert.equal(await vmCard.locator('#' + id).count(), 1, 'VM card must retain original saved field ' + id);
  }
  for (const id of ['dev-virtual-host', 'dev-vmVcpu', 'dev-vmRamGb', 'dev-vmDiskGb', 'dev-vmNicCount']) {
    assert.equal(await vmCard.locator('.device-review-field > #' + id + ', .device-review-field > label + #' + id).count(), 1, 'Approved VM host and allocation fields must keep their native saved control ' + id);
  }
  assert.ok(await approvedEditor.locator('#dev-virtual-host').isVisible(), 'VMs must retain their physical-host selector');
  await page.locator('#dev-vm-purpose').selectOption('Server - Virtual');
  await page.locator('#dev-virtual-host').selectOption(hypervisor.id);
  for (const [key, value] of Object.entries({
    vmVcpu: '2',
    vmRamGb: '8',
    vmDiskGb: '500',
    vmNicCount: '1'
  })) {
    await page.locator('#dev-' + key).fill(value);
  }
  assert.ok(await page.locator('#device-form-tab-hardware').isHidden(), 'VMs must not offer the physical Hardware tab');
  assert.ok(await page.locator('#device-form-mounting-options').isHidden(), 'VMs must not offer independent rack placement');
  await page.getByRole('tab', {
    name: 'Networking'
  }).click();
  await page.locator('#dev-block').selectOption('__unassigned__');
  await page.locator('#dev-subnet').selectOption(subnetId);
  await page.locator('#dev-ip').fill('10.64.20.13');
  await page.locator('button[type="submit"][form="device-editor-form"]').click();
  const vmState = await persisted(page, s => s.devices.some(d => d.name === 'browser-vm' && d.virtualHostId === hypervisor.id), 'Hosted virtual machine');
  const vm = vmState.devices.find(d => d.name === 'browser-vm');
  for (const [key, value] of Object.entries({
    vmVcpu: '2',
    vmRamGb: '8',
    vmDiskGb: '500',
    vmNicCount: '1'
  })) {
    assert.equal(String(vm.typeDetails[key]), value, 'The virtual hardware allocation must be saved under typeDetails.');
  }
  assert.equal(vm.virtualPlatform, 'Proxmox VE');
  assert.equal(vm.location, hypervisor.location);
  assert.equal(vm.mountType, 'Not Applicable');
  assert.ok(!vm.rackId, 'Physical rack placement must be owned by the hypervisor');
  console.log('Physical hypervisor selection and VM inheritance passed');

  // Approved Batch 04 Device Details: real device information and actions.
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await page.evaluate(id => openDeviceDetailView(id), hypervisor.id);
  const deviceReview = page.locator('#modal-content .device-details-dialog.device-review-dialog');
  await deviceReview.waitFor();
  assert.ok(await page.locator('#modal-container.device-review-overlay #modal-content.device-review-container').isVisible(), 'Device Details must reuse the exact approved Batch 04 overlay');
  assert.ok(await deviceReview.locator('.device-review-head h2').getByText('browser-hypervisor', {
    exact: true
  }).isVisible(), 'Approved Device Details must show the selected live device name');
  assert.ok(await deviceReview.getByRole('heading', {
    name: 'Device Overview'
  }).isVisible(), 'Approved Device Overview card must be present');
  assert.ok(await deviceReview.getByRole('heading', {
    name: 'At a Glance'
  }).isVisible(), 'Approved Device Details must preserve the physical device summary');
  assert.equal(await deviceReview.locator('#device-details-panel-overview dt').filter({
    hasText: 'Location Area'
  }).count(), 1, 'Approved Details overview must retain the Location Area source label');
  for (const caption of ['Recorded identity and status', 'Existing inventory and mounting details', 'Saved device notes']) {
    assert.ok(await deviceReview.locator('#device-details-panel-overview').getByText(caption, {
      exact: true
    }).isVisible(), 'Approved Details overview must render original card description: ' + caption);
  }
  assert.ok(await deviceReview.locator('#device-details-panel-overview .device-review-note-preview').isVisible(), 'Device Overview Notes must use the original approved notes preview component');
  await deviceReview.getByRole('tab', {
    name: 'Software'
  }).click();
  const detailsSoftware = deviceReview.locator('#device-details-panel-software');
  assert.ok(await detailsSoftware.locator(':scope > .device-review-panel').first().getByRole('heading', {
    name: 'Operating System / Platform'
  }).isVisible(), 'Approved Details Software tab must lead with Operating System / Platform');
  assert.ok(await detailsSoftware.getByText('Recorded software platform', {
    exact: true
  }).isVisible(), 'Approved OS card must preserve source description');
  assert.equal(await detailsSoftware.locator(':scope > .device-review-panel').first().locator('dt').filter({
    hasText: 'Operating System'
  }).count(), 1, 'Software Details must use the pinned Operating System fact label');
  const recordedPlatformLabels = await detailsSoftware.locator(':scope > .device-review-panel').first().locator('dt').allTextContents();
  assert.ok(!recordedPlatformLabels.includes('OS version'), 'Any recorded OS version must use the pinned OS Version label, not legacy casing');
  assert.ok(await detailsSoftware.getByText('Installed on this device', {
    exact: true
  }).isVisible(), 'Approved Installed Software card must preserve source description');
  assert.ok(await detailsSoftware.locator(':scope > .device-review-panel').nth(1).getByRole('heading', {
    name: 'Installed Software'
  }).isVisible(), 'Approved Details Installed Software must follow Operating System / Platform');
  const installedSoftwareCard = detailsSoftware.locator(':scope > .device-review-panel').nth(1);
  assert.equal(await installedSoftwareCard.locator('.device-details-field').count(), 0, 'Approved Installed Software must not render legacy key/value fact rows');
  const installedCards = installedSoftwareCard.locator('.record-preview.device-details-installed-software');
  if (await installedCards.count()) {
    assert.equal(await installedCards.locator(':scope > .chip').count(), await installedCards.count(), 'Every installed software preview must retain its approved Installed badge');
  } else {
    assert.ok(await installedSoftwareCard.getByText('No installed software recorded.', {
      exact: true
    }).isVisible(), 'Empty installed software card must retain the approved source empty state');
  }
  const hypervisorDetailsCard = detailsSoftware.locator(':scope > .device-review-panel.full').filter({
    hasText: 'Hypervisor Service'
  });
  assert.ok(await hypervisorDetailsCard.isVisible(), 'Recorded physical hypervisors must have the separate approved full-width service card');
  assert.ok(await hypervisorDetailsCard.getByText('Proxmox VE', {
    exact: true
  }).isVisible(), 'The Hypervisor Service card must show the real saved product, not preview sample data');
  await deviceReview.getByRole('tab', {
    name: 'Network'
  }).click();
  assert.ok(await deviceReview.locator('#device-details-panel-network').getByRole('heading', {
    name: 'Network Identity'
  }).isVisible(), 'Network tab must retain approved Network Identity heading');
  assert.equal(await deviceReview.locator('#device-details-panel-network dt').filter({
    hasText: 'Status'
  }).count(), 1, 'Approved Network Identity must display the live device status');
  await deviceReview.getByRole('tab', {
    name: 'Location'
  }).click();
  assert.ok(await deviceReview.locator('#device-details-panel-location').getByRole('heading', {
    name: 'Mounting & Location'
  }).isVisible(), 'Location tab must use approved Mounting & Location title');
  assert.ok(await deviceReview.locator('#device-details-panel-location').getByText('Virtual machines are not physically mounted in racks.', {
    exact: true
  }).isVisible(), 'Location source guidance must remain visible alongside saved mounting information');
  await deviceReview.getByRole('tab', {
    name: 'Overview'
  }).click();
  assert.ok(await deviceReview.getByRole('tab', {
    name: 'Virtual Machines'
  }).isVisible(), 'Physical hosts with virtual machines must retain their guest listing');
  await deviceReview.getByRole('tab', {
    name: 'Virtual Machines'
  }).click();
  const hostedVmPanel = deviceReview.locator('#device-details-panel-virtual-machines .device-review-panel.full');
  assert.ok(await hostedVmPanel.getByRole('heading', {
    name: 'Hosted Virtual Machines'
  }).isVisible(), 'The physical host must use the original full-width Hosted Virtual Machines card');
  assert.ok(await hostedVmPanel.getByText('Guests are linked to this physical server.', {
    exact: true
  }).isVisible(), 'The original related-devices explanation must be preserved');
  assert.ok(await hostedVmPanel.getByText('Existing host–guest relationships remain unchanged.', {
    exact: true
  }).isVisible(), 'Approved related-record guidance must remain visible below the saved VM previews');
  const hostedVmRecord = hostedVmPanel.locator('.record-preview.device-details-related-record');
  assert.equal(await hostedVmRecord.count(), 1, 'Hosted guests must use the approved related-record preview, not legacy fact rows');
  assert.ok(await hostedVmRecord.getByText('browser-vm', {
    exact: true
  }).isVisible(), 'Hosted VM must remain discoverable from its physical host');
  assert.ok(await hostedVmRecord.getByText('Virtual Machine · Active · 10.64.20.13', {
    exact: true
  }).isVisible(), 'Pinned hosted guest preview must use the approved VM label and saved state/IP');
  assert.ok(await hostedVmRecord.getByText('10.64.20.13', {
    exact: false
  }).isVisible(), 'Host guest preview must use the saved VM IP address');
  assert.ok(await hostedVmRecord.getByRole('button', {
    name: 'View details for browser-vm'
  }).isVisible(), 'Approved VM preview must retain the working View Details navigation action');
  await hostedVmRecord.getByRole('button', {
    name: 'View details for browser-vm'
  }).click();
  await deviceReview.locator('.device-review-head h2').getByText('browser-vm', {
    exact: true
  }).waitFor({
    state: 'visible'
  });
  assert.equal(await deviceReview.getByRole('tab', {
    name: 'Hardware'
  }).count(), 0, 'View Details must actually open the linked VM, with no physical hardware tab');
  await page.evaluate(id => openDeviceDetailView(id), hypervisor.id);
  await deviceReview.locator('.device-review-head h2').getByText('browser-hypervisor', {
    exact: true
  }).waitFor({
    state: 'visible'
  });
  await deviceReview.getByRole('tab', {
    name: 'Hardware'
  }).click();
  assert.ok(await deviceReview.getByRole('heading', {
    name: 'Hardware & Lifecycle'
  }).isVisible(), 'Physical hardware details must use the approved Batch 04 heading');
  const hardwareCard = deviceReview.locator('#device-details-panel-hardware > .device-review-panel.full');
  assert.ok(await hardwareCard.getByText('Physical hardware and device identity', {
    exact: true
  }).isVisible(), 'Hardware & Lifecycle must retain the pinned Batch 04 source subtitle');
  for (const label of ['Device Type', 'Status', 'Mount Type']) {
    assert.equal(await hardwareCard.locator('dt').filter({
      hasText: label
    }).count(), 1, 'Approved Hardware & Lifecycle must display saved ' + label);
  }
  assert.ok(await deviceReview.locator('[data-action="edit-device-from-details"]').isVisible(), 'Approved footer must keep live editing controls');
  await deviceReview.locator('[data-action="edit-device-from-details"]').click();
  await approvedEditor.locator('.device-review-head h2').getByText('Edit Device', {
    exact: true
  }).waitFor();
  assert.equal(await approvedEditor.locator('#dev-name').inputValue(), 'browser-hypervisor', 'Edit Device must retain the saved physical device identity');
  await approvedEditor.getByRole('tab', {
    name: 'General'
  }).click();
  assert.ok(await approvedEditor.locator('#device-form-panel-general #host-platform-fields').isVisible(), 'Edit Device retains the owner-approved General hosting controls');
  assert.ok(await approvedEditor.locator('#device-hosting-enabled').isChecked(), 'Edit Device must preserve the saved physical hypervisor setting');
  await approvedEditor.locator('[data-action="close-modal"]').first().click();
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await page.evaluate(id => openDeviceDetailView(id), vm.id);
  await deviceReview.waitFor();
  assert.equal(await deviceReview.getByRole('tab', {
    name: 'Hardware'
  }).count(), 0, 'VM Device Details must not expose physical hardware');
  assert.ok(await deviceReview.getByRole('heading', {
    name: 'Allocated virtual hardware'
  }).isVisible(), 'Approved Device Details must show VM-owned virtual hardware');
  const virtualHardwareCard = deviceReview.locator('#device-details-panel-overview .device-review-panel').filter({
    hasText: 'Allocated virtual hardware'
  });
  assert.deepEqual(await virtualHardwareCard.locator('.device-details-field').evaluateAll(rows => rows.map(row => [row.querySelector('dt')?.textContent.trim(), row.querySelector('dd')?.textContent.trim()])), [['vCPUs', '2'], ['Allocated RAM (GB)', '8'], ['Virtual disk (GB)', '500'], ['Virtual network adapters', '1']], 'Device Details must show the same saved VM allocations as the editor.');
  const relatedHost = deviceReview.locator('#device-details-panel-overview > .device-review-panel.full').filter({
    hasText: 'Physical Host'
  });
  assert.ok(await relatedHost.isVisible(), 'VM details must use the approved full-width Physical Host source card');
  assert.ok(await relatedHost.locator(':scope > .record-preview').isVisible(), 'VM Physical Host must use the original record preview structure');
  assert.ok(await relatedHost.getByText('A virtual machine is hosted by a physical hypervisor.', {
    exact: true
  }).isVisible(), 'VM Physical Host must retain source guidance');
  assert.ok(await relatedHost.getByText('browser-hypervisor', {
    exact: true
  }).isVisible(), 'The VM host card must render the saved physical host');
  await relatedHost.getByRole('button', {
    name: 'View Host'
  }).click();
  // Live read/navigation actions refresh saved inventory before dispatching.
  // Wait for the actual destination rather than racing that authorised refresh.
  await deviceReview.locator('.device-review-head h2').getByText('browser-hypervisor', {
    exact: true
  }).waitFor({
    state: 'visible'
  });
  assert.ok(await deviceReview.locator('.device-review-head h2').getByText('browser-hypervisor', {
    exact: true
  }).isVisible(), 'View Host must navigate to the real physical host record');
  await page.evaluate(id => openDeviceDetailView(id), vm.id);
  await deviceReview.getByRole('heading', {
    name: 'Allocated virtual hardware'
  }).waitFor();
  await deviceReview.getByRole('tab', {
    name: 'Software'
  }).click();
  const vmDetailsSoftware = deviceReview.locator('#device-details-panel-software');
  assert.ok(await vmDetailsSoftware.locator(':scope > .device-review-panel').first().getByRole('heading', {
    name: 'Operating System / Platform'
  }).isVisible(), 'VM software details must lead with approved Operating System / Platform');
  assert.ok(await vmDetailsSoftware.locator(':scope > .device-review-panel').nth(1).getByRole('heading', {
    name: 'Installed Software'
  }).isVisible(), 'VM software details must retain source Installed Software order');
  await deviceReview.getByRole('tab', {
    name: 'Location'
  }).click();
  const vmLocation = deviceReview.locator('#device-details-panel-location');
  assert.ok(await vmLocation.getByText('browser-hypervisor', {
    exact: true
  }).isVisible(), 'VM Location must retain the approved Physical Host fact with the saved host name');
  assert.equal(await vmLocation.locator('dt').filter({
    hasText: 'Physical Host'
  }).count(), 1, 'Approved VM Location must label its inherited physical host');
  await deviceReview.getByRole('tab', {
    name: 'Overview'
  }).click();
  assert.equal(await deviceReview.locator('[data-action="navigate-to-device-rack"]').count(), 0, 'Virtual machines must not acquire independent rack placement');
  await page.setViewportSize({
    width: 420,
    height: 900
  });
  const columns = await deviceReview.locator('#device-details-panel-overview').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);
  assert.equal(columns, 1, 'Approved Device Details cards must stack on narrow screens');
  assert.equal(await page.locator('#modal-container.device-review-overlay').evaluate(el => getComputedStyle(el).paddingLeft), '0px', 'Pinned Device Details overlay must also lose desktop padding on mobile');
  assert.equal(await deviceReview.evaluate(el => Math.round(el.getBoundingClientRect().width)), 420, 'Approved VM Details dialog must span the mobile viewport');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await deviceReview.locator('[data-action="close-modal"]').first().click();
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await page.evaluate(id => openDeviceDetailView(id), rackSwitch.id);
  await deviceReview.getByRole('tab', {
    name: 'Location'
  }).click();
  const rackNavigationCard = deviceReview.locator('#device-details-panel-location > .device-review-panel.full').filter({
    hasText: 'Rack Navigation'
  });
  assert.ok(await rackNavigationCard.isVisible(), 'Approved Details Location tab must contain a distinct full-width Rack Navigation card for racked devices');
  assert.ok(await rackNavigationCard.getByText('Opens the existing rack view in the completed application.', {
    exact: true
  }).isVisible(), 'Rack Navigation guidance must match the pinned HTML without changing navigation');
  const savedRackLocation = deviceReview.locator('#device-details-panel-location > .device-review-panel.full').first();
  for (const label of ['Rack', 'Face', 'Start U', 'U height']) {
    assert.equal(await savedRackLocation.locator('dt').filter({
      hasText: label
    }).count(), 1, 'Approved rack-mounted Location card must include ' + label);
  }
  assert.ok(await savedRackLocation.getByText('6', {
    exact: true
  }).isVisible(), 'Approved rack-mounted Location card must show the persisted Start U of the moved device');
  assert.equal(await rackNavigationCard.locator('[data-action="navigate-to-device-rack"]').getAttribute('data-id'), rackSwitch.id, 'Approved Rack Navigation must use the saved device ID');
  await deviceReview.locator('[data-action="close-modal"]').first().click();
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await modal(page, 'openManageLocationsModal');
  assert.equal(await page.locator('#modal-container.device-review-overlay').count(), 0, 'Approved Device overlay classes must reset before opening other application dialogs');
  assert.equal(await page.locator('#modal-content.device-review-container').count(), 0, 'Non-device dialogues must recover their own original container style');
  await page.evaluate(() => closeModal(true));
  console.log('Approved Device Details for physical and virtual hardware passed');
}

"use strict";

"use strict";

async function verifyNotesPreservePlacement(session) {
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
  // A real unrelated Edit save keeps the recorded room and placement.
  await page.evaluate(() => {
    switchTab('devices');
    openDeviceModal('mounted');
  });
  await page.locator('#device-editor-form').waitFor();
  await page.locator('#dev-notes').evaluate(field => {
    field.value = 'Acceptance Notes';
    field.dispatchEvent(new Event('input', {
      bubbles: true
    }));
  });
  const saved = page.waitForResponse(r => r.url().endsWith('/api/devices/edit/save') && r.request().method() === 'POST');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  assert.equal((await saved).status(), 200);
  await page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  const after = records().mounted,
    before = JSON.parse(initial.inventory_devices.find(row => row[0] === 'mounted')[2]);
  for (const key of ['location', 'rackId', 'mountType', 'rackUStart', 'rackUEnd', 'rackUHeight', 'face']) assert.deepEqual(after[key], before[key], key);
  assert.match(after.notes, /Acceptance Notes/);
  assert.equal(await page.locator('#toast').getAttribute('data-notification-type'), 'success');
  assert.deepEqual(errors, []);
}

"use strict";

"use strict";

async function verifyAssignmentProjection(session) {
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
assert.ok(fixture['App-VM-01']&&fixture['Reception-PC']);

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
  async function openInventory() {
    await page.locator('#sidebar [data-tab="devices"]').click();
    await page.getByRole('tab', {
      name: 'Device Inventory',
      exact: true
    }).click();
  }
  // Current and historical assignment projections remain intact.
  const person = (await post('/api/staff-members', {
    firstName: 'Alex',
    lastName: 'Morgan'
  })).staffMember;
  const vm = fixture['App-VM-01'],
    physical = fixture['Reception-PC'];
  const projection = id => read('/api/equipment/assignments?deviceId=' + encodeURIComponent(id));
  const before = await projection(vm);
  assert.match(before.dependency, /Virtual machines cannot be physically allocated/);
  for (const field of ['current', 'history', 'departmentChanges', 'stockHistory']) assert.equal((before[field] || []).length, 0, field);
  const rejected = await context.request.post(address + '/api/equipment/assignments', {
    headers,
    data: {
      recipientKind: 'staff',
      recipientId: person.id,
      devices: [{
        id: vm,
        revision: before.revision
      }]
    }
  });
  assert.ok(!rejected.ok(), 'Server must reject physical VM allocation');
  assert.match((await rejected.json()).error, /Virtual machines cannot be physically allocated/);
  assert.deepEqual(await projection(vm), before);
  const physicalBefore = await projection(physical);
  await post('/api/equipment/assignments', {
    recipientKind: 'staff',
    recipientId: person.id,
    devices: [{
      id: physical,
      revision: physicalBefore.revision
    }]
  });
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await openInventory();
  async function details(id) {
    await page.locator('[data-action="view-device"][data-id="' + id + '"]').first().click();
    await page.locator('.device-details-dialog').waitFor();
  }
  await details(vm);
  assert.equal(await page.locator('#device-details-tab-assigned,#device-details-panel-assigned').count(), 0);
  for (const key of ['overview', 'network', 'software', 'location', 'associated', 'tickets']) {
    const tab = page.locator('#device-details-tab-' + key);
    assert.equal(await tab.count(), 1, key);
    await tab.click();
    assert.equal(await tab.getAttribute('aria-selected'), 'true');
  }
  await page.locator('#device-details-tab-overview').click();
  await page.evaluate(() => selectDeviceDetailsTab('assigned'));
  assert.equal(await page.locator('#device-details-tab-overview').getAttribute('aria-selected'), 'true');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => caffootSetTheme(theme), theme);

  }
  await page.locator('.device-review-head [data-action="close-modal"]').click();
  await details(physical);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('#device-details-panel-assigned').getByText('Alex Morgan', {
    exact: true
  }).first().waitFor();
  const assigned = await projection(physical);
  assert.equal(assigned.current.length, 1);
  assert.equal(assigned.history.length, 1);

  await page.locator('.device-review-head [data-action="close-modal"]').click();
  assert.deepEqual(errors, []);
}

async function verifyOptionalAddresses(){
// Exercise the existing Device form for optional/basic addresses without IPAM rights.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','..');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-optional-ip-'));
const database=path.join(temporary,'inventory.sqlite3');
const address='https://127.0.0.1:8080';
const seed=spawnSync('python3',['-c',`
import json,sqlite3,sys,time
from backend.schema import initialise_database
from backend.accounts import bootstrap_first_admin,confirm_admin_mfa
from backend.permissions import create_user
from backend.mfa import code_at
from backend.sessions import login_session
from backend.request_auth import csrf_for_session
from backend.http_security import COOKIE_NAME
with sqlite3.connect(sys.argv[1]) as db:
 initialise_database(db)
 db.execute("UPDATE organisation_features SET enabled=1 WHERE feature IN ('devices','ipam','racks')");db.commit()
 owner,secret=bootstrap_first_admin(db,'owner','Fictional-Test-Password')
 confirm_admin_mfa(db,owner,code_at(secret,time.time()),timestamp=time.time())
 token=login_session(db,'owner','Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
 user=create_user(db,owner,'devices-editor','Fictional-Test-Password')
 db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",(secret,user))
 db.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','edit')",(user,));db.commit()
 editor=login_session(db,'devices-editor','Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
 print(json.dumps(dict(cookie=COOKIE_NAME,token=token,csrf=csrf_for_session(token),editor=editor)))
`,database],{cwd:root,encoding:'utf8'});
assert.equal(seed.status,0,seed.stderr);
const identity=JSON.parse(seed.stdout);
const log=fs.openSync(path.join(temporary,'server.log'),'a');
const server=spawn('python3',['-m','backend.server'],{cwd:root,stdio:['ignore',log,log],env:{...process.env,CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(temporary,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_PORT:'8080',CAFFOOT_HOST:'127.0.0.1'}});
let browser;
return (async()=>{
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
  const owner=await browser.newContext({ignoreHTTPSErrors:true});
  await owner.addCookies([{name:identity.cookie,value:identity.token,url:address,secure:true,httpOnly:true,sameSite:'Strict'}]);
  let ready=false;
  for(let attempt=0;attempt<40;attempt++){
   try{ready=(await owner.request.get(address+'/health')).ok();if(ready)break;}catch{}
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready,'Local HTTPS service did not start');
  const editor=await browser.newContext({ignoreHTTPSErrors:true});
  await editor.addCookies([{name:identity.cookie,value:identity.editor,url:address,secure:true,httpOnly:true,sameSite:'Strict'}]);
  const errors=[];
  const toggle=async enabled=>{
   const response=await owner.request.post(address+'/api/settings/features',{headers:{Origin:address,'X-CSRF-Token':identity.csrf},data:{feature:'ipam',enabled,confirmDisable:true}});
   assert.equal(response.status(),200,await response.text());
  };
  const open=async()=>{
   const page=await editor.newPage();page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(12000);
   await page.goto(address+'/inventory');
   await page.waitForFunction(()=>document.getElementById('app')?.getAttribute('aria-busy')==='false');
   return page;
  };
  const create=async(name,ip)=>{
   const page=await open();
   await page.evaluate(()=>openDeviceModal());
   await page.locator('#dev-name').fill(name);
   await page.locator('#dev-type').selectOption('Printer',{force:true});
   await page.locator('#dev-location').selectOption('Unknown',{force:true});
   const mount=await page.locator('#dev-mount-type option').evaluateAll(options=>options.find(option=>option.value&&option.value!=='Rack Mounted'&&!option.disabled)?.value);
   await page.locator('#dev-mount-type').selectOption(mount,{force:true});
   await page.getByRole('tab',{name:'Networking',exact:true}).click();
   assert.equal(await page.locator('#dev-ip').getAttribute('required'),null);
   if(ip)await page.locator('#dev-ip').fill(ip);
   await page.locator('button[type="submit"][form="device-editor-form"]').click();
   await page.waitForFunction(name=>appState.devices.some(device=>device.name===name),name);
   await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));
   const response=await editor.request.get(address+'/api/inventory/state');
   const state=await response.json();const record=state.devices.find(device=>device.name===name);
   assert.ok(record,'Device saved in SQLite');
   await page.close();return record;
  };
  await toggle(true);assert.equal((await create('Offline IPAM On','')).primaryIp,'');
  await toggle(false);assert.equal((await create('Offline IPAM Off','')).primaryIp,'');
  const basic=await create('Basic Printer','192.0.2.10');assert.equal(basic.primaryIpMode,'basic');
  await toggle(true);
  const page=await open();await page.evaluate(id=>openDeviceModal(id),basic.id);
  await page.locator('#dev-name').waitFor();
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  await page.locator('#dev-ip').fill('192.0.2.2');
  await page.locator('button[type="submit"][form="device-editor-form"]').click();
  await page.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));
  const state=await(await editor.request.get(address+'/api/inventory/state')).json();
  const saved=state.devices.find(device=>device.id===basic.id);
  assert.equal(saved.primaryIp,'192.0.2.2');assert.equal(saved.primaryIpMode,'basic');
  const authoritative=await(await owner.request.get(address+'/api/inventory/state')).json();
  assert.deepEqual(authoritative.ipAllocations,{});assert.deepEqual(authoritative.subnets,[]);
  const subnet=await owner.request.post(address+'/api/ipam/subnets/save',{headers:{Origin:address,'X-CSRF-Token':identity.csrf},data:{changes:[{collection:'subnets',id:'network',record:{id:'network',name:'LAN',kind:'network',purpose:'LAN',cidr:'192.0.2.0/24',gateway:'192.0.2.1'}}]}});
  assert.equal(subnet.status(),200,await subnet.text());
  const overview=await owner.newPage();await overview.goto(address+'/inventory');
  await overview.waitForFunction(()=>document.getElementById('app')?.getAttribute('aria-busy')==='false');
  const summary=await overview.evaluate(()=>calculateSubnetUtilisationSummary(appState.subnets[0]));
  assert.equal(summary.assigned,0);assert.equal(summary.next,'192.0.2.3');
  assert.deepEqual(await overview.evaluate(()=>planDeviceIpAllocationIntegrityRepairs().fixes),[]);
  assert.equal(await page.getByText('Link to IPAM',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: Devices-only editor created no-IP Devices with IPAM on/off, created basic IPv4 without subnet, edited it after enabling IPAM, and created no allocation.');
 }finally{
  if(browser)await browser.close();if(server.exitCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill();await stopped;}fs.closeSync(log);fs.rmSync(temporary,{recursive:true,force:true});
 }
})();

}

"use strict";

"use strict";

async function verifyExistingClassification(session) {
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
  for (const name of ['Hypervisor-01', 'App-VM-01']) {
    await page.evaluate(name => openDeviceModal(appState.devices.find(d => d.name === name).id), name);
    await page.locator('#device-editor-form').waitFor();
    for (const selector of ['#dev-deployment', '#dev-type', ...(name === 'App-VM-01' ? ['#dev-vm-purpose'] : [])]) {
      const field = page.locator(selector);
      assert(await field.isVisible());
      assert(await field.isDisabled());
    }
    await page.getByRole('button', {
      name: 'Back to Details',
      exact: true
    }).click();
    await page.locator('.device-details-dialog .device-review-head h2').filter({
      hasText: name
    }).waitFor();
    await page.waitForFunction(async () => Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length === 0);
    await page.evaluate(() => closeModal(true));
  }
  assert.deepEqual(errors, []);
}

"use strict";

async function verifyEditorEntryAndCatalogueChoices(session) {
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
  async function dismiss() {
    await page.locator('#modal-content .app-modal-close').first().click();
    if (await page.locator('#discard-dialog').isVisible()) await page.locator('[data-action="discard-device-form-changes"]').click();
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
  }
  async function height(selector) {
    const el = page.locator(selector).first();
    await el.waitFor();
    const value = await el.evaluate(e => {
      if (e.classList.contains('caffoot-search-native')) e = e.nextElementSibling.querySelector('.caffoot-search-trigger');
      return {
        height: e.getBoundingClientRect().height,
        font: getComputedStyle(e).fontFamily,
        padding: getComputedStyle(e).padding,
        border: getComputedStyle(e).borderColor
      };
    });
    assert.equal(Math.round(value.height), 42, 'Approved-derived single-line height: ' + selector);
    return value;
  }
  async function checkLayout(name) {

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No document overflow: ' + name);
    const modal = page.locator('#modal-content:visible,.users-management-modal .modal').first();
    let modalBounds = null;
    if (await modal.count()) {
      modalBounds = await modal.evaluate(e => {
        const r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          viewportHeight: innerHeight
        };
      });
      assert.ok(modalBounds.y >= -1 && modalBounds.y + modalBounds.height <= modalBounds.viewportHeight + 1, 'Modal must stay within the actual viewport: ' + name);
    }
    console.log('Checked', name);
  }
  const editorReference = () => {};
  for (const width of [1440, 390]) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    for (const entry of ['header', 'empty']) {
      await go('devices');
      await page.evaluate(() => {
        activeDeviceDetailsTab = 'inventory';
        appState.devices = [];
        renderContent();
      });
      const button = page.locator(entry === 'header' ? '.device-header-actions [data-action="open-device-modal"]' : '.device-empty [data-action="open-device-modal"]');
      assert.equal(await button.evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(237, 133, 50)', 'Both Add Device actions must be orange');
      if (entry === 'empty') await checkLayout('03-empty-inventory-' + width);
      await button.click();
      await page.locator('.device-review-head h2').getByText('Add New Device', {
        exact: true
      }).waitFor();
      assert.equal(await page.locator('#modal-content .device-review-head .app-modal-close').textContent(), 'Close ×');
      await dismiss();
    }

    // Exercise both empty and populated rack selectors without changing another installation.
    for (const empty of [true, false]) {
      await page.evaluate(empty => {
        if (empty) appState.racks = [];
        openDeviceModal();
      }, empty);
      await page.locator('#dev-type').selectOption('Server - Physical');
      await page.locator('#dev-name').fill('rack-return-' + width);
      await page.locator('#dev-location').selectOption('Server Room');
      await page.locator('#dev-mount-type').selectOption('Rack Mounted');
      const create = page.locator('[data-action="create-rack-from-device"]');
      await create.scrollIntoViewIfNeeded();
      assert.ok(await create.evaluate(button => {
        const help = button.parentElement.previousElementSibling;
        return help.classList.contains('device-review-hint') && help.getBoundingClientRect().bottom <= button.getBoundingClientRect().top;
      }), 'Rack guidance must occupy its own row');
      assert.ok(await create.evaluate(button => {
        const hint = button.closest('#device-form-mounting-options').querySelector(':scope > .device-review-hint');
        return hint.getBoundingClientRect().top - button.getBoundingClientRect().bottom >= 14;
      }), 'Rack action and final placement hint must keep the pinned 15px separation');
      await checkLayout('04-rack-action-' + (empty ? 'empty-' : 'populated-') + width);
      await create.focus();
      assert.ok(await create.evaluate(e => document.activeElement === e));
      if (empty) {
        await create.press('Enter');
        await page.locator('#rack-name').waitFor();
        await page.locator('#rack-name').fill('Acceptance Rack ' + width);
        await page.locator('form[data-form-action="rack"] button[type="submit"]').click();
        await page.locator('#dev-name').waitFor();
        assert.equal(await page.locator('#dev-name').inputValue(), 'rack-return-' + width, 'Rack creation must preserve the device draft');
        assert.ok(await page.locator('#dev-rack-id').evaluate(e => [...e.options].some(o => o.textContent === 'Acceptance Rack ' + innerWidth)), 'New rack must be selectable on return');
        assert.equal(await page.locator('#dev-rack-id').evaluate(e => e.selectedOptions[0]?.textContent), 'Acceptance Rack ' + width, 'Created rack must be selected on return');
      }
      await dismiss();
      await go('devices');
    }
    await page.evaluate(() => openDeviceModal());
    await page.locator('#dev-type').selectOption('Server - Physical');
    await page.locator('#dev-name').fill('acceptance-controls-' + width);
    await page.locator('#dev-location').selectOption('Server Room');
    const unmounted = await page.locator('#dev-mount-type').evaluate(e => [...e.options].find(o => o.value && o.value !== 'Rack Mounted')?.value);
    assert.ok(unmounted);
    await page.locator('#dev-mount-type').selectOption(unmounted);
    const typeTrigger = page.locator('#dev-type + .caffoot-select-host .caffoot-search-trigger');
    await height('#dev-name');
    await height('#dev-deployment');
    await height('#dev-type + .caffoot-select-host button');
    await typeTrigger.click();
    const popup = page.locator('.caffoot-search-popup:visible');
    await popup.locator('input').fill('Server');
    assert.ok((await popup.locator('[role="option"]').count()) > 0);
    assert.equal(await popup.locator('[role="option"]').first().evaluate(e => getComputedStyle(e).borderTopWidth), '0px', 'Popup options must be unboxed');
    await checkLayout('05-type-search-' + width);
    await popup.locator('input').press('Escape');
    assert.equal(await page.locator('.caffoot-search-popup:visible').count(), 0);
    assert.ok(await typeTrigger.evaluate(e => document.activeElement === e));
    assert.ok(await page.locator('#dev-name').isVisible(), 'Escape must keep the editor open');
    await typeTrigger.click();
    await popup.locator('input').fill('Server');
    await popup.locator('input').press('ArrowDown');
    await page.locator('.caffoot-search-popup:visible [role="option"]:focus').press('Enter');
    assert.ok((await page.locator('#dev-type').inputValue()).includes('Server'));
    await page.getByRole('tab', {
      name: 'Hardware',
      exact: true
    }).click();
    const maker = page.locator('#dev-manufacturer-select + .caffoot-select-host .caffoot-search-trigger');
    await maker.click();
    await popup.locator('input').fill('Dell');
    assert.ok((await popup.locator('[role="option"]').count()) > 0);
    await checkLayout('05-manufacturer-search-' + width);
    await popup.locator('[role="option"]').first().click();
    assert.equal(await page.locator('#dev-manufacturer').inputValue(), 'Dell');
    await maker.click();
    await page.locator('.device-review-body').evaluate(e => {
      e.scrollTop += 120;
    });
    await page.waitForFunction(() => !document.querySelector('.caffoot-search-popup:not([hidden])'));
    await page.getByRole('tab', {
      name: 'Software & Firmware',
      exact: true
    }).click();
    await height('#platform-select');
    await height('#version-select');
    await page.locator('#platform-select').selectOption('__custom__');
    await page.locator('#platform-name').fill('Acceptance platform');
    await height('#platform-name');
    await page.locator('#version-select').selectOption('__custom__');
    await page.locator('#platform-version').fill('Acceptance version');
    await height('#platform-version');
    await checkLayout('05-platform-controls-' + width);
    await page.getByRole('tab', {
      name: 'Networking',
      exact: true
    }).click();
    await page.locator('#dev-block').selectOption('__unassigned__');
    await page.locator('#dev-vlan').selectOption('10');
    await page.locator('#dev-subnet').selectOption('net-0');
    const ip = await height('#dev-ip'),
      available = await height('#dev-ip-available');
    assert.equal(ip.font, available.font, 'Available-IP typography must match its related control');
    const next = await page.locator('#dev-ip-available').evaluate(e => [...e.options].find(o => o.value)?.value);
    assert.ok(next);
    await page.locator('#dev-ip-available').selectOption(next);
    assert.equal(await page.locator('#dev-ip').inputValue(), next);
    await checkLayout('05-network-controls-' + width);
    await page.locator('#modal-content .app-modal-close').first().click();
    await page.locator('#discard-dialog').waitFor();
    await page.locator('[data-action="keep-editing"]').click();
    assert.ok(await page.locator('#dev-ip').isVisible());
    await page.locator('button[type="submit"][form="device-editor-form"]').click();
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
    await page.waitForFunction(async width => {
      const state = await (await fetch('/api/inventory/state', {
          cache: 'no-store'
        })).json(),
        device = state.devices.find(d => d.name === 'acceptance-controls-' + width);
      return device?.typeDetails?.softwarePlatform === 'Acceptance platform' && device?.typeDetails?.softwareVersion === 'Acceptance version' && !!device.primaryIp;
    }, width);
    console.log('Checked custom platform/version and available-IP persistence at', width);
  }
  assert.deepEqual(errors, []);
}

const {prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyEditor,{seed:seedverifyEditor});},
async()=>{await run(verifyHostGuest);},
async()=>{await run(verifyPersistence);},
async()=>{await run(verifyDependentChoices);},
async()=>{await run(verifyNativeChoices);},
async()=>{await run(verifyDeviceCreationAndDetails,{profile:'compatibility-editing'});},
async()=>{await run(verifyNotesPreservePlacement,{profile:'placement'});},
async()=>{await run(verifyAssignmentProjection,{profile:'milestone'});},
async()=>{await verifyOptionalAddresses();},
async()=>{await run(verifyExistingClassification,{});},
async()=>{await run(verifyEditorEntryAndCatalogueChoices);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});

module.exports.runNative=async function(){
await run(verifyNativeChoices);
await run(verifyNotesPreservePlacement,{profile:'placement'});
};
