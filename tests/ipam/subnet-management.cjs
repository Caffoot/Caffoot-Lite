"use strict";

// Functional subnet creation, capacity, permissions and responsive keyboard checks.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const {
  run
} = require('../fixtures/browser-session.cjs');
"use strict";

async function verifySubnets({
  page,
  context,
  out,
  fixtureDirectory
}) {
  const folder = path.join(out, 'subnet-first-ipam');
  page.setDefaultTimeout(15000);
  const checks = [],
    errors = [],
    measurements = [];
  page.on('pageerror', e => errors.push(e.message));
  const state = async () => (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
  const close = async () => {
    await page.evaluate(() => closeModal(true));
    await page.waitForFunction(async () => !Object.keys((await (await fetch('/api/inventory/state')).json()).deviceEditors || {}).length);
  };
  const saved = () => page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  const single = async () => {
    await page.locator('#sidebar [data-action=tab-ipam]').click();
    await page.locator('#main-content [data-action=open-subnet-modal]:visible').first().click();
  };
  const csrfSession = await (await context.request.get('https://127.0.0.1:8080/api/session')).json();
  const requestHeaders = {
    Origin: 'https://127.0.0.1:8080',
    'X-CSRF-Token': csrfSession.csrf_token
  };
  const check = label => {
    checks.push(label);
    console.log('PASS: ' + label);
  };
  await page.goto('https://127.0.0.1:8080/inventory');
  await page.locator('#app[aria-busy=false]').waitFor();
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await single();
  assert.equal(await page.locator('#sub-purpose').inputValue(), '');
  assert(await page.locator('#sub-purpose').evaluate(e => e.required));
  assert.equal(await page.locator('#sub-vlan').evaluate(e => e.required), false);
  await page.locator('#sub-cidr').fill('10.60.0.0/24');
  await page.locator('#sub-name').fill('Fictional VPN pool');
  await page.locator('#sub-vlan').fill('123');
  await page.locator('#sub-purpose').selectOption('VPN');
  assert.equal(await page.locator('#sub-vlan').inputValue(), '123');
  await page.locator('#sub-vlan').fill('');
  await page.locator('#sub-gw').fill('');
  assert.equal(await page.locator('#sub-gw').evaluate(e => e.required), false);
  await page.locator('#modal-content [type=submit]').click();
  await saved();
  let snapshot = await state(),
    vpn = snapshot.subnets.find(s => s.name === 'Fictional VPN pool');
  assert(vpn);
  assert(!('vlan' in vpn));
  assert(!('gateway' in vpn));
  assert.equal(vpn.purpose, 'VPN');
  assert(!snapshot.vlans.some(v => !v.vlanId));
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  await page.evaluate(id => openSubnetModal(id), vpn.id);
  assert.equal(await page.locator('#sub-purpose').inputValue(), 'VPN');
  assert.equal(await page.locator('#sub-gw').inputValue(), '');
  await close();
  const old = {
    ...(await state()).subnets.find(s => s.id === 'net-0'),
    vlan: '10',
    parentId: ''
  };
  const legacySaved = await context.request.post('https://127.0.0.1:8080/api/ipam/subnets/save', {
    headers: requestHeaders,
    data: {
      changes: [{
        collection: 'subnets',
        id: old.id,
        record: old
      }]
    }
  });
  assert.equal(legacySaved.status(), 200);
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  await page.evaluate(() => openSubnetModal('net-0'));
  assert.equal(await page.locator('#sub-purpose').inputValue(), '');
  assert.equal(await page.locator('#sub-purpose').evaluate(e => e.required), false);
  await page.locator('#sub-desc').fill('Fictional unchanged legacy classification');
  await page.locator('#modal-content [type=submit]').click();
  await saved();
  const edited = (await state()).subnets.find(s => s.id === 'net-0');
  assert(!('purpose' in edited));
  assert.equal(edited.gateway, old.gateway);
  assert.equal(edited.vlan, old.vlan);
  assert.equal(edited.parentId, '');
  assert.equal(edited.name, old.name);
  await single();
  await page.locator('#sub-cidr').fill('10.61.0.0/24');
  await page.locator('#sub-name').fill('Invalid gateway check');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-gw').fill('10.61.0.255');
  await page.locator('#modal-content [type=submit]').click();
  assert.equal(await page.locator('#sub-gw').getAttribute('aria-invalid'), 'true');
  assert(await page.locator('#modal-content [data-form-error]').isVisible());
  assert(!(await state()).subnets.some(s => s.cidr === '10.61.0.0/24'));
  await close();
  check('Single VPN omits unassigned fields, reload preserves them, legacy edits retain classification and invalid manual gateways cannot save');
  const generator = async ({
    mode = 'none',
    parent = '',
    start = '10.81.0.0',
    count = '10',
    convention = 'First usable IP'
  } = {}) => {
    await page.locator('#sidebar [data-action=tab-ipam]').click();
    await page.locator('#main-content [data-action=open-multiple-subnets]:visible').first().click();
    await page.locator('.ipam-optional-planning summary').click();
    await page.locator('#subnet-batch-organisation').selectOption(mode);
    if (mode === 'new') {
      await page.locator('#subnet-batch-parent-name').fill('Fictional office');
      await page.locator('#subnet-batch-parent-cidr').fill('10.81.0.0/16');
    }
    if (mode === 'existing') await page.locator('#subnet-batch-existing').selectOption(parent);
    await page.locator('#subnet-batch-start').fill(start);
    await page.locator('#subnet-batch-count').fill(count);
    await page.locator('#subnet-batch-convention').selectOption(convention);
  };
  const preview = async () => {
    await page.locator('#subnet-batch-generator [type=submit]').click();
    await page.locator('#subnet-batch-preview').waitFor();
  };
  const fillRows = async count => {
    for (let i = 0; i < count; i++) {
      await page.locator('#subnet-row-' + i + '-name').fill('Fictional generated ' + count + ' ' + i);
      await page.locator('#subnet-row-' + i + '-purpose').selectOption('LAN');
    }
  };
  const beforeBulk = await state();
  await generator({
    mode: 'new'
  });
  for (const badCount of ['0', '51', '1.5', '-1']) {
    await page.locator('#subnet-batch-count').fill(badCount);
    await page.locator('#subnet-batch-generator [type=submit]').click();
    assert.equal(await page.locator('#subnet-batch-preview').count(), 0);
    assert.deepEqual((await state()).subnets, beforeBulk.subnets);
  }
  await page.locator('#subnet-batch-count').fill('10');
  await page.locator('#subnet-batch-pool').selectOption('10.0.0.0/8');
  assert.equal(await page.locator('#subnet-batch-parent-cidr').inputValue(), '10.0.0.0/8');
  assert.deepEqual((await state()).subnets, beforeBulk.subnets);
  await page.locator('#subnet-batch-parent-cidr').fill('10.81.0.0/16');
  await page.locator('#subnet-batch-start').fill('10.81.0.0');
  await preview();
  assert.equal(await page.locator('[data-subnet-row]').count(), 10);
  assert.equal(await page.locator('#subnet-row-0-name').inputValue(), '');
  assert.equal(await page.locator('#subnet-row-0-purpose').inputValue(), '');
  assert.equal(await page.locator('#subnet-row-0-gateway').inputValue(), '10.81.0.1');
  await page.locator('#subnet-batch-preview [type=submit]').click();
  assert(await page.locator('[data-subnet-row="0"] [data-subnet-error]').isVisible());
  assert.deepEqual((await state()).subnets, beforeBulk.subnets);
  await fillRows(10);
  await page.locator('#subnet-row-5-purpose').selectOption('VPN');
  await page.locator('#subnet-row-5-gateway').fill('');
  await page.locator('#subnet-row-0-vlan').fill('11');
  await page.locator('[data-subnet-row="0"] summary').click();
  await page.locator('#subnet-row-0-description').fill('Fictional private description excluded from audit');
  await page.locator('#subnet-row-9-gateway').fill('10.81.9.255');
  await page.locator('#subnet-batch-preview [type=submit]').click();
  assert(await page.locator('[data-subnet-row="9"] [data-subnet-error]').isVisible());
  assert.deepEqual((await state()).subnets, beforeBulk.subnets);
  await page.locator('#subnet-batch-back').click();
  await page.locator('#subnet-batch-convention').selectOption('Last usable IP');
  await preview();
  assert.equal(await page.locator('#subnet-row-9-gateway').inputValue(), '10.81.9.255');
  assert.equal(await page.locator('#subnet-row-5-gateway').inputValue(), '');
  assert.equal(await page.locator('#subnet-row-0-gateway').inputValue(), '10.81.0.254');
  await page.locator('#subnet-row-9-gateway').fill('10.81.9.254');
  await context.route('**/api/ipam/subnets/save', route => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: JSON.stringify({
      error: 'Fictional failed batch'
    })
  }));
  await page.locator('#subnet-batch-preview [type=submit]').click();
  await page.waitForFunction(() => !document.getElementById('subnet-batch-preview').dataset.saving);
  assert.deepEqual((await state()).subnets, beforeBulk.subnets);
  assert.equal(await page.locator('#subnet-row-9-gateway').inputValue(), '10.81.9.254');
  assert.equal(await page.locator('#subnet-batch-preview [type=submit]').isEnabled(), true);
  await context.unroute('**/api/ipam/subnets/save');
  let failedReadback = false;
  await context.route('**/api/inventory/state', route => {
    if (!failedReadback) {
      failedReadback = true;
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Fictional unavailable readback'
        })
      });
    }
    return route.continue();
  });
  await page.locator('#subnet-batch-preview [type=submit]').click();
  await saved();
  await context.unroute('**/api/inventory/state');
  assert(failedReadback);
  snapshot = await state();
  const parent = snapshot.subnets.find(s => s.name === 'Fictional office');
  assert(parent);
  const children = snapshot.subnets.filter(s => s.parentId === parent.id);
  assert.equal(children.length, 10);
  assert(!('gateway' in children.find(s => s.purpose === 'VPN')));
  assert.equal(snapshot.vlans.find(v => v.parentId === parent.id).vlanId, 11);
  check('New parent and ten individually reviewed networks save atomically; row errors block all writes and Back/recalculation preserves manual gateways');
  // The deliberately failed readback also leaves effective permissions unconfirmed (#455).
  assert.equal(await page.locator('#sidebar[data-inventory-permissions-pending]').count(), 1);
  assert.equal(await page.locator('#sidebar [data-action=tab-ipam]').isVisible(), false);
  assert.equal(await page.locator('#sidebar [data-action=tab-devices]').isVisible(), false);
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  assert.equal(await page.locator('#sidebar[data-inventory-permissions-pending]').count(), 0);
  await page.locator('#sidebar [data-action=tab-ipam]').waitFor({
    state: 'visible'
  });
  await page.locator('#sidebar [data-action=tab-devices]').waitFor({
    state: 'visible'
  });
  check('Failed inventory readback hides restricted navigation; successful reload restores authorised navigation');
  await generator({
    mode: 'existing',
    parent: parent.id,
    start: '10.81.10.0',
    count: '50',
    convention: 'Last usable IP'
  });
  await preview();
  assert.equal(await page.locator('[data-subnet-row]').count(), 50);
  assert.equal(await page.locator('#subnet-row-49-gateway').inputValue(), '10.81.59.254');
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    await page.bringToFront();
    const geometry = await page.locator('#modal-content').evaluate(el => {
      const r = el.getBoundingClientRect(),
        body = el.querySelector('.ipam-modal-body'),
        b = body.getBoundingClientRect(),
        footer = el.querySelector('.ipam-modal-actions').getBoundingClientRect();
      return {
        right: r.right,
        bottom: r.bottom,
        overflow: el.scrollWidth - el.clientWidth,
        scrolls: body.scrollHeight > body.clientHeight,
        bodyBottom: b.bottom,
        footerY: footer.y
      };
    });
    assert(geometry.right <= width + 1 && geometry.bottom <= height + 1 && geometry.overflow <= 1);
    assert(geometry.scrolls);
    assert(geometry.bodyBottom <= geometry.footerY + 1);
  }
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await fillRows(50);
  await page.locator('#subnet-batch-preview [type=submit]').click();
  await saved();
  assert.equal((await state()).subnets.filter(s => s.parentId === parent.id).length, 60);
  const roundTrip = await page.evaluate(() => {
    const backup = createInventoryBackup(),
      restored = validateAndNormaliseBackupForImport(backup);
    return {
      before: appState.subnets,
      after: restored.subnets,
      vlansBefore: appState.vlans,
      vlansAfter: restored.vlans,
      allocationsBefore: appState.ipAllocations,
      allocationsAfter: restored.ipAllocations
    };
  });
  assert.deepEqual(roundTrip.before, roundTrip.after);
  assert.deepEqual(roundTrip.vlansBefore, roundTrip.vlansAfter);
  assert.deepEqual(roundTrip.allocationsBefore, roundTrip.allocationsAfter);
  await page.evaluate(() => {
    activeIpamTab = 'addresses';
    selectedSubnetId = appState.subnets.find(s => s.name === 'Fictional VPN pool').id;
    switchTab('ipam');
  });
  assert.match(await page.locator('#ipam-network-identity').innerText(), /Purpose:\s*VPN/);
  assert(!(await page.locator('#ipam-network-identity').innerText()).includes('undefined'));
  check('Fifty-row preview remains scrollable with visible actions at four widths in both themes, then saves another batch into the existing block');
  await page.locator('#sidebar [data-action=tab-devices]').click();
  await page.evaluate(() => openDeviceModal());
  await page.locator('#dev-type').selectOption('Router');
  await page.locator('#dev-name').fill('Fictional untagged device');
  await page.locator('#dev-mount-type').selectOption('Tabletop / Shelf Mounted');
  await page.locator('#dev-location').selectOption('Unknown');
  await page.locator('#device-form-tab-networking').click();
  assert(await page.locator('#dev-subnet option[value="' + vpn.id + '"]').count());
  assert(await page.locator('#dev-vlan').evaluate(e => e.readOnly));
  await page.locator('#dev-subnet').selectOption(vpn.id);
  assert.equal(await page.locator('#dev-vlan').inputValue(), 'Not assigned');
  await page.locator('#dev-ip-available').selectOption('10.60.0.1');
  await page.locator('.device-review-footer [type=submit]').click();
  await saved();
  const device = (await state()).devices.find(d => d.name === 'Fictional untagged device');
  assert.equal(device.primaryIp, '10.60.0.1');
  await page.evaluate(id => openDeviceModal(id), device.id);
  await page.locator('#device-form-tab-networking').click();
  assert.equal(await page.locator('#dev-subnet').inputValue(), vpn.id);
  assert.equal(await page.locator('#dev-vlan').inputValue(), 'Not assigned');
  assert.equal(await page.locator('#dev-ip').inputValue(), '10.60.0.1');
  await page.locator('#dev-block').selectOption('');
  await page.locator('#dev-subnet').selectOption('net-0');
  assert.equal(await page.locator('#dev-vlan').inputValue(), '10');
  assert.equal(await page.locator('#dev-ip').inputValue(), '');
  await page.locator('#dev-subnet').selectOption('');
  assert.equal(await page.locator('#dev-vlan').inputValue(), 'Not assigned');
  await close();
  assert.equal((await state()).devices.find(d => d.id === device.id).primaryIp, '10.60.0.1');
  await page.evaluate(id => duplicateDevice(id), device.id);
  await page.locator('#device-form-tab-networking').click();
  assert.equal(await page.locator('#dev-subnet').inputValue(), vpn.id);
  assert.equal(await page.locator('#dev-ip').inputValue(), '');
  assert.equal(await page.locator('#dev-vlan').inputValue(), 'Not assigned');
  await close();
  check('Device Add/Edit/Duplicate uses subnet-first named choices and read-only VLAN, preserves saved IPs and clears stale dependent values safely');
  const unchanged = await state(),
    payload = Array.from({
      length: 51
    }, (_, i) => ({
      collection: 'subnets',
      id: 'api-batch-' + i,
      record: {
        id: 'api-batch-' + i,
        kind: 'network',
        cidr: '10.82.' + i + '.0/24',
        name: 'API ' + i,
        purpose: 'LAN',
        gateway: '10.82.' + i + '.1'
      }
    }));
  for (const changes of [[], payload]) {
    const response = await context.request.post('https://127.0.0.1:8080/api/ipam/subnets/save', {
      headers: requestHeaders,
      data: {
        changes
      }
    });
    assert.equal(response.status(), 400);
  }
  const csrf = await context.request.post('https://127.0.0.1:8080/api/ipam/subnets/save', {
    headers: {
      ...requestHeaders,
      Origin: 'https://foreign.invalid'
    },
    data: {
      changes: payload.slice(0, 1)
    }
  });
  assert.equal(csrf.status(), 403);
  assert.deepEqual((await state()).subnets, unchanged.subnets);
  check('Direct API cannot create 51 or empty batches or bypass same-origin protection; rejected attempts leave stored inventory unchanged');
  await verifyPermissions({
    context,
    fixtureDirectory,
    errors,
    state
  });
  check('An IPAM-only editor can create through the real preview without Devices rights; read-only users have no creation actions');
  check('Single Subnet and Device Networking remain usable at four widths in both themes');
  await verifyCorrections({
    page,
    context,
    folder
  });
  await verifyCapacity({
    page,
    context,
    folder
  });
  assert.deepEqual(errors, []);
  console.log('Subnet-first IPAM checks completed: ' + checks.length + ' groups.');
}
function seedverifySubnets(folder) {
  const {
    spawnSync
  } = require('node:child_process');
  const script = `import json,sqlite3,sys,time,os
from pathlib import Path
from backend.permissions import create_user
sys.path.insert(0,str(Path.cwd()/'tests'/'fixtures'))
from confirmed_permissions import set_permission
from backend.mfa import new_secret,code_at
from backend.sessions import login_session
from backend.inventory import reconstruct_inventory,stage_inventory
folder=Path(sys.argv[1]);sessions={}
with sqlite3.connect(folder/'inventory.sqlite3') as db:
 owner=db.execute('SELECT id FROM accounts WHERE is_admin=1').fetchone()[0]
 state=reconstruct_inventory(db);legacy=next(s for s in state['subnets'] if s['id']=='net-0');legacy['name']=' Historical Duplicate Name '
 duplicate=dict(legacy,id='historical-duplicate',cidr='10.99.0.0/24',gateway='10.99.0.1');duplicate.pop('vlan',None);duplicate.pop('parentId',None);state['subnets'].append(duplicate);stage_inventory(db,state)
 for name,level in [('subnet-editor','edit'),('subnet-reader','read')]:
  user=create_user(db,owner,name,'Fictional-Role-Password');secret=new_secret()
  db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,user));db.commit()
  set_permission(db,owner,user,'IPAM',level)
  sessions[name]=login_session(db,name,'Fictional-Role-Password',mfa_code=code_at(secret,time.time()))
  assert sessions[name]
with os.fdopen(os.open(folder/'subnet-role-sessions.json',os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as output:json.dump(sessions,output)
`;
  const result = spawnSync('python3', ['-c', script, folder], {
    encoding: 'utf8'
  });
  if (result.status !== 0) throw Error('Could not seed isolated IPAM role fixtures: ' + result.stderr);
}
"use strict";

