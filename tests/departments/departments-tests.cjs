// Check Department forms and the browser's separate, permission-aware detail panels.
const assert = require('node:assert/strict');
const {observePendingValidation, run} = require('../fixtures/browser-session.cjs');

const {layoutSuite, checkValidationAppearance, checkControlAppearance, checkNativeSelectCaption} = require('../fixtures/ui-layout.cjs');

function departmentLayout(title, archive, deletion, error = false) {
  return {
    root: '.staff-department-modal [role="dialog"]', required: '#staff-department-form',
    source: 'interface/staff-directory.js openDepartmentDialog', role: 'administrator',
    cap: 580, gutter: 10,
    rules: width => ({
      '#staff-department-dialog-title': {text:title, css:{fontSize:'19px', fontWeight:'700'}, contrast:true},
      '#staff-department-name': {count:1, size:{height:42}, css:{borderTopWidth:'1px'}},
      '#staff-field-error[role="alert"]': {count:Number(error), contrast:true},
      '[data-staff-action="department-delete"]': {count:Number(deletion), text:'Delete Department'},
      '[data-staff-action="department-toggle"]': {count:Number(archive), text:'Archive'},
      '.modal-actions [data-staff-action="department-close"]': {count:1, text:'Cancel'},
      '.modal-actions [type="submit"]': {count:1, text:'Save Department'},
      '.modal-actions :is([type="submit"],[data-staff-action="department-close"])':
        {count:2, readable:true, min:{height:width<=700?44:40}}
    })
  };
}

async function dismissConfirmation(page, action, expected) {
  const pending = page.waitForEvent('dialog');
  const click = page.locator('[data-staff-action="department-'+action+'"]').click();
  const dialog = await pending;
  await dialog.dismiss();
  await click;
  assert.equal(dialog.type(),'confirm');
  assert.equal(dialog.message(),expected);
  assert.ok(await page.locator('#staff-department-form').isVisible());
}

