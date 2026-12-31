// Check advanced networking and virtual drives using a disposable application and SQLite database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {run, persisted, state} = require('../fixtures/browser-session.cjs');

const {layoutSuite}=require('../fixtures/ui-layout.cjs');
const one={count:1}, two={count:2};
function layouts() {
  const primary=(width,text)=>({count:1,text,...(width<=700?{min:{height:44}}:{})});
  const device=(required,rules,edit=true)=>({
    root:'#modal-content > .device-editor-dialog',required,role:'Devices editor',cap:1320,
    source:'interface/application.js',rules:width=>({
      '.device-review-footer [type="submit"]':primary(width,'Save Device'),
      ...(edit?{'.device-review-footer [data-action="device-editor-back"]':primary(width,'Back To Details')}:
        {'.device-review-footer [data-action="close-modal"]':primary(width,'Cancel')}),...rules
    })
  });
  const invalid=key=>'[data-field="'+key+'"][aria-invalid="true"]:focus';
  const network=key=>device(invalid(key),{'[data-network-interface]':two,
    '#device-interface-hardware [data-field="mac"]':two});
  const vm=key=>device(key?invalid(key):'#virtual-drive-editor',{
    '[data-virtual-drive]':key?one:two,'#dev-vm-ram-gb':one,'#dev-vm-vcpu':one,
    '#device-form-tab-hardware':{count:0,present:1},'#virtual-drive-editor':{css:{marginTop:'20px'}},
    '#virtual-drive-editor .device-review-field > span':{css:{fontSize:'12px',fontWeight:'750'},readable:true}
  });
  const ipam=(required,rules,subnet=false)=>({
    root:'#modal-content.ipam-modal',required,role:'IPAM editor',cap:subnet?1030:580,
    ...(subnet?{additionalWidths:[1066,1065]}:{}),
    source:'interface/screens/ipam.html',rules:width=>({
      ...(subnet?{':scope':{count:1,size:{width:width>=1066?1030:Math.min(575,width-36)}}}:{}),
      ...(!subnet?{'.modal-scroll-body':{count:1,bounded:true},'.ipam-modal-head .app-modal-close':{count:1,reachable:true}}:{}),
      '.ipam-modal-actions [type="submit"]':primary(width,subnet?'Save Subnet':'Save IP'),
      ['.ipam-modal-actions [data-action="'+(subnet?'cancel-subnet-modal':'close-modal')+'"]']:primary(width,'Cancel'),
      ...rules
    })
  });
  const marked=ipam('.ipam-honeypot-shield',{'.ipam-honeypot-legend button':{text:'Clear Honeypot Designation',count:1}});
  const dns=required=>ipam(required,{'[data-service-row]':one,'#sub-network-services[open]':one,
    '[data-service-row] > .ipam-form-grid':{next:'.ipam-service-actions',gap:12},
    '[data-service-row] > .ipam-service-actions':{count:1,css:{columnGap:'10px',rowGap:'12px'}},
    '[data-service-row] > .ipam-service-actions > button':{count:1,size:{height:40},reachable:true}
  },true);
  return layoutSuite({
    mac:network('mac'),ports:device(invalid('count'),{'#device-port-groups [data-network-port-group]':one,'#device-form-tab-hardware[aria-selected="true"]':one}),wan:device(invalid('interfaceId'),{'[data-network-interface]':one},false),
    dhcp:device('#dev-dhcp-assigned:checked',{'#device-form-tab-networking[aria-selected="true"]':one},false),
    converted:device('[data-network-interface]',{'#device-interface-editor':one}),
    direct:device('#device-address-editor [data-network-address]',{
      '#device-address-editor [data-network-address]':two,
      '#device-address-editor [data-network-edit="add-direct-address"]':{count:1,reachable:true},
      '#device-form-tab-networking[aria-selected="true"]':one
    },false),
    capacity:vm('capacity'),unit:vm('unit'),drives:vm(),saved:vm(),
    dns:dns('[data-service-row] [data-field="address"]'),'dns-invalid':dns(invalid('address')),
    'marked-v4':marked,'marked-v6':marked,
    'record-v6':{root:'form[data-form-action="record-ipv6"]',role:'IPAM editor',source:'interface/application.js',
      required:'[name="ipv6"]',rules:width=>({'label.ipam-field > span':{count:1,title:true,text:'IPv6 Address'},'[type="submit"]':primary(width,'Record Address')})},
    'assign-v6':ipam('#ip-status:enabled',{'#ip-hostname':one,'#ip-notes':one})
  });
}

async function checkSavedDesignationRefresh({page,context,address,tmp,python}) {
  const ip='10.0.10.2';
  const original=(await state(page)).ipAllocations[ip];
  const auditCount=()=>Number(python("import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); print(db.execute(\"SELECT count(*) FROM inventory_change_history WHERE record_json LIKE '%honeypot%'\").fetchone()[0])",[tmp+'/inventory.sqlite3']));
  const beforeAudit=auditCount();
  let posts=0;
  page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/ipam/allocation/save'))posts++;});
  for(const enabled of [true,false]) {
    const caption=enabled?'Designate As Honeypot':'Clear Honeypot Designation';
    await page.evaluate(ip=>{closeModal(true);openIpModal(ip);},ip);
    const action=page.getByRole('button',{name:caption,exact:true});
    // Reject only the read after the real committed write.
    await page.route('**/api/inventory/state',route=>route.fulfill({status:503,json:{error:'Fictional refresh failure'}}));
    const write=page.waitForResponse(response=>response.url().endsWith('/api/ipam/allocation/save')&&response.request().method()==='POST');
    await action.click();assert.equal((await write).status(),200);
    const notice = 'Honeypot designation saved. Unable to refresh the latest inventory. Reload the page to see the saved change.';
    const notification = page.locator('#toast[role="status"]');
    await notification.getByText(notice,{exact:true}).waitFor();
    await page.waitForFunction(()=> {
      const toast=document.getElementById('toast');
      return !toast.classList.contains('opacity-0') && Number(getComputedStyle(toast).opacity)>0;
    });
    assert.equal(await notification.getAttribute('data-notification-type'),'error');
    assert.equal(await page.getByText(notice,{exact:true}).count(),1,'One independent saved-change notification');
    assert.equal(await page.locator('#modal-content').getByText(notice,{exact:true}).count(),0,'No duplicate form message');
    assert.equal(await page.locator('#modal-content [data-form-error].is-visible, #modal-content [aria-invalid="true"]').count(),0,'A confirmed save does not mark form controls invalid');
    assert.ok(await action.isDisabled());
    await page.evaluate(ip=>{closeModal(true);openIpModal(ip);},ip);
    assert.ok(await page.getByRole('button',{name:caption,exact:true}).isDisabled());
    const snapshot=await(await context.request.get(address+'/api/inventory/state')).json();
    assert.equal(snapshot.batch1.ipAllocations[ip]?.honeypot===true,enabled);
    assert.deepEqual(snapshot.ipAllocations[ip],original);
    assert.equal(posts,enabled?1:2,'No automatic repeat write');
    assert.equal(auditCount(),beforeAudit+(enabled?1:2));
    await page.unroute('**/api/inventory/state');
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(ip=>openIpModal(ip),ip);
    assert.ok(await page.getByRole('button',{name:enabled?'Clear Honeypot Designation':'Designate As Honeypot',exact:true}).isEnabled());
  }
  // A genuinely rejected write retains its own feedback and allows another attempt.
  await page.route('**/api/ipam/allocation/save',route=>route.fulfill({status:409,json:{error:'Fictional designation rejection'}}));
  await page.getByRole('button',{name:'Designate As Honeypot',exact:true}).click();
  await page.locator('#modal-content').getByText('Fictional designation rejection',{exact:true}).waitFor();
  assert.ok(await page.getByRole('button',{name:'Designate As Honeypot',exact:true}).isEnabled());
  assert.equal(auditCount(),beforeAudit+2);
  assert.deepEqual((await state(page)).ipAllocations[ip],original);
  await page.unroute('**/api/ipam/allocation/save');
  // Clear the deliberately persistent rejection notification through a fresh page load.
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
}

async function rejectField(page, field, message, save = 'Save Device') {
  const draft = await field.inputValue();
  await page.getByRole('button', {name:save, exact:true}).click();
  await field.evaluate(element => {
    if (element !== document.activeElement || element.getAttribute('aria-invalid') !== 'true')
      throw Error('Expected focus and invalid state on the rejected field');
  });
  const error = await field.getAttribute('aria-describedby');
  assert.equal(await page.locator('#' + error).textContent(), message);
  assert.equal(await field.inputValue(), draft);
}

async function saveDevice(page, test, label) {
  await page.getByRole('button', {name:'Save Device',exact:true}).click();
  await persisted(page,test,label);
  await page.locator('#modal-container').waitFor({state:'hidden'});
}

