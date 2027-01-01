// Check persisted personal choices independently of ordinary temporary filters.
const assert=require('node:assert/strict');
const {run,state}=require('../fixtures/browser-session.cjs');
const {layoutSuite}=require('../fixtures/ui-layout.cjs');
async function checkInventoryViews({page,context,address,browser,credentials,mfaCode,python,tmp}){
  const enter=async()=>{await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();};
  await enter();
  const before=(await state(page)).devices;
  await page.locator('#device-type-filter').selectOption('Desktop');
  await page.getByRole('button',{name:'Save View',exact:true}).click();
  const layout=layoutSuite({name:{root:'.inventory-view-dialog',required:'#inventory-view-name',role:'Devices reader preference',source:'interface/application.js',cap:580},
    error:{root:'.inventory-view-dialog',required:'#inventory-view-form-error',role:'Devices reader preference',source:'interface/application.js',cap:580},
    manage:{root:'.inventory-view-dialog',required:'[data-view-rename]',role:'Devices reader preference',source:'interface/application.js',cap:580},
    toolbar:{root:'.device-toolbar',required:'#inventory-view-selector',role:'Devices reader personal filters',source:'interface/application.js',rules:()=>({'.inventory-view-readout':{readable:true}})}});
  await layout.measure(page,'name');await page.locator('#inventory-view-name').fill('all devices');
  await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#inventory-view-form-error').waitFor({state:'visible'});
  assert.match(await page.locator('#inventory-view-form-error').innerText(),/reserved/);await layout.measure(page,'error');
  await page.locator('#inventory-view-name').fill('Fictional Workstations With A Long Descriptive Personal View Name');
  await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  const identity=await page.locator('#inventory-view-selector').inputValue();assert.ok(identity);
  await page.waitForFunction(()=>document.activeElement===document.getElementById('inventory-view-selector'));
  assert.deepEqual(await page.evaluate(()=>getVisibleDevices().map(row=>row.id)),['visual-device-4']);
  await page.locator('#device-search').fill('No such record');
  assert.match(await page.locator('.inventory-view-readout').innerText(),/Modified/);
  assert.equal(await page.locator('#inventory-view-selector').getAttribute('aria-describedby'),'inventory-view-readout');
  await layout.measure(page,'toolbar');
  await page.getByRole('button',{name:'Update View',exact:true}).click();await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.locator('#device-search').fill('Reception');await page.getByRole('button',{name:'Save As New View',exact:true}).click();await page.locator('#inventory-view-name').fill('Second View');
  await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  const second=await page.locator('#inventory-view-selector').inputValue();assert.notEqual(second,identity);
  await page.locator('#inventory-view-selector').selectOption(identity);await page.waitForFunction(()=>deviceSearchTerm==='No such record');
  assert.equal(await page.evaluate(()=>getVisibleDevices().length),0);
  await page.locator('#device-search').fill('Temporary');await page.evaluate(()=>switchTab('dashboard'));await enter();
  assert.equal(await page.locator('#device-search').inputValue(),'No such record');
  // An explicit dashboard/context drill-down has priority over automatic restoration.
  await page.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='overview';renderContent();});
  await page.locator('[data-action="device-intelligence-drilldown"][data-kind="type"][data-value="Switch"]').click();await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await page.locator('#device-type-filter').inputValue(),'Switch');assert.match(await page.locator('.inventory-view-readout').innerText(),/Temporary Filters/);
  await page.locator('#device-sort').selectOption('name-desc');await page.getByRole('button',{name:'Clear All',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('inventory-view-selector')?.value==='');assert.equal(await page.locator('#device-sort').inputValue(),'name-desc');assert.equal(await page.locator('#device-type-filter').inputValue(),'');
  await page.locator('#inventory-view-selector').selectOption(second);await page.waitForFunction(()=>deviceSearchTerm==='Reception');
  await page.getByRole('button',{name:'Manage Views',exact:true}).click();await layout.measure(page,'manage');
  await page.locator('[data-view-rename="'+second+'"]').click();await page.locator('#inventory-view-name').fill('Renamed Personal View');await page.locator('#inventory-view-form button[type="submit"]').click();await page.getByRole('heading',{name:'Manage Views',exact:true}).waitFor();
  page.once('dialog',dialog=>dialog.accept());await page.locator('[data-view-delete="'+identity+'"]').click();await page.waitForFunction(id=>!inventoryViews.document.views.some(view=>view.id===id),identity);
  assert.equal(await page.locator('#inventory-view-selector').inputValue(),second);
  page.once('dialog',dialog=>dialog.accept());await page.locator('[data-view-delete="'+second+'"]').click();await page.waitForFunction(()=>inventoryViews.document.selectedViewId===null);
  assert.equal(await page.locator('#device-search').inputValue(),'');await page.getByRole('button',{name:'Done',exact:true}).click();
  // A second independent authenticated context restores server-side selection.
  await page.locator('#device-type-filter').selectOption('Switch');await page.getByRole('button',{name:'Save View',exact:true}).click();await page.locator('#inventory-view-name').fill('Across Contexts');await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  const other=await browser.newContext({ignoreHTTPSErrors:true});
  try{
    const login=await other.request.post(address+'/api/login',{headers:{Origin:address},data:{username:credentials.username,password:credentials.password,mfa_code:mfaCode(credentials.secret)}});assert.equal(login.status(),200,await login.text());
    const p=await other.newPage();await p.goto(address+'/inventory');await p.locator('#app[aria-busy="false"]').waitFor();await p.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await p.locator('#inventory-view-selector').waitFor();
    assert.equal(await p.locator('#device-type-filter').inputValue(),'Switch');assert.match(await p.locator('.inventory-view-readout').innerText(),/Across Contexts/);
  }finally{await other.close();}
  assert.deepEqual((await state(page)).devices,before);layout.finish();

  // An existing saved filter still uses its original key for a blank historical VM status.
  const key='Not recorded (historical VM status)';
  python(`import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
db.execute("UPDATE inventory_devices SET record_json=json_remove(record_json,'$.status') WHERE id='visual-device-1'")
db.commit()
`,[tmp+'/inventory.sqlite3']);
  const session=await(await context.request.get(address+'/api/session')).json();
  const viewDocument=await(await context.request.get(address+'/api/devices/views')).json();
  const filters={version:1,search:'',type:'',status:key,location:'',assignment:'',mounting:'',os:'',service:'',missing:'',hardware:null,sort:'name-asc'};
  const saved=await context.request.post(address+'/api/devices/views',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},
    data:{operation:'create',expectedRevision:viewDocument.revision,name:'Historical VM Status',filters}
  });
  assert.equal(saved.status(),200,await saved.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await enter();
  const selected=page.locator('#device-status-filter option:checked');
  assert.equal(await selected.getAttribute('value'),key);
  assert.equal(await selected.textContent(),'Not Recorded');
  assert.deepEqual(await page.evaluate(()=>getVisibleDevices().map(row=>row.id)),['visual-device-1']);
  assert.equal(await page.getByText('Not Recorded',{exact:true}).filter({visible:true}).count(),1);
  const savedAgain=await(await context.request.get(address+'/api/devices/views')).json();
  assert.equal(savedAgain.views.find(view=>view.name==='Historical VM Status').filters.status,key);
  assert.equal((await state(page)).devices.find(device=>device.id==='visual-device-1').status||'','');
  await page.evaluate(()=>openDeviceModal('visual-device-1'));
  assert.equal(await page.locator('#dev-status').inputValue(),'__keep_legacy_status__');
  assert.equal(await page.locator('#dev-status option:checked').textContent(),'Not Recorded');
  console.log('Personal save/update/save-as-new/rename/delete, temporary/restored/context/Clear All semantics, independent-context restoration and Compact Light/Dark 1440/390/320 checks passed.');
}
if(require.main===module)run(checkInventoryViews).then(()=>run(checkUnavailableAndConflicts)).then(()=>run(checkSelectionAndDeletionReconciliation)).then(()=>run(checkSelectedDeletionReconciliation)).then(()=>run(checkReadOnlyViews)).then(()=>run(checkRackLocations)).then(()=>run(checkAttentionView)).then(()=>run(checkRestorationRace)).then(()=>run(checkPendingOwnershipAndRedraw)).catch(error=>{console.error(error);process.exitCode=1});
module.exports={checkInventoryViews};

