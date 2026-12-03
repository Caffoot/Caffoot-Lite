// Focused #499 header and corrected screenshot journeys; no notification/schema regression suite.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn,spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-ticket-header-'));
const database=path.join(tmp,'tickets.sqlite3'),output=process.env.CAFFOOT_HEADER_OUTPUT;
let server,browser,base,port;
const errors=[],report={checks:[],captures:[]};
function py(code,...args){const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();}
function checked(message){report.checks.push(message);console.log(message);}
function launchServer(){
 const fd=fs.openSync(path.join(tmp,'server.log'),'a');
 server=spawn('python3',['-c','from backend import server;import sys;server.PORT=int(sys.argv[1]);server.main()',String(port)],{cwd:root,stdio:['ignore',fd,fd],env:{...process.env,TZ:'Europe/London',CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:base,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'}});fs.closeSync(fd);
}
async function healthy(context){
 for(let i=0;i<50;i++){try{if((await context.request.get(base+'/health',{timeout:750})).ok())return;}catch{}await new Promise(r=>setTimeout(r,150));}
 throw new Error(fs.readFileSync(path.join(tmp,'server.log'),'utf8'));
}
async function main(){
 port=await new Promise(resolve=>{const socket=net.createServer().listen(0,'127.0.0.1',()=>{const p=socket.address().port;socket.close(()=>resolve(p));});});base='https://127.0.0.1:'+port;
 py('import runpy;runpy.run_path("tests/fixtures/service_desk_reporting.py",run_name="__main__")',database,'Europe/London');
 const asset=py(`import sqlite3,sys
from pathlib import Path
sys.path.insert(0,'tests')
sys.path.extend(str(folder) for folder in Path('tests').iterdir() if folder.is_dir())
from backend.stock_intake import receive_stock
from test_stock_intake import receipt_payload
with sqlite3.connect(sys.argv[1]) as db:
 db.execute('PRAGMA foreign_keys=ON')
 db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='it_assets'")
 db.execute("INSERT INTO account_permission_overrides VALUES(2,'IT Assets','edit')")
 db.commit()
 print(receive_stock(db,1,'1'*64,receipt_payload())['stockItemId'])`,database);
 launchServer();browser=await require('playwright').chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||'/usr/bin/chromium'});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000},locale:'en-GB',timezoneId:'Europe/London'});
 await context.addCookies([{name:'caffoot_session',value:'2'.repeat(64),url:base,httpOnly:true,secure:true,sameSite:'Strict'}]);
 const creator=await browser.newContext({ignoreHTTPSErrors:true});await creator.addCookies([{name:'caffoot_session',value:'1'.repeat(64),url:base,httpOnly:true,secure:true,sameSite:'Strict'}]);
 await healthy(context);
 const csrf=(await (await creator.request.get(base+'/api/session')).json()).csrf_token;
 const save=async(route,data)=>{const r=await creator.request.post(base+'/api/service-desk/it/'+route,{headers:{Origin:base,'X-CSRF-Token':csrf},data});assert.ok(r.ok(),await r.text());return r.json();};
 const payload={equipmentKind:'device',equipmentId:'equipment-0',categoryId:4,subject:'Fictional laptop cannot connect',description:'The laptop cannot connect to the shared support portal. The error appears after sign-in.'};
 const ticket=(await save('tickets',payload)).id;
 const attached=(await save('tickets',{...payload,subject:'Fictional request with original attachment',attachments:[{filename:'original.txt',contents:Buffer.from('Fictional original file').toString('base64')}]})).id;
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/inventory');await page.locator('#app[aria-busy="false"]').waitFor();
 await page.evaluate(()=>{caffootSetTheme('light');switchTab('service-desk');});
 await page.locator(`[data-ticket-open="${ticket}"]`).first().waitFor();
 await page.locator('#service-desk-queue').scrollIntoViewIfNeeded();
 const sidebar=page.locator('#sidebar [data-tab="service-desk"] [data-unread-nav]');
 await page.waitForFunction(()=>document.querySelector('#sidebar [data-tab="service-desk"] [data-unread-nav]')?.textContent==='6');
 for(const id of [ticket,attached]){
   const badge=page.locator(`[data-unread-ticket="${id}"]`);
   assert.equal(await badge.textContent(),'1');assert.equal(await badge.getAttribute('aria-label'),'1 unread item');
   const bounds=await badge.boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=1000);
 }
 assert.equal(await sidebar.getAttribute('aria-label'),'6 unread tickets');
 assert.equal(await page.locator('[data-support-timezone]').isVisible(),false);
 async function shot(name){if(!output)return;fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});report.captures.push(name+'.png');}
 await shot('service-desk-original-unread');
 checked('Desktop light queue: both fictional ticket rows and individual 1 unread item badges visible, sidebar 6 unread tickets, no missing-time-zone warning (server and browser Europe/London).');
 const dialog=page.locator('.service-desk-dialog');
 const open=async id=>{await page.locator(`[data-ticket-open="${id}"]`).first().click();await dialog.locator('[data-ticket-equipment]').waitFor();};
 const close=async()=>{await dialog.getByRole('button',{name:'Close Ticket Window',exact:true}).click();await dialog.waitFor({state:'hidden'});};
 await open(ticket);
 await dialog.getByRole('heading',{name:'Equipment & Requester',exact:true}).waitFor();
 assert.equal(await dialog.locator('[data-ticket-equipment]').textContent(),'Device / Asset: Reception Laptop');
 assert.equal(await dialog.locator('[data-ticket-subtitle]').textContent(),'Requester: Alex Morgan · Open · Medium Priority');
 await shot('service-desk-ticket-overview');
 await save(`tickets/${ticket}/messages`,{body:'The shared support portal is available again. Please retry sign-in.',employeeVisible:true,attachments:[{filename:'fictional-support-steps.txt',contents:Buffer.from('Fictional support steps.').toString('base64')}]});
 await save(`tickets/${ticket}/messages`,{body:'Internal check: verified the fictional portal configuration.',employeeVisible:false});
 await dialog.locator('[data-ticket-tab="Updates"]').click();
 await dialog.getByText('Internal check: verified the fictional portal configuration.',{exact:true}).waitFor();
 await dialog.getByText('fictional-support-steps.txt',{exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-unread-updates]')?.hidden===true);
 await shot('service-desk-original-updates');
 await dialog.locator('[data-ticket-tab="History"]').click();await dialog.getByRole('heading',{name:'Ticket History',exact:true}).waitFor();
 await shot('service-desk-ticket-history');await close();
 // Use actual canonical Device and stock-item records, including long unbroken labels.
 const longDevice='Fictional Device '+ 'W'.repeat(100),longAsset='FictionalAsset'+ 'M'.repeat(105);
 py(`import sqlite3,sys,json
with sqlite3.connect(sys.argv[1]) as db:
 record={'id':'long-device','name':sys.argv[2],'type':'Laptop'}
 db.execute('INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,3)',('long-device',sys.argv[2],json.dumps(record)))`,database,longDevice);
 const longTicket=(await save('tickets',{...payload,equipmentId:'long-device',subject:'Fictional long Device header check'})).id;
 const assetTicket=(await save('tickets',{...payload,equipmentKind:'stockItem',equipmentId:asset,subject:'Fictional IT Asset header check'})).id;
 // Refresh the real queue after creating tickets through HTTPS.
 await page.reload();await page.locator('#app[aria-busy="false"]').waitFor();await page.evaluate(()=>switchTab('service-desk'));
 await page.locator(`[data-ticket-open="${assetTicket}"]`).first().waitFor();
 let combinations=0;
 for(const [id,label] of [[ticket,'Reception Laptop'],[longTicket,longDevice],[assetTicket,'Display'],[assetTicket,longAsset]]){
   if(label===longAsset) py("import sqlite3,sys\nwith sqlite3.connect(sys.argv[1]) as db: db.execute('UPDATE it_asset_stock_items SET name=? WHERE id=?',(sys.argv[3],sys.argv[2]))",database,asset,longAsset);
   await open(id);
   for(const viewport of [{width:1440,height:1000},{width:700,height:900},{width:390,height:844},{width:320,height:740}]){
     await page.setViewportSize(viewport);
     for(const theme of ['light','dark']){
       await page.evaluate(theme=>caffootSetTheme(theme),theme);
       for(const tab of ['Overview','Updates','History']){
         await dialog.locator(`[data-ticket-tab="${tab}"]`).click();
         await dialog.getByRole('heading',{name:tab==='Overview'?'Equipment & Requester':tab==='History'?'Ticket History':'Ticket Updates',exact:true}).waitFor();
         assert.equal(await dialog.locator('[data-ticket-equipment]').textContent(),'Device / Asset: '+label);
         assert.equal(await dialog.locator('h2').textContent(),`SD-${String(id).padStart(4,'0')} — `+(id===ticket?payload.subject:id===longTicket?'Fictional long Device header check':'Fictional IT Asset header check'));
         assert.equal(await dialog.locator('[data-ticket-subtitle]').textContent(),'Requester: Alex Morgan · Open · Medium Priority');
         const geometry=await dialog.evaluate(el=>{
           const line=el.querySelector('[data-ticket-equipment]'),head=el.querySelector('.device-review-head'),close=el.querySelector('.device-review-close'),meta=el.querySelector('[data-ticket-subtitle]');
           const rect=x=>{const r=x.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
           return {dialog:rect(el),line:rect(line),head:rect(head),close:rect(close),meta:rect(meta),scroll:head.scrollWidth,width:head.clientWidth,font:parseFloat(getComputedStyle(line).fontSize),metaFont:parseFloat(getComputedStyle(meta).fontSize),colour:getComputedStyle(line).color,lineHeight:parseFloat(getComputedStyle(line).lineHeight)};
         });
         assert.ok(geometry.dialog.left>=0&&geometry.dialog.right<=viewport.width+1&&geometry.scroll<=geometry.width+1,JSON.stringify({id,viewport,theme,tab,geometry}));
         assert.ok(geometry.line.right<=geometry.close.left&&geometry.close.bottom<=viewport.height&&geometry.meta.bottom<=geometry.head.bottom,JSON.stringify(geometry));
         assert.ok(geometry.font>geometry.metaFont);
         if(viewport.width<=390&&label.length>100)assert.ok(geometry.line.height>geometry.lineHeight*2);
         if(output&&label===longAsset&&viewport.width===390&&tab==='Overview'){
           fs.mkdirSync(path.join(root,'work'),{recursive:true});await page.screenshot({path:path.join(root,'work',`ticket-long-asset-${theme}.png`)});
         }
         combinations++;
       }
     }
   }
   await close();await page.setViewportSize({width:1440,height:1000});
 }
 checked(`${combinations} header combinations passed: Device/IT Asset, normal/long labels, Overview/Updates/History, 1440/700/390/320px, light/dark; primary heading, metadata, wrapping, close control and unchanged equipment panel checked.`);
 assert.deepEqual(errors,[]);
 if(output){
   report.revision=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim();report.browser=browser.version();report.schema=32;report.viewport={width:1440,height:1000};report.timezone='Europe/London (explicit server TZ, seeded installation zone and browser timezoneId)';
   report.fixture='Existing approved Service Desk reporting SQLite fixture, fictional IT Asset via existing receive_stock writer and fictional tickets/messages/files through actual HTTPS API. Long canonical names changed only in disposable fixture. Genuine application viewport screenshots; no image composition or DOM restyling. Linux x86-64 development checks, not native or owner acceptance.';
   report.sourceHashes=Object.fromEntries(['interface/service-desk.js','interface/styles/service-desk.css','interface/screens/service-desk.html','tests/final-ticket-header-interface.cjs','tests/fixtures/service_desk_reporting.py'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
   report.hashes=Object.fromEntries(report.captures.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(output,f))).digest('hex')]));fs.writeFileSync(path.join(output,'Provenance.json'),JSON.stringify(report,null,2)+'\n');
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.kill('SIGKILL');fs.rmSync(tmp,{recursive:true,force:true});});
