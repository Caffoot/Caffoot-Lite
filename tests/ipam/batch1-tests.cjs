// Focused Batch 1 workflow on the disposable application and SQLite database.
const assert = require('node:assert/strict');
const {run, persisted, state} = require('../fixtures/browser-session.cjs');

async function saveDevice(page, test, label) {
  await page.getByRole('button', {name:'Save Device',exact:true}).click();
  await persisted(page,test,label);
  await page.locator('#modal-container').waitFor({state:'hidden'});
}

run(async ({page}) => {
  await page.evaluate(() => openDeviceModal('visual-device-2'));
  await page.getByRole('tab',{name:'General',exact:true}).waitFor();
  const interfaces = page.locator('#device-interface-editor');
  await interfaces.locator('..').locator('summary').click();
  await interfaces.getByRole('button',{name:'Move networking to interfaces'}).click();
  await interfaces.getByLabel('Interface name').fill('Management');
  await interfaces.getByLabel('MAC address').fill('00-11-22-AA-BB-CC');
  await interfaces.getByRole('button',{name:'Add interface',exact:true}).click();
  const second = interfaces.locator('[data-network-interface]').nth(1);
  await second.getByLabel('Interface name').fill('Guest access');
  await second.getByLabel('DHCP Assigned').check();
  await saveDevice(page, s => s.batch1.devices['visual-device-2']?.networkInterfaces?.length===2, 'Network interfaces');

  const networked = await state(page);
  const active = networked.batch1.devices['visual-device-2'];
  assert.equal(active.networkInterfaces[0].addresses[0].address,'10.0.10.2');
  assert.equal(active.networkInterfaces[0].mac,'00:11:22:aa:bb:cc');
  assert.equal(active.networkInterfaces[1].dhcpAssigned,true);
  assert.equal(networked.ipAllocations['10.0.10.2'].status,'Assigned');

  await page.evaluate(() => openDeviceModal('visual-device-1'));
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  await page.getByRole('button',{name:'Add virtual drive'}).click();
  const drive = page.locator('[data-virtual-drive]').first();
  await drive.getByLabel('Name').fill('System');
  await drive.getByLabel('Capacity').fill('1.5');
  await drive.getByLabel('Unit').selectOption('TB');
  await page.getByRole('button',{name:'Add virtual drive'}).click();
  assert.match(await page.locator('[data-virtual-drive-summary]').textContent(), /Known total: 1.5 TB.*1 without/);
  await saveDevice(page, s => s.batch1.devices['visual-device-1']?.typeDetails?.virtualDrives?.length===2, 'Virtual Drives');

  await page.evaluate(() => openSubnetModal('net-0'));
  if (!(await page.locator('#sub-optional-details').evaluate(details => details.open))) {
    await page.locator('#sub-optional-details > summary').click();
  }
  await page.locator('#sub-network-services summary').click();
  await page.getByRole('button',{name:'Add DNS server'}).click();
  const service = page.locator('[data-service-row]');
  await service.getByLabel('Name').fill('Documented resolver');
  await service.getByLabel('IP address').fill('2001:db8::53');
  await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
  await persisted(page,s => s.batch1.subnets['net-0']?.dnsServers?.[0]?.address==='2001:db8::53','DNS documentation');
  await page.locator('#modal-container').waitFor({state:'hidden'});

  await page.evaluate(() => openIpModal('10.0.10.2'));
  await page.getByRole('button',{name:'Designate as honeypot'}).click();
  const marked = await persisted(page,s => s.batch1.ipAllocations['10.0.10.2']?.honeypot,'Honeypot designation');
  assert.equal(marked.ipAllocations['10.0.10.2'].status,'Assigned');
  await page.getByRole('button',{name:'Clear honeypot designation'}).waitFor();
  await page.evaluate(() => {
    closeModal(true);
    activeIpamTab = 'addresses';
    selectedSubnetId = 'net-0';
    switchTab('ipam');
  });
  const marker = page.getByRole('button',{name:/View 10\.0\.10\.2,.*Honeypot/});
  await marker.locator('.ipam-honeypot-shield').waitFor();

  await page.evaluate(() => openSubnetModal());
  await page.locator('#sub-name').fill('IPv6 recorded addresses');
  await page.locator('#sub-cidr').fill('fd20:0:0:0::/64');
  await page.locator('#sub-purpose').selectOption('LAN');
  await page.locator('#sub-gateway-state').selectOption('none');
  await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
  const dualStack = await persisted(page,s => s.subnets.some(net => net.cidr==='fd20::/64'),'IPv6 subnet');
  const v6 = dualStack.subnets.find(net => net.cidr==='fd20::/64');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.locator('#ipam-select-network').selectOption(v6.id);
  await page.getByRole('heading',{name:'Recorded IPv6 addresses'}).waitFor();
  assert.equal(await page.locator('#ipam-address-grid').count(),0);
  await page.getByLabel('IPv6 address').fill('fd20::43');
  await page.getByRole('button',{name:'Record address',exact:true}).click();
  await page.locator('#ip-status').selectOption('Assigned');
  await page.locator('form[data-form-action="ip"] button[type="submit"]').click();
  await persisted(page,s => s.ipAllocations['fd20::43']?.status==='Assigned','IPv6 allocation');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'View fd20::43',exact:true}).click();
  await page.getByRole('button',{name:'Designate as honeypot'}).click();
  await persisted(page,s => s.batch1.ipAllocations['fd20::43']?.honeypot,'IPv6 honeypot');
  await page.getByRole('button',{name:'Clear honeypot designation'}).waitFor();
  await page.evaluate(() => closeModal(true));
  await page.getByRole('button',{name:'View fd20::43, Honeypot',exact:true})
    .locator('.ipam-honeypot-shield').waitFor();
}).then(() => console.log('PASS: interfaces, VM drives, DNS, IPv6 recorded addresses and accessible honeypot designations')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