async function verifyPermissions({
  context,
  fixtureDirectory,
  errors,
  state
}) {
  const sessions = JSON.parse(fs.readFileSync(path.join(fixtureDirectory, 'subnet-role-sessions.json'), 'utf8'));
  for (const [role, token] of Object.entries(sessions)) {
    const isolated = await context.browser().newContext({
      ignoreHTTPSErrors: true
    });
    await isolated.addCookies([{
      name: 'caffoot_session',
      value: token,
      url: 'https://127.0.0.1:8080',
      secure: true,
      httpOnly: true,
      sameSite: 'Strict'
    }]);
    await isolated.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//, r => r.abort());
    const member = await isolated.newPage();
    member.on('pageerror', e => errors.push(role + ': ' + e.message));
    await member.goto('https://127.0.0.1:8080/inventory');
    await member.locator('#app[aria-busy=false]').waitFor();
    await member.locator('#sidebar [data-action=tab-ipam]').click();
    if (role === 'subnet-reader') {
      assert.equal(await member.locator('#main-content [data-action=open-subnet-modal]:visible').count(), 0);
      assert.equal(await member.locator('#main-content [data-action=open-multiple-subnets]:visible').count(), 0);
    } else {
      const memberState = await (await isolated.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
      assert.equal(memberState.editPermissions.Devices, false);
      assert(!('devices' in memberState));
      await member.locator('#main-content [data-action=open-multiple-subnets]:visible').first().click();
      await member.locator('#subnet-batch-start').fill('10.86.0.0');
      await member.locator('#subnet-batch-count').fill('1');
      await member.locator('#subnet-batch-convention').selectOption('First usable IP');
      await member.locator('#subnet-batch-generator [type=submit]').click();
      await member.locator('#subnet-row-0-name').fill('Fictional IPAM-only subnet');
      await member.locator('#subnet-row-0-purpose').selectOption('Management');
      await member.locator('#subnet-batch-preview [type=submit]').click();
      await member.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
      assert((await state()).subnets.some(s => s.name === 'Fictional IPAM-only subnet'));
    }
    await isolated.close();
  }
}
"use strict";

async function verifyResponsiveForms({
  page,
  folder
}) {
  const measurements = [];
  const geometry = el => {
    const rect = el.getBoundingClientRect(),
      style = getComputedStyle(el);
    return {
      width: rect.width,
      height: rect.height,
      right: rect.right,
      bottom: rect.bottom,
      padding: style.padding,
      borderRadius: style.borderRadius,
      fontSize: style.fontSize,
      overflow: el.scrollWidth - el.clientWidth
    };
  };
  const settle = async target => {
    await target.bringToFront();
    await target.locator('#modal-content,.ipam-modal,.device-review-dialog').first().evaluate(async el => {
      await new Promise(requestAnimationFrame);
      await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {})));
    });
  };
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    await page.locator('#sidebar [data-action=tab-ipam]').click();
    await page.locator('#main-content [data-action=open-subnet-modal]:visible').first().click();
    await settle(page);
    const liveModal = await page.locator('#modal-content').evaluate(geometry),
      liveField = await page.locator('#sub-cidr').evaluate(geometry);
    assert(liveModal.right <= width + 1 && liveModal.bottom <= height + 1 && liveModal.overflow <= 1);
    await page.evaluate(() => closeModal(true));
    await page.locator('#sidebar [data-action=tab-devices]').click();
    await page.evaluate(() => openDeviceModal());
    await page.locator('#dev-type').selectOption('Router');
    await page.locator('#device-form-tab-networking').click();
    await settle(page);
    const liveDevice = await page.locator('.device-editor-dialog').evaluate(geometry);
    assert(liveDevice.right <= width + 1 && liveDevice.bottom <= height + 1 && liveDevice.overflow <= 1);
    const order = await page.locator('#device-form-panel-networking .device-review-form-grid > .device-review-field > :is(input,select)').evaluateAll(xs => xs.map(x => x.id));
    assert.deepEqual(order.filter(id => ['dev-block', 'dev-subnet', 'dev-vlan', 'dev-ip', 'dev-ip-available'].includes(id)), ['dev-block', 'dev-subnet', 'dev-vlan', 'dev-ip-available', 'dev-ip']);
    assert(await page.locator('#dev-vlan').evaluate(e => e.readOnly));
    await page.evaluate(() => closeModal(true));
    await page.locator('#sidebar [data-action=tab-ipam]').click();
    await page.evaluate(() => {
      subnetBatchDraft = {
        organisation: 'none',
        parent: null,
        rows: Array.from({
          length: 50
        }, (_, index) => ({
          id: 'visual-row-' + index,
          cidr: '10.90.' + index + '.0/24',
          name: '',
          purpose: '',
          vlan: '',
          gateway: '10.90.' + index + '.1',
          description: ''
        }))
      };
      renderSubnetBatchPreview();
    });
    await page.bringToFront();
    const preview = await page.locator('#modal-content').evaluate(geometry);
    assert(preview.right <= width + 1 && preview.bottom <= height + 1 && preview.overflow <= 1);
    const firstName = page.getByRole('textbox', {
      name: 'Name *',
      exact: true
    }).first();
    await firstName.focus();
    assert(await firstName.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'SUMMARY');
    await page.keyboard.press('Enter');
    await page.locator('#subnet-row-0-description').waitFor({
      state: 'visible'
    });
    await page.waitForFunction(() => !document.getElementById('subnet-row-0-description').disabled);
    await page.keyboard.press('Tab');
    assert(await page.getByRole('textbox', {
      name: 'Description',
      exact: true
    }).first().evaluate(el => el === document.activeElement));
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('subnet-row-0-description').disabled);
    await page.keyboard.press('Tab');
    assert(await page.getByRole('combobox', {
      name: 'Purpose *',
      exact: true
    }).first().evaluate(el => el === document.activeElement));
    await page.evaluate(() => closeModal(true));
  }
  console.log('PASS: Single Subnet fields/modal and Device Networking frame fit four widths and retain keyboard controls');
}
"use strict";

