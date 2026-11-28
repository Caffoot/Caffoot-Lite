// Focused schema-32 behaviour using the approved local HTTPS/SQLite Service Desk fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn,spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'caffoot-original-unread-'));
const database=path.join(tmp,'tickets.sqlite3'),output=process.env.CAFFOOT_FINAL_TICKET_OUTPUT;
let server,browser,base,port;
const errors=[],report={checks:[],captures:[]};
function py(code,...args){const result=spawnSync('python3',['-c',code,...args],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();}
function receipts(){return JSON.parse(py('import sqlite3,json,sys;db=sqlite3.connect(sys.argv[1]);print(json.dumps(db.execute("SELECT * FROM service_desk_ticket_reads ORDER BY account_id,ticket_id").fetchall()))',database));}
function checked(message){report.checks.push(message);console.log(message);}
function launchServer(){
 const fd=fs.openSync(path.join(tmp,'server.log'),'a');
 server=spawn('python3',['-c','from backend import server;import sys;server.PORT=int(sys.argv[1]);server.main()',String(port)],{cwd:root,stdio:['ignore',fd,fd],env:{...process.env,CAFFOOT_DB_PATH:database,CAFFOOT_TLS_DIR:path.join(tmp,'tls'),CAFFOOT_WEB_ADDRESS:base,CAFFOOT_SERVER_ADDRESS:'127.0.0.1',CAFFOOT_HOST:'127.0.0.1'}});fs.closeSync(fd);
}
async function healthy(context){
 for(let i=0;i<50;i++){try{if((await context.request.get(base+'/health',{timeout:750})).ok())return;}catch{}await new Promise(r=>setTimeout(r,150));}
 throw new Error(fs.readFileSync(path.join(tmp,'server.log'),'utf8'));
}
async function main(){
 port=await new Promise(resolve=>{const socket=net.createServer().listen(0,'127.0.0.1',()=>{const p=socket.address().port;socket.close(()=>resolve(p));});});base='https://127.0.0.1:'+port;
 py('import runpy;runpy.run_path("tests/fixtures/service_desk_reporting.py",run_name="__main__")',database,'Europe/London');
 launchServer();browser=await require('playwright').chromium.launch({headless:true,executablePath:process.env.CAFFOOT_CHROMIUM_PATH||undefined});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000},locale:'en-GB'});
 await context.addCookies([{name:'caffoot_session',value:'2'.repeat(64),url:base,httpOnly:true,secure:true,sameSite:'Strict'}]);
 const creator=await browser.newContext({ignoreHTTPSErrors:true});await creator.addCookies([{name:'caffoot_session',value:'1'.repeat(64),url:base,httpOnly:true,secure:true,sameSite:'Strict'}]);
 await healthy(context);
 const csrf=(await (await creator.request.get(base+'/api/session')).json()).csrf_token;
 const save=async(route,data)=>{const r=await creator.request.post(base+'/api/service-desk/it/'+route,{headers:{Origin:base,'X-CSRF-Token':csrf},data});assert.ok(r.ok(),await r.text());return r.json();};
 const payload={equipmentKind:'device',equipmentId:'equipment-0',categoryId:4,subject:'Fictional laptop cannot connect',description:'The laptop cannot connect to the shared support portal. The error appears after sign-in.'};
 const ticket=(await save('tickets',payload)).id;
 const attached=(await save('tickets',{...payload,subject:'Fictional request with original attachment',attachments:[{filename:'original.txt',contents:Buffer.from('Fictional original file').toString('base64')}]})).id;
 const unread=async()=>{const session=(await (await context.request.get(base+'/api/session')).json());const r=await context.request.get(base+'/api/service-desk/it/unread',{headers:{'X-CSRF-Token':session.csrf_token}});assert.equal(r.status(),200);return (await r.json()).tickets.it;};
 assert.equal((await unread())[ticket],1);assert.equal((await unread())[attached],1);
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/inventory');await page.locator('#app[aria-busy="false"]').waitFor();
 await page.evaluate(()=>{caffootSetTheme('light');switchTab('service-desk');});
 await page.locator(`[data-ticket-open="${ticket}"]`).first().waitFor();
 const badge=page.locator(`[data-unread-ticket="${ticket}"]`);assert.equal(await badge.getAttribute('aria-label'),'1 unread item');
 async function shot(name){if(!output)return;fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});report.captures.push(name+'.png');}
 await shot('service-desk-original-unread');
 await page.locator(`[data-ticket-open="${ticket}"]`).first().click();
 const dialog=page.locator('.service-desk-dialog'),updates=dialog.locator('[data-ticket-tab="Updates"]'),history=dialog.locator('[data-ticket-tab="History"]');
 await updates.waitFor();assert.equal((await unread())[ticket],1);
 await history.click();await dialog.getByRole('heading',{name:'Ticket History',exact:true}).waitFor();assert.deepEqual(receipts(),[]);
 await context.request.get(base+`/api/service-desk/it/tickets/${ticket}/messages`);assert.deepEqual(receipts(),[]);
 const route=`**/api/service-desk/it/tickets/${ticket}/messages`;
 await page.route(route,r=>r.abort('failed'));await updates.click();await dialog.locator('[data-ticket-error]:not([hidden])').waitFor();assert.deepEqual(receipts(),[]);await page.unroute(route);
 // An incomplete successful HTTP response must also fail before acknowledgement.
 await page.route(route,async r=>{const response=await r.fetch(),data=await response.json();delete data.originalRequest;await r.fulfill({response,json:data});});
 await history.click();await updates.click();await dialog.getByText('The original request could not be loaded. Reopen Updates to try again.',{exact:true}).waitFor();assert.deepEqual(receipts(),[]);await page.unroute(route);
 checked('Overview, History, background fetch, failed load and missing-original render leave original unread.');
 // Hold the acknowledgement while a later reply is saved through the real API.
 let releaseRead,readStarted;
 const started=new Promise(resolve=>readStarted=resolve),gate=new Promise(resolve=>releaseRead=resolve);
 await page.route(`**/api/service-desk/it/tickets/${ticket}/read`,async r=>{readStarted();await gate;await r.continue();});
 await history.click();await updates.click();await started;
 await dialog.getByText(payload.description,{exact:true}).waitFor();assert.deepEqual(receipts(),[]);
 await save(`tickets/${ticket}/messages`,{body:'A later technician reply remains unread.',employeeVisible:true});
 const readResponse=page.waitForResponse(r=>r.url().endsWith(`/tickets/${ticket}/read`));releaseRead();assert.equal((await readResponse).status(),200);
 await page.waitForFunction(id=>document.querySelector('[data-unread-updates]')?.textContent==='1',ticket);
 assert.ok(receipts().some(([account,id])=>account===2&&id===ticket));assert.equal((await unread())[ticket],1);
 await page.unroute(`**/api/service-desk/it/tickets/${ticket}/read`);
 checked('A displayed original with no replies is acknowledged for this account; concurrent later reply stays unread.');
 await history.click();await updates.click();await dialog.getByText('A later technician reply remains unread.',{exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-unread-updates]')?.hidden===true);
 await shot('service-desk-original-updates');
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
   await page.setViewportSize(viewport);
   for(const theme of ['light','dark']){
     await page.evaluate(theme=>caffootSetTheme(theme),theme);
     const box=await dialog.locator('[data-ticket-body]').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,viewport:innerWidth}));
     assert.ok(box.width>0&&box.scroll<=box.width+1&&box.left>=0&&box.right<=box.viewport,JSON.stringify({viewport,theme,box}));
     assert.equal(await dialog.getByText(payload.description,{exact:true}).count(),1);
   }
 }
 checked('Original request and accurate item labels render in desktop/mobile light and dark without horizontal overflow.');
 const before=receipts();await new Promise(resolve=>{server.once('exit',resolve);server.kill('SIGTERM');});launchServer();await healthy(context);
 assert.deepEqual(receipts(),before);assert.equal((await unread())[ticket],undefined);assert.equal((await unread())[attached],1);
 checked('Real application-process restart retains independent original/message read receipts.');
 assert.deepEqual(errors,[]);
 if(output){
   report.revision=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim();report.browser=browser.version();report.schema=32;report.viewport={width:1440,height:1000};
   report.fixture='Existing approved Service Desk reporting SQLite fixture; new fictional requests and concurrent reply saved through actual HTTPS API. Failed-load injections are removed before capture. Linux x86-64 automated development checks; no native acceptance.';
   report.sourceHashes=Object.fromEntries(['backend/schema.py','backend/service_desk_schema.py','backend/service_desk_reads.py','backend/service_desk.py','backend/server.py','interface/service-desk.js','tests/final-ticket-unread-interface.cjs'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
   report.hashes=Object.fromEntries(report.captures.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(output,f))).digest('hex')]));fs.writeFileSync(path.join(output,'Provenance.json'),JSON.stringify(report,null,2)+'\n');
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.kill('SIGKILL');fs.rmSync(tmp,{recursive:true,force:true});});
