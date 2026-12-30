// Exercise the real multi-copy review and retained single-copy journey.
const assert=require('node:assert/strict');
const {run,state,persisted}=require('../fixtures/browser-session.cjs');
const {layoutSuite,checkControlAppearance}=require('../fixtures/ui-layout.cjs');
async function checkNewDeviceServices({page,context,address,python,tmp}){
  const session=await (await context.request.get(address+'/api/session')).json();
  const custom='customServerFunction_local';
  const response=await context.request.post(address+'/api/inventory/settings/save',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},
    data:{key:'serverFunctions',expected:(await state(page)).settings.serverFunctions??null,
      value:[{key:custom,label:'Fictional Local Service'}]}
  });
  assert.equal(response.status(),200,await response.text());
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});
  const type=page.locator('#dev-type');
  const stageServer=async source=>{
    await page.evaluate(id=>id?duplicateDevice(id):openDeviceModal(null),source);
    await type.selectOption('Server - Physical');
    await page.locator('#device-hosting-enabled').check();
    await page.locator('#host-platform-select').selectOption('Proxmox VE');
    await page.locator('#device-form-tab-software').click();
    for(const key of ['serverService_Mail',custom]){
      const role=page.locator('#server-services-fields [data-device-detail-field="'+key+'"]');
      await role.locator('xpath=ancestor::label').click();
      assert.ok(await role.isChecked());
    }
    await page.locator('#device-form-tab-general').click();
  };
  const save=async name=>{
    await page.locator('#dev-name').fill(name);
    if(await page.locator('#dev-location').isVisible())await page.locator('#dev-location').selectOption('Office');
    await page.locator('button[form="device-editor-form"][type=submit]').click();
    const saved=await persisted(page,s=>s.devices.some(device=>device.name===name),name);
    await page.locator('#device-editor-form').waitFor({state:'hidden'});
    return saved.devices.find(device=>device.name===name);
  };
  const keys=['serverService_Hypervisor','serverService_Mail',custom];
  const reviewNotes=async record=>{
    const notes=(record.notes||'')+' Reviewed';
    await page.evaluate(id=>openDeviceModal(id),record.id);
    await page.locator('#device-form-tab-notes').click();
    await page.locator('#dev-notes').fill(notes.trim());
    await page.locator('button[form="device-editor-form"][type=submit]').click();
    await page.locator('#device-editor-form').waitFor({state:'hidden'});
    const edited=(await state(page)).devices.find(row=>row.id===record.id);
    assert.equal(edited.notes,notes.trim());
    assert.deepEqual(edited.typeDetails,record.typeDetails,record.name);
    assert.equal(edited.virtualHostId,record.virtualHostId);
    for(const key of [...keys,'DNS','hypervisorProduct','hypervisorVersion']){
      assert.equal(Object.hasOwn(edited,key),Object.hasOwn(record,key),key);
      assert.equal(edited[key],record[key],key);
    }
  };
  let source;
  for(const name of ['New Switch','Copied Switch','Virtual Firewall']){
    await stageServer(name==='Copied Switch'?source:null);
    if(name==='Virtual Firewall'){
      await page.locator('#dev-deployment').selectOption('virtual');
      await page.locator('#dev-vm-purpose').selectOption('Firewall');
      await page.locator('#dev-status').selectOption('Powered On');
      await page.locator('#dev-virtual-host').selectOption('visual-device-0');
    }else{
      await type.selectOption('Switch');
    }
    assert.ok(await page.locator('#device-hosting-enabled').isHidden());
    const record=await save(name);
    for(const key of [...keys,'hypervisorProduct','hypervisorVersion']){
      assert.ok(!Object.hasOwn(record.typeDetails,key)&&!Object.hasOwn(record,key),name+' retained '+key);
    }
    if(name==='New Switch')source=record.id;
    if(name==='Virtual Firewall')assert.equal(record.virtualHostId,'visual-device-0');
    await reviewNotes(record);
  }
  await stageServer(null);
  await type.selectOption('Tablet');
  await type.selectOption('Server - Physical');
  const server=await save('Restored Server');
  assert.equal(server.typeDetails.hypervisorProduct,'Proxmox VE');
  for(const key of keys)assert.equal(server.typeDetails[key],true);
  await reviewNotes(server);
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  await page.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='software';switchTab('devices');});
  const chart=page.locator('[data-kind="service"][data-value="serverService_Hypervisor"]');
  assert.match(await chart.getAttribute('aria-label'),/View 2 devices for Hypervisor/);
  await chart.click();
  await page.locator('#inventory-view-selector').waitFor();
  assert.deepEqual((await page.locator('button.device-name').allTextContents()).sort(),['Hypervisor-01','Restored Server']);
  await page.evaluate(id=>openDeviceModal(id),source);
  assert.ok(await type.isDisabled());
  await page.evaluate(()=>closeModal(true));

  // A Server-purpose guest can provide services without recording a physical hosting product.
  await stageServer(null);
  await page.locator('#dev-deployment').selectOption('virtual');
  await page.locator('#dev-vm-purpose').selectOption('Server - Virtual');
  await page.locator('#dev-status').selectOption('Powered On');
  await page.locator('#dev-virtual-host').selectOption('visual-device-0');
  const guest=await save('Guest Server');
  assert.equal(guest.typeDetails.serverService_Mail,true);
  assert.equal(guest.typeDetails[custom],true);
  assert.ok(!Object.hasOwn(guest.typeDetails,'hypervisorProduct'));
  assert.ok(!Object.hasOwn(guest.typeDetails,'hypervisorVersion'));
  await reviewNotes(guest);

  // Older installations can have explicit values in either location, even on a Switch.
  python(`import json, sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    record = json.loads(db.execute('SELECT record_json FROM inventory_devices WHERE id=?', (sys.argv[2],)).fetchone()[0])
    record.update(DNS=False, serverService_Hypervisor=True)
    record['typeDetails'].update(serverService_Mail=False, hypervisorProduct='Historical', hypervisorVersion='')
    record['typeDetails'][sys.argv[3]] = True
    db.execute('UPDATE inventory_devices SET record_json=? WHERE id=?', (json.dumps(record), sys.argv[2]))`,
    [tmp+'/inventory.sqlite3',source,custom]);
  await page.reload();
  await page.locator('#app[aria-busy=false]').waitFor();
  await page.evaluate(()=>switchTab('devices'));
  const historical=(await state(page)).devices.find(row=>row.id===source);
  assert.equal(historical.typeDetails[custom],true);
  assert.equal(historical.serverService_Hypervisor,true);
  await reviewNotes(historical);
}

