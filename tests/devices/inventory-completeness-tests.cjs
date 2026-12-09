// Approved #573: physical hardware and a single authoritative vertical PDU Device.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {run,state}=require('../fixtures/browser-session.cjs');
async function checkInventoryCompleteness({page,context,address}) {
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async record=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record}});assert.equal(r.status(),200,await r.text());};
  const common={status:'Active',location:'Office',primaryIp:'',mountType:'On A Desk'};
  await create({...common,id:'hardware-ap',name:'Fictional Access Point',type:'Access Point',typeDetails:{wifiGeneration:'Wi-Fi 6E',uplinkSpeed:'2.5 Gbps',powerInput:'PoE+'}});
  await create({...common,id:'hardware-scanner',name:'Fictional Scanner',type:'Scanner',typeDetails:{scannerType:'Flatbed with Feeder',scannerDocumentSize:'A3',scannerAdf:'yes',scannerDuplex:'no',printerColour:'Colour'}});
  await create({...common,id:'hardware-pdu',name:'Fictional Vertical PDU',type:'PDU',mountType:'Rack Mounted',pduMountingOrientation:'Vertical (0U)',rackId:'rack-0',rackSide:'left',face:'front',rackUStart:1,rackUHeight:8,rackUEnd:8,typeDetails:{pduType:'Metered',pduCurrentRating:'16',pduOutletCount:'12'}});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('devices'));
  await page.evaluate(()=>openDeviceDetailView('hardware-ap'));
  await page.locator('#device-details-tab-hardware').click();
  assert.match(await page.locator('#modal-content').innerText(),/Wi-Fi 6E/);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceDetailView('hardware-scanner'));
  await page.locator('#device-details-tab-hardware').click();
  assert.match(await page.locator('#modal-content').innerText(),/Duplex Scanning[\s\S]*No/);
  await page.evaluate(()=>closeModal(true));
  const usage=await page.evaluate(()=>{const r=appState.racks.find(r=>r.id==='rack-0');return {usage:getOccupiedRackUnits(r,'front'),conflict:validateRackAccessoryPlacement({rackId:r.id,face:'front',side:'left',startU:2,heightU:2,type:'cable_vertical'}),count:appState.rackAccessories.length};});
  assert.match(usage.conflict,/PDU Device/);
  await page.evaluate(()=>{selectedRackId='rack-0';activeRackSection='inventory';isRackDetailOpen=true;switchTab('racks');});
  assert.equal(await page.locator('[data-vertical-pdu-device="hardware-pdu"]').count(),1);
  await page.locator('[data-vertical-pdu-device="hardware-pdu"]').click();
  assert.equal(await page.locator('#rail-pdu-device').inputValue(),'hardware-pdu');
  await page.locator('#rail-pdu-side').selectOption('right');
  await page.locator('#rail-pdu-start').fill('2');
  await page.locator('#vertical-pdu-placement button[type="submit"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const after=await state(page);assert.equal(after.devices.find(d=>d.id==='hardware-pdu').rackSide,'right');assert.equal(after.rackAccessories.length,usage.count);
  const media=await page.evaluate(()=>storageMedia);assert.ok(media.includes('SAS HDD')&&media.includes('SAS SSD'));
  if(process.env.CAFFOOT_CAPTURE_DIR){
    fs.mkdirSync(process.env.CAFFOOT_CAPTURE_DIR,{recursive:true});
    for(const [theme,width] of [['light',1440],['dark',390]]){
      await page.setViewportSize({width,height:950});await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme==='dark');},theme);
      await page.screenshot({path:path.join(process.env.CAFFOOT_CAPTURE_DIR,`573-vertical-pdu-${theme}-${width}.png`),fullPage:true});
    }
  }
  console.log('#573 optional hardware Details, SAS choices, single Device rail rendering/movement, collisions and unchanged accessory count passed.');
}
if(require.main===module)run(checkInventoryCompleteness).then(()=>run(checkHardwareEditors)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={checkInventoryCompleteness};

async function checkHardwareEditors({page,context,address}){
  const capture=async name=>{if(!process.env.CAFFOOT_CAPTURE_DIR)return;fs.mkdirSync(process.env.CAFFOOT_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.CAFFOOT_CAPTURE_DIR,name+'.png'),fullPage:true});};
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});await page.locator('#dev-name').fill('Fictional Custom Port Switch');await page.locator('#dev-type').selectOption('Switch');await page.locator('#dev-mount-type').selectOption('On A Desk');await page.locator('#dev-location').selectOption('Office');await page.locator('#device-form-tab-hardware').click();
  await page.locator('#device-detail-portCount').fill('10');await page.locator('#device-detail-poeSupport').selectOption('some');await page.locator('#device-detail-poePortCount').fill('3');
  await capture('573-add-custom-port-switch-light-1440');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  let saved=(await state(page)).devices.find(d=>d.name==='Fictional Custom Port Switch');assert.equal(saved.typeDetails.portCount,'10');assert.equal(saved.typeDetails.poePortCount,3);
  await page.evaluate(id=>openDeviceModal(id),saved.id);await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-portCount').fill('0');await page.locator('button[form="device-editor-form"][type="submit"]').click();assert.equal((await state(page)).devices.find(d=>d.id===saved.id).typeDetails.portCount,'10');await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional Access Point Draft');await page.locator('#dev-type').selectOption('Switch');await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-portCount').fill('17');await page.locator('#device-form-tab-general').click();await page.locator('#dev-type').selectOption('Access Point');await page.locator('#dev-location').selectOption('Office');await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-wifiGeneration').selectOption('Wi-Fi 6E');await page.locator('#device-detail-uplinkSpeed').selectOption('2.5 Gbps');await page.locator('#device-detail-powerInput').selectOption('PoE+');
  await page.locator('#device-form-tab-general').click();await page.locator('#dev-type').selectOption('Switch');await page.locator('#device-form-tab-hardware').click();assert.equal(await page.locator('#device-detail-portCount').inputValue(),'17');await page.locator('#device-form-tab-general').click();await page.locator('#dev-type').selectOption('Access Point');await page.locator('#device-form-tab-hardware').click();assert.equal(await page.locator('#device-detail-wifiGeneration').inputValue(),'Wi-Fi 6E');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  saved=(await state(page)).devices.find(d=>d.name==='Fictional Access Point Draft');assert.equal(saved.typeDetails.wifiGeneration,'Wi-Fi 6E');assert.ok(!Object.hasOwn(saved.typeDetails,'portCount'));
  await page.evaluate(id=>openDeviceDetailView(id),saved.id);await page.locator('#device-details-tab-hardware').click();await capture('573-access-point-details-light-1440');await page.evaluate(()=>closeModal(true));
  await page.evaluate(id=>openDeviceModal(id),saved.id);await page.locator('#device-form-tab-hardware').click();await page.evaluate(()=>caffootSetTheme('dark'));await page.setViewportSize({width:390,height:950});await capture('573-edit-access-point-dark-390');await page.locator('#device-detail-wifiGeneration').selectOption('');await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});assert.ok(!Object.hasOwn((await state(page)).devices.find(d=>d.id===saved.id).typeDetails,'wifiGeneration'));
  console.log('#573 Add/Edit/Details, custom port validation, PoE persistence, type draft preservation, unsupported-field removal and explicit clearing passed.');
}
module.exports.checkHardwareEditors=checkHardwareEditors;