async function checkUnavailableAndConflicts({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const enter=async()=>{await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();};
  const saveName=async name=>{await page.getByRole('button',{name:'Save View',exact:true}).click();await page.locator('#inventory-view-name').fill(name);await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});};
  await enter();await page.locator('#device-more-filters summary').click();await page.locator('#device-mount-filter').selectOption('unracked');
  await saveName('Unracked Under Current Access');const identity=await page.locator('#inventory-view-selector').inputValue();
  assert.ok(await page.evaluate(()=>getVisibleDevices().length>0));
  let response=await context.request.post(address+'/api/settings/features',{headers,data:{feature:'racks',enabled:false,confirmDisable:true}});assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await enter();
  assert.equal(await page.locator('#inventory-view-selector').inputValue(),identity);assert.equal(await page.evaluate(()=>getVisibleDevices().length),0);
  assert.match(await page.locator('.inventory-view-warning').innerText(),/Unavailable: Placement/);
  const document=await(await context.request.get(address+'/api/devices/views')).json();assert.equal(document.views[0].filters.mounting,'unracked');
  // A failed selection keeps both the current filters and persisted selection.
  await page.route('**/api/devices/views',route=>route.request().method()==='POST'?route.fulfill({status:400,contentType:'application/json',body:'{"error":"Could not remember this selection."}'}):route.continue());
  await page.getByRole('button',{name:'Clear All',exact:true}).click();await page.getByText('Could not remember this selection.',{exact:false}).waitFor();
  assert.equal(await page.locator('#inventory-view-selector').inputValue(),identity);assert.equal(await page.evaluate(()=>deviceMountFilter),'unracked');
  await page.unroute('**/api/devices/views');await page.getByRole('button',{name:'Clear All',exact:true}).click();await page.waitForFunction(()=>document.getElementById('inventory-view-selector')?.value==='');
  await page.getByRole('button',{name:'Save View',exact:true}).click();await page.locator('#inventory-view-name').fill('Draft After Conflict');
  const old=await(await context.request.get(address+'/api/devices/views')).json();
  response=await context.request.post(address+'/api/devices/views',{headers,data:{operation:'create',expectedRevision:old.revision,name:'Other Context Write',filters:old.views[0].filters}});
  // The old mounting filter is unavailable; use the valid empty filter document instead.
  assert.equal(response.status(),400);
  const empty={...old.views[0].filters,mounting:''};
  response=await context.request.post(address+'/api/devices/views',{headers,data:{operation:'create',expectedRevision:old.revision,name:'Other Context Write',filters:empty}});assert.equal(response.status(),200,await response.text());
  await page.locator('#inventory-view-form button[type="submit"]').click();await page.getByRole('button',{name:'Reload Views',exact:true}).click();
  assert.equal(await page.locator('#inventory-view-name').inputValue(),'Draft After Conflict');
  await page.waitForFunction(()=>document.activeElement?.id==='inventory-view-name');
  await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.equal((await(await context.request.get(address+'/api/devices/views')).json()).views.length,3);
  // An uncertain create is reconciled by GET before another explicit action.
  await page.getByRole('button',{name:'Save View',exact:true}).click();await page.locator('#inventory-view-name').fill('Uncertain Personal View');let posts=0,gets=0;
  await page.route('**/api/devices/views',async route=>{if(route.request().method()==='POST'){posts++;const result=await route.fetch();assert.equal(result.status(),200);await route.abort('failed');}else{gets++;await route.continue();}});
  await page.locator('#inventory-view-form button[type="submit"]').click();await page.getByRole('button',{name:'Reload Views',exact:true}).click();
  assert.equal(posts,1);assert.ok(gets>=1);assert.equal(await page.locator('#inventory-view-name').inputValue(),'Uncertain Personal View');
  await page.unroute('**/api/devices/views');assert.equal((await(await context.request.get(address+'/api/devices/views')).json()).views.filter(view=>view.name==='Uncertain Personal View').length,1);
  await page.evaluate(()=>closeModal(true));
  console.log('Unavailable permission-dependent filters return no matches; failed selection preserves filters, stale writes require reload, and uncertain create performs GET without automatic repetition.');
}
module.exports.checkUnavailableAndConflicts=checkUnavailableAndConflicts;

async function setRackRoom(page,id,name){
  await page.evaluate(id=>openRackModal(id),id);
  await page.locator('#rack-location').selectOption(name?'__caffoot_create_location__':'');
  if(name)await page.locator('#rack-new-location').fill(name);
  await page.getByRole('button',{name:'Save Rack',exact:true}).click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
}

function roomOptions(page){
  return page.locator('#device-location-filter option').evaluateAll(rows=>rows.map(row=>row.value).filter(Boolean).sort());
}

