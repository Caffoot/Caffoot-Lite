// Keep complete subnet identities readable without changing the linking workflow.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

const longName = 'Workshop And Remote Infrastructure Management Network For North And West Office <&>';
const selectedLabel = longName + ' — 10.0.0.0/24';

async function prepare({python, tmp}) {
  python(`import json,sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
    subnet=json.loads(db.execute("SELECT record_json FROM inventory_subnets WHERE id='lan'").fetchone()[0])
    subnet['name']=sys.argv[2]
    db.execute("UPDATE inventory_subnets SET record_json=? WHERE id='lan'",(json.dumps(subnet),))
`, [path.join(tmp, 'inventory.sqlite3'), longName]);
}

function detailField(page, panel, label) {
  return page.locator('#device-details-panel-' + panel + ' .device-details-field')
    .filter({has: page.locator('dt', {hasText: new RegExp('^' + label + '$')})}).locator('dd');
}

async function checkReadout({page}) {
  const before = await state(page);
  const select = page.locator('#device-ipam-link-subnet');
  const readout = page.locator('#device-ipam-link-selection');
  let linkRequests = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/devices/ipam/link') linkRequests++;
  });

  for(const fail of [false,true]){
    await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('inside');selectDeviceDetailsTab('network');});
    let release,started,finished;const hold=new Promise(r=>release=r),seen=new Promise(r=>started=r),done=new Promise(r=>finished=r);
    let reads=0;
    await page.route('**/api/inventory/state',async route=>{
      if(++reads!==1){await route.continue();return;}
      const response=await route.fetch();assert.equal(response.status(),200);started();await hold;
      if(fail)await route.abort('failed');else await route.fulfill({response});finished();
    });
    await page.locator('[data-action="open-device-ipam-link"]').click();await seen;
    await page.keyboard.press('Escape');await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional Unrelated IPAM Draft');
    await page.locator('#dev-name').focus();
    release();await done;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Unrelated IPAM Draft');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
    assert.equal(await select.isVisible(),false);
    assert.equal(linkRequests,0);assert.deepEqual((await state(page)).devices,before.devices);
    await page.evaluate(()=>closeModal(true));await page.unroute('**/api/inventory/state');
  }

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({width, height: width === 1440 ? 950 : 844});
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => {
        caffootSetTheme(theme);
        switchTab('devices');
        openDeviceDetailView('inside');
        selectDeviceDetailsTab('network');
      }, theme);
      assert.equal(await detailField(page, 'network', 'Subnet').innerText(), 'Not Linked');
      await page.locator('[data-action="open-device-ipam-link"]').click();
      await select.waitFor();
      assert.equal(await select.inputValue(), '');
      assert.equal(await readout.isVisible(), false);
      assert.equal(await select.getAttribute('required'), '');
      assert.equal(await select.isDisabled(), false);
      assert.match(await select.getAttribute('aria-describedby'), /device-ipam-link-selection/);

      // Retain empty-selection feedback and focus; the readout is a separate description.
      await page.locator('footer [type="submit"]').click();
      await page.locator('#device-ipam-link-subnet[aria-invalid="true"]:focus').waitFor();
      assert.match(await select.getAttribute('aria-describedby'), /validation-error/);
      assert.match(await select.getAttribute('aria-describedby'), /device-ipam-link-selection/);
      assert.equal(await readout.isVisible(), false);

      await select.selectOption('lan');
      assert.equal(await readout.innerText(), selectedLabel);
      assert.equal(await readout.locator('*').count(), 0, 'Subnet names remain plain text');
      assert.equal(await select.inputValue(), 'lan');
      const geometry = await readout.evaluate(element => {
        const box = element.getBoundingClientRect();
        const selectBox = document.getElementById('device-ipam-link-subnet').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        return {textFits: [...range.getClientRects()].every(rect => rect.left >= box.left - 1 && rect.right <= box.right + 1 && rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1),
          lines: range.getClientRects().length, below: box.top >= selectBox.bottom,
          overflow: element.scrollWidth - element.clientWidth,
          pageOverflow: document.documentElement.scrollWidth - innerWidth,
          whiteSpace: getComputedStyle(element).whiteSpace};
      });
      const diagnostic = JSON.stringify({width, theme, geometry});
      assert.ok(geometry.textFits && geometry.below, diagnostic);
      assert.ok(geometry.overflow <= 1 && geometry.pageOverflow <= 0, diagnostic);
      assert.equal(geometry.whiteSpace, 'normal', diagnostic);
      if (width < 700) assert.ok(geometry.lines > 1, diagnostic);
      await select.selectOption('');
      assert.equal(await readout.textContent(), '');
      assert.equal(await readout.isVisible(), false);
      await select.selectOption('lan');
      assert.equal(await readout.innerText(), selectedLabel);
      await page.locator('footer [data-action="cancel-device-ipam-link"]').click();
      await select.waitFor({state: 'detached'});
      assert.equal(await detailField(page, 'network', 'Subnet').innerText(), 'Not Linked');
      await page.evaluate(() => closeModal(true));
      assert.deepEqual(await state(page), before, 'Choosing and cancelling saves nothing');
      console.log('Selected subnet and Not Linked:', width, theme, 'passed');
    }
  }
  assert.equal(linkRequests, 0, 'Validation, selection and cancellation do not submit a link');

  // The no-suitable-subnet state retains its disabled selector and save control.
  await page.evaluate(() => {openDeviceDetailView('outside'); selectDeviceDetailsTab('network');});
  await page.locator('[data-action="open-device-ipam-link"]').click();
  await select.waitFor();
  assert.equal(await select.isDisabled(), true);
  assert.equal(await page.locator('footer [type="submit"]').isDisabled(), true);
  assert.equal(await readout.isVisible(), false);
  assert.match(await page.locator('#device-ipam-link-feedback').innerText(), /No suitable existing subnet/);
  await page.locator('footer [data-action="cancel-device-ipam-link"]').click();
  await page.evaluate(() => closeModal(true));
  assert.deepEqual(await state(page), before);

  // Check the neighbouring computed short values in their owning screen.
  await page.evaluate(() => openDeviceDetailView('inside'));
  assert.equal(await detailField(page, 'overview', 'Rack').innerText(), 'Not Racked');
  await page.evaluate(() => selectDeviceDetailsTab('software'));
  assert.equal(await detailField(page, 'software', 'Operating System').innerText(), 'Not Recorded');
  await page.evaluate(() => closeModal(true));
  await page.evaluate(() => {
    const device = appState.devices.find(row => row.id === 'inside');
    device.type = 'Server - Physical';
    device.typeDetails = {serverService_Hypervisor: true};
    openDeviceDetailView(device.id);
    selectDeviceDetailsTab('software');
  });
  assert.equal(await detailField(page, 'software', 'Hypervisor Software').innerText(), 'Not Recorded');
  assert.equal(await detailField(page, 'software', 'Version').innerText(), 'Not Recorded');
  await page.evaluate(() => {
    closeModal(true);
    const device = appState.devices.find(row => row.id === 'inside');
    device.type = 'Server - Virtual';
    device.isVirtual = true;
    delete device.virtualHostId;
    openDeviceDetailView(device.id);
    selectDeviceDetailsTab('location');
  });
  assert.equal(await detailField(page, 'location', 'Physical Host').innerText(), 'Not Assigned');
  await page.evaluate(() => {
    closeModal(true);
    const device = appState.devices.find(row => row.id === 'mounted');
    device.rackUStart = null;
    openDeviceDetailView(device.id);
    selectDeviceDetailsTab('location');
  });
  assert.equal(await detailField(page, 'location', 'Start U').innerText(), 'Not Assigned');
  await page.evaluate(() => {
    closeModal(true);
    const device = appState.devices.find(row => row.id === 'inside');
    device.dhcpAssigned = true;
    device.dhcpSubnetId = 'missing-subnet';
    device.primaryIp = '';
    openDeviceDetailView(device.id);
    selectDeviceDetailsTab('network');
  });
  assert.equal(await detailField(page, 'network', 'Subnet').innerText(), 'Not Available');
  await page.evaluate(() => closeModal(true));
  assert.deepEqual(await state(page), before, 'Display-only fallback fixtures do not save');

  // Reopening refreshes from the server; a deliberate link still saves both records.
  await page.evaluate(() => {openDeviceDetailView('inside-second'); selectDeviceDetailsTab('network');});
  await page.locator('[data-action="open-device-ipam-link"]').click();
  await select.waitFor();
  assert.equal(await select.inputValue(), '');
  assert.equal(await readout.isVisible(), false);
  await select.selectOption('lan');
  assert.equal(await readout.innerText(), selectedLabel);
  await page.locator('footer [type="submit"]').click();
  const after = await persisted(page, value => value.ipAllocations['10.0.0.21']?.deviceId === 'inside-second', 'Explicit link');
  await select.waitFor({state: 'detached'});
  assert.equal(linkRequests, 1);
  assert.equal(await detailField(page, 'network', 'Subnet').innerText(), '10.0.0.0/24');
  assert.notEqual(after.devices.find(row => row.id === 'inside-second').primaryIpMode, 'basic');
  assert.equal(after.ipAllocations['10.0.0.21'].status, 'Assigned');
  assert.deepEqual(after.subnets, before.subnets, 'Names, CIDRs and stored values are preserved');
  assert.deepEqual(after.ipAllocations['10.0.0.20'], before.ipAllocations['10.0.0.20']);
  console.log('Selected subnet: validation, cancellation, blocked state, computed statuses and explicit save passed.');
}

module.exports = {prepare};
if (require.main === module) run(checkReadout, {profile: 'placement', prepare}).catch(error => {console.error(error); process.exitCode = 1;});
