// Functional browser checks for ipam.

"use strict";

"use strict";

async function verifyAddressBrowsing(session) {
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
  const sub = await state(page);
  await page.locator('#sidebar [data-action="tab-ipam"]').click();
  await page.locator('#main-content .section-page-header [data-action="select-ipam-section"][data-view="addresses"]').click();
  const approvedAddresses = page.locator('#main-content .ipam-addresses');
  await approvedAddresses.waitFor();
  assert.ok(await approvedAddresses.locator('.ipam-subnet-bar #ipam-select-network').isVisible(), 'Approved IPAM Active Network / VLAN selector must render');
  assert.ok(await approvedAddresses.locator('.ipam-network-summary .ipam-util-numbers').isVisible(), 'Approved IPAM network identity and live capacity must render');
  assert.equal(await approvedAddresses.locator('.ipam-address-card').count(), 32, 'The published /24 initial host range must remain .1 through .32');
  assert.ok(await approvedAddresses.locator('[data-action="open-ip"][data-ip="10.64.20.2"]').isVisible(), 'Address cards must retain the existing IP allocation action');
  await approvedAddresses.locator('#ipam-status-filter').selectOption('Reserved');
  assert.equal(await approvedAddresses.locator('.ipam-address-card').count(), 1, 'IPAM status filter must keep displaying the reserved gateway');
  await approvedAddresses.locator('#ipam-status-filter').selectOption('All');
  await approvedAddresses.locator('#ipam-address-search').fill('10.64.20.17');
  assert.equal(await approvedAddresses.locator('.ipam-address-card').count(), 1, 'Approved IPAM address search must filter the live inventory');
  await approvedAddresses.locator('#ipam-address-search').fill('');
  await approvedAddresses.locator('[data-action="ip-range-33-64"]').click();
  assert.ok(await approvedAddresses.locator('[data-action="open-ip"][data-ip="10.64.20.33"]').isVisible(), 'Host range buttons must still browse the selected /24 network');
  assert.equal(await approvedAddresses.locator('[data-action="open-ip"][data-ip="10.64.20.1"]').count(), 0, 'Changing the selected host range must not display earlier addresses');
  await approvedAddresses.locator('[data-action="ip-range-1-32"]').click();
  await approvedAddresses.locator('#ipam-select-network').selectOption(sub.subnets.find(n => n.name === 'Browser Network').id);
  assert.ok(await approvedAddresses.locator('#ipam-next-free').isEnabled(), 'Existing next-available IP workflow must be accessible in the approved design');
  await page.locator('#sidebar [data-action="tab-dashboard"]').click();
  console.log('Approved live IPAM Address Allocations search, filters and ranges passed');
}

"use strict";

"use strict";