async function checkRackLocations({page,context,address}){
  const enter=async tab=>{
    await page.evaluate(tab=>{activeDeviceDetailsTab=tab;deviceIntelligenceTab='overview';switchTab('devices');},tab);
    if(tab==='inventory')await page.locator('#inventory-view-selector').waitFor();
  };
  const closed=()=>page.locator('#modal-container').waitFor({state:'hidden'});
  const rows=async()=>{
    await page.locator('#inventory-view-selector').waitFor();
    return page.locator('button.device-name').evaluateAll(items=>items.map(item=>item.dataset.id).sort());
  };

  // No independent Device supplies the new filter choice and no saved view selects it.
  await enter('inventory');
  await setRackRoom(page,'rack-1','Studio');
  await page.evaluate(()=>openDeviceModal('visual-device-2'));
  await page.locator('#dev-rack-id').selectOption('rack-1');
  await page.locator('#dev-rack-u').selectOption('17');
  await page.locator('button[form="device-editor-form"][type="submit"]').click();
  await closed();
  const stored=(await state(page)).devices;
  assert.equal(stored.find(d=>d.id==='visual-device-2').rackId,'rack-1');
  assert.equal(stored.find(d=>d.id==='visual-device-2').location,'Server Room');
  assert.ok(!stored.some(d=>['Studio','Workshop'].includes(d.location)));
  await enter('inventory');
  assert.equal(await page.locator('#device-location-filter').inputValue(),'');
  assert.deepEqual(await roomOptions(page),['Office','Server Room','Studio','Unknown']);
  await page.locator('#device-location-filter').selectOption('Studio');
  assert.deepEqual(await rows(),['visual-device-2']);

  const checkLinks=async(room,ids)=>{
    const label=room==='Unknown'?'Not Recorded':room;
    const count=ids.length+' device'+(ids.length===1?'':'s');
    await enter('overview');
    const bar=page.locator('[data-action="device-intelligence-drilldown"][data-kind="location"][data-value="'+room+'"]');
    assert.equal(await bar.getAttribute('aria-label'),label+': '+count);
    await bar.click();
    assert.deepEqual(await rows(),ids);
    await enter('locations');
    const entry=page.locator('[data-catalog-row="location"]').filter({has:page.locator('[data-name="'+room+'"]')});
    assert.equal(await entry.getByText(count+' in inventory',{exact:true}).count(),1);
    await entry.getByRole('button',{name:'View Devices'}).click();
    assert.deepEqual(await rows(),ids);
  };
  await checkLinks('Studio',['visual-device-2']);
  await page.getByRole('button',{name:'Save View',exact:true}).click();
  await page.locator('#inventory-view-name').fill('Studio Equipment');
  await page.locator('#inventory-view-form button[type="submit"]').click();
  await closed();

  // Move an occupied rack without editing its Devices. The VM follows the host.
  await setRackRoom(page,'rack-0','Workshop');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await enter('inventory');
  assert.equal(await page.locator('#inventory-view-selector option:checked').innerText(),'Studio Equipment');
  assert.equal(await page.locator('#device-location-filter').inputValue(),'Studio');
  assert.deepEqual(await rows(),['visual-device-2']);
  assert.deepEqual(await roomOptions(page),['Office','Studio','Unknown','Workshop']);
  const occupants=['visual-device-0','visual-device-1','visual-device-3'];
  await checkLinks('Workshop',occupants);
  await page.getByRole('button',{name:'Clear All',exact:true}).click();
  await page.waitForFunction(()=>!deviceLocationFilter && !inventoryViews.document.selectedViewId);
  await page.locator('#device-sort').selectOption('location-asc');
  assert.deepEqual(await page.locator('button.device-name').evaluateAll(items=>items.map(item=>item.dataset.id)),
    ['visual-device-4','visual-device-2','visual-device-5',...occupants]);
  await page.locator('#device-search').fill('Workshop');
  await page.waitForFunction(()=>deviceSearchTerm==='Workshop');
  assert.deepEqual(await rows(),occupants);
  await page.locator('button.device-name[data-id="visual-device-1"]').click();
  assert.match(await page.locator('#device-details-panel-overview').innerText(),/Workshop/);
  await page.evaluate(()=>closeModal());
  await page.evaluate(()=>switchTab('dashboard'));
  await page.getByRole('tab',{name:'Activity & Alerts'}).click();
  await page.getByRole('button',{name:'Network Reports',exact:true}).click();
  const report=page.locator('#modal-container [data-dashboard-sections="Devices"]');
  for(const [name,count] of Object.entries({Office:1,Studio:1,Workshop:3,Unknown:1})){
    assert.equal(await report.getByText(name,{exact:true}).locator('+ strong').innerText(),String(count));
  }
  await page.evaluate(()=>closeModal());
  const download=page.waitForEvent('download');
  await page.locator('[data-action="export-selected-inventory-csv"][data-report="devices"]').click();
  const csv=require('node:fs').readFileSync(await (await download).path(),'utf8');
  for(const name of ['App-VM-01','Hypervisor-01','Storage-01']){
    assert.match(csv.split('\n').find(line=>line.includes(name)),/Workshop/);
  }
  assert.match(csv.split('\n').find(line=>line.includes('Core-Switch-01')),/Studio/);

  // The last rack leaves Server Room. Stored references still prevent deletion.
  await enter('locations');
  await setRackRoom(page,'rack-2','');
  await page.evaluate(()=>openManageLocationsModal());
  const managed=name=>page.locator('.catalog-manager-row').filter({has:page.getByText(name,{exact:true})});
  assert.match(await managed('Workshop').innerText(),/3 devices · 1 rack/);
  assert.match(await managed('Studio').innerText(),/1 device · 1 rack/);
  assert.match(await managed('Server Room').innerText(),/0 devices · 0 racks/);
  await managed('Server Room').getByRole('button',{name:'Delete Server Room'}).click();
  assert.match(await page.locator('#toast-message').innerText(),/in use and cannot be deleted/);
  await page.evaluate(()=>closeModal());

  await setRackRoom(page,'rack-0','');
  await page.evaluate(()=>openManageLocationsModal());
  assert.match(await managed('Unknown').innerText(),/4 devices/);
  await page.evaluate(()=>closeModal());
  await enter('overview');
  assert.match(await page.locator('.intelligence-metric').filter({hasText:'Locations Recorded'}).innerText(),/\b2\b/);
  // The retired Device belongs in Unknown, but has no documentation gap.
  await checkLinks('Unknown',[...occupants,'visual-device-5']);
  await page.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='quality';renderContent();});
  await page.locator('[data-kind="missing"][data-value="location"]').click();
  assert.deepEqual(await rows(),occupants);

  // A saved room remains selectable after its last occupant leaves.
  await setRackRoom(page,'rack-1','Gallery');
  await page.locator('#inventory-view-selector').selectOption({label:'Studio Equipment'});
  await page.waitForFunction(()=>deviceLocationFilter==='Studio');
  assert.deepEqual(await rows(),[]);
  assert.equal(await page.locator('.inventory-view-warning:visible').count(),0);
  await page.getByRole('button',{name:'Clear All',exact:true}).click();
  await page.waitForFunction(()=>!deviceLocationFilter);
  assert.deepEqual(await roomOptions(page),['Gallery','Office','Unknown']);
  assert.deepEqual((await state(page)).devices,stored);

  const session=await(await context.request.get(address+'/api/session')).json();
  const response=await context.request.post(address+'/api/settings/features',{
    headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{feature:'racks',enabled:false,confirmDisable:true}
  });
  assert.equal(response.status(),200,await response.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await enter('inventory');
  assert.deepEqual(await roomOptions(page),['Office','Server Room','Unknown']);
  await checkLinks('Server Room',['visual-device-0','visual-device-1','visual-device-2','visual-device-3']);
  console.log('Rack-only rooms, saved Location, current counts and links, guest, CSV, protected references, unknown and disabled access passed.');
}
module.exports.checkRackLocations=checkRackLocations;

