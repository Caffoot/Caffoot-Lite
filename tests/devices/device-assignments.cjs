// Check Staff and Department Device assignments in separate isolated databases.
async function verifyStaffAssignments(){
// Real HTTPS/SQLite Staff screen and owner-reviewed layout smoke test.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','..');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-equipment-interface-'));
const address='https://127.0.0.1:8080';
let browser,server;
function py(code,args=[]){
 const p=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});
 assert.equal(p.status,0,p.stderr);return p.stdout.trim();
}
async function test(){
 const seed=spawnSync('python3',['tests/fixtures/browser_inventory.py',tmp],{cwd:root,encoding:'utf8'});
 assert.equal(seed.status,0,seed.stderr);
 const creds=JSON.parse(fs.readFileSync(path.join(tmp,'test-credentials.json')));
 const readerInfo=JSON.parse(py([
  'import json,sqlite3,sys,time',
  'from backend.permissions import create_user',
  'from backend.mfa import code_at',
  'from backend.sessions import login_session',
  'from backend.http_security import COOKIE_NAME',
  'with sqlite3.connect(sys.argv[1]) as db:',
  ' db.execute("PRAGMA foreign_keys=ON")',
  ' user=create_user(db,1,"staff-reader","Reader-Only-Test-Password-2026!")',
  ' db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",(sys.argv[2],user))',
  " db.execute('INSERT INTO account_permission_overrides(account_id,section,level) VALUES(?,?,?)',(user,'Staff Members','read'))",
  " db.execute('INSERT INTO account_permission_overrides(account_id,section,level) VALUES(?,?,?)',(user,'Devices','read'))",
  ' db.commit()',
  ' token=login_session(db,"staff-reader","Reader-Only-Test-Password-2026!",mfa_code=code_at(sys.argv[2],time.time()))',
  ' print(json.dumps({"cookie":COOKIE_NAME,"token":token}))'
 ].join('\n'),[path.join(tmp,'inventory.sqlite3'),creds.secret]));
 const log=fs.openSync(path.join(tmp,'server.log'),'w');
 server=spawn('python3',['-m','backend.server'],{cwd:root,stdio:['ignore',log,log],env:{
  ...process.env,CAFFOOT_DB_PATH:path.join(tmp,'inventory.sqlite3'),
  CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:address,
  CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'
 }});
 browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
 for(let i=0;i<60;i++){
  try{if((await context.request.get(address+'/health',{timeout:1000})).ok())break;}catch{}
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 const code=py('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',[creds.secret]);
 const login=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{
  username:creds.username,password:creds.password,mfa_code:code
 }});
 assert.equal(login.status(),200,await login.text());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));

 const session=await (await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
 async function save(route,data){const r=await context.request.post(address+route,{headers,data});assert.equal(r.status(),200,await r.text());return r.json();}
 const dept=(await save('/api/departments',{name:'Production'})).department;
 const person=(await save('/api/staff-members',{firstName:'Alex',lastName:'Morgan',departmentId:dept.id,
  login:{username:'alex.morgan',password:'Fictional-Pass-2026!'}})).staffMember;
 // Seed ordinary canonical records for the types demonstrated in the approved references.
 for(const [index,type] of ['Desktop','Laptop','Printer'].entries()){
  const record={id:'assignment-device-'+index,name:'Equipment '+type,type,status:'Active',primaryIp:'',typeDetails:{},mountType:'Desktop'};
  await save('/api/devices/create',{record});
 }
 const available=(await (await context.request.get(address+'/api/equipment/available-devices')).json()).devices;
 assert.ok(available.length>=3,JSON.stringify(available));
 await page.goto(address+'/inventory#staff');
 await page.locator('#app[aria-busy="false"]').waitFor();
 await page.locator(`[data-staff-action="staff-details"][data-id="${person.id}"]`).click();
 await page.getByRole('heading',{name:'Assigned Equipment',exact:true}).waitFor();
 const profileBefore=await page.locator('.staff-live .two-col').innerHTML();
 await page.locator('[data-equipment-action="assign-staff"]').click();
 for(const device of available.slice(0,2))await page.locator(`[data-equipment-device="${device.id}"]`).check();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>caffootSetTheme(theme),theme);
   await verifyDeviceChoiceStyles(theme);
   const name=`staff-assignment-${width}-${theme}`;
   await checkResponsiveLayout(name);
  }
 }

 await page.locator('#equipment-assignment-form [type="submit"]').click();
 await page.locator('#equipment-assignment-form').waitFor({state:'hidden'});
 await page.getByRole('heading',{name:'Assigned Equipment',exact:true}).waitFor();
 await page.locator('.equipment-staff [data-equipment-action="view-device"]').first().waitFor();
 assert.equal(await page.locator('.staff-live .two-col').innerHTML(),profileBefore);
 assert.equal(await page.locator('.equipment-staff [data-equipment-action="view-device"]').count(),2);
 assert.equal(await page.locator('.staff-history-list tr').first().locator('td').count(),2);
 async function verifyDeviceChoiceStyles(theme){
  const selected=page.locator('#equipment-device-choices label:has(input:checked)').first();
  const idle=page.locator('#equipment-device-choices label').filter({hasText:'Reception-PC · Desktop'});
  const checkbox=idle.locator('input');
  const palette=await page.evaluate(()=>{
   const style=getComputedStyle(document.documentElement),result={};
   for(const key of ['theme-text','theme-hover','theme-warning-bg','theme-warning-text']){
    const hex=style.getPropertyValue('--'+key).trim().replace('#','');
    result[key]=hex?`rgb(${[0,2,4].map(start=>parseInt(hex.slice(start,start+2),16)).join(', ')})`:null;
   }
   return result;
  });
  const styleOf=element=>element.evaluate(label=>{
   const input=label.querySelector('input'),style=getComputedStyle(label),focus=getComputedStyle(input);
   return {color:style.color,background:style.backgroundColor,checked:input.checked,disabled:input.disabled,
    outlineWidth:focus.outlineWidth,outlineStyle:focus.outlineStyle,outlineOffset:focus.outlineOffset};
  });
  await page.mouse.move(0,0);
  const idleStyle=await styleOf(idle),selectedStyle=await styleOf(selected);
  assert.equal(idleStyle.color,theme==='dark'?palette['theme-text']:'rgb(49, 81, 107)');
  assert.equal(selectedStyle.color,theme==='dark'?palette['theme-warning-text']:'rgb(151, 82, 23)');
  assert.equal(selectedStyle.background,theme==='dark'?palette['theme-warning-bg']:'rgb(255, 242, 232)');
  await idle.hover();
  const hovered=await styleOf(idle);
  assert.equal(hovered.background,theme==='dark'?palette['theme-hover']:'rgb(238, 244, 250)');
  assert.equal(hovered.color,theme==='dark'?palette['theme-text']:'rgb(49, 81, 107)');
  await selected.hover();
  const selectedHover=await styleOf(selected);
  assert.equal(selectedHover.color,selectedStyle.color);
  assert.equal(selectedHover.background,selectedStyle.background);
  await page.mouse.move(0,0);
  await checkbox.focus();
  await page.keyboard.press('Space');
  assert.equal(await checkbox.isChecked(),true,'Keyboard selection must remain functional');
  const toggled=await styleOf(idle);
  assert.equal(toggled.color,selectedStyle.color);
  assert.equal(toggled.background,selectedStyle.background);
  await page.keyboard.press('Space');
  assert.equal(await checkbox.isChecked(),false);
  const focused=await styleOf(idle);
  assert.equal(focused.color,idleStyle.color);
  assert.equal(focused.outlineWidth,toggled.outlineWidth);
  assert.equal(focused.outlineStyle,toggled.outlineStyle);
  assert.equal(focused.outlineOffset,toggled.outlineOffset);
  assert.notEqual(focused.outlineStyle,'none');
  assert.ok(parseFloat(focused.outlineWidth)>0,'Keyboard focus must remain visible');
  try{
   // Exercise the existing native disabled state without changing eligibility.
   await checkbox.evaluate(input=>{input.disabled=true;});
   await idle.click({force:true});
   assert.equal(await checkbox.isDisabled(),true);
   assert.equal(await checkbox.isChecked(),false,'Disabled input must not toggle');
   await page.mouse.move(0,0);
   const disabled=await styleOf(idle);
   assert.equal(disabled.color,'rgb(49, 81, 107)','The dark contrast rule must not override disabled labels');
   return {idle:idleStyle,selected:selectedStyle,hovered,selectedHover,toggled,focused,disabled};
  }finally{
   await checkbox.evaluate(input=>{input.disabled=false;input.blur();});
   await page.mouse.move(0,0);
  }
 }
 async function checkResponsiveLayout(name,currentPage=page){
  await currentPage.waitForFunction(()=>{
   const equipment=document.querySelector('[data-equipment-staff]');
   return !equipment||!equipment.textContent.includes('Loading assigned equipment');
  });
  if(name.startsWith('staff-')&&!name.startsWith('staff-assignment-')){
   const positions=await currentPage.locator('.staff-live').evaluate(root=>{
    const action=root.querySelector('[data-staff-action="staff-status"]');
    const equipment=root.querySelector('[data-equipment-staff]');
    const profile=root.querySelector('.two-col');
    const login=[...root.querySelectorAll('.card')].find(card=>card.querySelector('h3')?.textContent==='Caffoot Login');
    return {hasAction:!!action,actionBottom:action?.getBoundingClientRect().bottom,
     actionTop:action?.getBoundingClientRect().top,equipmentTop:equipment.getBoundingClientRect().top,
     profileBottom:(login||profile).getBoundingClientRect().bottom,
     actionBeforeEquipment:action?!!(action.compareDocumentPosition(equipment)&Node.DOCUMENT_POSITION_FOLLOWING):null};
   });
   if(name.includes('restricted'))assert.equal(positions.hasAction,false);
   else{
    assert.equal(positions.actionBeforeEquipment,true,'Staff status action must precede equipment');
    assert.ok(positions.actionTop>=positions.profileBottom,'Status action must follow profile/login content');
    assert.ok(positions.actionBottom<=positions.equipmentTop,'Status action must sit above equipment');
   }
   const notice=await currentPage.locator('.staff-assignment-top + .staff-assignment-tip').evaluateAll(items=>items.map(item=>{
    const heading=item.previousElementSibling,card=item.parentElement;
    return {text:item.textContent,left:item.getBoundingClientRect().left,
     headingLeft:heading.querySelector('h3').getBoundingClientRect().left,
     rightInset:card.getBoundingClientRect().right-item.getBoundingClientRect().right,
     headingRightInset:parseFloat(getComputedStyle(heading).paddingRight)+parseFloat(getComputedStyle(card).borderRightWidth)};
   }));
   for(const item of notice){
    assert.equal(item.text,'This staff member has left the company. Outstanding assignments are retained. New assignments are unavailable.');
    assert.ok(Math.abs(item.left-item.headingLeft)<1,'Inactive notice must align with its heading');
    assert.ok(Math.abs(item.rightInset-item.headingRightInset)<1,'Inactive notice must retain the matching right inset');
   }
  }
  if(name.startsWith('device-')){
   const visible=await currentPage.locator('#device-details-tab-assigned').evaluate(e=>{
    const tab=e.getBoundingClientRect(),strip=e.parentElement.getBoundingClientRect();
    return tab.left>=strip.left-1&&tab.right<=strip.right+1;
   });assert.ok(visible,'Selected Assigned To tab must remain visible after resizing');
  }
  const metrics=await currentPage.evaluate(()=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth,
   theme:document.documentElement.className,focused:document.activeElement?.tagName}));
  assert.ok(metrics.documentWidth<=metrics.width+1,JSON.stringify(metrics));
 }
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){await page.evaluate(theme=>caffootSetTheme(theme),theme);await checkResponsiveLayout(`staff-${width}-${theme}`);}
 }
 // Confirm actual status operations retain equipment, history and the linked login.
 const assignmentsBefore=await (await context.request.get(address+'/api/equipment/assignments?staffId='+person.id)).json();
 const accountBefore=(await (await context.request.get(address+'/api/users')).json()).users.find(user=>user.id===person.accountId);
 const restricted=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
 await restricted.addCookies([{name:readerInfo.cookie,value:readerInfo.token,url:address,secure:true,httpOnly:true,sameSite:'Strict'}]);
 const restrictedPage=await restricted.newPage();restrictedPage.on('pageerror',e=>errors.push(e.message));
 async function restrictedStaff(active){
  if(restrictedPage.url()===address+'/inventory#staff')await restrictedPage.reload();
  else await restrictedPage.goto(address+'/inventory#staff');
  await restrictedPage.locator('#app[aria-busy="false"]').waitFor();
  await restrictedPage.locator(`[data-staff-action="staff-details"][data-id="${person.id}"]`).click();
  await restrictedPage.locator('.equipment-staff [data-equipment-action="view-device"]').first().waitFor();
  assert.equal(await restrictedPage.locator('[data-staff-action="staff-status"],[data-staff-action="staff-edit"],[data-staff-action="manage-login"],[data-equipment-action="assign-staff"]').count(),0);
  assert.equal(await restrictedPage.locator('.staff-live').getByRole('heading',{name:'Caffoot Login',exact:true}).count(),0);
  assert.equal(await restrictedPage.locator('.staff-live .section-heading .badge').textContent(),active?'Active':'Left Company');
  for(const width of [1440,390]){
   await restrictedPage.setViewportSize({width,height:width===390?844:950});
   for(const theme of ['light','dark']){
    await restrictedPage.evaluate(theme=>caffootSetTheme(theme),theme);
    await checkResponsiveLayout(`staff-restricted-${active?'active':'inactive'}-${width}-${theme}`,restrictedPage);
   }
  }
 }
 await restrictedStaff(true);
 // Cancel preserves the Staff status and the existing confirmation wording.
 page.once('dialog',dialog=>{assert.match(dialog.message(),/^Mark As Left Company Alex Morgan\?/);void dialog.dismiss();});
 await page.locator('[data-staff-action="staff-status"]').click();
 assert.equal((await (await context.request.get(address+'/api/staff-members/'+person.id)).json()).staffMember.active,true);
 page.once('dialog',dialog=>{assert.match(dialog.message(),/^Mark As Left Company Alex Morgan\?/);void dialog.accept();});
 await page.locator('[data-staff-action="staff-status"]').click();
 await page.locator('[data-staff-action="staff-status"]').filter({hasText:'Reactivate'}).waitFor();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){await page.evaluate(theme=>caffootSetTheme(theme),theme);await checkResponsiveLayout(`staff-inactive-${width}-${theme}`);}
 }
 assert.equal(await page.locator('[data-equipment-action="assign-staff"]').count(),0);
 assert.deepEqual(await (await context.request.get(address+'/api/equipment/assignments?staffId='+person.id)).json(),assignmentsBefore);
 await restrictedStaff(false);
 page.once('dialog',dialog=>{assert.match(dialog.message(),/^Reactivate Alex Morgan\?/);void dialog.accept();});
 await page.locator('[data-staff-action="staff-status"]').click();
 await page.locator('[data-staff-action="staff-status"]').filter({hasText:'Mark As Left Company'}).waitFor();
 await page.locator('[data-equipment-action="assign-staff"]').waitFor();
 assert.deepEqual(await (await context.request.get(address+'/api/equipment/assignments?staffId='+person.id)).json(),assignmentsBefore);
 assert.deepEqual((await (await context.request.get(address+'/api/users')).json()).users.find(user=>user.id===person.accountId),{...accountBefore,active:false,accessDetails:{...accountBefore.accessDetails,active:false}});
 await save('/api/users/active',{userId:person.accountId,active:true});
 const readerSession=await (await restricted.request.get(address+'/api/session')).json();
 assert.equal(readerSession.mfa_enrolled,true);
 assert.equal((await restricted.request.post(address+'/api/staff-members/'+person.id,{headers:{Origin:address,'X-CSRF-Token':readerSession.csrf_token},data:{active:false}})).status(),403);
 await restricted.close();
 // Existing Edit and Manage Login controls still open their original views.
 await page.setViewportSize({width:1440,height:950});
 await page.evaluate(()=>caffootSetTheme('light'));
 await page.locator('[data-staff-action="staff-edit"]').click();
 await page.locator('#staff-record-form').waitFor();
 assert.equal(await page.locator('#preview-firstName').inputValue(),'Alex');
 await page.locator('#staff-record-form [data-staff-action="staff-back"]').click();
 await page.locator(`[data-staff-action="staff-details"][data-id="${person.id}"]`).click();
 await page.locator('[data-staff-action="manage-login"]').click();
 await page.locator('[data-account-tab="permissions"]').click();
 await page.locator('[data-next-user-permission][data-section="Devices"]').waitFor();
 await page.locator('[data-action="users-close-editor"]').first().click();
 console.log('Staff status, restricted views, editing and Manage Login preservation passed');
 await page.locator('#sidebar [data-tab="staff"]').click();
 const detailsLink=page.locator(`[data-staff-action="staff-details"][data-id="${person.id}"]`);
 if(await detailsLink.count())await detailsLink.click();
 await page.getByRole('heading',{name:'Staff Details',exact:true}).waitFor();
 await page.locator('.equipment-staff [data-equipment-action="view-device"]').first().click();
 await page.locator('#device-details-tab-assigned').click();
 await page.locator('#device-details-panel-assigned').getByText('Alex Morgan',{exact:true}).first().waitFor();
 assert.equal(await page.locator('.device-review-footer button').count()>=4,true);
 assert.equal(await page.locator('#device-details-panel-assigned').getByRole('button',{name:/Return/}).count(),0);
 assert.equal(await page.locator('#device-details-panel-assigned').getByRole('button',{name:'Reassign Device',exact:true}).count(),1);
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){await page.evaluate(theme=>caffootSetTheme(theme),theme);await checkResponsiveLayout(`device-${width}-${theme}`);}
 }
 await page.locator('.device-review-footer [data-action="close-modal"]').click();
 // Allocate the shared item from the original Device dialog, with the same API.
 await page.setViewportSize({width:1440,height:950});
 await page.evaluate(()=>caffootSetTheme('light'));
 await page.locator('#sidebar [data-tab="devices"]').click();
 await page.locator('[data-action="select-device-section"][data-tab="inventory"]').click();
 await page.locator(`[data-action="view-device"][data-id="${available[2].id}"]`).first().click();
 await page.locator('#device-details-tab-assigned').click();
 await page.locator('[data-equipment-action="assign-device"]').click();
 await page.locator('#equipment-recipient-kind').selectOption('department');
 await page.locator('[data-department-choice][value="'+dept.id+'"]').check();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){await page.evaluate(theme=>caffootSetTheme(theme),theme);await checkResponsiveLayout(`assignment-${width}-${theme}`);}
 }
 await page.keyboard.press('Tab');
 assert.ok(await page.locator('#modal-content').evaluate(e=>e.contains(document.activeElement)));
 await page.locator('#equipment-assignment-form [type="submit"]').click();
 await page.locator('#device-details-panel-assigned').getByText('Production',{exact:true}).first().waitFor();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){await page.evaluate(theme=>caffootSetTheme(theme),theme);await checkResponsiveLayout(`device-shared-${width}-${theme}`);}
 }

 await page.locator('.device-review-footer [data-action="close-modal"]').click();
 // The employee gets both safe sections while inventory remains inaccessible.
 const employee=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
 const employeeLogin=await employee.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'alex.morgan',password:'Fictional-Pass-2026!'}});
 assert.equal(employeeLogin.status(),200,await employeeLogin.text());
 const employeePage=await employee.newPage();employeePage.on('pageerror',e=>errors.push(e.message));
 const inventoryRequests=[];employeePage.on('request',r=>{if(r.url().endsWith('/api/inventory/state'))inventoryRequests.push(r.url());});
 await employeePage.goto(address+'/account');
 await employeePage.locator('#app[aria-busy="false"]').waitFor();
 await employeePage.locator('.account-screen').waitFor();
 for(const width of [1440,390]){
  await employeePage.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){
   await employeePage.evaluate(theme=>caffootSetTheme(theme),theme);
   await checkResponsiveLayout(`my-account-${width}-${theme}`,employeePage);
  }
 }
 await employeePage.locator('.account-screen .subnav [data-section="security"]').click();
 await employeePage.locator('#next-account-mfa-start').waitFor();
 await employeePage.locator('.account-screen .subnav [data-section="overview"]').click();
 await employeePage.getByRole('button',{name:'Open My Equipment',exact:true}).click();
 await employeePage.locator('[data-personal-equipment] tbody tr').first().waitFor();
 assert.equal(await employeePage.locator('[data-personal-equipment] tbody tr').count(),2);
 assert.equal(await employeePage.locator('[data-shared-equipment] tbody tr').count(),1);
 const equipmentSearch=employeePage.locator('#my-equipment-search');
 await equipmentSearch.fill('no-matching-equipment-demo');
 assert.equal(await employeePage.locator('[data-personal-equipment] tbody tr').count(),0);
 await employeePage.locator('[data-equipment-clear]').click();
 assert.equal(await employeePage.locator('[data-personal-equipment] tbody tr').count(),2);
 const details=employeePage.locator('[data-personal-equipment] [data-my-equipment-detail]').first();
 await details.click();
 const detailDialog=employeePage.locator('.my-equipment-details');
 await detailDialog.getByText('Serial Number',{exact:true}).waitFor();
 await detailDialog.getByText('Recorded Installed Software',{exact:true}).waitFor();
 await employeePage.keyboard.press('Escape');
 await detailDialog.waitFor({state:'hidden'});
 assert.equal(await details.evaluate(element=>document.activeElement===element),true);
 assert.equal(inventoryRequests.length,0);
 assert.equal((await employee.request.get(address+'/api/inventory/state')).status(),403);
 for(const width of [1440,390]){
  await employeePage.setViewportSize({width,height:width===390?844:950});
  for(const theme of ['light','dark']){
   await employeePage.evaluate(theme=>caffootSetTheme(theme),theme);
   await checkResponsiveLayout(`personal-${width}-${theme}`,employeePage);
   assert.ok(await employeePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
 }
 // A current Department move removes shared visibility on the next request.
 const personalBeforeRemoval=(await (await employee.request.get(address+'/api/my-equipment')).json()).assignedToMe;
 const currentPerson=(await (await context.request.get(address+'/api/staff-members/'+person.id)).json()).staffMember;
 await save('/api/staff-members/'+person.id,{departmentId:null,revision:currentPerson.revision});
 await employeePage.locator('#sidebar [data-tab="equipment"]').click();
 await employeePage.getByText('No shared equipment is currently available for your Department.').waitFor();
 assert.equal(await employeePage.locator('[data-personal-equipment] tbody tr').count(),2);
 const afterRemoval=await employee.request.get(address+'/api/my-equipment');
 assert.equal(afterRemoval.status(),200);
 const equipmentAfterRemoval=await afterRemoval.json();
 assert.deepEqual(equipmentAfterRemoval.assignedToMe,personalBeforeRemoval);
 assert.deepEqual(equipmentAfterRemoval.sharedWithMyDepartment,[]);
 assert.equal((await employee.request.get(address+'/api/session')).status(),200,'Department removal must retain the employee session');
 const removedPerson=(await (await context.request.get(address+'/api/staff-members/'+person.id)).json()).staffMember;
 assert.equal(removedPerson.active,true);
 assert.equal((await (await context.request.get(address+'/api/users')).json()).users.find(user=>user.id===person.accountId).active,true);
 // Offboarding is a separate operation: custody remains, but all login access ends.
 const custodyBefore=(await (await context.request.get(address+'/api/equipment/assignments?staffId='+person.id)).json());
 await save('/api/staff-members/'+person.id,{active:false,revision:removedPerson.revision});
 assert.equal((await employee.request.get(address+'/api/session')).status(),401,'Left Company must revoke the existing session');
 assert.equal((await employee.request.get(address+'/api/my-equipment')).status(),401);
 assert.equal((await (await context.request.get(address+'/api/users')).json()).users.find(user=>user.id===person.accountId).active,false);
 const custodyAfter=(await (await context.request.get(address+'/api/equipment/assignments?staffId='+person.id)).json());
 assert.deepEqual(custodyAfter.current,custodyBefore.current);
 assert.deepEqual(custodyAfter.history,custodyBefore.history);
 const disabledLogin=await employee.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'alex.morgan',password:'Fictional-Pass-2026!'}});
 assert.equal(disabledLogin.status(),401,'An offboarded employee must not sign in again');
 await employeePage.goto(address+'/account');
 await employeePage.waitForURL('**/setup#session-ended');
 await employee.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: Staff status placement/confirmation/reactivation, administrator and restricted views, retained custody, Department-only visibility removal, offboarding login/session revocation, canonical allocation/history, private personal/shared sections, My Account, 1440/390px light/dark and modal keyboard containment.');
}
return (async()=>{try{await test();}finally{if(browser)await browser.close();if(server){server.kill('SIGTERM');if(server.exitCode===null)await new Promise(r=>server.once('exit',r));}}})().catch(e=>{console.error(e);process.exitCode=1});

}

