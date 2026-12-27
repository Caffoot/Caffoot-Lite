// Review a real uploaded backup, cancel it, then explicitly approve replacement.
const assert = require('node:assert/strict');
const {run, state, persisted} = require('../fixtures/browser-session.cjs');

async function checkImportPreview({page}) {
  const {layoutSuite}=require('../fixtures/ui-layout.cjs');
  const action={count:1,title:true,reachable:true};
  const panel=(root,required,rules)=>({role:'administrator',root,required,
    source:'interface/screens/migration.html',rules:()=>rules});
  const review=(required,extra)=>panel('#modal-content',required,{
    'h2':{count:1,title:true},'[data-legacy-import-action="cancel"]':action,...extra
  });
  const mountReview=review('[data-legacy-import-access-point-mount]',{'[data-legacy-import-action="choices"]':action});
  const approval=review('#legacy-import-replacement-confirmation:not(:checked)',{'[data-legacy-import-action="confirm"]':action});
  const layout=layoutSuite({
    picker:{...panel('.card:has([data-action="choose-legacy-inventory-file"])','[data-action="choose-legacy-inventory-file"]:enabled',
      {'[data-action="choose-legacy-inventory-file"]':action}),source:'interface/screens/settings.html'},
    mounting:mountReview,missing:mountReview,corrected:approval,unconfirmed:approval,
    rejected:review('#legacy-import-replacement-confirmation:focus[aria-invalid="true"]',{
      '#legacy-import-error-0':{count:1,contrast:true},'[data-legacy-import-action="confirm"]':action
    })
  });
  await page.evaluate(()=>switchTab('settings'));
  await page.locator('[role="tab"][data-action="select-settings-tab"][data-tab="data"]').click();
  await layout.measure(page,'picker');
  const before = await state(page);
  const backup = {devices: [{id: 'imported', name: 'Imported Printer', type: 'Printer', mountType: 'Desktop', location: 'Office', primaryIp: ''}],
    subnets: [], vlans: [], racks: [], rackAccessories: [], ipAllocations: {},
    caffootBackup: {format: 'caffoot-inventory', schemaVersion: 1, app: 'Caffoot Lite', appVersion: '1.3.3', exportedAt: '2026-12-03T10:00:00Z'}};
  // A legacy Access Point must receive an explicit supported mounting choice before approval.
  const conflicting = {...backup,
    racks: [{id: 'legacy-rack', name: 'Fictional Legacy Rack', heightU: 42, widthMm: 600, depthMm: 800}],
    devices: [{...backup.devices[0], id: 'access-point', name: 'Imported Access Point', type: 'Access Point',
      mountType: 'Rack Mounted', rackId: 'legacy-rack', rackUStart: 2, rackUEnd: 2, rackUHeight: 1}]};
  async function upload(value, name) {
    const response = page.waitForResponse(r => r.url().endsWith('/api/import/preview') && r.request().method() === 'POST');
    await page.locator('#import-file').setInputFiles({name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value))});
    const result = await response;
    assert.equal(result.status(), 200, await result.text());
  }
  // Hold actual preview results so either selection order is deterministic.
  const choose=async(value,name)=>page.locator('#import-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
  const blocked=page.waitForResponse(r=>r.url().endsWith('/api/import/preview'));
  await choose({...backup,deviceTypes:['IP Phone'],deviceTypeGraphics:{'IP CAMERA':'old'}},'legacy-types.json');
  const refusal=await blocked;
  assert.equal(refusal.status(),400);
  assert.equal((await refusal.json()).code,'legacy_type_conflict');
  const warning=page.locator('#modal-content [role="alert"]');
  await warning.waitFor();
  assert.match(await warning.innerText(),/IP Camera and IP Phone/);
  assert.match(await warning.innerText(),/Keep the original export/);
  assert.equal(await page.locator('#legacy-import-replacement-confirmation').count(),0);
  await warning.getByRole('button',{name:'Close'}).press('Enter');
  await page.locator('#modal-container').waitFor({state:'hidden'});
  assert.deepEqual(await state(page),before);
  const two={...backup,devices:[...backup.devices,{...backup.devices[0],id:'second-printer',name:'Second Printer'}]};
  const row=page.locator('#modal-content tr').filter({has:page.locator('th',{hasText:/^Devices$/})});
  const pending=()=>{
    let release,seen;
    return {hold:new Promise(resolve=>release=resolve),started:new Promise(resolve=>seen=resolve),release,seen};
  };
  // Set up both waits before the test tries to release either reply.
  for(const olderFirst of [true,false]){
    const old=pending(),latest=pending(),cancelled=[];
    let previews=0;
    await page.route('**/api/import/*',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/cancel')){cancelled.push(route.request().postDataJSON().draftId);await route.continue();return;}
      if(!path.endsWith('/preview')){throw Error('Unexpected import action '+path);}
      const gate=++previews===1?old:latest;
      const response=await route.fetch();assert.equal(response.status(),200);
      gate.id=(await response.json()).draftId;gate.seen();await gate.hold;await route.fulfill({response});
    });
    await choose(backup,'first.json');await old.started;
    await choose(two,'second.json');await latest.started;
    if(olderFirst){const cancelledResponse=page.waitForResponse(r=>r.url().endsWith('/api/import/cancel'));old.release();await cancelledResponse;latest.release();}
    else{latest.release();await row.waitFor();old.release();}
    await page.waitForFunction(()=>document.querySelector('#legacy-import-replacement-confirmation')&&!document.querySelector('#legacy-import-replacement-confirmation').checked);
    await page.waitForFunction(()=>[...document.querySelectorAll('#modal-content tr')].some(r=>r.querySelector('th')?.textContent==='Devices'&&r.lastElementChild.textContent.trim()==='2'));
    if(!olderFirst)for(let attempt=0;!cancelled.length&&attempt<60;attempt++)await page.waitForTimeout(50);
    assert.deepEqual(cancelled,[old.id]);
    assert.equal((await row.locator('td').last().textContent()).trim(),'2');
    await page.locator('[data-legacy-import-action="cancel"]').click();
    await page.locator('#modal-container').waitFor({state:'hidden'});
    for(let attempt=0;cancelled.length<2&&attempt<60;attempt++)await page.waitForTimeout(50);
    assert.deepEqual(cancelled,[old.id,latest.id]);
    assert.deepEqual(await state(page),before);
    await page.unroute('**/api/import/*');
  }
  // An older rejected file must not display its error over the newer valid review.
  const rejected=pending();let rejectedReads=0;
  await page.route('**/api/import/preview',async route=>{
    const response=await route.fetch();
    if(++rejectedReads===1){assert.ok(response.status()>=400);rejected.seen();await rejected.hold;}
    else assert.equal(response.status(),200);
    await route.fulfill({response});
  });
  await choose({},'rejected.json');await rejected.started;
  await choose(two,'newer-valid.json');await row.waitFor();
  const result=page.waitForResponse(r=>r.url().endsWith('/api/import/preview')&&r.status()>=400);
  rejected.release();await result;
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal((await row.locator('td').last().textContent()).trim(),'2');
  assert.equal(await page.locator('#legacy-import-replacement-confirmation').isChecked(),false);
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await page.unroute('**/api/import/preview');
  for(const departure of ['invalid','device','choices']){
    const delayed=pending();let previews=0,confirmations=0;
    const cancelled=[];
    await page.route('**/api/import/*',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/confirm'))confirmations++;
      if(path.endsWith('/cancel'))cancelled.push(route.request().postDataJSON().draftId);
      const response=await route.fetch();
      if(path.endsWith('/preview')){previews++;delayed.id=(await response.json()).draftId;}
      if((departure==='choices'&&path.endsWith('/access-point-choices'))||(departure!=='choices'&&path.endsWith('/preview'))){
        delayed.seen();await delayed.hold;
      }
      await route.fulfill({response});
    });
    if(departure==='choices'){
      await choose(conflicting,'choices.json');
      await page.locator('[data-legacy-import-access-point-mount]').selectOption('On A Desk');
      await page.locator('[data-legacy-import-action="choices"]').click();await delayed.started;
      await page.locator('[data-legacy-import-action="cancel"]').click();
    }else{await choose(backup,'pending.json');await delayed.started;}
    if(departure==='invalid'){
      await page.locator('#import-file').setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.alloc(0)});
      await page.getByText('This inventory export is empty.',{exact:false}).waitFor();
    }else{
      await page.evaluate(()=>{activeDeviceDetailsTab='inventory';switchTab('devices');openDeviceModal();});
      await page.locator('#dev-name').fill('Fictional Unrelated Draft');
      await page.locator('#dev-name').focus();
    }
    const settled=page.waitForResponse(r=>r.url().endsWith(departure==='choices'?'/api/import/access-point-choices':'/api/import/cancel'));delayed.release();await settled;
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(confirmations,0);assert.equal(previews,1);
    assert.ok(cancelled.includes(delayed.id));
    assert.equal(await page.locator('#legacy-import-replacement-confirmation').isVisible(),false);
    if(departure!=='invalid'){
      assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Unrelated Draft');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
      await page.evaluate(()=>closeModal(true));
      await page.evaluate(()=>switchTab('settings'));
      await page.locator('[role="tab"][data-action="select-settings-tab"][data-tab="data"]').click();
    }
    assert.deepEqual(await state(page),before);
    await page.unroute('**/api/import/*');
  }
  await page.route('**/api/import/preview',route=>route.abort('failed'));
  await page.locator('#import-file').setInputFiles({name:'fictional-unread-preview.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.getByText('Unable to review the import. Check the selected file and try again.',{exact:true}).waitFor();
  assert.deepEqual(await state(page),before);
  await page.unroute('**/api/import/preview');
  await page.waitForFunction(()=>document.getElementById('toast').classList.contains('opacity-0'));
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('toast')).opacity==='0');
  await upload(conflicting, 'mount-review.json');
  const mount = page.locator('[data-legacy-import-access-point-mount]');
  await mount.waitFor();
  await layout.measure(page,'mounting');
  await page.locator('[data-legacy-import-action="choices"]').click();
  assert.ok(await mount.isVisible());
  assert.equal(await mount.getAttribute('aria-describedby'),'legacy-import-error-0');
  assert.ok(await mount.evaluate(el=>el===document.activeElement && el.getAttribute('aria-invalid')==='true'));
  await layout.measure(page,'missing');
  assert.deepEqual(await state(page), before);
  assert.deepEqual(await mount.locator('option').evaluateAll(options=>options.filter(option=>option.value).map(option=>option.textContent)),
    ['Ceiling Mounted','Wall Mounted','Pole Mounted','On A Desk','On A Shelf','Unknown']);
  await mount.selectOption('On A Desk');
  assert.equal(await page.locator('#legacy-import-error-0').count(),0);
  assert.equal(await mount.getAttribute('aria-invalid'),null);
  await page.locator('[data-legacy-import-action="choices"]').click();
  await page.locator('#legacy-import-replacement-confirmation').waitFor();
  await layout.measure(page,'corrected');
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(await state(page), before);
  // Both distinct approvals must be shown, with the first displayed control focused.
  const legacyDesktop={...backup,racks:conflicting.racks,devices:[{...conflicting.devices[0],id:'legacy-desktop',name:'Fictional Desktop',type:'Desktop'}]};
  await upload(legacyDesktop,'legacy-computer-mounting.json');
  const mounting=page.locator('#legacy-import-mounting-confirmation'),replacement=page.locator('#legacy-import-replacement-confirmation');
  await mounting.waitFor();let confirmationPosts=0;
  const countConfirmation=request=>{if(request.url().endsWith('/api/import/confirm')&&request.method()==='POST')confirmationPosts++;};
  page.on('request',countConfirmation);
  await page.locator('[data-legacy-import-action="confirm"]').click();
  for(const field of [mounting,replacement]){
    assert.equal(await field.getAttribute('aria-invalid'),'true');
    const hint=await field.getAttribute('aria-describedby');assert.ok(hint);
    assert.ok(await page.locator('#'+hint).isVisible());
  }
  assert.ok(await mounting.evaluate(field=>field===document.activeElement));
  await mounting.check();
  assert.equal(await mounting.getAttribute('aria-invalid'),null);
  assert.equal(await replacement.getAttribute('aria-invalid'),'true');
  await page.locator('[data-legacy-import-action="confirm"]').click();
  assert.ok(await replacement.evaluate(field=>field===document.activeElement));
  assert.equal(confirmationPosts,0);assert.deepEqual(await state(page),before);
  page.off('request',countConfirmation);
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state:'hidden'});
  await upload(backup, 'fictional-backup.json');
  await page.locator('#legacy-import-replacement-confirmation').waitFor();
  await layout.measure(page,'unconfirmed');
  assert.deepEqual(await state(page), before);
  await page.locator('[data-legacy-import-action="confirm"]').click();
  await layout.measure(page,'rejected');
  assert.deepEqual(await state(page), before);
  await page.locator('[data-legacy-import-action="cancel"]').click();
  await page.locator('#modal-container').waitFor({state: 'hidden'});
  assert.deepEqual(await state(page), before);
  layout.finish();
  return {upload,backup};
}

// Only the existing persistence test approves replacement, on its disposable database.
async function checkImport(session) {
  const {page}=session;
  const {upload,backup}=await checkImportPreview(session);
  await upload(backup, 'fictional-backup.json');
  await page.locator('#legacy-import-replacement-confirmation').check();
  await page.locator('[data-legacy-import-action="confirm"]').click();
  await persisted(page, inventory => inventory.devices.length === 1 && inventory.devices[0].name === 'Imported Printer', 'Approved import');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await state(page)).devices[0].id, 'imported');
}

module.exports.checkImportPreview=checkImportPreview;
if (require.main === module) run(checkImport).catch(error => {console.error(error); process.exitCode = 1;});