async function checkDuplication({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async record=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record}});assert.equal(r.status(),200,await r.text());};
  await create({id:'duplicate-source',name:'Fictional Source With A Long Descriptive Name',type:'Switch',status:'Maintenance',location:'Office',mountType:'On A Desk',primaryIp:'',notes:'Private notes',serialNumber:'Original serial',typeDetails:{portCount:8,networkConnection:'Ethernet',poeSupport:'some',poePortCount:2}});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');activeDeviceDetailsTab='inventory';renderContent();});
  const before=await state(page),original=before.devices.find(row=>row.id==='duplicate-source');
  const layout=layoutSuite({
    number:{root:'.device-duplication-dialog',required:'#duplicate-count-count',role:'Devices editor',source:'interface/application.js',cap:1320},
    rows:{root:'.device-duplication-dialog',required:'#duplicate-0-name',role:'Devices editor',source:'interface/application.js',cap:1320},
    error:{root:'.device-duplication-dialog',required:'#duplicate-0-name-error',role:'Devices editor',source:'interface/application.js',cap:1320},
    confirmation:{root:'.device-duplication-dialog',required:'button[type="submit"]',role:'Devices editor',source:'interface/application.js',cap:1320}
  });
  const open=async(id='duplicate-source')=>{await page.evaluate(id=>openDeviceDetailView(id),id);await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').waitFor();};
  await page.evaluate(()=>duplicateDevice('duplicate-source'));
  const singleStatus=await page.locator('#dev-status').inputValue();
  await page.evaluate(()=>closeModal(true));
  await page.evaluate(()=>openDeviceDetailView('duplicate-source'));
  const duplicate=page.locator('summary[data-action="duplicate-device-from-details"]');
  await duplicate.focus();await page.keyboard.press('Enter');
  assert.equal(await page.locator('#device-duplication-form').count(),0);
  await page.keyboard.press('Escape');
  assert.equal(await duplicate.evaluate(element=>element===document.activeElement && !element.parentElement.open),true);
  assert.equal(await page.locator('.device-details-dialog').isVisible(),true);
  await duplicate.click();await page.getByRole('button',{name:'Single Device',exact:true}).click();
  assert.equal(await page.locator('#dev-name').inputValue(),'');assert.equal(await page.locator('#dev-serial').inputValue(),'');
  assert.equal(await page.locator('#dev-status').inputValue(),singleStatus);
  await page.evaluate(()=>closeModal(true));
  await open();await layout.measure(page,'number');
  assert.match(await page.locator('.device-review-facts').innerText(),/PoE Support\s+Some Ports Support PoE/);
  await page.locator('#duplicate-count-count').fill('0');await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-count-count').getAttribute('aria-invalid'),'true');
  await page.locator('#duplicate-count-count').fill('2');await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await layout.measure(page,'rows');
  assert.equal(await page.locator('#modal-content [data-action="create-subnet-from-device"]').count(),0);
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-0-name').getAttribute('aria-invalid'),'true');assert.equal(await page.locator('#duplicate-1-name').getAttribute('aria-invalid'),'true');await layout.measure(page,'error');
  await page.locator('#duplicate-0-name').fill('Fictional Batch Copy A');assert.equal(await page.locator('#duplicate-0-name').getAttribute('aria-invalid'),null);assert.equal(await page.locator('#duplicate-1-name').getAttribute('aria-invalid'),'true');await page.locator('#duplicate-1-name').fill('Fictional Batch Copy B');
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
  // A definitive rejection after an uncertain response ends that frozen operation.
  await open();await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.locator('#duplicate-0-name').fill(original.name);
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  const retryPayloads=[];
  const countBeforeRetry=(await state(page)).devices.length;
  await page.route('**/api/devices/duplicate',async route=>{
    retryPayloads.push(route.request().postDataJSON());
    if(retryPayloads.length===1){await route.abort('failed');return;}
    const response=await route.fetch();
    assert.equal(response.status(),retryPayloads.length===2?400:200,await response.text());
    await route.fulfill({response});
  });
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  await page.locator('#duplication-error').waitFor({state:'visible'});
  assert.match(await page.locator('#duplication-error').innerText(),/Completion is uncertain/);
  assert.ok(await page.getByRole('button',{name:'Back',exact:true}).isDisabled());
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  await page.locator('#duplicate-0-name-error').waitFor({state:'visible'});
  assert.deepEqual(retryPayloads[0],retryPayloads[1]);
  assert.equal((await state(page)).devices.length,countBeforeRetry);
  assert.equal(await page.locator('#duplicate-0-name').inputValue(),original.name);
  assert.equal(await page.locator('#duplicate-0-name').evaluate(e=>e===document.activeElement),true);
  await page.locator('#duplicate-0-name').fill('Fictional Corrected Copy');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.ok(await page.getByText('Fictional Corrected Copy',{exact:true}).isVisible());
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.unroute('**/api/devices/duplicate');
  assert.equal(retryPayloads.length,3);
  assert.equal(retryPayloads[2].rows[0].name,'Fictional Corrected Copy');
  assert.notEqual(retryPayloads[2].operationId,retryPayloads[1].operationId);
  const recovered=await state(page);
  assert.equal(recovered.devices.length,countBeforeRetry+1);
  assert.equal(recovered.devices.filter(row=>row.name==='Fictional Corrected Copy').length,1);
  assert.deepEqual(recovered.devices.find(row=>row.id==='duplicate-source'),original);
  // The transport uses the retained Origin/CSRF and duplicate-key guards.
  const denied=await context.request.post(address+'/api/devices/duplicate/preview',{headers:{Origin:address},data:{sourceId:'duplicate-source'}});assert.equal(denied.status(),403);
  const repeated=await context.request.post(address+'/api/devices/duplicate/preview',{headers:{...headers,'Content-Type':'application/json'},data:'{"sourceId":"duplicate-source","sourceId":"duplicate-source"}'});assert.equal(repeated.status(),400);
  layout.finish();
  console.log('Batch duplication chooser, single-copy preservation, number/rows/errors/review, drafts, confirmation, atomic persistence, CSRF/duplicate JSON and six layout combinations passed.');
}
if(require.main===module)run(checkNewDeviceServices).then(()=>run(checkDuplication)).then(()=>run(checkVmAndRetry)).then(()=>run(checkUnavailableDuplicationSource)).then(()=>run(checkSharedInterfaces)).then(()=>run(checkStaleNetworkDrafts)).then(()=>run(checkIndependentDuplicationAddresses)).then(()=>run(checkPendingRackAndAddressChoices)).then(()=>run(checkSimpleDuplicationAddresses)).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkDuplication,checkNewDeviceServices};