async function checkReadOnlyViews({page,context,browser,address,credentials,mfaCode,python,tmp}){
  python(`import sqlite3,sys
from backend.permissions import create_user
c=sqlite3.connect(sys.argv[1]);c.execute('PRAGMA foreign_keys=ON')
owner=c.execute("SELECT id FROM accounts WHERE username='owner'").fetchone()[0]
actor=create_user(c,owner,'view-reader','Fictional-Reader-Password')
c.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(sys.argv[2],actor))
c.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",(actor,));c.commit()
`,[tmp+'/inventory.sqlite3',credentials.secret]);
  const other=await browser.newContext({ignoreHTTPSErrors:true});
  try{
    const r=await other.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'view-reader',password:'Fictional-Reader-Password',mfa_code:mfaCode(credentials.secret)}});assert.equal(r.status(),200,await r.text());
    const p=await other.newPage();await p.goto(address+'/inventory');await p.locator('#app[aria-busy="false"]').waitFor();await p.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await p.locator('#inventory-view-selector').waitFor();
    assert.equal(await p.locator('#inventory-view-selector option').count(),1);await p.getByRole('button',{name:'Save View',exact:true}).click();await p.locator('#inventory-view-name').fill('<Personal & Safe>');
    await p.locator('#inventory-view-form button[type="submit"]').click();await p.locator('#modal-container').waitFor({state:'hidden'});assert.match(await p.locator('.inventory-view-readout').innerText(),/<Personal & Safe>/);
    assert.equal((await(await context.request.get(address+'/api/devices/views')).json()).views.length,0);
    const session=await(await other.request.get(address+'/api/session')).json();
    const denied=await other.request.post(address+'/api/devices/views',{headers:{Origin:address},data:{operation:'select',expectedRevision:1,viewId:null}});assert.equal(denied.status(),403);
    const duplicate=await other.request.post(address+'/api/devices/views',{headers:{Origin:address,'X-CSRF-Token':session.csrf_token,'Content-Type':'application/json'},data:'{"operation":"select","expectedRevision":1,"expectedRevision":1,"viewId":null}'});assert.equal(duplicate.status(),400);

    // Shared catalogue names do not grant access to rack placements.
    await setRackRoom(page,'rack-0','Workshop');
    await p.reload();
    await p.locator('#app[aria-busy="false"]').waitFor();
    await p.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});
    await p.locator('#inventory-view-selector').waitFor();
    assert.deepEqual(await roomOptions(p),['Office','Server Room','Unknown']);
    await p.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='overview';renderContent();});
    assert.equal(await p.locator('[data-kind="location"][data-value="Workshop"]').count(),0);
    await p.getByRole('button',{name:'Server Room: 4 devices',exact:true}).click();
    await p.locator('#inventory-view-selector').waitFor();
    assert.equal(await p.locator('button.device-name').count(),4);
  }finally{await other.close();}
  console.log('Read-only personal saves, restricted rack access, separate-account isolation, escaped names, CSRF and duplicate-JSON rejection passed.');
}
module.exports.checkReadOnlyViews=checkReadOnlyViews;

async function checkAttentionView({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const record={id:'view-attention',name:'Fictional Needs Attention Switch',type:'Switch',status:'Active',location:'Unknown',mountType:'On A Desk',primaryIp:'',typeDetails:{}};
  let response=await context.request.post(address+'/api/devices/create',{headers,data:{record}});assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{switchTab('devices');activeDeviceDetailsTab='overview';deviceIntelligenceTab='quality';renderContent();});
  await page.locator('[data-kind="missing"][data-value="needs-attention"]').click();await page.locator('#inventory-view-selector').waitFor();
  const expected=Object.entries((await state(page)).deviceDocumentationReasons).filter(([,reasons])=>reasons.length).map(([id])=>id).sort();
  assert.deepEqual(await page.evaluate(()=>getVisibleDevices().map(device=>device.id).sort()),expected);
  await page.getByRole('button',{name:'Save View',exact:true}).click();await page.locator('#inventory-view-name').fill('Needs Attention');await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  response=await context.request.post(address+'/api/devices/edit/start',{headers,data:{deviceId:record.id,reservationVersion:1}});assert.equal(response.status(),200);const reservation=await response.json();
  response=await context.request.post(address+'/api/devices/edit/save',{headers,data:{deviceId:record.id,revision:reservation.revision,reservationId:reservation.reservationId,record:{...record,location:'Office',dhcpAssigned:true}}});assert.equal(response.status(),200,await response.text());
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await page.evaluate(()=>deviceMissingFilter),'needs-attention');assert.equal(await page.evaluate(()=>getVisibleDevices().length),0);
  assert.equal((await(await context.request.get(address+'/api/devices/views')).json()).views[0].filters.missing,'needs-attention');
  console.log('Saved Needs Attention uses the canonical reason map and retains its filter when corrections clear every matching Device.');
}
module.exports.checkAttentionView=checkAttentionView;

