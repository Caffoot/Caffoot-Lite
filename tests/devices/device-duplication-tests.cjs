// Exercise the real multi-copy review and retained single-copy journey.
const assert=require('node:assert/strict');
const {run,state}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');
async function checkDuplication({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async record=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record}});assert.equal(r.status(),200,await r.text());};
  await create({id:'duplicate-source',name:'Fictional Source With A Long Descriptive Name',type:'Switch',status:'Maintenance',location:'Office',mountType:'On A Desk',primaryIp:'',notes:'Private notes',serialNumber:'Original serial',typeDetails:{portCount:8,networkConnection:'Ethernet'}});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');activeDeviceDetailsTab='inventory';renderContent();});
  const before=await state(page),original=before.devices.find(row=>row.id==='duplicate-source');
  const layout=layoutSuite({
    number:{root:'.device-duplication-dialog',required:'#duplicate-count-count',role:'Devices editor',source:'interface/application.js',cap:1320},
    rows:{root:'.device-duplication-dialog',required:'#duplicate-0-name',role:'Devices editor',source:'interface/application.js',cap:1320},
    error:{root:'.device-duplication-dialog',required:'#duplicate-0-name-error',role:'Devices editor',source:'interface/application.js',cap:1320},
    confirmation:{root:'.device-duplication-dialog',required:'button[type="submit"]',role:'Devices editor',source:'interface/application.js',cap:1320}
  });
  const open=async(id='duplicate-source')=>{await page.evaluate(id=>openDeviceDuplicationChooser(id),id);await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').waitFor();};
  await page.evaluate(()=>duplicateDevice('duplicate-source'));
  const singleStatus=await page.locator('#dev-status').inputValue();
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceDuplicationChooser('duplicate-source'));
  await page.getByRole('button',{name:'Single Device',exact:true}).click();
  assert.equal(await page.locator('#dev-name').inputValue(),'');assert.equal(await page.locator('#dev-serial').inputValue(),'');
  assert.equal(await page.locator('#dev-status').inputValue(),singleStatus);
  await page.evaluate(()=>closeModal(true));
  await open();await layout.measure(page,'number');
  await page.locator('#duplicate-count-count').fill('0');await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-count-count').getAttribute('aria-invalid'),'true');
  await page.locator('#duplicate-count-count').fill('2');await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await layout.measure(page,'rows');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-0-name').getAttribute('aria-invalid'),'true');await layout.measure(page,'error');
  await page.locator('#duplicate-0-name').fill('Fictional Batch Copy A');await page.locator('#duplicate-1-name').fill('Fictional Batch Copy B');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal((await state(page)).devices.length,before.devices.length);
  await layout.measure(page,'confirmation');
  await page.getByRole('button',{name:'Back',exact:true}).click();assert.equal(await page.locator('#duplicate-0-name').inputValue(),'Fictional Batch Copy A');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('#discard-dialog').waitFor();
  await page.locator('#discard-dialog [data-action="keep-editing"]').click();assert.equal(await page.locator('#duplicate-1-name').inputValue(),'Fictional Batch Copy B');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.route('**/api/devices/duplicate',route=>route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Choose a different Device name.',row:1,field:'name'})}));
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  await page.locator('#duplicate-1-name-error').waitFor({state:'visible'});
  assert.equal(await page.locator('#duplicate-1-name').inputValue(),'Fictional Batch Copy B');
  assert.equal(await page.locator('#duplicate-1-name').evaluate(e=>e===document.activeElement),true);
  await page.unroute('**/api/devices/duplicate');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.locator('#modal-container').waitFor({state:'hidden'});
  const after=await state(page),copies=after.devices.filter(row=>row.name.startsWith('Fictional Batch Copy'));
  assert.equal(copies.length,2);assert.ok(copies.every(row=>row.status==='Active'&&!row.serialNumber&&!row.primaryIp&&!row.notes));
  assert.deepEqual(after.devices.find(row=>row.id==='duplicate-source'),original);
  // The transport uses the retained Origin/CSRF and duplicate-key guards.
  const denied=await context.request.post(address+'/api/devices/duplicate/preview',{headers:{Origin:address},data:{sourceId:'duplicate-source'}});assert.equal(denied.status(),403);
  const repeated=await context.request.post(address+'/api/devices/duplicate/preview',{headers:{...headers,'Content-Type':'application/json'},data:'{"sourceId":"duplicate-source","sourceId":"duplicate-source"}'});assert.equal(repeated.status(),400);
  layout.finish();
  console.log('Batch duplication chooser, single-copy preservation, number/rows/errors/review, drafts, confirmation, atomic persistence, CSRF/duplicate JSON and six layout combinations passed.');
}
if(require.main===module)run(checkDuplication).then(()=>run(checkVmAndRetry)).then(()=>run(checkSharedInterfaces)).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkDuplication};

