// User roles, account display and rack permission boundaries in isolated databases.
async function verifyUserRoles(){
// Exercise the additive Users interface against disposable HTTPS/SQLite data.
const assert=require('node:assert/strict');
const {openStaffAccount,startStaffLoginForm}=require('../fixtures/staff-account.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const browserEngine=process.env.CAFFOOT_ROLES_ENGINE||'chromium';
assert.ok(['chromium','firefox','webkit'].includes(browserEngine));
const engine=require('playwright')[browserEngine];
const root=path.resolve(__dirname,'..', '..');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-roles-ui-'));
const port=process.env.CAFFOOT_ROLES_PORT||'8080';
const address='https://127.0.0.1:'+port;
let browser,server;
const errors=[],checks=[];
function python(code,args=[]){
 const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});
 if(result.status!==0)throw Error(result.stderr);return result.stdout.trim();
}
function code(secret){return python('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',[secret]);}
async function catalogue(context){const r=await context.request.get(address+'/api/users');assert.equal(r.status(),200);return r.json();}
async function confirmedAction(context,action){
 const session=await (await context.request.get(address+'/api/session')).json();
 const options={headers:{Origin:address,'X-CSRF-Token':session.csrf_token},data:{action}};
 const preview=await context.request.post(address+'/api/users/roles/preview',options);assert.equal(preview.status(),200,await preview.text());
 const result=await context.request.post(address+'/api/users/roles/confirm',{...options,data:{action,proof:(await preview.json()).proof}});assert.equal(result.status(),200,await result.text());
}
async function checked(page,label){checks.push(label);console.log(label);}
async function waitForFeedback(page,label,includeFeedback=false){
 if(!includeFeedback)await page.waitForFunction(()=>!document.getElementById('toast')||document.getElementById('toast').classList.contains('opacity-0'));
}
async function audit(page,label,selector){
 if(!process.env.CAFFOOT_AXE_SOURCE)return;
 await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE});
 const results=await page.evaluate(selector=>axe.run(selector,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}),selector);
 // Native select arrow images can stop axe reading an otherwise solid background.
 // Record the actual text/background colours for manual-review cases as well.
 results.manualContrastChecks=await page.evaluate(incomplete=>{
  const rgb=value=>(value.match(/[\d.]+/g)||[]).map(Number);
  const luminance=colour=>colour.slice(0,3).map(value=>{value/=255;return value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4;}).reduce((total,value,index)=>total+value*[0.2126,0.7152,0.0722][index],0);
  return incomplete.filter(rule=>rule.id==='color-contrast').flatMap(rule=>rule.nodes.map(node=>{
   const element=document.querySelector(node.target[0]);let background=element;
   while(background&&rgb(getComputedStyle(background).backgroundColor)[3]===0)background=background.parentElement;
   const style=getComputedStyle(element),foreground=style.color,backdrop=getComputedStyle(background).backgroundColor;
   const first=luminance(rgb(foreground)),second=luminance(rgb(backdrop));
   return {selector:node.target[0],foreground,background:backdrop,backgroundImage:style.backgroundImage,ratio:(Math.max(first,second)+0.05)/(Math.min(first,second)+0.05),reviewReason:node.any.map(check=>check.message)};
  }));
 },results.incomplete);
 assert.ok(results.manualContrastChecks.every(check=>check.ratio>=4.5),JSON.stringify(results.manualContrastChecks));
 assert.deepEqual(results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})),[]);
}
async function confirm(page){
 const button=page.locator('[data-role-command="confirm"]');await button.click();await button.waitFor({state:'detached'});
}
// Exercise configurable IT Staff through the existing approved role dialogs.
async function verifyBuiltinRoles({page,context,address,catalogue,confirmedAction,confirm,waitForFeedback,checked}){
 const session=await (await context.request.get(address+'/api/session')).json();
 const headers={Origin:address,'X-CSRF-Token':session.csrf_token};
 let data=await catalogue(context),role=data.roles.find(role=>role.roleKey==='it_staff');
 assert.ok(role.isBuiltin&&role.enabled);assert.equal(role.accountCount,0);
 assert.deepEqual(role.grants,{Devices:'edit',IPAM:'edit',Racks:'edit','IT Assets':'edit'});
 const accounts={};
 for(const name of ['dave','tim']){
  const response=await context.request.post(address+'/api/users/create',{headers,data:{username:name,password:'Fictional-IT-Staff-Password!'}});
  assert.equal(response.status(),200,await response.text());
  const user=(await catalogue(context)).users.find(user=>user.username===name);accounts[name]=user.id;
  assert.equal(user.accessDetails.roles.length,1);assert.equal(user.accessDetails.roles[0].roleKey,'staff_member');
 }
 async function manageUser(name){await openStaffAccount(page,name,'roles');}
 for(const name of ['dave','tim']){
  await manageUser(name);
  assert.equal(await page.locator('[data-role-membership="1"]').isDisabled(),true);
  await page.locator('[data-role-membership="'+role.id+'"]').click();await page.locator('[data-role-command="confirm"]').waitFor();await confirm(page);
 }
 for(const section of ['Devices','Racks'])await confirmedAction(context,{type:'override.set',userId:accounts.dave,section,level:'read'});
 data=await catalogue(context);
 const dave=data.users.find(user=>user.id===accounts.dave),tim=data.users.find(user=>user.id===accounts.tim);
 assert.deepEqual(dave.permissions,{Devices:'read',IPAM:'edit',Racks:'read','IT Assets':'edit'});assert.deepEqual(tim.permissions,role.grants);
 assert.ok(dave.accessDetails.mfaPending&&tim.accessDetails.mfaPending);
 const login=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'tim',password:'Fictional-IT-Staff-Password!'}});
 assert.equal(login.status(),200);assert.equal((await login.json()).status,'mfa enrolment required');
 // A setup-required response must not replace the administrator's existing session.
 assert.equal((await (await context.request.get(address+'/api/session')).json()).username,session.username);
 await manageUser('dave');
 await page.locator('[data-account-tab="permissions"]').click();
 const modal=page.locator('.users-management-modal');
 assert.match(await modal.innerText(),/Individual overrides take precedence/);
 assert.deepEqual(await modal.locator('.access-grid [data-next-user-permission]').evaluateAll(selects=>selects.map(item=>item.dataset.section)),['Devices','IPAM','Racks','Staff Members','Departments','IT Assets','Suppliers','Service Desk']);
 assert.equal(await modal.getByLabel('Service Desk',{exact:true}).inputValue(),'');
 await modal.getByLabel('Service Desk',{exact:true}).scrollIntoViewIfNeeded();
 await waitForFeedback(page,'it-staff-dave-1440');
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await modal.getByLabel('Service Desk',{exact:true}).scrollIntoViewIfNeeded();
 await waitForFeedback(page,'it-staff-dave-390');
 await page.setViewportSize({width:1440,height:950});
 await page.locator('[data-action="users-close-editor"]').first().click();
 async function editor(){
  await page.locator('#sidebar [data-tab="users"]').click();
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await page.locator('[data-role-command="edit"][data-role-id="'+role.id+'"]').click();
  assert.equal(await page.locator('#role-name').getAttribute('readonly'),'');
  assert.equal(await page.locator('[data-role-command="delete"]').count(),0);
 }
 await editor();
 const serviceDeskGrant=page.locator('#role-definition-form').getByLabel('Service Desk',{exact:true});
 assert.equal(await serviceDeskGrant.inputValue(),'');
 await serviceDeskGrant.selectOption('read');
 await page.locator('#role-grant-Devices').selectOption('read');await page.locator('#role-grant-Racks').selectOption('');
 await waitForFeedback(page,'it-staff-editor-1440');
 await page.locator('[form="role-definition-form"]').click();await page.locator('[data-role-command="confirm"]').waitFor();await confirm(page);
 data=await catalogue(context);assert.deepEqual(data.users.find(user=>user.id===accounts.tim).permissions,{Devices:'read',IPAM:'edit','IT Assets':'edit','Service Desk':'read'});
 assert.deepEqual(data.users.find(user=>user.id===accounts.dave).permissions,{Devices:'read',IPAM:'edit',Racks:'read','IT Assets':'edit','Service Desk':'read'});
 await editor();await page.locator('#role-definition-form [name="enabled"]').uncheck();
 await page.locator('[form="role-definition-form"]').click();await page.locator('[data-role-command="confirm"]').waitFor();await confirm(page);
 data=await catalogue(context);assert.equal(data.roles.find(item=>item.id===role.id).enabled,false);
 assert.deepEqual(data.users.find(user=>user.id===accounts.tim).permissions,{});
 assert.ok(data.users.find(user=>user.id===accounts.tim).accessDetails.roles.some(item=>item.id===role.id&&!item.enabled));
 await editor();await page.locator('#role-definition-form [name="enabled"]').check();
 for(const section of ['Devices','IPAM','Racks','IT Assets','Service Desk'])await page.locator('#role-definition-form select[name="'+section+'"]').selectOption('');
 await page.locator('[form="role-definition-form"]').click();await page.locator('[data-role-command="confirm"]').waitFor();await confirm(page);
 assert.equal((await catalogue(context)).users.find(user=>user.id===accounts.tim).accessDetails.mfaMandatory,true);
 for(const action of [{type:'role.delete',roleId:role.id},{type:'role.update',roleId:role.id,name:'Renamed',enabled:true,grants:{}}]){
  assert.equal((await context.request.post(address+'/api/users/roles/preview',{headers,data:{action}})).status(),400);
 }
 await manageUser('tim');await page.locator('[data-role-membership="'+role.id+'"]').click();await page.locator('[data-role-command="confirm"]').waitFor();await confirm(page);
 await page.locator('[data-action="users-close-editor"]').first().click();
 assert.ok(!(await catalogue(context)).users.find(user=>user.id===accounts.tim).accessDetails.roles.some(item=>item.id===role.id));
 await confirmedAction(context,{type:'role.update',roleId:role.id,name:'IT Staff',enabled:true,grants:{Devices:'edit',IPAM:'edit',Racks:'edit','IT Assets':'edit'}});
 await page.locator('#sidebar [data-tab="users"]').click();await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
 await checked(page,'IT Staff defaults, deliberate Service Desk grants, retained overrides and mandatory MFA passed');

 await page.locator('#sidebar [data-action="tab-settings"]').click();
 await page.locator('.settings-screen .subnav [data-tab="maintenance"]').click();
 const cleanStart=page.getByRole('button',{name:'Review Clear System'});
 assert.equal(await cleanStart.isEnabled(),true);
 await waitForFeedback(page,'clean-start-1440');
 const confirmation=new Promise(resolve=>page.once('dialog',async dialog=>{
  const message=dialog.message();
  await dialog.dismiss();
  resolve(message);
 }));
 await cleanStart.click();
 const resetWarning=await confirmation;
 assert.match(resetWarning,/All operational records will be removed/);
 assert.match(resetWarning,/All Service Desk tickets, conversations, attachments and ticket history will be removed/);
 assert.match(resetWarning,/User accounts, sign-in safeguards and central Change History will be kept/);
 assert.match(resetWarning,/Database backup and restoration are handled by your Docker or volume backup application/);
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await waitForFeedback(page,'clean-start-390');
 await checked(page,'Clean Start discloses ticket and attachment removal in the existing confirmation');

 await page.evaluate(()=>{
  localStorage.setItem('caffoot_theme_preference','dark');
  caffootApplyTheme();
 });
 await page.locator('html.dark').waitFor();
 await waitForFeedback(page,'clean-start-dark-390');
 await page.setViewportSize({width:1440,height:950});
 await waitForFeedback(page,'clean-start-dark-1440');

 await page.goto(address+'/inventory#users');
 await manageUser('dave');
 await page.locator('[data-account-tab="permissions"]').click();
 await modal.getByLabel('Service Desk',{exact:true}).scrollIntoViewIfNeeded();
 await waitForFeedback(page,'it-staff-dave-dark-1440');
 await page.setViewportSize({width:390,height:844});
 await modal.getByLabel('Service Desk',{exact:true}).scrollIntoViewIfNeeded();
 await waitForFeedback(page,'it-staff-dave-dark-390');

 await page.setViewportSize({width:1440,height:950});
 await page.locator('[data-action="users-close-editor"]').first().click();
 await page.evaluate(()=>{
  localStorage.setItem('caffoot_theme_preference','light');
  caffootApplyTheme();
 });
 const inventory=await context.request.get(address+'/api/inventory/state');
 assert.equal(inventory.status(),200);
 const device=(await inventory.json()).devices.find(device=>device.type==='Desktop');
 assert.ok(device,'The Device Tickets check needs a fixture desktop');
 const ticketResponse=await context.request.post(address+'/api/service-desk/it/tickets',{headers,data:{
  equipmentKind:'device',equipmentId:device.id,categoryId:5,subject:'Shared drive will not connect',
  description:'The shared drive disconnects during the morning sign-in.'
 }});
 assert.equal(ticketResponse.status(),201,await ticketResponse.text());

 await page.locator('#sidebar [data-action="tab-devices"]').click();
 await page.locator('[data-action="select-device-section"][data-tab="inventory"]').click();
 await page.locator('[data-action="view-device"][data-id="'+device.id+'"]').first().click();
 const details=page.locator('.device-details-dialog');
 await details.waitFor();
 const tickets=details.getByRole('tab',{name:'Tickets',exact:true});
 assert.deepEqual((await details.getByRole('tab').allTextContents()).slice(0,6),
  ['Overview','Hardware','Network','Software','Location','Assigned To']);
 assert.equal(await details.getByRole('tab',{name:'Overview',exact:true}).getAttribute('aria-selected'),'true');
 assert.equal(await details.locator('#device-details-panel-overview .service-desk-equipment').count(),0);
 await tickets.focus();
 await tickets.press('Enter');
 const panel=details.getByRole('tabpanel',{name:'Tickets',exact:true});
 const linkedTicket=panel.getByRole('button',{name:/Shared drive will not connect/});
 await linkedTicket.waitFor();
 await waitForFeedback(page,'device-tickets-1440');
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{localStorage.setItem('caffoot_theme_preference','dark');caffootApplyTheme();});
 await waitForFeedback(page,'device-tickets-dark-390');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await linkedTicket.click();
 await page.locator('.service-desk-dialog').getByRole('heading',{name:'Ticket Information'}).waitFor();
 await page.keyboard.press('Escape');
 await linkedTicket.waitFor();
 assert.equal(await tickets.getAttribute('aria-selected'),'true');
 assert.ok(await tickets.evaluate(tab=>document.activeElement===tab));
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:1440,height:950});
 await page.evaluate(()=>{localStorage.setItem('caffoot_theme_preference','light');caffootApplyTheme();});
 await checked(page,'Device Details opens linked tickets on the dedicated tab and restores that tab on return');
 await page.locator('#sidebar [data-action="tab-users"]').click();
 await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
}