async function verifySharedDevices(){
// Exercise the existing screens against real HTTPS with fictional records.
const assert = require('node:assert/strict');
const {spawn, spawnSync} = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..', '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'caffoot-shared-devices-'));
const database = path.join(temporary, 'caffoot.sqlite3');
const log = path.join(temporary, 'server.log');
const errors = [];
let server, browser;

const seed = `
import json, sqlite3, sys
from backend.device_assignments import assign_devices
from backend.equipment_associations import add_associated_equipment
from backend.schema import initialise_database
from backend.service_desk import save_ticket_request
from backend.sessions import _digest
from backend.stock_circulation import issue_stock, stock_issue_records
from backend.stock_intake import receive_stock, stock_item

with sqlite3.connect(sys.argv[1]) as db:
    db.execute('PRAGMA foreign_keys=ON')
    initialise_database(db)
    db.execute("UPDATE organisation_features SET enabled=1 WHERE feature IN ('devices','it_assets')")
    for identity, name in enumerate(('Morgan Reed', 'Casey Smith', 'Jordan Taylor'), 1):
        db.execute("INSERT INTO accounts(id,username,password_hash,is_admin,mfa_confirmed,mfa_secret) VALUES(?,?,?, ?,1,'JBSWY3DPEHPK3PXP')",
                   (identity,name,'Fictional browser fixture',int(identity==1)))
        db.execute('INSERT INTO account_sessions VALUES(?,?,9999999999,1)', (_digest(str(identity)*64),identity))
    db.executemany('INSERT INTO departments(id,name) VALUES(?,?)',
                   [('accounts','Accounts'),('sales','Sales'),('hr','HR')])
    db.executemany('INSERT INTO staff_members(id,account_id,first_name,last_name,department_id) VALUES(?,?,?,?,?)',
                   [('casey',2,'Casey','Smith','sales'),('jordan',3,'Jordan','Taylor','accounts')])
    fixtures = [('office-printer','Main Office Printer','Printer'),('sales-laptop','Sales Laptop','Laptop'),
                ('spare-printer','Meeting Room Printer','Printer')]
    for index, (identity,name,kind) in enumerate(fixtures):
        record = dict(id=identity,name=name,type=kind,status='Active',primaryIp='',mountType='Desktop',typeDetails={})
        db.execute('INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)',
                   (identity,name,json.dumps(record),index))
    db.commit()
    for device,kind,recipient in [('office-printer','department','accounts'),('sales-laptop','staff','casey')]:
        assign_devices(db,1,'1'*64,dict(recipientKind=kind,recipientId=recipient,devices=[dict(id=device,revision=0)]))
    token = '1'*64
    receipt = receive_stock(db,1,token,dict(operationId='fixture-accessory-receipt',quantity=4,
        readyQuantity=4,receivedOn='2026-11-15',supplier='',notes='',
        checks=dict(itemsChecked=True,conditionChecked=True),
        item=dict(category='Other',trackingMode='quantity',manufacturer='Fictional',
                  model='Printer USB Cable',sharedSpecifications={})))
    item = receipt['stockItemId']
    issue_stock(db,1,token,dict(operationId='fixture-accessory-issue',stockItemId=item,
        version=stock_item(db,item)['version'],quantity=1,recipientKind='department',recipientId='accounts',
        issuedOn='2026-11-16',note=''))
    issue, = stock_issue_records(db)
    assignment, = db.execute("SELECT id FROM device_assignments WHERE device_id='office-printer'").fetchone()
    add_associated_equipment(db,1,token,dict(operationId='fixture-accessory-link',deviceId='office-printer',
        deviceRevision=0,deviceAssignmentId=assignment,issueEntryId=issue['id'],version=issue['version']))
    db.execute('BEGIN IMMEDIATE')
    save_ticket_request(db,1,'it',dict(equipmentKind='device',equipmentId='office-printer',
        categoryId=5,subject='Printer jams after page one',description='The paper feed stops on every second page.'))
    print(json.dumps({'issueId':issue['id'],'name':issue['name']}))
`;