async function checkVmAndRetry({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const create=async(record,extra={})=>{const r=await context.request.post(address+'/api/devices/create',{headers,data:{record,...extra}});assert.equal(r.status(),200,await r.text());};
  const title={key:'customSoftware_agent',label:'Fictional VM Agent',deviceTypes:['Server - Virtual']};
  const desktopTitle={...title,deviceTypes:['Desktop']};
  const saveSoftware=async(expected,value)=>{
    const response=await context.request.post(address+'/api/inventory/settings/save',{
      headers,data:{key:'installedSoftware',expected,value}
    });
    assert.equal(response.status(),200,await response.text());
  };
  await saveSoftware(null,[title]);
  await create({id:'batch-host',name:'Fictional Batch Host',type:'Server - Physical',status:'Active',location:'Office',mountType:'On A Desk',primaryIp:'',typeDetails:{serverService_Hypervisor:true,hypervisorProduct:'KVM',hypervisorVersion:'Fictional 1.2'}});
  await create({id:'batch-vm',name:'Fictional Source VM',type:'Server - Virtual',isVirtual:true,status:'Powered Off',location:'Office',mountType:'Not Applicable',primaryIp:'',virtualHostId:'batch-host',virtualPlatform:'KVM',typeDetails:{vmVcpu:'2',vmRamGb:'4',vmNicCount:'2',[title.key]:true}},
    {virtualDrives:[{id:'new-'+crypto.randomUUID(),name:'Data',capacity:2,unit:'TB'}]});
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  // Open the real Details renderer with fictional previous-type records, preserving their recorded meaning.
  const previous=[{type:'Server - Physical',details:{hypervisorProduct:'KVM',hypervisorVersion:'Fictional 1.2'}},
    {type:'Server - Virtual',details:{vmVcpu:'2',vmRamGb:'4',vmNicCount:'2',vmDiskGb:'80'}},
    {type:'Tablet',details:{graphics:'Recorded graphics',networkCard:'Recorded network'}},
    {type:'Printer',details:{printerColour:'Colour',printerDesign:'Laser',MicrosoftOffice:true}}];
  const historicalDisk='Historical Recorded Virtual Disk Capacity (GB, Drive Count Or Meaning Unknown)';
  const previousAfterRender=await page.evaluate(previous=>{
    switchTab('devices');
    const device=appState.devices.find(d=>d.id==='batch-vm');
    device.previousTypeDetails=structuredClone(previous);
    device.typeDetails.vmDiskGb='80';
    openDeviceDetailView(device.id);
    return structuredClone(device.previousTypeDetails);
  },previous);
  const details=page.locator('#device-details-panel-overview');
  assert.ok(await details.getByText('Allocated RAM (GB)',{exact:true}).isVisible());
  assert.ok(await details.getByText(historicalDisk,{exact:true}).isVisible());
  assert.ok(await details.getByText('Virtual Network Adapters',{exact:true}).isVisible());
  await page.locator('#device-details-tab-history').click();
  const history=page.locator('#device-details-panel-history');
  for(const summary of await history.locator('details > summary').all())await summary.click();
  for(const [caption,value] of [['Hypervisor Software/OS','KVM'],['Hypervisor Version','Fictional 1.2'],['Allocated RAM (GB)','4'],['Virtual Network Adapters','2'],[historicalDisk,'80'],['Graphics Card','Recorded graphics'],['Network Card','Recorded network'],['Colour Capability','Colour'],['Printer Design','Laser'],['Microsoft Office','Yes']]){
    const row=history.locator('.device-details-field').filter({has:page.getByText(caption,{exact:true})});
    assert.equal(await row.locator('dd').innerText(),value);
  }
  assert.deepEqual(previousAfterRender,previous);
  const historicLabel=history.getByText(historicalDisk,{exact:true});
  for(const width of [1440,390,320])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:width===1440?950:844});
    await page.evaluate(theme=>{localStorage.setItem('caffoot_theme_preference',theme);caffootApplyTheme();},theme);
    await historicLabel.scrollIntoViewIfNeeded();
    assert.ok(await historicLabel.evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);return [...range.getClientRects()].every(r=>r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));}),width+' '+theme+' historical label readable');
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>{localStorage.setItem('caffoot_theme_preference','light');caffootApplyTheme();});
  console.log('Historical VM and host labels, qualified disk meaning, legacy Tablet/Printer and Microsoft Office labels checked in actual Details with fictional snapshots; long disk label reachable in six settings.');
  // Only the browser's fictional historical state was changed; reload the real source before reviewing duplication.
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('batch-vm');});
  const summary=page.locator('#device-duplication-form .device-review-facts');
  const checkSharedLabels=async labels=>{
    for(const [caption,value] of labels){
      const row=summary.locator('div').filter({has:page.getByText(caption,{exact:true})});
      assert.equal(await row.locator('dd').innerText(),value);
    }
    for(const key of ['vmRamGb','vmNicCount','hypervisorProduct','hypervisorVersion','vmDiskGb'])assert.equal(await summary.getByText(key,{exact:true}).count(),0);
  };
  const vmLabels=[['vCPU Count','2'],['Allocated RAM (GB)','4'],['Virtual Network Adapters','2']];
  const hostLabels=[['Hypervisor Software/OS','KVM'],['Hypervisor Version','Fictional 1.2']];
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').fill('2');
  await checkSharedLabels(vmLabels);
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await checkSharedLabels(vmLabels);
  for(const index of [0,1]){await page.locator('#duplicate-'+index+'-name').fill('Fictional Explicit VM '+index);assert.equal(await page.locator('#duplicate-'+index+'-status').inputValue(),'');}
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-0-status').getAttribute('aria-invalid'),'true');
  const layout=layoutSuite({vm:{root:'.device-duplication-dialog',required:'#duplicate-0-status-error',role:'Devices editor VM status',source:'interface/application.js',cap:1320}});
  await layout.measure(page,'vm');layout.finish();
  await page.locator('#duplicate-0-status').selectOption('Powered On');await page.locator('[data-duplicate-details="1"] > summary').click();
  await page.locator('#duplicate-1-status').selectOption('Powered Off');
  await page.locator('#duplicate-1-serialNumber').fill('VM-002');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();

  await checkSharedLabels(vmLabels);
  // Change only the catalogue while the two new Devices await confirmation.
  const software=page.locator('#device-duplication-form').getByText(title.label,{exact:true});
  assert.ok(await software.isVisible());
  await saveSoftware([title],[desktopTitle]);
  const before=await state(page);
  const conflict=page.waitForResponse(response=>response.url()===address+'/api/devices/duplicate');
  const createButton=page.getByRole('button',{name:'Create Devices',exact:true});
  await createButton.click();
  const refusal=await conflict;
  assert.equal(refusal.status(),409);
  assert.deepEqual(await refusal.json(),{error:'The source changed.',code:'stale_duplication'});
  const reload=page.getByRole('button',{name:'Reload Source',exact:true});
  await reload.waitFor();
  assert.ok(await createButton.isDisabled());
  assert.ok(await page.getByRole('button',{name:'Back',exact:true}).isDisabled());
  assert.ok(await page.locator('#duplication-error').evaluate(element=>element===document.activeElement));
  assert.deepEqual(await state(page),before);
  assert.equal(await page.locator('#duplication-error').innerText(),'The source changed. Your entries are retained. Choose Reload Source and review the new Devices again.');
  const conflictLayout=layoutSuite({conflict:{root:'.device-duplication-dialog',required:'#duplication-error',role:'Devices editor conflict',source:'interface/application.js',cap:1320,
    rules:()=>({'#duplication-error':{count:1},'.device-review-footer button':{count:4},'.device-review-footer button[type="submit"]':{count:1}})}});
  await conflictLayout.measure(page,'conflict');conflictLayout.finish();
  await checkControlAppearance(page,{reload},'Duplication Reload Source');
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE||require.resolve('axe-core/axe.min.js')});
  for(const width of [1440,390,320])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:width===1440?950:844});await page.evaluate(theme=>{localStorage.setItem('caffoot_theme_preference',theme);caffootApplyTheme();},theme);
    await reload.scrollIntoViewIfNeeded();
    assert.ok(await reload.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));}));
    const contrast=await page.evaluate(()=>axe.run('.device-duplication-dialog',{runOnly:['color-contrast']}));
    assert.deepEqual(contrast.violations,[],width+' '+theme+' duplication conflict contrast');
    // The scoped axe rule can be inapplicable in the existing modal. Measure the visible alert itself.
    const alert=page.locator('#duplication-error');
    await alert.scrollIntoViewIfNeeded();
    const sample=await alert.evaluate(el=>{
      const colour=getComputedStyle(el).color;
      let background;
      for(let node=el;node;node=node.parentElement){
        const css=getComputedStyle(node);
        if(css.opacity!=='1'||css.filter!=='none')throw Error('Composite alert surface requires separate measurement');
        if(css.backgroundColor==='rgba(0, 0, 0, 0)')continue;
        if(!css.backgroundColor.startsWith('rgb(')||css.backgroundImage!=='none')throw Error('Non-opaque alert surface requires separate measurement');
        background=css.backgroundColor;break;
      }
      const luminance=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>c/255)
        .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
      const values=[luminance(colour),luminance(background)].sort((a,b)=>b-a);
      const range=document.createRange();range.selectNodeContents(el);
      const lines=[...range.getClientRects()].filter(r=>r.width&&r.height);
      return {colour,background,ratio:(values[0]+.05)/(values[1]+.05),visible:lines.length>0&&lines.every(r=>r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))};
    });
    assert.ok(sample.ratio>=4.5&&sample.visible,width+' '+theme+' readable conflict text: '+JSON.stringify(sample));
    console.log('Duplication conflict contrast '+width+'/'+theme+': '+contrast.passes.length+' axe passing rules, '+contrast.incomplete.length+' incomplete; actual alert '+JSON.stringify(sample));
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>{localStorage.setItem('caffoot_theme_preference','light');caffootApplyTheme();});
  await page.locator('#duplication-error').focus();
  if(process.env.CAFFOOT_VALIDATION_SCREENSHOTS)await page.screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/multiple-device-duplication-reload-source-desktop-light.png'});
  await reload.click();
  await page.locator('#duplicate-0-name').waitFor();
  assert.equal(await software.count(),0);
  assert.equal(await createButton.count(),0);
  for(const index of [0,1]){
    assert.equal(await page.locator('#duplicate-'+index+'-name').inputValue(),'Fictional Explicit VM '+index);
    assert.equal(await page.locator('#duplicate-'+index+'-status').inputValue(),index?'Powered Off':'Powered On');
  }
  assert.equal(await page.locator('#duplicate-1-serialNumber').inputValue(),'VM-002');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await software.count(),0);
  assert.deepEqual(await state(page),before);
  let sent=[];
  await page.route('**/api/devices/duplicate',async route=>{sent.push(route.request().postDataJSON());if(sent.length===1){const response=await route.fetch();assert.equal(response.status(),200,await response.text());await route.abort('failed');}else await route.continue();});
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.locator('#duplication-error').waitFor({state:'visible'});
  assert.match(await page.locator('#duplication-error').innerText(),/Completion is uncertain/);
  assert.ok(await page.getByRole('button',{name:'Back',exact:true}).isDisabled());
  // The first save completed. Reinstating the title must not change its result on retry.
  await saveSoftware([desktopTitle],[title]);
  const committed=await state(page);
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.unroute('**/api/devices/duplicate');assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
  const stale=refusal.request().postDataJSON();
  assert.equal(sent[0].sourceRevision,stale.sourceRevision);
  assert.notEqual(sent[0].sourceFingerprint,stale.sourceFingerprint);
  assert.notEqual(sent[0].operationId,stale.operationId);
  assert.deepEqual(sent[0].rows,stale.rows);
  let saved=await state(page),copies=saved.devices.filter(row=>row.name.startsWith('Fictional Explicit VM'));
  assert.deepEqual(saved,committed);
  assert.ok(copies.every(row=>!(title.key in row.typeDetails)));
  assert.equal(saved.devices.find(row=>row.id==='batch-vm').typeDetails[title.key],true);
  assert.equal(copies.length,2);assert.deepEqual(copies.map(row=>row.status),['Powered On','Powered Off']);
  const drives=copies.map(row=>saved.batch1.devices[row.id].typeDetails.virtualDrives[0]);assert.equal(drives[0].capacity,2);assert.equal(drives[0].unit,'TB');assert.notEqual(drives[0].id,drives[1].id);
  // A source change cannot silently rebase a reviewed operation.
  await page.evaluate(()=>openDeviceDetailView('batch-host'));await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
  await page.locator('#duplicate-count-count').waitFor();await checkSharedLabels(hostLabels);
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await checkSharedLabels(hostLabels);await page.locator('#duplicate-0-name').fill('Fictional Reloaded Copy');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await checkSharedLabels(hostLabels);
  let r=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:'batch-host',reservationVersion:1}});assert.equal(r.status(),200,await r.text());const reservation=await r.json();
  const source=saved.devices.find(row=>row.id==='batch-host');
  r=await context.request.post(address+'/api/devices/edit/save',{headers,data:{deviceId:'batch-host',revision:reservation.revision,reservationId:reservation.reservationId,record:{...source,notes:'Changed after review'}}});assert.equal(r.status(),200,await r.text());
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.getByRole('button',{name:'Reload Source',exact:true}).waitFor();
  assert.ok(await page.getByRole('button',{name:'Create Devices',exact:true}).isDisabled());
  await page.getByRole('button',{name:'Reload Source',exact:true}).click();assert.equal(await page.locator('#duplicate-0-name').inputValue(),'Fictional Reloaded Copy');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  await page.locator('#modal-container').waitFor({state:'hidden'});saved=await state(page);
  assert.equal(saved.devices.filter(row=>row.name==='Fictional Reloaded Copy').length,1);
  // The source reload may finish after the user intentionally discards the old form.
  for(const fail of [false,true]){
    await page.evaluate(()=>openDeviceDetailView('batch-host'));
    await page.locator('summary[data-action="duplicate-device-from-details"]').click();
    await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
    await page.getByRole('button',{name:'Review Devices',exact:true}).click();
    await page.locator('#duplicate-0-name').fill('Fictional Discarded Copy');
    await page.getByRole('button',{name:'Review Devices',exact:true}).click();
    const current=(await state(page)).devices.find(row=>row.id==='batch-host');
    let response=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:'batch-host',reservationVersion:1}});
    assert.equal(response.status(),200);const edit=await response.json();
    response=await context.request.post(address+'/api/devices/edit/save',{headers,data:{deviceId:'batch-host',revision:edit.revision,reservationId:edit.reservationId,record:{...current,notes:'Changed '+fail}}});
    assert.equal(response.status(),200,await response.text());
    let release,started,finished,posts=0,previews=0;
    const hold=new Promise(r=>release=r),seen=new Promise(r=>started=r),done=new Promise(r=>finished=r);
    await page.route('**/api/devices/duplicate',async route=>{posts++;await route.continue();});
    await page.route('**/api/devices/duplicate/preview',async route=>{
      if(++previews===1){
        const response=await route.fetch();assert.equal(response.status(),200);started();await hold;
        if(fail)await route.abort('failed');else await route.fulfill({response});finished();
      }else await route.continue();
    });
    await page.getByRole('button',{name:'Create Devices',exact:true}).click();
    const reload=page.getByRole('button',{name:'Reload Source',exact:true});
    await reload.click();await seen;assert.ok(await reload.isDisabled());
    await reload.evaluate(el=>el.click());assert.equal(previews,1);
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('button',{name:'Discard Changes',exact:true}).click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    if(fail){
      await page.evaluate(()=>openDeviceDetailView('batch-host'));
      await page.locator('summary[data-action="duplicate-device-from-details"]').click();
      await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
      await page.locator('#duplicate-count-count').fill('3');
      await page.getByRole('button',{name:'Review Devices',exact:true}).click();
      await page.locator('#duplicate-0-name').fill('Fictional New Copy');
      await page.locator('#duplicate-0-name').focus();
    }else{
      await page.evaluate(()=>openDeviceModal());
      await page.locator('#dev-name').fill('Fictional Different Draft');
      await page.locator('#dev-name').focus();
    }
    release();await done;
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(posts,1);
    const field=fail?'#duplicate-0-name':'#dev-name';
    assert.equal(await page.locator(field).inputValue(),fail?'Fictional New Copy':'Fictional Different Draft');
    assert.ok(await page.locator(field).evaluate(el=>document.activeElement===el));
    if(fail)assert.equal(await page.locator('#duplication-error').isVisible(),false);
    assert.equal((await state(page)).devices.length,saved.devices.length);
    await page.evaluate(()=>closeModal(true));
    await page.unroute('**/api/devices/duplicate');await page.unroute('**/api/devices/duplicate/preview');
  }
  console.log('VM copies, catalogue conflict, retained drafts, explicit source reload and completed retry after a catalogue change passed.');
}
module.exports.checkVmAndRetry=checkVmAndRetry;

