// Optional feature access, persistence and cross-feature behaviour.
async function verifyFeatureAccess(){
// Focused feature navigation and essential administration against local HTTPS/SQLite.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','..');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-features-'));
const database=path.join(temporary,'inventory.sqlite3');
const address='https://127.0.0.1:8080';
const seed=spawnSync('python3',['-c',`
import json,sqlite3,sys,time
from backend.schema import initialise_database
from backend.accounts import bootstrap_first_admin,confirm_admin_mfa
from backend.mfa import code_at
from backend.sessions import login_session
from backend.request_auth import csrf_for_session
from backend.http_security import COOKIE_NAME
with sqlite3.connect(sys.argv[1]) as db:
 initialise_database(db)
 owner,secret=bootstrap_first_admin(db,'owner','Fictional-Test-Password')
 timestamp=time.time()
 confirm_admin_mfa(db,owner,code_at(secret,timestamp),timestamp=timestamp)
 token=login_session(db,'owner','Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
 print(json.dumps(dict(cookie=COOKIE_NAME,token=token,csrf=csrf_for_session(token))))
`,database],{cwd:root,encoding:'utf8'});
assert.equal(seed.status,0,seed.stderr);
const identity=JSON.parse(seed.stdout);
const log=fs.openSync(path.join(temporary,'server.log'),'a');
const server=spawn('python3',['-m','backend.server'],{cwd:root,stdio:['ignore',log,log],env:{...process.env,CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(temporary,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_PORT:'8080',CAFFOOT_HOST:'127.0.0.1'}});
let browser;
await (async()=>{
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
  const context=await browser.newContext({ignoreHTTPSErrors:true});
  await context.addCookies([{name:identity.cookie,value:identity.token,url:address,secure:true,httpOnly:true,sameSite:'Strict'}]);
  let ready=false;
  for(let attempt=0;attempt<40;attempt++){
   try{ready=(await context.request.get(address+'/health')).ok();if(ready)break;}catch{}
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready,'Local HTTPS service did not start: '+fs.readFileSync(path.join(temporary,'server.log'),'utf8'));
  const errors=[];
  for(let combination=0;combination<8;combination++){
   for(const [index,feature] of ['devices','ipam','racks'].entries()){
    const response=await context.request.post(address+'/api/settings/features',{headers:{Origin:address,'X-CSRF-Token':identity.csrf},data:{feature,enabled:!!(combination&(1<<index)),confirmDisable:true}});
    assert.equal(response.status(),200,await response.text());
   }
   const page=await context.newPage();
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(address+'/inventory');
   await page.waitForFunction(()=>document.getElementById('app')?.getAttribute('aria-busy')==='false');
   for(const [index,tab] of ['devices','ipam','racks'].entries()){
    assert.equal(await page.locator('#sidebar [data-tab="'+tab+'"]').isVisible(),!!(combination&(1<<index)),tab+' combination '+combination);
   }
   assert.equal(await page.locator('#sidebar [data-nav-group="it"]').isVisible(),combination!==0);
   assert.equal(await page.locator('#sidebar [data-nav-group="purchasing"]').isVisible(),false);
   if(combination===0){
    // Staff remains the established landing page when infrastructure features are off.
    assert.equal(await page.evaluate(()=>currentTab),'staff');
    await page.locator('#next-users-nav').click();
    await page.waitForFunction(()=>currentTab==='users');
    await page.locator('#next-settings-nav').click();
    await page.waitForFunction(()=>currentTab==='settings');
    await page.locator('[data-action="tab-account"]').first().click();
    await page.waitForFunction(()=>currentTab==='account');
    await page.goto(address+'/inventory#devices');
    await page.waitForFunction(()=>document.getElementById('app')?.getAttribute('aria-busy')==='false');
    assert.notEqual(await page.evaluate(()=>currentTab),'devices');
   }
   const state=await (await context.request.get(address+'/api/inventory/state')).json();
   for(const [index,key] of ['devices','subnets','racks'].entries())assert.equal(key in state,!!(combination&(1<<index)));
   await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: eight feature combinations, hidden navigation, all-off Settings/Users/My Account and denied deep link; no page errors.');
 }finally{
  if(browser)await browser.close();
  if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});fs.closeSync(log);fs.rmSync(temporary,{recursive:true,force:true});
 }
})();
}