// Prepare only the Department journey's fictional people and equipment.
async function prepareStaffEquipment(session) {
 const {context,address}=session;
 const current=await(await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':current.csrf_token};
 const save=async(route,data)=>{const r=await context.request.post(address+route,{headers,data});assert.equal(r.status(),200,await r.text());return r.json();};
 const department=(await save('/api/departments',{name:'Fictional Operations'})).department;
 const person=(await save('/api/staff-members',{firstName:'Morgan',lastName:'Reed',email:'morgan@example.test',departmentId:department.id,login:{username:'morgan.reed',password:'Fictional-Password-2026!'}})).staffMember;
 const deviceId='correction-printer';await save('/api/devices/create',{record:{id:deviceId,name:'Fictional Shared Printer',type:'Printer',status:'Active',primaryIp:'',typeDetails:{},mountType:'Unknown'}});
 await save('/api/devices/create',{record:{id:'correction-laptop',name:'Fictional Personal Laptop',type:'Laptop',status:'Active',primaryIp:'',typeDetails:{},mountType:'Not Applicable'}});
 await save('/api/equipment/assignments',{recipientKind:'staff',recipientId:person.id,devices:[{id:'correction-laptop',revision:0}]});

Object.assign(session,{department,person,deviceId});
}

async function checkDepartments({page, context, address, department, deviceId}) {
  const session = await (await context.request.get(address + '/api/session')).json();
  const enabled = await context.request.post(address + '/api/settings/features', {
    headers: {Origin: address, 'X-CSRF-Token': session.csrf_token}, data: {feature: 'it_assets', enabled: true}});
  assert.equal(enabled.status(), 200, await enabled.text());
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  // Associated Equipment's delayed read must not open over an unrelated Device editor.
  for(const fail of [false,true]){
    await page.evaluate(()=>{switchTab('devices');openDeviceDetailView('correction-laptop');selectDeviceDetailsTab('associated');});
    const addEquipment=page.locator('[data-equipment-action="add-associated"]');
    await addEquipment.waitFor();
    let release,started,done;const held=new Promise(r=>release=r),seen=new Promise(r=>started=r),finished=new Promise(r=>done=r);
    const route='**/api/equipment/associations?deviceId=correction-laptop';
    await page.route(route,async request=>{
      const response=await request.fetch();assert.equal(response.status(),200);assert.equal((await response.json()).canAdd,true);
      started();await held;if(fail)await request.abort('failed');else await request.fulfill({response});done();
    });
    await addEquipment.click();await seen;await page.keyboard.press('Escape');
    await page.locator('#modal-container').waitFor({state:'hidden'});
    await page.evaluate(()=>openDeviceModal());await page.locator('#dev-name').fill('Fictional Unrelated Equipment Draft');await page.locator('#dev-name').focus();
    release();await finished;await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await page.locator('#dev-name').inputValue(),'Fictional Unrelated Equipment Draft');assert.equal(await page.evaluate(()=>document.activeElement.id),'dev-name');
    await page.evaluate(()=>closeModal(true));await page.unroute(route);
  }
  await page.evaluate(() => switchTab('departments'));
  const assignment={root:'.equipment-dialog',required:'#equipment-assignment-form',
    role:'administrator',source:'interface/equipment.js',rules:()=>({
      'h2':{title:true,contrast:true},'[data-department-choice]:checked':{count:1},
      '[type="submit"]':{count:1,title:true,reachable:true}
    })};
  const layout = layoutSuite({
    assign:assignment,reassign:assignment,
    'department-add':departmentLayout('Add Department',false,false),
    'department-unused':departmentLayout('Manage Department',true,true),
    'department-invalid':departmentLayout('Manage Department',true,true,true),
    'department-linked':departmentLayout('Manage Department',true,false),
    'department-history':departmentLayout('Manage Department',true,false)
  });
  const add = page.locator('[data-staff-action="department-add"]');
  await page.getByText('1 Department',{exact:true}).waitFor();
  await add.click();
  assert.ok(await page.locator('#staff-department-name').evaluate(el=>el===document.activeElement));
  await layout.measure(page,'department-add');
  await page.locator('#staff-department-form [data-staff-action="department-close"]').click();
  assert.ok(await add.evaluate(el=>el===document.activeElement));
  await add.click();
  await page.locator('#staff-department-name').fill(department.name.toLowerCase());
  await page.getByRole('button',{name:'Save Department',exact:true}).click();
  await page.getByText('Department Name already exists. Enter a different name.',{exact:true}).waitFor();
  await page.locator('#staff-department-name:focus[aria-invalid="true"][aria-describedby="staff-field-error"]').waitFor();
  assert.equal(await page.locator('#staff-department-feedback').innerText(),'');
  await checkValidationAppearance(page,page.locator('#staff-department-name'),page.locator('#staff-field-error'),
    {light:'rgb(165, 38, 38)',name:'department-duplicate-name'});
  await page.locator('#staff-department-name').fill('Fictional Facilities');
  assert.ok(await page.locator('#staff-field-error').isVisible());
  await observePendingValidation(page,address+'/api/departments',
    ()=>page.getByRole('button',{name:'Save Department',exact:true}).click(),page.locator('#staff-field-error'));
  await page.getByText('2 Departments',{exact:true}).waitFor();
  await page.locator('[data-staff-action="department-add"]:focus').waitFor();
  const departmentList=(await (await context.request.get(address+'/api/departments')).json()).departments;
  const other=departmentList.find(item=>item.name==='Fictional Facilities');
  // An unused Department still offers deletion in its management dialogue.
  await page.locator('[data-staff-action="department-edit"][data-id="' + other.id + '"]').click();
  await page.getByRole('dialog', {name: 'Manage Department', exact: true}).waitFor();
  const departmentName=page.locator('#staff-department-name');
  const departmentEditor=page.getByRole('dialog',{name:'Manage Department',exact:true});
  assert.ok((await departmentEditor.boundingBox()).width<=580);
  await layout.measure(page,'department-unused');
  await dismissConfirmation(page,'delete','Permanently delete the unused Department '+other.name+'? This cannot be undone.');
  await departmentName.clear();
  await page.getByRole('button',{name:'Save Department',exact:true}).click();
  await departmentEditor.locator('#staff-field-error').waitFor();
  assert.equal(await departmentName.getAttribute('aria-invalid'),'true');
  assert.ok(await departmentName.evaluate(field=>field===document.activeElement));
  assert.equal(await page.locator('#toast[data-notification-type="error"]:not(.opacity-0)').count(),0);
  await layout.measure(page,'department-invalid');
  assert.match(await departmentName.getAttribute('aria-describedby'),/\bstaff-field-error\b/);
  await departmentName.fill(other.name);
  assert.equal(await departmentEditor.locator('#staff-field-error').count(),0);
  assert.equal(await page.locator('[data-staff-action="department-delete"]').count(), 1);
  await page.keyboard.press('Escape');
  await page.locator(`[data-staff-action="department-details"][data-id="${department.id}"]`).click();
  await page.getByRole('tab', {name: 'Overview', exact: true}).waitFor();
  assert.equal(await page.getByText('Independent Department',{exact:true}).count(),0);
  assert.equal(await page.getByText('Independent Section Rights',{exact:true}).count(),0);
  await page.getByText('Department membership does not grant section permissions. It can change access to shared equipment and related tickets.',{exact:true}).waitFor();
  await page.getByRole('tab', {name: 'Staff Members', exact: true}).click();
  assert.match(await page.locator('#department-panel-staff').innerText(), /Morgan Reed/);
  const heading = page.locator("#department-panel-staff .section-heading");
  await heading.waitFor({state:'visible'});
  assert.deepEqual(await heading.evaluate(el => [getComputedStyle(el.querySelector('h2')).fontSize, getComputedStyle(el.querySelector('p')).fontSize, getComputedStyle(el).gap, getComputedStyle(el).marginBottom]), ['18px', '13px', '12px', '15px']);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab', {name: 'Equipment', exact: true}).getAttribute('aria-selected'), 'true');
  // A person's own laptop is not equipment shared with their Department.
  assert.ok(!(await page.locator('#department-panel-equipment').innerText()).includes('Fictional Personal Laptop'));
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('tab', {name: 'History', exact: true}).getAttribute('aria-selected'), 'true');
  await page.getByRole('button', {name: 'Manage Department', exact: true}).click();
  await page.getByRole('dialog', {name: 'Manage Department', exact: true}).waitFor();
  assert.equal(await page.locator('[data-staff-action="department-delete"]').count(), 0);
  await layout.measure(page,'department-linked');
  await dismissConfirmation(page,'toggle','Archive '+department.name+'? Existing associations will be preserved.');
  await page.getByLabel('Department Name *', {exact: true}).fill('Unsaved name');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.equal(await page.getByLabel('Department Name *', {exact: true}).inputValue(), 'Unsaved name');
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Discard Changes', exact: true}).click();
  assert.equal((await (await context.request.get(`${address}/api/departments/${department.id}`)).json()).department.name, department.name);
  await page.getByRole('button', {name: 'Manage Department', exact: true}).click();
  await page.getByLabel('Department Name *', {exact: true}).fill('Fictional Renamed Operations');
  await page.getByRole('button', {name: 'Save Department', exact: true}).click();
  await page.getByRole('heading', {name: 'Fictional Renamed Operations', exact: true}).waitFor();
  await page.locator('[data-staff-action="department-edit"]:focus').waitFor();
  // A late equipment response cannot replace a newer assignment; reassignment and return retain history.
  await page.locator('#department-tab-equipment').click();
  await page.getByText('No Current Shared Equipment', {exact: true}).waitFor();
  let releaseOld, oldReady;
  const oldHeld = new Promise(resolve => {releaseOld = resolve;});
  const oldStarted = new Promise(resolve => {oldReady = resolve;});
  let held = false;
  const assignmentRoute = '**/api/equipment/assignments?departmentId=' + department.id;
  await page.route(assignmentRoute, async route => {
    if (held) return route.continue();
    held = true;
    const response = await route.fetch();
    oldReady();
    await oldHeld;
    await route.fulfill({response});
  });
  const oldLoad = page.evaluate(() => window.caffootStaffDirectory.equipmentChanged());
  oldLoad.catch(() => {});
  await oldStarted;
  await page.evaluate(id => openDeviceDetailView(id), deviceId);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('[data-equipment-action="assign-device"]').click();
  await page.locator('#equipment-recipient-kind').selectOption('department');
  await page.locator('[data-department-choice][value="' + department.id + '"]').check();
  await layout.measure(page,'assign');
  await page.locator('#equipment-assignment-form [type="submit"]').click();
  await page.locator('#equipment-assignment-form').waitFor({state: 'detached'});
  await page.evaluate(() => closeModal(true));
  await page.locator('#department-tab-equipment').click();
  const printer = page.locator('#department-panel-equipment').getByText('Fictional Shared Printer', {exact: true}).first();
  await printer.waitFor();
  releaseOld();
  await oldLoad;
  await page.unroute(assignmentRoute);
  assert.ok(await printer.isVisible());
  await page.locator('#department-tab-history').click();
  await page.locator('#department-panel-history').getByText('Device Assigned', {exact: true}).waitFor();
  await page.evaluate(id => openDeviceDetailView(id), deviceId);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('[data-equipment-action="manage-departments"]').click();
  await page.locator('[data-department-choice][value="' + other.id + '"]').check();
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Keep Editing', exact: true}).click();
  assert.ok(await page.locator('[data-department-choice][value="' + other.id + '"]').isChecked());
  await page.locator('[data-department-choice][value="' + department.id + '"]').uncheck();
  await layout.measure(page,'reassign');
  await page.locator('#equipment-assignment-form [type="submit"]').click();
  await page.locator('#equipment-assignment-form').waitFor({state: 'detached'});
  await page.evaluate(() => closeModal(true));
  await page.locator('#department-tab-equipment').click();
  await page.getByText('No Current Shared Equipment', {exact: true}).waitFor();
  await page.locator('[data-staff-action="department-back"]').click();
  await page.locator('[data-staff-action="department-details"][data-id="' + other.id + '"]').click();
  await page.locator('#department-tab-equipment').click();
  await printer.waitFor();
  await page.evaluate(id => openDeviceDetailView(id), deviceId);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('[data-equipment-action="return-device-stock"]').click();
  const returnedOn=await page.locator('#stock-return-form [name="returnedOn"]').inputValue();
  await page.locator('#stock-return-form [type="submit"]').click();
  await page.locator('#stock-return-form').waitFor({state: 'detached'});
  await page.evaluate(() => {closeModal(true); switchTab('departments');});
  await page.locator('#department-tab-equipment').click();
  await page.getByText('No Current Shared Equipment', {exact: true}).waitFor();
  await page.locator('#department-tab-history').click();
  await page.locator('#department-panel-history').getByText('Device Returned', {exact: true}).first().waitFor();
  // Reopen the saved return west of UTC. Midnight conversion would show the previous calendar day.
  const west=await context.browser().newContext({ignoreHTTPSErrors:true,storageState:await context.storageState(),
    timezoneId:'America/Los_Angeles',locale:'en-US'});
  try {
    await west.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
    const view=await west.newPage();
    await view.goto(address+'/inventory');
    await view.locator('#app[aria-busy="false"]').waitFor();
    await view.evaluate(()=>switchTab('departments'));
    await view.locator('[data-staff-action="department-details"][data-id="'+other.id+'"]').click();
    await view.locator('#department-tab-history').click();
    const returned=view.locator('#department-panel-history tr').filter({hasText:'Device Returned'}).first();
    assert.equal(await returned.locator('td').first().innerText(),returnedOn.split('-').reverse().join('/'));
  } finally {
    await west.close();
  }
  await page.getByRole('button', {name: 'Manage Department', exact: true}).click();
  await page.getByRole('dialog', {name: 'Manage Department', exact: true}).waitFor();
  assert.equal(await page.locator('[data-staff-action="department-delete"]').count(), 0);
  await layout.measure(page,'department-history');
  await page.keyboard.press('Escape');
  // The list's Manage action must also respect the newly recorded history.
  await page.locator('[data-staff-action="department-back"]').click();
  await page.locator('[data-staff-action="department-edit"][data-id="' + other.id + '"]').click();
  await page.getByRole('dialog', {name: 'Manage Department', exact: true}).waitFor();
  assert.equal(await page.locator('[data-staff-action="department-delete"]').count(), 0);
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(() => switchTab('departments'));
  assert.ok(await page.getByText('Fictional Renamed Operations', {exact: true}).first().isVisible());
  // A response arriving after Back must not reopen the Department that was left.
  let releaseResponse;
  const delayed = new Promise(resolve => {releaseResponse = resolve;});
  const routePattern = `**/api/departments/${other.id}`;
  await page.route(routePattern, async route => {await delayed; await route.continue();});
  const requested = page.waitForRequest(routePattern);
  await page.locator(`[data-staff-action="department-details"][data-id="${other.id}"]`).click();
  await requested;
  await page.getByRole('button', {name: 'Back To Departments', exact: true}).click();
  const response = page.waitForResponse(routePattern);
  releaseResponse();
  await response;
  await page.unroute(routePattern);
  assert.equal(await page.locator('.department-details').count(), 0);
  assert.ok(await page.getByRole('button', {name: '+ Add Department', exact: true}).isVisible());
  await add.click();
  await page.locator('#staff-department-name').fill('Fictional Lifecycle Focus');
  await page.getByRole('button',{name:'Save Department',exact:true}).click();
  await page.locator('[data-staff-action="department-add"]:focus').waitFor();
  const row=page.locator('.userrow').filter({hasText:'Fictional Lifecycle Focus'});
  const manage=row.getByRole('button',{name:'Manage',exact:true});
  for(const action of ['Archive','Reactivate']){
    await manage.click();
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:action,exact:true}).click();
    await row.getByText(action==='Archive'?'Archived':'Active',{exact:true}).waitFor();
    await row.locator('[data-staff-action="department-edit"]:focus').waitFor();
  }
  await manage.click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Delete Department',exact:true}).click();
  await row.waitFor({state:'detached'});
  await page.locator('[data-staff-action="department-add"]:focus').waitFor();
  layout.finish();
}

