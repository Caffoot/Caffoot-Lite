// Exercise timeline buttons against real saved fictional events and the existing details dialog.
const assert=require('node:assert/strict');
async function verifyTimeline({page,context}){
 const address='https://127.0.0.1:8080';
 await page.goto(address+'/inventory');await page.locator('#app[aria-busy="false"]').waitFor();await page.bringToFront();
 await page.evaluate(async()=>{
  const session=await(await fetch('/api/session')).json(),device={...appState.devices.find(d=>d.name==='Hypervisor-01')};
  const post=async(path,payload)=>{const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf_token},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw Error('Fictional Audit fixture save failed');return result;};
  for(let index=0;index<12;index++){
   const reservation=await post('/api/devices/edit/start',{deviceId:device.id,section:'Devices'});
   device.notes='Fictional audit note '+index;
   await post('/api/devices/edit/save',{deviceId:device.id,revision:reservation.revision,section:'Devices',record:device});
  }
 });
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();
 for(const width of [1440,1280,390,320])for(const dark of [false,true]){
  await page.setViewportSize({width,height:844});await page.evaluate(dark=>{caffootSetTheme(dark?'dark':'light');switchTab('audit');},dark);
  await page.locator('.audit-tab[data-tab="assets"]').click();await page.locator('.asset-item').filter({hasText:'Hypervisor-01'}).click();
  const buttons=page.locator('.timeline-list [data-action="audit-view-detail"]');assert.ok(await buttons.count()>=12);
  const first=buttons.first();assert.ok((await first.getAttribute('class')).split(' ').includes('audit-row-button'));
  const style=await first.evaluate(el=>{const s=getComputedStyle(el);return {radius:s.borderRadius,padding:s.padding,background:s.backgroundColor,border:s.borderStyle,font:s.fontSize};});
  assert.notEqual(style.radius,'0px');assert.notEqual(style.border,'outset');
  await first.focus();await page.keyboard.press('Enter');await page.locator('#audit-detail-layer:not([hidden])').waitFor();
  assert.match(await page.locator('#audit-detail-lead').textContent(),/Hypervisor-01/);assert.ok(await page.locator('#audit-detail-body').getByText('owner',{exact:true}).isVisible());
  await page.locator('[data-action="audit-close-detail"]').click();assert.ok(await first.evaluate(el=>el===document.activeElement));
  await buttons.last().click();await page.locator('#audit-detail-layer:not([hidden])').waitFor();assert.match(await page.locator('#audit-detail-lead').textContent(),/Hypervisor-01/);await page.locator('[data-action="audit-close-detail"]').click();
  const overflow=await page.evaluate(()=>{
   const styled=document.documentElement.scrollWidth-innerWidth;
   const buttons=[...document.querySelectorAll('.timeline-list .audit-row-button')];
   buttons.forEach(el=>el.classList.remove('audit-row-button'));
   const unstyled=document.documentElement.scrollWidth-innerWidth;
   buttons.forEach(el=>el.classList.add('audit-row-button'));
   return {styled,unstyled};
  });
  assert.equal(overflow.styled,overflow.unstyled,'Timeline styling must not introduce document overflow');
  assert.ok(await first.evaluate(el=>el.getBoundingClientRect().right<=el.closest('.timeline-entry').getBoundingClientRect().right+1));
 }
 console.log('Audit timeline: eight layout/theme cases, twelve saved events, keyboard/click/details/focus passed.');
}