async function checkRestorationRace({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const filters={version:1,search:'',type:'Desktop',status:'',location:'',assignment:'',mounting:'',os:'',service:'',missing:'',hardware:null,sort:'name-asc'};
  const saved=await context.request.post(address+'/api/devices/views',{headers,data:{operation:'create',expectedRevision:0,name:'Saved Desktop',filters}});assert.equal(saved.status(),200,await saved.text());
  let release,seen,first=true;const gate=new Promise(resolve=>release=resolve),held=new Promise(resolve=>seen=resolve);
  await page.route('**/api/devices/views',async route=>{if(route.request().method()==='GET'&&first){first=false;seen();await gate;}await route.continue();});
  await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await held;
  await page.evaluate(()=>{activeDeviceDetailsTab='overview';deviceIntelligenceTab='overview';renderContent();});
  await page.locator('[data-action="device-intelligence-drilldown"][data-kind="type"][data-value="Switch"]').click();await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await page.locator('#device-type-filter').inputValue(),'Switch');
  const completed=page.waitForResponse(response=>response.url()===address+'/api/devices/views');release();await completed;
  assert.equal(await page.locator('#device-type-filter').inputValue(),'Switch');assert.match(await page.locator('.inventory-view-readout').innerText(),/Temporary Filters/);
  await page.unroute('**/api/devices/views');await page.evaluate(()=>switchTab('dashboard'));await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  assert.equal(await page.locator('#device-type-filter').inputValue(),'Desktop');
  console.log('A late ordinary-restoration response cannot overwrite a newer explicit drill-down; the next ordinary visit restores the saved selection.');
}
module.exports.checkRestorationRace=checkRestorationRace;


async function checkSelectionAndDeletionReconciliation({page,context,address}){
  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  const save=async name=>{await page.getByRole('button',{name:'Save View',exact:true}).click();await page.locator('#inventory-view-name').fill(name);await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});return page.locator('#inventory-view-selector').inputValue();};
  const first=await save('First Reconciliation View'),second=await save('Second Reconciliation View');
  for(const operation of ['select','delete'])for(const failure of ['conflict','lost']){
    // Each failure begins with a saved selection and an intentional temporary search.
    await page.locator('#inventory-view-selector').selectOption(second);await page.waitForFunction(()=>!inventoryViews.busy);
    await page.locator('#device-search').fill('Retained temporary search');
    const filters=await page.evaluate(()=>currentInventoryFilters());
    const before=await(await context.request.get(address+'/api/devices/views')).json();
    if(failure==='conflict'){
      const response=await context.request.post(address+'/api/devices/views',{headers,data:{operation:'rename',expectedRevision:before.revision,viewId:first,name:'Changed In Another Context'}});assert.equal(response.status(),200,await response.text());
    }
    let posts=0,gets=0;
    await page.route('**/api/devices/views',async route=>{
      if(route.request().method()==='POST'){
        posts++;const response=await route.fetch();assert.equal(response.status(),failure==='lost'?200:409);
        if(failure==='lost')await route.abort('failed');else await route.fulfill({response});
      }else{gets++;await route.continue();}
    });
    if(operation==='select'){
      await page.locator('#inventory-view-selector').selectOption(first);await page.getByRole('button',{name:'Reload Views',exact:true}).waitFor();
      assert.equal(await page.locator('#inventory-view-selector').isDisabled(),true);
      // The shared mutation boundary also rejects programmatic retries, including Clear All.
      await page.evaluate(()=>selectInventoryView(''));
    }else{
      await page.getByRole('button',{name:'Manage Views',exact:true}).click();
      page.once('dialog',dialog=>dialog.accept());await page.locator('[data-view-delete="'+first+'"]').click();
      await page.locator('#inventory-view-form [data-view-reload]').waitFor();
      assert.equal(await page.locator('[data-view-delete="'+first+'"]').isDisabled(),true);
      assert.equal(await page.locator('[data-view-rename="'+second+'"]').isDisabled(),true);
    }
    assert.equal(posts,1);assert.deepEqual(await page.evaluate(()=>currentInventoryFilters()),filters);
    // A failed GET cannot unlock mutations or discard the user's current filters.
    await page.unroute('**/api/devices/views');
    await page.route('**/api/devices/views',route=>route.request().method()==='GET'?route.fulfill({status:503,contentType:'application/json',body:'{"error":"Reload unavailable."}'}):route.continue());
    const reload=operation==='delete'?page.locator('#inventory-view-form [data-view-reload]'):page.locator('[data-personal-inventory-views] [data-view-reload]');
    await reload.click();await page.getByText('Reload unavailable.',{exact:false}).waitFor();
    assert.equal(await page.evaluate(()=>inventoryViews.requiresReload),true);
    await page.unroute('**/api/devices/views');
    await page.route('**/api/devices/views',async route=>{if(route.request().method()==='GET')gets++;else posts++;await route.continue();});
    await reload.click();await page.waitForFunction(()=>!inventoryViews.requiresReload);
    if(operation==='delete')await page.waitForFunction(()=>document.activeElement?.matches('#inventory-view-form [data-view-rename],#inventory-view-form [data-action="close-modal"]'));
    else await page.waitForFunction(()=>document.activeElement?.id==='inventory-view-selector'||document.activeElement?.matches('#inventory-view-selector + .caffoot-select-host button'));
    assert.ok(gets>=1);assert.equal(posts,1);assert.deepEqual(await page.evaluate(()=>currentInventoryFilters()),filters);
    const authoritative=await(await context.request.get(address+'/api/devices/views')).json();
    assert.equal(await page.evaluate(()=>inventoryViews.document.revision),authoritative.revision);
    if(operation==='delete'){
      assert.equal(await page.locator('[data-view-delete="'+first+'"]').count(),failure==='lost'?0:1);
      await page.getByRole('button',{name:'Done',exact:true}).click();
    }else{
      await page.locator('#inventory-view-selector').selectOption(second);await page.waitForFunction(()=>!inventoryViews.busy);assert.equal(posts,2);
    }
    await page.unroute('**/api/devices/views');
  }
  console.log('Conflicted/lost selection and deletion require successful authoritative reload; no automatic repeat, safe filters retained.');
}
module.exports.checkSelectionAndDeletionReconciliation=checkSelectionAndDeletionReconciliation;