async function checkDepartmentLongListFocus({page,context,address}){
 const session=await(await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
 for(let index=0;index<55;index++){
  const response=await context.request.post(address+'/api/departments',{headers,data:{name:'Fictional Department '+String(index).padStart(2,'0')}});
  assert.equal(response.status(),200,await response.text());
 }
 for(const theme of ['light','dark'])for(const width of [1440,390,320]){
  const response=await context.request.post(address+'/api/departments',{headers,data:{name:'ZZ Focus '+theme+' '+width}});
  assert.equal(response.status(),200,await response.text());const id=(await response.json()).department.id;
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.setViewportSize({width,height:950});
  await page.evaluate(theme=>{caffootSetTheme(theme);switchTab('departments');},theme);
  const selector='[data-staff-action="department-edit"][data-id="'+id+'"]';
  const measure=async(expected)=>{
   await page.locator(expected+':focus').waitFor();
   const result=await page.locator(expected).evaluate(el=>{
    const b=el.getBoundingClientRect(),style=getComputedStyle(el);
    return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,width:innerWidth,height:innerHeight,
     focused:el===document.activeElement,keyboard:el.matches(':focus-visible'),outline:style.outlineWidth,
     hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};
   });
   assert.ok(result.focused&&result.keyboard&&parseFloat(result.outline)>0&&result.hit&&result.top>=0&&result.bottom<=result.height&&result.left>=0&&result.right<=result.width,JSON.stringify({theme,width,...result}));
   return result;
  };
  const open=async()=>{await page.locator(selector).scrollIntoViewIfNeeded();await page.locator(selector).press('Enter');await page.locator('#staff-department-form').waitFor();};
  await open();await page.locator('#staff-department-name').fill('ZZ Focus '+theme+' '+width+' Renamed');
  await page.locator('#staff-department-form [type="submit"]').press('Enter');await measure(selector);
  for(const action of ['Archive','Reactivate']){
   await open();page.once('dialog',dialog=>dialog.accept());
   await page.getByRole('button',{name:action,exact:true}).press('Enter');await measure(selector);
  }
  await open();page.once('dialog',dialog=>dialog.accept());
  const deleted=page.waitForResponse(r=>r.url()===address+'/api/departments/'+id+'/delete');
  await page.getByRole('button',{name:'Delete Department',exact:true}).press('Enter');assert.equal((await deleted).status(),200);
  const result=await measure('[data-staff-action="department-add"]');
  assert.equal(await page.locator(selector).count(),0);
  console.log('Department long-list Edit/Archive/Reactivate/Delete passed: '+JSON.stringify({theme,width,...result}));
 }
}