async function verifyHistoryDetails(wordingOnly){
// Verify persisted Audit history and permission-filtered details.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..', '..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-audit-details-'));
const address='https://127.0.0.1:'+(process.env.CAFFOOT_BATCH4_PORT||'8118'),database=path.join(tmp,'inventory.sqlite3');
let server,browser;
function py(code,...args){const r=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();}
const stored=()=>JSON.parse(py('import sqlite3,json,sys;db=sqlite3.connect(sys.argv[1]);print(json.dumps(db.execute("SELECT id,record_json FROM inventory_change_history ORDER BY id").fetchall()))',database));
async function main(){
 const seed=spawnSync('python3',['tests/visual_fixtures.py',tmp],{cwd:root,encoding:'utf8'});assert.equal(seed.status,0,seed.stderr);
 const credentials=JSON.parse(fs.readFileSync(path.join(tmp,'test-credentials.json')));
 py("import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n db.execute(\"UPDATE organisation_features SET enabled=1 WHERE feature IN ('suppliers','it_assets')\")",database);
 const log=fs.openSync(path.join(tmp,'server.log'),'w');
 server=spawn('python3',['-c','import backend.server as s;import sys;s.PORT=int(sys.argv[1]);s.main()',new URL(address).port],{cwd:root,stdio:['ignore',log,log],env:{...process.env,CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'}});
 fs.closeSync(log);
 browser=await require('playwright').chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000},locale:'en-GB',acceptDownloads:true});
 let healthy=false;
 for(let i=0;i<60;i++){try{if((await context.request.get(address+'/health',{timeout:750})).ok()){healthy=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(healthy,fs.readFileSync(path.join(tmp,'server.log'),'utf8'));
 const code=py('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',credentials.secret);
 const login=await context.request.post(address+'/api/login',{headers:{Origin:address},data:{username:credentials.username,password:credentials.password,mfa_code:code}});
 assert.equal(login.status(),200,await login.text());
 const session=await (await context.request.get(address+'/api/session')).json(),headers={Origin:address,'X-CSRF-Token':session.csrf_token};
 const save=async(route,data)=>{const r=await context.request.post(address+route,{headers,data});assert.equal(r.status(),200,await r.text());return r.json();};
 const company=name=>({name,website:'',description:'',address:{address:'',city:'',postcode:'',country:''},categoryIds:[]});
 const supplier=await save('/api/suppliers',{operation:'supplier.save',data:company('Northlight Ltd')});
 await save('/api/devices/create',{record:{id:'audit-477-laptop',name:'AST-LAP-014',type:'Laptop'},supplier:{id:supplier.id}});
 const first=stored();
 assert.ok(first.some(([,raw])=>{const e=JSON.parse(raw);return e.reason==='Equipment Supplier association'&&e.changes[0].after?.supplierName==='Northlight Ltd';}));
 await save('/api/suppliers',{operation:'supplier.save',data:company('Northlight Services'),supplierId:supplier.id,revision:supplier.revision});
 assert.deepEqual(stored().slice(0,first.length),first);
 // Persist representative historical fixture records; no synthetic UI or response.
 const event=(kind,label,before,after,fields,reason='Inventory saved')=>({at:'2026-11-26T09:00:00Z',actor:'Fictional Administrator',outcome:'Succeeded',reason,omitted:0,changes:[{kind,action:'Updated',label,fields,before,after}]});
 const legacy=event('Device','Legacy Laptop',{deviceId:'legacy-laptop',supplierId:null,supplierText:''},{deviceId:'legacy-laptop',supplierId:supplier.id,supplierText:''},['Supplier'],'Equipment Supplier association');
 legacy.changes[0].recordSubject={kind:'Device',id:'legacy-laptop',name:'Legacy Laptop'};
 const fixtures=[legacy,
 event('Device','Recorded Device Example',{deviceId:'demo',primaryIp:'192.0.2.10',assetTag:'',status:'Active'},{deviceId:'demo',primaryIp:'192.0.2.20',assetTag:'LAB-100',status:'Active'},['primaryIp','assetTag']),
 event('IPAM','Recorded IPAM Example',{reservedForDeviceId:'old'},{reservedForDeviceId:'new'},['reservedForDeviceId']),
 event('Rack','Recorded Rack Example',{heightU:24},{heightU:42},['heightU']),
 event('Staff Member','Recorded Staff Example',{Active:true,Department:'old'},{Active:false,Department:'new'},['Active','Department']),
 event('Department','Recorded Department Example',{name:'Old Department',archived:false},{name:'New Department',archived:false},['name']),
 event('Role','Recorded Role Example',{'Roles and permissions':{name:'Old Role'}},{'Roles and permissions':{name:'New Role'}},['Roles and permissions']),
 event('Security','Recorded Security Example',{'MFA status':'Not enrolled'},{'MFA status':'Enabled'},['MFA status']),
 event('Settings','Recorded Settings Example',{enabled:false},{enabled:true},['enabled']),
 event('Device','Recorded Value Example',{a:null,b:'',c:false,d:0,same:'context'},{a:'',b:null,c:0,d:false,extra:'<script>fictional</script>',same:'context'},['a','b','c','d','extra']),
 event('Device','Recorded Structured Example',{sampleDetails:{enabled:false,items:[{name:'Old item'}],empty:[]}},{sampleDetails:{enabled:true,items:[{name:'New item'}],empty:{}}},['sampleDetails']),
  event('Device','Recorded One-sided Example',null,{deviceId:'one-sided'},['deviceId']),
 event('Device','Recorded Empty Missing Example',{},undefined,['deviceId']),
 event('Device','Recorded Empty Groups Example',{},{},['deviceId']),
 event('Device','Recorded Empty Populated Example',{},{deviceId:'populated'},['deviceId']),
 event('Device','Recorded No-diff Example',{deviceId:'unchanged'},{deviceId:'unchanged'},['deviceId'])];
 py('import sqlite3,json,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n db.executemany("INSERT INTO inventory_change_history(record_json) VALUES(?)",[(json.dumps(e),) for e in json.loads(sys.argv[2])])',database,JSON.stringify(fixtures));
 const access=(override,effective)=>({roles:[{id:7,name:'Fictional Technician',enabled:true,grants:{Devices:'read'}}],sections:{Devices:{sources:[{roleId:7,level:'read'}],inherited:'read',override,effective,featureEnabled:true,canRead:effective!==null,canEdit:effective==='edit'}},active:true,isAdmin:false});
 const permissionEvents=[
   event('Account','Fictional override example',{'Roles and permissions':access(null,'read')},{'Roles and permissions':access('edit','edit')},['Roles and permissions'],'Roles or individual permissions changed'),
   event('Role','Fictional role grant example',{'Roles and permissions':{id:7,name:'Fictional Technician',enabled:true,grants:{Devices:'read',IPAM:'read'}}},{'Roles and permissions':{id:7,name:'Fictional Technician',enabled:true,grants:{Devices:'edit',IPAM:'read'}}},['Roles and permissions'],'Roles or individual permissions changed'),
   event('Account','Fictional membership example',{'Roles and permissions':{roles:[],sections:{}}},{'Roles and permissions':{roles:[{id:7,name:'Fictional Technician',enabled:true,grants:{Devices:'read'}}],sections:{}}},['Roles and permissions'],'Roles or individual permissions changed'),
   event('Account','Fictional invalid permission level',{'Roles and permissions':{sections:{Devices:{override:null}}}},{'Roles and permissions':{sections:{Devices:{override:'__proto__'}}}},['Roles and permissions'],'Roles or individual permissions changed'),
   event('Account','Fictional malformed access',{'Roles and permissions':{sections:{Devices:[]}}},{'Roles and permissions':{sections:{Devices:'invalid'}}},['Roles and permissions'],'Roles or individual permissions changed'),
   event('Device','Fictional historical Department change',undefined,{assignmentId:1,addedDepartmentIds:['department-old'],removedDepartmentIds:['department-removed']},['Assignment'],'Device Departments changed'),
   event('Device','Fictional named Department change',undefined,{assignmentId:1,addedDepartmentIds:['department-new'],removedDepartmentIds:['department-old'],addedDepartments:[{id:'department-new',name:'Fictional Facilities'}],removedDepartments:[{id:'department-old',name:'Fictional Operations'}]},['Assignment'],'Device Departments changed')];
 py('import sqlite3,json,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n db.executemany("INSERT INTO inventory_change_history(record_json) VALUES(?)",[(json.dumps(e),) for e in json.loads(sys.argv[2])])',database,JSON.stringify(permissionEvents));
 const original=stored();
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(address+'/inventory');await page.locator('#app[aria-busy="false"]').waitFor();
 await page.evaluate(()=>{caffootSetTheme('light');switchTab('audit');});
 await page.getByRole('heading',{name:'Audit Trail',exact:true}).waitFor();
 const body=page.locator('#audit-detail-body'),technical=body.locator('details');
 const summary=technical.locator('summary');
 const mainRows=body.locator(':scope > .diff-row');
 const mainText=()=>mainRows.evaluateAll(rows=>rows.map(row=>row.innerText).join('\\n'));
 async function open(label,reason){
   let row=page.locator('tr[data-audit-index]').filter({hasText:label});
   if(reason)row=row.filter({hasText:reason});
   const trigger=row.first().getByRole('button',{name:'View Details'});await trigger.click();
   await page.locator('#audit-detail-layer:not([hidden])').waitFor();
   assert.equal(await technical.evaluate(el=>el.open),false);
   return trigger;
 }
 async function close(trigger){
   await page.keyboard.press('Escape');await page.locator('#audit-detail-layer').waitFor({state:'hidden'});
   assert.ok(await trigger.evaluate(el=>el===document.activeElement));
 }
 async function verifyDialogWidth(){
   const modal=page.locator('#audit-detail-layer .audit-modal');
   for(const viewport of [{width:1440,height:1000},{width:730,height:844},{width:390,height:844}]){
     await page.setViewportSize(viewport);
     for(const theme of ['light','dark']){
       await page.evaluate(theme=>caffootSetTheme(theme),theme);
       const widthTrigger=await open('Legacy Laptop','Equipment Supplier association');
       await summary.focus();await page.keyboard.press('Enter');assert.equal(await technical.evaluate(el=>el.open),true);
       await modal.waitFor({state:'visible'});
       const geometry=await modal.evaluate(el=>{
         const r=el.getBoundingClientRect(),layer=el.closest('.modal-layer'),style=getComputedStyle(layer);
         return {width:r.width,left:r.left,right:r.right,viewport:innerWidth,available:layer.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),maxWidth:getComputedStyle(el).maxWidth};
       });
       assert.ok(geometry.available>0&&geometry.width>0,JSON.stringify({viewport,theme,geometry}));
       const expected=Math.min(viewport.width>730?850:470,geometry.available);
       assert.ok(Math.abs(geometry.width-expected)<=1,JSON.stringify({viewport,theme,expected,geometry}));
       assert.ok(geometry.left>=0&&geometry.right<=viewport.width+1,JSON.stringify(geometry));
       assert.equal(geometry.maxWidth,viewport.width>730?'850px':'470px');
       await close(widthTrigger);
     }
   }
   await page.setViewportSize({width:1440,height:1000});
   await page.evaluate(()=>caffootSetTheme('light'));
   console.log('Audit dialogue width: 850px desktop, existing narrow width preserved, light and dark verified.');
 }
 if(wordingOnly){
   const unavailable='No paired before-and-after values are available for this event.';
   let wordingTrigger=await open('Recorded One-sided Example');
   await body.getByText(unavailable,{exact:true}).waitFor();
   await close(wordingTrigger);
   wordingTrigger=await open('Recorded No-diff Example');
   await body.getByText('No differing before-and-after values were captured for this event.',{exact:true}).waitFor();
   await close(wordingTrigger);
    const readerPassword=require('node:crypto').randomBytes(24).toString('hex')+'Aa1!';
   const readerId=Number(py("import sqlite3,sys\nfrom backend.permissions import create_user\nwith sqlite3.connect(sys.argv[1]) as db:\n reader=create_user(db,1,'audit-wording-reader',sys.argv[3])\n db.execute(\"UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?\",(sys.argv[2],reader))\n db.execute(\"INSERT INTO account_permission_overrides VALUES(?,'Devices','read')\",(reader,))\n print(reader)",database,credentials.secret,readerPassword));
   assert.ok(readerId>0);
   const reader=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000},locale:'en-GB'});
   try{
     const readerCode=py('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',credentials.secret);
     const logged=await reader.request.post(address+'/api/login',{headers:{Origin:address},data:{username:'audit-wording-reader',password:readerPassword,mfa_code:readerCode}});
     assert.equal(logged.status(),200,await logged.text());
     const restricted=await reader.newPage();restricted.on('pageerror',e=>errors.push(e.message));
     await restricted.goto(address+'/inventory');await restricted.locator('#app[aria-busy="false"]').waitFor();
     await restricted.evaluate(()=>{caffootSetTheme('light');switchTab('audit');});
     await restricted.getByRole('heading',{name:'Audit Trail',exact:true}).waitFor();
     const association=restricted.locator('tr[data-audit-index]').filter({hasText:'AST-LAP-014'}).filter({hasText:'Recorded change'}).first();
     await association.getByRole('button',{name:'View Details'}).click();
     const restrictedBody=restricted.locator('#audit-detail-body');
     await restrictedBody.getByText(unavailable,{exact:true}).waitFor();
     await restrictedBody.locator('summary').click();
     assert.doesNotMatch(await restrictedBody.innerText(),/Northlight Ltd|Northlight Services|supplierName/);
     assert.equal(await restrictedBody.locator(':scope > .diff-row').count(),0);
   }finally{await reader.close();}
   assert.deepEqual(stored().slice(0,original.length),original);
   assert.deepEqual(errors,[]);
   console.log('Unavailable values wording verified for one-sided and genuinely restricted history; no-difference wording unchanged.');
   return;
 }
 let finalTrigger=await open('Fictional override example');
 assert.equal(await mainRows.count(),3);assert.match(await mainText(),/Individual override — Devices\s+Inherit from roles\s+Edit/);
 assert.match(await mainText(),/Effective access — Devices\s+Read\s+Edit/);assert.doesNotMatch(await mainText(),/Fictional Technician|Account active|\{/);
 await summary.click();
  const permissionContext=await technical.innerText();
  assert.match(permissionContext,/Individual override\s+Inherit from roles\s+Edit/);
  assert.match(permissionContext,/Effective access\s+Read\s+Edit/);
  assert.match(permissionContext,/Fictional Technician/);
  assert.doesNotMatch(permissionContext,/\{"|\[\{|\[object Object\]|"override":/);
  await close(finalTrigger);
 finalTrigger=await open('Fictional Technician','Roles or individual permissions changed');assert.equal(await mainRows.count(),1);assert.match(await mainText(),/Role grant — Devices\s+Read\s+Edit/);await close(finalTrigger);
 finalTrigger=await open('Fictional membership example');assert.equal(await mainRows.count(),1);assert.match(await mainText(),/Role membership.*Fictional Technician/);await close(finalTrigger);
 finalTrigger=await open('Fictional invalid permission level');assert.match(await mainText(),/unsupported format/);assert.doesNotMatch(await mainText(),/\[object Object\]|__proto__/);await close(finalTrigger);
 finalTrigger=await open('Fictional malformed access');assert.doesNotMatch(await mainText(),/\{|\[|invalid/);assert.match(await mainText(),/unsupported format/);await close(finalTrigger);
 finalTrigger=await open('Fictional historical Department change');assert.equal(await mainRows.count(),2);assert.match(await mainText(),/Department added/);assert.match(await mainText(),/Department removed/);assert.match(await mainText(),/Historical name not recorded \(Department reference department-old\)/);assert.match(await mainText(),/Historical name not recorded \(Department reference department-removed\)/);await close(finalTrigger);
 finalTrigger=await open('Fictional named Department change');assert.equal(await mainRows.count(),2);assert.match(await mainRows.nth(0).innerText(),/^Department added\s+Not assigned\s+Fictional Facilities\s*$/);assert.match(await mainRows.nth(1).innerText(),/^Department removed\s+Fictional Operations\s+Not assigned\s*$/);assert.doesNotMatch(await mainText(),/assignmentId|DepartmentIds|department-new|department-old|Department reference|\{/);await summary.click();assert.match(await technical.innerText(),/Added Departments/);assert.match(await technical.innerText(),/Fictional Facilities/);assert.match(await technical.innerText(),/Fictional Operations/);assert.match(await technical.innerText(),/department-new/);assert.match(await technical.innerText(),/department-old/);assert.doesNotMatch(await technical.innerText(),/\{"|\[\{|\[object Object\]/);await close(finalTrigger);
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
   await page.setViewportSize(viewport);
   for(const theme of ['light','dark']){
     await page.evaluate(theme=>caffootSetTheme(theme),theme);
     finalTrigger=await open('Fictional override example');
     const geometry=await body.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,viewport:innerWidth}));
     assert.ok(geometry.scroll<=geometry.width+1&&geometry.left>=0&&geometry.right<=geometry.viewport,JSON.stringify(geometry));
     await close(finalTrigger);
   }
 }
 await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>caffootSetTheme('light'));
 console.log('Final Audit correction: overrides/effective access, role grants/membership, malformed values, named/historical Department additions/removals, light/dark responsive rendering verified.');
 let trigger=await open('AST-LAP-014','Equipment Supplier association');
 assert.equal(await mainRows.count(),1);assert.match(await mainText(),/Supplier\s+Not assigned\s+Northlight Ltd/);
 assert.doesNotMatch(await mainText(),/Northlight Services|deviceId|supplierId/);
 await close(trigger);
 trigger=await open('Legacy Laptop','Equipment Supplier association');
 assert.match(await mainText(),/Historical name not recorded/);
 assert.doesNotMatch(await mainText(),/Northlight Services/);
 await summary.focus();await page.keyboard.press('Enter');assert.equal(await technical.evaluate(el=>el.open),true);
 assert.match(await technical.innerText(),/Internal Record ID/);
 assert.match(await technical.innerText(),/Record Name Source/);
 assert.match(await technical.innerText(),/Device Reference/);
 assert.match(await technical.innerText(),/Supplier/);
 assert.match(await technical.innerText(),/Supplier Name/);
 await close(trigger);
 await verifyDialogWidth();
 trigger=await open('Recorded Device Example');
 assert.equal(await mainRows.count(),2);
 assert.match(await mainText(),/Primary IP Address/);assert.match(await mainText(),/Asset Tag/);
 assert.doesNotMatch(await mainText(),/Device Reference|Status/);
 await close(trigger);
 {
 for(const [label,field] of [['Recorded IPAM Example','Reserved For Device Reference'],['Recorded Rack Example','Height (U)'],['Recorded Staff Example','Department Reference'],['Recorded Department Example','Name'],['Recorded Role Example','Roles and permissions'],['Recorded Security Example','MFA status'],['Recorded Settings Example','Enabled']]){
   trigger=await open(label);assert.ok((await mainText()).includes(field));await close(trigger);
 }
 trigger=await open('Recorded Value Example');const values=await mainRows.allTextContents();
 for(const text of ['Null (recorded)','Empty (recorded)','False','0','Not recorded','<script>fictional</script>'])assert.ok(values.join(' ').includes(text),text);
 assert.equal(await body.locator('script').count(),0);assert.doesNotMatch(values.join(' '),/context/);
 await close(trigger);
 trigger=await open('Recorded Structured Example');
  assert.match(await mainText(),/Sample Details — Enabled\s+False\s+True/);
  assert.match(await mainText(),/Items — Item 1 — Name\s+Old item\s+New item/);
  assert.match(await mainText(),/Empty list \(recorded\)\s+Empty group \(recorded\)/);
  await summary.click();assert.doesNotMatch(await body.innerText(),/\{"|\[\{|\[object Object\]/);
  await close(trigger);
  trigger=await open('Recorded One-sided Example');assert.equal(await mainRows.count(),0);await body.getByText('No paired before-and-after values are available for this event.',{exact:true}).waitFor();await summary.click();assert.match(await technical.innerText(),/Recorded value\s+Null \(recorded\)\s+Recorded group/);assert.match(await technical.innerText(),/Device Reference\s+Not recorded\s+one-sided/);assert.doesNotMatch(await technical.innerText(),/\{"|\[\{|\[object Object\]/);await close(trigger);
  for(const [label,expected] of [
    ['Recorded Empty Missing Example',/Recorded value\s+Empty group \(recorded\)\s+Not recorded/],
    ['Recorded Empty Groups Example',/Recorded value\s+Empty group \(recorded\)\s+Empty group \(recorded\)/],
    ['Recorded Empty Populated Example',/Recorded value\s+Empty group \(recorded\)\s+Recorded group/]
  ]){
    trigger=await open(label);await summary.click();assert.match(await technical.innerText(),expected);
    if(label==='Recorded Empty Populated Example')assert.match(await technical.innerText(),/Device Reference\s+Not recorded\s+populated/);
    await close(trigger);
  }
 trigger=await open('Recorded No-diff Example');assert.equal(await mainRows.count(),0);await summary.click();assert.match(await technical.innerText(),/unchanged/);await close(trigger);
 const downloaded=page.waitForEvent('download');await page.locator('[data-action="export-audit"]').click();
 const json=JSON.parse(fs.readFileSync(await (await downloaded).path(),'utf8'));
 for(const [,raw] of original)assert.ok(json.events.some(e=>JSON.stringify(e)===JSON.stringify(JSON.parse(raw))));
 }
 assert.deepEqual(stored().slice(0,original.length),original);assert.deepEqual(errors,[]);
 console.log('Audit Details: event-time name, legacy fallback, readable context, representative labels, null/empty/false/zero, escaping, keyboard/focus, immutable history and JSON export verified.');
}
try { await main(); } finally {if(browser)await browser.close();if(server&&server.exitCode===null&&server.signalCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill('SIGKILL');await stopped;}fs.rmSync(tmp,{recursive:true,force:true});}

}

async function main(){
 await verifyHistoryDetails(false);
 await verifyHistoryDetails(true);
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports=verifyTimeline;