async function checkSelectedDeletionReconciliation({page,context,address}){
  await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});await page.locator('#inventory-view-selector').waitFor();
  await page.locator('#device-type-filter').selectOption('Desktop');await page.getByRole('button',{name:'Save View',exact:true}).click();
  await page.locator('#inventory-view-name').fill('Fictional Selected Delete');await page.locator('#inventory-view-form button[type="submit"]').click();await page.locator('#modal-container').waitFor({state:'hidden'});
  const identity=await page.locator('#inventory-view-selector').inputValue();await page.locator('#device-search').fill('Retained temporary draft');
  const filters=await page.evaluate(()=>currentInventoryFilters());let posts=0;
  await page.route('**/api/devices/views',async route=>{if(route.request().method()==='POST'){posts++;const response=await route.fetch();assert.equal(response.status(),200);await route.abort('failed');}else await route.continue();});
  await page.getByRole('button',{name:'Manage Views',exact:true}).click();page.once('dialog',dialog=>dialog.accept());await page.locator('[data-view-delete="'+identity+'"]').click();await page.locator('#inventory-view-form [data-view-reload]').waitFor();
  assert.deepEqual(await page.evaluate(()=>currentInventoryFilters()),filters);assert.equal(await page.locator('[data-view-delete="'+identity+'"]').isDisabled(),true);
  await page.locator('#inventory-view-form [data-view-reload]').click();await page.waitForFunction(()=>!inventoryViews.requiresReload);
  assert.equal(posts,1);assert.equal(await page.locator('[data-view-delete]').count(),0);assert.equal(await page.locator('#inventory-view-selector').inputValue(),'');
  assert.deepEqual(await page.evaluate(()=>currentInventoryFilters()),filters);
  const document=await(await context.request.get(address+'/api/devices/views')).json();assert.equal(document.selectedViewId,null);assert.deepEqual(document.views,[]);
  await page.getByRole('button',{name:'Done',exact:true}).click();assert.match(await page.locator('.inventory-view-readout').innerText(),/Temporary Filters/);
  await page.unroute('**/api/devices/views');await page.getByRole('button',{name:'Clear All',exact:true}).click();await page.waitForFunction(()=>deviceSearchTerm==='');
  console.log('A committed-but-lost selected-view deletion reconciles to All Devices while preserving temporary filters until explicit Clear All.');
}
module.exports.checkSelectedDeletionReconciliation=checkSelectedDeletionReconciliation;