async function checkDhcpOnlyConversion(page,layout) {
  const name = 'Fictional DHCP-only workstation';
  await page.evaluate(() => openDeviceModal());
  const form = page.locator('#device-editor-form');
  await form.locator('#dev-type').selectOption('Desktop');
  await form.locator('#dev-name').fill(name);
  await form.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();
  await form.locator('#dev-subnet').selectOption('net-1');
  await form.locator('#dev-dhcp-assigned').check();
  await layout.measure(page,'dhcp');
  await saveDevice(page, s => s.devices.some(d => d.name === name && d.dhcpAssigned === true), 'Simple DHCP Device');
  const before = await state(page);
  const device = before.devices.find(d => d.name === name);
  // The retired server is deliberately excluded by #291, as is the DHCP workstation.
  const retired = before.devices.find(d => d.name === 'Legacy-Test-01');
  assert.equal(retired.status, 'Retired');
  assert.ok(!retired.primaryIp);
  assert.deepEqual(before.deviceDocumentationReasons[retired.id], []);
  assert.ok(!before.deviceDocumentationReasons[device.id].includes('ip'));
  const missingIds = snapshot => Object.keys(snapshot.deviceDocumentationReasons)
    .filter(id => snapshot.deviceDocumentationReasons[id].includes('ip')).sort();
  assert.deepEqual(missingIds(before), []);

  await page.evaluate(id => openDeviceModal(id), device.id);
  const editor = page.locator('#device-interface-editor');
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  const hardwareInterfaces=page.locator('#device-interface-hardware');
  await hardwareInterfaces.getByRole('button',{name:'Add Network Interface'}).click();
  await hardwareInterfaces.getByLabel('Interface Name').fill('Office LAN');
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  await page.locator('#device-address-editor [data-network-interface]').getByLabel('DHCP Assigned').uncheck();
  assert.equal(await editor.locator('..').evaluate(node=>node.open),true,'Populated Network Configuration opens without an extra click');
  const lanEditor=editor.locator('[data-network-interface]').filter({hasText:'Office LAN'});
  await lanEditor.getByLabel('DHCP Assigned').check();
  await lanEditor.getByLabel('DHCP Subnet').selectOption('net-1');
  await layout.measure(page,'converted');
  await saveDevice(page, s => s.batch1.devices[device.id]?.networkInterfaces?.some(item=>item.dhcpSubnetId === 'net-1'),
    'Converted DHCP-only Device');
  const after = await state(page);
  const lan = after.batch1.devices[device.id].networkInterfaces.find(item=>item.name==='Office LAN');
  assert.equal(lan.dhcpAssigned, true);
  assert.deepEqual(lan.addresses, []);
  assert.deepEqual(after.ipAllocations, before.ipAllocations);
  assert.ok(!after.deviceDocumentationReasons[device.id].includes('ip'));
  assert.deepEqual(after.deviceDocumentationReasons[retired.id], []);
  assert.deepEqual(missingIds(after), missingIds(before));

  await page.evaluate(() => {activeDeviceDetailsTab='inventory'; switchTab('devices');});
  const inventory = page.locator('[data-device-panel="inventory"]');
  const deviceRow = value => inventory.locator('tr').filter({has: page.getByRole('button', {name:value,exact:true})});
  await page.locator('#inventory-view-selector').waitFor();
  await deviceRow(name).waitFor();
  assert.equal(await deviceRow(name).locator('.device-ip').textContent(), 'DHCP Assigned');
  assert.equal(await deviceRow('Core-Switch-01').locator('.device-ip').textContent(), '10.0.10.2');
  await inventory.locator('#device-more-filters > summary').click();
  await inventory.locator('#device-assignment-filter').selectOption('dhcp');
  assert.deepEqual(await inventory.locator('button.device-name').allTextContents(), [name]);
  await inventory.locator('#device-assignment-filter').selectOption('unassigned');
  assert.equal(await deviceRow(name).count(), 0);
  await inventory.locator('#device-assignment-filter').selectOption('');

  await page.evaluate(() => {activeDeviceDetailsTab='overview'; deviceIntelligenceTab='overview'; switchTab('devices');});
  await page.getByRole('tab', {name:'Data Quality',exact:true}).click();
  const missing = page.locator('[data-action="device-intelligence-drilldown"][data-kind="missing"][data-value="ip"]');
  assert.equal(await missing.locator('.quality-number').innerText(), '0');
  await missing.click();
  await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await deviceRow(name).count(), 0);
  assert.equal(await deviceRow(retired.name).count(), 0);
  assert.deepEqual(await inventory.locator('button.device-name').allTextContents(), []);

  const download = page.waitForEvent('download');
  await page.evaluate(() => downloadInventoryReportCsv('devices'));
  const csv = (await fs.readFile(await (await download).path(),'utf8')).split(/\r?\n/);
  const columns = csv[0].split(',');
  const primary = columns.indexOf('"Primary IP"');
  const assignment = columns.indexOf('"Address Type"');
  assert.ok(primary >= 0 && assignment >= 0);
  const dhcp = csv.find(row => row.startsWith('"Fictional DHCP-only workstation",')).split(',');
  const mixed = csv.find(row => row.startsWith('"Core-Switch-01",')).split(',');
  assert.deepEqual([dhcp[primary], dhcp[assignment]], ['""', '"DHCP Assigned"']);
  assert.deepEqual([mixed[primary], mixed[assignment]], ['"10.0.10.2"', '"Static Address"']);

  await page.evaluate(id => openDeviceDetailView(id), device.id);
  await page.getByRole('tab', {name:'Network',exact:true}).click();
  assert.match(await page.locator('#device-details-panel-network').innerText(), /Workstations — 10\.0\.20\.0\/24/);
  await page.evaluate(() => closeModal(true));
}