await (async()=>{
 try{
  const seed=spawnSync('python3',['tests/fixtures/browser_inventory.py',tmp],{cwd:root,encoding:'utf8'});assert.equal(seed.status,0,seed.stderr);
  const creds=JSON.parse(fs.readFileSync(path.join(tmp,'test-credentials.json')));
  const log=fs.openSync(path.join(tmp,'server.log'),'w');
  server=spawn('python3',['-c','from backend import server; import sys; server.PORT=int(sys.argv[1]); server.main()',port],{cwd:root,stdio:['ignore',log,log],env:{...process.env,CAFFOOT_DB_PATH:path.join(tmp,'inventory.sqlite3'),CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'}});
  browser=await engine.launch({headless:true,...(browserEngine==='chromium'?{executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined,args:['--no-sandbox']}:{})});
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
  for(let i=0;i<60;i++){try{if((await context.request.get(address+'/health')).ok())break}catch{}await new Promise(r=>setTimeout(r,100));}
  const login=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{username:creds.username,password:creds.password,mfa_code:code(creds.secret)}});assert.equal(login.status(),200);
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(address+'/inventory#users');await page.locator('#app[aria-busy="false"]').waitFor();
  if(process.env.CAFFOOT_BUILTIN_ROLES_ONLY==='1'){
   await verifyBuiltinRoles({page,context,address,catalogue,confirmedAction,confirm,waitForFeedback,checked});
   assert.deepEqual(errors,[]);return;
  }
  assert.deepEqual(await page.locator('.section-page-header .tabs button').allTextContents(),['Overview','Manage Roles']);
  assert.equal(await page.locator('.users-live .cards4 .stat').count(),4);
  assert.equal(await page.locator('.users-live .two-col>.card').count(),2);
  await waitForFeedback(page,'overview-1440');
  const staffForm=await startStaffLoginForm(page);
  await staffForm.locator('#preview-firstName').fill('Test');
  await staffForm.locator('#preview-lastName').fill('Colleague');
  await staffForm.locator('#preview-username').fill('colleague');
  await staffForm.locator('#preview-password').fill('Test-Colleague-2026!');
  await staffForm.locator('#preview-confirmPassword').fill('Different!');
  await staffForm.locator('[type="submit"]').click();
  await page.getByText('The initial passwords do not match.',{exact:true}).first().waitFor();
  assert.equal((await catalogue(context)).users.length,1);
  await staffForm.locator('#preview-confirmPassword').fill('Test-Colleague-2026!');
  await waitForFeedback(page,'add-1440');
  await staffForm.locator('[type="submit"]').click();
  await page.getByRole('heading',{name:'Staff Details'}).waitFor();
  let data=await catalogue(context),worker=data.users.find(user=>user.username==='colleague');
  assert.equal(worker.profile.firstName,'Test');assert.equal(worker.accessDetails.roles.length,1);assert.deepEqual(worker.permissions,{});
  await checked(page,'Add Staff Member confirms passwords and creates a baseline login with the shared details');
  await page.locator('#sidebar [data-tab="users"]').click();
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await page.locator('[data-role-command="create"]').click();
  await page.locator('#role-name').fill('Inventory Readers');await page.locator('#role-grant-Devices').selectOption('read');
  await page.locator('[form="role-definition-form"]').click();
  await page.locator('[data-role-command="confirm"]').waitFor();
  assert.equal((await catalogue(context)).roles.length,2);
  await waitForFeedback(page,'create-preview-1440');await audit(page,'role-preview','[data-role-layer]');await confirm(page);
  data=await catalogue(context);let role=data.roles.find(role=>role.name==='Inventory Readers');assert.ok(role);assert.equal(role.accountCount,0);
  await checked(page,'Role create uses preview then confirmation and leaves the new role unassigned');
  await openStaffAccount(page,'colleague','personal');
  assert.equal(await page.locator('#user-first-name').inputValue(),'Test');assert.ok(await page.locator('#user-first-name').isEditable());
  await page.locator('#user-first-name').fill('Updated');
  await page.locator('#user-email').fill('colleague@example.test');
  await page.locator('[data-action="users-done-editor"]').click();
  await page.locator('[data-staff-account-modal]').waitFor({state:'detached'});
  await openStaffAccount(page,'colleague');
  await audit(page,'user-additions',{include:['.role-memberships','.role-permission-summary']});
  await page.locator('[data-account-tab="roles"]').click();
  const member=page.locator('[data-role-membership="'+role.id+'"]');await member.click();
  await page.locator('[data-role-command="confirm"]').waitFor();
  assert.equal((await catalogue(context)).users.find(user=>user.id===worker.id).accessDetails.roles.length,1);
  await page.locator('[data-role-layer] [data-role-command="close"]').first().click();
  assert.ok(!await member.isChecked());assert.ok(await member.evaluate(e=>e===document.activeElement));
  await member.click();await confirm(page);
  data=await catalogue(context);worker=data.users.find(user=>user.id===worker.id);assert.equal(worker.permissions.Devices,'read');assert.ok(worker.accessDetails.mfaPending);
  const mfaWarning=page.getByText('MFA enrolment is required before wider Read/Edit access',{exact:false});
  await mfaWarning.waitFor();
  assert.equal(await mfaWarning.evaluate(warning=>warning.closest('[role="tabpanel"]').id),'account-panel-roles');
  await checked(page,'Membership cancellation saves nothing; confirmation uses live inheritance and pending MFA');
  // Give the same role to a second real test account to check shared impact.
  const adminSession=await (await context.request.get(address+'/api/session')).json();
  const secondAccount=await context.request.post(address+'/api/users/create',{headers:{Origin:address,'X-CSRF-Token':adminSession.csrf_token},data:{username:'second-colleague',password:'Second-Colleague-2026!'}});assert.equal(secondAccount.status(),200);
  const secondId=(await secondAccount.json()).id;
  await confirmedAction(context,{type:'membership.assign',roleId:role.id,userId:secondId});

  await page.locator('[data-action="users-close-editor"]').first().click();
  await page.locator('#sidebar [data-tab="users"]').click();
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await page.locator('[data-role-command="create"]').click();await page.locator('#role-name').fill('Device Editors');await page.locator('#role-grant-Devices').selectOption('edit');await page.locator('[form="role-definition-form"]').click();await confirm(page);
  const additionalRole=(await catalogue(context)).roles.find(role=>role.name==='Device Editors');
  await waitForFeedback(page,'notification-feedback-1440',true);await waitForFeedback(page,'roles-list-1440');
  await openStaffAccount(page,'colleague','roles');
  await page.locator('[data-role-membership="'+additionalRole.id+'"]').click();await confirm(page);
  let multiple=(await catalogue(context)).users.find(user=>user.id===worker.id);
  assert.equal(multiple.accessDetails.roles.length,3);assert.equal(multiple.accessDetails.sections.Devices.inherited,'edit');
  await waitForFeedback(page,'multiple-roles-1440');
  await page.locator('[data-role-membership="'+additionalRole.id+'"]').click();await confirm(page);
  multiple=(await catalogue(context)).users.find(user=>user.id===worker.id);assert.equal(multiple.accessDetails.sections.Devices.inherited,'read');
  await page.locator('[data-action="users-close-editor"]').first().click();await page.locator('#sidebar [data-tab="users"]').click();await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();await page.locator('[data-role-command="edit"][data-role-id="'+additionalRole.id+'"]').click();await page.locator('[data-role-command="delete"]').click();await confirm(page);
  await openStaffAccount(page,'colleague','permissions');
  await checked(page,'Multiple role assignments display the server-provided highest inherited grant and retain the other role when one is removed');
  const select=page.locator('#live-user-permission-Devices');assert.equal(await select.inputValue(),'');
  await select.selectOption('deny');await page.locator('[data-role-command="confirm"]').waitFor();
  // Change the real role in another request while the displayed proof is pending.
  await confirmedAction(context,{type:'role.update',roleId:role.id,name:'Renamed Readers',enabled:true,grants:{Devices:'read',IPAM:'read'}});
  await page.locator('[data-role-command="confirm"]').click();
  await page.locator('[data-role-feedback]').filter({hasText:'Nothing was saved'}).waitFor();
  assert.equal((await catalogue(context)).users.find(user=>user.id===worker.id).accessDetails.sections.Devices.override,null);
  assert.ok((await page.locator('[data-role-impact]').innerText()).includes('Renamed Readers'));
  await waitForFeedback(page,'stale-preview-1440');await page.setViewportSize({width:390,height:844});await waitForFeedback(page,'stale-preview-390');await page.setViewportSize({width:1440,height:950});await confirm(page);
  assert.equal((await catalogue(context)).users.find(user=>user.id===worker.id).accessDetails.sections.Devices.override,'deny');
  await select.selectOption('');await confirm(page);
  await checked(page,'Stale real-backend confirmation saves nothing and requires explicit renewed confirmation; Inherit removes an override');
  await page.locator('[data-account-tab="controls"]').click();
  // Exercise the full retained account controls, without changing the last administrator.
  await page.locator('[data-account-status="active"] [data-next-user-operation="active"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-next-user-operation="active"]')?.textContent==='Enable Login');
  await page.locator('[data-account-status="disabled"] [data-next-user-operation="active"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-next-user-operation="active"]')?.textContent==='Disable Login');
  const administratorAction=page.locator('[data-next-user-operation="admin"]');
  assert.equal(await administratorAction.textContent(),'Make admin');
  assert.ok(await administratorAction.isDisabled());
  assert.ok(await page.locator('[data-next-user-operation="delete"]').isEnabled());
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:950});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Document overflow at '+width);
   assert.ok(await page.locator('#user-first-name').isEditable());
   const gutter=width<=600?10:20;
   const dialog=await page.locator('.account-management-modal .modal').evaluate(element=>{
    const rect=element.getBoundingClientRect();
    return {width:rect.width,left:rect.left,right:rect.right,scrollWidth:element.scrollWidth,clientWidth:element.clientWidth};
   });
   assert.equal(Math.round(dialog.width),Math.min(980,width-2*gutter),'Responsive Manage Permissions width at '+width);
   assert.ok(dialog.left>=gutter&&dialog.right<=width-gutter,'Dialogue must fit within its screen gutters at '+width);
   assert.ok(dialog.scrollWidth<=dialog.clientWidth,'Dialogue content must not overflow horizontally at '+width);
   await page.locator('.users-modal-scroll').evaluate(element=>{element.scrollTop=0;});
   await waitForFeedback(page,'manage-'+width);
   await page.locator('[data-next-user-operation="delete"]').scrollIntoViewIfNeeded();await waitForFeedback(page,'account-controls-'+width);
  }
  const close=page.locator('[data-action="users-close-editor"]').first();await close.focus();await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),'Done');
  await page.keyboard.press('Escape');
  await page.locator('#sidebar [data-tab="users"]').click();
  await checked(page,'Retained editable profile and account controls work; desktop/mobile fit and modal keyboard containment checked');
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await page.locator('[data-role-command="edit"][data-role-id="'+role.id+'"]').click();
  await page.locator('#role-name').fill('Readers Disabled');await page.locator('[name="enabled"]').uncheck();
  const sharedPreview=page.waitForResponse(response=>response.url().endsWith('/api/users/roles/preview'));
  await page.locator('[form="role-definition-form"]').click();
  const sharedImpact=await (await sharedPreview).json();delete sharedImpact.proof;
  assert.equal(sharedImpact.accountCount,2);assert.equal(sharedImpact.users.length,2);
  await waitForFeedback(page,'shared-role-preview-1440');await confirm(page);
  data=await catalogue(context);assert.equal(data.roles.find(r=>r.id===role.id).enabled,false);
  await page.locator('[data-role-command="edit"][data-role-id="'+role.id+'"]').click();
  await page.locator('[name="enabled"]').check();await page.locator('[form="role-definition-form"]').click();await confirm(page);
  await checked(page,'Role rename, disable and re-enable retain assignments and show server-computed impact for two assigned accounts');
  const workerContext=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  const signIn=await workerContext.newPage();signIn.on('pageerror',error=>errors.push(error.message));
  await signIn.goto(address+'/setup');await signIn.locator('#username').fill('colleague');await signIn.locator('#password').fill('Test-Colleague-2026!');await signIn.locator('#submit').click();
  await signIn.locator('#enrolment:not([hidden])').waitFor();
  const secret=(await signIn.locator('#secret').textContent()).trim();assert.ok(secret.length>=16);
  assert.equal((await workerContext.request.get(address+'/api/session')).status(),401);
  const unauthenticatedInventory=await workerContext.request.get(address+'/inventory',{maxRedirects:0});
  assert.equal(unauthenticatedInventory.status(),303);
  assert.equal(unauthenticatedInventory.headers().location,'/setup#sign-in-required');
  await waitForFeedback(signIn,'required-enrolment-390');await signIn.setViewportSize({width:1440,height:950});await waitForFeedback(signIn,'required-enrolment-1440');await signIn.setViewportSize({width:390,height:844});await audit(signIn,'required-enrolment','#enrolment');await signIn.locator('#code').fill(code(secret));await signIn.locator('#submit').click();
  await signIn.getByText('MFA enrolled. Sign in again with your password and authenticator code.').waitFor();
  assert.equal(await signIn.locator('#secret').textContent(),'');assert.equal(await signIn.locator('#password').inputValue(),'');assert.equal(await signIn.locator('#code').inputValue(),'');
  assert.equal((await workerContext.request.get(address+'/api/session')).status(),401);
  await signIn.locator('#password').fill('Test-Colleague-2026!');await signIn.locator('#submit').click();await signIn.locator('#code-field:not([hidden])').waitFor();await signIn.locator('#code').fill(code(secret));
  await signIn.waitForURL('**/inventory');await signIn.locator('#app[aria-busy="false"]').waitFor();
  await checked(page,'Mandatory pre-login enrolment uses ordinary-account routes, grants no session, clears secrets and requires fresh MFA sign-in');
  await signIn.goto(address+'/account');await signIn.locator('#app[aria-busy="false"]').waitFor();
  await signIn.locator('.account-screen .subnav [data-section="security"]').click();
  assert.equal(await signIn.locator('.optional-mfa-removal').count(),0);
  const requiredSession=await (await workerContext.request.get(address+'/api/session')).json();assert.equal(requiredSession.mfa_removal_eligible,false);
  assert.equal((await workerContext.request.post(address+'/api/account/mfa/remove',{headers:{Origin:address,'X-CSRF-Token':requiredSession.csrf_token},data:{password:'Test-Colleague-2026!',code:code(secret)}})).status(),403);
  await openStaffAccount(page,'colleague','controls');
  assert.ok(await administratorAction.isDisabled());
  await page.getByText('The user must verify their email address in My Account before becoming an administrator.',{exact:true}).waitFor();
  // Issue the fixture's confirmation code directly, then verify it through the live account endpoint.
  const [token,email,challengeId]=JSON.parse(python(`
import json, sqlite3, sys
from backend.account_email import issue_email_proof
with sqlite3.connect(sys.argv[1]) as db:
    print(json.dumps(issue_email_proof(db, int(sys.argv[2]), 'verify')))
`,[path.join(tmp,'inventory.sqlite3'),String(worker.id)]));
  assert.equal(email,'colleague@example.test');
  const verification=await workerContext.request.post(address+'/api/account/email/confirm',{
   headers:{Origin:address,'X-CSRF-Token':requiredSession.csrf_token},
   data:{password:'Test-Colleague-2026!',token,challengeId},
  });
  assert.equal(verification.status(),200);
  assert.deepEqual(await verification.json(),{status:'Email verified'});
  await workerContext.close();
  await openStaffAccount(page,'colleague','controls');
  assert.ok(await administratorAction.isEnabled());
  await administratorAction.click();await page.waitForFunction(()=>document.querySelector('[data-next-user-operation="admin"]')?.textContent==='Remove admin');
  assert.ok((await catalogue(context)).users.find(user=>user.id===worker.id).isAdmin);
  await administratorAction.click();await page.waitForFunction(()=>document.querySelector('[data-next-user-operation="admin"]')?.textContent==='Make admin');
  assert.equal((await catalogue(context)).users.find(user=>user.id===worker.id).isAdmin,false);
  await page.locator('[data-action="users-close-editor"]').first().click();await page.locator('#sidebar [data-tab="users"]').click();await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await checked(page,'Promotion requires both confirmed MFA and verified email. Eligible promotion and demotion retain the existing role controls.');

  await page.locator('[data-role-command="edit"][data-role-id="'+role.id+'"]').click();await page.locator('[data-role-command="delete"]').click();await confirm(page);
  assert.ok(!(await catalogue(context)).roles.some(r=>r.id===role.id));
  await checked(page,'Role deletion uses reviewed impact and leaves accounts intact');
  await openStaffAccount(page,'second-colleague','controls');
  page.once('dialog',dialog=>dialog.accept());await page.locator('[data-next-user-operation="delete"]').click();
  await page.waitForFunction(()=>!document.querySelector('.users-management-modal'));
  await page.locator('#sidebar [data-tab="users"]').click();
  assert.deepEqual((await catalogue(context)).users.map(user=>user.username),['owner','colleague']);
  await page.locator('[data-action="select-users-section"][data-tab="roles"]').click();
  await checked(page,'Retained Delete User confirmation removes only the selected test account');

  const staffContext=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  const staff=await staffContext.newPage();const staffRequests=[];staff.on('request',request=>staffRequests.push(new URL(request.url()).pathname));staff.on('pageerror',error=>errors.push(error.message));
  await staff.goto(address+'/setup');await staff.locator('#username').fill('colleague');await staff.locator('#password').fill('Test-Colleague-2026!');await staff.locator('#submit').click();await staff.locator('#code-field:not([hidden])').waitFor();await staff.locator('#code').fill(code(secret));
  await staff.waitForURL('**/account');await staff.locator('#app[aria-busy="false"]').waitFor();
  assert.ok(!staffRequests.includes('/api/inventory/state'),'Staff account shell must not request inventory data');
  const accountSession=await (await staffContext.request.get(address+'/api/session')).json();assert.equal(accountSession.mfa_removal_eligible,true);
  for(const resource of ['/inventory','/inventory?rack-print=same-tab','/api/inventory/state','/api/users','/api/settings/email'])assert.equal((await staffContext.request.get(address+resource)).status(),403,resource);
  const anonymous=await browser.newContext({ignoreHTTPSErrors:true});
  const unauthenticatedAccount=await anonymous.request.get(address+'/account',{maxRedirects:0});
  assert.equal(unauthenticatedAccount.status(),303);
  assert.equal(unauthenticatedAccount.headers().location,'/setup#sign-in-required');
  for(const resource of ['/interface/application.js','/api/account/profile'])assert.equal((await anonymous.request.get(address+resource)).status(),401,resource);
  await anonymous.close();
  const ownerProfile = (await catalogue(context)).users.find(user => user.id === 1).profile;
  const featureSettingsUrl = address + '/api/settings/features';
  const savedFeatures = await (await context.request.get(featureSettingsUrl)).json();
  const staffHeaders = {Origin: address, 'X-CSRF-Token': accountSession.csrf_token};
  const deniedProfile = await staffContext.request.post(address + '/api/users/profile', {
   headers: staffHeaders, data: {userId: 1, profile: {firstName: 'Forbidden'}}
  });
  assert.equal(deniedProfile.status(), 403);
  const deniedFeature = await staffContext.request.post(featureSettingsUrl, {
   headers: staffHeaders,
   data: {feature: 'devices', enabled: !savedFeatures.features.devices, confirmDisable: true}
  });
  assert.equal(deniedFeature.status(), 403);
  assert.deepEqual((await catalogue(context)).users.find(user => user.id === 1).profile, ownerProfile);
  assert.deepEqual(await (await context.request.get(featureSettingsUrl)).json(), savedFeatures);
  await staff.evaluate(()=>switchTab('devices'));assert.equal(await staff.locator('.account-screen').count(),1);
  await staff.locator('.account-screen .subnav [data-section="security"]').click();
  await staff.locator('.optional-mfa-removal summary').click();
  await staff.locator('#account-mfa-removal-form [name="password"]').fill('Wrong-Password!');await staff.locator('#account-mfa-removal-form [name="code"]').fill(code(secret));await staff.locator('#account-mfa-removal-form [type="submit"]').click();
  await staff.locator('[data-mfa-removal-feedback]').filter({hasText:'forbidden'}).waitFor();assert.equal((await staffContext.request.get(address+'/api/session')).status(),200);
  await waitForFeedback(staff,'optional-removal-390');await audit(staff,'optional-removal','.optional-mfa-removal');
  await staff.setViewportSize({width:1440,height:950});await waitForFeedback(staff,'optional-removal-1440');
  await staff.evaluate(()=>caffootSetTheme('dark'));await staff.locator('.optional-mfa-removal summary').click();await waitForFeedback(staff,'optional-removal-dark-1440');await audit(staff,'optional-removal-dark','.optional-mfa-removal');
  await staff.evaluate(()=>caffootSetTheme('light'));await staff.locator('.optional-mfa-removal summary').click();await staff.setViewportSize({width:390,height:844});
  const otherStaff=await browser.newContext({ignoreHTTPSErrors:true});assert.equal((await otherStaff.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'colleague',password:'Test-Colleague-2026!',mfa_code:code(secret)}})).status(),200);
  await staff.locator('#account-mfa-removal-form [name="password"]').fill('Test-Colleague-2026!');await staff.locator('#account-mfa-removal-form [name="code"]').fill(code(secret));await staff.locator('#account-mfa-removal-form [type="submit"]').click();
  await staff.waitForURL('**/setup');await staff.getByText('MFA removed. All sessions have ended. Sign in again.').waitFor();
  assert.equal((await staffContext.request.get(address+'/api/session')).status(),401);assert.equal((await otherStaff.request.get(address+'/api/session')).status(),401);await otherStaff.close();
  await staff.locator('#username').fill('colleague');await staff.locator('#password').fill('Test-Colleague-2026!');await staff.locator('#submit').click();await staff.waitForURL('**/account');await staff.locator('#app[aria-busy="false"]').waitFor();
  await staff.locator('.account-screen .subnav [data-section="security"]').click();assert.ok(await staff.locator('#next-account-mfa-start').isVisible());
  await waitForFeedback(staff,'staff-my-account-390');await staffContext.close();
  await checked(page,'Approved /account shell permits only own-account functionality; unauthenticated access and Staff inventory/admin/other-user access are denied; optional removal verifies proofs and ends all sessions');
  await verifyBuiltinRoles({page,context,address,catalogue,confirmedAction,confirm,waitForFeedback,checked});
  if(process.env.CAFFOOT_AXE_SOURCE){
   await page.locator('[data-role-command="create"]').click();
   await audit(page,'role-editor','[data-role-layer]');
   await waitForFeedback(page,'role-editor-1440');
   await page.setViewportSize({width:390,height:844});await waitForFeedback(page,'role-editor-390');
   await page.evaluate(()=>{localStorage.setItem('caffoot_theme_preference','dark');caffootApplyTheme();});await waitForFeedback(page,'role-editor-dark-390');await audit(page,'role-editor-dark','[data-role-layer]');
   await page.evaluate(()=>{localStorage.setItem('caffoot_theme_preference','light');caffootApplyTheme();});
   await checked(page,'New role editor, preview, permission additions, required enrolment and optional removal pass targeted axe WCAG 2 A/AA and 2.1 AA checks, including dark-theme additions');
  }
  assert.deepEqual(errors,[]);
 }finally{
  if(browser)await browser.close();if(server){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}
 }
})();

}
async function verifyAccountAndRackPermissions(){
// Check own-role presentation and existing rack permissions against real HTTPS/SQLite.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..', '..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-account-racks-'));
const address='https://127.0.0.1:8080',password='Fictional-Correction-Password!';
let server,browser;
function python(source,args=[]){
 const result=spawnSync('python3',['-c',source,...args],{cwd:root,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);return result.stdout.trim();
}
const secret='JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
async function run(){
 const fixture=spawnSync('python3',['tests/fixtures/browser_inventory.py',tmp],{cwd:root,encoding:'utf8'});
 assert.equal(fixture.status,0,fixture.stderr);
 const mountedDeviceId=python(`import sqlite3,sys
from backend.permissions import create_user
from backend.inventory import reconstruct_inventory,stage_inventory
db=sqlite3.connect(sys.argv[1]);db.execute('PRAGMA foreign_keys=ON')
disabled=db.execute("INSERT INTO roles(role_key,name,enabled) VALUES('display_disabled','Disabled <Support>',0)").lastrowid
db.execute("INSERT INTO role_grants VALUES(?,'Racks','edit')",(disabled,));db.execute('INSERT INTO account_roles VALUES(1,?)',(disabled,));db.commit()
for name,racks,devices in [('rack-reader','read',None),('mixed-reader','read','edit'),('rack-editor','edit','edit'),('staff-display',None,None)]:
 user=create_user(db,1,name,sys.argv[2])
 db.execute('INSERT INTO account_roles VALUES(?,?)',(user,disabled))
 if racks:
  role=db.execute('INSERT INTO roles(role_key,name) VALUES(?,?)',(name.replace('-','_'),name.title())).lastrowid
  db.execute('INSERT INTO account_roles VALUES(?,?)',(user,role));db.execute("INSERT INTO role_grants VALUES(?,'Racks',?)",(role,racks))
  if devices:db.execute("INSERT INTO role_grants VALUES(?,'Devices',?)",(role,devices))
  db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(sys.argv[3],user))
 db.commit()
state=reconstruct_inventory(db)
state['rackAccessories']=[{'id':'display-patch','name':'Visible Patch Panel','rackId':'rack-0','type':'patch','face':'front','startU':1,'heightU':1,'portCount':24}, {'id':'display-vertical','name':'Visible Vertical PDU','rackId':'rack-0','type':'pdu_vertical','face':'front','side':'left','startU':1,'heightU':5}]
stage_inventory(db,state);db.commit()
print(next(device['id'] for device in state['devices'] if device.get('rackId')=='rack-0'))
`,[path.join(tmp,'inventory.sqlite3'),password,secret]);
 const log=fs.openSync(path.join(tmp,'server.log'),'w');
 server=spawn('python3',['-m','backend.server'],{cwd:root,stdio:['ignore',log,log],env:{...process.env,CAFFOOT_DB_PATH:path.join(tmp,'inventory.sqlite3'),CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1',CAFFOOT_PORT:'8080'}});
 browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const contexts=[];
 async function login(username,credentials={password,secret}){
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}});contexts.push(context);
  const mfa=credentials.secret?python('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',[credentials.secret]):undefined;
  const response=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{username,password:credentials.password,mfa_code:mfa}});
  assert.equal(response.status(),200,await response.text());return context;
 }
 const probe=await browser.newContext({ignoreHTTPSErrors:true});
 for(let attempt=0;attempt<60;attempt++){
  try{if((await probe.request.get(address+'/health')).ok())break;}catch{}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 await probe.close();
 for(const name of ['staff-display','rack-reader','owner']){
  const credentials=name==='owner'?JSON.parse(fs.readFileSync(path.join(tmp,'test-credentials.json'))):{password,secret:name==='staff-display'?null:secret};
  const context=await login(name,credentials),page=await context.newPage();
  await page.goto(address+'/account');await page.locator('#app[aria-busy="false"]').waitFor();
  const roles=page.locator('[aria-label="Assigned Roles"]').first();
  assert.match(await roles.innerText(),/Staff Member/);assert.match(await roles.innerText(),/Disabled <Support> \(Disabled\)/);
  if(name==='rack-reader')assert.match(await roles.innerText(),/Rack-Reader/);
  assert.equal(await page.locator('[aria-label="Assigned Roles"] img').count(),0,'Role names must be escaped');
  assert.equal(await page.locator('[aria-label="Administrator Status"]').count(),name==='owner'?2:0);
  await page.evaluate(()=>{activeAccountSection='security';renderContent();});
  assert.match(await page.locator('[aria-label="Assigned Roles"]').first().innerText(),/Staff Member/);
  if(name==='staff-display'){
   const session=await (await context.request.get(address+'/api/session')).json();
   assert.equal(session.can_enter_inventory,false);assert.equal(session.mfa_enrolled,false);
   assert.equal((await context.request.get(address+'/api/inventory/state')).status(),403);
   await page.setViewportSize({width:390,height:844});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await context.close();
 }
 console.log('PASS: My Account shows Staff Member, additional/disabled roles and separate Administrator status; Staff security unchanged');
 for(const name of ['rack-reader','mixed-reader','rack-editor']){
  const context=await login(name),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  const session=await (await context.request.get(address+'/api/session')).json();
  const before=await (await context.request.get(address+'/api/inventory/state')).json();
  assert.equal(before.racks.length,3);assert.equal(before.rackAccessories.length,2);
  await page.goto(address+'/inventory');await page.locator('#app[aria-busy="false"]').waitFor();
  await page.evaluate(()=>{switchTab('racks');v13RackSection='inventory';v13RackDetailOpen=true;selectedRackId='rack-0';activeRackTab='view';activeRackFace='front';renderContent();});
  await page.locator('.rack-elevation').waitFor();
  const visibleDevices=(before.devices||[]).filter(device=>device.rackId==='rack-0'&&(device.face||'front')==='front');
  assert.equal(await page.locator('.rack-elevation [data-rack-device]').count(),visibleDevices.length,
    'Mounted-device visibility must follow existing Devices permission');
  assert.equal(Object.hasOwn(before,'devices'),name!=='rack-reader');
  assert.equal(await page.locator('.rack-elevation [data-rack-accessory="display-patch"]').count(),1);
  assert.equal(await page.locator('.rack-elevation [data-vertical-accessory="display-vertical"]').count(),1);
  const editing=name==='rack-editor';
  const actions='[data-action="unassign-device"],[data-action="assign-device"],[data-action="edit-rack-accessory"],[data-action="delete-rack-accessory"],[data-action="place-rack-item"],[data-action="add-vertical-rack-accessory"],[data-action="mount-rack-accessory"],[data-action="edit-rack"],[data-action="delete-rack"],[data-action="correct-rack-specifications"]';
  assert.equal((await page.locator('.rack-elevation').locator(actions).filter({visible:true}).count())>0,editing);
  assert.equal((await page.locator('.rack-elevation [draggable="true"]').count())>0,editing);
  if(!editing){
   assert.ok(await page.locator('.rack-elevation span.rack-empty-state').count()>0,'Empty U positions retain their height');
   assert.equal(await page.locator('.rack-elevation button[data-vertical-accessory]').count(),0);
  }
  const request={headers:{Origin:address,'X-CSRF-Token':session.csrf_token}};
  const rack=before.racks.find(record=>record.id==='rack-0');
  const save=await context.request.post(address+'/api/inventory/record/save',{...request,data:{collection:'racks',id:rack.id,record:{...rack,name:rack.name+' Checked'}}});
  assert.equal(save.status(),editing?200:403,await save.text());
  if(editing)assert.equal((await context.request.post(address+'/api/inventory/record/save',{...request,data:{collection:'racks',id:rack.id,record:rack}})).status(),200);
  else{
   assert.equal((await context.request.post(address+'/api/inventory/record/delete',{...request,data:{collection:'rackAccessories',id:'display-patch'}})).status(),403);
   const after=await (await context.request.get(address+'/api/inventory/state')).json();
   assert.deepEqual(after.racks,before.racks);assert.deepEqual(after.rackAccessories,before.rackAccessories);assert.deepEqual(after.devices,before.devices);
  }
  const placement=await context.request.post(address+'/api/devices/edit/start',{...request,data:{deviceId:mountedDeviceId,section:'Racks'}});
  assert.equal(placement.status(),editing?200:403,await placement.text());
  if(editing)assert.equal((await context.request.post(address+'/api/devices/edit/cancel',{...request,data:{deviceId:mountedDeviceId,section:'Racks'}})).status(),200);
  await page.locator('.rack-elev-top [data-action="rack-face-rear"]').click();
  await page.waitForFunction(()=>document.querySelector('.rack-elev-top [data-action="rack-face-rear"]')?.getAttribute('aria-pressed')==='true');
  await page.locator('.rack-elev-top [data-action="rack-face-front"]').click();
  await page.waitForFunction(()=>document.querySelector('.rack-elev-top [data-action="rack-face-front"]')?.getAttribute('aria-pressed')==='true');
  assert.equal(await page.locator('.rack-elevation [data-vertical-accessory="display-vertical"]').count(),1);
  for(const tab of ['equipment','settings']){
   await page.evaluate(tab=>{activeRackTab=tab;renderContent();},tab);
   assert.equal((await page.locator('#main-content').locator(actions).filter({visible:true}).count())>0,editing,
     tab+' modifying controls follow Racks Edit');
  }
  await page.evaluate(()=>{activeRackTab='view';renderContent();});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  await context.close();console.log('PASS: '+name+' existing inventory visibility, controls and actual save/delete/placement permission boundaries');
 }
}
try { await run(); } finally {
 if(browser)await browser.close();if(server){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}
}


}

async function main(){
 await verifyUserRoles();
 if((process.env.CAFFOOT_ROLES_ENGINE||'chromium')==='chromium')await verifyAccountAndRackPermissions();
}


"use strict";

"use strict";

async function verifyPeopleOverview(session) {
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
    address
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
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';
  await page.locator('#sidebar [data-action="tab-users"]').click();
  await page.getByRole('heading', {
    name: 'Your people, at a glance'
  }).waitFor();
  assert.ok(await page.locator('#main-content .section-page-body .users-live').isVisible(), 'Approved Users overview should fill the inventory workspace');
  await page.getByText('Total users', {
    exact: true
  }).waitFor();
  await page.getByText('Administrators', {
    exact: true
  }).first().waitFor();
  await page.getByText('Accounts by role', {
    exact: true
  }).waitFor();
  await page.getByText('Authenticator enrolment', {
    exact: true
  }).waitFor();
  assert.ok(await page.locator('#main-content .section-page-header .tabs').isVisible());
  assert.equal(await page.locator('#next-account-password-form').count(), 0, 'User Management must not contain personal account settings');
  await page.locator('#sidebar [data-action="tab-users"]').click();
  assert.equal(await page.locator('#page-title').textContent(), 'Permissions');
  await openStaffAccount(page, (await (await page.request.get(address + '/api/session')).json()).username);
  const ownerWorkspace = page.locator('.users-management-modal .modal');
  assert.equal(await ownerWorkspace.evaluate(el => Math.round(el.getBoundingClientRect().width)), 980, 'Owner workspace must use the approved full-width layout');
  assert.equal(await ownerWorkspace.locator('.profile-modal-grid .input:disabled').count(), 4, 'Owner personal details must remain protected in the approved workspace');
  assert.deepEqual(await ownerWorkspace.locator('[data-next-user-operation]:disabled').evaluateAll(controls => controls.map(control => control.dataset.nextUserOperation).sort()), ['active', 'admin', 'delete', 'reset-password'], 'Owner disable, demote, delete and assisted reset controls are protected');
  await page.setViewportSize({
    width: 390,
    height: 844
  });
  assert.equal(await ownerWorkspace.locator('.profile-modal-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Approved user profile fields must stack on mobile');
  await ownerWorkspace.locator('[data-action="users-close-editor"]').first().click();
  await page.setViewportSize({
    width: 1440,
    height: 950
  });
  await page.locator('#sidebar [data-action="tab-dashboard"]').click();
  assert.equal((await state(page)).sections.Devices, true);
  console.log('Authenticated central inventory rendered');
}

"use strict";

"use strict";

async function verifyUserAccessAndReservations(session) {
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
    address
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
    errors
  } = session;
  const password = credentials?.password || 'Test-Administrator-Password-2026!';
  const sub = await state(page),
    device = sub.devices.find(d => d.name === 'browser-device');
  async function confirmPermission(page, userId, section, level) {
    await page.locator('[data-account-tab="permissions"]').click();
    // Prepare test accounts through the confirmed API while the approved Users
    // interface waits for its separately authorised integration.
    await page.evaluate(async action => {
      const session = await (await fetch('/api/session')).json();
      const headers = {
        'Content-Type': 'application/json',
        'X-CSRF-Token': session.csrf_token
      };
      const preview = await fetch('/api/users/roles/preview', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action
        })
      });
      if (!preview.ok) throw Error('Permission preview failed: ' + preview.status);
      const {
        proof
      } = await preview.json();
      const confirmation = await fetch('/api/users/roles/confirm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action,
          proof
        })
      });
      if (!confirmation.ok) throw Error('Permission confirmation failed: ' + confirmation.status);
    }, {
      type: 'override.set',
      userId,
      section,
      level
    });
  }

  // Approved acceptance: new accounts initially lack inventory access.
  const editorForm = await startStaffLoginForm(page);
  await editorForm.locator('[name="username"]').fill('editor');
  await editorForm.locator('[name="password"]').fill(password + '-Editor');
  await editorForm.locator('[name="confirmPassword"]').fill(password + '-Editor');
  await editorForm.locator('[name="firstName"]').fill('Taylor');
  await editorForm.locator('[name="lastName"]').fill('Example');
  await editorForm.locator('[name="email"]').fill('taylor@example.test');
  await editorForm.locator('button[type="submit"]').click();
  await page.getByRole('heading', {
    name: 'Staff Details'
  }).waitFor();
  await page.locator('#sidebar [data-tab="users"]').click();
  await page.locator('#main-content .section-page-header [data-action="select-users-section"][data-tab="overview"]').click();
  await page.getByText('Accounts by role', {
    exact: true
  }).waitFor();
  assert.equal(await page.locator('#main-content .users-live .statnum').nth(0).textContent(), '2');
  assert.equal(await page.locator('#main-content .users-live .statnum').nth(1).textContent(), '1');
  const editorId = await page.evaluate(async () => {
    const r = await fetch('/api/users', {
      cache: 'no-store'
    });
    if (!r.ok) throw Error('Unable to read users');
    return (await r.json()).users.find(user => user.username === 'editor')?.id;
  });
  assert.ok(Number.isInteger(editorId), 'User not saved to SQLite');
  const editorProfile = await page.evaluate(async id => {
    const r = await fetch('/api/users', {
      cache: 'no-store'
    });
    return (await r.json()).users.find(u => u.id === id)?.profile;
  }, editorId);
  assert.equal(editorProfile.firstName, 'Taylor', 'The saved Staff name must be shared with the new account');
  assert.equal(editorProfile.displayName, '', 'The combined Staff form does not set a display name');
  assert.equal(editorProfile.email, 'taylor@example.test');
  assert.equal(editorProfile.emailVerified, false, 'Adding an email must not mark it as verified');
  const second = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: {
      width: 1440,
      height: 950
    }
  });
  const editor = await second.newPage();
  editor.setDefaultTimeout(12000);
  await editor.goto(address + '/setup');
  await editor.locator('#username').fill('editor');
  await editor.locator('#password').fill(password + '-Editor');
  await editor.locator('#submit').click();
  await editor.waitForURL('**/account');
  await editor.locator('#app[aria-busy="false"]').waitFor();
  assert.ok(editor.url().endsWith('/account'), 'Staff users must reach only their approved account page');
  assert.equal((await second.request.get(address + '/inventory')).status(), 403, 'Newly created user must have no access');
  await editor.locator('.account-screen .subnav [data-section="security"]').click();
  await editor.locator('#next-account-mfa-start').waitFor();
  await editor.locator('#next-account-mfa-start [name="password"]').fill(password + '-Editor');
  await editor.locator('#next-account-mfa-start button[type="submit"]').click();
  await editor.locator('#next-account-mfa-details:not([hidden])').waitFor();
  const editorSecret = (await editor.locator('#next-account-mfa-secret').textContent()).trim();
  assert.ok(editorSecret.length >= 16, 'Editor MFA secret missing');
  await editor.waitForFunction(() => {
    const img = document.querySelector('#next-account-mfa-qr img');
    return img && img.complete && img.naturalWidth > 0;
  });
  await editor.locator('#next-account-mfa-confirm [name="code"]').fill(mfaCode(editorSecret));
  await editor.locator('#next-account-mfa-confirm button[type="submit"]').click();
  await editor.waitForURL('**/setup');
  await openStaffAccount(page, 'editor');
  await page.locator('#next-user-profile-form input[name="displayName"]').fill('Taylor Updated');
  // Finish the profile write before creating a state-bound permissions preview.
  // A concurrent profile audit entry must correctly invalidate an earlier proof.
  const [profileResponse] = await Promise.all([page.waitForResponse(response => response.url().endsWith('/api/users/profile') && response.request().method() === 'POST'), page.locator('[data-action="users-done-editor"]').click()]);
  assert.equal(profileResponse.status(), 200, 'User profile must save before permission preview');
  await page.waitForFunction(async id => {
    const r = await fetch('/api/users', {
      cache: 'no-store'
    });
    return r.ok && (await r.json()).users.find(u => u.id === id)?.profile.displayName === 'Taylor Updated';
  }, editorId);
  await page.locator('[data-staff-account-modal]').waitFor({
    state: 'detached'
  });
  await openStaffAccount(page, 'editor');
  await confirmPermission(page, editorId, 'Devices', 'edit');
  await confirmPermission(page, editorId, 'IPAM', 'read');
  await confirmPermission(page, editorId, 'Racks', 'read');
  await page.waitForFunction(async id => {
    const r = await fetch('/api/users', {
      cache: 'no-store'
    });
    return r.ok && (await r.json()).users.find(user => user.id === id)?.permissions.Devices === 'edit';
  }, editorId);
  await page.locator('#main-content .users-management-modal [data-action="users-close-editor"]').first().click();
  assert.equal(await page.locator('#main-content .users-management-modal').count(), 0, 'Closing Manage Permissions must return to Staff Details');
  await editor.locator('#username').fill('editor');
  await editor.locator('#password').fill(password + '-Editor');
  assert.ok(await editor.locator('#code-field').evaluate(el => el.hidden));
  await editor.locator('#submit').click();
  await editor.locator('#code-field:not([hidden])').waitFor();
  await editor.locator('#code').fill(mfaCode(editorSecret));
  await editor.waitForURL('**/inventory');
  await editor.locator('#app[aria-busy="false"]').waitFor();
  await editor.locator('#app .header-account').waitFor();
  await editor.waitForFunction(() => document.querySelector('#page-title')?.textContent === 'Dashboard');
  assert.equal(await editor.locator('#next-dashboard-mfa-notice').count(), 0, 'Enrolled editors must not see MFA setup guidance');
  await editor.evaluate(() => {
    appState.devices.push({
      ...appState.devices[0]
    });
    renderContent();
  });
  assert.equal(await editor.locator('#next-dashboard-inventory-health').count(), 0, 'Non-administrator editor must not see inventory health warnings');
  await editor.locator('[data-dashboard-tab="activity"]').click();
  assert.equal(await editor.getByText('Integrity issues', {
    exact: true
  }).count(), 0, 'Non-administrator editor must not see integrity health totals');
  await editor.evaluate(() => {
    appState.devices.pop();
    renderContent();
  });
  await editor.locator('#app .header-account').click();
  await editor.locator('#personal-details-form').waitFor();
  await editor.locator('[data-action="select-account-section"][data-section="security"]').first().click();
  await editor.locator('#next-account-password-form').waitFor();
  assert.equal(await editor.locator('#page-title').textContent(), 'My Account');
  await editor.locator('[data-action="tab-devices"]').click();
  assert.ok((await state(editor)).devices.some(d => d.id === device.id), 'Second authenticated browser must see the shared device');
  assert.ok(await editor.locator('#next-users-nav').evaluate(el => el.classList.contains('hidden')), 'Users management must be administrator-only');
  assert.ok(await editor.locator('#next-settings-nav').evaluate(el => el.classList.contains('hidden')), 'Settings & Data must be administrator-only');
  await editor.locator('#sidebar [data-action="tab-ipam"]').click();
  assert.ok(await editor.locator('#main-content .section-page-header [data-action="open-subnet-modal"]').isHidden());
  await editor.locator('#sidebar [data-action="tab-racks"]').click();
  assert.ok(await editor.locator('#main-content .section-page-header [data-action="open-rack-modal"]').isHidden());
  await editor.locator('#sidebar [data-action="tab-devices"]').click();
  console.log('Mixed editing and read-only section visibility passed');
  console.log('User creation, initially no access, editor MFA, permissions and shared viewing passed');

  // A second browser must read fresh SQLite inventory on navigation and on opening a record.
  await page.evaluate(() => openIpModal('10.64.20.15'));
  await page.locator('#ip-notes').fill('Remote note after editor sign-in');
  await page.locator('form[data-form-action="ip"] button[type="submit"]').click();
  await persisted(page, s => s.ipAllocations['10.64.20.15']?.notes === 'Remote note after editor sign-in', 'Remote IP note');
  await editor.locator('#sidebar [data-action="tab-ipam"]').click();
  await editor.waitForFunction(() => appState.ipAllocations['10.64.20.15']?.notes === 'Remote note after editor sign-in');
  await editor.locator('#main-content .section-page-header [data-action="select-ipam-section"][data-view="addresses"]').click();
  await editor.locator('[data-action="open-ip"][data-ip="10.64.20.15"]').waitFor();
  await page.evaluate(() => openIpModal('10.64.20.15'));
  await page.locator('#ip-notes').fill('Newer remote IP note');
  await page.locator('form[data-form-action="ip"] button[type="submit"]').click();
  await persisted(page, s => s.ipAllocations['10.64.20.15']?.notes === 'Newer remote IP note', 'Newer remote IP note');
  await editor.locator('[data-action="open-ip"][data-ip="10.64.20.15"]').click();
  await editor.locator('#ip-notes').waitFor();
  assert.equal(await editor.locator('#ip-notes').inputValue(), 'Newer remote IP note', 'Opening an IP after another user saves must not show stale notes');
  await editor.evaluate(() => closeModal(true));
  console.log('Multi-user IPAM navigation and record-opening freshness passed');

  // Simple exclusive reservation across two simultaneous browsers.
  const ownerStarted = page.waitForResponse(res => res.url().endsWith('/api/devices/edit/start'));
  await page.evaluate(id => openDeviceModal(id), device.id);
  assert.equal((await ownerStarted).status(), 200);
  await page.locator('#dev-name').waitFor();
  const competing = editor.waitForResponse(res => res.url().endsWith('/api/devices/edit/start'));
  await editor.evaluate(id => openDeviceModal(id), device.id);
  assert.notEqual((await competing).status(), 200, 'A second user must not reserve the same device');
  assert.ok((await state(editor)).devices.some(d => d.id === device.id), 'A competing edit must not prevent inventory viewing');
  const ownerCancelled = page.waitForResponse(res => res.url().endsWith('/api/devices/edit/cancel'));
  await page.evaluate(() => closeModal(true));
  assert.equal((await ownerCancelled).status(), 200);
  const editorStarted = editor.waitForResponse(res => res.url().endsWith('/api/devices/edit/start'));
  await editor.evaluate(id => openDeviceModal(id), device.id);
  assert.equal((await editorStarted).status(), 200, 'The device must be editable after the first user cancels');
  await editor.locator('#dev-name').waitFor();
  const editorCancelled = editor.waitForResponse(res => res.url().endsWith('/api/devices/edit/cancel'));
  await editor.evaluate(() => closeModal(true));
  assert.equal((await editorCancelled).status(), 200);
  await second.close();
  console.log('Two-user exclusive device edit reservations passed');
  // Staff Member alone may sign in without MFA; wider Read access requires it.
  const viewerForm = await startStaffLoginForm(page);
  await viewerForm.locator('[name="firstName"]').fill('Rowan');
  await viewerForm.locator('[name="lastName"]').fill('Viewer');
  await viewerForm.locator('[name="username"]').fill('viewer');
  await viewerForm.locator('[name="password"]').fill(password + '-Viewer');
  await viewerForm.locator('[name="confirmPassword"]').fill(password + '-Viewer');
  await viewerForm.locator('button[type="submit"]').click();
  await page.getByRole('heading', {
    name: 'Staff Details'
  }).waitFor();
  const viewerId = await page.evaluate(async () => {
    const r = await fetch('/api/users');
    return (await r.json()).users.find(u => u.username === 'viewer')?.id;
  });
  assert.ok(Number.isInteger(viewerId));
  await openStaffAccount(page, 'viewer', 'permissions');
  const blockedEdit = page.locator('[data-next-user-permission][data-user-id="' + viewerId + '"][data-section="Devices"]');
  await blockedEdit.selectOption('edit');
  await page.locator('[data-role-command="confirm"]').waitFor();
  await page.locator('[data-role-layer] [data-role-command="close"]').first().click();
  await page.waitForFunction(id => document.querySelector('[data-next-user-permission][data-user-id="' + id + '"][data-section="Devices"]')?.value === '', viewerId);
  assert.equal(await page.evaluate(async id => {
    const user = (await (await fetch('/api/users')).json()).users.find(u => u.id === id);
    return user?.permissions?.Devices || null;
  }, viewerId), null, 'Cancelling the preview must not change permissions');
  const readContext = await browser.newContext({
    ignoreHTTPSErrors: true
  });
  const viewer = await readContext.newPage();
  await viewer.goto(address + '/setup');
  await viewer.locator('#username').fill('viewer');
  await viewer.locator('#password').fill(password + '-Viewer');
  assert.ok(await viewer.locator('#code-field').evaluate(e => e.hidden));
  await viewer.locator('#submit').click();
  await viewer.waitForURL('**/account');
  await viewer.locator('#app[aria-busy="false"]').waitFor();
  assert.equal((await readContext.request.get(address + '/inventory')).status(), 403, 'Staff Member alone must not receive inventory access');
  await viewer.locator('.account-screen .subnav [data-section="security"]').click();
  await viewer.locator('#next-account-mfa-start').waitFor();
  await viewer.locator('#next-account-mfa-start [name="password"]').fill(password + '-Viewer');
  await viewer.locator('#next-account-mfa-start button[type="submit"]').click();
  await viewer.locator('#next-account-mfa-details:not([hidden])').waitFor();
  const viewerSecret = (await viewer.locator('#next-account-mfa-secret').textContent()).trim();
  await viewer.locator('#next-account-mfa-confirm [name="code"]').fill(mfaCode(viewerSecret));
  await viewer.locator('#next-account-mfa-confirm button[type="submit"]').click();
  await viewer.waitForURL('**/setup');
  for (const section of ['Devices', 'IPAM', 'Racks']) await confirmPermission(page, viewerId, section, 'read');
  await page.waitForFunction(async id => {
    const user = (await (await fetch('/api/users')).json()).users.find(u => u.id === id);
    return ['Devices', 'IPAM', 'Racks'].every(key => user?.permissions[key] === 'read');
  }, viewerId);
  await page.locator('#main-content .users-management-modal [data-action="users-close-editor"]').first().click();
  await viewer.locator('#username').fill('viewer');
  await viewer.locator('#password').fill(password + '-Viewer');
  await viewer.locator('#submit').click();
  await viewer.locator('#code-field:not([hidden])').waitFor();
  await viewer.locator('#code').fill(mfaCode(viewerSecret));
  await viewer.waitForURL('**/inventory');
  await viewer.locator('#app[aria-busy="false"]').waitFor();
  assert.equal(await viewer.locator('#next-dashboard-mfa-notice').count(), 0, 'An enrolled reader must not receive an enrolment reminder');
  await viewer.evaluate(() => {
    appState.devices.push({
      ...appState.devices[0]
    });
    renderContent();
  });
  assert.equal(await viewer.locator('#next-dashboard-inventory-health').count(), 0, 'Read-only viewer must not see inventory health warnings');
  await viewer.evaluate(() => {
    appState.devices.pop();
    renderContent();
  });
  assert.ok(await viewer.locator('#next-settings-nav').isHidden());
  assert.ok(await viewer.locator('#next-users-nav').isHidden());
  await viewer.locator('#sidebar [data-action="tab-devices"]').click();
  assert.ok(await viewer.locator('#main-content .section-page-header [data-action="open-device-modal"]').isHidden());
  await viewer.evaluate(() => openDeviceModal());
  assert.ok(await viewer.locator('#modal-container').evaluate(el => el.classList.contains('hidden')), 'Read-only users must not be able to open the Device editor');
  await viewer.locator('#sidebar [data-action="tab-ipam"]').click();
  assert.ok(await viewer.locator('#main-content .section-page-header [data-action="open-subnet-modal"]').isHidden());
  await viewer.locator('#sidebar [data-action="tab-racks"]').click();
  assert.ok(await viewer.locator('#main-content .section-page-header [data-action="open-rack-modal"]').isHidden());
  await viewer.locator('#app .header-account').click();
  await viewer.locator('#personal-details-form').waitFor();
  assert.equal(await viewer.locator('.account-screen .appearance-buttons [data-theme]').count(), 3, 'All signed-in users must retain the approved appearance controls on Account Overview');
  for (const tab of ['help', 'about']) {
    await viewer.locator('[data-action="select-account-section"][data-section="' + tab + '"]').first().click();
    assert.equal(await viewer.locator('.account-screen .subnav [data-section="' + tab + '"]').getAttribute('aria-selected'), 'true');
  }
  const denied = await viewer.evaluate(async () => {
    const session = await (await fetch('/api/session')).json();
    const result = await fetch('/api/inventory/reset', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': session.csrf_token
      },
      body: JSON.stringify({
        confirmed: true
      })
    });
    return result.status;
  });
  assert.equal(denied, 403, 'System maintenance must require administrator access');
  await readContext.close();
  console.log('Staff sign-in, required MFA for Read access, hidden editing controls and administrator-only maintenance passed');
}