async function checkPendingOwnershipAndRedraw({page,context,address}){
  let initialReads=0,initialWrites=0;
  await page.route('**/api/devices/views',async route=>{
    if(route.request().method()==='POST'){initialWrites++;await route.continue();}
    else if(++initialReads<=2)await route.abort('failed');else await route.continue();
  });
  await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');});
  const initialRetry=page.locator('[data-inventory-view-retry]');
  await initialRetry.waitFor();await initialRetry.focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.activeElement?.matches('[data-inventory-view-retry]')&&!inventoryViews.loading);
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.activeElement?.id==='inventory-view-selector'&&!inventoryViews.loading);
  assert.equal(initialReads,3);assert.equal(initialWrites,0);
  await page.unroute('**/api/devices/views');
  const save=async name=>{
    await page.getByRole('button',{name:'Save View',exact:true}).click();
    await page.locator('#inventory-view-name').fill(name);
    await page.locator('#inventory-view-form button[type="submit"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    return (await(await context.request.get(address+'/api/devices/views')).json()).views.find(v=>v.name===name).id;
  };
  const first=await save('Fictional Pending Delete'),second=await save('Fictional Rename Retained');
  await page.getByRole('button',{name:'Manage Views',exact:true}).click();
  let release,seen;
  const hold=new Promise(r=>release=r),started=new Promise(r=>seen=r);
  await page.route('**/api/devices/views',async route=>{
    if(route.request().method()==='POST'&&route.request().postDataJSON().operation==='delete'){
      seen();await hold;
    }
    await route.continue();
  });
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-view-delete="'+first+'"]').click();await started;
  assert.ok(await page.locator('[data-view-rename="'+second+'"]').isDisabled());
  assert.ok(await page.getByRole('button',{name:'Done',exact:true}).isDisabled());
  release();
  await page.locator('[data-view-delete="'+first+'"]').waitFor({state:'detached'});
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await page.unroute('**/api/devices/views');

  await page.getByRole('button',{name:'Save View',exact:true}).click();
  await page.locator('#inventory-view-name').fill('Fictional Confirmed Redraw');
  let writes=0,failReload=false,delayReload=null;
  await page.route('**/api/devices/views',async route=>{
    if(route.request().method()==='POST'){
      writes++;
      const response=await route.fetch();assert.equal(response.status(),200);
      await page.evaluate(()=>{const render=renderContent;renderContent=function(...args){renderContent=render;throw Error('Controlled redraw failure');};});
      await route.fulfill({response});
    }else if(failReload){await route.abort('failed');}
    else if(delayReload){
      const pending=delayReload;delayReload=null;
      const response=await route.fetch();assert.equal(response.status(),200);
      pending.started();await pending.hold;
      if(pending.fail)await route.abort('failed');else await route.fulfill({response});
      pending.finished();
    }else await route.continue();
  });
  await page.locator('#inventory-view-form button[type="submit"]').click();
  await page.getByText('Your view change was saved. Reload Views to see the current list before applying another change.',{exact:false}).first().waitFor();
  assert.equal((await(await context.request.get(address+'/api/devices/views')).json()).views.filter(v=>v.name==='Fictional Confirmed Redraw').length,1);
  assert.equal(writes,1);
  failReload=true;
  const reload=page.locator('[data-personal-inventory-views] [data-view-reload]');
  await reload.click();await page.getByText('Could not load your saved views. Reload Views to try again.',{exact:false}).first().waitFor();
  await page.waitForFunction(()=>document.activeElement?.matches('[data-personal-inventory-views] [data-view-reload]'));
  assert.ok(await reload.evaluate(el=>el===document.activeElement));
  assert.equal(await page.evaluate(()=>inventoryViews.requiresReload),true);
  failReload=false;
  // Delay the first reply while a second request loads newer views.
  // Neither reply should clear the warning about the unconfirmed save.
  let releaseOlder,startedOlder,finishedOlder;
  delayReload={hold:new Promise(resolve=>releaseOlder=resolve),started:()=>startedOlder(),finished:()=>finishedOlder(),fail:false};
  const olderStarted=new Promise(resolve=>startedOlder=resolve),olderFinished=new Promise(resolve=>finishedOlder=resolve);
  const retryOwner=await reload.elementHandle();
  await page.evaluate(()=>{
    const read=loadInventoryViews;
    window.ownedOlderViewRead=new Promise(resolve=>{
      loadInventoryViews=async function(...args){loadInventoryViews=read;try{return await read(...args);}finally{resolve();}};
    });
  });
  await reload.click();await olderStarted;
  assert.ok(await retryOwner.isDisabled());
  const beforeNewerRead=await(await context.request.get(address+'/api/devices/views')).json();
  const recoverySession=await(await context.request.get(address+'/api/session')).json();
  const newerWrite=await context.request.post(address+'/api/devices/views',{headers:{Origin:address,'X-CSRF-Token':recoverySession.csrf_token},data:{operation:'rename',expectedRevision:beforeNewerRead.revision,viewId:beforeNewerRead.views[0].id,name:'Fictional Newer Recovery Revision'}});
  assert.equal(newerWrite.status(),200,await newerWrite.text());
  const newerDocument=await(await context.request.get(address+'/api/devices/views')).json();
  await page.evaluate(()=>loadInventoryViews());
  assert.deepEqual(await page.evaluate(()=>inventoryViews.document),newerDocument);
  const recoveryError=await page.evaluate(()=>inventoryViews.error);
  await page.locator('#device-search').focus();
  releaseOlder();await olderFinished;
  await page.evaluate(async()=>{
    await window.ownedOlderViewRead;delete window.ownedOlderViewRead;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  assert.ok(await retryOwner.evaluate(el=>el.isConnected));
  assert.equal(await page.evaluate(()=>inventoryViews.requiresReload),true);
  assert.equal(await page.evaluate(()=>inventoryViews.error),recoveryError);
  assert.deepEqual(await page.evaluate(()=>inventoryViews.document),newerDocument);
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'device-search');
  assert.equal(writes,1);
  assert.equal(await retryOwner.isEnabled(),true,'Discarded older read left its owned retry disabled');
  await reload.focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>!inventoryViews.requiresReload&&document.activeElement?.id==='inventory-view-selector');
  assert.equal(writes,1);
  const authoritative=await(await context.request.get(address+'/api/devices/views')).json();
  assert.deepEqual(await page.evaluate(()=>inventoryViews.document),authoritative);

  // A detached toolbar must not change the document, redraw or steal focus on a later visit.
  for(const fail of [false,true]){
    failReload=true;
    await page.evaluate(()=>switchTab('dashboard'));
    await page.evaluate(()=>switchTab('devices'));
    await reload.waitFor();await page.waitForFunction(()=>!inventoryViews.loading);
    failReload=false;
    let release,started,finished;
    const hold=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>started=resolve),done=new Promise(resolve=>finished=resolve);
    delayReload={hold,started,finished,fail};
    // Observe the actual old read settling, rather than guessing network timing.
    await page.evaluate(()=>{
      const read=loadInventoryViews;
      window.detachedViewRead=new Promise(resolve=>{
        loadInventoryViews=async function(...args){
          loadInventoryViews=read;
          try{return await read(...args);}finally{resolve();}
        };
      });
    });
    await reload.click();await seen;
    const oldRequest=await page.evaluate(()=>inventoryViews.entryRequest);
    await page.evaluate(()=>switchTab('dashboard'));
    await page.evaluate(()=>switchTab('devices'));
    await page.waitForFunction(old=>inventoryViews.entryRequest!==old&&!inventoryViews.loading&&!inventoryViews.error,oldRequest);
    await page.locator('#device-search').focus();
    const owner=await page.locator('[data-personal-inventory-views]').elementHandle();
    release();await done;
    // Let the intercepted response settle and any scheduled focus callback run.
    await page.evaluate(async()=>{
      await window.detachedViewRead;
      delete window.detachedViewRead;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    assert.ok(await owner.evaluate(el=>el.isConnected));
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'device-search');
    assert.equal(await page.evaluate(()=>inventoryViews.error),'');
    assert.deepEqual(await page.evaluate(()=>inventoryViews.document),authoritative);
    assert.equal(writes,1);
  }
  await page.unroute('**/api/devices/views');

  const session=await(await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const identity=authoritative.views[0].id;
  for(const operation of ['select','rename','update','create','delete']){
    // Keep one test account's writes real, intercept only the returning reply.
    for(const recoveryFocus of (operation==='select'?['','search','manage','new','selector']:[''])){
      const lost=!!recoveryFocus;
      let finish,start,posts=0;
      const held=new Promise(resolve=>finish=resolve),started=new Promise(resolve=>start=resolve);
      await page.route('**/api/devices/views',async route=>{
        if(route.request().method()!=='POST'){await route.continue();return;}
        posts++;const response=await route.fetch();assert.equal(response.status(),200);start();await held;
        if(lost)await route.abort('failed');else await route.fulfill({response});
      });
      if(operation==='select')await page.locator('#inventory-view-selector').selectOption(identity);
      else if(operation==='rename'||operation==='delete'){
        await page.getByRole('button',{name:'Manage Views',exact:true}).click();
        if(operation==='rename'){
          await page.locator('[data-view-rename="'+identity+'"]').click();
          await page.locator('#inventory-view-name').fill('Renamed Before Return');
          await page.locator('#inventory-view-form button[type="submit"]').click();
        }else{
          page.once('dialog',dialog=>dialog.accept());await page.locator('[data-view-delete="'+identity+'"]').click();
        }
      }else if(operation==='create'){
        await page.getByRole('button',{name:'Save View',exact:true}).click();
        await page.locator('#inventory-view-name').fill('Created Before Return');
        await page.locator('#inventory-view-form button[type="submit"]').click();
      }else{
        await page.locator('#device-search').fill('Updated Before Return');
        await page.getByRole('button',{name:'Update View',exact:true}).click();
        await page.locator('#inventory-view-form button[type="submit"]').click();
      }
      await started;
      // The original request committed; for one response establish an even newer revision.
      const committed=await(await context.request.get(address+'/api/devices/views')).json();
      if(operation==='select'&&!lost){
        const response=await context.request.post(address+'/api/devices/views',{headers,data:{operation:'rename',expectedRevision:committed.revision,viewId:identity,name:'Newer Authoritative Name'}});
        assert.equal(response.status(),200,await response.text());
      }
      await page.evaluate(()=>{
        const form=document.querySelector('#inventory-view-form');
        if(form){
          closeModal(true);
          if(!form.isConnected)throw Error('Pending form lost its dismissal guard');
          // Simulate teardown of an otherwise locked form to exercise the detached owner.
          delete form.dataset.saving;closeModal(true);
        }
        switchTab('dashboard');switchTab('devices');
      });
      await page.waitForFunction(()=>!inventoryViews.loading&&inventoryViews.visit);
      const latest=await(await context.request.get(address+'/api/devices/views')).json();
      assert.deepEqual(await page.evaluate(()=>inventoryViews.document),latest);
      await page.locator('#device-search').fill('New Visit Temporary Filters');
      const focusTarget={manage:'[data-view-manage]',new:'[data-view-new]',selector:'#inventory-view-selector'}[recoveryFocus]||'#device-search';
      const recoveryTarget=['new','selector'].includes(recoveryFocus)?'[data-view-reload]':focusTarget;
      await page.locator(focusTarget).focus();
      assert.ok(await page.locator(focusTarget).evaluate(el=>el===document.activeElement));
      finish();await page.waitForFunction(()=>!inventoryViews.busy);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.deepEqual(await page.evaluate(()=>inventoryViews.document),latest);
      assert.equal(await page.locator('#device-search').inputValue(),'New Visit Temporary Filters');
      assert.ok(await page.locator(recoveryTarget).evaluate(el=>el===document.activeElement&&!el.disabled),'Late recovery did not retain or replace the focused action: '+focusTarget);
      if(lost){
        await reload.waitFor();assert.equal(await page.evaluate(()=>inventoryViews.requiresReload),true);
        assert.ok(await reload.isEnabled());
        assert.ok(await page.locator('#inventory-view-selector').isDisabled());
        if(recoveryTarget==='[data-view-reload]')await page.keyboard.press('Enter');else await reload.click();
        await page.waitForFunction(()=>!inventoryViews.requiresReload);
        assert.deepEqual(await page.evaluate(()=>inventoryViews.document),latest);
      }else assert.equal(await page.evaluate(()=>inventoryViews.requiresReload),false);
      assert.equal(posts,1);await page.unroute('**/api/devices/views');
      // Reset the temporary context with an ordinary re-entry; no write.
      await page.evaluate(()=>{switchTab('dashboard');switchTab('devices');});
      await page.waitForFunction(()=>!inventoryViews.loading);
    }
  }
  // A rejected stale selection after the new visit has already loaded the newer revision needs no reload.
  const beforeConflict=await(await context.request.get(address+'/api/devices/views')).json();
  const remaining=beforeConflict.views[0].id;
  const renamed=await context.request.post(address+'/api/devices/views',{headers,data:{operation:'rename',expectedRevision:beforeConflict.revision,viewId:remaining,name:'Newer Conflict Name'}});
  assert.equal(renamed.status(),200,await renamed.text());
  let releaseConflict,startedConflict,conflictPosts=0;
  const heldConflict=new Promise(resolve=>releaseConflict=resolve),seenConflict=new Promise(resolve=>startedConflict=resolve);
  await page.route('**/api/devices/views',async route=>{
    if(route.request().method()!=='POST'){await route.continue();return;}
    conflictPosts++;const response=await route.fetch();assert.equal(response.status(),409);startedConflict();await heldConflict;await route.fulfill({response});
  });
  await page.locator('#inventory-view-selector').selectOption(remaining);await seenConflict;
  await page.evaluate(()=>{switchTab('dashboard');switchTab('devices');});await page.waitForFunction(()=>!inventoryViews.loading);
  const newConflictDocument=await(await context.request.get(address+'/api/devices/views')).json();
  await page.locator('#device-search').focus();releaseConflict();await page.waitForFunction(()=>!inventoryViews.busy);
  assert.deepEqual(await page.evaluate(()=>inventoryViews.document),newConflictDocument);
  assert.equal(await page.evaluate(()=>inventoryViews.requiresReload),false);
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'device-search');assert.equal(conflictPosts,1);
  await page.unroute('**/api/devices/views');

  // Navigation during the pre-write permission refresh cancels the detached action before any POST.
  let releaseRefresh,startedRefresh,refreshPosts=0;
  const heldRefresh=new Promise(resolve=>releaseRefresh=resolve),seenRefresh=new Promise(resolve=>startedRefresh=resolve);
  let delayRefresh=true;
  await page.route('**/api/inventory/state',async route=>{
    if(!delayRefresh){await route.continue();return;}
    delayRefresh=false;const response=await route.fetch();startedRefresh();await heldRefresh;await route.fulfill({response});
  });
  await page.route('**/api/devices/views',async route=>{if(route.request().method()==='POST')refreshPosts++;await route.continue();});
  await page.locator('#inventory-view-selector').selectOption('');
  await seenRefresh;
  await page.evaluate(()=>{switchTab('dashboard');switchTab('devices');});await page.waitForFunction(()=>!inventoryViews.loading);
  await page.locator('#device-search').focus();releaseRefresh();await page.waitForFunction(()=>!inventoryViews.busy);
  assert.equal(refreshPosts,0);
  assert.deepEqual(await page.evaluate(()=>inventoryViews.document),newConflictDocument);
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'device-search');
  await page.unroute('**/api/inventory/state');await page.unroute('**/api/devices/views');

  // A retry without a cached document may also finish after a new visit.
  let reads=0,retryWrites=0,releaseRetry,startedRetry;
  const heldRetry=new Promise(resolve=>releaseRetry=resolve),seenRetry=new Promise(resolve=>startedRetry=resolve);
  await page.route('**/api/devices/views',async route=>{
    if(route.request().method()==='POST'){retryWrites++;await route.continue();return;}
    if(++reads===1){await route.abort('failed');return;}
    if(reads===2){
      const response=await route.fetch();assert.equal(response.status(),200);startedRetry();await heldRetry;await route.fulfill({response});return;
    }
    await route.continue();
  });
  // Reset only the cached client document, not the saved server preferences.
  await page.evaluate(()=>{switchTab('dashboard');inventoryViews.document=null;switchTab('devices');});
  await initialRetry.waitFor();await initialRetry.focus();
  await page.evaluate(()=>{
    const read=loadInventoryViews;
    window.detachedInitialRead=new Promise(resolve=>{
      loadInventoryViews=async function(...args){loadInventoryViews=read;try{return await read(...args);}finally{resolve();}};
    });
  });
  await page.keyboard.press('Enter');await seenRetry;
  await page.evaluate(()=>{switchTab('dashboard');switchTab('devices');});
  await page.waitForFunction(()=>!inventoryViews.loading&&inventoryViews.document);
  await page.locator('#device-search').focus();releaseRetry();
  await page.evaluate(async()=>{await window.detachedInitialRead;delete window.detachedInitialRead;});
  await page.waitForFunction(()=>!inventoryViews.loading);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'device-search');
  assert.equal(reads,3);assert.equal(retryWrites,0);
  await page.unroute('**/api/devices/views');
  console.log('Pending deletion locks competing name actions; confirmed save survives injected redraw failure; failed, discarded and successful reloads preserve guard and focus with uninterrupted POST observation; late recovery retains Manage Views or moves blocked controls to Reload Views; detached successful and failed reloads leave the newer visit untouched.');
}
module.exports.checkPendingOwnershipAndRedraw=checkPendingOwnershipAndRedraw;