async function checkSharedInterfaces({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const details={networkInterfaces:[{id:'new-'+crypto.randomUUID(),name:'Shared LAN',portType:'RJ45',maxSpeed:'1 Gbps',dhcpAssigned:true,mac:'00:11:22:33:44:55',addresses:[]}]};
  const response=await context.request.post(address+'/api/devices/create',{headers,data:{record:{id:'batch-network',name:'Fictional Network Source',type:'Switch',status:'Active',location:'Office',mountType:'On A Desk',primaryIp:'',typeDetails:{}},networking:{details,reviews:{}}}});
  assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('batch-network');});
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.getByRole('button',{name:'Review Devices',exact:true}).click();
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


async function checkStaleNetworkDrafts({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const sourceId='stale-network-source',record={id:sourceId,name:'Fictional Stale Network Source',type:'Router',status:'Active',location:'Office',mountType:'On A Desk',primaryIp:'',typeDetails:{}};
  const details={networkInterfaces:[0,1].map(index=>({id:'new-'+crypto.randomUUID(),name:'LAN '+index,portType:'RJ45',maxSpeed:'1 Gbps',addresses:[]}))};
  let response=await context.request.post(address+'/api/devices/create',{headers,data:{record,networking:{details,reviews:{}}}});assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},sourceId);
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();await page.locator('#duplicate-count-count').fill('2');await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  const expand=async index=>{await page.locator('[data-duplicate-details="'+index+'"] > summary').click();await page.locator('[data-duplicate-network-row="'+index+'"]').waitFor();};
  for(const index of [0,1]){
    await page.locator('#duplicate-'+index+'-name').fill('Fictional Retained Network Copy '+index);await expand(index);
    const interfaces=page.locator('#device-interface-editor [data-network-interface]');
    await interfaces.nth(0).locator('[data-field="mac"]').fill('02:11:22:33:44:0'+index);
    await interfaces.nth(0).locator('[data-network-edit="add-address"]').click();
    await interfaces.nth(0).locator('[data-field="subnetId"]').selectOption('net-0');await interfaces.nth(0).locator('[data-field="address"]').fill('10.0.10.'+(70+index));
    await interfaces.nth(0).locator('input[name="interface-primary-ip"]').check();
    await interfaces.nth(1).locator(':scope > label input[type="checkbox"]').check();
    const interfaceId=await interfaces.nth(1).getAttribute('data-network-interface');
    await page.locator('[data-network-edit="add-wan"]').click();const wan=page.locator('[data-network-wan]');
    await wan.locator('[data-field="interfaceId"]').selectOption(interfaceId);await wan.locator('[data-field="provider"]').fill('Fictional New Provider '+index);
  }
  const drafts=await page.evaluate(()=>duplicationRequestRows());
  const changeSource=async change=>{
    let r=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:sourceId,reservationVersion:1}});assert.equal(r.status(),200,await r.text());const reservation=await r.json();
    const current=await state(page),source=current.devices.find(row=>row.id===sourceId),network=structuredClone(current.batch1.devices[sourceId]);
    if(change)network.networkInterfaces[0].maxSpeed='10 Gbps';
    r=await context.request.post(address+'/api/devices/edit/save',{headers,data:{deviceId:sourceId,revision:reservation.revision,reservationId:reservation.reservationId,record:{...source,notes:change?'Specifications changed':'Notes changed'},networking:{details:network,reviews:{}}}});assert.equal(r.status(),200,await r.text());
  };
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await changeSource(false);
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.getByRole('button',{name:'Reload Source',exact:true}).click();await page.locator('#duplicate-0-name').waitFor();
  const retained=await page.evaluate(()=>duplicationRequestRows());
  for(const index of [0,1]){
    const before=drafts[index].networking.details,after=retained[index].networking.details;
    assert.deepEqual(after.networkInterfaces.map(row=>({mac:row.mac,dhcpAssigned:row.dhcpAssigned,addresses:row.addresses})),before.networkInterfaces.map(row=>({mac:row.mac,dhcpAssigned:row.dhcpAssigned,addresses:row.addresses})));
    assert.equal(after.primaryAddressId,before.primaryAddressId);assert.equal(after.wanConnections[0].provider,before.wanConnections[0].provider);assert.equal(after.wanConnections[0].interfaceId,after.networkInterfaces[1].id);
  }
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();await changeSource(true);
  let posts=0;await page.route('**/api/devices/duplicate',async route=>{posts++;await route.continue();});
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();await page.getByRole('button',{name:'Reload Source',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Back',exact:true}).isDisabled(),true);
  await page.evaluate(()=>{document.querySelector('[data-duplicate-back]').dispatchEvent(new MouseEvent('click',{bubbles:true}));document.getElementById('device-duplication-form').requestSubmit();});
  assert.equal(await page.evaluate(()=>deviceDuplicationDraft.step),'confirm');assert.equal(posts,1);
  await page.getByRole('button',{name:'Reload Source',exact:true}).click();await page.locator('#duplicate-0-name').waitFor();
  for(const index of [0,1]){
    const current=await page.evaluate(index=>deviceDuplicationDraft.rows[index]._network,index);
    assert.equal(current.networkInterfaces[0].maxSpeed,'10 Gbps');assert.equal(current.networkInterfaces[0].mac,undefined);assert.deepEqual(current.networkInterfaces[0].addresses,[]);
    assert.equal(current.networkInterfaces[1].dhcpAssigned,true);assert.equal(current.wanConnections[0].provider,'Fictional New Provider '+index);assert.equal(current.wanConnections[0].interfaceId,current.networkInterfaces[1].id);assert.equal(current.primaryAddressId,undefined);
    const message=await page.locator('[data-duplicate-network-review="'+index+'"]').innerText();assert.match(message,/not been applied/);assert.ok(message.includes('10.0.10.'+(70+index)));assert.ok(message.includes('02:11:22:33:44:0'+index));assert.ok(message.includes('IPv4 · Managed · Subnet:'));
    await expand(index);
    const first=page.locator('#device-interface-editor [data-network-interface]').nth(0);
    await first.locator('[data-field="mac"]').fill('02:11:22:33:44:0'+index);await first.locator('[data-network-edit="add-address"]').click();await first.locator('[data-field="subnetId"]').selectOption('net-0');await first.locator('[data-field="address"]').fill('10.0.10.'+(70+index));await first.locator('input[name="interface-primary-ip"]').check();
  }
  // Other allowed enum combinations exercise the actual review renderer without claiming extra rejected creations.
  const sample=await page.evaluate(()=>{
    const row={_networkReview:[{name:'Fictional LAN',addresses:[
      {address:'192.0.2.25',family:4,mode:'managed',reservation:'dhcp',id:'a',subnetId:'net-0'},
      {address:'192.0.2.26',family:4,mode:'managed',reservation:'reserved',id:'b',subnetId:'net-0'},
      {address:'2001:db8::3',family:6,mode:'basic',id:'c'},
      {address:'fe80::4',family:6,mode:'interface-local',id:'d'},
      {address:'198.51.100.5',family:4,mode:'upstream',id:'e'}
    ]}],_wanReview:[{provider:'fictional provider',method:'fibre',role:'primary',assignment:'dynamic',visibility:'public'},
      {provider:'another provider',method:'copper',role:'secondary',assignment:'static',visibility:'private'}]};
    const before=JSON.stringify(row),sample=document.createElement('div');
    sample.innerHTML=duplicationNetworkReview(row,0);document.body.append(sample);
    try{return {lines:[...sample.querySelectorAll('li')].map(li=>li.innerText),unchanged:JSON.stringify(row)===before};}
    finally{sample.remove();}
  });
  assert.equal(sample.unchanged,true);
  for(const value of ['IPv4 · Managed','DHCP Reservation','Reserved','IPv6 · Basic','IPv6 · IPv6 Link-Local','IPv4 · WAN Upstream'])assert.ok(sample.lines[0].includes(value),value);
  assert.equal(sample.lines[1],'WAN Connection · fictional provider · fibre · Primary · Dynamic · Public');
  assert.equal(sample.lines[2],'WAN Connection · another provider · copper · Secondary · Static · Private');
  console.log('Network review public names checked in real managed conflict and distinct mounted renderer variants; values and provider text retained.');
  const sourceBefore=await state(page);await page.getByRole('button',{name:'Review Devices',exact:true}).click();assert.equal(posts,1);
  const completed=page.waitForResponse(response=>response.url()===address+'/api/devices/duplicate');await page.getByRole('button',{name:'Create Devices',exact:true}).click();const result=await completed;assert.equal(result.status(),200,await result.text());await page.locator('#modal-container').waitFor({state:'hidden'});assert.equal(posts,2);
  const saved=await state(page);assert.deepEqual(saved.devices.find(row=>row.id===sourceId),sourceBefore.devices.find(row=>row.id===sourceId));assert.deepEqual(saved.batch1.devices[sourceId],sourceBefore.batch1.devices[sourceId]);
  for(const index of [0,1]){const copy=saved.devices.find(row=>row.name==='Fictional Retained Network Copy '+index);assert.ok(copy);const network=saved.batch1.devices[copy.id];assert.equal(network.networkInterfaces[0].mac,'02:11:22:33:44:0'+index);assert.equal(network.networkInterfaces[1].dhcpAssigned,true);assert.equal(network.networkInterfaces[0].addresses[0].address,'10.0.10.'+(70+index));}
  await page.unroute('**/api/devices/duplicate');
  console.log('Two-row advanced drafts survive unchanged specs; changed interfaces retain reviewable inputs, compatible DHCP stays, stale Back/submit stay blocked and explicit confirmation preserves the source.');
}
module.exports.checkStaleNetworkDrafts=checkStaleNetworkDrafts;

async function checkIndependentDuplicationAddresses({page,context,address}) {
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const post=async(path,data)=>{const response=await context.request.post(address+path,{headers,data});assert.equal(response.status(),200,await response.text());};
  await post('/api/settings/features',{feature:'ipam',enabled:false,confirmDisable:true});
  const identity=()=> 'new-'+crypto.randomUUID();
  for(const sourceKind of ['none','direct','named','both','hardware']){
    const sourceId='independent-'+sourceKind;
    const record={id:sourceId,name:'Fictional Source '+sourceKind,type:'Switch',status:'Active',location:'Office',mountType:'On A Desk',typeDetails:{}};
    const details={};
    if(sourceKind==='hardware')details.portGroups=[{id:identity(),portType:'RJ45',count:8}];
    if(['named','both'].includes(sourceKind))details.networkInterfaces=[{id:identity(),name:'Main LAN',addresses:[]}];
    if(['direct','both'].includes(sourceKind)){
      details.primaryAddressId=identity();
      (details.networkInterfaces??=[]).push({id:identity(),name:null,addresses:[
        {id:details.primaryAddressId,address:sourceKind==='direct'?'192.0.2.11':'192.0.2.12',family:4,mode:'basic'}]});
    }
    await post('/api/devices/create',{record,...(Object.keys(details).length?{networking:{details,reviews:{}}}:{})});
  }
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  const before=await state(page);
  const open=async(sourceKind,mode)=>{
    await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},'independent-'+sourceKind);
    await page.locator('summary[data-action="duplicate-device-from-details"]').click();
    await page.getByRole('button',{name:mode,exact:true}).click();
  };
  for(const [index,sourceKind] of ['none','direct','named','both','hardware'].entries()){
    await open(sourceKind,'Multiple Devices');
    await page.locator('#duplicate-count-count').fill('2');
    await page.getByRole('button',{name:'Review Devices',exact:true}).click();
    const base='Fictional Multiple '+sourceKind;
    await page.locator('#duplicate-0-name').fill(base+' with address');
    await page.locator('#duplicate-1-name').fill(base+' without address');
    await page.locator('[data-duplicate-details="0"] > summary').click();
    const ip='198.51.100.'+(20+index);
    if(sourceKind==='hardware'){
      await page.locator('#dev-ip').fill(ip);
    }else{
      const direct=page.locator('#device-address-editor');
      await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
      await direct.locator('[data-field="address"]').fill(ip);
    }
    await page.getByRole('button',{name:'Review Devices',exact:true}).click();
    assert.match(await page.locator('#device-duplication-form ol').innerText(),new RegExp(ip.replaceAll('.','\\.')));
    await page.getByRole('button',{name:'Create Devices',exact:true}).click();
    const saved=await persisted(page,s=>s.devices.some(row=>row.name===base+' with address'),'Independent duplicate address');
    const copies=saved.devices.filter(row=>row.name.startsWith(base));
    assert.equal(copies.length,2);
    const recorded=copies.find(row=>row.name.endsWith('with address')&&!row.name.endsWith('without address'));
    assert.equal(recorded.primaryIp,ip);
    const blank=copies.find(row=>row!==recorded);
    assert.ok(!blank.primaryIp);
    if(sourceKind==='hardware'){
      for(const copy of copies){assert.equal(saved.batch1.devices[copy.id].portGroups[0].count,8);assert.ok(!saved.batch1.devices[copy.id].networkInterfaces);}
      assert.notEqual(saved.batch1.devices[copies[0].id].portGroups[0].id,saved.batch1.devices[copies[1].id].portGroups[0].id);
    }else{
      const network=saved.batch1.devices[recorded.id].networkInterfaces;
      assert.equal(network.filter(row=>row.name===null).length,1);
      assert.deepEqual(network.filter(row=>row.name!==null).map(row=>row.name),['named','both'].includes(sourceKind)?['Main LAN']:[]);
    }
    assert.deepEqual(saved.batch1.devices['independent-'+sourceKind],before.batch1.devices['independent-'+sourceKind]);
    await open(sourceKind,'Single Device');
    await page.locator('#device-form-tab-networking').click();
    assert.equal(await page.locator('#device-address-editor [data-network-address]').count(),0);
    await page.locator('#device-address-editor').getByRole('button',{name:'Add IP Address',exact:true}).click();
    const singleAddress=page.locator('#device-address-editor [data-field="address"]');
    assert.equal(await singleAddress.inputValue(),'');
    const singleIp='198.51.100.'+(40+index),singleName='Fictional Single '+sourceKind;
    await singleAddress.fill(singleIp);
    await page.locator('#device-form-tab-general').click();
    await page.locator('#dev-name').fill(singleName);
    await page.getByRole('button',{name:'Save Device',exact:true}).click();
    const singleSaved=await persisted(page,s=>s.devices.some(row=>row.name===singleName),'Single copy with independent address');
    const single=singleSaved.devices.find(row=>row.name===singleName);
    assert.equal(single.primaryIp,singleIp);
    assert.deepEqual(singleSaved.batch1.devices['independent-'+sourceKind],before.batch1.devices['independent-'+sourceKind]);
    await page.locator('#modal-container').waitFor({state:'hidden'});
  }
}
module.exports.checkIndependentDuplicationAddresses=checkIndependentDuplicationAddresses;