if (require.main===module) run(async session => {
  const {page}=session;
  await checkSavedDesignationRefresh(session);
  const layout=layouts();
  await page.evaluate(() => openDeviceModal('visual-device-2'));
  await page.getByRole('tab',{name:'General',exact:true}).waitFor();
  const interfaces = page.locator('#device-interface-editor'), interfaceHardware=page.locator('#device-interface-hardware');
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  await page.locator('.named-interfaces summary').click();
  await interfaceHardware.getByRole('button',{name:'Add Network Interface'}).click();
  await interfaceHardware.getByLabel('Interface Name').fill('Management');
  await interfaceHardware.getByLabel('MAC Address').fill('00-11-22-AA-BB-CC');
  await interfaceHardware.getByRole('button',{name:'Add Network Interface',exact:true}).click();
  const second = interfaceHardware.locator('[data-network-interface]').nth(1);
  await second.getByLabel('Interface Name').fill('Guest access');
  const mac = second.locator('[data-field="mac"]');
  await mac.fill('incorrect');
  await rejectField(page, mac, 'Enter a six-octet MAC address.');
  await layout.measure(page,'mac');
  assert.equal(await second.getByLabel('Interface Name').inputValue(), 'Guest access');
  await mac.fill('');
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  await page.locator('#device-address-editor [data-field="assignedInterface"]').selectOption({label:'Management'});
  const disclosure=interfaces.locator('..');
  if(!await disclosure.evaluate(node=>node.open)) await disclosure.locator('summary').click();
  await interfaces.getByRole('group',{name:'Guest access',exact:true}).getByLabel('DHCP Assigned').check();
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  const hardware = page.locator('#device-port-groups');
  await hardware.getByRole('button',{name:'Add Port Group',exact:true}).click();
  assert.equal(await interfaces.getByRole('button',{name:'Add Port Group',exact:true}).count(),0);
  const count = hardware.locator('[data-field="count"]');
  await count.fill('-1');
  await rejectField(page, count, 'Port group count must be a positive whole number.');
  await layout.measure(page,'ports');
  await count.fill('4');
  await saveDevice(page, s => s.batch1.devices['visual-device-2']?.networkInterfaces?.filter(row=>row.name!==null).length===2, 'Network interfaces');

  const networked = await state(page);
  const active = networked.batch1.devices['visual-device-2'];
  const management=active.networkInterfaces.find(row=>row.name==='Management');
  assert.equal(management.addresses[0].address,'10.0.10.2');
  assert.equal(management.mac,'00:11:22:aa:bb:cc');
  assert.equal(active.networkInterfaces.find(row=>row.name==='Guest access').dhcpAssigned,true);
  assert.equal(networked.ipAllocations['10.0.10.2'].status,'Assigned');
  assert.equal(active.portGroups[0].count,4);
  const {context,address}=session;
  const actor=await(await context.request.get(address+'/api/session')).json();
  const fixtureId='legacy-group-without-ip';
  const record={id:fixtureId,name:'Fictional Server With Legacy Port Group',type:'Server - Physical',
    mountType:'On A Desk',location:'Office',status:'Retired',primaryIp:''};
  const create=data=>context.request.post(address+'/api/devices/create',{
    headers:{Origin:address,'X-CSRF-Token':actor.csrf_token},data
  });
  const rejected=await create({record,networking:{
    details:{portGroups:[{id:'new-'+crypto.randomUUID(),count:6}]},reviews:{}
  }});
  assert.equal(rejected.status(),400);
  assert.match((await rejected.json()).error,/Port Groups require supported physical network equipment/);
  const response=await create({record});
  assert.equal(response.status(),200,await response.text());
  // Only the historical group predates the current creation rules. Edit it through the normal form.
  const groupId=crypto.randomUUID();
  session.python(`import sqlite3, sys
from backend.advanced_inventory_storage import write_advanced_inventory
with sqlite3.connect(sys.argv[1]) as db:
    db.execute('BEGIN IMMEDIATE')
    write_advanced_inventory(db, 'devices', sys.argv[2], {'portGroups':[{'id':sys.argv[3], 'count':6}]})
`,[session.tmp+'/inventory.sqlite3',fixtureId,groupId]);
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(id => openDeviceModal(id),fixtureId);
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  assert.equal(await hardware.getByRole('button',{name:'Add Port Group',exact:true}).count(),0);
  const recordedCount=hardware.locator('[data-field="count"]');
  assert.equal(await recordedCount.inputValue(),'6');
  await recordedCount.fill('8');
  await saveDevice(page,s=>s.batch1.devices[fixtureId]?.portGroups?.[0]?.count===8,'Correct a legacy Port Group without an IP');
  const withoutAddress=await state(page);
  assert.equal(withoutAddress.devices.find(device=>device.id===fixtureId).primaryIp || '', '');
  assert.deepEqual(withoutAddress.batch1.devices[fixtureId].portGroups,[{id:groupId,count:8}]);
  assert.equal(Object.hasOwn(withoutAddress.batch1.devices[fixtureId],'networkInterfaces'),false);
  assert.deepEqual(withoutAddress.ipAllocations,networked.ipAllocations);
  await page.evaluate(id => openDeviceDetailView(id),fixtureId);
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  await page.getByRole('heading',{name:'Port Groups',exact:true}).waitFor();
  await page.evaluate(() => closeModal(true));
  await checkDhcpOnlyConversion(page,layout);

  await page.evaluate(() => openDeviceModal('visual-device-1'));
  const resources = page.locator('#device-form-panel-general #virtual-fields');
  await resources.locator('#virtual-drive-editor').waitFor({state:'visible'});
  assert.equal(await page.locator('#device-form-tab-hardware').isVisible(),false);
  assert.equal(await resources.locator('#dev-vm-vcpu').isVisible(),true);
  assert.equal(await resources.locator('#dev-vm-ram-gb').isVisible(),true);
  await resources.getByRole('button',{name:'Add Virtual Drive'}).click();
  const drive = page.locator('[data-virtual-drive]').first();
  await drive.getByLabel('Name').fill('System');
  const capacity = drive.locator('[data-field="capacity"]');
  await capacity.fill('-1');
  await rejectField(page, capacity, 'Enter a positive Virtual Drive capacity.');
  await layout.measure(page,'capacity');
  await capacity.fill('1.5');
  await rejectField(page, drive.locator('[data-field="unit"]'), 'Select GB or TB for this Virtual Drive.');
  await layout.measure(page,'unit');
  await drive.getByLabel('Unit').selectOption('TB');
  await page.getByRole('button',{name:'Add Virtual Drive'}).click();
  assert.match(await page.locator('[data-virtual-drive-summary]').textContent(), /Known total: 1.5 TB.*1 without/);
  await layout.measure(page,'drives');
  await saveDevice(page, s => s.batch1.devices['visual-device-1']?.typeDetails?.virtualDrives?.length===2, 'Virtual Drives');
  await page.evaluate(() => openDeviceModal('visual-device-1'));
  await resources.locator('#virtual-drive-editor').waitFor({state:'visible'});
  assert.equal(await resources.locator('[data-virtual-drive]').count(),2);
  assert.equal(await resources.locator('[data-virtual-drive]').first().getByLabel('Name').inputValue(),'System');
  await layout.measure(page,'saved');
  assert.match(await resources.locator('[data-virtual-drive-summary]').textContent(), /Known total: 1.5 TB.*1 without/);
  const adapterCount=resources.locator('#dev-vm-nic-count');
  await adapterCount.fill('0');await adapterCount.press('Tab');
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  const vmAddresses=page.locator('#device-address-editor');
  await vmAddresses.getByRole('button',{name:'Add IP Address',exact:true}).click();
  const addressRows=vmAddresses.locator('[data-network-address]');
  async function verifyAdapterChoices(count) {
    assert.equal(await addressRows.count(),2,'Existing Primary IP and newly added address');
    assert.equal(await vmAddresses.locator('select[data-field="assignedInterface"]').count(),count===0?0:2);
    const expected=[['','Device-Level Address'],...Array.from({length:count},(_,index)=>
      ['adapter:'+(index+1),'Virtual Adapter '+(index+1)])];
    for(const row of await addressRows.all()){
      const selector=row.locator('select[data-field="assignedInterface"]');
      assert.equal(await selector.count(),count===0?0:1);
      assert.equal(await row.locator('[data-adapter-number]').count(),0);
      if(count===0) {
        assert.equal(await row.locator('option[value^="adapter:"]').count(),0);
      } else {
        assert.deepEqual(await selector.locator('option').evaluateAll(options=>
          options.map(option=>[option.value,option.textContent])),expected);
      }
    }
  }
  await verifyAdapterChoices(0);
  for(const count of [1,2,6]){
    await page.getByRole('tab',{name:'General',exact:true}).click();
    await adapterCount.fill(String(count));await adapterCount.press('Tab');
    await page.getByRole('tab',{name:'Networking',exact:true}).click();
    await verifyAdapterChoices(count);
  }
  const newAddress=vmAddresses.locator('[data-network-address]').last();
  await newAddress.locator('[data-field="subnetId"]').selectOption('net-0');
  const available=newAddress.locator('[data-available-address]');
  const next=await available.locator('option').nth(1).getAttribute('value');
  await available.selectOption(next);
  await newAddress.locator('[data-field="assignedInterface"]').selectOption('adapter:6');
  await saveDevice(page,s=>s.batch1.devices['visual-device-1']?.networkInterfaces?.some(row=>
    row.adapterNumber===6 && row.addresses[0]?.address===next),'Explicit Virtual Adapter assignment');
  await page.evaluate(() => openDeviceModal('visual-device-1'));
  await adapterCount.fill('2');await adapterCount.press('Tab');
  await rejectField(page,adapterCount,'Virtual Network Adapters cannot be fewer than the highest assigned Virtual Adapter number');
  const stillSaved=(await state(page)).batch1.devices['visual-device-1'].networkInterfaces;
  assert.equal(stillSaved.find(row=>row.adapterNumber===6).addresses[0].address,next);
  await page.evaluate(() => closeModal(true));
  await page.evaluate(() => openDeviceDetailView('visual-device-1'));
  const details = page.locator('#device-details-panel-overview');
  await details.waitFor({state:'visible'});
  const allocated = details.locator('section.device-details-section').filter({has:page.getByRole('heading',{name:'Allocated Virtual Hardware',exact:true})});
  assert.equal(await allocated.count(),1);
  assert.equal(await allocated.getByRole('heading',{name:'Virtual Drives',exact:true}).isVisible(),true);
  assert.match(await allocated.innerText(), /Known total: 1.5 TB/);
  assert.equal(await page.locator('#device-details-tab-hardware').count(),0);
  await page.evaluate(() => closeModal(true));

  await page.evaluate(() => openSubnetModal('net-0'));
  if (!(await page.locator('#sub-optional-details').evaluate(details => details.open))) {
    await page.locator('#sub-optional-details > summary').click();
  }
  const serviceDisclosure = page.locator('#sub-network-services > summary');
  assert.equal(await serviceDisclosure.innerText(), 'DHCP And DNS Servers');
  assert.ok(await serviceDisclosure.evaluate(el => el.parentElement.classList.contains('ipam-optional-planning') && !el.classList.contains('btn')));
  await serviceDisclosure.click();
  assert.equal(await page.locator('#sub-network-services').evaluate(el => el.open), true);
  await page.getByRole('button',{name:'Add DHCP Server',exact:true}).click();
  const dhcpRow=page.locator('[data-service-kind="dhcpServers"] [data-service-row]');
  await rejectField(page,dhcpRow.locator('[data-field="address"]'),'Enter a name or IP address for the external DHCP Server.','Save Subnet');
  await dhcpRow.locator('[data-field="address"]').fill('10.0.10,4');
  await rejectField(page,dhcpRow.locator('[data-field="address"]'),'Enter a valid IP address for the external DHCP Server.','Save Subnet');
  await dhcpRow.getByRole('button',{name:'Remove Server',exact:true}).click();
  await page.getByRole('button',{name:'Add DNS server'}).click();
  const service = page.locator('[data-service-row]');
  await rejectField(page, service.locator('[data-field="address"]'), 'Enter a name or IP address for the external DNS Server.', 'Save Subnet');
  await service.getByLabel('Name',{exact:true}).fill('Documented resolver');
  await layout.measure(page,'dns');
  const resolver = service.locator('[data-field="address"]');
  await resolver.fill('invalid');
  await rejectField(page, resolver, 'Enter a valid IP address for the external DNS Server.', 'Save Subnet');
  await layout.measure(page,'dns-invalid');
  assert.equal(await service.getByLabel('Name',{exact:true}).inputValue(), 'Documented resolver');
  await resolver.fill('2001:db8::53');
  await page.getByRole('button',{name:'Save Subnet',exact:true}).click();
  await persisted(page,s => s.batch1.subnets['net-0']?.dnsServers?.[0]?.address==='2001:db8::53','DNS documentation');
  await page.locator('#modal-container').waitFor({state:'hidden'});

  await page.evaluate(() => openIpModal('10.0.10.2'));
  await page.getByRole('button',{name:'Designate As Honeypot'}).click();
  const marked = await persisted(page,s => s.batch1.ipAllocations['10.0.10.2']?.honeypot,'Honeypot designation');
  assert.equal(marked.ipAllocations['10.0.10.2'].status,'Assigned');
  await page.getByRole('button',{name:'Clear Honeypot Designation'}).waitFor();
  await layout.measure(page,'marked-v4');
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
  await page.getByRole('heading',{name:'Recorded IPv6 Addresses'}).waitFor();
  assert.equal(await page.locator('#ipam-address-grid').count(),0);
  await page.getByLabel('IPv6 Address').fill('fd20::ffff:abcd:eeee:1234');
  await layout.measure(page,'record-v6');
  await page.getByRole('button',{name:'Record Address',exact:true}).click();
  await page.locator('#ip-status').selectOption('Assigned');
  await layout.measure(page,'assign-v6');
  await page.locator('form[data-form-action="ip"] button[type="submit"]').click();
  await persisted(page,s => s.ipAllocations['fd20::ffff:abcd:eeee:1234']?.status==='Assigned','IPv6 allocation');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'View fd20::ffff:abcd:eeee:1234',exact:true}).click();
  await page.getByRole('button',{name:'Designate As Honeypot'}).click();
  await persisted(page,s => s.batch1.ipAllocations['fd20::ffff:abcd:eeee:1234']?.honeypot,'IPv6 honeypot');
  await page.getByRole('button',{name:'Clear Honeypot Designation'}).waitFor();
  await layout.measure(page,'marked-v6');
  await page.evaluate(() => closeModal(true));
  await page.getByRole('button',{name:'View fd20::ffff:abcd:eeee:1234, Honeypot',exact:true})
    .locator('.ipam-honeypot-shield').waitFor();
  for (const theme of ['light','dark']) {
    await page.evaluate(value => caffootSetTheme(value), theme);
    await page.setViewportSize({width:320,height:844});
    const row = page.locator('.ipv6-addresses li').filter({hasText:'Honeypot'});
    assert.ok(await row.evaluate(element => element.scrollWidth <= element.clientWidth &&
      element.getBoundingClientRect().right <= innerWidth && getComputedStyle(element.parentElement).listStyleType === 'none'));
    await row.getByRole('button').focus();
    assert.ok(await row.getByRole('button').evaluate(element => element === document.activeElement));
  }
  await page.setViewportSize({width:1440,height:950});
  await page.evaluate(() => { switchTab('devices'); openDeviceModal(); });
  const form = page.locator('#device-editor-form');
  await form.locator('#dev-type').selectOption('Router');
  await form.locator('#dev-mount-type').selectOption('On A Desk');
  await form.locator('#dev-name').fill('Example edge router');
  await form.locator('#dev-location').selectOption('Office');
  const editor = form.locator('#device-interface-editor');
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  await interfaceHardware.getByRole('button',{name:'Add Network Interface'}).click();
  await interfaceHardware.getByLabel('Interface Name').fill('Internet');
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  if(!await editor.locator('..').evaluate(node=>node.open)) await editor.locator('..').locator('summary').click();
  await editor.getByRole('button',{name:'Add WAN Connection'}).click();
  await editor.getByLabel('Provider').fill('Example ISP');
  const link = editor.locator('[data-field="interfaceId"]');
  await rejectField(page, link, 'Select an interface for this WAN Connection.');
  await layout.measure(page,'wan');
  assert.equal(await editor.getByLabel('Provider').inputValue(), 'Example ISP');
  await link.selectOption({label:'Internet'});
  await editor.getByLabel('Address Assignment').selectOption('static');
  await editor.getByRole('button',{name:'Add WAN IP Address',exact:true}).click();
  await editor.locator('[data-network-wan] [data-field="address"]').fill('203.0.113.15');
  await saveDevice(page, s => Object.values(s.batch1.devices).some(d =>
    d.wanConnections?.[0]?.interfaceId && d.wanConnections[0].interfaceId === d.networkInterfaces[0].id &&
    d.networkInterfaces[0].addresses.some(address => address.address === '203.0.113.15' && address.mode === 'upstream')), 'WAN interface');
  await page.evaluate(() => openDeviceModal());
  await form.locator('#dev-type').selectOption('Desktop');
  await form.locator('#dev-name').fill('Direct address workstation');
  await form.locator('#dev-location').selectOption('Office');
  await page.locator('#device-form-tab-networking').click();
  await form.locator('#dev-subnet').selectOption('net-1');
  await form.locator('#dev-ip').fill('10.0.20.201');
  const direct = form.locator('#device-address-editor');
  await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
  assert.equal(await direct.locator('[data-network-address]').count(),2);
  assert.equal(await direct.locator('[data-field="address"]').first().inputValue(),'10.0.20.201');
  assert.equal(await direct.locator('[data-field="name"]').count(),0);
  const additional = direct.locator('[data-network-address]').nth(1);
  await additional.getByLabel('IP Address',{exact:true}).fill('10.0.20.202');
  await additional.locator('[data-field="subnetId"]').selectOption('net-1');
  await layout.measure(page,'direct');
  await saveDevice(page,s => s.devices.some(d => d.name === 'Direct address workstation' &&
    s.batch1.devices[d.id]?.networkInterfaces?.[0]?.addresses.length === 2),'Direct Device addresses');
  const recorded = await state(page);
  const workstation = recorded.devices.find(d => d.name === 'Direct address workstation');
  assert.equal(workstation.primaryIp,'10.0.20.201');
  assert.equal(recorded.batch1.devices[workstation.id].networkInterfaces[0].name,null);
  assert.equal(recorded.ipAllocations['10.0.20.202'].deviceId,workstation.id);
  for(const ip of ['10.0.20.201','10.0.20.202']){
    const before=await state(page);
    await page.evaluate(ip=>{switchTab('ipam');openIpModal(ip);},ip);
    assert.equal(await page.locator('#modal-content .ipam-modal-explain.warn').innerText(),
      ip+' is assigned to Direct address workstation. Only IPAM notes may be edited here; change the address assignment on the Device form.');
    assert.ok(await page.locator('#ip-status').isDisabled());
    assert.ok(await page.locator('#ip-hostname').isDisabled());
    assert.ok(await page.locator('#ip-notes').isEditable());
    const notes='Fictional IPAM notes for '+ip;
    await page.locator('#ip-notes').fill(notes);
    await page.locator('form[data-form-action="ip"]').evaluate(form=>form.requestSubmit());
    const after=await persisted(page,value=>value.ipAllocations[ip]?.notes===notes,'Protected address notes');
    await page.locator('#modal-container').waitFor({state:'hidden'});
    assert.deepEqual(after.devices,before.devices);
    assert.deepEqual(after.batch1.devices[workstation.id],before.batch1.devices[workstation.id]);
    assert.deepEqual(after.ipAllocations,{...before.ipAllocations,[ip]:{...before.ipAllocations[ip],notes}});
  }
  await page.evaluate(()=>switchTab('devices'));
  // The existing saved-view entry read may replace the inventory page before
  // an opening owns it. Wait for that visit to finish before opening the row.
  await page.waitForFunction(()=>currentTab==='devices'&&!inventoryViews.loading);
  await page.evaluate(id => openDeviceModal(id),workstation.id);
  await page.locator('#device-form-tab-networking').click();
  assert.deepEqual(await direct.locator('[data-field="address"]').evaluateAll(fields => fields.map(field => field.value)),['10.0.20.201','10.0.20.202']);
  await page.evaluate(() => closeModal(true));
  // Editing an existing simple address and adding another must keep the current draft.
  const reception = recorded.devices.find(d => d.name === 'Reception-PC');
  await page.evaluate(id => openDeviceModal(id),reception.id);
  await page.locator('#device-form-tab-networking').click();
  await form.locator('#dev-ip').fill('10.0.20.203');
  await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
  assert.equal(await direct.locator('[data-field="address"]').first().inputValue(),'10.0.20.203');
  const extra = direct.locator('[data-network-address]').nth(1);
  await extra.getByLabel('IP Address',{exact:true}).fill('10.0.20.204');
  await extra.locator('[data-field="subnetId"]').selectOption('net-1');
  const confirmed = [];
  const reviewRelease = async dialog => {confirmed.push(dialog.message());await dialog.accept();};
  page.on('dialog',reviewRelease);
  try {
    await saveDevice(page,s => s.devices.find(d => d.id === reception.id)?.primaryIp === '10.0.20.203','Edited simple Device addresses');
  } finally {
    page.off('dialog',reviewRelease);
  }
  assert.ok(confirmed.some(message => message.includes('Release 10.0.20.55')));
  const edited = await state(page);
  assert.equal(edited.ipAllocations['10.0.20.55'].status,'Available');
  assert.equal(edited.ipAllocations['10.0.20.204'].deviceId,reception.id);
  const router = edited.devices.find(d => d.name === 'Example edge router');
  await page.evaluate(id => openDeviceModal(id),router.id);
  await page.locator('#device-form-tab-networking').click();
  await direct.getByRole('button',{name:'Add WAN Connection',exact:true}).click();
  assert.equal(await page.locator('#device-form-tab-networking').getAttribute('aria-selected'),'true');
  assert.equal(await form.locator('[data-network-wan]').count(),2);
  await page.getByRole('tab',{name:'Hardware',exact:true}).click();
  await interfaceHardware.getByRole('button',{name:'Add Network Interface',exact:true}).click();
  const newInterface = interfaceHardware.locator('[data-network-interface] [data-field="name"]').last();
  await newInterface.fill('Training Secondary Uplink');
  await newInterface.press('Tab');
  await page.getByRole('tab',{name:'Networking',exact:true}).click();
  const shortcutWan = form.locator('[data-network-wan]').last().locator('[data-field="interfaceId"]');
  await shortcutWan.selectOption({label:'Training Secondary Uplink'});
  assert.equal(await shortcutWan.locator('option:checked').textContent(),'Training Secondary Uplink');
  await page.evaluate(() => closeModal(true));
  layout.finish();
}).then(() => run(checkPrimaryAdapterAndReservedChoices)).then(()=>run(checkRepeatedDeviceValidation)).then(()=>run(checkNumberedPorts)).then(() => console.log('PASS: interfaces, DHCP-only classification, VM drives, DNS, IPv6 records and accessible honeypot designations')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

// Verify every independent row and persistent correction without a write.
async function checkRepeatedDeviceValidation({page,context,address}){
  const saved=await state(page),submit=()=>page.getByRole('button',{name:'Save Device',exact:true}).click();
  let writes=0;
  const count=request=>{if(/\/api\/devices\/(create|edit\/save)$/.test(request.url())&&request.method()==='POST')writes++;};
  page.on('request',count);
  const errors=async(field,message)=>{
    assert.equal(await field.getAttribute('aria-invalid'),'true');
    const associated=await field.evaluate(control=>(control.getAttribute('aria-describedby')||'').split(/\s+/).map(id=>document.getElementById(id)).filter(h=>h?.localFieldFeedback).map(h=>h.textContent));
    assert.deepEqual(associated,[message]);
  };
  await page.setViewportSize({width:390,height:900});await page.evaluate(()=>caffootSetTheme('dark'));
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('visual-device-1');});
  const drives=page.locator('[data-virtual-drive]'),capacity=index=>drives.nth(index).locator('[data-field="capacity"]'),unit=index=>drives.nth(index).locator('[data-field="unit"]');
  const add=page.getByRole('button',{name:'Add Virtual Drive',exact:true});
  await add.click();await add.click();
  await capacity(0).fill('-1');await capacity(1).fill('-1');await unit(0).selectOption('GB');await unit(1).selectOption('GB');
  await page.locator('#dev-name').fill('');await submit();
  await page.locator('#dev-name[aria-invalid="true"]').waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
  for(const i of [0,1])await errors(capacity(i),'Enter a positive Virtual Drive capacity.');
  await capacity(0).fill('-2');await errors(capacity(0),'Enter a positive Virtual Drive capacity.');
  await page.locator('#dev-name').fill('App-VM-01');assert.equal(await page.locator('#dev-name').getAttribute('aria-invalid'),null);
  await capacity(0).fill('2');assert.equal(await capacity(0).getAttribute('aria-invalid'),null);
  await errors(capacity(1),'Enter a positive Virtual Drive capacity.');
  await add.click();await errors(capacity(1),'Enter a positive Virtual Drive capacity.');
  assert.equal(await capacity(1).inputValue(),'-1');
  await capacity(1).fill('3');await unit(0).selectOption('');await unit(1).selectOption('');
  await submit();for(const i of [0,1])await errors(unit(i),'Select GB or TB for this Virtual Drive.');
  assert.ok(await unit(0).evaluate(field=>field===document.activeElement));
  await unit(0).selectOption('GB');assert.equal(await unit(0).getAttribute('aria-invalid'),null);
  await errors(unit(1),'Select GB or TB for this Virtual Drive.');
  await capacity(1).fill('');assert.equal(await unit(1).getAttribute('aria-invalid'),null);
  assert.equal(writes,0);await page.evaluate(()=>closeModal(true));
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
  await page.evaluate(()=>openDeviceModal('visual-device-2'));
  await page.locator('#device-form-tab-hardware').click();
  const hardware=page.locator('#device-port-groups'),interfaces=page.locator('#device-interface-hardware');
  await page.locator('.named-interfaces summary').click();
  for(let i=0;i<2;i++){await hardware.getByRole('button',{name:'Add Port Group',exact:true}).click();await interfaces.getByRole('button',{name:'Add Network Interface',exact:true}).click();}
  const groups=hardware.locator('[data-network-port-group]'),macs=interfaces.locator('[data-field="mac"]');
  await groups.nth(0).locator('[data-field="count"]').fill('bad');
  await groups.nth(1).locator('[data-field="count"]').fill('-1');
  await macs.nth(0).fill('incorrect');await macs.nth(1).fill('invalid');
  await page.locator('#device-form-tab-networking').click();
  const direct=page.locator('#device-address-editor');
  await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
  await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
  const added=direct.locator('[data-network-address]');
  const first=added.nth(await added.count()-2),second=added.last();
  await first.locator('[data-field="address"]').fill('invalid');await second.locator('[data-field="address"]').fill('10.0.10.40');
  await submit();
  for(let i=0;i<2;i++){
    await errors(groups.nth(i).locator('[data-field="count"]'),'Port group count must be a positive whole number.');
    await errors(macs.nth(i),'Enter a six-octet MAC address.');
  }
  await errors(first.locator('[data-field="address"]'),'Enter a valid IPv4 address.');
  for(const row of [first,second])await errors(row.locator('[data-field="subnetId"]'),'Select a subnet for this IP address.');
  // Rerender on the first subnet choice must retain independent errors in other rows/tabs.
  await page.locator('#device-form-tab-networking').click();
  await first.locator('[data-field="subnetId"]').selectOption('net-0');
  assert.equal(await first.locator('[data-field="subnetId"]').getAttribute('aria-invalid'),null);
  await errors(second.locator('[data-field="subnetId"]'),'Select a subnet for this IP address.');
  await errors(first.locator('[data-field="address"]'),'Enter a valid IPv4 address.');
  await errors(macs.nth(1),'Enter a six-octet MAC address.');
  assert.equal(await groups.nth(0).locator('[data-field="count"]').inputValue(),'bad');
  await page.locator('#device-form-tab-hardware').click();
  await groups.nth(0).locator('[data-field="count"]').fill('4');
  assert.equal(await groups.nth(0).locator('[data-field="count"]').getAttribute('aria-invalid'),null);
  await errors(groups.nth(1).locator('[data-field="count"]'),'Port group count must be a positive whole number.');
  await macs.nth(0).fill('00:11:22:33:44:55');
  assert.equal(await macs.nth(0).getAttribute('aria-invalid'),null);
  await errors(macs.nth(1),'Enter a six-octet MAC address.');
  assert.equal(writes,0);await page.evaluate(()=>closeModal(true));
  const session=await (await context.request.get(address+'/api/session')).json();
  const response=await context.request.post(address+'/api/devices/create',{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{record:{id:'repeated-wan',name:'Fictional Router',type:'Router',status:'Active',location:'Office',mountType:'On A Desk',primaryIp:''}}});
  assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>openDeviceModal('repeated-wan'));
  await page.locator('#device-form-tab-networking').click();
  await direct.getByRole('button',{name:'Add WAN Connection',exact:true}).click();
  await direct.getByRole('button',{name:'Add WAN Connection',exact:true}).click();
  const wan=page.locator('[data-network-wan] [data-field="interfaceId"]');
  await submit();for(let i=0;i<2;i++)await errors(wan.nth(i),'Select an interface for this WAN Connection.');
  await page.locator('#device-form-tab-hardware').click();
  await interfaces.getByRole('button',{name:'Add Network Interface',exact:true}).click();
  await interfaces.locator('[data-field="name"]').fill('Fictional Uplink');await interfaces.locator('[data-field="name"]').press('Tab');
  await page.locator('#device-form-tab-networking').click();
  await wan.nth(0).selectOption({label:'Fictional Uplink'});
  assert.equal(await wan.nth(0).getAttribute('aria-invalid'),null);
  await errors(wan.nth(1),'Select an interface for this WAN Connection.');
  assert.equal(writes,0);
  const final=await state(page);assert.deepEqual(final.devices.filter(d=>d.id!=='repeated-wan'),saved.devices);
  assert.deepEqual(final.ipAllocations,saved.ipAllocations);
  page.off('request',count);await page.evaluate(()=>closeModal(true));
  console.log('Repeated VM drive, MAC, port count, address/subnet, WAN and native/custom validation, row identity and zero writes passed.');
}

