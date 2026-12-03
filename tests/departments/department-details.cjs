async function runExisting(){
// Exercise the real Department screen, independent access and canonical records.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','..');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-department-details-'));
const address='https://127.0.0.1:8080';
let browser,server;
function py(code,args=[]){
 const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);return result.stdout.trim();
}
async function main(){
 const seed=spawnSync('python3',['tests/fixtures/browser_inventory.py',tmp],{cwd:root,encoding:'utf8'});
 assert.equal(seed.status,0,seed.stderr);
 const credentials=JSON.parse(fs.readFileSync(path.join(tmp,'test-credentials.json')));
 const log=fs.openSync(path.join(tmp,'server.log'),'w');
 server=spawn('python3',['-m','backend.server'],{cwd:root,stdio:['ignore',log,log],env:{...process.env,
  CAFFOOT_DB_PATH:path.join(tmp,'inventory.sqlite3'),CAFFOOT_TLS_DIR:path.join(tmp,'tls'),
  CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'}});
 browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1050}});
 for(let i=0;i<60;i++){
  try{if((await context.request.get(address+'/health',{timeout:1000})).ok())break;}catch{}
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 const code=py('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',[credentials.secret]);
 const login=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{username:credentials.username,password:credentials.password,mfa_code:code}});
 assert.equal(login.status(),200,await login.text());
 const session=await (await context.request.get(address+'/api/session')).json();
 async function save(route,data){const response=await context.request.post(address+route,{headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data});assert.equal(response.status(),200,await response.text());return response.json();}
 const department=(await save('/api/departments',{name:'Accounts'})).department;
 const other=(await save('/api/departments',{name:'Facilities'})).department;
 const people=[];
 for(const [firstName,lastName,jobTitle] of [['Morgan','Reed','Accounts Assistant'],['Alex','Taylor','Finance Officer'],['Jamie','Ellis','Accounts Manager']])people.push((await save('/api/staff-members',{firstName,lastName,jobTitle,departmentId:department.id})).staffMember);
 await save('/api/staff-members/'+people[2].id,{active:false,revision:people[2].revision});
 for(const [id,name,type] of [['shared-printer','Accounts Printer','Printer'],['personal-laptop','Personal Laptop','Laptop'],['other-printer','Facilities Printer','Printer']]){
  await save('/api/devices/create',{record:{id,name,type,status:'Active',primaryIp:'',typeDetails:{},mountType:'Desktop'}});
 }
 for(const [recipientKind,recipientId,id] of [['department',department.id,'shared-printer'],['staff',people[0].id,'personal-laptop'],['department',other.id,'other-printer']])await save('/api/equipment/assignments',{recipientKind,recipientId,devices:[{id,revision:0}]});
 const readerInfo=JSON.parse(py([
  'import json,sqlite3,sys,time',
  'from backend.permissions import create_user',
  'from backend.sessions import login_session',
  'from backend.mfa import code_at',
  'from backend.http_security import COOKIE_NAME',
  'result={}',
  'with sqlite3.connect(sys.argv[1]) as db:',
  ' db.execute("PRAGMA foreign_keys=ON")',
  ' db.execute("INSERT INTO departments(id,name) VALUES(?,?)",("legacy-empty","Unlinked Department"))',
  // Extra unrelated Staff ensure counts are not truncated at the first API page.
  ' for i in range(105):db.execute("INSERT INTO staff_members(first_name,last_name) VALUES(?,?)",("Fictional", "Person %03d"%i))',
  ' db.commit()',
  ' for name,sections in [("department-only",["Departments"]),("department-staff",["Departments","Staff Members"]),("department-devices",["Departments","Devices"])]:',
  '  actor=create_user(db,1,name,"Fictional-Reader-Password-2026!")',
  '  db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",(sys.argv[2],actor))',
  '  for section in sections:db.execute("INSERT INTO account_permission_overrides VALUES(?,?,?)",(actor,section,"read"))',
  '  db.commit()',
  '  token=login_session(db,name,"Fictional-Reader-Password-2026!",mfa_code=code_at(sys.argv[2],time.time()))',
  '  result[name]={"cookie":COOKIE_NAME,"token":token}',
  ' print(json.dumps(result))'
 ].join('\n'),[path.join(tmp,'inventory.sqlite3'),credentials.secret]));
 function snapshot(){return py('import sqlite3,json,sys;db=sqlite3.connect(sys.argv[1]);print(json.dumps({t:db.execute("SELECT * FROM "+t+" ORDER BY 1").fetchall() for t in ["departments","staff_members","device_assignments","inventory_devices","inventory_change_history","schema_migrations"]}))',[path.join(tmp,'inventory.sqlite3')]);}
 const before=snapshot(),page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(request.url().includes('/api/'))requests.push(request.url());});
 await page.goto(address+'/inventory#departments');await page.locator('#app[aria-busy="false"]').waitFor();
 await page.locator('[data-staff-action="department-details"]').first().waitFor();
 const columns=await page.locator('.staff-live .list-header span').allTextContents();
 assert.deepEqual(columns,['Department','Status','Membership','Availability','Manage']);
 assert.ok(await page.locator('[data-staff-action="department-add"]').isVisible());
 const open=async(id=department.id)=>{
  await page.locator('#sidebar [data-tab="departments"]').click();
  if(await page.locator('[data-staff-action="department-back"]').count())await page.locator('[data-staff-action="department-back"]').click();
  await page.locator(`[data-staff-action="department-details"][data-id="${id}"]`).click();
  await page.locator('.department-details').waitFor();
 };
 // Keyboard dismissal returns to the exact Add or Manage control without saving.
 const assertFocused=async locator=>assert.equal(await locator.evaluate(element=>document.activeElement===element),true);
 async function checkDepartmentDismissal(opener){
  for(const method of ['Escape','Close','Cancel']){
   await opener.focus();await page.keyboard.press('Enter');
   const name=page.locator('#staff-department-name');
   await name.waitFor();await assertFocused(name);
   await name.fill('Unsaved Department Name');
   const close=page.getByRole('button',{name:'Close Department editor'});
   await close.focus();await page.keyboard.press('Shift+Tab');
   await assertFocused(page.getByRole('button',{name:'Save Department',exact:true}));
   await page.keyboard.press('Tab');await assertFocused(close);
   if(method==='Escape')await page.keyboard.press('Escape');
   else {
    await (method==='Close'?close:page.getByRole('button',{name:'Cancel',exact:true})).focus();
    await page.keyboard.press('Enter');
   }
   await name.waitFor({state:'detached'});await assertFocused(opener);
   assert.equal(snapshot(),before,'Dismissing a Department editor must not save changes');
  }
 }
 await checkDepartmentDismissal(page.locator('[data-staff-action="department-add"]'));
 const manage=page.locator(`[data-staff-action="department-edit"][data-id="${department.id}"]`);
 await checkDepartmentDismissal(manage);
 // If the original button was replaced, restore focus to its matching control.
 await manage.focus();await page.keyboard.press('Enter');
 await page.locator('#staff-department-name').waitFor();
 await manage.evaluate(element=>element.replaceWith(element.cloneNode(true)));
 await page.keyboard.press('Escape');await page.locator('#staff-department-name').waitFor({state:'detached'});
 await assertFocused(manage);assert.equal(snapshot(),before);
 await open();
 await checkDepartmentDismissal(page.locator('[data-staff-action="department-edit"]'));
 assert.deepEqual(await page.getByRole('tablist',{name:'Department Details'}).getByRole('tab').allTextContents(),['Overview','Staff Members','Equipment','History']);
 assert.deepEqual(await page.locator('.department-metrics .statnum').allTextContents(),['3','1','Active']);
 assert.ok(requests.some(url=>url.includes('/api/staff-members?limit=100&offset=100')));
 assert.equal(await page.locator('[data-staff-action="department-edit"]').count(),1);
 async function checkResponsiveLayout(target,name){
  await target.evaluate(()=>window.scrollTo(0,0));await target.waitForTimeout(250);
  const geometry=await target.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth}));
  assert.ok(geometry.width<=geometry.viewport,JSON.stringify({name,...geometry}));
  if(name.startsWith('directory-')){
   const overlaps=await target.locator('.staff-live .userrow').evaluateAll(rows=>rows.filter(row=>{
    const title=row.querySelector('.username').getBoundingClientRect(),actions=row.querySelector('.actions').getBoundingClientRect();
    return title.right>actions.left&&title.bottom>actions.top&&title.top<actions.bottom;
   }).length);
   assert.equal(overlaps,0,'Department names must fit beside the existing action column');
  }
 }
 await page.locator('[data-staff-action="department-back"]').click();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:1050});
  for(const theme of ['light','dark']){await page.evaluate(theme=>caffootSetTheme(theme),theme);await checkResponsiveLayout(page,`directory-${width}-${theme}`);}
 }
 await open();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:1050});
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>caffootSetTheme(theme),theme);
   for(const [tab,label] of [['overview','Overview'],['staff','Staff Members'],['equipment','Equipment'],['history','History']]){
    await page.getByRole('tab',{name:label,exact:true}).click();
    assert.equal(await page.getByRole('tab',{name:label,exact:true}).getAttribute('aria-selected'),'true');
    assert.ok(await page.locator('#department-panel-'+tab).isVisible());
    await checkResponsiveLayout(page,`${tab}-${width}-${theme}`);
   }
  }
 }
 await page.setViewportSize({width:1440,height:1050});
 await page.getByRole('tab',{name:'Overview',exact:true}).click();
 await page.keyboard.press('End');assert.equal(await page.getByRole('tab',{name:'History',exact:true}).getAttribute('aria-selected'),'true');
 await page.keyboard.press('Home');assert.equal(await page.getByRole('tab',{name:'Overview',exact:true}).getAttribute('aria-selected'),'true');
 await page.keyboard.press('ArrowRight');assert.equal(await page.getByRole('tab',{name:'Staff Members',exact:true}).getAttribute('aria-selected'),'true');
 await page.locator(`[data-staff-action="staff-details"][data-id="${people[0].id}"]`).click();
 await page.getByRole('heading',{name:'Staff Details',exact:true}).waitFor();
 assert.equal(await page.locator('.staff-live .section-heading h2').textContent(),'Morgan Reed');
 await open();await page.getByRole('tab',{name:'Equipment',exact:true}).click();
 const equipment=page.locator('#department-panel-equipment');
 assert.ok((await equipment.innerText()).includes('Accounts Printer'));
 assert.ok(!(await equipment.innerText()).includes('Personal Laptop'));
 assert.ok(!(await equipment.innerText()).includes('Facilities Printer'));
 assert.equal(await equipment.locator('.small-table').first().locator('tbody tr').count(),1);
 const assignment=(await (await context.request.get(address+'/api/equipment/assignments?departmentId='+department.id)).json()).history[0];
 assert.ok((await equipment.innerText()).includes(new Date(assignment.assignedAt).toLocaleDateString('en-GB')));
 await equipment.getByRole('button',{name:'View Device',exact:true}).click();
 await page.getByRole('heading',{name:'Accounts Printer',exact:true}).waitFor();
 await page.keyboard.press('Escape');
 await page.getByRole('tab',{name:'History',exact:true}).click();
 assert.ok((await page.locator('#department-panel-history').innerText()).includes('Department Created'));
 assert.ok((await page.locator('#department-panel-history').innerText()).includes('Accounts Printer'));
 assert.ok(!(await page.locator('#department-panel-history').innerText()).includes('Facilities Printer'));
 assert.ok(!(await page.locator('.department-details').innerText()).includes('Simulated Permissions'));
 // Unlinked legacy records have no invented creation event.
 await open('legacy-empty');
 for(const [tab,label] of [['staff','Staff Members'],['equipment','Equipment'],['history','History']]){
  await page.getByRole('tab',{name:label,exact:true}).click();
  assert.equal(await page.locator('#department-panel-'+tab+' tbody tr').count(),0);
  await checkResponsiveLayout(page,'empty-'+tab);
 }
 for(const [name,info] of Object.entries(readerInfo)){
  const limited=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  await limited.addCookies([{name:info.cookie,value:info.token,url:address,secure:true,httpOnly:true}]);
  const reader=await limited.newPage(),calls=[];
  reader.on('request',request=>calls.push(request.url()));reader.on('pageerror',error=>errors.push(error.message));
  await reader.goto(address+'/inventory#departments');await reader.locator('#app[aria-busy="false"]').waitFor();
  await reader.locator(`[data-staff-action="department-details"][data-id="${department.id}"]`).click();
  await reader.locator('.department-details').waitFor();
  assert.equal(await reader.locator('[data-staff-action="department-edit"]').count(),0);
  const expected=name==='department-staff'?['3','Not Available','Active']:name==='department-devices'?['Not Available','1','Active']:['Not Available','Not Available','Active'];
  assert.deepEqual(await reader.locator('.department-metrics .statnum').allTextContents(),expected);
  if(name!=='department-staff')assert.ok(!calls.some(url=>url.includes('/api/staff-members')));
  if(name!=='department-devices')assert.ok(!calls.some(url=>url.includes('/api/equipment/assignments')||url.includes('/api/inventory/devices')));
  assert.ok(!(await reader.locator('.department-details').innerText()).includes('Morgan Reed')||name==='department-staff');
  await reader.evaluate(()=>caffootSetTheme('dark'));await checkResponsiveLayout(reader,name+'-390-dark');
  if(name==='department-only'){
   await reader.getByRole('tab',{name:'History',exact:true}).click();
   assert.ok((await reader.locator('#department-panel-history').innerText()).includes('No Recorded Activity Available'));
  }
  await limited.close();
 }
 assert.equal(snapshot(),before,'Read-only views must preserve existing records and history');
 // Safe deletion remains limited to an unused Department.
 await open('legacy-empty');await page.locator('[data-staff-action="department-edit"]').click();
 assert.ok(await page.locator('[data-staff-action="department-delete"]').isVisible());
 page.once('dialog',dialog=>dialog.accept());await page.locator('[data-staff-action="department-delete"]').click();
 await page.getByRole('heading',{name:'Departments',exact:true}).waitFor();
 assert.equal(await page.locator('[data-staff-action="department-details"][data-id="legacy-empty"]').count(),0);
 // Existing management still operates on the same Department and retains assignments.
 await open();await page.locator('[data-staff-action="department-edit"]').click();
 assert.equal(await page.locator('[data-staff-action="department-delete"]').count(),0);
 await page.locator('#staff-department-name').fill('Accounts Team');
 await page.locator('#staff-department-form [type="submit"]').click();
 await page.getByRole('heading',{name:'Accounts Team',exact:true}).waitFor();
 await page.locator('[data-staff-action="department-edit"]').click();
 page.once('dialog',dialog=>dialog.accept());await page.locator('[data-staff-action="department-toggle"]').click();
 await page.locator('.department-status .badge').filter({hasText:'Archived'}).waitFor();
 await page.getByRole('tab',{name:'Equipment',exact:true}).click();
 assert.ok((await page.locator('#department-panel-equipment').innerText()).includes('Accounts Printer'));
 await page.setViewportSize({width:390,height:844});await checkResponsiveLayout(page,'archived-equipment-390-dark');
 await page.locator('[data-staff-action="department-edit"]').click();
 assert.equal(await page.locator('[data-staff-action="department-toggle"]').textContent(),'Reactivate');
 page.once('dialog',dialog=>dialog.accept());await page.locator('[data-staff-action="department-toggle"]').click();
 await page.locator('.department-status .badge').filter({hasText:'Active'}).waitFor();
 const afterAssignment=(await (await context.request.get(address+'/api/equipment/assignments?departmentId='+department.id)).json()).history[0];
 assert.deepEqual(afterAssignment,assignment,'Management must retain canonical assignment history');
 // Feature-off and permission revocation are checked by the existing servers.
 py('import sqlite3,sys;db=sqlite3.connect(sys.argv[1]);db.execute("UPDATE organisation_features SET enabled=0 WHERE feature=\'devices\'");db.commit()',[path.join(tmp,'inventory.sqlite3')]);
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await open();
 assert.deepEqual(await page.locator('.department-metrics .statnum').allTextContents(),['3','Not Available','Active']);
 await page.getByRole('tab',{name:'Equipment',exact:true}).click();
 assert.equal(await page.locator('#department-panel-equipment tbody tr').count(),0);
 await checkResponsiveLayout(page,'devices-disabled-390-dark');
 assert.deepEqual(errors,[]);
 console.log('PASS: Department Details navigation, focus, permissions, data preservation and responsive layout; no page errors.');
}
return main().finally(async()=>{if(browser)await browser.close();if(server&&server.exitCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill('SIGTERM');await stopped;}});

}
async function verifyDepartmentRefreshAndHistory(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
    modal,
    mfaCode,
    root,
    address,
    python: py
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    credentials,
    tmp,
    errors,
    fixtureDirectory
  } = session;
  const out = tmp,
    folder = tmp,
    output = tmp,
    database = path.join(tmp, 'inventory.sqlite3');
  const {
    department,
    other,
    person,
    deviceId
  } = session;
  const report = {
    errors: []
  };
  page.on('pageerror', e => report.errors.push(e.message));
  const checked = message => console.log(message);
  const get = async route => {
    const r = await context.request.get(address + route);
    assert.equal(r.status(), 200, await r.text());
    return r.json();
  };
  const current = await (await context.request.get(address + '/api/session')).json(),
    headers = {
      Origin: address,
      'X-CSRF-Token': current.csrf_token
    };
  const save = async (route, data) => {
    const r = await context.request.post(address + route, {
      headers,
      data
    });
    assert.equal(r.status(), 200, await r.text());
    return r.json();
  };

  // Open a Department and perform real mutations through the shared application handlers.
  await page.evaluate(() => switchTab('departments'));
  await page.locator('[data-staff-action="department-details"][data-id="' + department.id + '"]').click();
  await page.locator('#department-tab-equipment').click();
  await page.getByText('No Current Shared Equipment', {
    exact: true
  }).waitFor();
  // Hold an old response until after the assignment's newer refresh has completed.
  let releaseOld, oldReady;
  const oldStarted = new Promise(resolve => oldReady = resolve),
    oldHeld = new Promise(resolve => releaseOld = resolve);
  let held = false;
  const assignmentRoute = '**/api/equipment/assignments?departmentId=' + department.id;
  await page.route(assignmentRoute, async route => {
    if (held) {
      await route.continue();
      return;
    }
    held = true;
    const response = await route.fetch();
    oldReady();
    await oldHeld;
    await route.fulfill({
      response
    });
  });
  const oldLoad = page.evaluate(() => window.caffootStaffDirectory.equipmentChanged());
  oldLoad.catch(() => {});
  await oldStarted;
  await page.evaluate(id => openDeviceDetailView(id), deviceId);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('[data-equipment-action="assign-device"]').click();
  await page.locator('#equipment-recipient-kind').selectOption('department');
  await page.locator('[data-department-choice][value="' + department.id + '"]').check();
  await page.locator('#equipment-assignment-form [type="submit"]').click();
  await page.locator('#equipment-assignment-form').waitFor({
    state: 'detached'
  });
  // Device Details is restored by the existing assignment workflow; close it to inspect Department data.
  await page.evaluate(() => closeModal(true));
  await page.locator('#department-tab-equipment').click();
  await page.locator('#department-panel-equipment').getByText('Fictional Shared Printer', {
    exact: true
  }).first().waitFor();
  releaseOld();
  await oldLoad;
  await page.unroute(assignmentRoute);
  assert.ok(await page.locator('#department-panel-equipment').getByText('Fictional Shared Printer', {
    exact: true
  }).count());
  await page.locator('#department-tab-history').click();
  await page.locator('#department-panel-history').getByText('Device Assigned', {
    exact: true
  }).waitFor();
  // Change shared Departments through the same Device workflow.
  await page.evaluate(id => openDeviceDetailView(id), deviceId);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('[data-equipment-action="manage-departments"]').click();
  await page.locator('[data-department-choice][value="' + other.id + '"]').check();
  await page.locator('[data-department-choice][value="' + department.id + '"]').uncheck();
  await page.locator('#equipment-assignment-form [type="submit"]').click();
  await page.locator('#equipment-assignment-form').waitFor({
    state: 'detached'
  });
  await page.evaluate(() => closeModal(true));
  await page.locator('#department-tab-equipment').click();
  await page.getByText('No Current Shared Equipment', {
    exact: true
  }).waitFor();
  // Return from the other Department; the original Department history remains retained.
  await page.locator('[data-staff-action="department-back"]').click();
  await page.locator('[data-staff-action="department-details"][data-id="' + other.id + '"]').click();
  await page.locator('#department-tab-equipment').click();
  await page.locator('#department-panel-equipment').getByText('Fictional Shared Printer', {
    exact: true
  }).first().waitFor();
  await page.evaluate(id => openDeviceDetailView(id), deviceId);
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('[data-equipment-action="return-device-stock"]').click();
  await page.locator('#stock-return-form').waitFor();
  await page.locator('#stock-return-form [type="submit"]').click();
  await page.locator('#stock-return-form').waitFor({
    state: 'detached'
  });
  await page.evaluate(() => {
    closeModal(true);
    switchTab('departments');
  });
  await page.locator('#department-tab-equipment').click();
  await page.getByText('No Current Shared Equipment', {
    exact: true
  }).waitFor();
  await page.locator('#department-tab-history').click();
  await page.locator('#department-panel-history').getByText('Device Returned', {
    exact: true
  }).first().waitFor();
  await page.evaluate(() => switchTab('staff'));
  await page.locator('[data-staff-action="staff-details"][data-id="' + person.id + '"]').click();
  await page.locator('.equipment-staff').getByText('Fictional Personal Laptop', {
    exact: true
  }).waitFor();
  await page.locator('[data-equipment-action="view-device"][data-id="correction-laptop"]').click();
  await page.locator('#device-details-tab-assigned').click();
  await page.locator('#device-details-panel-assigned .assignment-main').getByText('Morgan Reed', {
    exact: true
  }).waitFor();
  await page.evaluate(() => closeModal(true));
  const employee = await browser.newContext({
    ignoreHTTPSErrors: true
  });
  const employeeLogin = await employee.request.post(address + '/api/login', {
    headers: {
      Origin: address
    },
    data: {
      username: 'morgan.reed',
      password: 'Fictional-Password-2026!'
    }
  });
  assert.equal(employeeLogin.status(), 200, await employeeLogin.text());
  const employeePage = await employee.newPage();
  await employeePage.goto(address + '/account');
  await employeePage.locator('#app[aria-busy="false"]').waitFor();
  await employeePage.getByRole('button', {
    name: 'Open My Equipment',
    exact: true
  }).click();
  await employeePage.locator('[data-personal-equipment]').getByText('Fictional Personal Laptop', {
    exact: true
  }).waitFor();
  assert.equal(await employeePage.getByText('Fictional Shared Printer', {
    exact: true
  }).count(), 0);
  await employee.close();
  checked('Related Staff, Device and My Equipment views retain the authorised personal assignment and reflect the returned shared Device');
  checked('Department equipment and history update after assignment, shared Department reassignment and return; delayed older responses cannot replace newer data');
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await runExisting();},
async()=>{await run(verifyDepartmentRefreshAndHistory,{profile:'corrections',prepare:prepareStaffEquipment});}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});