async function checkPendingRackAndAddressChoices({page,context,address}) {
  await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('visual-device-2');});
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
  await page.locator('#duplicate-count-count').fill('2');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  const open=async index=>{
    const details=page.locator('[data-duplicate-details="'+index+'"]');
    if (!await details.evaluate(element=>element.open)) await details.locator('summary').click();
  };
  const rack=async index=>{
    await open(index);
    await page.locator('#duplicate-'+index+'-rackId').selectOption('rack-0');
    await page.locator('#duplicate-'+index+'-face').selectOption('front');
  };
  await rack(0);
  const first=page.locator('#duplicate-0-rackUStart'),second=page.locator('#duplicate-1-rackUStart');
  const guidance=page.locator('[data-duplicate-row="0"] [data-duplicate-rack-guidance]');
  assert.equal(await guidance.textContent(),'');
  assert.ok(await first.locator('option:not([value=""])').count()>1);
  assert.equal(await page.locator('#duplicate-0-room').inputValue(),'Server Room');
  assert.ok(await page.locator('#duplicate-0-room').evaluate(field=>field.readOnly));
  assert.equal(await first.locator('option[value="8"]').count(),0,'The source position is occupied');
  await first.selectOption('3');
  const firstTrigger=page.locator('#duplicate-0-rackUStart + .caffoot-select-host button');
  await firstTrigger.waitFor();
  assert.match(await firstTrigger.innerText(),/U3/);
  await page.locator('#duplicate-0-rackId').selectOption('');
  assert.equal(await first.inputValue(),'');
  assert.match(await firstTrigger.innerText(),/Select Start U/);
  assert.equal(await first.locator('option').count(),1);
  await rack(0);
  await page.locator('#duplicate-0-name').fill('Fictional Pending One');
  await page.locator('#duplicate-1-name').fill('Fictional Pending Two');
  await rack(1);
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await firstTrigger.getAttribute('aria-invalid'),'true');
  assert.match(await firstTrigger.getAttribute('aria-describedby'),/search-select-value-.*duplicate-0-rackUStart-error/);
  assert.ok(await firstTrigger.evaluate(el=>el===document.activeElement));
  const secondTrigger=page.locator('#duplicate-1-rackUStart + .caffoot-select-host button');
  assert.equal(await secondTrigger.getAttribute('aria-invalid'),'true');
  assert.match(await secondTrigger.getAttribute('aria-describedby'),/search-select-value-.*duplicate-1-rackUStart-error/);
  // Validation focuses the first row before its toggle event closes the second.
  await page.locator('[data-duplicate-details="1"]:not([open])').waitFor({state:'attached'});
  await open(1);await page.locator('#duplicate-1-mountType').selectOption('On A Desk');
  assert.equal(await firstTrigger.getAttribute('aria-invalid'),'true');
  assert.match(await firstTrigger.getAttribute('aria-describedby'),/search-select-value-.*duplicate-0-rackUStart-error/);
  await open(0);
  // Finish scrolling the review row before opening the fixed picker, which closes on scroll.
  await firstTrigger.evaluate(button=>{
    button.scrollIntoView({block:'nearest',behavior:'instant'});
    button.focus({preventScroll:true});
  });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await firstTrigger.click();
  await page.locator('.caffoot-search-popup:not([hidden])').getByRole('option',{name:/^U3–U3$/}).click();
  assert.equal(await first.inputValue(),'3');
  assert.equal(await firstTrigger.getAttribute('aria-invalid'),null);
  assert.match(await firstTrigger.getAttribute('aria-describedby'),/^search-select-value-\d+$/);
  await open(1);await page.locator('#duplicate-1-mountType').selectOption('Rack Mounted');
  await rack(1);
  assert.equal(await second.locator('option[value="3"]').count(),0,'The first pending copy occupies U3');
  await second.selectOption('4');
  await open(0);
  await page.locator('#duplicate-0-rackUHeight').fill('2');
  await page.locator('#duplicate-0-rackUHeight').press('Tab');
  assert.equal(await first.inputValue(),'');
  assert.equal(await second.inputValue(),'4');
  assert.match(await page.locator('[data-duplicate-row="0"] [data-duplicate-rack-guidance]').textContent(),/Choose another Start U/);
  const offset=await guidance.evaluate(message=>{
    const text=document.createRange();
    text.selectNodeContents(message);
    const bounds=text.getBoundingClientRect();
    const height=document.getElementById('duplicate-0-rackUHeight').getBoundingClientRect();
    return (bounds.top+bounds.bottom-height.top-height.bottom)/2;
  });
  assert.ok(Math.abs(offset)<=3,'Rack guidance should be centred beside the U Height control');
  assert.equal(await firstTrigger.getAttribute('aria-invalid'),'true');
  const addressRow=async index=>{
    await open(index);
    const direct=page.locator('[data-duplicate-network-row="'+index+'"] #device-address-editor');
    await direct.getByRole('button',{name:'Add IP Address',exact:true}).click();
    const row=direct.locator('[data-network-address]');
    await row.getByLabel('Managed Subnet').selectOption('net-0');
    return row;
  };
  const firstAddress=await addressRow(0);
  const choices=firstAddress.locator('[data-available-address]');
  const ip=await choices.locator('option').nth(1).getAttribute('value');
  assert.ok(ip && !['10.0.10.1','10.0.10.2'].includes(ip));
  await choices.selectOption(ip);
  const secondAddress=await addressRow(1);
  assert.equal(await secondAddress.locator('[data-available-address] option').evaluateAll((options,ip)=>
    options.some(option=>option.value===ip),ip),false);
  await secondAddress.getByLabel('IP Address',{exact:true}).fill('10.0.10.120');
  assert.equal(await secondAddress.locator('[data-available-address]').isDisabled(),true);
  const availableTrigger=secondAddress.locator('[data-available-address] + .caffoot-select-host button');
  await availableTrigger.waitFor();
  assert.equal(await availableTrigger.isDisabled(),true);
  await secondAddress.getByLabel('IP Address',{exact:true}).fill('');
  assert.equal(await availableTrigger.isEnabled(),true);
  await secondAddress.getByLabel('IP Address',{exact:true}).fill('10.0.10.120');
  assert.equal(await availableTrigger.isDisabled(),true);
  assert.equal(await secondAddress.getByLabel('IP Address',{exact:true}).inputValue(),'10.0.10.120');
  assert.equal(await page.evaluate(()=>deviceDuplicationDraft.rows[0]._network.networkInterfaces
    .flatMap(row=>row.addresses)[0].address),ip);
  const mount=page.locator('#duplicate-1-mountType');
  await mount.selectOption('On A Desk');
  await page.waitForFunction(()=>document.activeElement?.id==='duplicate-1-mountType');
  assert.equal(await page.locator('#duplicate-1-name').inputValue(),'Fictional Pending Two');
  await open(1);await mount.selectOption('Shelf Mounted');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal(await page.locator('#duplicate-1-rackShelfAccessoryId').getAttribute('aria-invalid'),'true');
  assert.equal(await firstTrigger.getAttribute('aria-invalid'),'true');
  await page.waitForFunction(()=>!document.querySelector('[data-duplicate-details="1"]').open&&document.activeElement?.matches('#duplicate-0-rackUStart + .caffoot-select-host button'));
  await open(1);await mount.selectOption('On A Desk');
  assert.equal(await page.locator('#duplicate-1-rackShelfAccessoryId-error').count(),0);
  assert.equal(await firstTrigger.getAttribute('aria-invalid'),'true');

  // Exercise real vertical rack placement with the existing side-rail dependency.
  await page.evaluate(()=>closeModal(true));
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const record={id:'duplicate-vertical-pdu',name:'Fictional Vertical PDU',type:'PDU',status:'Active',
    location:'Server Room',primaryIp:'',mountType:'Rack Mounted',rackId:'rack-1',pduMountingOrientation:'Vertical (0U)',
    face:'front',rackSide:'left',rackUStart:7,rackUHeight:3,rackUEnd:9,typeDetails:{pduType:'Metered'}};
  const result=await context.request.post(address+'/api/devices/create',{headers,data:{record}});
  assert.equal(result.status(),200,await result.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('duplicate-vertical-pdu');});
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.locator('#duplicate-0-name').fill('Fictional PDU Draft');
  await open(0);await page.locator('#duplicate-0-rackId').selectOption('rack-1');
  await page.locator('#duplicate-0-face').selectOption('front');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  const side=page.locator('#duplicate-0-rackSide'),start=page.locator('#duplicate-0-rackUStart');
  assert.equal(await side.getAttribute('aria-invalid'),'true');
  await side.selectOption('right');
  assert.equal(await side.getAttribute('aria-invalid'),null);
  const startTrigger=page.locator('#duplicate-0-rackUStart + .caffoot-select-host button');
  await startTrigger.waitFor();assert.equal(await startTrigger.getAttribute('aria-invalid'),'true');
  await start.selectOption('1');assert.equal(await startTrigger.getAttribute('aria-invalid'),null);
  assert.equal(await page.locator('#duplicate-0-name').inputValue(),'Fictional PDU Draft');
  assert.equal((await state(page)).devices.filter(row=>row.name==='Fictional PDU Draft').length,0);
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.match(await page.locator('#device-duplication-form').innerText(),/Rack B · Front · U1 · 3U · Right/);
  assert.equal((await state(page)).devices.filter(row=>row.name==='Fictional PDU Draft').length,0);

}
module.exports.checkPendingRackAndAddressChoices=checkPendingRackAndAddressChoices;