async function checkPrimaryAdapterAndReservedChoices({page,python,tmp}) {
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('visual-device-1');});
  const tab=key=>page.locator('#device-form-tab-'+key).click();
  const count=page.locator('#dev-vm-nic-count');
  const simple=page.locator('[data-primary-adapter] [data-field="assignedInterface"]');
  const editor=page.locator('#device-interface-editor');
  const assertMovedFocus=async(numberEntry=false)=>{
    const row=page.locator('#device-address-editor [data-network-address]');
    assert.equal(await row.count(),1);
    const destination=row.locator(numberEntry?'[data-adapter-number]':'[data-field="assignedInterface"]');
    assert.equal(await destination.evaluate(field=>field===document.activeElement && !!field.getClientRects().length),true);
    assert.equal(await editor.locator('[data-network-address]').count(),0,'The address is not duplicated in Network Configuration');
  };
  const setCount=async value=>{
    await tab('general');await count.fill(String(value));await count.press('Tab');await tab('networking');
  };
  await setCount(0);assert.equal(await simple.count(),0);
  for (const value of [1,2,6]) {
    await setCount(value);
    const options=await simple.locator('option').evaluateAll(rows=>rows.map(row=>row.textContent));
    assert.deepEqual(options,['Device-Level Address',...Array.from({length:value},(_,i)=>'Virtual Adapter '+(i+1))]);
  }
  await setCount(100);
  assert.deepEqual(await simple.locator('option[value^="adapter:"]').evaluateAll(rows=>rows.map(row=>row.value)),
    Array.from({length:100},(_,index)=>'adapter:'+(index+1)));
  const numberEntry=page.locator('[data-primary-adapter] [data-adapter-number]');
  assert.equal(await numberEntry.count(),0);
  await setCount(101);
  assert.equal(await simple.locator('option[value^="adapter:"]').count(),0);
  assert.equal(await numberEntry.getAttribute('max'),'101');
  await numberEntry.fill('102');
  assert.equal(await numberEntry.evaluate(field=>field.validity.rangeOverflow),true);
  await numberEntry.press('Tab');
  assert.equal(await editor.locator('[data-network-address]').count(),0);
  await setCount(6);
  for (const theme of ['light','dark']) {
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for (const width of [390,320]) {
      await page.setViewportSize({width,height:844});
      assert.equal(await simple.evaluate(select=>!!select.getClientRects().length &&
        select.getBoundingClientRect().left>=0 && select.getBoundingClientRect().right<=innerWidth),true);
    }
  }
  await page.evaluate(()=>caffootSetTheme('light'));
  await page.setViewportSize({width:1440,height:950});
  assert.equal(await editor.locator('..').evaluate(details=>details.open),false);
  assert.equal(await editor.locator('..').locator('summary').isVisible(),false,'Empty Network Configuration does not offer a disclosure');
  await simple.selectOption('adapter:2');
  await assertMovedFocus();
  await saveDevice(page,s=>s.batch1.devices['visual-device-1']?.networkInterfaces.some(row=>
    row.adapterNumber===2 && row.addresses[0]?.address==='10.0.10.41'),'Sole existing Primary IP');
  const existing=await state(page);
  const vm=existing.devices.find(device=>device.id==='visual-device-1');
  assert.equal(vm.primaryIp,'10.0.10.41');
  assert.equal(existing.batch1.devices[vm.id].networkInterfaces.flatMap(row=>row.addresses).length,1);
  assert.equal(existing.ipAllocations[vm.primaryIp].deviceId,vm.id);
  await page.evaluate(()=>openDeviceModal());
  await page.locator('#dev-deployment').selectOption('virtual',{force:true});
  await page.locator('#dev-vm-purpose').selectOption('Server - Virtual',{force:true});
  await page.locator('#dev-name').fill('Fictional Sole Primary VM');
  await page.locator('#dev-virtual-host').selectOption('visual-device-0',{force:true});
  await page.locator('#dev-status').selectOption('Powered Off',{force:true});
  await setCount(1000000);
  assert.equal(await numberEntry.isDisabled(),true);
  await page.locator('#dev-subnet').selectOption('net-0',{force:true});
  await page.locator('#dev-ip').fill('10.0.10.63');
  assert.equal(await numberEntry.getAttribute('max'),'1000000');
  await numberEntry.fill('1000000');await numberEntry.press('Tab');
  await assertMovedFocus(true);
  await saveDevice(page,s=>s.devices.some(row=>row.name==='Fictional Sole Primary VM' &&
    row.primaryIp==='10.0.10.63' && Number(row.typeDetails.vmNicCount)===1000000),'Sole new Primary IP');
  const saved=await state(page);
  const largeVm=saved.devices.find(row=>row.name==='Fictional Sole Primary VM');
  const numbered=saved.batch1.devices[largeVm.id].networkInterfaces.find(row=>row.adapterNumber===1000000);
  assert.equal(numbered.addresses[0].address,'10.0.10.63');
  await page.evaluate(id=>openDeviceModal(id),largeVm.id);
  assert.equal(await count.inputValue(),'1000000');
  await tab('networking');
  assert.equal(await page.locator('#device-address-editor [data-field="assignedInterface"]').inputValue(),'adapter:1000000');
  await page.evaluate(()=>closeModal(true));

  await page.evaluate(()=>openDeviceModal('visual-device-2'));
  await tab('hardware');
  const hardware=page.locator('#device-interface-hardware');
  await page.locator('.named-interfaces summary').click();
  await hardware.getByRole('button',{name:'Add Network Interface',exact:true}).click();
  await hardware.getByLabel('Interface Name').fill('Fictional Management');
  await tab('networking');
  assert.equal(await editor.locator('..').evaluate(details=>details.open),true);
  await editor.locator('..').locator('summary').click();
  assert.equal(await editor.locator('..').evaluate(details=>details.open),false);
  await page.locator('#device-address-editor [data-field="assignedInterface"]').selectOption({label:'Fictional Management'});
  await assertMovedFocus();
  await page.evaluate(()=>closeModal(true));

  // Seed representative unowned reservations in a disposable database. The
  // eligible reservation is beyond the first 50 ordinary pool suggestions.
  python(`import json, sqlite3, sys
db = sqlite3.connect(sys.argv[1])
net = json.loads(db.execute("SELECT record_json FROM inventory_subnets WHERE id='net-0'").fetchone()[0])
net['dhcpPool'] = dict(mode='custom', **{'from':'10.0.10.100','to':'10.0.10.210'})
db.execute("UPDATE inventory_subnets SET record_json=? WHERE id='net-0'", (json.dumps(net),))
for address, device in [('10.0.10.205','visual-device-2'),('10.0.10.206','visual-device-4')]:
 db.execute("INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?)",
            (address,json.dumps(dict(status='DHCP Reservation',reservedForDeviceId=device))))
db.commit()
`,[tmp+'/inventory.sqlite3']);
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');openDeviceModal('visual-device-2');});
  await tab('networking');
  const direct=page.locator('#device-address-editor');
  await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
  const newAddress=direct.locator('[data-network-address]').last();
  await newAddress.locator('[data-field="subnetId"]').selectOption('net-0');
  await newAddress.locator('[data-field="reservation"]').selectOption('dhcp');
  const options=newAddress.locator('[data-available-address] option');
  const values=await options.evaluateAll(rows=>rows.map(row=>row.value));
  assert.ok(values.includes('10.0.10.205'));
  assert.ok(!values.some(ip=>['10.0.10.206','10.0.10.1','10.0.10.2'].includes(ip)));
  await newAddress.locator('[data-available-address]').selectOption('10.0.10.205');
  assert.equal(await newAddress.getByLabel('IP Address',{exact:true}).inputValue(),'10.0.10.205');
  assert.ok(!(await state(page)).ipAllocations['10.0.10.205'].deviceId,'Selection does not claim an address');
}
module.exports.checkPrimaryAdapterAndReservedChoices=checkPrimaryAdapterAndReservedChoices;