async function verifyAddressProtection(session) {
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
  const sub = await state(page),
    device = sub.devices.find(d => d.name === 'browser-device');
  // Published IPAM paths: device-linked notes and independent reservations.
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await page.evaluate(() => openIpModal('10.64.20.10'));
  assert.ok(await page.locator('#modal-content.ipam-record-modal .ipam-modal-explain.warn').isVisible(), 'Device-owned IP modal must explain that its assignment is protected');
  assert.ok(await page.locator('#ip-status').isDisabled(), 'Device-owned IP status must not be changed from IPAM');
  assert.ok(await page.locator('#ip-hostname').isDisabled(), 'Device-owned hostname must remain controlled by the Device form');
  assert.ok(await page.locator('#ip-notes').isEnabled(), 'Device-owned IPAM notes must remain editable for authorised users');
  await page.locator('#ip-notes').fill('Device IPAM notes kept independently');
  await page.locator('form[data-form-action="ip"] button[type="submit"]').click();
  await persisted(page, s => s.ipAllocations['10.64.20.10']?.notes === 'Device IPAM notes kept independently', 'Device-linked IPAM notes');
  assert.equal((await state(page)).ipAllocations['10.64.20.10'].deviceId, device.id);
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  await page.evaluate(() => openIpModal('10.64.20.15'));
  await page.locator('#ip-status').selectOption('Reserved');
  await page.locator('#ip-hostname').fill('spare-address');
  await page.locator('#ip-notes').fill('Independent reservation');
  await page.locator('form[data-form-action="ip"] button[type="submit"]').click();
  await persisted(page, s => s.ipAllocations['10.64.20.15']?.status === 'Reserved', 'Independent IPAM reservation');
  assert.equal((await state(page)).ipAllocations['10.64.20.15'].notes, 'Independent reservation');
  await page.waitForFunction(() => document.querySelector('#modal-container')?.classList.contains('hidden'));
  const subnetId = sub.subnets.find(x => x.name === 'Browser Network').id;
  await page.evaluate(id => openBulkIpModal(id), subnetId);
  const ipamBulkDialog = page.locator('#modal-content.ipam-record-modal');
  assert.ok(await ipamBulkDialog.locator('.ipam-modal-head h2').getByText('Bulk Edit IP Range', {
    exact: true
  }).isVisible(), 'Bulk IPAM editor must use the approved Draft 01 dialog structure');
  assert.equal(await ipamBulkDialog.locator('.ipam-form-grid > .ipam-field').count(), 5, 'Bulk IPAM editor must show the approved From, To, Status, Hostname and Notes controls');
  assert.equal(await page.locator('#bulk-start').inputValue(), '10.64.20.1', 'Bulk IPAM must default to a usable IP address rather than an internal host offset');
  await page.locator('#bulk-start').fill('10.64.20.20');
  await page.locator('#bulk-end').fill('10.64.20.22');
  await page.locator('#bulk-status').selectOption('Reserved');
  await page.locator('#bulk-hostname').fill('pool');
  await page.locator('#bulk-notes').fill('Bulk notes');
  await page.locator('form[data-form-action="bulk-ip"] button[type="submit"]').click();
  const previewIps = await page.evaluate(() => {
    const request = pendingBulkIpAssignment;
    if (!request) return [];
    return planBulkSubnetAddressAssignment(appState.subnets.find(s => s.id === request.subnetId), request.start, request.end, request.status, request.hostname, request.notes).changes.map(change => change.ip);
  });
  assert.deepEqual(previewIps, ['10.64.20.20', '10.64.20.21', '10.64.20.22'], 'Published bulk confirmation must show the selected address range');
  const bulkPreviewDialog = page.locator('#modal-content.ipam-record-modal');
  assert.ok(await bulkPreviewDialog.locator('.ipam-modal-head h2').getByText('Confirm bulk reservation', {
    exact: true
  }).isVisible(), 'The real bulk confirmation must use the approved Draft 01 modal');
  assert.ok(await bulkPreviewDialog.locator('.ipam-modal-actions [data-action="apply-bulk-ip-assignment"]').isVisible(), 'The existing protected Apply action must remain in the approved footer');
  await bulkPreviewDialog.locator('.ipam-modal-actions [data-action="return-from-bulk-ip-assignment"]').click();
  assert.equal(await page.locator('#bulk-start').inputValue(), '10.64.20.20', 'Going back from preview must preserve the original starting IP address');
  assert.equal(await page.locator('#bulk-end').inputValue(), '10.64.20.22', 'Going back from preview must preserve the original ending IP address');
  assert.equal(await page.locator('#bulk-hostname').inputValue(), 'pool', 'Going back from preview must not discard the hostname prefix');
  await page.locator('form[data-form-action="bulk-ip"] button[type="submit"]').click();
  await bulkPreviewDialog.locator('.ipam-modal-head h2').getByText('Confirm bulk reservation', {
    exact: true
  }).waitFor();
  const bulkResponse = page.waitForResponse(res => res.url().endsWith('/api/ipam/allocation/bulk'));
  await page.locator('[data-action="apply-bulk-ip-assignment"]').click();
  assert.equal((await bulkResponse).status(), 200, 'Bulk IPAM save request rejected');
  await persisted(page, s => [20, 21, 22].every(n => s.ipAllocations['10.64.20.' + n]?.status === 'Reserved'), 'Bulk IPAM reservation');
  assert.equal((await state(page)).ipAllocations['10.64.20.20'].notes, 'Bulk notes');
  await page.evaluate(id => deleteSubnet(id), subnetId);
  const blockedIpamDelete = page.locator('#modal-content.ipam-record-modal');
  assert.ok(await blockedIpamDelete.locator('.ipam-modal-head h2').getByText('Subnet Deletion Blocked', {
    exact: true
  }).isVisible(), 'Protected subnet deletion must retain its safety warning in the approved modal');
  assert.ok(await blockedIpamDelete.locator('[aria-label="Protected IP addresses"]').isVisible(), 'Blocked deletion must show the actual protected IP addresses');
  assert.ok((await state(page)).subnets.some(s => s.id === subnetId), 'Viewing a blocked deletion must never remove the selected subnet');
  await blockedIpamDelete.locator('.ipam-modal-actions [data-action="close-modal"]').click();
  await page.locator('#modal-container').waitFor({
    state: 'hidden'
  });
  await page.reload();
  await page.locator('#main-content .caffoot-dashboard').waitFor();
  assert.equal((await state(page)).ipAllocations['10.64.20.15'].hostname, 'spare-address');
  console.log('Published IPAM notes, independent reservation and bulk allocation saved and reloaded');
}

"use strict";

async function verifyAllocationNavigation(session) {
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
    await go('dashboard');
    for (const empty of [false, true]) {
      const backup = await page.evaluate(empty => {
        const backup = JSON.stringify({
          devices: appState.devices,
          subnets: appState.subnets,
          ipAllocations: appState.ipAllocations
        });
        if (empty) {
          appState.devices = [];
          appState.subnets = [];
          appState.ipAllocations = [];
          renderContent();
        }
        return backup;
      }, empty);
      const values = await measure(page),
        {
          action,
          stats
        } = values.allocation;
      if (empty) assert.deepEqual(values.allocation.counts, [0, 0, 0], 'Empty allocation counts');
      assert.ok(action.y >= stats.y + stats.height + 17, 'Allocation action has an independent 18px gap below all stats');
      await checkLayout('allocation-' + (empty ? 'empty' : 'populated'));
      const button = page.getByRole('button', {
        name: 'View IP Allocations',
        exact: true
      });
      if (empty) {
        await button.focus();
        await page.keyboard.press('Enter');
      } else await button.click();
      await page.waitForFunction(() => currentTab === 'ipam');
      await page.evaluate(backup => {
        Object.assign(appState, JSON.parse(backup));
        switchTab('dashboard');
      }, backup);
    }
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await run(verifyAddressBrowsing,{profile:'compatibility'});},
async()=>{await run(verifyAddressProtection,{profile:'compatibility'});},
async()=>{await run(verifyAllocationNavigation);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