async function verifyITAssetsFeature(){
// Check the existing Optional Features screen against a real isolated HTTPS server.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','..');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-it-assets-'));
const address='https://127.0.0.1:8096',database=path.join(temporary,'inventory.sqlite3');
let browser,server,log;
function python(code,args=[]){
 const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
 assert.equal(result.status,0,result.stderr);return result.stdout.trim();
}
function snapshot(){
 return python([
  'import sqlite3,sys,json,hashlib',
  'db=sqlite3.connect(sys.argv[1])',
  'tables=[r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type=\'table\' AND name NOT IN (\'organisation_features\',\'inventory_change_history\',\'sqlite_sequence\')")]',
  'data={t:db.execute("SELECT * FROM "+t+" ORDER BY 1").fetchall() for t in tables}',
  'print(hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest())'
 ].join('\n'),[database]);
}
async function main(){
 const identity=JSON.parse(python([
  'import sqlite3,json,sys,time',
  'from backend.schema import initialise_database',
  'from backend.accounts import bootstrap_first_admin,confirm_admin_mfa',
  'from backend.permissions import create_user',
  'from backend.mfa import code_at',
  'with sqlite3.connect(sys.argv[1]) as db:',
  ' db.execute("PRAGMA foreign_keys=ON")',
  ' initialise_database(db)',
  ' owner,secret=bootstrap_first_admin(db,"owner","Fictional-Acceptance-Password-2026!")',
  ' confirm_admin_mfa(db,owner,code_at(secret,time.time()))',
  ' reader=create_user(db,owner,"asset-reader","Fictional-Reader-Password-2026!")',
  ' db.execute("UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?",(secret,reader))',
  ' db.execute("INSERT INTO account_permission_overrides VALUES(?,?,?)",(reader,"IT Assets","read"))',
  ' db.execute("INSERT INTO departments(id,name) VALUES(\'fixture-department\',\'Fictional Department\')")',
  ' db.execute("INSERT INTO staff_members(id,first_name,department_id) VALUES(\'fixture-person\',\'Fictional Staff\',\'fixture-department\')")',
  ' db.execute("INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(\'fixture-device\',\'Fictional Laptop\',\'{\\"type\\":\\"Laptop\\"}\',0)")',
  ' db.execute("INSERT INTO device_assignments(device_id,staff_id,recipient_label,assigned_at,actor_id,actor_label) VALUES(\'fixture-device\',\'fixture-person\',\'Fictional Staff\',\'2026-11-15\',?,\'owner\')",(owner,))',
  ' db.commit()',
  ' print(json.dumps(dict(secret=secret)))'
 ].join('\n'),[database]));
 log=fs.openSync(path.join(temporary,'server.log'),'w');
 server=spawn('python3',['-c','import backend.server as server; server.PORT=8096; server.main()'],{
  cwd:root,stdio:['ignore',log,log],env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',
  CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(temporary,'tls'),CAFFOOT_WEB_ADDRESS:address,
  CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1',CAFFOOT_PORT:'8096'}
 });
 browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1050}});
 for(let attempt=0;attempt<60;attempt++){
  try{if((await context.request.get(address+'/health',{timeout:750})).ok())break;}catch{}
  if(server.exitCode!==null)throw Error('Isolated server stopped: '+fs.readFileSync(path.join(temporary,'server.log'),'utf8'));
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 const code=()=>python('from backend.mfa import code_at;import sys,time;print(code_at(sys.argv[1],time.time()))',[identity.secret]);
 const login=await context.request.post(address+'/api/login',{headers:{Origin:address},
  data:{username:'owner',password:'Fictional-Acceptance-Password-2026!',mfa_code:code()}});
 assert.equal(login.status(),200,await login.text());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 let changes=0;page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/settings/features'))changes++;});
 async function panel(){
  await page.goto(address+'/inventory#settings');
  await page.locator('[data-action="select-settings-tab"][data-tab="features"]').click();
  await page.locator('[data-feature-card="it_assets"]').waitFor();
 }
 await panel();
 const input=()=>page.locator('#optional-feature-it-assets');
 const card=()=>page.locator('[data-feature-card="it_assets"]');
 assert.deepEqual(await page.locator('#optional-feature-additional [data-feature-card]').evaluateAll(
  cards=>cards.map(node=>node.dataset.featureCard)),['suppliers','equipment_lifecycle','it_assets']);
 assert.equal(await input().isChecked(),false);
 assert.equal(await input().getAttribute('aria-label'),'Enable IT Assets');
 assert.equal(await card().locator('.description').textContent(),
  'Receive, issue and return equipment, record checks and write off unusable items.');
 const originalCards=await page.locator('[data-feature-card]:not([data-feature-card="it_assets"])').evaluateAll(
  cards=>cards.map(node=>node.outerHTML));
 assert.equal(await page.locator('[data-optional-feature="equipment_lifecycle"]').isChecked(),false);
 const preserved=snapshot();
 const saved=page.waitForResponse(response=>response.url().endsWith('/api/settings/features')&&response.request().method()==='POST');
 await input().check({force:true});assert.equal((await saved).status(),200);
 await page.waitForFunction(()=>document.querySelector('#optional-feature-it-assets')?.getAttribute('aria-label')==='Disable IT Assets');
 assert.equal(snapshot(),preserved);
 const beforeCancel=changes;
 page.once('dialog',dialog=>dialog.dismiss());
 await input().click({force:true});
 assert.equal(await input().isChecked(),true);
 assert.equal(changes,beforeCancel);
 await panel();assert.equal(await input().isChecked(),true);
 assert.deepEqual(await page.locator('[data-feature-card]:not([data-feature-card="it_assets"])').evaluateAll(
  cards=>cards.map(node=>node.outerHTML)),originalCards);
 assert.equal((await context.request.get(address+'/api/it-assets/stock')).status(),200);
 assert.equal(await page.locator('[data-action="tab-it-assets"]').isVisible(),true);
 for(const enabled of [true,false]){
  if(!enabled){
   page.once('dialog',dialog=>{assert.equal(dialog.message(),'Disable IT Assets? Saved data and permissions will be retained.');return dialog.accept();});
   const disabled=page.waitForResponse(response=>response.url().endsWith('/api/settings/features')&&response.request().method()==='POST');
   await input().uncheck({force:true});assert.equal((await disabled).status(),200);
   await page.waitForFunction(()=>document.querySelector('#optional-feature-it-assets')?.getAttribute('aria-label')==='Enable IT Assets');
  }
  for(const [width,height] of [[1440,1050],[390,844]]){
   await page.setViewportSize({width,height});
   for(const theme of ['light','dark']){
    await page.evaluate(theme=>caffootSetTheme(theme),theme);
    await page.waitForFunction(()=>{
     const toast=document.getElementById('toast');
     return !toast||Number(getComputedStyle(toast).opacity)===0;
    });
    assert.equal(await input().isChecked(),enabled);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal page overflow');
    const style=await card().evaluate(node=>{
     const css=getComputedStyle(node),heading=getComputedStyle(node.querySelector('h4'));
     return {padding:css.padding,radius:css.borderRadius,font:heading.fontFamily,
      background:css.backgroundColor,colour:css.color,width:node.getBoundingClientRect().width};
    });
    const existingStyle=await page.locator('[data-feature-card="suppliers"]').evaluate(node=>{
     const css=getComputedStyle(node),heading=getComputedStyle(node.querySelector('h4'));
     return {padding:css.padding,radius:css.borderRadius,font:heading.fontFamily,
      background:css.backgroundColor,colour:css.color,width:node.getBoundingClientRect().width};
    });
    assert.deepEqual(style,existingStyle);
   }
  }
 }
 await page.setViewportSize({width:1440,height:1050});
 await input().focus();await page.keyboard.press('Space');
 await page.waitForFunction(()=>document.querySelector('#optional-feature-it-assets')?.getAttribute('aria-label')==='Disable IT Assets');
 assert.equal(snapshot(),preserved);
 const reader=await browser.newContext({ignoreHTTPSErrors:true});
 const readerLogin=await reader.request.post(address+'/api/login',{headers:{Origin:address},
  data:{username:'asset-reader',password:'Fictional-Reader-Password-2026!',mfa_code:code()}});
 assert.equal(readerLogin.status(),200,await readerLogin.text());
 assert.equal((await reader.request.get(address+'/api/settings/features')).status(),403);
 assert.equal((await reader.request.get(address+'/api/inventory/devices')).status(),403);
 assert.equal((await reader.request.get(address+'/api/staff-members')).status(),403);
 await reader.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: Optional Features persistence, cancellation, permissions, retained data, existing cards and responsive layout.');
 console.log('PASS: desktop/mobile light/dark checks; no page errors or horizontal page overflow.');
}
await main().catch(error=>{
 console.error(fs.existsSync(path.join(temporary,'server.log'))?fs.readFileSync(path.join(temporary,'server.log'),'utf8'):'');throw error;
}).finally(async()=>{
 if(browser)await browser.close();if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});if(log!==undefined)fs.closeSync(log);
 fs.rmSync(temporary,{recursive:true,force:true});
});
}