"use strict";

"use strict";

async function verifyAccountSaveConcurrency(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    spawnSync
  } = require('node:child_process');
  const {
    state,
    persisted,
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
  await openStaffAccount(page, 'morgan.reed');
  const modal = page.locator('[data-staff-account-modal]');
  assert.deepEqual(await modal.getByRole('tab').allTextContents(), ['Personal Details', 'Roles', 'Permissions', 'Account Controls']);
  await page.locator('#user-display-name').fill('Unsaved Morgan');
  for (const tab of ['roles', 'permissions', 'controls', 'personal']) await modal.locator('[data-account-tab="' + tab + '"]').click();
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Unsaved Morgan');
  const additionalRole = (await get('/api/users')).roles.find(role => role.roleKey === 'it_staff');
  await modal.locator('[data-account-tab="roles"]').click();
  await modal.locator('[data-role-membership="' + additionalRole.id + '"]').click();
  await page.locator('[data-role-layer] [data-role-command="close"]').first().click();
  assert.equal((await get('/api/users')).users.find(u => u.id === person.accountId).accessDetails.roles.length, 1);
  for (let i = 0; i < 2; i++) {
    await modal.locator('[data-role-membership="' + additionalRole.id + '"]').click();
    await page.locator('[data-role-command="confirm"]').click();
    await page.locator('[data-role-layer]').waitFor({
      state: 'detached'
    });
  }
  await modal.locator('[data-account-tab="personal"]').click();
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Unsaved Morgan');
  // An immediate account change must not replace personal details which have not been saved.
  await modal.locator('[data-account-tab="controls"]').click();
  await modal.locator('[data-next-user-operation="active"]').click();
  await page.waitForFunction(() => document.querySelector('[data-next-user-operation="active"]')?.textContent === 'Enable Login');
  assert.equal(await modal.locator('[data-account-tab="controls"]').getAttribute('aria-selected'), 'true');
  await modal.locator('[data-next-user-operation="active"]').click();
  await page.waitForFunction(() => document.querySelector('[data-next-user-operation="active"]')?.textContent === 'Disable Login');
  await modal.locator('[data-account-tab="personal"]').click();
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Unsaved Morgan');
  assert.equal((await get('/api/users')).users.find(u => u.id === person.accountId).profile.displayName, '');
  await page.locator('[data-action="users-done-editor"]').click();
  await modal.waitFor({
    state: 'detached'
  });
  await openStaffAccount(page, 'morgan.reed');
  assert.equal((await get('/api/users')).users.find(u => u.id === person.accountId).profile.displayName, 'Unsaved Morgan');
  await page.waitForFunction(() => document.getElementById('toast').classList.contains('opacity-0'));
  checked('Four ordered tabs retain unsaved fields through tab and immediate account changes; Done saves Personal Details and closes after success');
  // Exercise the approved save-and-close contract without changing independent account operations.
  let writes = 0;
  const countWrites = request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/users/profile') writes++;
  };
  page.on('request', countWrites);
  const done = page.locator('[data-action="users-done-editor"]');
  const close = page.locator('[data-action="users-close-editor"]').first();
  const profile = async () => (await get('/api/users')).users.find(u => u.id === person.accountId).profile;
  const closed = async () => modal.waitFor({
    state: 'detached'
  });
  const reopen = async () => openStaffAccount(page, 'morgan.reed');
  assert.equal(await modal.getByRole('button', {
    name: 'Save Personal Details',
    exact: true
  }).count(), 0);
  assert.ok(await done.evaluate(button => button.classList.contains('primary')));
  await done.click();
  await closed();
  assert.equal(writes, 0);
  await reopen();
  await page.locator('#user-display-name').fill('Reverted');
  await page.locator('#user-display-name').fill('Unsaved Morgan');
  await done.click();
  await closed();
  assert.equal(writes, 0);
  checked('Unchanged and reverted drafts close without a profile request; Done retains the existing primary style and separate save is absent');
  for (const tab of ['personal', 'roles', 'permissions', 'controls']) {
    await reopen();
    await page.locator('#user-display-name').fill('Saved from ' + tab);
    await modal.locator('[data-account-tab="' + tab + '"]').click();
    await done.click();
    await closed();
    assert.equal((await profile()).displayName, 'Saved from ' + tab);
  }
  assert.equal(writes, 4);
  checked('Done saves changed details from each of the four tabs, then closes');
  await reopen();
  await page.locator('#user-display-name').fill('Keep this draft');
  await modal.locator('[data-account-tab="roles"]').click();
  await modal.locator('[data-role-membership="' + additionalRole.id + '"]').click();
  await page.locator('[data-role-layer] [role="dialog"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('[data-role-layer]').waitFor({
    state: 'detached'
  });
  assert.ok(await modal.locator('[role="dialog"]').isVisible());
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Keep this draft');
  await modal.locator('[data-role-membership="' + additionalRole.id + '"]').click();
  await page.locator('[data-role-command="confirm"]').click();
  await page.locator('[data-role-layer]').waitFor({
    state: 'detached'
  });
  await close.click();
  const keep = page.getByRole('button', {
      name: 'Keep Editing',
      exact: true
    }),
    discard = page.getByRole('button', {
      name: 'Discard Changes',
      exact: true
    });
  await keep.waitFor();
  assert.ok(await keep.evaluate(button => button === document.activeElement));
  await keep.press('Tab');
  assert.ok(await discard.evaluate(button => button === document.activeElement));
  await keep.click();
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Keep this draft');
  await page.keyboard.press('Escape');
  await keep.waitFor();
  await page.keyboard.press('Escape');
  await page.locator('[data-role-layer]').waitFor({
    state: 'detached'
  });
  assert.ok(await modal.locator('[role="dialog"]').isVisible());
  await page.keyboard.press('Escape');
  await discard.click();
  await closed();
  assert.equal((await profile()).displayName, 'Saved from controls');
  assert.equal(writes, 4);
  assert.ok((await get('/api/users')).users.find(u => u.id === person.accountId).accessDetails.roles.some(role => role.id === additionalRole.id));
  await reopen();
  await modal.locator('[data-account-tab="roles"]').click();
  await modal.locator('[data-role-membership="' + additionalRole.id + '"]').click();
  await page.locator('[data-role-command="confirm"]').click();
  await page.locator('[data-role-layer]').waitFor({
    state: 'detached'
  });
  await done.click();
  await closed();
  await reopen();
  await close.click();
  await closed();
  await reopen();
  await page.keyboard.press('Escape');
  await closed();
  checked('Close/Escape confirm only dirty drafts, Keep Editing receives focus, nested Escape cancels only its own dialogue and discard leaves saved data intact');
  await reopen();
  await page.locator('#user-email').fill('invalid-email');
  await modal.locator('[data-account-tab="permissions"]').click();
  await done.click();
  assert.equal(await modal.locator('[data-account-tab="personal"]').getAttribute('aria-selected'), 'true');
  assert.ok(await page.locator('#user-email').evaluate(input => input === document.activeElement));
  assert.equal(writes, 4);
  await page.locator('#user-email').fill('morgan@example.test');
  await page.locator('#user-display-name').fill('Stale draft');
  const before = await profile();
  await save('/api/users/profile', {
    userId: person.accountId,
    profile: {
      ...Object.fromEntries(['firstName', 'lastName', 'displayName', 'email', 'revision'].map(key => [key, before[key]])),
      displayName: 'Newer saved value'
    }
  });
  await modal.locator('[data-account-tab="controls"]').click();
  await done.click();
  const error = modal.locator('[data-profile-error]');
  await error.waitFor({
    state: 'visible'
  });
  assert.equal(await modal.locator('[data-account-tab="personal"]').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Stale draft');
  assert.equal((await profile()).displayName, 'Newer saved value');
  assert.match(await error.innerText(), /changed|reopen|reload|refresh/i);
  await close.click();
  await discard.click();
  await closed();
  await reopen();
  // A server rejection retains the exact editable draft and returns to Personal Details.
  await page.route('**/api/users/profile', route => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: JSON.stringify({
      error: 'Fictional save failure'
    })
  }));
  await page.locator('#user-display-name').fill('Retry retained draft');
  await modal.locator('[data-account-tab="roles"]').click();
  await done.click();
  await error.waitFor({
    state: 'visible'
  });
  assert.equal(await error.innerText(), 'Fictional save failure');
  assert.equal(await page.locator('#user-display-name').inputValue(), 'Retry retained draft');
  assert.ok(await error.evaluate(element => element === document.activeElement));
  await page.unroute('**/api/users/profile');
  checked('Hidden-tab native validation, real stale revision rejection and server failure retain the draft and reveal accessible correction feedback');
  let releaseSave, saveStarted;
  const started = new Promise(resolve => saveStarted = resolve),
    held = new Promise(resolve => releaseSave = resolve);
  await page.route('**/api/users/profile', async route => {
    saveStarted();
    await held;
    await route.continue();
  });
  await done.click();
  await started;
  assert.ok(await done.isDisabled());
  assert.ok(await close.isDisabled());
  await page.keyboard.press('Escape');
  assert.ok(await modal.locator('[role="dialog"]').isVisible());
  assert.equal(await keep.count(), 0);
  const pendingWrites = writes;
  await done.dispatchEvent('click');
  await page.locator('#next-user-profile-form').dispatchEvent('submit');
  assert.equal(writes, pendingWrites);
  releaseSave();
  await closed();
  await page.unroute('**/api/users/profile');
  assert.equal((await profile()).displayName, 'Retry retained draft');
  checked('Pending saves disable controls, ignore duplicate submit/Done and block accidental Close/Escape dismissal');
  // A confirmed write followed by a failed account refresh closes with truthful saved/reload feedback.
  await reopen();
  await page.locator('#user-display-name').fill('Committed before refresh failure');
  await page.route('**/api/users', route => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: '{"error":"Fictional refresh failure"}'
  }));
  const writesBeforeRefresh = writes;
  await done.click();
  await closed();
  await page.unroute('**/api/users');
  assert.equal(writes, writesBeforeRefresh + 1);
  assert.equal((await profile()).displayName, 'Committed before refresh failure');
  assert.match(await page.locator('#toast').innerText(), /Personal Details saved.*Reload the page/);
  await reopen();
  await done.click();
  await closed();
  assert.equal(writes, writesBeforeRefresh + 1);
  checked('Confirmed saves remain committed when refresh fails; the dialogue closes, reports saved/reload and never blindly retries');
  await openStaffAccount(page, credentials.username);
  assert.equal(await modal.locator('.profile-modal-grid input:disabled').count(), 4);
  const selfWrites = writes;
  await done.click();
  await closed();
  assert.equal(writes, selfWrites);
  checked('Own administrator Personal Details remain protected and unchanged Done does not submit');
  page.off('request', countWrites);
  await reopen();
  await page.locator('#user-display-name').fill('Morgan Support');
  await done.click();
  await closed();
  await reopen();
  await page.waitForFunction(() => document.getElementById('toast').classList.contains('opacity-0'));
  for (const width of [1440, 390]) {
    await page.setViewportSize({
      width,
      height: width === 390 ? 844 : 1000
    });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => caffootSetTheme(theme), theme);
      for (const tab of ['personal', 'roles', 'permissions', 'controls']) {
        const button = modal.locator('[data-account-tab="' + tab + '"]');
        await button.click();
        const geometry = await modal.evaluate(root => {
          const rect = e => {
            const r = e.getBoundingClientRect();
            return {
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
              bottom: r.bottom,
              right: r.right
            };
          };
          const scroll = root.querySelector('.users-modal-scroll');
          scroll.scrollTop = scroll.scrollHeight;
          return {
            viewport: {
              width: innerWidth,
              height: innerHeight
            },
            dialog: rect(root.querySelector('[role="dialog"]')),
            head: rect(root.querySelector('.modal-head')),
            tabs: rect(root.querySelector('[role="tablist"]')),
            footer: rect(root.querySelector('.account-management-footer')),
            done: rect(root.querySelector('.account-management-footer button')),
            overflow: document.documentElement.scrollWidth > innerWidth
          };
        });
        assert.ok(!geometry.overflow, JSON.stringify(geometry));
        assert.ok(geometry.done.y >= 0 && geometry.done.bottom <= geometry.viewport.height, JSON.stringify(geometry));
        assert.ok(geometry.head.y >= 0 && geometry.head.bottom <= geometry.tabs.y + 1, JSON.stringify(geometry));
        assert.ok(geometry.footer.bottom <= geometry.viewport.height, JSON.stringify(geometry));
        if (width === 1440) {
          assert.equal(Math.round(geometry.dialog.width), 980);
          if (tab === 'personal') {
            const alignment = await modal.evaluate(root => ['#user-display-name', '#user-email'].map(id => root.querySelector(id).getBoundingClientRect().y));
            assert.ok(Math.abs(alignment[0] - alignment[1]) < 1, JSON.stringify(alignment));
          }
        }
        await modal.locator('.users-modal-scroll').evaluate(e => e.scrollTop = 0);
        const name = `permissions-${tab}-${width}-${theme}.png`;
      }
    }
  }
  await page.setViewportSize({
    width: 390,
    height: 600
  });
  await modal.locator('[data-account-tab="personal"]').click();
  await page.locator('#account-tab-personal').press('End');
  assert.equal(await page.locator('#account-tab-controls').getAttribute('aria-selected'), 'true');
  await page.locator('#account-tab-controls').press('Home');
  assert.equal(await page.locator('#account-tab-personal').getAttribute('aria-selected'), 'true');
  await modal.locator('.account-management-footer button').click();
  checked('All four tabs fit desktop and narrow screens in both themes, with aligned inputs, fixed controls and keyboard tab navigation');
  await reopen();
  await page.locator('#user-display-name').fill('Session-ended draft');
  let releaseExpired, expiredStarted;
  const expiredHold = new Promise(resolve => releaseExpired = resolve),
    expiredRequest = new Promise(resolve => expiredStarted = resolve);
  await page.route('**/api/users/profile', async route => {
    expiredStarted();
    await expiredHold;
    await route.continue();
  });
  await done.click();
  await expiredRequest;
  py('import sqlite3,sys;db=sqlite3.connect(sys.argv[1]);db.execute("DELETE FROM account_sessions");db.commit()', [database]);
  releaseExpired();
  await page.waitForURL('**/setup#session-ended');
  assert.equal(await page.getByRole('button', {
    name: 'Keep Editing',
    exact: true
  }).count(), 0);
  checked('Mandatory session termination redirects to sign-in even with a dirty draft and pending save');
  assert.deepEqual(report.errors, []);
}