async function checkVmAndRetry({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async(record,extra={})=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record,...extra}});assert.equal(r.status(),200,await r.text());};
  await create({id:'batch-host',name:'Fictional Batch Host',type:'Server - Physical',status:'Active',location:'Office',mountType:'On A Desk',primaryIp:'',typeDetails:{serverService_Hypervisor:true,hypervisorProduct:'KVM'}});
  await create({id:'batch-vm',name:'Fictional Source VM',type:'Server - Virtual',isVirtual:true,status:'Powered Off',location:'Office',mountType:'Not Applicable',primaryIp:'',virtualHostId:'batch-host',virtualPlatform:'KVM',typeDetails:{vmVcpu:'2',vmRamGb:'4'}},
    {virtualDrives:[{id:'new-'+crypto.randomUUID(),name:'Data',capacity:2,unit:'TB'}]});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');openDeviceDuplicationChooser('batch-vm');});
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').fill('2');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  for(const index of [0,1]){await page.locator('#duplicate-'+index+'-name').fill('Fictional Explicit VM '+index);assert.equal(await page.locator('#duplicate-'+index+'-status').inputValue(),'');}
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-0-status').getAttribute('aria-invalid'),'true');
  const layout=layoutSuite({vm:{root:'.device-duplication-dialog',required:'#duplicate-0-status-error',role:'Devices editor VM status',source:'interface/application.js',cap:1320}});
  await layout.measure(page,'vm');layout.finish();
  await page.locator('#duplicate-0-status').selectOption('Powered On');await page.locator('[data-duplicate-details="1"] > summary').click();
  await page.locator('#duplicate-1-status').selectOption('Powered Off');await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  let sent=[];
  await page.route('**/api/devices/duplicate',async route=>{sent.push(route.request().postDataJSON());if(sent.length===1){const response=await route.fetch();assert.equal(response.status(),200,await response.text());await route.abort('failed');}else await route.continue();});
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.locator('#duplication-error').waitFor({state:'visible'});
  assert.match(await page.locator('#duplication-error').innerText(),/Completion is uncertain/);
  assert.ok(await page.getByRole('button',{name:'Back',exact:true}).isDisabled());
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.unroute('**/api/devices/duplicate');assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
  let saved=await state(page),copies=saved.devices.filter(row=>row.name.startsWith('Fictional Explicit VM'));
  assert.equal(copies.length,2);assert.deepEqual(copies.map(row=>row.status),['Powered On','Powered Off']);
  const drives=copies.map(row=>saved.batch1.devices[row.id].typeDetails.virtualDrives[0]);assert.equal(drives[0].capacity,2);assert.equal(drives[0].unit,'TB');assert.notEqual(drives[0].id,drives[1].id);
  // A source change cannot silently rebase a reviewed operation.
  await page.evaluate(()=>openDeviceDuplicationChooser('batch-host'));await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await page.locator('#duplicate-0-name').fill('Fictional Reloaded Copy');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  let r=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:'batch-host'}});assert.equal(r.status(),200,await r.text());const reservation=await r.json();
  const source=saved.devices.find(row=>row.id==='batch-host');
  r=await context.request.post(address+'/api/devices/edit/save',{headers,data:{deviceId:'batch-host',revision:reservation.revision,record:{...source,notes:'Changed after review'}}});assert.equal(r.status(),200,await r.text());
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.getByRole('button',{name:'Reload Source',exact:true}).waitFor();
  assert.ok(await page.getByRole('button',{name:'Create Devices',exact:true}).isDisabled());
  await page.getByRole('button',{name:'Reload Source',exact:true}).click();assert.equal(await page.locator('#duplicate-0-name').inputValue(),'Fictional Reloaded Copy');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  await page.locator('#modal-container').waitFor({state:'hidden'});saved=await state(page);
  assert.equal(saved.devices.filter(row=>row.name==='Fictional Reloaded Copy').length,1);
  console.log('Explicit VM status/host/drive persistence, uncertain completed-operation reconciliation and stale-source explicit reload with drafts passed.');
}
module.exports.checkVmAndRetry=checkVmAndRetry;

async function checkSharedInterfaces({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const details={networkInterfaces:[{id:'new-'+crypto.randomUUID(),name:'Shared LAN',portType:'RJ45',maxSpeed:'1 Gbps',dhcpAssigned:true,mac:'00:11:22:33:44:55',addresses:[]}]};
  const response=await context.request.post(address+'/api/devices/create',{headers,data:{record:{id:'batch-network',name:'Fictional Network Source',type:'Switch',status:'Active',location:'Office',mountType:'On A Desk',primaryIp:'',typeDetails:{}},networking:{details,reviews:{}}}});
  assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');openDeviceDuplicationChooser('batch-network');});
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.locator('#duplicate-0-name').fill('Fictional New Network Device');await page.locator('[data-duplicate-details="0"] > summary').click();
  const row=page.locator('#device-interface-editor [data-network-interface]');
  assert.equal(await row.locator('[data-field="name"]').inputValue(),'Shared LAN');assert.ok(await row.locator('[data-field="name"]').isDisabled());
  assert.equal(await row.locator('[data-field="mac"]').inputValue(),'');assert.ok(!(await row.locator(':scope > label input[type="checkbox"]').isChecked()));
  await row.locator(':scope > label input[type="checkbox"]').check();
  const suite=layoutSuite({network:{root:'.device-duplication-dialog',required:'[data-network-interface]',role:'Devices editor shared interfaces',source:'interface/application.js',cap:1320}});
  await suite.measure(page,'network');suite.finish();
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.locator('#modal-container').waitFor({state:'hidden'});
  const saved=await state(page),device=saved.devices.find(row=>row.name==='Fictional New Network Device'),source=saved.batch1.devices['batch-network'].networkInterfaces[0],copy=saved.batch1.devices[device.id].networkInterfaces[0];
  assert.notEqual(source.id,copy.id);assert.equal(copy.name,'Shared LAN');assert.equal(copy.dhcpAssigned,true);assert.ok(!copy.mac);assert.equal(source.mac,'00:11:22:33:44:55');
  console.log('Shared interface specs stay read-only; per-row DHCP is deliberate, MAC/identities are fresh and six expanded-network layout combinations passed.');
}
module.exports.checkSharedInterfaces=checkSharedInterfaces;