// Exercise all four stale requests through the real API and Manage Department.
async function checkDepartmentStaleConfirmations({page,context,address,python,tmp}){
  const session=await(await context.request.get(address+'/api/session')).json();
  const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
  const save=async(path,data,status=200)=>{
    const response=await context.request.post(address+path,{headers,data});
    assert.equal(response.status(),status,await response.text());return response.json();
  };
  const current=async id=>(await(await context.request.get(address+'/api/departments/'+id)).json()).department;
  const dump=()=>python('import sqlite3,sys; print(chr(10).join(sqlite3.connect(sys.argv[1]).iterdump()))',[tmp+'/inventory.sqlite3']);
  const name=page.locator('#staff-department-name'),form=page.locator('#staff-department-form');
  const refresh=page.getByRole('button',{name:'Refresh Current Details',exact:true});
  for(const [width,theme] of [[1440,'light'],[390,'dark'],[320,'light'],[1440,'dark'],[390,'light'],[320,'dark']]){
    await page.setViewportSize({width,height:950});
    await page.evaluate(theme=>{caffootSetTheme(theme);switchTab('departments');},theme);
    const created=(await save('/api/departments',{name:'Fictional Review '+width})).department;
    const id=created.id,path='/api/departments/'+id;
    // Old request bodies fail safely even when the user is authorised.
    for(const [suffix,payload] of [['',{name:'Unreviewed'}],['',{archived:true}],['/delete',{}]]){
      const before=dump();await save(path+suffix,payload,400);assert.equal(dump(),before);
    }
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(()=>switchTab('departments'));
    const manage=page.locator('[data-staff-action="department-edit"][data-id="'+id+'"]');
    if(width===390){
      await page.locator('[data-staff-action="department-details"][data-id="'+id+'"]').press('Enter');
      await page.getByRole('button',{name:'Manage Department',exact:true}).waitFor();
    }
    const open=async()=>{await manage.press('Enter');await form.waitFor();};
    const conflict=async(action,updated)=>{
      const before=dump(),response=page.waitForResponse(r=>r.url()===address+path+(action==='Delete Department'?'/delete':'')&&r.request().method()==='POST');
      if(action!=='Save Department')page.once('dialog',dialog=>dialog.accept());
      await form.getByRole('button',{name:action,exact:true}).press('Enter');
      const rejected=await response;assert.equal(rejected.status(),409);
      assert.equal((await rejected.json()).code,'stale_department_edit');
      await refresh.waitFor();
      assert.equal(dump(),before);assert.equal((await current(id)).revision,updated.revision);
      assert.ok(await page.locator('#staff-department-feedback').evaluate(el=>el===document.activeElement));
      const bounds=await refresh.evaluate(el=>{const b=el.getBoundingClientRect();return {left:b.left,right:b.right,width:innerWidth,height:b.height};});
      assert.ok(bounds.left>=0&&bounds.right<=bounds.width&&bounds.height>=40,JSON.stringify(bounds));
    };
    const refreshCurrent=async(edited=false)=>{
      if(edited)page.once('dialog',dialog=>dialog.accept());
      await refresh.press('Enter');await refresh.waitFor({state:'detached'});
      assert.ok(await name.evaluate(el=>el===document.activeElement));
    };
    await open();await name.fill('Fictional draft '+width);
    let updated=(await save(path,{name:'Fictional concurrent '+width,revision:created.revision})).department;
    await conflict('Save Department',updated);
    assert.equal(await name.inputValue(),'Fictional draft '+width);
    // Cancelling and an unsuccessful explicit refresh keep the draft and conflict action.
    page.once('dialog',dialog=>dialog.dismiss());await refresh.press('Enter');
    assert.equal(await name.inputValue(),'Fictional draft '+width);
    assert.ok(await refresh.evaluate(el=>el===document.activeElement));
    await page.route('**'+path,route=>route.request().method()==='GET'?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Fictional refresh unavailable'})}):route.continue());
    page.once('dialog',dialog=>dialog.accept());await refresh.press('Enter');
    await page.getByText('Fictional refresh unavailable',{exact:true}).waitFor();
    assert.equal(await name.inputValue(),'Fictional draft '+width);
    assert.ok(await refresh.evaluate(el=>el===document.activeElement));
    await page.unroute('**'+path);
    if(width===1440&&theme==='light'&&process.env.CAFFOOT_VALIDATION_SCREENSHOTS){
      await page.locator('.staff-department-modal [role="dialog"]').screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/department-stale-confirmation-1440-light.png'});
    }
    if(width===1440&&theme==='light')await checkControlAppearance(page,{'Refresh Current Details':refresh},'department-conflict');
    await refreshCurrent(true);assert.equal(await name.inputValue(),updated.name);
    await name.fill('Fictional reviewed '+width);await form.getByRole('button',{name:'Save Department',exact:true}).press('Enter');
    await form.waitFor({state:'detached'});await page.locator('[data-staff-action="department-edit"][data-id="'+id+'"]:focus').waitFor();
    for(const action of ['Archive','Reactivate','Delete Department']){
      await open();const reviewed=await current(id);
      updated=(await save(path,{name:reviewed.name+' newer',revision:reviewed.revision})).department;
      await conflict(action,updated);await refreshCurrent();assert.equal(await name.inputValue(),updated.name);
      // Reconfirm the current action rather than silently replaying the original request.
      page.once('dialog',dialog=>{
        assert.ok(dialog.message().includes(updated.name));return dialog.accept();
      });
      await form.getByRole('button',{name:action,exact:true}).press('Enter');
      await form.waitFor({state:'detached'});
      if(action==='Delete Department'){
        assert.equal((await context.request.get(address+path)).status(),404);
        await page.locator('[data-staff-action="department-add"]:focus').waitFor();
      }else{
        assert.equal((await current(id)).archived,action==='Archive');
        await page.locator('[data-staff-action="department-edit"][data-id="'+id+'"]:focus').waitFor();
      }
    }
    console.log('Department stale rename, archive, reactivate and delete passed: '+theme+' '+width);
  }

  // A new membership can block a reviewed deletion without changing the Department revision.
  const linked=(await save('/api/departments',{name:'Fictional Repairs'})).department;
  const path='/api/departments/'+linked.id;
  await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>switchTab('departments'));
  await page.locator('[data-staff-action="department-edit"][data-id="'+linked.id+'"]').press('Enter');
  await form.waitFor();
  await save('/api/staff-members',{firstName:'Alex',lastName:'Example',departmentId:linked.id});
  const before=dump();
  page.once('dialog',dialog=>dialog.accept());
  const deletion=page.waitForResponse(response=>response.url()===address+path+'/delete');
  await form.getByRole('button',{name:'Delete Department'}).press('Enter');
  const rejected=await deletion;
  assert.equal(rejected.status(),409);
  assert.equal((await rejected.json()).code,'department_in_use');
  await refresh.waitFor();
  assert.equal(dump(),before);
  assert.match(await form.locator('#staff-department-feedback:focus').textContent(),/historical links.*Archive/);
  assert.equal(await form.locator('[data-staff-action="department-delete"]').count(),0);
  await refresh.press('Enter');await refresh.waitFor({state:'detached'});
  assert.equal(await form.locator('[data-staff-action="department-delete"]').count(),0);
  assert.equal((await current(linked.id)).archived,false);
  page.once('dialog',dialog=>dialog.accept());
  await form.getByRole('button',{name:'Archive',exact:true}).press('Enter');
  await form.waitFor({state:'detached'});
  assert.equal((await current(linked.id)).archived,true);

  for(const count of [2,12]){
    await page.setViewportSize({width:count===2?320:1440,height:950});
    const choices=[];
    for(let i=0;i<count;i++)choices.push((await save('/api/departments',{name:count===12&&i===0?'Fictional'+'Branch'.repeat(15):'Fictional Long Branch Office Infrastructure Management Team '+count+' '+i})).department);
    await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
    await page.evaluate(()=>switchTab('staff'));
    await page.locator('[data-staff-action="staff-add"]').click();
    await page.fill('#staff-form-first-name','Sam');
    await page.fill('#staff-form-surname','Example');
    const department=page.locator('#staff-form-department');
    const target=count===2?department:page.locator('#staff-form-department + .caffoot-select-host button');
    const choose=async item=>{
      if(count===2)return department.selectOption(item.id);
      await target.scrollIntoViewIfNeeded();await target.click();
      const search=page.locator('.caffoot-search-input:visible');
      await search.fill(item.name);
      await search.press('ArrowDown');
      const option=page.locator('.caffoot-search-options [role="option"]:focus');
      assert.equal(await option.textContent(),item.name);
      assert.ok(await option.evaluate(button=>button.scrollWidth<=button.clientWidth+1));
      await page.keyboard.press('Enter');
    };
    await choose(choices[0]);
    await save('/api/departments/'+choices[0].id,{archived:true,revision:choices[0].revision});
    const snapshot=dump();
    const submit=page.locator('#staff-record-form [type="submit"]');
    const conflict=page.waitForResponse(response=>response.url()===address+'/api/staff-members'&&response.request().method()==='POST');
    await submit.press('Enter');
    const response=await conflict;
    assert.equal(response.status(),409);
    assert.equal((await response.json()).code,'archived_department');
    await page.locator('#staff-field-error').waitFor();
    assert.equal(dump(),snapshot);
    assert.ok(await target.evaluate(control=>control===document.activeElement));
    assert.equal(await target.getAttribute('aria-invalid'),'true');
    assert.match(await target.getAttribute('aria-describedby'),/\bstaff-field-error\b/);
    assert.equal(await department.inputValue(),choices[0].id);
    if(count===2)await checkNativeSelectCaption(department,choices[0].name+' · Archived');
    if(count===12){
      assert.match(await target.textContent(),/Archived/);
      assert.ok(await target.evaluate(button=>{
        const edge=button.getBoundingClientRect(),field=button.closest('.record-form-field').getBoundingClientRect();
        return edge.right<=field.right+1&&button.contains(document.elementFromPoint(edge.right-8,edge.top+20));
      }));
    }
    assert.equal(await page.inputValue('#staff-form-first-name'),'Sam');
    await page.fill('#staff-form-job-title','Engineer');
    assert.match(await page.locator('#staff-field-error').textContent(),/archived.*No Department/);
    await choose(choices[1]);
    if(count===2)await checkNativeSelectCaption(department,choices[1].name);
    assert.equal(await page.locator('#staff-field-error').count(),0);
    assert.equal(await target.getAttribute('aria-invalid'),null);
    const success=page.waitForResponse(result=>result.url()===address+'/api/staff-members'&&result.request().method()==='POST');
    await submit.press('Enter');
    const saved=await success;
    assert.equal(saved.status(),200);
    const person=(await saved.json()).staffMember;
    assert.equal(person.departmentId,choices[1].id);
    assert.equal(person.jobTitle,'Engineer');
    await submit.waitFor({state:'detached'});
  }
}
if (require.main === module) run(checkDepartments, {prepare: prepareStaffEquipment}).then(()=>run(checkDepartmentLongListFocus)).then(()=>run(checkDepartmentStaleConfirmations)).catch(error => {console.error(error); process.exitCode = 1;});
module.exports.checkDepartmentLongListFocus=checkDepartmentLongListFocus;
module.exports.checkDepartments=checkDepartments;
module.exports.prepareStaffEquipment=prepareStaffEquipment;

module.exports.checkDepartmentStaleConfirmations=checkDepartmentStaleConfirmations;