function run(command, args) {
    const result = spawnSync(command, args, {cwd:root, encoding:'utf8'});
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

async function listenPort() {
    return new Promise((resolve, reject) => {
        const probe = net.createServer().once('error', reject).listen(0, '127.0.0.1', () => {
            const port = probe.address().port;
            probe.close(() => resolve(port));
        });
    });
}

async function openWorkspace(base, actor) {
    const context = await browser.newContext({ignoreHTTPSErrors:true, viewport:{width:1440,height:960}});
    await context.addCookies([{name:'caffoot_session',value:String(actor).repeat(64),url:base,
        httpOnly:true,secure:true,sameSite:'Strict'}]);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    for (let retry=0; retry<30; retry++) {
        if (server.exitCode !== null) throw Error(fs.readFileSync(log,'utf8'));
        const health = await context.request.get(base+'/health',{timeout:1000}).catch(() => null);
        if (health?.ok()) break;
        await new Promise(resolve => setTimeout(resolve,150));
    }
    await page.goto(base+(actor===1?'/inventory':'/account'));
    await page.locator('#app[aria-busy="false"]').waitFor();
    return page;
}

async function checkResponsiveLayout(page, name, required) {
    for (const [width,height,device] of [[1440,960,'desktop'],[390,844,'mobile']]) {
        await page.setViewportSize({width,height});
        for (const theme of ['light','dark']) {
            await page.evaluate(value => caffootSetTheme(value), theme);
            if (name==='department-tickets') {
                const tab = page.getByRole('tab',{name:'Department Tickets',exact:true});
                if (await tab.getAttribute('aria-selected')!=='true') await tab.click();
            }
            await required.waitFor();
            await page.locator('#toast:not(.opacity-0)').waitFor({state:'detached'});
            if (name==='current-assignment' && device==='mobile') {
                const history = page.locator('#device-details-panel-assigned > section').last();
                await history.evaluate(element => element.scrollIntoView({block:'start'}));
            }
            const geometry = await page.evaluate(() => ({viewport:innerWidth, width:document.documentElement.scrollWidth,
                                                          dark:document.documentElement.classList.contains('dark')}));
            assert.equal(geometry.dark, theme==='dark');
            assert.ok(geometry.width<=width, JSON.stringify({name, ...geometry}));
        }
    }
    await page.setViewportSize({width:1440,height:960});
    await page.evaluate(() => caffootSetTheme('light'));
}

async function openDevice(page, id) {
    await page.locator('#sidebar [data-tab="devices"]').click();
    await page.getByRole('tab',{name:'Device Inventory',exact:true}).click();
    await page.locator(`[data-action="view-device"][data-id="${id}"]`).first().click();
    await page.locator('#device-details-tab-assigned').click();
    await page.locator('#device-details-panel-assigned .assignment-main strong').waitFor();
}

async function main() {
    const accessory = JSON.parse(run('python3',['-c',seed,database]));
    const accessoryKey = 'stock-issue-' + accessory.issueId;
    const accessoryLabel = department => `${accessory.name} · Issue ${accessory.issueId} · Shared with ${department}`;
    const port = await listenPort();
    const base = `https://127.0.0.1:${port}`;
    const fd = fs.openSync(log,'w');
    server = spawn('python3',['-c','from backend import server; import sys; server.PORT = int(sys.argv[1]); server.main()',String(port)],{
        cwd:root,stdio:['ignore',fd,fd],env:{
        ...process.env,TZ:'Europe/London',CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(temporary,'tls'),
        CAFFOOT_HOST:'127.0.0.1',CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_WEB_ADDRESS:base,CAFFOOT_PORT:String(port)
    }});
    fs.closeSync(fd);
    browser = await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
    const admin = await openWorkspace(base,1);
    const employee = await openWorkspace(base,2);
    const accounts = await openWorkspace(base,3);
    const assigned = admin.locator('#device-details-panel-assigned');
    const picker = admin.locator('#equipment-assignment-form [data-department-picker]');
    const choose = identity => picker.locator(`[data-department-choice][value="${identity}"]`);
    const warning = page => page.locator('[data-ticket-confidentiality]');
    const ticketForm = page => page.locator('#service-desk-create-form');

    // One Department displays the warning before a second Department joins.
    await accounts.locator('#sidebar [data-tab="equipment"]').click();
    await accounts.locator('[data-ticket-report-equipment="office-printer"]').click();
    await warning(accounts).waitFor();
    await accounts.getByRole('button',{name:'Cancel',exact:true}).click();
    await accounts.locator(`[data-ticket-report-equipment="${accessoryKey}"]`).click();
    await warning(accounts).waitFor();
    assert.equal(await ticketForm(accounts).locator('[name="equipment"] option:checked').textContent(),
                 accessoryLabel('Accounts'));
    await accounts.getByRole('button',{name:'Cancel',exact:true}).click();

    await openDevice(admin,'spare-printer');
    await assigned.getByRole('button',{name:'Assign Device',exact:true}).click();
    await admin.locator('#equipment-recipient-kind').selectOption('department');
    await choose('accounts').check();
    await picker.getByRole('searchbox').fill('Sales');
    await choose('sales').check();
    assert.equal(await choose('accounts').isChecked(),true);
    await checkResponsiveLayout(admin,'assign-device',picker);
    await admin.getByRole('button',{name:'Confirm Assignment',exact:true}).click();
    await assigned.getByText('Accounts, Sales',{exact:true}).first().waitFor();
    await admin.getByRole('button',{name:'Close',exact:true}).click();

    await openDevice(admin,'office-printer');
    await assigned.getByRole('button',{name:'Manage Departments',exact:true}).click();
    await choose('accounts').uncheck();
    await admin.getByRole('button',{name:'Save Changes',exact:true}).click();
    await admin.getByRole('alert').filter({hasText:'Select at least one Department'}).waitFor();
    await choose('sales').check();
    await admin.getByRole('button',{name:'Cancel',exact:true}).click();
    await assigned.locator('.assignment-main strong').getByText('Accounts',{exact:true}).waitFor();
    await assigned.getByRole('button',{name:'Manage Departments',exact:true}).click();
    await choose('sales').check();
    await choose('hr').check();
    await checkResponsiveLayout(admin,'manage-departments',picker);
    await admin.getByRole('button',{name:'Save Changes',exact:true}).click();
    await assigned.getByText('Accounts, HR, Sales',{exact:true}).first().waitFor();
    const history = assigned.locator('section').filter({has:admin.getByRole('heading', {name:'Assignment History', exact:true})});
    assert.deepEqual(await history.getByRole('heading',{level:4}).allTextContents(),
        ['Physical Assignment History','Department Assignment History']);
    const physical = history.locator('h4:has-text("Physical Assignment History") + div table');
    const department = history.locator('h4:has-text("Department Assignment History") + div table');
    assert.deepEqual(await physical.locator('th').allTextContents(),
        ['Staff Member / Department','Issue Date','Return / End Date','Movement']);
    assert.deepEqual(await department.locator('th').allTextContents(),
        ['Department','Date / Time','Change','Recorded By']);
    assert.deepEqual(await physical.locator('tbody tr td:first-child').allTextContents(), ['Accounts']);
    assert.deepEqual(await department.locator('tbody tr td:first-child').allTextContents(), ['Sales','HR','Accounts']);
    await checkResponsiveLayout(admin,'current-assignment',history.getByRole('heading',{name:'Department Assignment History'}));
    await admin.getByRole('button',{name:'Close',exact:true}).click();

    await admin.locator('#sidebar [data-tab="departments"]').click();
    await admin.locator('[data-staff-action="department-details"][data-id="sales"]').click();
    await admin.getByRole('tab',{name:'Equipment',exact:true}).click();
    const departmentPrinter = admin.getByRole('row').filter({
        has:admin.locator('[data-equipment-action="view-device"][data-id="office-printer"]')
    });
    await departmentPrinter.waitFor();
    assert.equal(await departmentPrinter.locator('[data-id="office-printer"]').count(),1);
    const departmentAccessory = admin.getByRole('row').filter({hasText:accessory.name});
    await departmentAccessory.getByText('Accounts, HR, Sales',{exact:true}).waitFor();
    await checkResponsiveLayout(admin,'department-equipment',departmentAccessory);

    await employee.locator('#sidebar [data-tab="equipment"]').click();
    const sharedPrinter = employee.locator('[data-shared-equipment]').getByText('Main Office Printer',{exact:true});
    await sharedPrinter.waitFor();
    await employee.locator('[data-personal-equipment]').getByText('Sales Laptop',{exact:true}).waitFor();
    const sharedAccessory = employee.locator('[data-shared-equipment]').getByText(accessory.name,{exact:true});
    await sharedAccessory.waitFor();
    await employee.locator('[data-personal-equipment] [data-ticket-report-equipment]').first().waitFor();
    for (const width of [1440,390,320]) {
        await employee.setViewportSize({width,height:960});
        const layout = await employee.locator('.my-equipment').evaluate(element => ({
            documentWidth:document.documentElement.scrollWidth,
            buttons:[...element.querySelectorAll('[data-ticket-report-equipment]')].map(button => {
                const {left,right} = button.getBoundingClientRect();
                const cell = button.closest('td');
                const scroll = button.closest('.device-table-scroll');
                return {left,right,cellRight:cell.getBoundingClientRect().right,
                    cellPadding:parseFloat(getComputedStyle(cell).paddingRight),
                    scrollWidth:scroll.scrollWidth,clientWidth:scroll.clientWidth,scope:button.dataset.equipmentScope};
            })
        }));
        assert.ok(layout.buttons.some(button => button.scope==='personal'));
        assert.ok(layout.buttons.some(button => button.scope==='department'));
        assert.ok(layout.documentWidth<=width, `My Equipment overflows at ${width}px`);
        for (const {left,right,cellRight,cellPadding,scrollWidth,clientWidth} of layout.buttons) {
            assert.ok(Math.abs(right-cellRight+cellPadding)<2, `Report A Problem not right-aligned at ${width}px`);
            if(width===1440)assert.ok(left>=0 && right<=width, 'Desktop action must remain visible');
            else assert.ok(scrollWidth>clientWidth, 'Mobile table must scroll within its container');
        }
        for(const action of await employee.locator('[data-equipment-sections] [data-ticket-report-equipment]').all()){
            await action.scrollIntoViewIfNeeded();
            const bounds=await action.boundingBox();
            assert.ok(bounds && bounds.x>=0 && bounds.x+bounds.width<=width+1, `Action cannot be reached at ${width}px`);
        }
    }
    await employee.setViewportSize({width:1440,height:960});
    await checkResponsiveLayout(employee,'my-equipment',sharedAccessory);
    await employee.locator('[data-ticket-report-equipment="sales-laptop"]').click();
    await ticketForm(employee).waitFor();
    assert.equal(await ticketForm(employee).locator('[name="equipment"] option:checked').textContent(),
                 'Sales Laptop · Assigned to Me');
    await warning(employee).waitFor({state:'hidden'});
    await employee.getByRole('button',{name:'Cancel',exact:true}).click();
    await employee.locator('[data-ticket-report-equipment="office-printer"]').click();
    await warning(employee).waitFor();
    assert.equal(await ticketForm(employee).locator('[name="equipment"] option:checked').textContent(),
                 'Main Office Printer · Shared with Sales');
    assert.ok(await warning(employee).evaluate(element =>
        !!(element.compareDocumentPosition(element.closest('form').elements.subject) & Node.DOCUMENT_POSITION_FOLLOWING)));
    await checkResponsiveLayout(employee,'ticket-confidentiality',warning(employee));
    await employee.getByRole('button',{name:'Cancel',exact:true}).click();
    await employee.locator(`[data-ticket-report-equipment="${accessoryKey}"]`).click();
    await warning(employee).waitFor();
    assert.equal(await ticketForm(employee).locator('[name="equipment"] option:checked').textContent(),
                 accessoryLabel('Sales'));
    assert.match(await warning(employee).textContent(), /assigned to the Device this equipment is associated with/);
    assert.ok(await warning(employee).evaluate(element =>
        !!(element.compareDocumentPosition(element.closest('form').elements.subject) & Node.DOCUMENT_POSITION_FOLLOWING)));
    await checkResponsiveLayout(employee,'accessory-confidentiality',warning(employee));
    await ticketForm(employee).locator('[name="categoryId"]').selectOption('5');
    await ticketForm(employee).locator('[name="subject"]').fill('Printer cable connection drops');
    await ticketForm(employee).locator('[name="description"]').fill('The printer disappears when the cable moves.');
    await employee.getByRole('button',{name:'Create Ticket',exact:true}).click();
    await ticketForm(employee).waitFor({state:'hidden'});

    await employee.locator('#sidebar [data-tab="my-tickets"]').click();
    await employee.getByRole('tab',{name:'Department Tickets',exact:true}).click();
    const ticket = employee.getByText('Printer jams after page one',{exact:true});
    await ticket.waitFor();
    const accessoryTicket = employee.getByText('Printer cable connection drops',{exact:true});
    await accessoryTicket.waitFor();
    await checkResponsiveLayout(employee,'department-tickets',accessoryTicket);
    await employee.locator('[data-employee-ticket-create]').click();
    const equipment = ticketForm(employee).locator('[name="equipment"]');
    await equipment.selectOption({label:'Main Office Printer · Shared with Sales'});
    await warning(employee).waitFor();
    await equipment.selectOption({label:accessoryLabel('Sales')});
    await warning(employee).waitFor();
    assert.match(await warning(employee).textContent(), /assigned to the Device this equipment is associated with/);
    await equipment.selectOption({label:'Sales Laptop · Assigned to Me'});
    await warning(employee).waitFor({state:'hidden'});
    await employee.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.deepEqual(errors,[]);

    console.log('PASS: Shared Device assignments, visibility, confidentiality and responsive layout.');
}

return main().catch(error => {
    console.error(error);
    if (fs.existsSync(log)) console.error(fs.readFileSync(log,'utf8').split('\n').slice(-20).join('\n'));
    process.exitCode=1;
}).finally(async () => {
    if (browser) await browser.close();
    if (server) server.kill();
    fs.rmSync(temporary,{recursive:true,force:true});
});

}

async function main(){
 await verifyStaffAssignments();
 await verifySharedDevices();
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports=main;