async function verifyCorrections({
  page,
  context,
  folder
}) {
  const checks = [],
    measurements = [];
  const check = text => {
    checks.push(text);
    console.log('PASS: ' + text);
  };
  const close = () => page.evaluate(() => closeModal(true));
  const saved = () => page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  const open = async () => {
    await page.evaluate(() => {
      activeIpamTab = 'overview';
      switchTab('ipam');
    });
    await page.locator('#main-content [data-action=open-multiple-subnets]:visible').first().click();
  };
  const fill = async (start, count) => {
    await page.locator('#subnet-batch-start').fill(start);
    await page.locator('#subnet-batch-count').fill(String(count));
    await page.locator('#subnet-batch-convention').selectOption('First usable IP');
  };
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    switchTab('ipam');
    openSubnetModal();
  });
  await page.locator('#sub-cidr').fill('10.120.0.0/24');
  const existingName = await page.evaluate(() => appState.subnets.find(s => !s.kind || s.kind === 'network').name);
  await page.locator('#sub-name').fill('  ' + existingName.toUpperCase() + '  ');
  await page.locator('#sub-purpose').selectOption('VPN');
  await page.locator('#sub-gw').fill('');
  await page.locator('#modal-content [type=submit]').click();
  assert.match(await page.locator('#sub-name-error').innerText(), /unique subnet name/);
  assert.equal(await page.locator('#sub-name').getAttribute('aria-invalid'), 'true');
  assert(await page.locator('#modal-content [data-form-error]').isVisible());
  await close();
  check('Single duplicate names are rejected beside Name without changing historical inventory');
  await open();
  assert.equal(await page.locator('.ipam-optional-planning').getAttribute('open'), null);
  const order = await page.locator('#subnet-batch-generator > .ipam-modal-body > .ipam-form-grid input, #subnet-batch-generator > .ipam-modal-body > .ipam-form-grid select').evaluateAll(xs => xs.map(x => x.id));
  assert.deepEqual(order.slice(0, 4), ['subnet-batch-start', 'subnet-batch-prefix', 'subnet-batch-count', 'subnet-batch-convention']);
  await fill('10.128.10.0', 3);
  await page.locator('#subnet-batch-spacing').selectOption('tenth');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  assert.deepEqual(await page.locator('[data-subnet-row] > th').allTextContents(), ['10.128.10.0/24', '10.128.20.0/24', '10.128.30.0/24']);
  await page.locator('#subnet-batch-back').click();
  await page.locator('#subnet-batch-spacing').selectOption('custom');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  await page.locator('#subnet-row-0-cidr').fill('10.128.61.0/24');
  assert.equal(await page.locator('#subnet-row-0-gateway').inputValue(), '10.128.61.1');
  await page.locator('#subnet-row-0-gateway').fill('10.128.61.200');
  await page.locator('#subnet-row-1-cidr').fill('10.128.61.0/24');
  assert.equal(await page.locator('#subnet-row-1-cidr').getAttribute('aria-invalid'), 'true');
  await page.locator('#subnet-row-1-cidr').fill('10.128.63.0/24');
  await page.locator('#subnet-row-2-cidr').fill('10.128.65.0/24');
  for (let i = 0; i < 3; i++) {
    await page.locator('#subnet-row-' + i + '-name').fill('Fictional custom correction ' + i);
    await page.locator('#subnet-row-' + i + '-purpose').selectOption('LAN');
  }
  await page.locator('#subnet-row-1-name').fill(' FICTIONAL CUSTOM CORRECTION 0 ');
  assert.match(await page.locator('[data-subnet-row="1"] [data-subnet-error]').innerText(), /unique subnet name/);
  assert.equal(await page.locator('#subnet-row-1-name').getAttribute('aria-invalid'), 'true');
  await page.locator('#subnet-row-1-name').fill('Fictional custom correction 1');
  await page.locator('#subnet-row-2-cidr').fill('10.128.65.1/24');
  await page.locator('#subnet-batch-back').click();
  await page.locator('#subnet-batch-convention').selectOption('Last usable IP');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  assert.equal(await page.locator('#subnet-row-0-cidr').inputValue(), '10.128.61.0/24');
  assert.equal(await page.locator('#subnet-row-0-gateway').inputValue(), '10.128.61.200');
  assert.equal(await page.locator('#subnet-row-1-gateway').inputValue(), '10.128.63.254');
  assert.equal(await page.locator('#subnet-row-2-cidr').inputValue(), '10.128.65.1/24');
  assert.equal(await page.locator('#subnet-row-2-cidr').getAttribute('aria-invalid'), 'true');
  await page.locator('#subnet-row-2-cidr').fill('10.128.65.0/24');
  await page.locator('#subnet-batch-preview [type=submit]').click();
  await saved();
  const state = await (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
  assert(state.subnets.some(s => s.cidr === '10.128.65.0/24'));
  check('Every 10th uses subnet-sized strides; Custom validates CIDRs/names and saves retained manual gateways atomically');
  await open();
  await fill('10.129.60.0', 6);
  await page.locator('.ipam-optional-planning summary').click();
  await page.locator('#subnet-batch-organisation').selectOption('new');
  await page.locator('#subnet-batch-parent-name').fill('Fictional mismatch');
  await page.locator('#subnet-batch-parent-cidr').fill('10.129.1.0/24');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  assert.match(await page.locator('#subnet-batch-parent-cidr-error').innerText(), /strictly inside.*10.129.1.0\/24/);
  assert(!/sub_[a-z0-9]/i.test(await page.locator('#subnet-batch-generator [data-form-error]').innerText()));
  assert(await page.locator('#subnet-batch-generator [data-form-error]').isVisible());
  await close();
  check('Containing-block errors stay visible beside the input and explain the range without internal IDs');

  // Record actual select treatment across every main page, plus modal variants.
  const audit = async label => {
    const rows = await page.locator('select:not(.caffoot-search-native):visible').evaluateAll(xs => xs.map(el => {
      const s = getComputedStyle(el),
        r = el.getBoundingClientRect();
      return {
        id: el.id,
        label: el.labels?.[0]?.textContent.trim().slice(0, 70),
        height: r.height,
        width: r.width,
        appearance: s.appearance,
        padding: s.padding,
        backgroundImage: s.backgroundImage,
        fontSize: s.fontSize,
        paddingTop: s.paddingTop,
        paddingBottom: s.paddingBottom,
        disabled: el.disabled,
        multiple: el.multiple,
        size: el.size
      };
    }));
    for (const row of rows.filter(x => !x.multiple && !x.size)) {
      assert.equal(row.appearance, 'none', label + ': ' + row.id);
      assert.match(row.backgroundImage, /svg/, label + ': ' + row.id);
      assert(row.height >= parseFloat(row.fontSize) + parseFloat(row.paddingTop) + parseFloat(row.paddingBottom), label + ': clipped ' + row.id);
    }
  };
  for (const tab of ['dashboard', 'devices', 'ipam', 'racks', 'users', 'settings', 'account', 'audit']) {
    await page.evaluate(tab => switchTab(tab), tab);
    await audit(tab);
  }
  await page.evaluate(() => {
    switchTab('racks');
    openRackModal();
  });
  await audit('Rack modal');
  await close();
  await startStaffLoginForm(page);
  await audit('Staff login editor');
  await page.evaluate(() => {
    activeSettingsTab = 'email';
    switchTab('settings');
  });
  await page.waitForFunction(() => !smtpLoading);
  await audit('Email settings');
  await page.evaluate(() => {
    activeIpamTab = 'addresses';
    switchTab('ipam');
  });
  await audit('Active Subnet and address filters');
  await page.evaluate(() => {
    switchTab('devices');
    openDeviceModal();
  });
  await page.locator('#dev-type').selectOption('Router');
  await page.locator('#device-form-tab-networking').click();
  const ipOrder = await page.locator('#device-form-panel-networking input,#device-form-panel-networking select').evaluateAll(xs => xs.map(x => x.id));
  assert(ipOrder.indexOf('dev-ip-available') < ipOrder.indexOf('dev-ip'));
  await audit('Device Networking');
  await close();
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    await open();
    await fill('10.130.0.0', 1);
    await audit('Gateway Convention ' + width + ' ' + theme);
    const geometry = await page.locator('#subnet-batch-convention').evaluate(el => {
      const a = el.getBoundingClientRect(),
        b = document.getElementById('subnet-batch-start').getBoundingClientRect();
      return {
        height: a.height,
        inputHeight: b.height,
        top: a.top,
        left: a.left,
        countTop: document.getElementById('subnet-batch-count').getBoundingClientRect().top,
        countLeft: document.getElementById('subnet-batch-count').getBoundingClientRect().left,
        overflow: document.getElementById('modal-content').scrollWidth - document.getElementById('modal-content').clientWidth
      };
    });
    const footer = await page.locator('#subnet-batch-generator .ipam-modal-actions').boundingBox();
    assert(footer.y + footer.height <= height + 1);
    assert.equal(geometry.height, geometry.inputHeight);
    if (geometry.left !== geometry.countLeft) assert(Math.abs(geometry.top - geometry.countTop) < 1);
    assert(geometry.overflow <= 1);
    await page.locator('#subnet-batch-generator [type=submit]').click();
    await page.locator('#subnet-batch-back').click();
    assert.equal(await page.locator('#subnet-batch-convention').inputValue(), 'First usable IP');
    await close();
  }
  check('Whole-app selects keep native semantics with consistent chrome; Gateway Convention matches adjacent fields before/after Back at four widths and both themes');
}
"use strict";

