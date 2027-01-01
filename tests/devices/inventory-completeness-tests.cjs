// Approved #573: physical hardware and a single authoritative vertical PDU Device.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {run,state}=require('../fixtures/browser-session.cjs');
async function checkInventoryCompleteness({page,context,address,tmp}) {
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async record=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record}});assert.equal(r.status(),200,await r.text());};
  const common={status:'Active',location:'Office',primaryIp:'',mountType:'On A Desk'};
  await create({...common,id:'hardware-ap',name:'Fictional Access Point',type:'Access Point',typeDetails:{wifiGeneration:'Wi-Fi 6E',uplinkSpeed:'2.5 Gbps',powerInput:'PoE+'}});
  await create({...common,id:'hardware-scanner',name:'Fictional Scanner',type:'Scanner',typeDetails:{scannerType:'Flatbed with Feeder',scannerDocumentSize:'A3',scannerDuplex:'no',printerColour:'Colour'}});
  await create({...common,id:'hardware-pdu',location:'Server Room',name:'Fictional Vertical PDU',type:'PDU',mountType:'Rack Mounted',pduMountingOrientation:'Vertical (0U)',rackId:'rack-0',rackSide:'left',face:'front',rackUStart:1,rackUHeight:8,rackUEnd:8,typeDetails:{pduType:'Metered',pduCurrentRating:'16',pduOutletCount:'12'}});
  assert.equal((await state(page)).devices.find(d=>d.id==='hardware-pdu').location,'Server Room');
  // Model an earlier independent room. Moving the PDU must not rewrite it.
  require('node:child_process').execFileSync('python3',['-c',`import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as database:
    database.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.location','Office') WHERE id='hardware-pdu'")`,path.join(tmp,'inventory.sqlite3')]);
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('devices'));
  await page.evaluate(()=>openDeviceDetailView('hardware-ap'));
  await page.locator('#device-details-tab-hardware').click();
  assert.match(await page.locator('#modal-content').innerText(),/Wi-Fi 6E/);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceDetailView('hardware-scanner'));
  await page.locator('#device-details-tab-hardware').click();
  assert.match(await page.locator('#modal-content').innerText(),/Duplex Scanning[\s\S]*No/);
  assert.doesNotMatch(await page.locator('#device-details-panel-hardware').innerText(),/Printer Colour/);
  await page.locator('#device-details-tab-history').click();
  assert.match(await page.locator('#device-details-panel-history').innerText(),/Previously Recorded Printer Fields[\s\S]*Colour/);
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceModal('hardware-scanner'));
  await page.locator('#device-form-tab-hardware').click();
  assert.equal(await page.locator('#device-detail-printer-colour').count(),0);
  assert.equal(await page.locator('#device-detail-scanner-adf').count(),0);
  await page.locator('#device-detail-scanner-duplex').selectOption('yes');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const scanner=(await state(page)).devices.find(d=>d.id==='hardware-scanner');
  assert.equal(scanner.typeDetails.printerColour,'Colour');
  assert.equal(scanner.typeDetails.scannerDuplex,'yes');
  await page.evaluate(()=>openDeviceDetailView('hardware-pdu'));
  await page.locator('#device-details-tab-location').click();
  const location=await page.locator('#device-details-panel-location').innerText();
  assert.match(location,/Side Rail[\s\S]*Left \(0U\)/);
  assert.match(location,/Vertical Span \(U\)[\s\S]*8U/);
  assert.match(location,/Central Rack Units[\s\S]*0U/);
  await page.evaluate(()=>closeModal(true));
  // Compare all central capacity/free-range consumers with and without the
  // transient rail occupant. Only the canonical Device count may change.
  const capacity=await page.evaluate(()=>{
    const r=appState.racks.find(r=>r.id==='rack-0'),original=appState.devices;
    const snapshot=()=>({front:getOccupiedRackUnits(r,'front'),rear:getOccupiedRackUnits(r,'rear'),
      ranges:findAvailableRackUnitRanges(r,'front',2),report:buildInventoryReportData().racks.find(x=>x.name===r.name)});
    const withPdu=snapshot();
    try{appState.devices=original.filter(d=>d.id!=='hardware-pdu');return {withPdu,withoutPdu:snapshot()};}
    finally{appState.devices=original;}
  });
  assert.deepEqual(capacity.withPdu.front,capacity.withoutPdu.front);
  assert.deepEqual(capacity.withPdu.rear,capacity.withoutPdu.rear);
  assert.deepEqual(capacity.withPdu.ranges,capacity.withoutPdu.ranges);
  assert.deepEqual(capacity.withPdu.report,{...capacity.withoutPdu.report,devices:capacity.withoutPdu.report.devices+1});
  await page.evaluate(()=>duplicateDevice('hardware-pdu'));
  assert.equal(await page.locator('#dev-pdu-orientation').inputValue(),'Vertical (0U)');
  assert.equal(await page.locator('#dev-rack-id').inputValue(),'');
  assert.equal(await page.locator('#dev-rack-face').inputValue(),'');
  assert.equal(await page.locator('#dev-rack-side').inputValue(),'');
  assert.equal(await page.locator('#dev-rack-u').inputValue(),'');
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
  await page.evaluate(()=>{caffootSetTheme('light');});
  await page.setViewportSize({width:1440,height:950});
  // A changed placement draft uses the normal discard confirmation.
  await page.locator('[data-vertical-pdu-device="hardware-pdu"]').click();
  await page.locator('#rail-pdu-start').fill('3');
  await page.locator('#vertical-pdu-placement').getByRole('button',{name:'Cancel',exact:true}).click();
  await page.locator('#discard-dialog [data-action="discard-device-form-changes"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.equal((await state(page)).devices.find(d=>d.id==='hardware-pdu').rackUStart,2);
  await page.locator('[data-vertical-pdu-device="hardware-pdu"]').click();
  const unmount=page.waitForResponse(response=>response.url()===address+'/api/devices/edit/save'&&response.request().method()==='POST');
  page.once('dialog',dialog=>dialog.accept());await page.locator('#rail-pdu-unmount').click();
  const unmountedResponse=await unmount;assert.equal(unmountedResponse.status(),200,await unmountedResponse.text());
  await page.locator('#modal-container').waitFor({state:'hidden'});
  const unmounted=(await state(page)).devices.find(d=>d.id==='hardware-pdu');
  assert.equal(unmounted.rackId,'');assert.ok(!unmounted.rackSide);assert.equal(unmounted.pduMountingOrientation,'Vertical (0U)');
  assert.equal(unmounted.location,'Office');assert.equal((await state(page)).rackAccessories.length,usage.count);
  // The rail Add control opens the direct accessory form, not a Device chooser.
  await page.locator('.vertical-rack-accessory-rail[data-side="left"] .rail-add').click();
  const accessoryForm=page.locator('#rack-accessory-form');
  await accessoryForm.waitFor();
  assert.equal(await page.locator('#modal-content h2').innerText(),'Add Vertical Accessory');
  assert.deepEqual(await accessoryForm.locator('[name="type"] option').evaluateAll(es=>es.map(e=>e.value)),['pdu_vertical','cable_vertical']);
  assert.equal(await accessoryForm.locator('[name="side"]').inputValue(),'left');
  await accessoryForm.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.equal((await state(page)).rackAccessories.length,usage.count);
  assert.equal((await state(page)).devices.find(d=>d.id==='hardware-pdu').rackId,'');
  // Remount the same tracked PDU through the approved Device mounting form.
  const openPdu=async()=>{await page.evaluate(()=>{switchTab('devices');openDeviceModal('hardware-pdu');});await page.locator('#dev-pdu-orientation').waitFor();};
  const submitPdu=async()=>{const saved=page.waitForResponse(response=>response.url()===address+'/api/devices/edit/save'&&response.request().method()==='POST');await page.locator('button[form="device-editor-form"][type="submit"]').click();const response=await saved;assert.equal(response.status(),200,await response.text());await page.locator('#modal-container').waitFor({state:'hidden'});};
  await openPdu();
  assert.equal(await page.locator('#dev-pdu-orientation').inputValue(),'Vertical (0U)');
  await page.locator('#dev-mount-type').selectOption('Rack Mounted');
  await page.locator('#dev-rack-id').selectOption('rack-0');
  await page.locator('#dev-rack-face').selectOption('rear');
  await page.locator('#dev-rack-side').selectOption('left');
  await page.locator('#dev-rack-height').fill('8');
  await page.locator('#dev-rack-u').selectOption('1');
  await submitPdu();
  const placed=await state(page);assert.equal(placed.devices.filter(d=>d.id==='hardware-pdu').length,1);
  const remounted=placed.devices.find(d=>d.id==='hardware-pdu');
  assert.equal(remounted.rackId,'rack-0');assert.equal(remounted.face,'rear');assert.equal(remounted.rackSide,'left');
  assert.equal(remounted.rackUStart,1);assert.equal(remounted.rackUHeight,8);assert.equal(remounted.rackUEnd,8);
  assert.equal(remounted.pduMountingOrientation,'Vertical (0U)');assert.equal(placed.rackAccessories.length,usage.count);
  const elevation=page.waitForEvent('download');
  await page.evaluate(()=>printRackElevation('rack-0'));
  const rackPdf=fs.readFileSync(await(await elevation).path(),'latin1');
  assert.ok(rackPdf.startsWith('%PDF-'));
  const rail=Buffer.from('Fictional Vertical PDU · PDU Device · Left side · U1–U8','utf16le').swap16().toString('hex');
  assert.equal(rackPdf.split(rail).length-1,1);
  const download=page.waitForEvent('download');await page.evaluate(()=>downloadInventoryReportCsv('devices'));
  const csv=fs.readFileSync(await(await download).path(),'utf8');
  const rows=csv.split('\r\n').filter(row=>row.startsWith('"Fictional Vertical PDU",'));
  assert.equal(rows.length,1);assert.ok(rows[0].endsWith(',"Vertical (0U)","left"'));
  // Change orientation only in the Device editor, never the Racks rail editor.
  await openPdu();await page.locator('#dev-pdu-orientation').selectOption('Horizontal');
  assert.equal(await page.locator('#dev-rack-u').inputValue(),'');
  await page.locator('#dev-rack-height').fill('1');await page.locator('#dev-rack-u').selectOption('1');
  await submitPdu();
  let current=(await state(page)).devices.find(d=>d.id==='hardware-pdu');
  assert.equal(current.pduMountingOrientation,'Horizontal');assert.ok(!current.rackSide);
  await openPdu();await page.locator('#dev-pdu-orientation').selectOption('Vertical (0U)');
  assert.equal(await page.locator('#dev-rack-face').inputValue(),'');assert.equal(await page.locator('#dev-rack-side').inputValue(),'');
  await page.locator('#dev-rack-face').selectOption('front');await page.locator('#dev-rack-side').selectOption('left');
  await page.locator('#dev-rack-height').fill('8');assert.equal(await page.locator('#dev-rack-u').inputValue(),'');
  await page.locator('#dev-rack-u').selectOption('1');await submitPdu();
  current=(await state(page)).devices.find(d=>d.id==='hardware-pdu');
  assert.equal(current.pduMountingOrientation,'Vertical (0U)');assert.equal(current.rackSide,'left');
  assert.equal((await state(page)).rackAccessories.length,usage.count);
  console.log('#573 optional hardware Details/history, SAS choices, single Device rail rendering/movement, zero central capacity, reviewed cancellation, unmount, existing-Device placement, PDF/CSV and deliberate orientation changes passed.');
}
if(require.main===module)run(checkInventoryCompleteness).then(()=>run(checkHardwareEditors)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={checkInventoryCompleteness};

async function checkHardwareEditors({page,context,address}){
  const capture=async name=>{if(!process.env.CAFFOOT_CAPTURE_DIR)return;fs.mkdirSync(process.env.CAFFOOT_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.CAFFOOT_CAPTURE_DIR,name+'.png'),fullPage:true});};
  await page.evaluate(()=>{switchTab('devices');openDeviceModal();});await page.locator('#dev-name').fill('Fictional Custom Port Switch');await page.locator('#dev-type').selectOption('Switch');await page.locator('#dev-mount-type').selectOption('On A Desk');await page.locator('#dev-location').selectOption('Office');await page.locator('#device-form-tab-hardware').click();
  await page.locator('#device-detail-port-count').fill('10');await page.locator('#device-detail-poe-support').selectOption('some');await page.locator('#device-detail-poe-port-count').fill('3');
  await capture('573-add-custom-port-switch-light-1440');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  let saved=(await state(page)).devices.find(d=>d.name==='Fictional Custom Port Switch');assert.equal(saved.typeDetails.portCount,'10');assert.equal(saved.typeDetails.poePortCount,3);
  await page.evaluate(id=>openDeviceModal(id),saved.id);await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-port-count').fill('0');await page.locator('button[form="device-editor-form"][type="submit"]').click();assert.equal((await state(page)).devices.find(d=>d.id===saved.id).typeDetails.portCount,'10');await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional Access Point Draft');await page.locator('#dev-type').selectOption('Switch');await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-port-count').fill('17');await page.locator('#device-detail-management').selectOption('Managed');await page.locator('#device-form-tab-general').click();await page.locator('#dev-type').selectOption('Access Point');await page.locator('#dev-location').selectOption('Office');await page.locator('#device-form-tab-hardware').click();await page.locator('#device-detail-wifi-generation').selectOption('Wi-Fi 6E');await page.locator('#device-detail-uplink-speed').selectOption('2.5 Gbps');await page.locator('#device-detail-power-input').selectOption('PoE+');
  await page.locator('#device-form-tab-general').click();await page.locator('#dev-type').selectOption('Switch');await page.locator('#device-form-tab-hardware').click();assert.equal(await page.locator('#device-detail-port-count').inputValue(),'17');await page.locator('#device-form-tab-general').click();await page.locator('#dev-type').selectOption('Access Point');await page.locator('#device-form-tab-hardware').click();assert.equal(await page.locator('#device-detail-wifi-generation').inputValue(),'Wi-Fi 6E');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  saved=(await state(page)).devices.find(d=>d.name==='Fictional Access Point Draft');assert.equal(saved.typeDetails.wifiGeneration,'Wi-Fi 6E');assert.equal(saved.typeDetails.portCount,'17');assert.ok(!Object.hasOwn(saved.typeDetails,'management'));
  await page.evaluate(id=>openDeviceDetailView(id),saved.id);await page.locator('#device-details-tab-hardware').click();await capture('573-access-point-details-light-1440');await page.evaluate(()=>closeModal(true));
  await page.evaluate(id=>openDeviceModal(id),saved.id);await page.locator('#device-form-tab-hardware').click();await page.evaluate(()=>caffootSetTheme('dark'));await page.setViewportSize({width:390,height:950});await capture('573-edit-access-point-dark-390');await page.locator('#device-detail-wifi-generation').selectOption('');await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});assert.ok(!Object.hasOwn((await state(page)).devices.find(d=>d.id===saved.id).typeDetails,'wifiGeneration'));
  // Use the existing Device editor rather than inventing separate hardware forms.
  for(const [kind,fields,expected] of [
    ['UPS',{upsRatingVA:'1500',upsRatingW:'900.5'},/1500 VA[\s\S]*900.5 W/],
    ['PDU',{pduType:'Metered',pduCurrentRating:'16.5',pduOutletCount:'12'},/Metered[\s\S]*16.5 A[\s\S]*12/],
    ['NAS',{storageType:'SAS SSD'},/SAS SSD/]
  ]){
    await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>caffootSetTheme('light'));
    await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional '+kind+' hardware');
    await page.locator('#dev-type').selectOption(kind);await page.locator('#dev-mount-type').selectOption('Unknown');
    await page.locator('#dev-location').selectOption('Office');await page.locator('#device-form-tab-hardware').click();
    if(kind==='UPS'||kind==='PDU'){
      const ids=kind==='UPS'?['ups-rating-va','ups-rating-w']:['pdu-current-rating','pdu-outlet-count'];
      for(const id of ids)await page.locator('#device-detail-'+id).fill('-1');
      const beforeInvalid=await state(page);
      await page.locator('button[form="device-editor-form"][type="submit"]').click();
      for(const id of ids)assert.equal(await page.locator('#device-detail-'+id).getAttribute('aria-invalid'),'true');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'device-detail-'+ids[0]);
      await page.locator('#device-detail-'+ids[0]).fill('1');
      assert.equal(await page.locator('#device-detail-'+ids[0]).getAttribute('aria-invalid'),null);
      assert.equal(await page.locator('#device-detail-'+ids[1]).getAttribute('aria-invalid'),'true');
      assert.deepEqual((await state(page)).devices,beforeInvalid.devices);
    }
    for(const [key,value] of Object.entries(fields)){
      const input=page.locator('#device-detail-'+key.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase());
      if(await input.evaluate(e=>e.tagName==='SELECT'))await input.selectOption(value);else await input.fill(value);
    }
    await page.locator('button[form="device-editor-form"][type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
    const device=(await state(page)).devices.find(d=>d.name==='Fictional '+kind+' hardware');
    for(const [key,value] of Object.entries(fields))assert.equal(device.typeDetails[key],value);
    await page.evaluate(id=>openDeviceDetailView(id),device.id);await page.locator('#device-details-tab-hardware').click();
    assert.match(await page.locator('#device-details-panel-hardware').innerText(),expected);
    await page.evaluate(()=>closeModal(true));
    await page.evaluate(id=>openDeviceModal(id),device.id);await page.locator('#device-form-tab-hardware').click();
    await page.setViewportSize({width:390,height:950});await page.evaluate(()=>caffootSetTheme('dark'));
    const panel=page.locator('#device-detail-fields-panel');
    assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    for(const [key,value] of Object.entries(fields))assert.equal(await page.locator('#device-detail-'+key.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase()).inputValue(),value);
    if(process.env.CAFFOOT_AXE_SOURCE){
      await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE});
      const result=await page.evaluate(()=>axe.run('#device-detail-fields-panel',{runOnly:['color-contrast']}));
      assert.deepEqual(result.violations,[]);assert.deepEqual(result.incomplete,[]);
    }
    await page.evaluate(()=>closeModal(true));
  }
  console.log('#573 Add/Edit/Details, UPS/PDU/NAS hardware persistence, custom port validation, PoE persistence, type draft preservation, unsupported-field removal, responsive controls and explicit clearing passed.');
}
module.exports.checkHardwareEditors=checkHardwareEditors;