"use strict";

async function verifyWorkspaceAndDialogFocus(session) {
  const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
  const {
    root,
    address
  } = require('../fixtures/browser-session.cjs');
  const {
    openStaffAccount,
    startStaffLoginForm
  } = require('../fixtures/staff-account.cjs');
  const {
    page,
    context,
    browser,
    tmp,
    credentials
  } = session;
  const out = tmp,
    results = [],
    measurements = [],
    errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async tab => page.evaluate(tab => {
    closeModal(true);
    switchTab(tab);
  }, tab);
  async function dismiss() {
    await page.locator('#modal-content .app-modal-close').first().click();
    if (await page.locator('#discard-dialog').isVisible()) await page.locator('[data-action="discard-device-form-changes"]').click();
    await page.locator('#modal-container').waitFor({
      state: 'hidden'
    });
  }
  async function height(selector) {
    const el = page.locator(selector).first();
    await el.waitFor();
    const value = await el.evaluate(e => {
      if (e.classList.contains('caffoot-search-native')) e = e.nextElementSibling.querySelector('.caffoot-search-trigger');
      return {
        height: e.getBoundingClientRect().height,
        font: getComputedStyle(e).fontFamily,
        padding: getComputedStyle(e).padding,
        border: getComputedStyle(e).borderColor
      };
    });
    assert.equal(Math.round(value.height), 42, 'Approved-derived single-line height: ' + selector);
    return value;
  }
  async function checkLayout(name) {

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No document overflow: ' + name);
    const modal = page.locator('#modal-content:visible,.users-management-modal .modal').first();
    let modalBounds = null;
    if (await modal.count()) {
      modalBounds = await modal.evaluate(e => {
        const r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          viewportHeight: innerHeight
        };
      });
      assert.ok(modalBounds.y >= -1 && modalBounds.y + modalBounds.height <= modalBounds.viewportHeight + 1, 'Modal must stay within the actual viewport: ' + name);
    }
    console.log('Checked', name);
  }
  for (const width of [1440, 390]) {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 950 : 844
    });
    for (const [kind, method, args] of [['types', 'openDeviceCatalogueManager', ['type']], ['locations', 'openDeviceCatalogueManager', ['location']], ['manufacturers', 'openHardwareManufacturerManager', []], ['models', 'openHardwareModelManager', []], ['software', 'openSoftwareCatalogueEditor', []], ['services', 'openServerServiceEditor', []], ['rack', 'openRackModal', []], ['bulk-ip', 'openBulkIpModal', ['net-0']], ['ip-address', 'openIpModal', ['10.0.10.21']]]) {
      await page.evaluate(({
        method,
        args
      }) => window[method](...args), {
        method,
        args
      });
      const close = page.locator('#modal-content .app-modal-close').first();
      await close.waitFor();
      assert.equal(await close.textContent(), 'Close ×', 'Labelled header: ' + kind);
      assert.ok(await close.evaluate(e => {
        const r = e.getBoundingClientRect();
        return r.x >= 0 && r.right <= innerWidth;
      }), 'Header label must fit: ' + kind);
      await close.focus();
      await close.press('Enter');
      await page.locator('#modal-container').waitFor({
        state: 'hidden'
      });
    }
    console.log('Checked modal header coverage at', width);
    const own = await openStaffAccount(page, (await (await page.request.get(address + '/api/session')).json()).username);
    const workspace = page.locator('.users-management-modal .modal');
    assert.equal(await workspace.evaluate(e => Math.round(e.getBoundingClientRect().width)), Math.min(980, width - 20));
    assert.deepEqual(await workspace.locator('[data-next-user-operation]:disabled').evaluateAll(controls => controls.map(control => control.dataset.nextUserOperation).sort()), ['active', 'admin', 'delete', 'reset-password']);
    assert.equal(await workspace.locator('.profile-modal-grid input:disabled').count(), 4);
    await height('#user-first-name');
    await page.locator('[data-account-tab="permissions"]').click();
    for (const selector of ['[data-next-user-permission][data-section="Devices"]', '[data-next-user-permission][data-section="IPAM"]', '[data-next-user-permission][data-section="Racks"]']) await height(selector);
    if (width === 1440) {
      const rows = await workspace.locator('[data-next-user-permission]').evaluateAll(nodes => nodes.map(e => e.getBoundingClientRect().top));
      assert.ok(rows.every(y => y === rows[0]), 'Workspace permission selectors must align in their shared row');
    }
    await checkLayout('09-protected-workspace-' + width);
    await workspace.locator('.app-modal-close').click();
    assert.ok(await own.evaluate(e => document.activeElement === e), 'Header Close must return focus to Manage');
    const username = 'acceptance-viewer-' + width,
      password = 'Isolated-Acceptance-Viewer-2026!';
    const loginForm = await startStaffLoginForm(page);
    await loginForm.locator('[name="firstName"]').fill('Alex');
    await loginForm.locator('[name="lastName"]').fill('Example');
    await loginForm.locator('[name="username"]').fill(username);
    await loginForm.locator('[name="password"]').fill(password);
    await loginForm.locator('[name="confirmPassword"]').fill(password);
    await loginForm.locator('button[type="submit"]').click();
    await page.getByRole('heading', {
      name: 'Staff Details'
    }).waitFor();
    const userId = await page.evaluate(async name => (await (await fetch('/api/users')).json()).users.find(u => u.username === name).id, username);
    const manage = await openStaffAccount(page, username);
    assert.equal(await workspace.locator('.profile-modal-grid input:disabled').count(), 0);
    await page.locator('#user-display-name').fill('Acceptance Viewer');
    await page.locator('[data-action="users-done-editor"]').click();
    await page.waitForFunction(async id => (await (await fetch('/api/users')).json()).users.find(u => u.id === id).profile.displayName === 'Acceptance Viewer', userId);
    await page.locator('[data-staff-account-modal]').waitFor({
      state: 'detached'
    });
    await openStaffAccount(page, username);
    await page.locator('[data-account-tab="permissions"]').click();
    await page.locator('[data-next-user-permission][data-section="Devices"]').selectOption('read');
    await page.waitForFunction(async id => (await (await fetch('/api/users')).json()).users.find(u => u.id === id).permissions.Devices === 'read', userId);
    await checkLayout('09-manageable-workspace-' + width);
    await page.keyboard.press('Escape');
    assert.ok(await manage.evaluate(e => document.activeElement === e));
    const viewer = await context.browser().newContext({
      ignoreHTTPSErrors: true,
      viewport: {
        width,
        height: 844
      }
    });
    assert.ok((await viewer.request.post(address + '/api/login', {
      headers: {
        Origin: address
      },
      data: {
        username,
        password
      }
    })).ok());
    const viewerPage = await viewer.newPage();
    await viewerPage.goto(address + '/inventory');
    await viewerPage.locator('#app[aria-busy="false"]').waitFor();
    await viewerPage.evaluate(() => {
      switchTab('devices');
      activeDeviceDetailsTab = 'inventory';
      appState.devices = [];
      renderContent();
    });
    await viewerPage.waitForFunction(() => [...document.querySelectorAll('[data-action="open-device-modal"]')].every(e => e.disabled || e.hidden));
    await viewerPage.evaluate(() => openDeviceModal());
    assert.equal(await viewerPage.locator('#device-editor-form').count(), 0, 'Read-only users must not open the editor');
    const session = await (await viewer.request.get(address + '/api/session')).json();
    const denied = await viewer.request.post(address + '/api/devices/create', {
      headers: {
        Origin: address,
        'X-CSRF-Token': session.csrf_token
      },
      data: {
        record: {
          name: 'must-not-save'
        }
      }
    });
    assert.equal(denied.status(), 403, 'Server must reject read-only device creation');
    await viewer.close();
  }
  assert.deepEqual(errors, []);
}

const {run,prepareStaffEquipment}=require('../fixtures/browser-session.cjs');

async function runAll(){
const failures=[];
for(const check of [
async()=>{await main();},
async()=>{await run(verifyPeopleOverview,{profile:'empty'});},
async()=>{await run(verifyUserAccessAndReservations,{profile:'compatibility'});},
async()=>{await run(verifyAccountSaveConcurrency,{profile:'corrections',prepare:prepareStaffEquipment});},
async()=>{await run(verifyWorkspaceAndDialogFocus);}
]){try{await check();}catch(error){console.error(error);failures.push(error);}}
if(failures.length)throw new AggregateError(failures,'Feature browser checks failed');
}
if(require.main===module)runAll().catch(error=>{console.error(error);process.exitCode=1;});

module.exports.runNative=async function(){
await main();
};