module.exports.checkRepeatedDeviceValidation=checkRepeatedDeviceValidation;

async function checkNumberedPorts({page,python,tmp}) {
  page.setDefaultTimeout(15000);
  await page.setViewportSize({width:1440,height:980});
  const button=name=>page.getByRole('button',{name,exact:true});
  const pick=(field,label)=>page.selectOption('#dev-'+field,{label},{force:true});
  const tab=name=>page.locator('#device-form-tab-'+name).click();
  const prompt=page.locator('.device-port-prompt[open]');
  const apply=async()=>{
    const action=prompt.locator('[data-prompt-edit="apply"]');
    await action.click();
    await page.locator('.device-port-prompt[aria-busy="true"]').waitFor({state:'hidden'});
  };
  const cancel=()=>prompt.locator('[data-prompt-edit="cancel"]').click();
  const close=prompt.getByRole('button',{name:'Close dialog'});
  const focused=async field=>{
    await field.waitFor();
    assert.ok(await field.evaluate(el=>el===document.activeElement));
  };
  const error=async(field,message,focus=true)=>{
    const alert=prompt.locator('[role="alert"]');
    assert.equal(await alert.count(),1);
    assert.match(await alert.innerText(),message);
    assert.equal(await field.getAttribute('aria-invalid'),'true');
    assert.ok((await field.getAttribute('aria-describedby')).split(/\s+/).includes(await alert.getAttribute('id')));
    assert.ok(await field.evaluate(el=>el.closest('label').nextElementSibling.matches('[data-validation-message]')));
    assert.ok(await alert.isVisible());
    if(focus)await focused(field);
  };
  const corrected=async field=>{
    assert.equal(await prompt.locator('[role="alert"]').count(),0);
    assert.notEqual(await field.getAttribute('aria-invalid'),'true');
    assert.doesNotMatch(await field.getAttribute('aria-describedby')||'',/device-port-field-error/);
  };
  const confirmation=async title=>{
    assert.equal(await prompt.locator('h3').innerText(),title);
    assert.equal(await prompt.locator('input,select,[role="alert"],[aria-invalid]').count(),0);
    await focused(prompt.locator('[data-prompt-edit="cancel"]'));
  };
  const save=async name=>{
    await page.locator('button[form="device-editor-form"][type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    const saved=await state(page);
    const record=saved.devices.find(device=>device.name===name);
    assert.ok(record);
    return {record,details:saved.batch1.devices[record.id]};
  };
  const device=async(type,name)=>{
    await page.evaluate(()=>{switchTab('devices');openDeviceModal();});
    await page.locator('#dev-name').fill(name);
    await pick('category','Networking');
    await page.locator('#dev-type').selectOption(type);
    await page.locator('#dev-location').selectOption('Office');
    await page.locator('#dev-mount-type').selectOption('On A Desk');
    await pick('manufacturer-select','Ubiquiti');
  };
  await device('Switch','Stores 01');
  await pick('model-select','USW-24-POE');
  const created=await save('Stores 01');
  await page.evaluate(id=>openDeviceModal(id),created.record.id);
  await tab('hardware');
  const physical=page.locator('[data-physical-hardware]').filter({has:page.locator('#device-detail-port-count')});
  assert.equal(await physical.locator('h3').first().innerText(),'Physical Ports & PoE');
  assert.equal(await physical.locator('.device-numbered-ports').count(),1);
  assert.equal(await physical.locator('#device-interface-hardware').count(),0);
  const interfaces=page.locator('#device-interface-hardware');
  const disclosure=page.locator('.named-interfaces summary');
  assert.equal(await disclosure.innerText(),'Named Interfaces (Optional)');
  assert.ok(await interfaces.isHidden());
  const numbers=button('Select By Number');
  await numbers.click();
  const numberList=prompt.locator('input');
  await numberList.fill('0');
  await apply();
  await error(numberList,/Choose available port numbers from 1 to 26/);
  await numberList.fill('9-3');
  await error(numberList,/Choose available port numbers/);
  await page.keyboard.press('Tab');
  assert.ok(await prompt.evaluate(el=>el.contains(document.activeElement)));
  await page.keyboard.press('Escape');
  await prompt.waitFor({state:'hidden'});
  await focused(numbers);
  await numbers.click();
  assert.equal(await numberList.inputValue(),'');
  await numberList.fill('27');
  await apply();
  await numberList.fill('10');
  await corrected(numberList);
  await button('Select Ports').click();
  await button('Edit Selected Ports').click();
  await button('100 Mb/s').click();
  for(const theme of ['dark','light']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:width===1440?950:844});
      const layout=await prompt.evaluate(dialog=>{
        const rect=selector=>dialog.querySelector(selector).getBoundingClientRect();
        const header=rect('header'),body=rect('.device-port-body'),footer=rect('footer');
        const close=rect('header button'),cancel=rect('footer button'),action=rect('footer button:last-child');
        return dialog.matches(':modal')&&dialog.offsetWidth===(innerWidth>=640?Math.round(Math.min(810,innerWidth*.96,innerWidth-24)):Math.min(580,innerWidth-24))&&
          header.top>=0&&footer.bottom<=innerHeight&&header.bottom<=body.top&&body.bottom<=footer.top&&
          getComputedStyle(dialog.querySelector('header')).backgroundColor==='rgb(20, 43, 67)'&&
          close.right<=header.right&&close.left>rect('h3').right&&cancel.right<action.left&&
          footer.right-action.right<=21&&dialog.querySelector('.device-port-body').scrollWidth<=body.width&&
          [...dialog.querySelectorAll('[data-choice][aria-pressed=true]')].every(el=>
            getComputedStyle(el,'::before').content.includes('✓')&&getComputedStyle(el).backgroundColor!==
            getComputedStyle(dialog.querySelector('[data-choice][aria-pressed=false]')).backgroundColor);
      });
      assert.ok(layout,theme+' '+width);
      assert.deepEqual(await prompt.locator('[data-choice][aria-pressed=true]').allTextContents(),['RJ45','100 Mb/s']);
    }
    await page.setViewportSize({width:1440,height:980});
    const ratios=await page.locator('.device-port-prompt button').evaluateAll(buttons=>{
      function luminance(rgb){
        const [r,g,b]=rgb.match(/\d+/g).map(value=>Number(value)/255).map(channel=>
          channel<=.04045?channel/12.92:Math.pow((channel+.055)/1.055,2.4));
        return .2126*r+.7152*g+.0722*b;
      }
      return buttons.map(button=>{
        const style=getComputedStyle(button);
        const a=luminance(style.color),b=luminance(style.backgroundColor);
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      });
    });
    assert.ok(ratios.length>=11&&ratios.every(value=>value>=4.5),theme+' '+JSON.stringify(ratios));
  }
  assert.equal(await prompt.locator('[data-prompt-edit="apply"]').innerText(),'Save');
  await apply();
  const immediate=(await state(page)).batch1.devices[created.record.id].portInventory;
  assert.deepEqual(immediate.network.overrides,{'10':{maxSpeed:'100 Mb/s'}});
  await disclosure.click();
  await interfaces.locator('[data-network-edit="add-interface"]').click();
  await interfaces.locator('[data-field="name"]').fill('Office');
  const assign=interfaces.locator('[data-port-edit="map"]');
  await assign.click();
  const number=prompt.locator('input').first(),medium=prompt.locator('input').last();
  await number.fill('30');
  await apply();
  await error(number,/available port number/);
  await medium.fill('SFP');
  await error(number,/available port number/,false);
  await number.fill('1');
  await corrected(number);
  await apply();
  await error(medium,/connector offered/);
  await medium.fill('RJ45');
  await error(medium,/connector offered/);
  await close.click();
  await prompt.waitFor({state:'hidden'});
  await focused(assign);
  await assign.click();
  assert.equal(await medium.inputValue(),'');
  await number.fill('1');
  await apply();
  await interfaces.locator('[data-port-edit="unmap"]').click();
  await interfaces.locator('[data-network-edit="remove-interface"]').click();
  await page.locator('[data-network-edit="add-port-group"]').click();
  await button('Use Selected Ports').click();
  const {record,details}=await save('Stores 01');
  assert.equal(details.portInventory.baseline.mode,'model');
  assert.deepEqual(details.portInventory.network.overrides,{'10':{maxSpeed:'100 Mb/s'}});
  assert.deepEqual(details.portInventory.groups[details.portGroups[0].id],[10]);
  await page.evaluate(id=>openDeviceModal(id),record.id);
  await tab('hardware');
  assert.match(await page.locator('.device-port-mapping').innerText(),/2 × SFP Ports 25–26 · 1 Gb\/s/);
  // Opening either the mapped group or an individual socket must not write to the parent.
  const draft=()=>page.locator('#device-editor-form').evaluate(form=>({
    dirty:formHasChanges(form),reservation:form.editReservationDirty,connections:form.connectionDraft()
  }));
  const clean=await draft();
  assert.equal(clean.dirty,false);
  const endpoint=n=>page.locator('[data-endpoint="'+n+'"]');
  await endpoint(10).click();
  assert.match(await prompt.innerText(),/Port Group 1/);
  assert.equal(await prompt.locator('[data-pick="maxSpeed"]').inputValue(),'100 Mb/s');
  assert.ok(await prompt.locator('[data-input="native"]').isVisible());
  await apply();
  assert.deepEqual(await draft(),clean);
  await button('Use Selected Ports').click();
  assert.deepEqual(await draft(),clean);
  await endpoint(11).click();
  assert.doesNotMatch(await prompt.innerText(),/Port Group 1/);
  await cancel();
  await endpoint(12).click({modifiers:['Control']});
  assert.equal(await prompt.count(),0);
  await button('Edit Selected Ports').click();
  assert.match(await prompt.innerText(),/Edit 2 Ports\s+Ports 11–12/);
  await apply();
  assert.deepEqual(await draft(),clean);
  await button('Clear Selection').click();
  await button('Edit Ports & VLAN Membership').click();
  assert.ok(await prompt.getByRole('group',{name:'Tagged VLANs'}).isVisible());
  assert.equal(await prompt.locator('[data-input="tags"]').count(),0);
  await apply();
  assert.deepEqual(await draft(),clean);
  await page.keyboard.press('Escape');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.evaluate(id=>openDeviceModal(id),record.id);
  await tab('hardware');
  await page.locator('[data-endpoint="10"]').press('Space');
  await button('Edit Selected Ports').click();
  await button('Reset Selected Ports').click();
  await apply();
  const reset=await save('Stores 01');
  assert.deepEqual(reset.details.portInventory.network.overrides,{});
  await page.evaluate(id=>duplicateDevice(id),record.id);
  await page.locator('#dev-name').fill('Stores 02');
  await page.locator('#dev-location').selectOption('Office');
  const copy=await save('Stores 02');
  assert.notEqual(copy.details.portGroups[0].id,details.portGroups[0].id);
  assert.deepEqual(copy.details.portInventory.groups[copy.details.portGroups[0].id],[10]);
  assert.deepEqual(copy.details.portInventory.bindings,{});
  const reopen=async id=>{
    await page.evaluate(id=>openDeviceModal(id),id);
    await tab('hardware');
  };
  const editPort=async n=>{
    await page.locator('[data-endpoint="'+n+'"]').press('Space');
    await button('Edit Selected Ports').click();
  };
  await device('Switch','Desk Mini');
  await pick('model-select','USW-Flex-Mini');
  const savedMini=await save('Desk Mini');
  await reopen(savedMini.record.id);
  const preview=page.locator('.device-editor-dialog .equipment-preview');
  const fallback=/Generic schematic · physical order unverified/;
  assert.doesNotMatch(await preview.innerText(),fallback);
  await editPort(2);
  await button('SFP').click();
  await button('100 Mb/s').click();
  await apply();
  await button('Use Schematic').waitFor();
  await confirmation('Review Connector Change');
  assert.match(await prompt.innerText(),/Port numbers and references stay in place. Check PoE membership separately./);
  await cancel();
  assert.equal(await page.locator('[data-endpoint="2"]').getAttribute('aria-checked'),'true');
  assert.doesNotMatch(await preview.innerText(),fallback);
  await button('Edit Selected Ports').click();
  assert.equal(await prompt.locator('[data-pick="portType"]').inputValue(),'RJ45');
  assert.equal(await prompt.locator('[data-pick="maxSpeed"]').inputValue(),'1 Gb/s');
  await button('SFP').click();
  await apply();
  await button('Use Schematic').click();
  await page.getByText(fallback).waitFor();
  assert.equal(await preview.locator('[data-endpoint]').count(),5);
  const mini=await save('Desk Mini');
  const baseline=mini.details.portInventory;
  assert.deepEqual(baseline.network.overrides,{'2':{portType:'SFP'}});
  await reopen(mini.record.id);
  assert.match(await preview.innerText(),fallback);
  await button('Select By Number').click();
  await prompt.locator('input').fill('1,2');
  await button('Select Ports').click();
  await button('Edit Selected Ports').click();
  assert.equal(await prompt.locator('[data-pick="portType"]').getAttribute('placeholder'),'Keep Existing Values');
  await prompt.locator('[data-pick="maxSpeed"]').fill('');
  await apply();
  const mixed=await save('Desk Mini');
  assert.deepEqual(mixed.details.portInventory.network.overrides,{'1':{maxSpeed:null},'2':{portType:'SFP',maxSpeed:null}});
  await reopen(mini.record.id);
  await editPort(2);
  assert.equal(await prompt.locator('[data-pick="maxSpeed"]').inputValue(),'');
  await button('RJ45').click();
  await apply();
  // The equipment preview redraws on the next animation frame.
  await preview.locator('[data-endpoint="2"][aria-label*="RJ45"]').waitFor();
  assert.doesNotMatch(await preview.innerText(),fallback);
  const restored=await save('Desk Mini');
  assert.deepEqual(restored.details.portInventory.network.overrides,{'1':{maxSpeed:null},'2':{maxSpeed:null}});
  await reopen(mini.record.id);
  await editPort(2);
  assert.equal(await prompt.locator('[data-pick="portType"]').inputValue(),'RJ45');
  await button('1 Gb/s').click();
  await apply();
  await editPort(1);
  await button('Reset Selected Ports').click();
  await apply();
  const inherited=await save('Desk Mini');
  assert.deepEqual(inherited.details.portInventory,{...baseline,network:{...baseline.network,overrides:{}}});
  await reopen(mini.record.id);
  assert.doesNotMatch(await preview.innerText(),fallback);
  for(const number of [1,2])assert.match(await preview.locator('[data-endpoint="'+number+'"]').getAttribute('aria-label'),/RJ45, 1 Gb\/s/);
  await save('Desk Mini');
  await device('Router','Office Router');
  await pick('model-select','UDM-Pro');
  await tab('networking');
  await page.locator('[data-network-edit="open-wan"]').click();
  await button('Choose Port').click();
  const slot=prompt.locator('[data-slot]'),local=prompt.locator('[data-local]');
  await apply();
  await error(slot,/Choose an available port/);
  await slot.selectOption('local');
  await local.fill('99');
  await apply();
  await error(local,/Enter an available number/);
  await local.fill('9');
  await error(local,/Choose labelled ports/);
  await prompt.locator('[data-new-name]').fill('Office');
  await error(local,/Choose labelled ports/,false);
  await local.fill('1');
  await corrected(local);
  assert.equal(await prompt.locator('[data-new-name]').inputValue(),'Office');
  await cancel();
  await prompt.waitFor({state:'hidden'});
  await focused(button('Choose Port'));
  await button('Choose Port').click();
  await slot.selectOption('9');
  assert.equal(await prompt.locator('[data-new-name]').inputValue(),'Internet 9');
  await button('Create Interface').click();
  await page.locator('[data-wan-method]').selectOption('Static IP');
  assert.equal(await button('Add WAN IP Address').count(),1);
  await page.locator('[data-wan-method]').selectOption('DHCP');
  const router=await save('Office Router');
  const wan=router.details.wanConnections[0];
  assert.equal(wan.method,'DHCP');
  assert.equal(wan.assignment,'dynamic');
  assert.equal(router.details.portInventory.bindings[wan.interfaceId],9);
  await page.evaluate(id=>openDeviceModal(id),router.record.id);
  await tab('networking');
  assert.equal(await page.locator('[data-wan-method]').inputValue(),'DHCP');
  await page.locator('[data-wan-method]').selectOption('Other / Custom');
  await page.locator('[data-field="method"]').fill('Local service');
  const custom=await save('Office Router');
  assert.equal(custom.details.wanConnections[0].id,wan.id);
  await page.evaluate(id=>openDeviceModal(id),router.record.id);
  await tab('networking');
  assert.equal(await page.locator('[data-wan-method]').inputValue(),'As Recorded');
  await page.locator('[data-wan-method]').selectOption('PPPoE');
  await confirmation('Replace Recorded Method');
  await cancel();
  await prompt.waitFor({state:'hidden'});
  await focused(page.locator('[data-wan-method]'));
  assert.equal(await page.locator('[data-wan-method]').inputValue(),'As Recorded');
  assert.equal((await state(page)).batch1.devices[router.record.id].wanConnections[0].method,'Local service');
  await page.locator('[data-network-edit="add-wan"]').click();
  const second=page.locator('[data-network-wan]').last();
  const source=second.locator('[data-field="interfaceId"]');
  await source.selectOption(wan.interfaceId);
  await confirmation('Share Interface');
  await cancel();
  await prompt.waitFor({state:'hidden'});
  await focused(source);
  assert.equal(await source.inputValue(),'');
  await button('Add Named Interface').click();
  const name=prompt.locator('[data-new-name]');
  await apply();
  await error(name,/Enter an interface name/);
  await name.fill(custom.details.networkInterfaces.find(row=>row.id===wan.interfaceId).name);
  await error(name,/name is in use/);
  await name.fill('Backup');
  await corrected(name);
  await cancel();
  await second.locator('[data-network-edit="remove-wan"]').click();
  await tab('hardware');
  await button('Edit Port').click();
  await button('SFP').click();
  await apply();
  const connector=prompt.locator('[data-pick="portType"]');
  await error(connector,/A selected port is referenced\. Keep its connector or review the assignment first\./);
  await prompt.locator('[data-pick="maxSpeed"]').fill('10 Gb/s');
  await error(connector,/A selected port is referenced/,false);
  await connector.fill('SFP+');
  await error(connector,/A selected port is referenced/);
  assert.equal(await button('SFP+').getAttribute('aria-pressed'),'true');
  await button('RJ45').click();
  await corrected(connector);
  await cancel();
  await prompt.waitFor({state:'hidden'});
  await focused(button('Edit Port'));
  const unchanged=await save('Office Router');
  assert.deepEqual(unchanged.details.portInventory,custom.details.portInventory);
  assert.deepEqual(unchanged.details.wanConnections,custom.details.wanConnections);
  assert.deepEqual(unchanged.details.networkInterfaces,custom.details.networkInterfaces);

  // Reproduce a historical mismatch on an existing WAN link in this disposable fixture.
  python(`import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    row = db.execute('SELECT details FROM inventory_batch1_devices WHERE identity=?', (sys.argv[2],)).fetchone()
    details = json.loads(row[0])
    interface = next(item for item in details['networkInterfaces'] if item['id'] == sys.argv[3])
    interface.update(portType='SFP', maxSpeed='100 Mb/s')
    db.execute('UPDATE inventory_batch1_devices SET details=? WHERE identity=?', (json.dumps(details), sys.argv[2]))`,
    [tmp+'/inventory.sqlite3',router.record.id,wan.interfaceId]);
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('devices'));
  await reopen(router.record.id);
  const resolve=page.locator('[data-port-edit="resolve"]');
  await resolve.click();
  await confirmation('Use Port Specification');
  assert.match(await prompt.innerText(),/Recorded on interface · SFP · 100 Mb\/s/);
  await cancel();
  assert.ok(await resolve.isVisible());
  assert.deepEqual((await state(page)).batch1.devices[router.record.id].portInventory,custom.details.portInventory);
  await button('Edit Port').click();
  await button('100 Mb/s').click();
  await apply();
  await error(connector,/Review the linked interface in Hardware/);
  await cancel();
  await resolve.click();
  await prompt.getByRole('button',{name:'Use Port Specification'}).click();
  const resolved=await save('Office Router');
  const {history,...links}=resolved.details.portInventory;
  assert.deepEqual({...links,history:[]},custom.details.portInventory);
  assert.deepEqual(resolved.details.wanConnections,custom.details.wanConnections);
  assert.deepEqual(resolved.details.networkInterfaces,custom.details.networkInterfaces);
  assert.equal(history.length,1);
  assert.equal(history[0].interfaceId,wan.interfaceId);
  assert.equal(history[0].ordinal,9);
  assert.deepEqual(history[0].previous,{portType:'SFP',maxSpeed:'100 Mb/s'});
  await reopen(router.record.id);
  assert.equal(await resolve.count(),0);
  assert.match(await page.locator('#device-editor-form').innerText(),/Previous interface values · SFP · 100 Mb\/s/);

  await page.evaluate(()=>{closeModal(true);openDeviceModal();});
  await page.locator('#dev-deployment').selectOption('virtual');
  await page.locator('#dev-vm-purpose').selectOption('Router');
  await page.locator('#dev-vm-nic-count').fill('2');
  await tab('networking');
  await page.locator('[data-network-edit="open-wan"]').click();
  const adapter=button('Add Virtual Adapter');
  await adapter.click();
  await numberList.fill('3');
  await apply();
  await error(numberList,/unused declared adapter number from 1 to 2/);
  await numberList.fill('0');
  await error(numberList,/unused declared adapter/);
  await numberList.fill('2');
  await corrected(numberList);
  await apply();
  await prompt.waitFor({state:'hidden'});
  await focused(page.locator('[data-network-wan] [data-field="interfaceId"]'));
  await page.locator('[data-network-edit="add-wan"]').click();
  await adapter.click();
  await numberList.fill('2');
  await apply();
  await error(numberList,/unused declared adapter/);
  await cancel();
  await prompt.waitFor({state:'hidden'});
  await focused(adapter);
  await page.evaluate(()=>closeModal(true));
}