async function verifyOptionalFeatures(){
// Focused Stage 2 interface acceptance using fictional SQLite data.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','..'),temporary=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-feature-ui-'));
const port=process.env.CAFFOOT_OPTIONAL_FEATURES_PORT||'8487';
const database=path.join(temporary,'inventory.sqlite3'),address='https://127.0.0.1:'+port;
const python=(code,args=[])=>{
 const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);return result.stdout.trim();
};
const identity=JSON.parse(python(`
import json,sqlite3,sys,time,copy
from backend.schema import initialise_database
from backend.accounts import bootstrap_first_admin,confirm_admin_mfa
from backend.permissions import create_user
from backend.mfa import code_at
from backend.sessions import login_session
from backend.request_auth import csrf_for_session
from backend.http_security import COOKIE_NAME
from backend.inventory import stage_inventory
from backend.normalisation_pipeline import PUBLISHED_DEFAULTS
with sqlite3.connect(sys.argv[1]) as db:
 initialise_database(db)
 db.execute("UPDATE organisation_features SET enabled=1 WHERE feature IN ('devices','ipam','racks')");db.commit()
 owner,secret=bootstrap_first_admin(db,'owner','Fictional-Test-Password')
 confirm_admin_mfa(db,owner,code_at(secret,time.time()),timestamp=time.time())
 token=login_session(db,'owner','Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
 result=dict(cookie=COOKIE_NAME,owner=token,csrf=csrf_for_session(token))
 for name,grants in [('editor',{'Devices':'edit'}),('ipam',{'IPAM':'read'}),('both',{'Devices':'read','IPAM':'read'}),('racks',{'Racks':'read'})]:
  user=create_user(db,owner,name,'Fictional-Test-Password')
  db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,user))
  db.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',[(user,key,value) for key,value in grants.items()]);db.commit()
  result[name]=login_session(db,name,'Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
 state=copy.deepcopy(PUBLISHED_DEFAULTS)
 state.update(devices=[dict(id='mounted',name='Mounted Switch',type='Switch',mountType='Rack Mounted',rackId='rack',rackUStart=2,rackUEnd=2,rackUHeight=1,face='rear',location='Original Rack Name',primaryIp='10.0.0.10'),dict(id='shelf',name='Shelf Printer',type='Printer',mountType='Tabletop / Shelf Mounted',rackId='rack',rackShelfAccessoryId='shelf-a',rackUStart=None,rackUEnd=None,rackUHeight=None,face=None,location='Original Shelf Location',primaryIp=''),dict(id='inside',name='Basic Inside',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='10.0.0.20',primaryIpMode='basic'),dict(id='inside-second',name='Basic Choice',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='10.0.0.21',primaryIpMode='basic'),dict(id='outside',name='Basic Outside',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='192.0.2.10',primaryIpMode='basic'),dict(id='blank',name='No IP',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='')],subnets=[dict(id='lan',name='Office LAN',kind='network',purpose='LAN',cidr='10.0.0.0/24',gateway='10.0.0.1')],racks=[dict(id='rack',name='Network Rack',heightU=12)],rackAccessories=[dict(id='shelf-a',type='shelf',rackId='rack',name='Printer Shelf',face='front',startU=4,heightU=1)],ipAllocations={'10.0.0.10':dict(status='Assigned',deviceId='mounted',hostname='Mounted Switch',notes='Keep'),'10.0.0.20':dict(status='Available',hostname='',notes='Preserve address note')},deviceLocations=['Unknown','Office','Original Rack Name','Original Shelf Location'])
 stage_inventory(db,state)
 print(json.dumps(result))
`,[database]));
const snapshot=()=>JSON.parse(python(`
import json,sqlite3,sys
with sqlite3.connect(sys.argv[1]) as db:
 print(json.dumps({table:db.execute('SELECT * FROM '+table+' ORDER BY rowid').fetchall() for table in ['inventory_devices','inventory_racks','inventory_rack_accessories','inventory_ip_allocations','role_grants','account_permission_overrides']}))
`,[database]));
const records=()=>Object.fromEntries(snapshot().inventory_devices.map(row=>[row[0],JSON.parse(row[2])]));
const log=fs.openSync(path.join(temporary,'server.log'),'a');
const server=spawn('python3',['-c','from backend import server; import sys; server.PORT=int(sys.argv[1]); server.main()',port],{cwd:root,stdio:['ignore',log,log],env:{...process.env,CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(temporary,'tls'),CAFFOOT_WEB_ADDRESS:address,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1',CAFFOOT_PORT:port}});
let browser;
const errors=[];
await (async()=>{
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
  const contexts={};
  for(const name of ['owner','editor','ipam','both','racks']){
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
   await context.addCookies([{name:identity.cookie,value:identity[name],url:address,secure:true,httpOnly:true,sameSite:'Strict'}]);
   await context.route('https://raw.githubusercontent.com/**',route=>route.fulfill({contentType:'image/png',body:fs.readFileSync(path.join(root,'assets/caffoot-logo-256.png'))}));
   await context.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic|cdnjs\.cloudflare)\.com\//,route=>route.abort());
   contexts[name]=context;
  }
  let healthy=false;
  for(let attempt=0;attempt<60&&server.exitCode===null;attempt++){
   try{if((await contexts.owner.request.get(address+'/health',{timeout:750})).ok()){healthy=true;break;}}catch{}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert.ok(healthy&&server.exitCode===null,'Optional Features test server did not become ready');
  for(const name of Object.keys(contexts)){
   const session=await contexts[name].request.get(address+'/api/session',{timeout:5000});
   assert.equal(session.status(),200,'Fixture session rejected for '+name);
   assert.equal((await session.json()).username,name,'Unexpected fixture session identity');
  }
  console.log('PASS: test server ready and all five fixture sessions authenticated.');
  const open=async(name='owner',hash='')=>{
   const page=await contexts[name].newPage();page.setDefaultTimeout(12000);page.on('pageerror',error=>errors.push(error.message));
   await page.goto(address+'/inventory'+hash);await page.locator('#app[aria-busy="false"]').waitFor();return page;
  };
  const owner=await open('owner','#settings');
  const featurePanel=async()=>{
   await owner.evaluate(()=>switchTab('settings'));
   await owner.locator('.settings-screen [data-tab="features"]').click();
   await owner.locator('[data-optional-feature="devices"]').waitFor({state:'attached'});
  };
  let featurePosts=0;
  owner.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/settings/features'))featurePosts++;});
  const toggle=async(feature,enabled,confirm=true)=>{
   await featurePanel();
   const control=owner.locator('[data-optional-feature="'+feature+'"]');
   const previous=await control.isChecked();if(previous===enabled)return;
   let confirmationShown=false;
   if(!enabled)owner.once('dialog',dialog=>{confirmationShown=true;return confirm?dialog.accept():dialog.dismiss();});
   const request=confirm?owner.waitForResponse(response=>response.url().endsWith('/api/settings/features')&&response.request().method()==='POST'):null;
   await control.click({force:true});
   if(!enabled)assert.ok(confirmationShown,'Every disable must ask for confirmation');
   if(!confirm){assert.equal(await control.isChecked(),previous);return;}
   assert.equal((await request).status(),200);
   await owner.waitForFunction(({feature,enabled})=>{
    const card=document.querySelector('[data-feature-card="'+feature+'"]'),input=card?.querySelector('input');
    return input&&!input.disabled&&input.checked===enabled&&card.querySelector('[data-feature-status]').textContent===(enabled?'Enabled':'Disabled');
   },{feature,enabled});
  };
  await featurePanel();
  assert.deepEqual(await owner.locator('.settings-screen nav[aria-label="Settings and Data Sections"] > [role="tab"]').allTextContents(),[' Data & Backups',' Email Settings',' Email Templates',' System Maintenance',' Optional Features',' Service Desk']);
  assert.equal(await owner.locator('#optional-feature-infrastructure article').count(),3);
  assert.equal(await owner.locator('#optional-feature-additional article').count(),3);
  assert.equal(await owner.getByText('Design Review · No Settings Saved',{exact:true}).count(),0);
  assert.deepEqual(await owner.locator('[data-optional-feature]').evaluateAll(inputs=>inputs.map(input=>input.dataset.optionalFeature)),['devices','ipam','racks','suppliers','equipment_lifecycle','it_assets']);
  const savedFeatures=(await (await contexts.owner.request.get(address+'/api/settings/features')).json()).features;
  for(const feature of ['devices','ipam','racks','suppliers']){
   const card=owner.locator('[data-feature-card="'+feature+'"]');
   if(feature==='suppliers')assert.equal(await card.locator('.description').textContent(),'Manage supplier companies, locations, contacts and notes.');
   assert.equal(await card.locator('input').isChecked(),savedFeatures[feature]);
   assert.equal(await card.locator('.feature-bottom>[data-feature-status]').count(),1);
   assert.equal(await card.locator('label').getAttribute('for'),await card.locator('input').getAttribute('id'));
  }
  assert.equal(await owner.locator('[data-optional-feature="equipment_lifecycle"]').isChecked(),false);
  // Failed requests must leave saved feature choices and inventory intact.
  const loadErrorPage=await open('owner','#settings');
  await loadErrorPage.route('**/api/settings/features',route=>route.fulfill({status:503,json:{error:'Feature settings temporarily unavailable.'}}));
  await loadErrorPage.locator('.settings-screen [data-tab="features"]').click();
  await loadErrorPage.locator('#optional-feature-feedback').filter({hasText:'Feature settings temporarily unavailable.'}).waitFor();
  assert.equal(await loadErrorPage.locator('[data-optional-feature]').count(),0);
  await loadErrorPage.unroute('**/api/settings/features');
  await loadErrorPage.reload();await loadErrorPage.locator('#app[aria-busy="false"]').waitFor();
  await loadErrorPage.locator('.settings-screen [data-tab="features"]').click();
  await loadErrorPage.locator('[data-optional-feature="devices"]').waitFor();
  assert.equal(await loadErrorPage.locator('[data-optional-feature="devices"]').isChecked(),savedFeatures.devices);
  await loadErrorPage.close();
  const beforeFailedSave=snapshot();let pendingControlsDisabled=false;
  await owner.route('**/api/settings/features',async route=>{
   if(route.request().method()!=='POST')return route.continue();
   pendingControlsDisabled=await owner.locator('[data-optional-feature]').evaluateAll(inputs=>inputs.every(input=>input.disabled));
   await route.fulfill({status:409,json:{error:'Feature setting changed. Reload and try again.'}});
  });
  owner.once('dialog',dialog=>dialog.accept());
  const failedResponse=owner.waitForResponse(response=>response.url().endsWith('/api/settings/features')&&response.status()===409);
  await owner.locator('[data-optional-feature="racks"]').click();await failedResponse;
  await owner.waitForFunction(()=>{const input=document.querySelector('[data-optional-feature="racks"]');return input&&!input.disabled&&input.checked;});
  assert.ok(pendingControlsDisabled);assert.deepEqual(snapshot(),beforeFailedSave);
  assert.deepEqual((await (await contexts.owner.request.get(address+'/api/settings/features')).json()).features,savedFeatures);
  assert.equal(await owner.locator('[data-feature-card="racks"] [data-feature-status]').textContent(),'Enabled');
  await owner.unroute('**/api/settings/features');
  console.log('PASS: feature groups and card structure, real saved states, unavailable controls, load recovery, pending controls and failed-save rollback.');
  // Check real saved enabled/disabled states using the existing secured controls.
  for(const enabled of [false,true]){
   for(const feature of ['devices','ipam','racks'])await toggle(feature,enabled);
   await owner.reload();await owner.locator('#app[aria-busy="false"]').waitFor();await featurePanel();
   for(const [width,height] of [[1440,950],[390,844]]){
    await owner.setViewportSize({width,height});
    for(const theme of ['light','dark']){
     await owner.evaluate(theme=>{caffootSetTheme(theme);scrollTo({top:0,behavior:'instant'});},theme);
     for(const feature of ['devices','ipam','racks']){
      const card=owner.locator('[data-feature-card="'+feature+'"]');
      assert.equal(await card.locator('input').isChecked(),enabled);
      assert.equal(await card.locator('input').getAttribute('aria-label'),(enabled?'Disable ':'Enable ')+await card.locator('.feature-title').textContent());
      assert.equal(await card.locator('.toggle-label>span').textContent(),enabled?'Enabled':'Enable Feature');
     }
     assert.ok(await owner.locator('.feature-bottom').evaluateAll(rows=>rows.every(row=>row.scrollWidth<=row.clientWidth)),'Status and switches must fit inside cards');
     assert.ok(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Feature state document overflow');
    }
   }
  }
  await owner.setViewportSize({width:1440,height:950});await owner.evaluate(()=>caffootSetTheme('light'));
  const beforeCancel=snapshot(),postCount=featurePosts;
  await toggle('racks',false,false);assert.equal(featurePosts,postCount);assert.deepEqual(snapshot(),beforeCancel);
  await toggle('racks',false);
  assert.deepEqual(snapshot(),beforeCancel,'Feature change must preserve inventory and grants');
  const editor=await open('editor','#devices');
  const placementFields=['mountType','rackId','rackUStart','rackUEnd','rackUHeight','face','rackShelfAccessoryId','location'];
  for(const id of ['mounted','shelf']){
   const before=records()[id];
   await editor.evaluate(id=>openDeviceModal(id),id);await editor.locator('#device-editor-form').waitFor();
   assert.equal(await editor.locator('#device-form-mounting-options').isVisible(),false);
   assert.ok(await editor.locator('#dev-location').isDisabled());
   await editor.locator('#dev-name').fill(before.name+' Edited');
   const request=editor.waitForRequest(request=>request.url().endsWith('/api/devices/edit/save')&&request.method()==='POST');
   await editor.locator('button[form="device-editor-form"][type="submit"]').click();
   const payload=(await request).postDataJSON();
   for(const key of placementFields)assert.equal(key in payload.record,false,'Hidden field was resubmitted: '+key);
   await editor.waitForFunction(()=>document.getElementById('modal-container').classList.contains('hidden'));
   const saved=records()[id];for(const key of placementFields)assert.deepEqual(saved[key],before[key],key);
  }
  await editor.evaluate(()=>openDeviceModal());await editor.locator('#device-editor-form').waitFor();
  for(const type of ['Printer','Switch','UPS','Desktop']){
   await editor.locator('#dev-type').selectOption(type,{force:true});
   const options=await editor.locator('#dev-mount-type option').evaluateAll(options=>options.filter(option=>option.value).map(option=>option.value));
   assert.ok(options.length);assert.equal(options.includes('Rack Mounted'),false);
   const recognised=await editor.evaluate(type=>getRecognisedDeviceMountTypes(type),type);
   assert.ok(options.every(option=>recognised.includes(option)));
   assert.equal(await editor.locator('.device-editor-shelf-placement').isVisible(),false);
  }
  await editor.evaluate(()=>closeModal(true));
  await toggle('devices',false);await toggle('ipam',false);
  await owner.locator('#next-users-nav').click();await owner.waitForFunction(()=>currentTab==='users');
  await owner.locator('#next-settings-nav').click();await owner.waitForFunction(()=>currentTab==='settings');
  await featurePanel();await toggle('devices',true);await toggle('ipam',true);
  const ipam=await open('ipam','#ipam');
  assert.equal(await ipam.getByText('Basic IPs Outside Subnets',{exact:true}).count(),0);
  const both=await open('both','#ipam');
  assert.equal(await both.locator('.ipam-stat').filter({hasText:'Basic IPs Outside Subnets'}).locator('strong').textContent(),'1');
  await both.evaluate(()=>openDeviceDetailView('inside'));await both.locator('#device-details-tab-network').click();
  assert.equal(await both.locator('[data-action="open-device-ipam-link"]').count(),0);
  assert.equal((await contexts.racks.request.get(address+'/api/inventory/state')).status(),403,'Racks-off account must have no inventory');
  await owner.evaluate(()=>switchTab('devices'));
  const showNetwork=async id=>{await owner.evaluate(id=>openDeviceDetailView(id),id);await owner.locator('#device-details-tab-network').click();};
  await showNetwork('outside');await owner.locator('[data-action="open-device-ipam-link"]').click();
  await owner.locator('#device-ipam-link-form').waitFor();
  assert.match(await owner.locator('#device-ipam-link-feedback').textContent(),/No suitable existing subnet/);
  assert.ok(await owner.locator('button[form="device-ipam-link-form"]').isDisabled());
  const noCandidate=snapshot();await owner.locator('button[data-action="cancel-device-ipam-link"]').last().click();assert.deepEqual(snapshot(),noCandidate);
  await owner.evaluate(()=>closeModal(true));await showNetwork('inside');
  await owner.locator('[data-action="open-device-ipam-link"]').click();await owner.locator('#device-ipam-link-subnet').selectOption('lan');
  const cancelled=snapshot();await owner.locator('button[data-action="cancel-device-ipam-link"]').last().click();assert.deepEqual(snapshot(),cancelled);
  await owner.locator('[data-action="open-device-ipam-link"]').click();await owner.locator('#device-ipam-link-subnet').selectOption('lan');
  python("import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db:db.execute(\"UPDATE inventory_devices SET revision=revision+1 WHERE id='inside'\")",[database]);
  await owner.locator('button[form="device-ipam-link-form"]').click();
  await owner.locator('#device-ipam-link-feedback').filter({hasText:'revision changed'}).waitFor();
  assert.equal(records().inside.primaryIpMode,'basic');
  await owner.locator('button[data-action="cancel-device-ipam-link"]').last().click();
  await owner.locator('[data-action="open-device-ipam-link"]').click();await owner.locator('#device-ipam-link-subnet').selectOption('lan');
  await owner.locator('button[form="device-ipam-link-form"]').click();await owner.locator('.device-details-dialog').waitFor();
  assert.equal(records().inside.primaryIpMode,undefined);
  const allocation=snapshot().inventory_ip_allocations.find(row=>row[0]==='10.0.0.20');
  assert.equal(JSON.parse(allocation[1]).notes,'Preserve address note');assert.equal(JSON.parse(allocation[1]).deviceId,'inside');
  console.log('PASS: switches/cancel/all-off essentials, Rack/shelf omission preservation, type choices, permission-safe count, no-subnet/cancel/stale/success linking.');
  // Check current responsive layout and keyboard access.
  for(const [width,height] of [[1440,950],[390,844]]){
   await owner.setViewportSize({width,height});
   for(const theme of ['light','dark']){
    await owner.evaluate(theme=>{closeModal(true);caffootSetTheme(theme);},theme);
    await featurePanel();
    await owner.locator('[data-feature-card="devices"]').waitFor();
    const checkOverflow=async name=>{
     assert.ok(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal document overflow: '+name);
    };
    await checkOverflow('optional-features');
    await owner.evaluate(()=>switchTab('ipam'));await checkOverflow('ipam-overview');
    await owner.evaluate(()=>switchTab('devices'));await showNetwork('outside');await checkOverflow('device-network');
    await owner.locator('[data-action="open-device-ipam-link"]').click();await owner.locator('#device-ipam-link-form').waitFor();await checkOverflow('link-no-subnet');
    assert.equal(await owner.locator('#modal-content').getAttribute('aria-labelledby'),'caffoot-modal-heading');
    await owner.keyboard.press('Tab');assert.ok(await owner.locator('#modal-content').evaluate(node=>node.contains(document.activeElement)));
    await owner.locator('button[data-action="cancel-device-ipam-link"]').last().click();await owner.evaluate(()=>closeModal(true));
    await showNetwork('inside-second');await owner.locator('[data-action="open-device-ipam-link"]').click();
    await owner.locator('#device-ipam-link-subnet').selectOption('lan');await checkOverflow('link-existing-subnet');
    await owner.locator('button[data-action="cancel-device-ipam-link"]').last().click();await owner.evaluate(()=>closeModal(true));
    await owner.evaluate(()=>openDeviceModal('mounted'));await owner.locator('#device-editor-form').waitFor();await checkOverflow('racks-off-device');
    await owner.evaluate(()=>closeModal(true));
    await owner.evaluate(()=>openDeviceModal());await owner.locator('#device-editor-form').waitFor();
    await owner.locator('#dev-type').selectOption('Switch',{force:true});
    await owner.locator('#device-form-mounting-options').scrollIntoViewIfNeeded();await checkOverflow('racks-off-new-device');
    await owner.evaluate(()=>closeModal(true));
   }
  }
  await toggle('racks',true);
  await owner.evaluate(()=>{switchTab('devices');openDeviceModal('mounted');});await owner.locator('#device-editor-form').waitFor();
  assert.ok(await owner.locator('#device-form-mounting-options').isVisible());
  assert.equal(await owner.locator('#dev-mount-type').inputValue(),'Rack Mounted');
  assert.equal(await owner.locator('#dev-rack-id').isDisabled(),false);
  await owner.evaluate(()=>closeModal(true));
  const rackPage=await open('racks','#racks');
  assert.equal((await contexts.racks.request.get(address+'/api/inventory/state')).status(),200);
  assert.equal(await rackPage.getByText('Mounted Switch Edited',{exact:true}).count(),0);
  await toggle('racks',false);
  python("import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db:\n db.execute('DELETE FROM device_edit_reservations')\n db.execute('DELETE FROM inventory_devices')",[database]);
  await toggle('devices',false);await toggle('devices',true);
  assert.deepEqual(errors,[]);
  console.log('PASS: desktop/mobile light/dark checks; no page errors or checked document overflow.');
 }catch(error){
  console.error(fs.readFileSync(path.join(temporary,'server.log'),'utf8'));
  throw error;
 }finally{
  if(browser)await browser.close();if(server&&server.exitCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill();});fs.closeSync(log);fs.rmSync(temporary,{recursive:true,force:true});
 }
})();
}

async function main(){
 await verifyFeatureAccess();
 await verifyITAssetsFeature();
 await verifyOptionalFeatures();
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