async function verifyCapacity({
  page,
  context,
  folder
}) {
  const checks = [],
    measurements = [];
  const check = text => {
    checks.push(text);
    console.log('PASS: ' + text);
  };
  const close = () => page.evaluate(() => closeModal(true));
  const saved = () => page.waitForFunction(() => document.getElementById('modal-container').classList.contains('hidden'));
  const settle = () => page.locator('#modal-content').evaluate(async el => {
    await new Promise(requestAnimationFrame);
    await Promise.all(el.getAnimations().map(animation => animation.finished.catch(() => {})));
  });
  const state = async () => (await context.request.get('https://127.0.0.1:8080/api/inventory/state')).json();
  const session = await (await context.request.get('https://127.0.0.1:8080/api/session')).json();
  const headers = {
    Origin: 'https://127.0.0.1:8080',
    'X-CSRF-Token': session.csrf_token
  };
  const api = changes => context.request.post('https://127.0.0.1:8080/api/ipam/subnets/save', {
    headers,
    data: {
      changes
    }
  });
  const open = async () => {
    await page.evaluate(() => {
      activeIpamTab = 'overview';
      switchTab('ipam');
    });
    await page.locator('#main-content [data-action=open-multiple-subnets]:visible').first().click();
    await page.locator('#subnet-batch-generator').waitFor({
      state: 'visible'
    });
    await settle();
  };
  const planning = () => page.locator('.ipam-optional-planning summary').click();
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await open();
  assert.equal(await page.locator('.ipam-optional-planning').getAttribute('open'), null);
  assert(await page.locator('.ipam-optional-planning').evaluate(el => !!(el.compareDocumentPosition(document.querySelector('#subnet-batch-generator > .ipam-modal-body > .ipam-form-grid')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  const calculations = await page.evaluate(() => [calculateSubnetCapacity('172.16.0.0/12', 24, 50), calculateSubnetCapacity('10.160.0.0/16', 24, 27, 'tenth'), calculateSubnetCapacity('10.160.0.0/24', 24, 3), calculateSubnetCapacity('10.160.0.0/30', 30, 2), calculateSubnetCapacity('10.160.1.1/16', 24, 1), calculateSubnetCapacity('0.0.0.0/0', 23, 50), calculateSubnetCapacity('10.160.0.0/24', 24, 1), calculateSubnetCapacity('10.160.0.0/16', 24, 0)]);
  assert.equal(calculations[0].capacity, 4096);
  assert.equal(calculations[0].suggestedPrefix, 23);
  assert.equal(calculations[1].spacedCapacity, 26);
  assert.equal(calculations[1].fits, false);
  assert.equal(calculations[1].suggestedPrefix, 25);
  assert.equal(calculations[2].suggestedPrefix, 26);
  assert.equal(calculations[3].suggestedPrefix, undefined);
  assert.equal(calculations[4], null);
  assert.equal(calculations[5].capacity, 8388608);
  assert.equal(calculations[6].capacity, 1);
  assert.equal(calculations[6].fits, false);
  assert.equal(calculations[6].suggestedPrefix, 25);
  assert.equal(calculations[7].fits, false);
  await planning();
  await page.locator('#subnet-batch-organisation').selectOption('new');
  await page.locator('#subnet-batch-parent-name').fill('Fictional capacity range');
  await page.locator('#subnet-batch-parent-cidr').fill('172.16.0.0/12');
  await page.locator('#subnet-batch-count').fill('50');
  assert.match(await page.locator('#subnet-batch-capacity').innerText(), /4,096/);
  assert.equal(await page.locator('#subnet-batch-prefix').inputValue(), '24');
  await page.locator('#subnet-batch-parent-cidr').fill('10.160.0.0/24');
  await page.locator('#subnet-batch-count').fill('3');
  await page.locator('#subnet-batch-start').fill('10.160.0.0');
  await page.locator('#subnet-batch-convention').selectOption('First usable IP');
  assert.match(await page.locator('#subnet-batch-capacity').innerText(), /\/26/);
  assert.equal(await page.locator('#subnet-batch-prefix').inputValue(), '24');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  assert(await page.locator('#subnet-batch-parent-cidr-error').isVisible());
  await page.locator('#subnet-batch-prefix').selectOption('26');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  assert.equal(await page.locator('[data-subnet-row]').count(), 3);
  await close();
  check('Planning is first and optional; capacity and spacing-aware prefix suggestions never change the selected prefix');
  const independent = {
    id: 'capacity-independent',
    kind: 'network',
    name: 'Fictional independent capacity subnet',
    cidr: '10.160.10.0/24',
    purpose: 'LAN',
    gateway: '10.160.10.1',
    custom: {
      history: 'kept'
    }
  };
  assert.equal((await api([{
    collection: 'subnets',
    id: independent.id,
    record: independent
  }])).status(), 200);
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  await open();
  await planning();
  await page.locator('#subnet-batch-organisation').selectOption('new');
  await page.locator('#subnet-batch-parent-name').fill('Fictional containment block');
  await page.locator('#subnet-batch-parent-cidr').fill('10.160.0.0/16');
  await page.locator('#subnet-batch-start').fill('10.160.60.0');
  await page.locator('#subnet-batch-count').fill('6');
  await page.locator('#subnet-batch-convention').selectOption('First usable IP');
  await page.locator('#subnet-batch-generator [type=submit]').click();
  for (let i = 0; i < 6; i++) {
    await page.locator('#subnet-row-' + i + '-name').fill('Fictional capacity child ' + i);
    await page.locator('#subnet-row-' + i + '-purpose').selectOption('LAN');
  }
  await page.locator('#subnet-batch-preview [type=submit]').click();
  await saved();
  const snapshot = await state(),
    parent = snapshot.subnets.find(s => s.name === 'Fictional containment block');
  assert(parent);
  assert.deepEqual(snapshot.subnets.find(s => s.id === independent.id), independent);
  assert.equal(snapshot.subnets.filter(s => s.parentId === parent.id).length, 6);
  const roundTrip = await page.evaluate(() => validateAndNormaliseBackupForImport(createInventoryBackup()));
  assert.deepEqual(roundTrip.subnets, snapshot.subnets);
  await page.evaluate(() => {
    switchTab('devices');
    openDeviceModal();
  });
  await page.locator('#dev-type').selectOption('Router');
  await page.locator('#device-form-tab-networking').click();
  await page.locator('#dev-block').selectOption(parent.id);
  assert.equal(await page.locator('#dev-subnet option[value="' + independent.id + '"]').count(), 0);
  assert.equal(await page.locator('#dev-subnet option').count(), 7);
  await page.locator('#dev-block').selectOption('__unassigned__');
  assert.equal(await page.locator('#dev-subnet option[value="' + independent.id + '"]').count(), 1);
  assert.equal(await page.evaluate(() => getSubnetForIp('10.160.10.2').id), independent.id);
  await close();
  check('A new block and six children save around an independent network without adoption; explicit filters and backup/import preserve it');
  const conflict = {
    id: 'capacity-conflict',
    name: 'Fictional conflicting child',
    kind: 'network',
    cidr: independent.cidr,
    purpose: 'LAN',
    gateway: independent.gateway,
    parentId: parent.id
  };
  assert.equal((await api([{
    collection: 'subnets',
    id: conflict.id,
    record: conflict
  }])).status(), 400);
  const nested = {
    id: 'capacity-small-block',
    name: 'Fictional small block',
    kind: 'container',
    cidr: '10.160.10.0/23',
    parentId: parent.id
  };
  assert.equal((await api([{
    collection: 'subnets',
    id: nested.id,
    record: nested
  }])).status(), 200);
  const deleted = await context.request.post('https://127.0.0.1:8080/api/ipam/subnets/delete', {
    headers,
    data: {
      subnetId: nested.id,
      expectedDevices: [],
      expectedIps: []
    }
  });
  assert.equal(deleted.status(), 200);
  assert.deepEqual((await state()).subnets, snapshot.subnets);
  const linked = await context.request.post('https://127.0.0.1:8080/api/ipam/subnets/delete', {
    headers,
    data: {
      subnetId: parent.id,
      expectedDevices: [],
      expectedIps: []
    }
  });
  assert.equal(linked.status(), 400);
  assert.deepEqual((await state()).subnets, snapshot.subnets);
  check('Real network overlaps and linked-child deletion stay blocked; deleting an empty organisational block leaves independent inventory untouched');
  for (const [width, height] of [[1440, 950], [1366, 600], [390, 844], [320, 568]]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({
      width,
      height
    });
    await page.evaluate(theme => document.documentElement.classList.toggle('dark', theme === 'dark'), theme);
    await open();
    await planning();
    await page.locator('#subnet-batch-organisation').selectOption('existing');
    await page.locator('#subnet-batch-existing').selectOption(parent.id);
    await page.locator('#subnet-batch-start').fill('10.160.100.0');
    await page.locator('#subnet-batch-count').fill('10');
    await page.locator('#subnet-batch-convention').selectOption('Last usable IP');
    const measure = async () => page.locator('#modal-content').evaluate(el => {
      const r = el.getBoundingClientRect(),
        footer = el.querySelector('footer').getBoundingClientRect(),
        select = el.querySelector('#subnet-batch-convention'),
        input = el.querySelector('#subnet-batch-start');
      return {
        right: r.right,
        bottom: r.bottom,
        overflow: el.scrollWidth - el.clientWidth,
        footerBottom: footer.bottom,
        selectHeight: select.getBoundingClientRect().height,
        inputHeight: input.getBoundingClientRect().height,
        appearance: getComputedStyle(select).appearance
      };
    });
    await page.locator('#subnet-batch-convention').focus();
    await settle();
    const before = await measure();
    assert(before.right <= width + 1 && before.bottom <= height + 1 && before.footerBottom <= height + 1 && before.overflow <= 1);
    assert.equal(before.selectHeight, before.inputHeight);
    assert.equal(before.appearance, 'none');
    await page.locator('#subnet-batch-generator [type=submit]').click();
    await page.locator('#subnet-batch-back').click();
    await settle();
    const after = await measure();
    assert.equal(after.selectHeight, before.selectHeight);
    assert.equal(after.appearance, 'none');
    assert.equal(await page.locator('#subnet-batch-prefix').inputValue(), '24');
    assert(after.footerBottom <= height + 1);
    await close();
  }
  check('Reordered planning and guidance retain fixed actions and accepted select treatment before/after Back across four widths and both themes');
}

"use strict";

"use strict";

async function verifyOverviewTotals(session) {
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
  await page.locator('#sidebar [data-action="tab-ipam"]').click();
  await page.locator('#main-content .ipam-stats').waitFor();
  const overviewStats = page.locator('#main-content .ipam-stats .ipam-stat');
  assert.equal(await overviewStats.count(), 5, 'Keep the original four IPAM totals and append only the approved basic-IP statistic');
  for (const label of ['IP Address Blocks', 'Networks', 'Usable Addresses', 'Available Addresses', 'Basic IPs Outside Subnets']) {
    assert.equal(await overviewStats.filter({
      hasText: label
    }).count(), 1, 'IPAM Overview must retain each original total and the approved fifth: ' + label);
  }
  assert.ok(await page.locator('#main-content .ipam-card #ipam-overview-search').isVisible(), 'Approved IPAM Overview must keep working subnet search');
}

"use strict";

"use strict";

async function verifySubnetForms(session) {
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
  await modal(page, 'openSubnetModal');
  const ipamAddDialog = page.locator('#modal-content.ipam-record-modal');
  assert.ok(await ipamAddDialog.locator('.ipam-modal-head h2').getByText('Add Single Subnet', {
    exact: true
  }).isVisible(), 'IPAM Add Subnet must use approved Draft 01 modal heading');
  assert.equal(await ipamAddDialog.locator('.ipam-modal-body > .ipam-form-grid > .ipam-field').count(), 8, 'IPAM Add Subnet must use the original Draft 01 field-grid structure');
  assert.ok(await ipamAddDialog.locator('.ipam-modal-actions button[type="submit"]').isVisible(), 'Approved IPAM form footer must retain the working save action');
  await page.locator('#sub-cidr').fill('10.64.20.0/24');
  await page.locator('#sub-name').fill('Browser Network');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-vlan').fill('17');
  await page.locator('#sub-gw').fill('10.64.20.1');
  await page.locator('form[data-form-action="subnet"] button[type="submit"]').click();
  const sub = await persisted(page, s => s.subnets.some(x => x.name === 'Browser Network'), 'Subnet');
  assert.equal(sub.vlans.length, 1);
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  console.log('Subnet and linked VLAN form passed');
  const approvedSubnetId = sub.subnets.find(x => x.name === 'Browser Network').id;
  // IPAM Draft 01 Manage Subnets uses the real grouped hierarchy and edit actions.
  await page.locator('#sidebar [data-action="tab-ipam"]').click();
  await page.locator('#main-content .section-page-header [data-action="select-ipam-section"][data-view="manage"]').click();
  const approvedManage = page.locator('#main-content .ipam-manage');
  await approvedManage.waitFor();
  assert.ok(await approvedManage.getByRole('heading', {
    name: 'IP Address Blocks, Networks & VLANs'
  }).isVisible());
  assert.ok(await approvedManage.getByRole('heading', {
    name: 'VLAN Ownership Check'
  }).isVisible());
  assert.ok(await approvedManage.locator('[data-ipam-hierarchy-block="__unassigned__"]').isVisible());
  assert.ok(await approvedManage.getByText('Browser Network', {
    exact: true
  }).first().isVisible());
  assert.ok(await approvedManage.locator('[data-action="open-subnet-modal"]').isEnabled());
  assert.ok(await approvedManage.locator('[data-action="bulk-ip"]').isEnabled());
  assert.ok(await approvedManage.locator('[data-action="edit-subnet"][data-id="' + approvedSubnetId + '"]').isVisible());
  await approvedManage.locator('[data-action="edit-subnet"][data-id="' + approvedSubnetId + '"]').click();
  const ipamEditDialog = page.locator('#modal-content.ipam-record-modal');
  await ipamEditDialog.waitFor();
  assert.ok(await ipamEditDialog.locator('.ipam-modal-head h2').getByText('Edit Subnet', {
    exact: true
  }).isVisible(), 'Edit Subnet must use the same approved Draft 01 form');
  assert.equal(await ipamEditDialog.locator('#sub-name').inputValue(), 'Browser Network');
  assert.ok(await ipamEditDialog.locator('#sub-kind').isDisabled(), 'Editing a saved subnet must not allow its type to change');
  assert.ok(await ipamEditDialog.locator('.ipam-modal-actions [data-action="delete-subnet"]').isVisible(), 'The existing protected subnet delete action must stay available in the approved footer');
  await page.setViewportSize({
    width: 390,
    height: 844
  });
  assert.equal((await ipamEditDialog.locator('.ipam-form-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns)).trim().split(/\s+/).length, 1, 'Approved IPAM modal field grid must stack at mobile width');
  const mobileIpamCancel = ipamEditDialog.locator('[data-action="cancel-subnet-modal"]').last();
  await mobileIpamCancel.scrollIntoViewIfNeeded();
  const mobileIpamBounds = await mobileIpamCancel.boundingBox();
  assert.ok(mobileIpamBounds.y >= 0 && mobileIpamBounds.y + mobileIpamBounds.height <= 844, 'Tall mobile IPAM editors must allow the footer actions to scroll into view');
  await mobileIpamCancel.focus();
  assert.ok(await mobileIpamCancel.evaluate(el => document.activeElement === el), 'Mobile IPAM footer must remain keyboard accessible');
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await ipamEditDialog.locator('[data-action="cancel-subnet-modal"]').last().click();
  await page.locator('#modal-container').waitFor({
    state: 'hidden'
  });
  await approvedManage.locator('[data-action="ipam-open-network-addresses"][data-id="' + approvedSubnetId + '"]').click();
  assert.ok(await page.locator('#main-content .ipam-addresses #ipam-select-network').isVisible());
  await page.locator('#main-content .ipam-addresses [data-action="open-ip"][data-ip="10.64.20.2"]').click();
  const ipamAddressDialog = page.locator('#modal-content.ipam-record-modal');
  await ipamAddressDialog.waitFor();
  assert.ok(await ipamAddressDialog.locator('.ipam-modal-head h2').getByText('Configure IP:', {
    exact: false
  }).isVisible(), 'IP address editing must use the original approved Draft 01 modal header');
  assert.equal(await ipamAddressDialog.locator('.ipam-form-grid > .ipam-field').count(), 3, 'Approved address editor must retain Status, Hostname and IPAM Notes');
  await ipamAddressDialog.locator('#ip-notes').fill('Interface integration regression');
  await ipamAddressDialog.locator('button[type="submit"]').click();
  await persisted(page, s => s.ipAllocations['10.64.20.2']?.notes === 'Interface integration regression', 'Approved IPAM notes');
  await page.locator('#modal-container').waitFor({
    state: 'hidden'
  });
  await page.locator('#sidebar [data-action="tab-dashboard"]').click();
  console.log('Approved IPAM Draft 01 add/edit and address form save paths passed');
}

"use strict";

async function verifySubnetControlAccessibility(session) {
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
  for (const width of [1440, 390]) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    await go('ipam');
    await page.evaluate(() => openSubnetModal());
    for (const selector of ['#sub-kind', '#sub-parent', '#sub-cidr', '#sub-gw', '#sub-name', '#sub-vlan', '#sub-desc']) await height(selector);
    if (width === 1440) {
      const alignment = await page.evaluate(() => ['sub-name', 'sub-vlan'].map(id => document.getElementById(id).getBoundingClientRect().top));
      assert.equal(alignment[0], alignment[1], 'Network Name and VLAN inputs must align in their shared row');
    }
    await checkLayout('07-subnet-controls-' + width);
    await dismiss();
  }
  assert.deepEqual(errors, []);
}

const {prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifySubnets,{seed:seedverifySubnets});},
async()=>{await run(verifyOverviewTotals,{profile:'empty'});},
async()=>{await run(verifySubnetForms,{profile:'empty'});},
async()=>{await run(verifySubnetControlAccessibility);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});

module.exports.runNative=async function(){
await run(verifySubnets,{seed:seedverifySubnets});
};

const {startStaffLoginForm}=require('../fixtures/staff-account.cjs');