async function checkSimpleDuplicationAddresses({page}) {
  const before=await state(page);
  await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('visual-device-2');});
  await page.locator('summary[data-action="duplicate-device-from-details"]').click();
  await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
  await page.locator('#duplicate-count-count').fill('2');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  const names=['Fictional Address Copy A','Fictional Address Copy B'];
  for (const [index,name] of names.entries()) await page.locator('#duplicate-'+index+'-name').fill(name);
  const open=async index=>{
    const details=page.locator('[data-duplicate-details="'+index+'"]');
    if (!await details.evaluate(node=>node.open)) await details.locator('summary').click();
    const panel=details.locator('[data-duplicate-network-row]');
    await panel.waitFor();
    assert.equal(await page.locator('[data-duplicate-details][open]').count(),1);
    return panel;
  };
  const first=await open(0);
  const available=first.locator('[data-duplicate-available-ip]');
  const input=first.getByLabel('Primary IP',{exact:true});
  assert.ok(await available.isDisabled());
  await first.getByLabel('Subnet',{exact:true}).selectOption('net-0');
  const choices=locator=>locator.locator('option').evaluateAll(nodes=>nodes.map(node=>node.value).filter(Boolean));
  const candidates=await choices(available);
  assert.ok(candidates.length>0);
  for(const occupied of ['10.0.10.1','10.0.10.2','10.0.10.20']) assert.ok(!candidates.includes(occupied),occupied);
  const selected=candidates[0];
  assert.equal(await input.inputValue(),'');
  const trigger=first.getByRole('button',{name:'Available IPs',exact:true});
  await trigger.scrollIntoViewIfNeeded();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await trigger.press('Enter');
  const search=page.getByRole('searchbox',{name:'Search Available IPs'});
  await search.fill(selected);
  await search.press('Enter');
  assert.equal(await input.inputValue(),selected);
  assert.equal(await input.evaluate(node=>node===document.activeElement),true);
  assert.ok(await available.isDisabled());
  const second=await open(1);
  await second.getByLabel('Subnet',{exact:true}).selectOption('net-0');
  assert.ok(!(await choices(second.locator('[data-duplicate-available-ip]'))).includes(selected));
  await second.getByRole('button',{name:'Add IP Address',exact:true}).click();
  const address=second.locator('#device-address-editor [data-network-address]');
  await address.getByLabel('Managed Subnet').selectOption('net-0');
  const repeatable=address.locator('select[data-available-address]');
  const remaining=await choices(repeatable);
  assert.ok(remaining.length>0 && !remaining.includes(selected));
  assert.equal(await repeatable.evaluate(node=>node.inert),true);
  const repeatableTrigger=address.getByRole('button',{name:'Available IPs',exact:true});
  await repeatableTrigger.scrollIntoViewIfNeeded();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await repeatableTrigger.press('Enter');
  await search.fill(remaining[0]);
  await search.press('Enter');
  await open(0);
  assert.equal(await first.getByLabel('Subnet',{exact:true}).inputValue(),'net-0');
  await input.fill('');
  assert.ok(!(await choices(available)).includes(remaining[0]));
  await input.fill(selected);
  for (const [index,start] of [[0,'3'],[1,'5']]) {
    await open(index);
    await page.locator('#duplicate-'+index+'-rackId').selectOption('rack-0');
    await page.locator('#duplicate-'+index+'-face').selectOption('front');
    await page.locator('#duplicate-'+index+'-rackUStart').selectOption(start);
  }
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  assert.equal((await state(page)).devices.length,before.devices.length);
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await open(0);
  assert.equal(await input.inputValue(),selected);
  assert.equal(await first.getByLabel('Subnet',{exact:true}).inputValue(),'net-0');
  await page.getByRole('button',{name:'Review Devices',exact:true}).click();
  await page.getByRole('button',{name:'Create Devices',exact:true}).click();
  const saved=await persisted(page,s=>names.every(name=>s.devices.some(row=>row.name===name)),'Simple and repeatable copy addresses');
  for (const [index,ip] of [selected,remaining[0]].entries()) {
    const copy=saved.devices.find(row=>row.name===names[index]);
    assert.equal(copy.primaryIp,ip);
    assert.equal(saved.ipAllocations[ip].deviceId,copy.id);
  }
  assert.deepEqual(saved.devices.find(row=>row.id==='visual-device-2'),before.devices.find(row=>row.id==='visual-device-2'));
  console.log('Simple duplication address eligibility, cross-copy exclusions, manual input, reviewed save and source preservation passed.');
}
module.exports.checkSimpleDuplicationAddresses=checkSimpleDuplicationAddresses;

// A removed source remains distinct from a changed source or uncertain completion.
async function checkUnavailableDuplicationSource({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  for(const stage of ['preview','creation']){
    const id='unavailable-source-'+stage;
    const created=await context.request.post(address+'/api/devices/create',{headers,data:{record:{id,name:'Fictional Unavailable '+stage,type:'Switch',status:'Active',mountType:'On A Desk',location:'Office',primaryIp:'',typeDetails:{portCount:8}}}});
    assert.equal(created.status(),200,await created.text());
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(id=>{switchTab('devices');openDeviceDetailView(id);},id);
    await page.locator('summary[data-action="duplicate-device-from-details"]').click();
    if(stage==='creation'){
      await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
      await page.locator('#duplicate-count-count').waitFor();
      await page.getByRole('button',{name:'Review Devices',exact:true}).click();
      await page.locator('#duplicate-0-name').fill('Fictional Not Created');
      await page.getByRole('button',{name:'Review Devices',exact:true}).click();
    }
    const started=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:id,reservationVersion:1}});
    assert.equal(started.status(),200,await started.text());const grant=await started.json();
    const removed=await context.request.post(address+'/api/devices/delete',{headers,data:{deviceId:id,revision:grant.revision,reservationId:grant.reservationId}});
    assert.equal(removed.status(),200,await removed.text());
    const before=await state(page);
    if(stage==='preview'){
      await page.getByRole('button',{name:'Multiple Devices',exact:true}).click();
      const message=page.locator('[data-duplicate-entry-error]');
      await message.waitFor({state:'visible'});
      assert.equal(await message.innerText(),'The source Device is unavailable. Reload the inventory and select an available Device.');
      assert.equal(await page.getByRole('button',{name:'Reload Source',exact:true}).count(),0);
    }else{
      await page.getByRole('button',{name:'Create Devices',exact:true}).click();
      const reload=page.getByRole('button',{name:'Reload Source',exact:true});
      await reload.waitFor();assert.equal(await page.locator('#duplication-error').innerText(),'The source Device is unavailable. Your entries are retained. Choose Reload Source and review the new Devices again.');
      await reload.click();
      await page.getByText('The source Device is unavailable. Cancel if the source is no longer available.',{exact:true}).waitFor();
      assert.ok(await page.getByRole('button',{name:'Create Devices',exact:true}).isDisabled());
      assert.ok(await page.getByRole('button',{name:'Back',exact:true}).isDisabled());
      assert.ok(await reload.isEnabled());
      assert.equal(await page.evaluate(()=>deviceDuplicationDraft.rows[0].name),'Fictional Not Created');
    }
    assert.deepEqual(await state(page),before);
    await page.evaluate(()=>closeModal(true));
  }
  console.log('Real unavailable source preview, rejected creation and failed Reload Source retained distinct actionable feedback and no new Devices.');
}
module.exports.checkUnavailableDuplicationSource=checkUnavailableDuplicationSource;
